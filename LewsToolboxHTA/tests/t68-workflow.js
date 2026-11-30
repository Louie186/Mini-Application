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
  ok(await t.evaluate(() => { const b = document.querySelector('[data-fl="' + window.__c + '"]').innerText; return /12 \/ 20/.test(b) && /On hold/.test(b) && /Lew, Mark/.test(b); }), 'a box: progress 12 / 20, on hold, the people (Lew, Mark)');
  ok(await t.evaluate(() => { const k = data.tasks.filter(x => x.from == window.__c); return /T004 → Ana/.test(document.querySelector('[data-fl="' + k[0].id + '"]').innerText) && /not handed out yet \(Outsource\)/.test(document.querySelector('[data-fl="' + k[2].id + '"]').innerText); }), 'Delegate on the box: "T004 → Ana" / "not handed out yet (Outsource)"');
  await t.click('[data-fl="' + await t.evaluate(() => window.__c) + '"]'); await page.waitForTimeout(100);
  const side = await t.evaluate(() => $('flSide').innerText);
  ok(/12 done · 8 remaining · 60%/.test(side) && /Ceiling plan L13/.test(side) && /Waits for TL-003/.test(side) && /Continues TL-001/.test(side) && /Follow-up TL-005/.test(side) && /Ceiling/.test(side) && /acc\.example\.com/.test(side), 'click a box: details - progress, remaining items, waits for, continues, follow-ups, references');
  await page.screenshot({ path: out + '/workflow.png' });
  // keys + present
  await t.evaluate(() => document.body.focus()); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => flSelId != window.__c && /TL-003/.test($('flSide').innerText.split('\n').slice(0, 3).join(' '))), '→ goes to the next box (TL-003)');
  await t.click('#flPres'); await page.waitForTimeout(300);
  ok(await t.evaluate(() => /flp/.test(document.body.className) && getComputedStyle($('views')).display == 'none'), '▶ Present: the bars are hidden (full screen for a meeting)');
  await page.screenshot({ path: out + '/workflow_present.png' });
  ok(await t.evaluate(() => { const c = $('flCan').getBoundingClientRect(), d = $('flSide').getBoundingClientRect(); return c.right <= d.left + 1 && d.right <= document.documentElement.clientWidth + 1 && d.width >= 400 && /End/.test($('flPres').innerText); }), 'Present: the details panel sits beside the boxes, nothing cut off; the button says End');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok(await t.evaluate(() => !/flp/.test(document.body.className)), 'Esc ends it');
  // a second, separate group + the tray of tasks not connected yet
  await t.evaluate(() => { const a = blank(); a.title = 'Facade mock-up RFI'; a.who = 'Sam'; addTask(a); const b = blank(); b.title = 'Facade RFI reply - update details'; b.from = a.id; addTask(b); const c = blank(); c.title = 'Lobby signage'; addTask(c); const d = blank(); d.title = 'Parking ramp markings'; addTask(d); data.flTray = true; save(); render(); });
  ok(await t.evaluate(() => document.querySelectorAll('#flIn .fgrp').length == 2 && $('flSel').options.length == 3 && document.querySelectorAll('#flTrayL .fu').length == 2), 'two separate groups (each framed, each in the drop-down); the 🔗 tray lists the 2 tasks not connected');
  await page.screenshot({ path: out + '/workflow_groups.png' });
  await t.evaluate(() => { data.flTray = false; save(); render(); });
  // export
  const tx = await t.evaluate(() => flText());
  ok(/• TL-001 Ceiling layout - first issue/.test(tx) && /→ continued in: TL-002 Update of ceiling – On hold, 12\/20 done/.test(tx) && /↳ found while doing: TL-003 Lighting link/.test(tx), 'Copy as text: the flow as an indented list');
  await t.evaluate(() => { window.__opened = ''; LT.open = p => { window.__opened = p; }; flHtml(); });
  ok(await t.evaluate(() => /Workflow_.*\.html$/.test(window.__opened) && /Decorative lights specs/.test(LT.readText(window.__opened)) && /<svg/.test(LT.readText(window.__opened))), 'Export > HTML page: the picture + every task\'s details');
};
