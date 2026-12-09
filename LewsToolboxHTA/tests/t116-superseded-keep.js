// Superseded: choose which revision stays - "★ Keep this one" on a row (or K), remembered; or keep the MIDP revision
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.evaluate(() => {
    const add = (p) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: 'X', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.saveJson(LT.dataPath('register.json'), { current: 'p1', projects: [{ id: 'p1', name: 'Tower' }] });
    const D = {}, put = (n, rev) => { const k = '5013-KEO-T2-ZZ-PLN-INT-' + n; D[k] = { num: k, title: 'Plan ' + n, rev: rev, inMidp: true, tower: 'T2', typo: '1BRA1', model: 'M-1' }; };
    put('10150', 'T0'); put('30150', 'T1'); put('40150', 'C02');
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower', drawings: D, sets: [] });
    LT.saveJson(LT.dataPath('superseded.json'), { folder: 'C:\\Print', order: 'D, T, P, C', types: 'pdf' });
    const P = 'C:\\Print\\5013-KEO-T2-ZZ-PLN-INT-';
    [P + '10150-T0.pdf', P + '10150-T1.pdf', P + '30150-T0.pdf', P + '30150-T1.pdf', P + '40150-D2.pdf', P + '40150-T0.pdf'].forEach(add);
  });
  await page.evaluate(() => LTMain.show('superseded')); await page.waitForTimeout(1200);
  const f = page.frame({ url: /superseded\.html/ }); await f.evaluate(() => { window.confirm = () => true; window.alert = () => {}; });
  await f.click('#bLook'); await page.waitForTimeout(200);
  const kept = () => f.evaluate(() => groups.map(g => g.base.slice(-5) + ':' + g.files[0].rev).join(' '));
  ok(await kept() == '10150:T1 30150:T1 40150:T0', 'default: the latest stays (10150 T1, 30150 T1, 40150 T0): ' + await kept());
  ok(await f.evaluate(() => document.querySelectorAll('#res [data-keep]').length == 3), 'every old row has a ★ Keep this one button');
  // 10150: keep T0 instead of T1
  await f.evaluate(() => [...document.querySelectorAll('#res tr')].find(r => /10150-T0/.test(r.innerText)).querySelector('[data-keep]').click()); await page.waitForTimeout(150);
  ok(/10150:T0/.test(await kept()), 'Keep this one: 10150 keeps T0');
  ok(await f.evaluate(() => { const r = [...document.querySelectorAll('#res tr')].find(r => /10150-T1/.test(r.innerText)); return /moves to/.test(r.innerText) && /newer/.test(r.innerText); }), 'the newer T1 now moves, flagged "newer than the kept one"');
  ok(await f.evaluate(() => /T0 kept – your choice/.test($('res').innerText) && /1 drawing\(s\) with your own choice/.test($('keepInfo').innerText)), 'kept row says "your choice"; step 2 counts 1 own choice');
  ok(await f.evaluate(() => { const c = LT.readJson(LT.dataPath('superseded.json')); return Object.keys(c.keep).length == 1 && /10150/.test(Object.keys(c.keep)[0]) && c.keep[Object.keys(c.keep)[0]] == 'T0'; }), 'the choice is saved (remembered next time)');
  // 40150: pick the D2 row and press K
  await f.evaluate(() => [...document.querySelectorAll('#res tr')].find(r => /40150-D2/.test(r.innerText)).click());
  await f.press('body', 'k'); await page.waitForTimeout(150);
  ok(/40150:D2/.test(await kept()), 'pick a row + K: 40150 keeps D2 instead of T0');
  // the move: only the non-kept ones
  await f.evaluate(() => { SEL = {}; paintSel(); }); await f.click('#bRun'); await page.waitForTimeout(200);
  ok(await f.evaluate(() => { const fs = top.__mockFs.files; const has = (n) => !!fs[('C:\\Print\\5013-KEO-T2-ZZ-PLN-INT-' + n).toLowerCase()]; const sup = (n) => !!fs[('C:\\Print\\Superseded\\5013-KEO-T2-ZZ-PLN-INT-' + n).toLowerCase()];
    return has('10150-T0.pdf') && sup('10150-T1.pdf') && has('40150-D2.pdf') && sup('40150-T0.pdf') && has('30150-T1.pdf') && sup('30150-T0.pdf'); }), 'Move: kept T0 / D2 / T1 stay, the others go to Superseded');
  await f.click('#bUndo'); await page.waitForTimeout(200);
  // back to the latest
  await f.evaluate(() => document.querySelector('[data-unkeep]').click()); await page.waitForTimeout(150);
  ok(!/10150:T0/.test(await kept()) || !/40150:D2/.test(await kept()), 'back to the latest: one choice forgotten');
  await f.evaluate(() => { cfg.keep = {}; save(); find(); });
  // MIDP mode
  await f.selectOption('#keepBy', 'midp'); await page.waitForTimeout(150);
  ok(await kept() == '10150:T0 30150:T1 40150:T0', 'MIDP mode: 10150 keeps T0 (MIDP T0), 30150 T1: ' + await kept());
  ok(await f.evaluate(() => /T0 kept – as the MIDP/.test($('res').innerText) && /MIDP C02 not here/.test($('res').innerText)), 'MIDP mode says why; when the MIDP revision is not in the folder the latest stays with a note');
  await page.screenshot({ path: out + '/m_superseded_keep.png' });
};
