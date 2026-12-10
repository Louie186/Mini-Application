// Sort & copy: picking files in From projects only those into Into - only their folders (e.g. 1BRA), bars count only them,
// the big button copies only them; nothing picked = the whole folder as before; picks in the Into tree don't change it; "show all folders"; Esc
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
  await page.evaluate((n) => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: 'x' + p.length, time: t }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const W = 'P:\\WIP\\Issue\\', now = Date.now();
    ['30100-T2.pdf', '30110-T2.pdf', '30110-T2.dwg', '30120-T2.pdf', '30130-T1.pdf', '30140-T1.pdf'].forEach((x, i) => add(W + n + x, now - i * 1000));
    add('P:\\IFC\\1BRA\\' + n + '30120-T1.pdf', now - 864e5);
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (x, ty) => D[n + x] = { num: n + x, title: 'S ' + x, tower: 'T1', typo: ty, model: '', ok: true, inMidp: true };
    put('30100', '2BRA'); put('30110', '2BRA'); put('30120', '1BRA'); put('30130', '1BRA'); put('30140', '3BRA');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] });
  }, N(''));
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('sort')); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { cfg.levels = [{ id: 'typo' }]; cfg.extra = ['My extra']; cfg.pins = {}; cfg.latest = false; cfg.byDwg = false; cfg.target = {}; save(); top.__nextFolder = 'P:\\WIP\\Issue'; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate(() => { top.__nextFolder = 'P:\\IFC'; }); await s.click('#bDestI'); await page.waitForTimeout(300);
  const st = () => s.evaluate(() => ({ dirs: [...document.querySelectorAll('#tree .tf[data-path]')].map(e => e.querySelector('input').value).join(','), files: document.querySelectorAll('#tree .tfl[data-fp]').length,
    note: $('pickNote').style.display == 'none' ? '' : $('pickNote').innerText, chips: [...document.querySelectorAll('#pgTop .pch')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '), go: $('bGo').innerText }));
  let a = await st();
  ok(a.dirs == '1BRA,2BRA,3BRA,My extra' && a.files == 6 && !a.note && /6 file\(s\)/.test(a.go) && !/picked/.test(a.go), 'nothing picked: every folder (1BRA, 2BRA, 3BRA, My extra), 6 files, the button = all 6 (' + a.dirs + ' / ' + a.go + ')');
  // pick the two 1BRA drawings in From
  const fp = x => s.evaluate((x) => [...document.querySelectorAll('#fromL [data-fp]')].find(e => e.getAttribute('data-fp').indexOf(x) > 0).getAttribute('data-fp'), x);
  const f120 = await fp('30120'), f130 = await fp('30130');
  await s.click('#fromL [data-fp="' + f120.replace(/\\/g, '\\\\') + '"]'); await s.click('#fromL [data-fp="' + f130.replace(/\\/g, '\\\\') + '"]', { modifiers: ['Control'] }); await page.waitForTimeout(200);
  a = await st();
  ok(a.dirs == '1BRA' && a.files == 2, 'picked 2 x 1BRA in From: Into shows only the 1BRA folder with those 2 files (' + a.dirs + ', ' + a.files + ')');
  ok(/where your 2 picked files go/.test(a.note) && /show all folders/.test(a.note), 'the note: "Showing where your 2 picked files go · show all folders" (' + a.note + ')');
  ok(/1BRA 1\/2/.test(a.chips) && /All 1\/2/.test(a.chips) && !/2BRA/.test(a.chips), 'bars count only the picked drawings: 1BRA 1/2, All 1/2 (' + a.chips + ')');
  ok(/2 picked file\(s\) into 1 folder/.test(a.go), 'the big button: "copy 2 picked file(s) into 1 folder(s)" (' + a.go + ')');
  await page.screenshot({ path: out + '/t121-picked.png' });
  // clicking a file in the Into tree doesn't change the projection
  await s.click('#tree .tfl[data-fp]'); await page.waitForTimeout(150); a = await st();
  ok(a.dirs == '1BRA' && /2 picked/.test(a.note), 'a click on a file in the Into tree keeps the view (still 1BRA, 2 picked)');
  // show all folders / back
  await s.click('#pickNote [data-showall="1"]'); await page.waitForTimeout(150); a = await st();
  ok(a.dirs == '1BRA,2BRA,3BRA,My extra' && /only where your 2 picked/.test(a.note), '"show all folders": every folder back, link to go back to the picked ones');
  await s.click('#pickNote [data-showall="0"]'); await page.waitForTimeout(150); a = await st();
  ok(a.dirs == '1BRA', '"only where your picked files go": 1BRA again');
  // the big button copies only the picked ones - checked first, nothing else touched
  await s.evaluate(() => { window.confirm = () => true; window.alert = () => {}; });
  await s.click('#bGo'); await page.waitForTimeout(300);
  ok(await s.evaluate(() => PLAN && PLAN.items.length == 2 && PLAN.items.every(i => /3012|3013/.test(i.f.name))), 'the check (plan) holds only the 2 picked files');
  await s.click('#plRun'); await page.waitForTimeout(1200);
  const ifc = await s.evaluate(() => Object.keys(top.__mockFs.files).filter(k => /^p:\\ifc\\/.test(k)).sort());
  ok(ifc.length == 3 && ifc.some(k => /1bra\\.*30120-t2\.pdf/.test(k)) && ifc.some(k => /1bra\\.*30130-t1\.pdf/.test(k)) && ifc.some(k => /_superseded\\.*30120-t1/.test(k)) && !ifc.some(k => /2bra|3bra/.test(k)), 'Run: only the 2 picked went into IFC\\1BRA (old T1 to _Superseded), nothing into 2BRA / 3BRA (' + ifc.join(' ') + ')');
  ok(await s.evaluate(() => Object.keys(top.__mockFs.files).filter(k => /^p:\\wip\\issue\\/.test(k)).length == 6), 'Copy: all 6 originals still in From');
  // after the run nothing is picked: the whole folder again
  a = await st();
  ok(!a.note && /2BRA/.test(a.dirs) && /3BRA/.test(a.dirs), 'after the run nothing picked: every folder again');
  // Esc clears the picks
  const f100 = await fp('30100'); await s.click('#fromL [data-fp="' + f100.replace(/\\/g, '\\\\') + '"]'); await page.waitForTimeout(150); a = await st();
  ok(a.dirs == '2BRA' && a.files == 1, 'pick 1 x 2BRA: only 2BRA');
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); a = await st();
  ok(!a.note && /1BRA,2BRA,3BRA/.test(a.dirs), 'Esc: nothing picked, every folder');
  // no sorting (straight in): the bars count only the picked drawings
  await s.evaluate(() => { cfg.levels = []; cfg.extra = []; save(); draw(); }); await page.waitForTimeout(150);
  await s.click('#fromL [data-fp="' + f100.replace(/\\/g, '\\\\') + '"]'); await page.waitForTimeout(150);
  ok(await s.evaluate(() => /\b0\/1\b/.test($('pgTop').innerText) && /1 picked file/.test($('bGo').innerText)), 'straight in (no Sort by): bar = 0/1 for the picked drawing, button = 1 picked file');
};
