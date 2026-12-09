// Replace by file type in the new layout: steps on the left, Clean .nwd -> .nwc card, Ready bar, rows picked like My sets (no tick boxes)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.evaluate(() => { const fs = window.__mockFs; window.__add = (p, t, time, lock) => { fs.files[p.toLowerCase()] = { path: p, text: t, time: time, locked: !!lock }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const now = Date.now(), old = now - 3600e3, M = 'P:\\Models\\', a = window.__add;
    a(M + '5013-KEO-T1-ZZ-M3-ARC-00001.nwc', 'raw arc', old); a(M + '5013-KEO-T1-ZZ-M3-ARC-00001.nwd', 'CLEAN arc', now);
    a(M + '5013-KEO-T1-ZZ-M3-INT-00002.nwc', 'raw int', old); a(M + '5013-KEO-T1-ZZ-M3-INT-00002.NWD', 'CLEAN int', now);   // case of the extension does not matter
    a(M + '5013-KEO-T1-ZZ-M3-STR-00003.nwd', 'CLEAN str only', now);                                                          // no .nwc yet
    a(M + '5013-KEO-T1-ZZ-M3-MEP-00004.nwc', 'raw mep - exported AGAIN', now + 600e3); a(M + '5013-KEO-T1-ZZ-M3-MEP-00004.nwd', 'CLEAN mep', now);   // .nwc newer
    a(M + '5013-KEO-T1-ZZ-M3-LND-00005.nwc', 'raw lnd', old, true); a(M + '5013-KEO-T1-ZZ-M3-LND-00005.nwd', 'CLEAN lnd', now);   // open in Navisworks
    a(M + '5013-KEO-T1-ZZ-M3-FAC-00006.nwc', 'no clean one', old);                                                          // nothing to do
    a(M + 'Tower 2\\5013-KEO-T2-ZZ-M3-ARC-00011.nwc', 'raw t2', old); a(M + 'Tower 2\\5013-KEO-T2-ZZ-M3-ARC-00011.nwd', 'CLEAN t2', now); });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'swap'); await page.waitForTimeout(600);
  const t = page.frame({ url: /swap\.html/ }); await t.evaluate(() => { window.confirm = () => true; window.alert = () => {}; });
  ok(await t.evaluate(() => $('app').className == 'vw' && $('side').querySelectorAll('.sc').length == 3 && !!$('pgL')), 'new layout: 3 steps on the left, Ready card on the right');
  await t.evaluate(() => { top.__nextFolder = 'P:\\Models'; }); await t.click('#bFolder'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => !document.querySelector('#res input[type=checkbox]') && document.querySelectorAll('#res tr[data-i]').length == 5), 'no tick boxes; 5 rows');
  ok(await t.evaluate(() => /▶ Replace 3/.test($('bGo').innerText) && /Nothing picked/.test($('pkInfo').innerText)), 'nothing picked: Replace 3 (every ready row)');
  const bar = await t.evaluate(() => $('pgL').innerText.replace(/\s+/g, ' '));
  ok(/Ready 3\/5/.test(bar) && /2 replace/.test(bar) && /1 new/.test(bar) && /1 to look at/.test(bar) && /1 open in another program/.test(bar), 'Ready bar 3/5 with the counts (' + bar.slice(0, 140) + ')');
  const iM = await t.evaluate(() => ROWS.findIndex(r => r.g == 'look')), iB = await t.evaluate(() => ROWS.findIndex(r => r.g == 'bad'));
  await t.click('#res tr[data-i="' + iM + '"] td.n'); await page.waitForTimeout(50);
  ok(await t.evaluate(() => /▶ Replace 1 – the picked/.test($('bGo').innerText) && document.querySelectorAll('#res tr.rsel').length == 1), 'click the ⚠ row = pick it: Replace 1 – the picked');
  await t.click('#res tr[data-i="' + iB + '"] td.n', { modifiers: ['Control'] }); await page.waitForTimeout(50);
  ok(await t.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 1), 'an open file can\'t be picked');
  await t.click('#res tr[data-i="0"] td.n', { modifiers: ['Control'] }); await page.waitForTimeout(50);
  ok(await t.evaluate(() => /▶ Replace 2/.test($('bGo').innerText)), 'Ctrl+click adds a row: Replace 2');
  await t.click('#sum'); await page.keyboard.press('Escape'); await page.waitForTimeout(50);
  ok(await t.evaluate(() => /▶ Replace 3/.test($('bGo').innerText) && !document.querySelector('#res tr.rsel')), 'Esc clears: back to every ready row');
  await page.keyboard.press('Control+a'); await page.waitForTimeout(50);
  ok(await t.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 3), 'Ctrl+A picks every ready row');
  await page.screenshot({ path: out + '/m_swap_layout.png' });
  await t.click('#bNone'); await t.click('#res tr[data-i="' + iM + '"] td.n'); await t.click('#bGo'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => (window.__mockFs.files['p:\\models\\5013-keo-t1-zz-m3-mep-00004.nwc'] || {}).text == 'CLEAN mep' && (window.__mockFs.files['p:\\models\\5013-keo-t1-zz-m3-arc-00001.nwc'] || {}).text == 'raw arc'), 'Run does only the picked row');
};
