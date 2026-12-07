// Delegate: opening a long task never squashes the selection bar, and the columns don't move when a task is opened or folded
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.evaluate(() => { const subs = []; for (let i = 0; i < 108; i++) subs.push({ code: 'TL-028.' + (i + 1), title: '5013-KEO-T1-ZZ-SEC-INT-' + (30100 + i) + ' - SECTIONAL ELEVATIONS', who: 'Lew', due: '', status: 'Not started', notes: '', refs: [] });
    LT.saveJson(LT.dataPath('delegate.json'), { seq: 28, groups: [], tasks: [{ id: 'a', code: 'TL-023', title: 'PSPC FF&E + RCP', who: 'North Egypt', due: '', status: 'Not started', subs: [{ code: 'TL-023.1', title: 'one', who: '', due: '', status: 'Not started', notes: '', refs: [] }], history: [], collapsed: true },
      { id: 'b', code: 'TL-028', title: '30000 Series update', who: 'Internal team', due: '', status: 'Not started', subs: subs, history: [], collapsed: true }] }); });
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(800);
  const d = page.frame({ url: /delegate\.html/ }); await d.evaluate(() => { load(); view = 'list'; render(); });
  await d.click('#main tr.task td.dcode >> nth=0'); await page.waitForTimeout(100);
  const before = await d.evaluate(() => ({ bar: $('selBar').offsetHeight, x: document.querySelectorAll('#main tr.task')[0].cells[3].getBoundingClientRect().left }));
  await d.evaluate(() => { findTask('TL-028').collapsed = false; render(); }); await page.waitForTimeout(150);
  const after = await d.evaluate(() => ({ bar: $('selBar').offsetHeight, x: document.querySelectorAll('#main tr.task')[0].cells[3].getBoundingClientRect().left, sh: $('main').scrollHeight > $('main').clientHeight }));
  ok(after.sh && before.bar > 20 && after.bar == before.bar, 'open a task with 108 items: the selection bar keeps its height (' + before.bar + ' → ' + after.bar + 'px)');
  ok(Math.abs(after.x - before.x) < 1, 'the columns of the other tasks stay where they were (' + before.x + ' → ' + after.x + ')');
  await page.screenshot({ path: out + '/m_delegate_open_long.png' });
};
