// Tasks › Planner: "Move what's left" - open items on days that have gone go to the next work days (from today), checked first, then Move; Undo puts them back
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10';   // a Thursday
    const x = blank(); x.title = 'Update walls - ARC models'; x.due = '2026-12-19'; addTask(x);
    const P = ['2026-12-08', '2026-12-08', '2026-12-09', '2026-12-09', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-11'];
    for (let i = 0; i < 8; i++) x.subs.push({ code: x.code + '.' + (i + 1), title: 'W0' + (i + 1) + ' wall type', who: i < 4 ? 'Lew' : 'Sam', status: i == 0 || i == 2 ? 'Done' : 'To do', plan: P[i], refs: [] });
    x.plan = { start: '2026-12-08', per: 2, byP: false, days: [0, 1, 1, 1, 1, 1, 0], at: '2026-12-08', finish: '2026-12-11' };
    save(); window.__id = x.id; data.pnTask = x.id; data.view = 'plan'; render(); });
  const T = () => t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs.map(s => s.plan).join(','); });
  ok(await t.evaluate(() => /Move what.s left \(3 late\)/.test($('pnLate').innerText)), 'Planner: "↻ Move what\'s left (3 late)" - W02, W04, W05 (open, on 8 and 9 Dec); done ones and today\'s don\'t count');
  await t.click('#pnLate'); await page.waitForTimeout(150);
  const d = await t.evaluate(() => ({ per: $('mvPer').value, rows: [...document.querySelectorAll('#mvTbl tr')].slice(1).map(r => r.innerText.replace(/\s+/g, ' ')), sum: $('mvSum').innerText, first: $('mvFirst').innerText }));
  ok(d.per == '2' && d.rows.length == 3, 'the check: 3 rows, at most 2 a day (the plan\'s number)');
  // today (10th) has 1 already -> 1 more fits; Fri 11th has 2 -> full; Mon 15th gets 2
  ok(/\.2 .*Tue 8 Dec.*Thu 10 Dec/.test(d.rows[0]) && /\.4 .*Wed 9 Dec.*Mon 14 Dec/.test(d.rows[1]) && /\.5 .*Wed 9 Dec.*Mon 14 Dec/.test(d.rows[2]), 'counts what is already planned: W02 → today (1 free place), Fri is full, W04 + W05 → Mon 14 (skips the weekend) (' + d.rows.join(' | ') + ')');
  ok(/last one on Mon 14 Dec/.test(d.sum) && /by the due date/.test(d.sum), 'the summary: last one Mon 14 Dec, by the due date');
  ok(await T() == '2026-12-08,2026-12-08,2026-12-09,2026-12-09,2026-12-09,2026-12-10,2026-12-11,2026-12-11', 'nothing moved yet (check first)');
  await t.click('#mvOne'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => [...document.querySelectorAll('#mvTbl tr')].slice(1).every(r => /Thu 10 Dec\s*$/.test(r.innerText.trim()))), '"All onto Thu 10 Dec": every late item goes to today');
  await t.click('#mvSpread'); await t.fill('#mvPer', '5'); await t.evaluate(() => $('mvPer').onkeyup()); await page.waitForTimeout(100);
  ok(await t.evaluate(() => [...document.querySelectorAll('#mvTbl tr')].slice(1).every(r => /Thu 10 Dec\s*$/.test(r.innerText.trim()))), 'at most 5 a day: all 3 fit today');
  await t.fill('#mvPer', '2'); await t.evaluate(() => $('mvPer').onkeyup());
  await page.screenshot({ path: out + '/t123-move.png' });
  await t.click('#mvOk'); await page.waitForTimeout(200);
  ok(await T() == '2026-12-08,2026-12-10,2026-12-09,2026-12-14,2026-12-14,2026-12-10,2026-12-11,2026-12-11', 'Move: W02 → 10 Dec, W04 + W05 → 14 Dec; done items keep their day');
  ok(await t.evaluate(() => !$('pnLate') && /Undo move \(3\)/.test($('pnUndoMv').innerText)), 'nothing late any more; "↶ Undo move (3)" in the bar');
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.plan.finish == '2026-12-14' && x.plan.manual; }), 'the plan\'s last day is now Mon 14 Dec');
  await t.click('#pnUndoMv'); await page.waitForTimeout(150);
  ok(await T() == '2026-12-08,2026-12-08,2026-12-09,2026-12-09,2026-12-09,2026-12-10,2026-12-11,2026-12-11' && await t.evaluate(() => !!$('pnLate') && !$('pnUndoMv')), 'Undo: every item back on its old day');
  // due dates follow when the plan sets them
  await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); x.plan.setDue = true; x.subs.forEach(s => s.due = s.plan); save(); render(); });
  await t.click('#pnLate'); await t.click('#mvOk'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs[1].due == '2026-12-10' && x.subs[3].due == '2026-12-14'; }), 'when the plan sets each item\'s Due, the Due moves too');
  await t.click('#pnUndoMv'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs[1].due == '2026-12-08' && x.subs[3].due == '2026-12-09'; }), '... and Undo puts the Due back');
};
