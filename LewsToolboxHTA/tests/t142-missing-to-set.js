// Folder Check (Lew, .83): "Missing → My set" in Quick check and Check - the drawings still missing become one of My sets (name asked, "Missing <folder> <date>"), toast with the count, Undo removes the set
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; for (let i = 0; i < 6; i++) { const n = '5013-KEO-T1-ZZ-SEC-INT-301' + (10 + i * 10); D[n] = { num: n, title: 'Section ' + i, rev: 'T1', tower: 'T1', typo: '1BRA', ok: true, inMidp: true }; }
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [{ id: 'old', name: 'Mine', keys: ['5013-KEO-T1-ZZ-SEC-INT-30110'], zz: 1 }], keepMe: 'yes' });
    ['30110', '30120', '30130', '30140'].forEach(s => add('P:\\Issue 05\\5013-KEO-T1-ZZ-SEC-INT-' + s + '-T1.pdf'));   // 30150 + 30160 missing
  });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(900);
  const q = page.frame({ url: /quick\.html/ });
  ok(await q.evaluate(() => $('bMiss').style.display == 'none'), 'Quick check: no button before a check');
  await q.evaluate(() => { top.__nextFolder = 'P:\\Issue 05'; }); await q.click('#pFold'); await q.click('#fAdd');
  await q.evaluate(() => { document.onclick(); cfg.against = { kind: 'midp' }; cfg.types = ['pdf']; save(); bar(); window.__asked = null; window.prompt = (m, d) => { window.__asked = d; return d; }; });
  await q.click('#bRun'); await page.waitForTimeout(400);
  ok(await q.evaluate(() => $('bMiss').style.display == '' && /Missing → My set \(2\)/.test($('bMiss').innerText)), 'Quick check: "Missing → My set (2)" shows after the check');
  await page.screenshot({ path: out + '/t142-quick-missing-set.png' });
  await q.click('#bMiss'); await page.waitForTimeout(200);
  const today = await page.evaluate(() => LT.today());
  ok(await q.evaluate((t) => window.__asked == 'Missing Issue 05 ' + t, today), 'asks for the name, suggesting "Missing Issue 05 <date>": ' + await q.evaluate(() => window.__asked));
  let P = await page.evaluate(() => LT.readJson(LT.registerFile('p1'), {}));
  const S = P.sets[1];
  ok(P.sets.length == 2 && S && S.name == 'Missing Issue 05 ' + today && S.keys.join(',') == '5013-KEO-T1-ZZ-SEC-INT-30150,5013-KEO-T1-ZZ-SEC-INT-30160' && S.made == today && /^s/.test(S.id), 'set saved like the Drawing Register does it (id, name, keys = drawing keys, made): ' + JSON.stringify(S));
  ok(P.keepMe == 'yes' && P.sets[0].zz == 1 && Object.keys(P.drawings).length == 6, 'the register keeps every other field');
  ok(await q.evaluate(() => /My set "Missing Issue 05 .*" made - 2 missing drawing/.test($('toast').innerText) && !!$('toastUndo')), 'toast with the count + Undo: ' + await q.evaluate(() => $('toast').innerText));
  await q.click('#toastUndo'); await page.waitForTimeout(150);
  P = await page.evaluate(() => LT.readJson(LT.registerFile('p1'), {}));
  ok(P.sets.length == 1 && P.sets[0].id == 'old', 'Undo removes that set (only that one)');
  // Cancel the name = nothing made
  await q.evaluate(() => { window.prompt = () => null; }); await q.click('#bMiss'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => LT.readJson(LT.registerFile('p1'), {}).sets.length == 1), 'Cancel the name: no set');
  // Check (checkall)
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'checkall'); await page.waitForTimeout(600);
  const k = page.frame({ url: /checkall\.html/ });
  await k.evaluate(() => { cfg.src = { kind: 'paste', lines: ['5013-KEO-T1-ZZ-SEC-INT-30110\tT1', '5013-KEO-T1-ZZ-SEC-INT-30150\tT1', '5013-KEO-T1-ZZ-SEC-INT-30160\tT1', '5013-KEO-T1-ZZ-SEC-INT-30170\tT1'] }; cfg.folders = ['P:\\Issue 05']; cfg.f1 = ''; cfg.need = 'pdf'; LT.saveJson(FILE(), cfg); show(); window.prompt = (m, d) => { window.__asked = d; return 'From Check'; }; });
  await k.click('#bRun'); await page.waitForTimeout(300);
  ok(await k.evaluate(() => !!$('bMiss') && /Missing → My set \(3\)/.test($('bMiss').innerText)), 'Check: "Missing → My set (3)" in the fix box');
  await page.screenshot({ path: out + '/t142-check-missing-set.png' });
  await k.click('#bMiss'); await page.waitForTimeout(200);
  P = await page.evaluate(() => LT.readJson(LT.registerFile('p1'), {}));
  const S2 = P.sets[1];
  ok(await k.evaluate((t) => window.__asked == 'Missing Issue 05 ' + t, today) && S2 && S2.name == 'From Check' && S2.keys.length == 3 && S2.keys.indexOf('5013-KEO-T1-ZZ-SEC-INT-30150') >= 0 && S2.keys.indexOf('5013-KEO-T1-ZZ-SEC-INT-30170') >= 0, 'Check: the 3 missing (one not in the register, kept as typed) in a set: ' + JSON.stringify(S2 && S2.keys));
  ok(await k.evaluate(() => /made - 3 missing drawing/.test($('toast').innerText)), 'Check: toast with the count');
  await k.click('#toastUndo'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => LT.readJson(LT.registerFile('p1'), {}).sets.length == 1), 'Check: Undo removes it');
};
