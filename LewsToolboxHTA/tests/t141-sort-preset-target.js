// Sort & copy (Lew, .83): ★ Saved remembers the list in "Progress against" (cfg.target); using it puts it back; an old saved one without a target keeps the current one
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
  await page.evaluate((n) => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: 'x' + p.length, time: t }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const W = 'P:\\WIP\\Issue\\', now = Date.now();
    ['30100-T1.pdf', '30110-T1.pdf', '30120-T1.pdf'].forEach((x, i) => add(W + n + x, now - i * 1000)); fs.dirs['p:\\ifc'] = 'P:\\IFC';
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; ['30100', '30110', '30120'].forEach(x => D[n + x] = { num: n + x, title: 'S ' + x, tower: 'T1', typo: '1BRA', ok: true, inMidp: true });
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [{ id: 's1', name: 'RCP', keys: [n + '30100'] }] });
  }, N(''));
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('sort')); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { cfg.levels = [{ id: 'tower' }]; cfg.extra = []; cfg.pins = {}; cfg.latest = false; cfg.presets = []; cfg.target = { kind: 'set', set: 's1' }; save(); top.__nextFolder = 'P:\\WIP\\Issue'; window.prompt = () => 'RCP issue'; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate(() => { top.__nextFolder = 'P:\\IFC'; }); await s.click('#bDestI'); await page.waitForTimeout(300);
  // save it
  await s.click('#bPre'); await page.waitForTimeout(100);
  await s.evaluate(() => { const it = [...document.querySelectorAll('#menu .mi')].find(x => /Save this/i.test(x.innerText)); it.click(); }); await page.waitForTimeout(100);
  const P = await s.evaluate(() => cfg.presets[0]);
  ok(P && P.name == 'RCP issue' && P.target && P.target.kind == 'set' && P.target.set == 's1', 'saved: the preset keeps Progress against (My set RCP): ' + JSON.stringify(P && P.target));
  ok(await s.evaluate(() => /RCP/.test($('bTgt').innerText)), 'Progress against shows RCP');
  // change the list, then use the preset again = the list comes back
  await s.evaluate(() => { cfg.target = { kind: 'nums', nums: ['5013-KEO-T1-ZZ-SEC-INT-30120'] }; cfg.levels = []; save(); draw(); });
  await s.click('#bPre'); await page.waitForTimeout(100);
  await page.screenshot({ path: out + '/t141-sort-saved-menu.png' });
  await s.evaluate(() => { const it = [...document.querySelectorAll('#menu .mi')].find(x => /RCP issue/.test(x.innerText)); it.click(); }); await page.waitForTimeout(150);
  const b = await s.evaluate(() => ({ t: cfg.target, lv: cfg.levels.map(l => l.id).join(','), lab: $('bTgt').innerText, disk: LT.readJson(FILE(), {}).target }));
  ok(b.t.kind == 'set' && b.t.set == 's1' && b.lv == 'tower' && /RCP/.test(b.lab) && b.disk.kind == 'set', 'using it puts back the list (RCP) and the sorting (Tower), saved: ' + b.lab);
  // an old preset (from before .83) has no target: the current one stays
  await s.evaluate(() => { cfg.presets.push({ name: 'Old one', levels: [{ id: 'typo' }], types: '', latest: false }); cfg.target = { kind: 'nums', nums: ['5013-KEO-T1-ZZ-SEC-INT-30120'] }; save(); draw(); });
  await s.click('#bPre'); await page.waitForTimeout(100);
  await s.evaluate(() => { const it = [...document.querySelectorAll('#menu .mi')].find(x => /Old one/.test(x.innerText)); it.click(); }); await page.waitForTimeout(150);
  const o = await s.evaluate(() => ({ t: cfg.target, lv: cfg.levels.map(l => l.id).join(',') }));
  ok(o.lv == 'typo' && o.t.kind == 'nums' && o.t.nums.length == 1, 'old preset without a target: sorting changes, the current list stays (' + JSON.stringify(o.t) + ')');
  // a preset saved with "From drawings" (empty target) puts that back
  await s.evaluate(() => { cfg.target = {}; window.prompt = () => 'No list'; save(); draw(); });
  await s.click('#bPre'); await page.waitForTimeout(100);
  await s.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(x => /Save this/i.test(x.innerText)).click(); });
  await s.evaluate(() => { cfg.target = { kind: 'set', set: 's1' }; save(); draw(); });
  await s.click('#bPre'); await page.waitForTimeout(100);
  await s.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(x => /No list/.test(x.innerText)).click(); }); await page.waitForTimeout(100);
  ok(await s.evaluate(() => !cfg.target.kind && /drawings in From/.test($('bTgt').innerText)), 'a preset saved with "The drawings in From" puts that back');
  await s.evaluate(() => { cfg.presets = []; cfg.target = {}; cfg.levels = []; save(); });
};
