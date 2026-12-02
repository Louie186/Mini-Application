// Task window: checklist items that are drawings show the drawing number and the description in their own columns; editing the description keeps "number – description"
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const a = blank(); a.title = 'Print set'; addTask(a);
    a.subs = [{ code: 'TL-001.1', title: 'T1-ZZ-DR-A-2101 – Serviced Apartment 1BR Type A - Plan', status: 'To do', refs: [], dwg: 'T1-ZZ-DR-A-2101' },
      { code: 'TL-001.2', title: 'Check the legend', status: 'To do', refs: [] }]; save(); window.__a = a.id; edit(a); });
  await page.waitForTimeout(150);
  const h = await t.evaluate(() => [...document.querySelectorAll('#subs th')].map(x => x.innerText.trim()).join('|'));
  ok(/Drawing\|Description/.test(h), 'columns: Drawing | Description: ' + h);
  const r = await t.evaluate(() => { const rows = document.querySelectorAll('#subs tr[data-si]'); return [...rows].map(tr => (tr.querySelector('.sNo') ? tr.querySelector('.sNo').innerText : '') + ' | ' + tr.querySelector('.sT').value); });
  ok(r[0] == 'T1-ZZ-DR-A-2101 | Serviced Apartment 1BR Type A - Plan', 'drawing item: number on its own, description on its own: ' + r[0]);
  ok(r[1] == ' | Check the legend', 'an item that is not a drawing: no number, its text as the description');
  await page.screenshot({ path: out + '/m_task_subs_split.png' });
  await t.fill('#subs tr[data-si="0"] .sT', 'Serviced Apartment 1BR Type A - Plan (rev)'); await t.fill('#subs tr[data-si="1"] .sT', 'Check the legend and north point');
  await t.click('#eOk'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const s = byId(window.__a).subs; return s[0].title == 'T1-ZZ-DR-A-2101 – Serviced Apartment 1BR Type A - Plan (rev)' && s[1].title == 'Check the legend and north point' && s[0].dwg == 'T1-ZZ-DR-A-2101'; }), 'saved: the drawing item keeps "number – description"; the other is just its text');
};
