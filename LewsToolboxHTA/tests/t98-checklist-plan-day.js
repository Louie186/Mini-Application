// Tasks > Checklist view: the "Plan day" column (from Plan by day) - Excel-like filter by day, sort by it, and a quick "Plan: today / next work day / this week / late / not planned"
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-08';   // a Tuesday
    const x = blank(); x.title = '30000 Series update'; x.project = 'Akala'; addTask(x);
    for (let i = 0; i < 30; i++) x.subs.push({ code: x.code + '.' + (i + 1), title: '5013-KEO-T1-ZZ-SEC-INT-' + (30100 + i) + ' - SECTIONAL ELEVATIONS', who: 'Lew', status: i < 4 ? 'Done' : 'To do', refs: [] });
    const y = blank(); y.title = 'No plan here'; addTask(y); y.subs.push({ code: y.code + '.1', title: 'something', who: '', status: 'To do', refs: [] });
    save(); window.__id = x.id; });
  // plan it: 6 a day from Mon 7 Dec (4 done before) -> Mon 7: 6, Tue 8: 6, Wed 9: 6, Thu 10: 6, Fri 11: 2
  await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); PL = { t: x, dlg: false, days: [0, 1, 1, 1, 1, 1, 0], byP: false, last: 'per', open: {}, sel: {}, manual: false, assign: {} }; $('plStart').value = '07/12/2026'; $('plPer').value = 6; $('plEnd').value = ''; $('plDue').checked = false; plDraw(); plApply(); });
  await t.evaluate(() => { data.view = 'ck'; data.ckShow = 'all'; data.ckTask = ''; data.ckFlt = {}; data.ckPlan = ''; save(); render(); }); await page.waitForTimeout(150);
  const heads = await t.evaluate(() => [...document.querySelectorAll('.cksec')].map(s => [...s.querySelectorAll('tr:first-child th')].map(h => h.innerText.replace(/[▲▼▾\s]+$/g, '').trim()).join('|')));
  ok(/Who\|Plan day\|Due/.test(heads[0]) && !/Plan day/.test(heads[1]), 'Checklist: a "Plan day" column on the planned task (not on a task without a plan)');
  ok(await t.evaluate(() => { const r = [...document.querySelectorAll('.cksec')][0].querySelectorAll('td.ckpl'); return /Mon 7 Dec/.test(r[4].innerText) && r[4].classList.contains('bad') && /Today/.test(r[10].innerText) && /Fri 11 Dec/.test(r[29].innerText); }), 'each item shows its day: Mon 7 Dec (passed, not done = red ⚠), Today, … Fri 11 Dec');
  await t.click('.cksec >> nth=0 >> .ckfb[data-ckfc="plan"]'); await page.waitForTimeout(100);
  const vals = await t.evaluate(() => [...document.querySelectorAll('#ckFl label[data-ckfv]')].map(l => l.innerText.trim()));
  ok(vals.length == 7 && /^Mon 7 Dec/.test(vals[0]) && /^Fri 11 Dec/.test(vals[4]) && /Blanks/.test(vals[6]) || /Blanks/.test(vals[vals.length - 1]), 'filter on Plan day: the days in date order (Mon 7 … Fri 11), with how many: ' + vals.join(' / '));
  await t.click('#ckFall'); await t.evaluate(() => { [...document.querySelectorAll('#ckFl label[data-ckfv]')].find(x => /Wed 9 Dec/.test(x.innerText)).querySelector('input').click(); }); await t.click('#ckFok'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => document.querySelectorAll('.cksec')[0].querySelectorAll('tr[data-ck]').length == 6 && /Showing 6/.test(document.querySelector('.cksub').innerText)), 'tick only Wed 9 Dec: the 6 items for that day (and "Showing 6")');
  await page.screenshot({ path: out + '/m_checklist_plan_day.png' });
  await t.evaluate(() => { data.ckFlt = {}; save(); render(); });
  await t.selectOption('#ckP', 'today'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => document.querySelectorAll('tr[data-ck]').length == 6 && /Filtered on Plan \(today\)/.test(document.querySelector('.ckfltbar').innerText)), 'Plan: today - the 6 items planned for today');
  await t.selectOption('#ckP', 'late'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => document.querySelectorAll('tr[data-ck]').length == 6 && [...document.querySelectorAll('td.ckpl')].every(c => /Mon 7 Dec/.test(c.innerText))), 'Plan: late - planned on a day that passed and not done (the 6 of Mon 7 Dec)');
  await t.selectOption('#ckP', 'week'); ok(await t.evaluate(() => document.querySelectorAll('tr[data-ck]').length == 26), 'Plan: this week - everything planned up to Sunday, still to do (26)');
  await t.selectOption('#ckP', 'tomorrow'); ok(await t.evaluate(() => document.querySelectorAll('tr[data-ck]').length == 6 && /Wed 9 Dec/.test(document.querySelector('td.ckpl').innerText)), 'Plan: next work day - Wed 9 Dec (6)');
  await t.selectOption('#ckP', 'none'); ok(await t.evaluate(() => document.querySelectorAll('tr[data-ck]').length == 5), 'Plan: not planned - the 4 done before the plan + the item of the task without a plan');
  await t.click('#ckFclrAll'); ok(await t.evaluate(() => !data.ckPlan && $('ckP').value == ''), 'Clear all filters: the Plan pick too');
  await t.click('.cksec >> nth=0 >> [data-cksort="plan"]'); ok(await t.evaluate(() => { const c = [...document.querySelectorAll('.cksec')][0].querySelectorAll('td.ckpl'); return /Mon 7 Dec/.test(c[0].innerText) && /Fri 11 Dec/.test(c[25].innerText); }), 'sort by Plan day');
};
