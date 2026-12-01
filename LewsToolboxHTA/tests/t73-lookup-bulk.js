// Drawing Register > List lookup: tick several rows (click, shift-click, tick all) and set one model / Tower / Typology for all of them at once
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; ['50000', '50010', '50020', '55000', '55001', '55002'].forEach(n => { const k = '5013-KEO-ZZ-ZZ-DET-INT-' + n; D[k] = { num: k, title: 'TYPICAL DETAILS ' + n, cat: 'DETAILS', tower: '-', typo: '-', ok: true }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', setup: {}, rules: [], history: [], changes: {}, drawings: D, models: [{ tower: 'ZZ', typo: 'TYP', model: '5013-KEO-ZZ-ZZ-BIM-INT-10004', link: '' }, { tower: 'ZZ', typo: 'KIT', model: '5013-KEO-ZZ-ZZ-BIM-INT-10005', link: '' }] }); });
  await page.click('.nb[data-k="register"]'); await page.waitForTimeout(500); await page.mouse.move(900, 600);
  const r = page.frame({ url: /register\.html/ });
  await r.evaluate(() => { loadAll(); }); await r.click('#views [data-v="look"]'); await page.waitForTimeout(100);
  await r.fill('#lkText', ['50000', '50010', '50020', '55000', '55001', '55002'].map(n => '5013-KEO-ZZ-ZZ-DET-INT-' + n).join('\n')); await r.click('#lkGo'); await page.waitForTimeout(150);
  ok(await r.evaluate(() => $('lkT').querySelectorAll('input[data-lkt]').length == 6 && $('lkEditT').style.display == 'none'), 'every row has a tick box; "Edit ticked" shows only when something is ticked');
  // click row 1, shift-click row 4 = 4 rows
  await r.click('#lkT tr[data-lr="0"] td.small'); await r.click('#lkT tr[data-lr="3"] td.small', { modifiers: ['Shift'] });
  ok(await r.evaluate(() => Object.keys(LKT).length == 4 && /Edit 4 ticked/.test($('lkEditT').innerText) && $('lkT').querySelectorAll('tr.lkon').length == 4), 'click a row, shift-click another: 4 ticked (rows highlighted), "Edit 4 ticked"');
  await page.screenshot({ path: out + '/lookup_ticked.png' });
  await r.click('#lkEditT'); await page.waitForTimeout(150);
  ok(await r.evaluate(() => $('ovEdit').style.display == 'block' && /Set 4 drawings/.test($('edH').innerText)), 'Edit 4 ticked: one window for all 4');
  await r.evaluate(() => { edTab('boxes'); const s = $('edModelS'); s.value = [...s.options].find(o => /10004/.test(o.value || o.text)).value; s.onchange(); });
  await r.click('#edOk'); await page.waitForTimeout(150);
  ok(await r.evaluate(() => { const rs = P.lookup.rows; return rs.slice(0, 4).every(x => x.model == '5013-KEO-ZZ-ZZ-BIM-INT-10004') && rs.slice(4).every(x => x.model != '5013-KEO-ZZ-ZZ-BIM-INT-10004'); }), 'the 4 ticked rows get model 10004 (the others stay as they were)');
  ok(await r.evaluate(() => ['50000', '50010', '50020', '55000'].every(n => P.drawings['5013-KEO-ZZ-ZZ-DET-INT-' + n].model == '5013-KEO-ZZ-ZZ-BIM-INT-10004') && !Object.keys(LKT).length), '... saved in the register; the ticks are cleared');
  await r.click('#lkAll'); ok(await r.evaluate(() => Object.keys(LKT).length == 6), 'the box at the top ticks every row');
};
