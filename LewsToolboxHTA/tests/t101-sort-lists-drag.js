// Sort into folders: 📋 folders from lists (pasted numbers or a My set - it follows the set), latest revision only;
// ✋ drag files onto a folder (Ctrl / Shift for many; the next revision follows), ✚ your own new folders, clear; = here (in the same folder); ★ Saved keeps it all
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = i => '5013-KEO-T1-ZZ-PLN-INT-' + (40100 + i);
    for (let i = 0; i < 8; i++) { add('P:\\All\\' + N(i) + '-T1.pdf'); add('P:\\All\\' + N(i) + '-T0.pdf'); }
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; for (let i = 0; i < 8; i++) D[N(i)] = { num: N(i), title: 'PLAN ' + i, tower: 'T1', typo: '1BRA', ok: true, inMidp: true };
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [{ id: 's1', name: 'Client pack', keys: [N(4), N(5)] }] }); });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'sort'); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ }), fr = await (await s.frameElement()).boundingBox();
  await s.evaluate(() => { top.__nextFolder = 'P:\\All'; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate(() => { cfg.levels = []; save(); draw(); }); await s.click('#latest');
  // 📋 lists
  await s.evaluate(() => $('bLists').click());
  ok(await s.evaluate(() => $('cl').style.display == 'block' && /My set: Client pack \(2\)/.test($('clRows').innerHTML)), '📋 From lists...: each folder = paste the numbers, or pick a My set (Client pack, 2 drawings)');
  await s.fill('#clName', 'Packages');
  await s.evaluate(() => { const r = $('clRows').children[0]; r.querySelector('input').value = 'Package 01'; r.querySelector('textarea').value = '5013-KEO-T1-ZZ-PLN-INT-40100-T1\t PLAN 0\n5013-KEO-T1-ZZ-PLN-INT-40101\n5013-KEO-T1-ZZ-PLN-INT-40102.pdf'; });
  await s.click('#clAdd'); await s.evaluate(() => { const r = $('clRows').children[1]; r.querySelector('input').value = 'Client pack'; const sel = r.querySelector('select'); sel.value = 's1'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await s.evaluate(() => /follows the set/.test($('clRows').innerText)), 'a My set: "follows the set" - drawings added to it later go in too');
  await s.click('#clOk');
  const P = () => s.evaluate(() => picked().map(f => pathOf(f).map(p => p.name).join('/') + ':' + f.name.slice(-12)).sort().join(' | '));
  const p1 = await P();
  ok(/Package 01:40100-T1\.pdf/.test(p1) && /Package 01:40102-T1\.pdf/.test(p1) && /Client pack:40104-T1\.pdf/.test(p1) && /Not on a list:40107-T1\.pdf/.test(p1) && !/T0\.pdf/.test(p1), 'pasted numbers (with rev, with title after a tab, with .pdf) and the set → their folders; latest revision only; the rest → "Not on a list": ' + p1);
  await page.evaluate(() => { const R = JSON.parse(window.__mockFs.files[Object.keys(window.__mockFs.files).find(k => /register\\p1\.json$/.test(k))].text); R.sets[0].keys.push('5013-KEO-T1-ZZ-PLN-INT-40106'); LT.saveJson(LT.registerFile('p1'), R); });
  await s.click('#bRead'); await page.waitForTimeout(300);
  ok(/Client pack:40106-T1\.pdf/.test(await P()), 'a drawing added to the My set later goes into its folder too');
  // ✚ new folder + ✋ drag
  await s.evaluate(() => { window.prompt = () => 'Coordination'; }); await s.evaluate(() => $('bNewF').click());
  ok(await s.evaluate(() => !!document.querySelector('.tf[data-path="Coordination"]')), '✚ New folder: "Coordination" (empty) - drag files onto it');
  await s.evaluate(() => $('bOpenAll').click());
  const rowSel = n => '.tfl[data-fp$="' + n + '-T1.pdf"]';
  await s.click(rowSel('40107')); await s.click(rowSel('40103'), { modifiers: ['Control'] });
  const box = await s.evaluate(([a, b]) => { const r = document.querySelector(a).getBoundingClientRect(), t = document.querySelector(b).getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2, tx: t.left + 40, ty: t.top + t.height / 2 }; }, [rowSel('40107') , '.tf[data-path="Coordination"]']);
  await page.mouse.move(fr.x + box.x, fr.y + box.y); await page.mouse.down(); await page.mouse.move(fr.x + box.tx, fr.y + box.ty, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  const p2 = await P();
  ok(/Coordination:40107-T1\.pdf/.test(p2) && /Coordination:40103-T1\.pdf/.test(p2) && /\b2 by hand/.test(await s.evaluate(() => $('bUnpin').innerText)), 'pick 2 (click, Ctrl+click) and drag them onto Coordination: they go there (✋ 2 by hand)');
  ok(await s.evaluate(() => $('dgGhost').style.display == 'none' && document.querySelectorAll('.tfl.pin').length == 2), 'the dragged files show ✋; no drag box left');
  await page.screenshot({ path: out + '/m_sort_lists_drag.png' });
  await s.click('#side .sh .ddb'); await page.waitForTimeout(100); ok(await s.evaluate(() => getComputedStyle($('bLists')).display != 'none'), '✚ Add ▾ opens: Folders from lists · My grouping · New folder'); await page.screenshot({ path: out + '/m_sort_add_menu.png' }); await s.click('#res'); ok(await s.evaluate(() => !document.querySelector('.dd.open')), 'a click anywhere closes it');
  // a new revision follows the hand choice
  await page.evaluate(() => { const fs = window.__mockFs, p = 'P:\\All\\5013-KEO-T1-ZZ-PLN-INT-40107-T2.pdf'; fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; });
  await s.click('#bRead'); await page.waitForTimeout(300);
  ok(/Coordination:40107-T2\.pdf/.test(await P()), 'the next revision (T2) goes to the same folder by itself');
  // ★ Saved keeps lists + hand moves + own folders
  await s.evaluate(() => { window.prompt = () => 'Weekly issue'; }); await s.click('#bPre'); await page.waitForTimeout(100);
  await s.evaluate(() => { [...document.querySelectorAll('#menu [data-mi]')].find(x => /Save this sorting/.test(x.innerText)).click(); });
  await s.evaluate(() => { cfg.pins = {}; cfg.extra = []; cfg.levels = []; save(); draw(); });
  await s.evaluate(() => { const P = cfg.presets.find(p => p.name == 'Weekly issue'); cfg.levels = JSON.parse(JSON.stringify(P.levels)); cfg.pins = JSON.parse(JSON.stringify(P.pins || {})); cfg.extra = (P.extra || []).slice(0); save(); draw(); });
  ok(/Coordination:40107-T2\.pdf/.test(await P()) && /Package 01/.test(await P()), '★ Saved keeps the lists, your folders and what you dragged - next time is one click');
  // give one back
  await s.evaluate(() => $('bOpenAll').click()); await s.click(rowSel('40103') + ' [data-unpin]');
  ok(/Not on a list:40103-T1\.pdf/.test(await P()), 'click ✋ on a file: back to the sorting');
  // = here, Move
  await s.evaluate(() => { window.confirm = () => true; window.alert = () => {}; }); await s.evaluate(() => $('bHere').click());
  ok(await s.evaluate(() => cfg.dest == 'P:\\All' && cfg.move && /here, in the same folder/.test($('sum').innerText)), '= here: the folders go inside the same folder (Move, to tidy it)');
  await s.click('#bGo'); await page.waitForTimeout(300); await s.click('#plRun'); await page.waitForTimeout(300);
  const F = await page.evaluate(() => Object.keys(window.__mockFs.files).filter(k => /^p:\\all\\/.test(k)).map(k => k.substring(7)).sort());
  ok(F.includes('package 01\\5013-keo-t1-zz-pln-int-40100-t1.pdf') && F.includes('client pack\\5013-keo-t1-zz-pln-int-40104-t1.pdf') && F.includes('coordination\\5013-keo-t1-zz-pln-int-40107-t2.pdf') && F.includes('5013-keo-t1-zz-pln-int-40100-t0.pdf'), 'Move here: the folders made inside P:\\All with their files; older revisions stay at the top');
};
