// Tasks › 🧭 Task manager: one task in detail - side steps (task, items & time, links, plan), items in levels (Group › Person) with green/red bars d/t,
// row picking like My sets, S/M/L + Group for the picked, click a day = the picked go there (Undo), + Items (paste "group ; item ; hours"), Space = done
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10';
    const x = blank(); x.title = 'Update walls - ARC models'; x.due = '2026-12-18'; addTask(x);
    const W = [['ARC-T1', 'W01 Block 200', 3], ['ARC-T1', 'W02 Curtain wall', 3], ['ARC-T1', 'W03 Drywall 100', 0.5], ['ARC-T2', 'W01 Block 200', 1], ['ARC-T2', 'W02 Curtain wall', null]];
    W.forEach((w, i) => { const s = { code: x.code + '.' + (i + 1), title: w[1], grp: w[0], who: i < 3 ? 'Lew' : 'Sam', status: i == 0 ? 'Done' : 'To do', refs: [] }; if (w[2] != null) s.hrs = w[2]; x.subs.push(s); });
    x.subs[1].plan = '2026-12-08';   // late
    save(); window.__id = x.id; data.pnTask = x.id; data.view = 'tm'; render(); });
  ok(await t.evaluate(() => !!document.querySelector('.tmwrap .tmside') && !!$('tmList') && !!document.querySelector('.tmright .tmdays')), 'the Task manager view: side steps, Items card, Days card');
  ok(await t.evaluate(() => [...document.querySelectorAll('.tmside h4')].map(h => h.innerText.replace(/\d/, '').trim()).join('|') == 'The task|Items & time|Links|Plan'), 'side steps: 1 The task · 2 Items & time · 3 Links · 4 Plan');
  const bars = () => t.evaluate(() => [...document.querySelectorAll('#tmList .tmb')].map(b => b.innerText.replace(/\s+/g, ' ')));
  let b = await bars();
  ok(b.length == 2 && /ARC-T1 · 3 items · 6.5h · 1 late.*1\/3 · 33%/.test(b[0]) && /ARC-T2 · 2 items · 2h.*0\/2 · 0%/.test(b[1]), 'bars per group: ARC-T1 1/3 · 33% (1 late), ARC-T2 0/2 (' + b.join(' / ') + ')');
  ok(await t.evaluate(() => /width:\s*33%/.test(document.querySelector('#tmList .tmb i').getAttribute('style'))), 'the bar is 33% green');
  ok(await t.evaluate(() => { const r = document.querySelector('#tmList [data-ti="1"]'); return /late/.test(r.className) && /late/.test(r.innerText); }), 'W02 planned for Tue 8 Dec and not done = red "late"');
  ok(await t.evaluate(() => /1 item late/.test(document.querySelector('.tmtop').innerText) && !!$('tmLate')), 'top chip "1 item late" + Move what\'s left button');
  // two levels
  await t.selectOption('#tmL2', 'who'); await page.waitForTimeout(150);
  b = await bars();
  ok(b.length == 4 && /Lew · 3 items/.test(b[1]) && /Sam · 2 items/.test(b[3]), 'levels Group › Person: ARC-T1 › Lew, ARC-T2 › Sam (' + b.join(' / ') + ')');
  await t.selectOption('#tmL2', ''); await page.waitForTimeout(150);
  // fold
  await t.click('#tmList .tmb[data-tmg="g:ARC-T1"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => !document.querySelector('#tmList [data-ti="0"]') && !!document.querySelector('#tmList [data-ti="3"]')), 'click a bar = fold its items');
  await t.click('#tmList .tmb[data-tmg="g:ARC-T1"]'); await page.waitForTimeout(100);
  // pick + S
  await t.click('#tmList [data-ti="3"]'); await t.click('#tmList [data-ti="4"]', { modifiers: ['Shift'] });
  ok(await t.evaluate(() => Object.keys(TM.sel).sort().join() == '3,4' && document.querySelectorAll('#tmList .tmr.sel').length == 2 && $('tmN').innerText == '2'), 'click + Shift+click = 2 picked rows (highlighted)');
  await t.click('.tmsz[data-sz="S"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs[3].hrs == 0.5 && x.subs[4].hrs == 0.5; }), 'S for the picked = 30m each');
  // move to a day
  await t.evaluate(() => { TM.sel = { 3: 1, 4: 1 }; tmPaint(); });
  await t.click('.tmday[data-tday="2026-12-14"]'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs[3].plan == '2026-12-14' && x.subs[4].plan == '2026-12-14' && x.planUndo && x.planUndo.n == 2; }), 'click Mon 14 Dec = both picked items planned there (Undo kept)');
  ok(await t.evaluate(() => document.querySelectorAll('.tmday[data-tday="2026-12-14"] .tmdi').length == 2), 'the Days card shows them on Mon 14');
  await t.click('#tmUndo'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return !x.subs[3].plan && !x.subs[4].plan; }), 'Undo move: back to no day');
  // hours a day -> load
  await t.fill('#tmHpd', '2'); await t.dispatchEvent('#tmHpd', 'change'); await page.waitForTimeout(150);
  await t.evaluate(() => { TM.sel = { 2: 1, 3: 1, 4: 1 }; tmPaint(); }); await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); x.subs[2].hrs = 2; save(); });
  await t.click('.tmday[data-tday="2026-12-11"]'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const d = document.querySelector('.tmday[data-tday="2026-12-11"]'); return /3h\/2h/.test(d.innerText) && /1h too much/.test(d.innerText) && /ov/.test(d.querySelector('.tmhb').className); }), 'my hours a day 2: Fri 11 has 3h → "3h/2h", red bar, "1h too much"');
  // space = done
  await t.evaluate(() => { TM.sel = { 2: 1 }; tmPaint(); document.activeElement && document.activeElement.blur(); });
  await t.press('body', ' '); await page.waitForTimeout(150);
  ok(await t.evaluate(() => data.tasks.find(k => k.id == window.__id).subs[2].status == 'Done'), 'Space = picked item done');
  b = await bars(); ok(/2\/3 · 67%/.test(b[0]), 'the ARC-T1 bar now 2/3 · 67%');
  // add items
  await t.evaluate(() => { window.prompt = () => 'ARC-T3\tW01 Block 200\t2\nARC-T3 ; W05 Fire wall ; 1.5\nLoose item'; });
  await t.click('#tmAdd'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id), n = x.subs.slice(5); return n.length == 3 && n[0].grp == 'ARC-T3' && n[0].hrs == 2 && n[1].hrs == 1.5 && !n[2].grp && n[2].title == 'Loose item'; }), '+ Items: paste "group ; item ; hours" lines (tabs too) → 3 items added');
  b = await bars(); ok(b.some(s => /ARC-T3 · 2 items · 3.5h/.test(s)) && b.some(s => /\(no group\)/.test(s)), 'new group bar ARC-T3 (2 items, 3.5h) + "(no group)"');
  // ctrl+a / esc
  await t.evaluate(() => document.activeElement && document.activeElement.blur());
  await t.press('body', 'Control+a'); ok(await t.evaluate(() => Object.keys(TM.sel).length == 8), 'Ctrl+A = all 8 rows');
  await t.press('body', 'Escape'); ok(await t.evaluate(() => Object.keys(TM.sel).length == 0), 'Esc = none');
  await page.screenshot({ path: out + '/t125-tm.png' });
  // view still fine with no tasks
  await t.evaluate(() => { data.tasks = []; data.pnTask = ''; render(); });
  ok(await t.evaluate(() => /No open task has items/.test($('main').innerText)), 'no task with items = a plain note');
};
