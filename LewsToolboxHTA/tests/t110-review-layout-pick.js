// Review in the Folder Check layout: pick rows like My sets, Space / C / X for every picked line, a right card with the picked drawing + green/red "reviewed" bars by Typology
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const R0 = 'C:\\Incoming\\T1 for comment';
  await page.evaluate(R0 => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (n, typo) => { D[n] = { num: n, title: 'Plan ' + n.slice(-5), rev: 'P01', tower: 'T1', typo: typo, cat: 'APARTMENTS', ok: true, inMidp: true }; };
    for (let i = 0; i < 5; i++) put('5013-KEO-T1-ZZ-PLN-INT-301' + (10 + i * 10), '1BRA');
    for (let i = 0; i < 3; i++) put('5013-KEO-T1-ZZ-PLN-INT-302' + (10 + i * 10), '2BRA');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] });
    Object.keys(D).forEach(n => { add(R0 + '\\' + n + '-P01.pdf'); add(R0 + '\\' + n + '-P01.dwg'); });
  }, R0);
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('review')); await page.waitForTimeout(700);
  const r = page.frame({ url: /review\.html/ });
  await r.evaluate(R0 => { top.__nextFolder = R0; }, R0); await r.click('#bFolder'); await page.waitForTimeout(300);
  ok(await r.evaluate(() => lines.length == 8 && !document.querySelector('#res .sb') && !document.querySelector('#res input[type=checkbox]')), '8 drawings; no tick boxes / status buttons on the rows');
  ok(await r.evaluate(() => /0\/8/.test(document.querySelector('#pgB .pbig').innerText) && document.querySelectorAll('#pgB .pgh').length == 2), 'right card: All 0/8 + a bar per typology');
  // pick 3 rows with Shift, press C
  await r.click('tr[data-r="0"] td.nm'); await r.click('tr[data-r="2"] td.nm', { modifiers: ['Shift'] }); await page.keyboard.press('c'); await page.waitForTimeout(150);
  ok(await r.evaluate(() => Object.values(R.items).filter(x => x.st == 'cm').length == 3), 'Shift-pick 3 + C = all 3 "Comments"');
  await r.fill('#pNote', 'Check the door tags'); await r.evaluate(() => { $('pNote').dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(100);
  ok(await r.evaluate(() => Object.values(R.items).filter(x => x.note == 'Check the door tags').length == 3), 'one note for the 3 picked');
  await r.evaluate(() => { document.activeElement && document.activeElement.blur(); SEL = {}; for (const L of shown.filter(l => !(R.items[l.key] || {}).st).slice(0, 2)) SEL[L.key] = 1; paintSel(); }); await page.keyboard.press('Space'); await page.waitForTimeout(150);
  const b = await r.evaluate(() => ({ big: document.querySelector('#pgB .pbig').innerText.replace(/\s+/g, ' '), heads: [...document.querySelectorAll('#pgB .pgh')].map(h => h.innerText.replace(/\s+/g, ' ')), foot: $('pgF').innerText }));
  ok(/All 5\/8 63%/.test(b.big) && /Typology 1BRA 5 drawings 5\/5 100%/.test(b.heads[0]) && /Typology 2BRA 3 drawings 0\/3 0%/.test(b.heads[1]), 'bars: All 5/8 · 1BRA 5/5 · 2BRA 0/3: ' + b.big + ' | ' + b.heads.join(' | '));
  ok(/5\/8 reviewed/.test(b.foot) && /3 still to check/.test(b.foot), 'footer: 5/8 reviewed · 3 still to check');
  await r.evaluate(() => { SEL = {}; SEL[shown[0].key] = 1; cur = 0; curKey = shown[0].key; paintSel(); });
  ok(await r.evaluate(() => /\.pdf/.test($('pk').innerText) && /\.dwg/.test($('pk').innerText) && /T1 · 2BRA/.test($('pk').innerText)), 'one picked: its files (click to open) + Tower · Typology in the card');
  await page.screenshot({ path: out + '/m_review_layout.png' });
};
