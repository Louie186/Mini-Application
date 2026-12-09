// Folder Check > Replace by file type: the clean .nwd saved from Navisworks becomes the .nwc - the old .nwc put aside (_Replaced) first.
// Checked first (open in Navisworks = skipped, old .nwc newer than the clean file = wait for a tick), subfolders, keep the .nwd too, delete, Undo, CSV log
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
  const c = page.frame({ url: /check\.html/ });
  ok(await c.evaluate(() => [...$('fcSel').options].some(o => o.value == 'swap' && /Replace by file type/.test(o.text))), 'Folder Check > Tools: "Replace by file type - e.g. the clean .nwd becomes the .nwc"');
  await c.selectOption('#fcSel', 'swap'); await page.waitForTimeout(600);
  const t = page.frame({ url: /swap\.html/ });
  ok(await t.evaluate(() => $('from').value == 'nwd' && $('to').value == 'nwc' && /_Replaced/.test(document.body.innerText) && /What it does/.test($('res').innerText)), 'ready for Navisworks: .nwd becomes the .nwc; it says what it does before a folder is picked');
  await t.evaluate(() => { top.__nextFolder = 'P:\\Models'; }); await t.click('#bFolder');
  const G = await t.evaluate(() => ROWS.map(r => r.name.slice(-9) + ':' + r.g + ':' + (r.on ? 1 : 0)).join(' '));
  ok(G == 'ARC-00001:ok:1 INT-00002:ok:1 LND-00005:bad:0 MEP-00004:look:0 STR-00003:only:1', 'checked first: 2 replace · 1 just renamed (no .nwc) · ⚠ .nwc newer than the clean one (unticked) · ✖ open in Navisworks: ' + G);
  ok(await t.evaluate(() => /▶ Replace 3/.test($('bGo').innerText) && /1 \.nwc file\(s\) without a clean \.nwd stay/.test($('res').innerText)), '▶ Replace 3; the .nwc with no clean file stays as it is');
  await page.screenshot({ path: out + '/m_swap_plan.png' });
  await t.evaluate(() => { window.confirm = () => true; window.alert = () => {}; }); await t.click('#bGo'); await page.waitForTimeout(200);
  const F = await page.evaluate(() => { const f = window.__mockFs.files, g = k => f[k.toLowerCase()]; return {
    arc: (g('P:\\Models\\5013-KEO-T1-ZZ-M3-ARC-00001.nwc') || {}).text, arcD: !!g('P:\\Models\\5013-KEO-T1-ZZ-M3-ARC-00001.nwd'),
    int: (g('P:\\Models\\5013-KEO-T1-ZZ-M3-INT-00002.nwc') || {}).text, str: (g('P:\\Models\\5013-KEO-T1-ZZ-M3-STR-00003.nwc') || {}).text,
    mep: (g('P:\\Models\\5013-KEO-T1-ZZ-M3-MEP-00004.nwc') || {}).text, lnd: (g('P:\\Models\\5013-KEO-T1-ZZ-M3-LND-00005.nwc') || {}).text,
    rep: Object.keys(f).filter(k => /\\_replaced\\/.test(k)).map(k => f[k].text).sort().join(','),
    csv: Object.keys(f).filter(k => /\\exports\\replaced nwc .*\.csv$/.test(k)).length }; });
  ok(F.arc == 'CLEAN arc' && !F.arcD && F.int == 'CLEAN int' && F.str == 'CLEAN str only', 'after Replace: Model.nwc is now the clean file, the .nwd is gone (renamed)');
  ok(F.rep == 'raw arc,raw int' && F.mep == 'raw mep - exported AGAIN' && F.lnd == 'raw lnd', 'the old .nwc files are in _Replaced\\<date time>; the unticked and the open one are untouched');
  ok(F.csv == 1, 'a CSV log in Exports');
  await t.click('#bUndo'); await page.waitForTimeout(150);
  const B = await page.evaluate(() => { const f = window.__mockFs.files, g = k => (f[k.toLowerCase()] || {}).text; return [g('P:\\Models\\5013-KEO-T1-ZZ-M3-ARC-00001.nwc'), g('P:\\Models\\5013-KEO-T1-ZZ-M3-ARC-00001.nwd'), g('P:\\Models\\5013-KEO-T1-ZZ-M3-STR-00003.nwd'), !!g('P:\\Models\\5013-KEO-T1-ZZ-M3-STR-00003.nwc'), Object.keys(f).filter(k => /\\_replaced\\/.test(k)).length, Object.keys(window.__mockFs.dirs).filter(k => /_replaced/.test(k)).length].join('|'); });
  ok(B == 'raw arc|CLEAN arc|CLEAN str only|false|0|0', 'Undo: the old .nwc back, the clean .nwd back, the _Replaced folder removed: ' + B);
  // subfolders + keep the .nwd too + delete the old one
  await t.click('#subs'); await t.click('#keep'); await t.click('#oDel');
  ok(await t.evaluate(() => ROWS.some(r => /Tower 2\\/.test(r.rel))), 'include subfolders: Tower 2\\... is found too');
  await t.click('#bNone'); await t.click('#res tr[data-i="' + (await t.evaluate(() => ROWS.findIndex(r => /T2-ZZ/.test(r.rel)))) + '"] td.n');
  ok(await t.evaluate(() => /▶ Replace 1/.test($('bGo').innerText)), 'Clear the picking, then pick just one row: ▶ Replace 1');
  await t.click('#bGo'); await page.waitForTimeout(150);
  const K = await page.evaluate(() => { const f = window.__mockFs.files, g = k => (f[k.toLowerCase()] || {}).text; return [g('P:\\Models\\Tower 2\\5013-KEO-T2-ZZ-M3-ARC-00011.nwc'), g('P:\\Models\\Tower 2\\5013-KEO-T2-ZZ-M3-ARC-00011.nwd'), Object.keys(f).filter(k => /\\_replaced\\/.test(k)).length].join('|'); });
  ok(K == 'CLEAN t2|CLEAN t2|0', 'keep the .nwd too + delete the old: the clean file copied to .nwc, the .nwd stays, the old .nwc deleted (no _Replaced)');
  await t.evaluate(() => { $('from').value = '.NWD'; $('to').value = 'nwd'; $('to').onchange(); });
  ok(await t.evaluate(() => /the same/.test($('sum').innerText)), 'the same type twice: it says so, nothing to run');
  await t.evaluate(() => { $('from').value = 'rvt'; $('to').value = 'rvt.bak'; $('to').onchange(); });
  ok(await t.evaluate(() => /Type the two file types/.test($('sum').innerText)), 'a wrong type (rvt.bak): asks for a plain type');
};
