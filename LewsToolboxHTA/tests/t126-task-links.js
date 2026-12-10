// Tasks › Task manager step 4: links to a whole task or only some of its items (Waits for… dialog, row picking), on hold until those items are done
// (then "can continue" + bell), real finish dates through the chain (my hours a day / planned days, moved after what it waits for), Unlink
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10'; window.confirm = () => true;   // Thu
    const mk = (title, due, items, hpd) => { const x = blank(); x.title = title; x.due = due; addTask(x); items.forEach((w, i) => x.subs.push({ code: x.code + '.' + (i + 1), title: w[0], hrs: w[1], status: 'To do', refs: [] })); if (hpd) x.plan = { start: '2026-12-10', per: 0, byP: false, days: plDaysOn(), at: '2026-12-10', manual: true, hpd: hpd }; return x; };
    const A = mk('MIDP update', '2026-12-15', [['T1 wall types', 2], ['T2 wall types', 2], ['Podium', 4]], 2);       // 8h at 2h/day = 4 work days -> Tue 15
    const B = mk('Update walls', '2026-12-17', [['W01', 2], ['W02', 2]], 2);                                          // 4h = 2 days
    const C = mk('Wall schedules issue', '2026-12-21', [['Schedules', 3]], 3);                                       // 1 day
    linkTasks(B, C); window.__A = A.id; window.__B = B.id; window.__C = C.id; data.pnTask = B.id; data.view = 'tm'; TM.lk = true; save(); render(); });
  const T = (k) => t.evaluate((k) => { RF = {}; const x = byId(window['__' + k]); const f = realFin(x); return { fin: f.fin, by: f.by && f.by.code, hold: holdOf(x).map(p => p.code).join() }; }, k);
  let b = await T('B'); ok(b.fin == '2026-12-11' && !b.by && !b.hold, 'B alone: 4h at 2h/day → really done Fri 11 Dec (' + JSON.stringify(b) + ')');
  // link B -> only 2 items of A
  await t.click('#tmLink'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => $('lk').style.display == 'block' && /Update walls/.test($('lkLead').innerText)), 'Waits for… opens a dialog for this task');
  await t.selectOption('#lkT', await t.evaluate(() => window.__A)); await page.waitForTimeout(100);
  await t.click('#lkIt [data-lki="0"]'); await t.click('#lkIt [data-lki="1"]', { modifiers: ['Shift'] });
  ok(await t.evaluate(() => $('lkSome').checked && /2 of 3 items picked/.test($('lkN').innerText)), 'clicking an item = "only some of its items" · click + Shift = 2 of 3 picked');
  await t.fill('#lkWhy', 'needs the wall types'); await t.click('#lkOk'); await page.waitForTimeout(200);
  ok(await t.evaluate(() => { const B = byId(window.__B); return B.after.indexOf(window.__A) >= 0 && B.afterIt[window.__A].join() == '0,1' && B.holdWhy == 'needs the wall types'; }), 'Link: B waits for A, only items 1 + 2 (why kept)');
  b = await T('B'); ok(b.hold == 'TL-001' && b.by == 'TL-001', 'B is on hold, waiting for TL-001 (' + JSON.stringify(b) + ')');
  // A items not planned -> ready = A's real finish (Tue 15) -> B starts Wed 16, 2 days -> Thu 17
  ok(b.fin == '2026-12-17', 'A\'s items have no day → ready when A is done (Tue 15) → B really done Thu 17 Dec');
  // plan the 2 items early -> B earlier
  await t.evaluate(() => { const A = byId(window.__A); A.subs[0].plan = '2026-12-10'; A.subs[1].plan = '2026-12-11'; save(); render(); });
  b = await T('B'); ok(b.fin == '2026-12-15', 'A\'s 2 items planned Thu 10 / Fri 11 → B starts Mon 14 → really done Tue 15 Dec (' + b.fin + ')');
  const c = await T('C'); ok(c.fin == '2026-12-16' && c.by == 'TL-002', 'the chain ripples: C waits for B (Tue 15) → C really done Wed 16 Dec (' + JSON.stringify(c) + ')');
  // UI
  ok(await t.evaluate(() => /Really done Tue 15 Dec – waits for TL-001 \(ready ~Fri 11 Dec\)/.test($('tmReal').innerText)), 'top chip: "Really done Tue 15 Dec – waits for TL-001 (ready ~Fri 11 Dec)"');
  const links = await t.evaluate(() => [...document.querySelectorAll('.tmlk')].map(e => e.innerText.replace(/\s+/g, ' ')));
  ok(links.length == 2 && /Waits for TL-001 MIDP update/.test(links[0]) && /0\/2 of its items done: T1 wall types, T2 wall types/.test(links[0]) && /Then TL-003 Wall schedules issue really done Wed 16 Dec/.test(links[1]), 'Links card: waits for TL-001 (0/2 of its items done: T1, T2) · then TL-003 really done Wed 16 Dec (' + links.join(' / ') + ')');
  const ch = await t.evaluate(() => [...document.querySelectorAll('.tmch1')].map(e => e.innerText.replace(/\s+/g, ' ')));
  ok(ch.length == 3 && /TL-001.*Tue 15 Dec/.test(ch[0]) && /TL-002.*Tue 15 Dec/.test(ch[1]) && /TL-003.*Wed 16 Dec/.test(ch[2]), 'the chain: TL-001 → TL-002 → TL-003 with real finish dates (' + ch.join(' | ') + ')');
  // late: A slips, C's due passes
  await t.evaluate(() => { const A = byId(window.__A); A.subs[0].plan = '2026-12-18'; save(); render(); });
  const c2 = await T('C'); ok(c2.fin == '2026-12-23', 'an A item slips to Fri 18 → B Tue 22 → C really done Wed 23 Dec (' + c2.fin + ')');
  ok(await t.evaluate(() => /bad/.test($('tmReal').className) && /⚠/.test($('tmReal').innerText)), 'B really done after its due date (17 Dec) → red ⚠');
  ok(await t.evaluate(() => { const r = [...document.querySelectorAll('.tmch1')]; return /Fri 18 Dec/.test(r[0].innerText) && !!r[0].querySelector('.bad'); }), 'the chain: TL-001 now really done Fri 18 Dec (its item is planned then) - red, after its due date');
  await page.screenshot({ path: out + '/t126-links.png' });
  // release when the items are done (not the whole of A)
  await t.evaluate(() => { const A = byId(window.__A); A.subs[0].status = 'Done'; A.subs[1].status = 'Done'; save(); render(); });
  ok(await t.evaluate(() => { const B = byId(window.__B); return !holdOf(B).length && B.released && B.released.by == 'TL-001' && byId(window.__A).status != 'Done'; }), 'A\'s 2 items done (A still open) → B can continue (released by TL-001)');
  ok(await t.evaluate(() => !document.querySelector('#tmReal') && /✔ ready/.test(document.querySelector('.tmlk').innerText)), 'the link shows ✔ ready, no "really done" warning');
  // whole-task link + unlink
  await t.click('.tmlk [data-unlk]'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const B = byId(window.__B); return (B.after || []).indexOf(window.__A) < 0 && !(B.afterIt || {})[window.__A]; }), '× Unlink: B no longer waits for A');
  await t.click('#tmLink'); await t.selectOption('#lkT', await t.evaluate(() => window.__A)); await t.click('#lkOk'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const B = byId(window.__B); return B.after.indexOf(window.__A) >= 0 && !(B.afterIt || {})[window.__A] && holdOf(B).length == 1; }), 'Waits for the whole task: on hold until all of A is done');
  // a loop can't be made
  await t.evaluate(() => { const D = blank(); D.title = 'Door schedule'; addTask(D); window.__D = D.id; data.pnTask = window.__A; render(); });
  await t.click('#tmLink'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => [...$('lkT').options].every(o => o.value != window.__B && o.value != window.__C) && [...$('lkT').options].some(o => o.value == window.__D) && $('lk').style.display == 'block'), 'A can\'t wait for B or C (they wait for A) - no loops');
  await t.click('#lkNo');
};
