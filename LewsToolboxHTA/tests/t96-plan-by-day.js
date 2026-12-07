// Tasks: Plan by day - how many checklist items a day (or finish by a date), the day each item gets done, per person, work days;
// Keep the plan (each item's planned day, optional Due); the list shows ahead / behind; Copy as text
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  // a Monday start, so the work days are easy to check: 2026-12-07 is a Monday
  await t.evaluate(() => { const x = blank(); x.title = '30000 Series update'; x.project = 'Akala'; x.due = '2026-12-11'; addTask(x);
    for (let i = 0; i < 108; i++) x.subs.push({ code: x.code + '.' + (i + 1), title: '5013-KEO-T1-ZZ-SEC-INT-' + (30100 + i) + ' - UNIT TYPE - SECTIONAL ELEVATIONS', who: i % 2 ? 'Moataz' : 'Lew', status: i < 28 ? 'Done' : 'To do', refs: [] });
    window.__id = x.id; data.view = 'all'; save(); render(); });
  await t.evaluate(() => { const o = LT.today; LT.today = () => '2026-12-07'; window.__restore = o; });
  await t.evaluate(() => edit(data.tasks.find(k => k.id == window.__id))); await t.click('#ePlan'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('pl').style.display == 'block' && $('plEnd').value == '11/12/2026' && +$('plPer').value == 16), 'Plan by day opens on the due date (Fri 11 Dec): 80 to go in 5 work days = 16 a day');
  ok(await t.evaluate(() => /80<\/b> to go \(28 of 108 done\)/.test($('plSum').innerHTML) && /Fri 11 Dec/.test($('plSum').innerText) && /by the due date/.test($('plSum').innerText)), '... "80 to go (28 of 108 done) · 16 a day · 5 work days → the last one Fri 11 Dec ✔ by the due date"');
  await t.fill('#plPer', '10'); await t.evaluate(() => $('plPer').onkeyup());
  ok(await t.evaluate(() => PL.g.finish == '2026-12-16' && PL.g.dates.filter(d => PL.g.day[d].length).length == 8 && !PL.g.dates.some(d => d == '2026-12-12' || d == '2026-12-13')), '10 a day: 8 work days, weekend skipped - the last one Wed 16 Dec');
  ok(await t.evaluate(() => /3 work day\(s\) after the due date/.test($('plSum').innerText) && /To finish by the due date: 16 a day/.test($('plSum').innerText)), '... "⚠ 3 work days after the due date · To finish by the due date: 16 a day"');
  ok(await t.evaluate(() => { const r = document.querySelectorAll('#plTbl tr'); return r.length == 11 && /Mon 7 Dec/.test(r[1].innerText) && /38 \/ 108/.test(r[1].innerText) && /30128/.test(r[1].innerText); }), 'day by day: Mon 7 Dec - 10 items (30128…), 38 / 108 done by then (+ 2 empty days after the last one, to drop onto)');
  await t.click('#plByP'); await page.waitForTimeout(50);
  ok(await t.evaluate(() => PL.g.finish == '2026-12-10' && /Lew 40 → Thu 10 Dec/.test($('plSum').innerText) && /Moataz 40/.test($('plSum').innerText)), 'a day per person: Lew 40 and Moataz 40, 10 a day each → Thu 10 Dec');
  await page.screenshot({ path: out + '/m_plan_by_day.png' });
  await t.evaluate(() => { $('plByP').checked = false; const c = document.querySelector('#plDays input[data-pd="6"]'); c.checked = true; $('plDays').onclick({ target: c }); });
  ok(await t.evaluate(() => PL.g.day['2026-12-12'] && PL.g.day['2026-12-12'].length > 0), 'tick Sat: Saturdays are work days too');
  await t.evaluate(() => { const c = document.querySelector('#plDays input[data-pd="6"]'); c.checked = false; $('plDays').onclick({ target: c }); $('plByP').checked = false; plDraw(); });
  await t.evaluate(() => { window.__cp = ''; LT.copyText = s => { window.__cp = s; return true; }; }); await t.click('#plCopy');
  ok(await t.evaluate(() => /Mon 7 Dec: 10 - 30128/.test(window.__cp) && /the last one Wed 16 Dec/.test(window.__cp)), 'Copy as text: the plan for an email / Teams');
  await t.click('#plOk'); await t.click('#eOk'); await page.waitForTimeout(100);
  const T = await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return { plan: x.plan, p0: x.subs[28].plan, p79: x.subs[107].plan, due: x.subs[28].due }; });
  ok(T.plan && T.plan.per == 10 && T.plan.finish == '2026-12-16' && T.p0 == '2026-12-07' && T.p79 == '2026-12-16' && !T.due, 'Keep this plan + Save: each open item has its day (the Due left as it was)');
  ok(await t.evaluate(() => /📅 10 behind/.test($('main').innerText)), 'the list: 📅 10 behind (10 planned for today, none done yet)');
  await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); for (let i = 28; i < 40; i++) x.subs[i].status = 'Done'; save(); render(); });
  ok(await t.evaluate(() => /📅 2 ahead/.test($('main').innerText) && data.tasks.find(k => k.id == window.__id).subs[30].doneOn == '2026-12-07'), '12 done today: 📅 2 ahead (and each item keeps the day it was done)');
  await t.click('#main [data-plan]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('pl').style.display == 'block' && /12 done → 2 ahead/.test($('plState').innerText.replace(/\s+/g, ' ')) || /2 ahead/.test($('plState').innerText)), 'click 📅: the plan opens with where it stands');
  await t.evaluate(() => { $('plDue').checked = true; }); await t.click('#plOk');
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs[40].due == '2026-12-08' && x.subs[107].due >= '2026-12-14'; }), 'also set each item\'s Due: the planned day becomes the Due (Calendar / Week plan / Delegate)');
  await t.evaluate(() => LT.today = window.__restore);
};
