// Task manager .76 (Lew): layout like the snap · click a day in 2 = only that day in 3 (Ctrl / Shift = more) ·
// status per item (chip menu) · ⚖ Distribute (days shown / Start to Finish) · ⚖ Weights view (5BR > 2BR) · Tower / Typology / Model on group headings
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(700);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-13'; window.todayD = () => new Date(2026, 11, 13); window.confirm = () => true;
    const x = blank(); x.title = 'Unit plans - interior'; x.due = '2026-12-18';
    const ty = ['STUDIO', '1 BR', '2 BR', '5 BR'];
    for (let i = 0; i < 40; i++) x.subs.push({ title: 'UNIT TYPE ' + ty[i % 4] + ' - Level ' + (i % 6) + ' interior layout sheet ' + (i + 1), grp: ['ARC-T1', 'ARC-T2'][i < 20 ? 0 : 1], status: 'To do' });
    addTask(x); x.plan = { start: '2026-12-14', hpd: 6 }; window.__T = x.id; data.pnTask = x.id; data.view = 'tm'; delete data.tmFoc; delete data.tmSelD; delete data.tmMode; delete data.tmH; delete data.tmSplit; save(); render(); });
  const T = () => t.evaluate(() => byId(window.__T));
  // group headings carry the typology
  ok(await t.evaluate(() => [...document.querySelectorAll('#tmList .tqg .gt-y')].length >= 2), 'group headings show Tower / Typology / Model tags');
  ok(await t.evaluate(() => tmTypo({ title: 'UNIT TYPE 5 BR - Level 2' }) == '5BR' && tmTypo({ title: 'Studio flat' }) == 'Studio' && tmTypo({ title: 'Plan 2BRA level 3' }) == '2BRA' && tmTypo({ title: 'Wall type with a long name' }) == '(no typology)' && tmTypo({ title: 'Unit Type B2 plan' }) == 'Type B2'), 'typology read from the name (5 BR → 5BR, Studio, 2BRA)');
  // weights
  await t.click('#tmMode [data-tmo="wt"]');
  ok(await t.evaluate(() => document.querySelectorAll('.tqwi').length == 4), 'Weights view: one row per typology (4)');
  await t.click('#tmWsug');
  let x = await T(); ok(x.plan.wt.w['5BR'] == 3 && x.plan.wt.w['2BR'] == 1.5 && x.plan.wt.w['Studio'] == 0.75, 'Suggest from the name: Studio 0.75 · 2BR 1.5 · 5BR 3');
  await t.fill('.tqwi[data-wk="5BR"]', '4'); await t.dispatchEvent('.tqwi[data-wk="5BR"]', 'change');
  await t.click('#tmWgo'); x = await T();
  const h5 = x.subs.filter(s => /5 BR/.test(s.title)).map(s => s.hrs), h2 = x.subs.filter(s => /2 BR/.test(s.title)).map(s => s.hrs);
  ok(h5.every(h => h == 4) && h2.every(h => h == 1.5), 'Apply: 5BR items 4h each, 2BR 1.5h each (base 1h × weight)');
  await t.click('#tmWun'); x = await T(); ok(x.subs.every(s => s.hrs == null), 'Undo puts the old times back');
  await t.click('#tmWgo'); await t.click('#tmMode [data-tmo="it"]');
  // day picking in the overview
  await t.click('.tmov[data-tday="2026-12-15"]');
  ok(await t.evaluate(() => [...document.querySelectorAll('.tmfc')].map(e => e.getAttribute('data-tday')).join() == '2026-12-15'), 'click 15 Dec in 2 → only 15 Dec in 3');
  await t.click('.tmov[data-tday="2026-12-17"]', { modifiers: ['Control'] });
  ok(await t.evaluate(() => [...document.querySelectorAll('.tmfc')].map(e => e.getAttribute('data-tday')).join() == '2026-12-15,2026-12-17'), 'Ctrl+click 17 Dec → 15 + 17');
  await t.click('.tmov[data-tday="2026-12-18"]', { modifiers: ['Shift'] });
  ok(await t.evaluate(() => [...document.querySelectorAll('.tmfc')].map(e => e.getAttribute('data-tday')).join() == '2026-12-17,2026-12-18'), 'Shift+click = a range (17 → 18)');
  await t.click('.tmov[data-tday="2026-12-14"]'); await t.click('.tmov[data-tday="2026-12-16"]', { modifiers: ['Shift'] });
  ok(await t.evaluate(() => document.querySelectorAll('.tmfc').length == 3), 'Mon 14 → Shift Wed 16 = 3 cards');
  // distribute over the days shown
  await t.evaluate(() => { const r = document.getElementById('tmDist'); r.click(); });
  await t.evaluate(() => { const m = [...document.querySelectorAll('#menu .mi')].find(e => /All 40 open item\(s\) → the 3 day/.test(e.innerText)); m.click(); });
  x = await T(); const used = [...new Set(x.subs.map(s => s.plan))].sort();
  ok(used.join() == '2026-12-14,2026-12-15,2026-12-16', 'Distribute → all 40 items shared over the 3 days shown');
  const per = used.map(d => x.subs.filter(s => s.plan == d).reduce((a, s) => a + hrsOfX(s), 0));
  function hrsOfX(s) { return s.hrs == null ? 1 : s.hrs; }
  ok(Math.max(...per) - Math.min(...per) <= 4.5, 'evenly by hours (' + per.join(' / ') + ')');
  await t.click('#tmMoveB').then(() => t.click('#tmUndo')); x = await T(); ok(x.subs.every(s => !s.plan), 'Undo takes them off again');
  // distribute Start to Finish, picked only
  await t.evaluate(() => { TM.sel = {}; for (let i = 0; i < 10; i++) TM.sel[i] = 1; tmPaint(); document.getElementById('tmDist').click(); });
  await t.evaluate(() => { const m = [...document.querySelectorAll('#menu .mi')].find(e => /10 picked item\(s\) → Start to Finish/.test(e.innerText)); m.click(); });
  x = await T(); const p10 = x.subs.slice(0, 10).map(s => s.plan), rest = x.subs.slice(10).filter(s => s.plan).length;
  ok(p10.every(p => p >= '2026-12-14' && p <= '2026-12-18') && new Set(p10).size >= 4 && rest == 0, 'picked 10 → spread Mon 14 to Fri 18 only (' + [...new Set(p10)].length + ' days), the others untouched');
  // status per item
  await t.evaluate(() => { TM.sel = {}; tmPaint(); data.tmSelD = ['2026-12-14']; save(); render(); });
  const k = await t.evaluate(() => +document.querySelector('.tmfc .tmic').getAttribute('data-ti'));
  await t.click('.tmfc .tmic[data-ti="' + k + '"] .tmst');
  await t.evaluate(() => { const m = [...document.querySelectorAll('#menu .mi')].find(e => /^In progress/.test(e.innerText.trim())); m.click(); });
  x = await T(); ok(x.subs[k].status == 'Doing', 'status chip on a card → In progress');
  await t.evaluate(() => { TM.sel = { 0: 1, 1: 1, 2: 1 }; tmPaint(); });
  await t.click('#tmList .tqr[data-ti="0"] .tmst');
  await t.evaluate(() => { const m = [...document.querySelectorAll('#menu .mi')].find(e => /Done \(3 picked\)/.test(e.innerText)); m.click(); });
  x = await T(); ok([0, 1, 2].every(i => x.subs[i].status == 'Done' && x.subs[i].doneOn == '2026-12-13'), 'status chip on a picked row → all 3 picked Done');
  // compact card 1: the toolbar is one line
  await t.evaluate(() => { TM.sel = {}; delete data.tmSelD; data.tmShow = 'all'; save(); render(); });
  ok(await t.evaluate(() => { const b = document.querySelector('.tq1 .tqbar'); return b.getBoundingClientRect().height < 40; }), 'card 1 toolbar on one line (' + await t.evaluate(() => Math.round(document.querySelector('.tq1 .tqbar').getBoundingClientRect().height)) + 'px)');
  // double-click an item = next status
  await t.evaluate(() => { const x = byId(window.__T); x.subs[5].status = 'To do'; save(); render(); });
  await t.dblclick('#tmList .tqr[data-ti="5"] .c2'); x = await T(); ok(x.subs[5].status == 'Doing', 'double-click an item: To do → In progress');
  await t.dblclick('#tmList .tqr[data-ti="5"] .c2'); x = await T(); ok(x.subs[5].status == 'Done', '... again → Done');
  await t.dblclick('#tmList .tqr[data-ti="5"] .c2'); x = await T(); ok(x.subs[5].status == 'To do', '... again → To do');
  // double-click a group heading = all items in it
  const g2 = await t.evaluate(() => document.querySelectorAll('#tmList .tqg')[1].getAttribute('data-tg'));
  await t.dblclick('#tmList .tqg[data-tg="' + g2 + '"]'); x = await T();
  const inG = x.subs.filter(s => s.grp == g2);
  ok(inG.length == 20 && inG.every(s => s.status == 'Doing'), 'double-click the ' + g2 + ' heading → all 20 items In progress');
  await t.dblclick('#tmList .tqg[data-tg="' + g2 + '"]'); x = await T(); ok(x.subs.filter(s => s.grp == g2).every(s => s.status == 'Done'), '... again → all Done');
  ok(x.subs.filter(s => s.grp != g2 && s.status == 'Done').length <= 4, 'the other group is not touched');
  await page.screenshot({ path: out + '/t136.png' });
};
