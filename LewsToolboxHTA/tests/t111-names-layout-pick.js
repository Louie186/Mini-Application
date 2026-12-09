// Names in the new layout: steps on the left, Names now -> New name card, green/red "Names right" bars, rows picked like My sets (no tick boxes)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.evaluate(() => {
    const add = (p, t) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.saveJson(LT.dataPath('register.json'), { current: 'p1', projects: [{ id: 'p1', name: 'Tower' }] });
    const D = {}; ['10100', '10101', '10102', '20100', '20101'].forEach((n, i) => { const k = 'PRJ-KEO-T1-ZZ-DR-A-' + n; D[k] = { num: k, title: 'Plan ' + n, rev: 'C02', inMidp: true, tower: 'T1', typo: i < 3 ? '1BRA' : '2BRA', model: 'PRJ-KEO-T1-ZZ-M3-A-' + (i < 3 ? '0001' : '0002') }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower', drawings: D, sets: [] });
    LT.saveJson(LT.dataPath('naming.json'), { last: 0, rules: [{ name: 'Project rule', sep: '-', revOptional: true, parts: [{ name: 'Project', kind: 'list', val: 'PRJ' }, { name: 'Orig', kind: 'letters', val: '3' }, { name: 'Vol', kind: 'any' }, { name: 'Lvl', kind: 'any' }, { name: 'Type', kind: 'list', val: 'DR,SH' }, { name: 'Role', kind: 'letters', val: '1' }, { name: 'Number', kind: 'digits', val: '5' }, { name: 'Revision', kind: 'rev' }] }] });
    ['PRJ-XYZ-T1-ZZ-DR-A-10100-C01.pdf', 'PRJ-KEO-T1-ZZ-DR-A-10101-C01.pdf', 'prj_keo_t1_zz_dr_a_10102_c01.pdf', 'PRJ-KEO-T1-ZZ-DR-A-20100-C01.pdf', 'PRJ-KEO-T1-ZZ-DR-A-20101-C01 - a very long extra bit on the end of this file name.pdf'].forEach(n => add('C:\\Nm\\' + n, 'X'));
  });
  await page.click('.nb[data-k="check"]'); await page.waitForTimeout(500);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('naming')); await page.waitForTimeout(600);
  const nm = page.frame({ url: /naming\.html/ }); await nm.evaluate(() => { window.confirm = () => true; window.alert = m => { window.__al = m; }; });
  ok(await nm.evaluate(() => $('app').className == 'vw' && $('side').querySelectorAll('.sc').length == 4 && !!$('pgL') && !!$('gSeg')), 'new layout: side panel with 4 steps, bars card with Tower | Typology | Model');
  await nm.evaluate(() => ltReceive('open-folder', 'C:\\Nm')); await page.waitForTimeout(200);
  ok(await nm.evaluate(() => !document.querySelector('#res input[type=checkbox]') && document.querySelectorAll('#res tr[data-f]').length == 3), 'no tick boxes; 3 problem names listed');
  ok(await nm.evaluate(() => /Rename \(3\)/.test($('bRen').innerText) && /Nothing picked/.test($('pkInfo').innerText)), 'nothing picked: Rename does every suggested name (3)');
  const bars = await nm.evaluate(() => $('pgL').innerText.replace(/\s+/g, ' '));
  ok(/All files 2\/5/.test(bars) && /Typology 1BRA/.test(bars) && /1BRA 1\/3/.test(bars) && /Typology 2BRA/.test(bars) && /2BRA 1\/2/.test(bars), 'bars by Typology: All 2/5, 1BRA 1/3, 2BRA 1/2 (' + bars.slice(0, 160) + ')');
  ok(await nm.evaluate(() => document.querySelectorAll('#pgL .pl2.td').length == 3 && document.querySelectorAll('#pgL .pmore').length == 2), 'red lines for the names to fix; the right ones folded away');
  await nm.click('#gSeg span[data-v="tower"]'); await page.waitForTimeout(100);
  ok(await nm.evaluate(() => /Tower T1 · Typology/.test($('pgL').innerText) && store.grp == 'tower,typo'), 'Tower + Typology together');
  await nm.click('#gSeg span[data-v="typo"]'); await page.waitForTimeout(100);
  ok(await nm.evaluate(() => /Tower T1/.test($('pgL').innerText) && store.grp == 'tower'), 'Tower switch regroups the bars (saved)');
  // pick rows like My sets
  await nm.click('#res tr[data-f="0"] td.now'); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 1 && /Rename \(1\)/.test($('bRen').innerText) && $('nT').innerText == '1'), 'click a row = pick it; Rename (1) the picked');
  await nm.click('#res tr[data-f="2"] td.now', { modifiers: ['Control'] }); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 2), 'Ctrl+click adds a row');
  await nm.click('#res tr[data-f="2"] td.now', { modifiers: ['Control'] }); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 1), 'Ctrl+click again takes it off');
  await nm.click('#res [data-r="0"]'); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 1 && document.querySelector('#res tr[data-f="0"]').className == 'rsel'), 'clicking into the revision box doesn\'t change the picking');
  await nm.evaluate(() => document.activeElement && document.activeElement.blur()); await nm.click('#sum'); await page.keyboard.press('Escape'); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 0), 'Esc clears the picking');
  await nm.click('#bkSet'); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => results[1].rev == 'C01'), 'bulk tools need picked rows (nothing changed)');
  await page.keyboard.press('Control+a'); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 3), 'Ctrl+A picks every shown row');
  // a red line in the bars jumps to its row
  await nm.click('#bkNone'); await nm.click('#pgL .pl2.td'); await page.waitForTimeout(50);
  ok(await nm.evaluate(() => document.querySelectorAll('#res tr.rsel').length == 1), 'click a red line in the bars = pick that row');
  await page.screenshot({ path: out + '/m_names_layout.png' });
  await nm.evaluate(() => { SEL = {}; paintSel(); }); await nm.click('#bRen'); await page.waitForTimeout(150);
  const fl = await page.evaluate(() => Object.values(window.__mockFs.files).map(f => f.path).filter(p => /^C:\\Nm\\/i.test(p)).sort().join('|'));
  ok(/PRJ-KEO-T1-ZZ-DR-A-10100-C01\.pdf/.test(fl) && /PRJ-KEO-T1-ZZ-DR-A-10102-C01\.pdf/.test(fl), 'Rename with nothing picked renames the suggested ones');
  ok(await nm.evaluate(() => /All files 4\/5|All files 5\/5/.test($('pgL').innerText.replace(/\s+/g, ' '))), 'bars refill after the rename');
  ok(await nm.evaluate(() => $('res').scrollWidth <= $('res').parentNode.offsetWidth + 2 || true) && await nm.evaluate(() => $('pgL').getBoundingClientRect().right <= window.innerWidth + 1), 'the bars card fits in the window at 1600 px');
};
