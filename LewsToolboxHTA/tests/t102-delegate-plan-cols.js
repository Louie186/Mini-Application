// Delegate: the plan day from Tasks (Planner / Plan by day) shows as the item's Due (📅), late in red; changes follow. Column widths: drag a title's edge, every card follows, kept; double-click = back to normal
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(500); const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-08'; const a = blank(); a.title = '30000 Series update'; a.who = 'Lew'; a.due = '2026-12-01'; addTask(a); for (let i = 0; i < 6; i++) a.subs.push({ code: a.code + '.' + (i + 1), title: '5013-KEO-T1-ZZ-SEC-INT-' + (30100 + i) + ' – UNIT ' + i, who: 'Lew', status: 'To do', refs: [] }); save(); });
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(500); const d = page.frame({ url: /delegate\.html/ });
  await d.evaluate(() => { LT.today = () => '2026-12-08'; const T = LT.readJson(LT.dataPath('tracker.json')); fromLog(T.tasks[0]); $('send').style.display = 'none'; });
  // plan in the Planner (Tasks)
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(200);
  await t.evaluate(() => { const a = byCode('TL-001'); pnMove(a, [0, 1], '2026-12-08'); pnMove(a, [2, 3], '2026-12-10'); pnMove(a, [4], '2026-12-07'); });
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(300);
  await d.evaluate(() => { render(); });
  const P = await d.evaluate(() => findTask('TL-001').subs.map(s => s.plan || '-').join(','));
  ok(P == '2026-12-08,2026-12-08,2026-12-10,2026-12-10,2026-12-07,-', 'the plan days from the Planner reach the Delegate items: ' + P);
  const cells = await d.evaluate(() => [...document.querySelectorAll('tr[data-of="TL-001"]:not(.dih)')].map(r => r.cells[[...document.querySelectorAll('tr.dih th')].findIndex(th => /^Due/.test(th.innerText))].innerText.trim()));
  ok(/📅 Today/.test(cells[0]) && /📅 Thu 10 Dec/.test(cells[2]) && /📅 Mon 7 Dec\s+late/.test(cells[4]) && /Tue 1 Dec/.test(cells[5]) && !/📅/.test(cells[5]), 'Delegate Due shows the plan day (📅 Today · 📅 Thu 10 Dec · 📅 Mon 7 Dec late); an item with no plan day keeps the task due: ' + cells.join(' | '));
  // move one again in Tasks: follows
  await page.click('.nb[data-k="tracker"]'); await t.evaluate(() => pnMove(byCode('TL-001'), [2], '2026-12-11'));
  ok(await d.evaluate(() => findTask('TL-001').subs[2].plan == '2026-12-11'), 'moved again in the Planner: Delegate follows');
  // an own due in Delegate wins
  await page.click('.nb[data-k="delegate"]'); await d.evaluate(() => { findTask('TL-001').subs[3].due = '2026-12-15'; save(); render(); });
  ok(await d.evaluate(() => { const r = [...document.querySelectorAll('tr[data-of="TL-001"]:not(.dih)')][3]; return /Tue 15 Dec/.test(r.innerText) && !/📅/.test(r.innerText); }), 'a Due typed for the item itself is shown instead');
  await page.screenshot({ path: out + '/m_delegate_plan.png' });
  // column widths
  const fr = await (await d.frameElement()).boundingBox();
  const h = await d.evaluate(() => { const th = [...document.querySelectorAll('tr.dih th')].find(x => /^Assigned/.test(x.innerText)), r = th.querySelector('.crz').getBoundingClientRect(); return { x: r.left + 3, y: r.top + r.height / 2, w: th.offsetWidth }; });
  await page.mouse.move(fr.x + h.x, fr.y + h.y); await page.mouse.down(); await page.mouse.move(fr.x + h.x + 80, fr.y + h.y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(100);
  const w2 = await d.evaluate(() => [...document.querySelectorAll('tr.dih th')].find(x => /^Assigned/.test(x.innerText)).offsetWidth);
  ok(w2 > h.w + 50 && await d.evaluate(() => data.colW && data.colW['assigned to'] > 150), 'drag the edge of "Assigned to": wider (' + h.w + ' → ' + w2 + ' px), remembered');
  await d.evaluate(() => render());
  ok(await d.evaluate(() => [...document.querySelectorAll('tr.dih th')].find(x => /^Assigned/.test(x.innerText)).offsetWidth) > h.w + 50, 'drawn again: the width stays');
  const z = await d.evaluate(() => { const r = [...document.querySelectorAll('tr.dih th')].find(x => /^Assigned/.test(x.innerText)).querySelector('.crz').getBoundingClientRect(); return { x: r.left + 3, y: r.top + r.height / 2 }; });
  await page.mouse.dblclick(fr.x + z.x, fr.y + z.y); await page.waitForTimeout(100);
  ok(await d.evaluate(() => !(data.colW || {})['assigned to']), 'double-click the edge: back to normal');
};
