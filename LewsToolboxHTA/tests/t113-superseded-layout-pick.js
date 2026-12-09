// Superseded in the new layout: steps on the left, old revisions card, Tidy bars (5/8), rows picked like My sets (no tick boxes)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.evaluate(() => {
    const add = (p) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: 'X', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.saveJson(LT.dataPath('register.json'), { current: 'p1', projects: [{ id: 'p1', name: 'Tower' }] });
    const D = {}; ['10100', '10101', '10102', '20100'].forEach((n, i) => { const k = '5013-KEO-T1-ZZ-DR-A-' + n; D[k] = { num: k, title: 'Plan ' + n, rev: 'C02', inMidp: true, tower: 'T1', typo: i < 3 ? '1BRA' : '2BRA', model: 'M-' + i }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower', drawings: D, sets: [] });
    const P = 'C:\\Print\\5013-KEO-T1-ZZ-DR-A-';
    [P + '10100-P01.pdf', P + '10100-P02.pdf', P + '10100-C01.pdf', P + '10101-P01.pdf', P + '10101-C01.pdf', P + '10102-C01.pdf', P + '20100-C02.pdf'].forEach(add);
  });
  await page.evaluate(() => LTMain.show('superseded')); await page.waitForTimeout(1200);
  const f = page.frame({ url: /superseded\.html/ }); await f.evaluate(() => { window.confirm = () => true; window.alert = () => {}; });
  ok(await f.evaluate(() => $('app').className == 'vw' && $('side').querySelectorAll('.sc').length == 3 && !!$('pgL')), 'new layout: 3 steps on the left, Tidy card');
  await f.evaluate(() => { cfg.folder = 'C:\\Print'; paths(); }); await f.click('#bLook'); await page.waitForTimeout(100);
  ok(await f.evaluate(() => !document.querySelector('#res input[type=checkbox]') && ORD.length == 3), 'no tick boxes; 3 old revisions listed');
  ok(await f.evaluate(() => /Move 3 old revisions/.test($('bRun').innerText) && /Nothing picked/.test($('pkInfo').innerText)), 'nothing picked: every old revision moves (3)');
  const bars = await f.evaluate(() => $('pgL').innerText.replace(/\s+/g, ' '));
  ok(/All drawings 2\/4/.test(bars) && /1BRA 1\/3/.test(bars) && /2BRA 1\/1/.test(bars), 'Tidy bars by Typology: All 2/4, 1BRA 1/3, 2BRA 1/1 (' + bars.slice(0, 120) + ')');
  await f.click('#res tr[data-f="0:1"] td'); await page.waitForTimeout(50);
  ok(await f.evaluate(() => /Move 1 old revision – the picked/.test($('bRun').innerText) && document.querySelectorAll('#res tr.rsel').length == 1), 'click a row = pick it: Move 1 – the picked');
  await f.click('#res tr[data-f="1:0"] td', { modifiers: ['Control'] }); await page.waitForTimeout(50);
  ok(await f.evaluate(() => nSel() == 2), 'Ctrl+click the latest of another drawing adds all its old ones');
  await f.click('#sum'); await page.keyboard.press('Escape'); await page.keyboard.press('Control+a'); await page.waitForTimeout(50);
  ok(await f.evaluate(() => nSel() == 3), 'Esc clears, Ctrl+A picks every old revision');
  await f.click('#res tr[data-f="0:2"] td'); await page.waitForTimeout(50);
  await page.screenshot({ path: out + '/m_superseded_layout.png' });
  await f.click('#bRun'); await page.waitForTimeout(150);
  const fl = await page.evaluate(() => Object.keys(window.__mockFs.files).filter(k => /^c:\\print\\/.test(k)).sort().join('|'));
  ok(/c:\\print\\superseded\\5013-keo-t1-zz-dr-a-10100-p01\.pdf/.test(fl) && /c:\\print\\5013-keo-t1-zz-dr-a-10100-p02\.pdf/.test(fl) && /c:\\print\\5013-keo-t1-zz-dr-a-10101-p01\.pdf/.test(fl), 'Move does only the picked one (P01 moved; P02 and 10101 P01 stay)');
  ok(await f.evaluate(() => /All drawings 2\/4/.test($('pgL').innerText.replace(/\s+/g, ' ')) && ORD.length == 2), 'read again after the move: 2 old ones left');
};
