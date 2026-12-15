// Sort & copy (Lew, .82): button "Only my list" = copy only the file types in step 1 whose drawing is in the list in Progress against (My set)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
  await page.evaluate((n) => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: 'x' + p.length, time: t }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const W = 'P:\\WIP\\Issue\\', now = Date.now();
    ['30100-T1.pdf', '30100-T2.pdf', '30100-T2.dwg', '30110-T0.pdf', '30110-T1.pdf', '30110-T2.pdf', '30110-T2.dwg', '30110-T2.nwc', '30120-T2.pdf', '30140-T1.pdf', '30140-T1.dwg'].forEach((x, i) => add(W + n + x, now - i * 1000));
    add('P:\\IFC\\1BRA\\' + n + '30120-T1.pdf', now - 864e5); add('P:\\IFC\\' + n + '30130-T1.pdf', now - 864e5); add('P:\\IFC\\_Superseded\\' + n + '30150-T0.pdf', now - 864e5);
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (x, ty) => D[n + x] = { num: n + x, title: 'S ' + x, tower: 'T1', typo: ty, model: '', ok: true, inMidp: true };
    put('30100', '2BRA'); put('30110', '2BRA'); put('30120', '1BRA'); put('30130', '1BRA'); put('30140', '3BRA'); put('30150', '1BRA'); put('30160', '1BRA');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [{ id: 's1', name: 'RCP', keys: [n + '30100', n + '30140', n + '30160'] }] });
  }, N(''));
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('sort')); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { cfg.levels = []; cfg.extra = []; cfg.pins = {}; cfg.latest = false; cfg.byDwg = false; cfg.target = {}; save(); top.__nextFolder = 'P:\\WIP\\Issue'; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate(() => { top.__nextFolder = 'P:\\IFC'; }); await s.click('#bDestI'); await page.waitForTimeout(300);
  // Drawings view
  ok(await s.evaluate(() => document.querySelectorAll('#fromL .ff').length == 11 && !document.querySelector('#fromL [data-dk]')), 'Files view: 11 lines (one per file)');
  ok(await s.evaluate(() => $('bGoList').style.display == 'none'), 'no list picked: no "Only my list" button');
  await s.evaluate(() => { cfg.target = { kind: 'set', set: 's1' }; $('types').value = cfg.types = 'pdf'; save(); draw(); }); await page.waitForTimeout(200);
  const a = await s.evaluate(() => ({ lab: $('bGoList').innerText, n: scopeList().length, all: scope().length, names: scopeList().map(f => f.name).sort().join(',') }));
  ok(a.all == 7 && a.n == 3 && /Only my list: copy 3 file\(s\) \(pdf\)/.test(a.lab) && !/dwg|30110|30120/i.test(a.names), 'My set + pdf: big button = 7 pdfs, Only my list = 3 (30100 T1, T2 and 30140 T1; no dwg, nothing outside the set) (' + a.lab + ')');
  await s.check('#latest'); await page.waitForTimeout(150);
  const b = await s.evaluate(() => ({ lab: $('bGoList').innerText, names: scopeList().map(f => f.name).sort() }));
  ok(b.names.length == 2 && /30100-T2\.pdf/.test(b.names[0]) && /30140-T1\.pdf/.test(b.names[1]) && /latest revision/.test(b.lab), 'latest revision only: 2 files (30100-T2.pdf, 30140-T1.pdf)');
  const got = await s.evaluate(() => { let r = null; window.planFwd = (op, L) => { r = { op, n: L.length, names: L.map(f => f.name).sort().join(',') }; }; $('bGoList').click(); return r; });
  ok(got && got.op == 'copy' && got.n == 2 && !/dwg/i.test(got.names), 'clicking it checks first (the usual check list) with only those 2 files, copy');
  await s.evaluate(() => { cfg.target = { kind: 'nums', nums: ['5013-KEO-T1-ZZ-SEC-INT-30110'] }; $('types').value = cfg.types = 'dwg,nwc'; save(); draw(); }); await page.waitForTimeout(150);
  ok(await s.evaluate(() => scopeList().map(f => f.ext).sort().join(',') == 'dwg,nwc'), 'pasted list + "dwg, nwc": only 30110 dwg + nwc');
  await s.evaluate(() => { cfg.target = {}; cfg.types = ''; $('types').value = ''; cfg.latest = false; $('latest').checked = false; save(); draw(); });
};
