// Tasks > Workflow: a task splits into follow-ups (found while doing), must finish first, continues an earlier task; details panel (progress, people, Delegate, references); Present; Export
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  // the earlier task (done) and the ceiling task handed again
  await t.evaluate(() => { const old = blank(); old.title = 'Ceiling layout - first issue'; old.project = 'Akala'; old.status = 'Done'; old.doneOn = '2026-10-02'; addTask(old);
    const c = blank(); c.title = 'Update of ceiling'; c.project = 'Akala'; c.who = 'Lew'; c.due = LT.iso(new Date(Date.now() + 5 * 864e5));
    for (let i = 0; i < 20; i++) c.subs.push({ code: '', title: 'Ceiling plan L' + (i + 1), who: i < 10 ? 'Mark' : 'Lew', status: i < 12 ? 'Done' : 'To do', refs: [] });
    c.refs = [{ kind: 'folder', value: 'C:\\Akala\\Ceiling' }, { kind: 'link', value: 'https://acc.example.com/model/ceiling' }]; addTask(c);
    c.subs.forEach((s, i) => s.code = c.code + '.' + (i + 1)); save(); window.__c = c.id; window.__old = old.id; render(); });
  // continues the earlier task (right-click menu)
  await t.evaluate(() => { window.prompt = () => 'TL-001'; const c = byId(window.__c); taskMenu(c, 300, 300); });
  await t.evaluate(() => [...document.querySelectorAll('#menu .mi')].find(m => /Continues an earlier task/.test(m.innerText)).click());
  ok(await t.evaluate(() => byId(window.__c).cont == window.__old), 'right-click > Continues an earlier task: linked to the task given before (TL-001)');
  // found while doing: 3 follow-ups; the first two must finish first
  const fu = async (title, wait) => { await t.evaluate(([ti, w]) => { window.prompt = () => ti; window.confirm = () => w; taskMenu(byId(window.__c), 300, 300); }, [title, wait]);
    await t.evaluate(() => [...document.querySelectorAll('#menu .mi')].find(m => /Found while doing this/.test(m.innerText)).click()); await page.waitForTimeout(150);
    await t.evaluate(() => { const o = document.getElementById('dlg'); if (o) o.style.display = 'none'; editing = null; }); };
  await fu('Lighting link not updated - coordinate', true); await fu('Decorative lights specs not specified', true); await fu('Drafting errors to the outsource team', false);
  const st = await t.evaluate(() => { const c = byId(window.__c), k = data.tasks.filter(x => x.from == c.id); return { n: k.length, after: (c.after || []).length, refs: k[0].refs.length, hold: holdOf(c).length }; });
  ok(st.n == 3 && st.after == 2 && st.refs == 2 && st.hold == 2, 'Found while doing this: 3 new tasks under the ceiling (references copied); 2 must finish first, so the ceiling is on hold: ' + JSON.stringify(st));
  // delegate one, progress on another
  await t.evaluate(() => { const k = data.tasks.filter(x => x.from == window.__c); k[0].who = 'Ana'; k[0].delegated = { code: 'T004', to: 'Ana', on: '2026-11-28' }; k[0].dprog = '3/5';
    k[0].subs = [1, 2, 3, 4, 5].map(i => ({ code: k[0].code + '.' + i, title: 'Lighting level ' + i, who: 'Ana', status: i <= 3 ? 'Done' : 'To do', refs: [] })); k[2].who = 'Outsource'; save(); });
  await t.click('#views [data-v="flow"]'); await page.waitForTimeout(400);
  const v = await t.evaluate(() => ({ nodes: document.querySelectorAll('#flIn .fn').length, from: document.querySelectorAll('#flIn path.fe-from').length, after: document.querySelectorAll('#flIn path.fe-both').length, cont: document.querySelectorAll('#flIn path.fe-cont').length }));
  ok(v.nodes == 5 && v.from == 1 && v.after == 2 && v.cont == 1, 'Workflow: 5 boxes; 1 "found while doing", 2 "found while doing + must finish first", 1 "continues": ' + JSON.stringify(v));
  const pos = await t.evaluate(() => { const g = id => document.querySelector('[data-fl="' + id + '"]'), o = g(window.__old), c = g(window.__c), k = data.tasks.filter(x => x.from == window.__c).map(x => g(x.id)); return o.offsetTop < c.offsetTop && k.every(x => x.offsetTop > c.offsetTop); });
  ok(pos, 'top to bottom: the earlier task, then the ceiling, then its 3 follow-ups under it');
  ok(await t.evaluate(() => { const b = document.querySelector('[data-fl="' + window.__c + '"]').innerText; return /12\/20/.test(b) && /On hold/.test(b) && /LE/.test(b) && /MA/.test(b); }), 'a box: progress ring 12/20, on hold, the people as initials (LE, MA)');
  ok(await t.evaluate(() => { const k = data.tasks.filter(x => x.from == window.__c); return /T004 → Ana/.test(document.querySelector('[data-fl="' + k[0].id + '"]').innerText) && /not handed out yet \(Outsource\)/.test(document.querySelector('[data-fl="' + k[2].id + '"]').innerText); }), 'Delegate on the box: "T004 → Ana" / "not handed out yet (Outsource)"');
  await t.click('[data-fl="' + await t.evaluate(() => window.__c) + '"]'); await page.waitForTimeout(100);
  const side = await t.evaluate(() => $('flSide').innerText);
  ok(/12 done · 8 remaining · 60%/.test(side) && /Ceiling plan L13/.test(side) && /Waits for TL-003/.test(side) && /Continues TL-001/.test(side) && /Follow-up TL-005/.test(side) && /Ceiling/.test(side) && /acc\.example\.com/.test(side), 'click a box: details - progress, remaining items, waits for, continues, follow-ups, references');
  await page.screenshot({ path: out + '/workflow.png' });
  // keys + present
  await t.evaluate(() => document.body.focus()); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => flSelId != window.__c && /TL-003/.test($('flSide').innerText.split('\n').slice(0, 3).join(' '))), '→ goes to the next box (TL-003)');
  await t.click('#flPres'); await page.waitForTimeout(300);
  ok(await t.evaluate(() => /flp/.test(document.body.className) && getComputedStyle($('vrow')).display == 'none'), '▶ Present: the bars are hidden (full screen for a meeting)');
  await page.screenshot({ path: out + '/workflow_present.png' });
  ok(await t.evaluate(() => { const c = $('flCan').getBoundingClientRect(), d = $('flSide').getBoundingClientRect(); return c.right <= d.left + 1 && d.right <= document.documentElement.clientWidth + 1 && d.width >= 400 && /End/.test($('flPres').innerText); }), 'Present: the details panel sits beside the boxes, nothing cut off; the button says End');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok(await t.evaluate(() => !/flp/.test(document.body.className)), 'Esc ends it');
  // a second, separate group + the tray of tasks not connected yet
  await t.evaluate(() => { const a = blank(); a.title = 'Facade mock-up RFI'; a.who = 'Sam'; addTask(a); const b = blank(); b.title = 'Facade RFI reply - update details'; b.from = a.id; addTask(b); const c = blank(); c.title = 'Lobby signage'; addTask(c); const d = blank(); d.title = 'Parking ramp markings'; addTask(d); data.flTray = true; save(); render(); });
  ok(await t.evaluate(() => document.querySelectorAll('#flIn .fgrp').length == 2 && $('flSel').options.length == 3 && document.querySelectorAll('#flTrayL .fu').length == 2), 'two separate groups (each framed, each in the drop-down); the 🔗 tray lists the 2 tasks not connected');
  await page.screenshot({ path: out + '/workflow_groups.png' });
  await t.evaluate(() => { data.flTray = false; save(); render(); });
  // same size cards; connector top and bottom
  ok(await t.evaluate(() => { const hs = [...document.querySelectorAll('#flIn .fn')].map(x => x.offsetHeight); return hs.length >= 5 && hs.every(h => h == hs[0]) && [...document.querySelectorAll('#flIn .fn')].every(x => x.querySelectorAll('.fdot').length == 2 && x.querySelector('.fdot.top')); }), 'every card the same size, with a ● at the top and at the bottom');
  // drag a card to move it (kept), Tidy up puts it back
  const fr = await page.evaluate(() => { const b = [...document.querySelectorAll('iframe')].find(x => /tracker/.test(x.src)).getBoundingClientRect(); return [b.left, b.top]; });
  const k5 = await t.evaluate(() => byCode('TL-005').id); await t.evaluate((id) => { const c = $('flCan'), e = document.querySelector('[data-fl="' + id + '"]'); c.scrollLeft = e.offsetLeft - 200; c.scrollTop = e.offsetTop - 150; }, k5); const b5 = await t.evaluate((id) => { const r = document.querySelector('[data-fl="' + id + '"] .ft').getBoundingClientRect(); return [r.left + 40, r.top + 10, document.querySelector('[data-fl="' + id + '"]').offsetLeft, document.querySelector('[data-fl="' + id + '"]').offsetTop]; }, k5);
  await page.mouse.move(fr[0] + b5[0], fr[1] + b5[1]); await page.mouse.down(); await page.mouse.move(fr[0] + b5[0] + 120, fr[1] + b5[1] + 90, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  const mv = await t.evaluate((id) => { const e = document.querySelector('[data-fl="' + id + '"]'); return [e.offsetLeft, e.offsetTop, !!(data.flPos && data.flPos[id]), $('dlg').style.display]; }, k5);
  ok(Math.abs(mv[0] - b5[2] - 120) < 4 && Math.abs(mv[1] - b5[3] - 90) < 4 && mv[2] && mv[3] != 'block', 'drag a card: it moves (kept), the arrows follow, no window opens');
  await t.evaluate(() => { data.view = 'today'; render(); data.view = 'flow'; render(); });
  ok(await t.evaluate(([id, x]) => Math.abs(document.querySelector('[data-fl="' + id + '"]').offsetLeft - x) < 4, [k5, mv[0]]), '... still there after leaving and coming back');
  await t.click('#flTidy'); await page.waitForTimeout(100);
  ok(await t.evaluate(([id, x]) => Math.abs(document.querySelector('[data-fl="' + id + '"]').offsetLeft - x) < 4 && !Object.keys(data.flPos).length, [k5, b5[2]]), 'Tidy up: back in its place');
  // connect from the TOP connector of a tray task
  await t.evaluate(() => { const x = blank(); x.title = 'Lighting schedule check'; addTask(x); data.flTray = true; save(); render(); });
  const lt = await t.evaluate(() => byCode('TL-010') ? byCode('TL-010').id : data.tasks[data.tasks.length - 1].id);
  await t.evaluate(() => { const c = $('flCan'), e = document.querySelector('[data-fl="' + byCode('TL-003').id + '"]'); c.scrollLeft = e.offsetLeft - 200; c.scrollTop = Math.max(0, e.offsetTop - 150); });
  const dd = await t.evaluate(([u, c]) => { const a = document.querySelector('#flTrayL [data-flu="' + u + '"] .fdot').getBoundingClientRect(), b = document.querySelector('[data-fl="' + c + '"] .fdot.top').getBoundingClientRect(); return [a.left + 6, a.top + 6, b.left + 7, b.top + 7]; }, [lt, await t.evaluate(() => byCode('TL-003').id)]);
  await page.mouse.move(fr[0] + dd[0], fr[1] + dd[1]); await page.mouse.down(); await page.mouse.move(fr[0] + dd[2], fr[1] + dd[3] + 30, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(100);
  await t.evaluate(() => [...document.querySelectorAll('#menu .mi')].find(m => /waits for/.test(m.innerText) && m.innerText.indexOf('TL-003') < m.innerText.indexOf('waits')).click());
  await t.evaluate(() => { window.prompt = () => ''; }); await page.waitForTimeout(100);
  ok(await t.evaluate((u) => !!document.querySelector('#flIn [data-fl="' + u + '"]') && !document.querySelector('#flTrayL [data-flu="' + u + '"]'), lt), 'drop a task from the list onto a card: it joins that group');
  await page.screenshot({ path: out + '/workflow_v2.png' });
  // moving the mouse right after a drag: no script error (it happened in the Toolbox window)
  ok(await t.evaluate(() => { FMV = { moved: true, done: 1 }; try { flMove({ clientX: 10, clientY: 10 }); flUp({ clientX: 10, clientY: 10 }); return true; } catch (e) { return false; } }), 'mouse moves after a drag: no script error');
  // disconnect: the ✕ next to a link in the details, and Disconnect from all
  await t.evaluate((u) => flPick(u), lt);
  ok(await t.evaluate(() => /Holds up TL-003/.test($('flSide').innerText) && !!$('flSide').querySelector('[data-fldis]')), 'the details list each link with a ✕');
  await t.evaluate(() => $('flSide').querySelector('[data-fldis^="h|"]').click()); await page.waitForTimeout(100);
  ok(await t.evaluate((u) => !(byCode('TL-003').after || []).includes(u) && !!document.querySelector('#flTrayL [data-flu="' + u + '"]'), lt), '✕ disconnects it: TL-003 no longer waits for it, it goes back to "Not connected yet"');
  await t.evaluate(() => { window.confirm = () => true; flPick(byCode('TL-005').id); }); await t.evaluate(() => $('flSide').querySelector('[data-fa="disall"]').click()); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const x = byCode('TL-005'); return !x.from && !(byCode('TL-002').after || []).includes(x.id) && !!document.querySelector('#flTrayL [data-flu="' + x.id + '"]'); }), '✂ Disconnect from all: TL-005 is out of its group (back in the list)');
  // the view bar: 4 buttons + a List drop-down; All tasks; compact rows
  ok(await t.evaluate(() => [...document.querySelectorAll('#views [data-v]')].map(b => b.getAttribute('data-v')).join(',') == 'now,all,board,cal,flow,ck,tm' && $('vSel').options.length >= 8), 'the bar: All tasks · Board · Calendar · Workflow · Checklist · Task manager (Planner merged in .74) buttons, Meetings are in the Notebook (.111); the lists (Today, This week, Overdue...) in one drop-down');
  await t.selectOption('#vSel', 'today'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => data.view == 'today' && $('vSel').className == 'on'), 'List ▾ > Today');
  await t.click('#views [data-v="all"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => shown.length == data.tasks.length && shown[shown.length - 1].status == 'Done'), 'All tasks: every task, open and done (done at the bottom)');
  ok(await t.evaluate(() => { const r = document.querySelector('#main tr[data-i]'); console.log('   row heights', [...document.querySelectorAll('#main tr[data-i]')].map(x => x.offsetHeight).join(',')); return r.offsetHeight < 34; }), 'compact rows (one line each)');
  await page.screenshot({ path: out + '/tasks_all.png' });
  await t.click('#views [data-v="flow"]'); await page.waitForTimeout(200);
  // export
  const tx = await t.evaluate(() => flText());
  ok(/• TL-001 Ceiling layout - first issue/.test(tx) && /→ continued in: TL-002 Update of ceiling – On hold, 12\/20 done/.test(tx) && /↳ found while doing: TL-003 Lighting link/.test(tx), 'Copy as text: the flow as an indented list');
  await t.evaluate(() => { window.__opened = ''; LT.open = p => { window.__opened = p; }; flHtml(); });
  ok(await t.evaluate(() => /Workflow_.*\.html$/.test(window.__opened) && /Decorative lights specs/.test(LT.readText(window.__opened)) && /<svg/.test(LT.readText(window.__opened))), 'Export > HTML page: the picture + every task\'s details');
};
