// Compare in the new layout (steps left, Before -> Now card, Unchanged bars by Tower | Typology | Model); Groups, Submission check, Revisions retired from the drop-down
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.evaluate(() => {
    const add = (p, t) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.saveJson(LT.dataPath('register.json'), { current: 'p1', projects: [{ id: 'p1', name: 'Tower' }] });
    const D = {}; ['10100', '10101', '10102', '20100'].forEach((n, i) => { const k = '5013-KEO-T1-ZZ-DR-A-' + n; D[k] = { num: k, title: 'Plan ' + n, rev: 'P02', inMidp: true, tower: 'T1', typo: i < 3 ? '1BRA' : '2BRA', model: 'M-' + i }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower', drawings: D, sets: [] });
    const A = 'C:\\Old\\5013-KEO-T1-ZZ-DR-A-', B = 'C:\\New\\5013-KEO-T1-ZZ-DR-A-';
    add(A + '10100-P01.pdf', 'a'); add(A + '10101-P01.pdf', 'a'); add(A + '10102-P01.pdf', 'a'); add(A + '20100-P01.pdf', 'a');
    add(B + '10100-P02.pdf', 'b'); add(B + '10101-P01.pdf', 'a'); add(B + '10102-P01.pdf', 'a'); add(B + '20100-P01.pdf', 'a');
  });
  await page.click('.nb[data-k="check"]'); await page.waitForTimeout(500);
  const c = page.frame({ url: /check\.html/ });
  const opts = await c.evaluate(() => [...$('fcSel').options].map(o => o.value).join(','));
  ok(opts == 'quick,checkall,review,contents,latest,sort,naming,swap,superseded,compare' && await c.evaluate(() => !$('fcSel').querySelector('optgroup[label^="Classic"]')), 'drop-down: no Groups / Submission check / Revisions, no "Classic views" (' + opts + ')');
  await c.evaluate(() => ltReceive('view', 'groups')); await page.waitForTimeout(500);
  ok(await c.evaluate(() => cfg.view == 'contents'), 'an old link to Groups opens Contents');
  await c.evaluate(() => ltReceive('view', 'revisions')); await page.waitForTimeout(500);
  ok(await c.evaluate(() => cfg.view == 'checkall'), 'an old link to Revisions opens Check');
  await c.selectOption('#fcSel', 'compare'); await page.waitForTimeout(600);
  const f = page.frame({ url: /compare\.html/ });
  ok(await f.evaluate(() => $('app').className == 'vw' && $('side').querySelectorAll('.sc').length == 4 && !!$('pgL')), 'Compare: new layout, 4 steps on the left, bars card');
  await f.evaluate(() => { cfg.a = { kind: 'folder', path: 'C:\\Old' }; cfg.b = { kind: 'folder', path: 'C:\\New' }; paths(); }); await f.click('#bRun'); await page.waitForTimeout(100);
  const bars = await f.evaluate(() => $('pgL').innerText.replace(/\s+/g, ' '));
  ok(/All drawings 3\/4/.test(bars) && /1BRA 2\/3/.test(bars) && /2BRA 1\/1/.test(bars) && /P01 → P02/.test(bars), 'bars: All 3/4 unchanged, 1BRA 2/3, 2BRA 1/1; the revised line says P01 → P02 (' + bars.slice(0, 140) + ')');
  ok(await f.evaluate(() => /Revised 1/.test($('cards').innerText) && /10100/.test($('res').innerText)), 'the change cards and the table still work');
  await page.screenshot({ path: out + '/m_compare_layout.png' });
};
