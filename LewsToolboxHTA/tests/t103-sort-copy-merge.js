// Folder Check > ⇄ Sort & copy (Sort into folders + Two folders in one): From card with Tower · Typology · Model from the MIDP, Into card (the folder as it is when nothing is ticked, the sorted folders when something is);
// Copy → / Move → / ← Copy / ← Move and drag across; every file checked first (new / newer / newer revision → _Superseded / already there / other name / open in another program); Run; Undo; tick boxes centred
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
  await page.evaluate((n) => { const fs = window.__mockFs, add = (p, t, time, locked) => { fs.files[p.toLowerCase()] = { path: p, text: t, time: time, locked: !!locked }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const now = Date.now(), old = now - 5 * 864e5, L = 'P:\\WIP\\PDF\\', R = 'P:\\IFC\\PDF\\';
    add(L + n[0], 'new drawing', now); add(L + n[1], 'NEWER version', now); add(L + n[2], 'locked one', now, true); add(L + n[3], 'rev T2', now); add(L + n[4], 'spaces', now); add(L + 'notes.txt', 'Issue notes', now);
    add(R + n[5], 'older version', old); add(R + n[6], 'rev T1', old); add(R + n[7], 'dashes', old); fs.dirs['p:\\ifc\\pdf\\sub'] = 'P:\\IFC\\PDF\\Sub';
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; D['5013-KEO-T1-ZZ-SEC-INT-30100'] = { num: '5013-KEO-T1-ZZ-SEC-INT-30100', title: 'SECTION A', tower: 'XX', typo: '2BRA', model: '5013-KEO-XX-ZZ-M3-INT-21002', ok: true, inMidp: true };
    D['5013-KEO-T1-ZZ-SEC-INT-30140'] = { num: '5013-KEO-T1-ZZ-SEC-INT-30140', title: 'SECTION B', tower: 'T1', typo: '1BRA', model: '', ok: true, inMidp: true };
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] });
  }, [N('30100-T2.pdf'), N('30110-T2.pdf'), N('30120-T2.pdf'), N('30140-T2.pdf'), '5013 KEO T1 ZZ SEC INT 30150.pdf', N('30110-T2.pdf'), N('30140-T1.pdf'), N('30150.pdf')]);
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ });
  await c.evaluate(() => setView('twin')); await page.waitForTimeout(700);
  ok(await c.evaluate(() => $('fcSel').value == 'sort' && cfg.view == 'sort'), 'a saved "Two folders" view opens ⇄ Sort & copy');
  const s = page.frame({ url: /sort\.html/ }), fr = await (await s.frameElement()).boundingBox();
  await s.evaluate(() => { cfg.levels = []; cfg.extra = []; cfg.pins = {}; save(); top.__nextFolder = 'P:\\WIP\\PDF'; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate(() => { top.__nextFolder = 'P:\\IFC\\PDF'; }); await s.click('#bDestI'); await page.waitForTimeout(200);
  ok(await s.evaluate(() => FILES.length == 6 && document.querySelectorAll('#fromL .ff').length == 6 && document.querySelectorAll('#tree .ir[data-rp]').length == 3 && document.querySelectorAll('#tree .ir.dir').length == 1), 'nothing ticked: From card 6 files | Into card = the folder as it is (3 files + a subfolder)');
  ok(await s.evaluate(() => $('midBack').style.display != 'none' && /straight into the folder/.test($('sum').innerText) && /into PDF/.test($('bGo').innerText)), '← Copy / ← Move shown; "Check, then copy 6 file(s) into PDF"');
  // the MIDP line
  const row = n => s.evaluate((n) => { const r = [...document.querySelectorAll('#fromL .ff')].find(x => x.getAttribute('data-fp').indexOf(n) >= 0); return r ? r.innerText.replace(/\s+/g, ' ') : ''; }, n);
  ok(/XX · 2BRA · INT-21002/.test(await row('30100')) && /T1 · 1BRA/.test(await row('30140')) && /not in the MIDP/.test(await row('30110')) && !/MIDP/.test(await row('notes.txt')), 'the MIDP knows it: small "XX · 2BRA · INT-21002" under the name; "not in the MIDP" for drawings it doesn\'t know; nothing for notes.txt');
  // tags
  ok(/✔ new/.test(await row('30100')) && /newer than there/.test(await row('30110')) && /replaces T1/.test(await row('30140')) && /another name/.test(await row('30150')), 'each file says what happens: ✔ new · ⇧ newer than there · ↻ replaces T1 · ⚠ there under another name');
  // pick 2, Copy →
  const sel = n => '#fromL .ff[data-fp*="' + n + '"]';
  await s.click(sel('30100')); await s.click(sel('30140'), { modifiers: ['Control'] });
  ok(await s.evaluate(() => /2 selected/.test($('fromF').innerText)), 'click + Ctrl+click: 2 selected');
  await s.click('[data-op="copy|F"]'); await page.waitForTimeout(150);
  ok(await s.evaluate(() => /Checked: Copy 2/.test($('planH').innerText) && /new there/.test($('planL').innerText) && /newer revision/.test($('planL').innerText)), 'Copy →: checked first - 1 new there, 1 newer revision (the older one there)');
  await page.screenshot({ path: out + '/m_sortcopy_plan.png' });
  await s.click('#plRun'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30100-T2.pdf') && LT.fso.FileExists('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30140-T2.pdf') && LT.fso.FileExists('P:\\IFC\\PDF\\_Superseded\\5013-KEO-T1-ZZ-SEC-INT-30140-T1.pdf') && LT.fso.FileExists('P:\\WIP\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30100-T2.pdf')), 'Run: copied; T1 moved to _Superseded; the originals stay');
  ok(/already there/.test(await row('30100')), 'run again would skip it: = already there');
  // Move: a locked file + a newer one
  await s.click(sel('30110')); await s.click(sel('30120'), { modifiers: ['Control'] }); await s.click('[data-op="move|F"]'); await page.waitForTimeout(150);
  ok(await s.evaluate(() => /can't go/.test($('planH').innerText) && /open in another program/.test($('planL').innerText) && /yours is newer/.test($('planL').innerText)), 'Move →: the file open in another program can\'t go (skipped), the newer one replaces the one there');
  await s.click('#plRun'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /NEWER/.test(window.__mockFs.files['p:\\ifc\\pdf\\5013-keo-t1-zz-sec-int-30110-t2.pdf'].text) && !LT.fso.FileExists('P:\\WIP\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30110-T2.pdf') && LT.fso.FileExists('P:\\WIP\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30120-T2.pdf')), 'Run: moved (the one there kept for Undo); the locked one stays');
  await s.click('#bUndo'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\WIP\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30110-T2.pdf') && /older/.test(window.__mockFs.files['p:\\ifc\\pdf\\5013-keo-t1-zz-sec-int-30110-t2.pdf'].text)), 'Undo: moved back, the replaced one comes back');
  // ← Copy from Into
  await s.click('#tree .ir[data-rp*="30150"]'); await s.click('[data-op="copy|I"]'); await page.waitForTimeout(150);
  ok(await s.evaluate(() => /Checked: Copy 1 file\(s\) ← PDF/.test($('planH').innerText) && /need a look/.test($('planL').innerText) && /another name/.test($('planL').innerText)), '← Copy from the Into card: checked - the same file is there under another name (keep both)');
  await s.click('#plRun'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\WIP\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30150.pdf') && LT.fso.FileExists('P:\\WIP\\PDF\\5013 KEO T1 ZZ SEC INT 30150.pdf')), 'keep both: copied back next to it');
  // drag From → Into
  const b = await s.evaluate(() => { const r = document.querySelector('#fromL .ff[data-fp*="notes"]').getBoundingClientRect(), t = $('cI').getBoundingClientRect(); return { x: r.left + 40, y: r.top + 8, tx: t.left + 120, ty: t.top + 200 }; });
  await page.mouse.move(fr.x + b.x, fr.y + b.y); await page.mouse.down(); await page.mouse.move(fr.x + b.tx, fr.y + b.ty, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  ok(await s.evaluate(() => /Copy.*1 file\(s\) into PDF/.test(($('menu') || {}).innerText || '') && $('dgGhost').style.display == 'none'), 'drag a file onto the Into card: Copy / Move into PDF? (no drag box left)');
  await s.evaluate(() => { [...document.querySelectorAll('#menu [data-mi]')].find(x => /Copy/.test(x.innerText)).click(); }); await page.waitForTimeout(100);
  ok(await s.evaluate(() => /Checked: Copy 1/.test($('planH').innerText)), '... then checked like the buttons'); await s.click('#plClear');
  // sorted: tick Tower
  await s.evaluate(() => { top.__nextFolder = 'P:\\Sorted'; $('bDest').click(); }); await s.click('#chips input[data-g="tower"]'); await page.waitForTimeout(100);
  ok(await s.evaluate(() => $('midBack').style.display == 'none' && !!document.querySelector('.tf[data-path="XX"]') && /✔ new/.test($('tree').innerText) && /into 3 folder\(s\)/.test($('bGo').innerText)), 'tick Tower: the Into card shows the folders to be made (XX, T1, No tower) with ✔ new; ← buttons hidden');
  await s.evaluate(() => $('bOpenAll').click()); await page.screenshot({ path: out + '/m_sortcopy_sorted.png' });
  // drag from the From card onto a folder
  const d = await s.evaluate(() => { const r = document.querySelector('#fromL .ff[data-fp*="notes"]').getBoundingClientRect(), t = document.querySelector('.tf[data-path="XX"]').getBoundingClientRect(); return { x: r.left + 40, y: r.top + 8, tx: t.left + 60, ty: t.top + t.height / 2 }; });
  await page.mouse.move(fr.x + d.x, fr.y + d.y); await page.mouse.down(); await page.mouse.move(fr.x + d.tx, fr.y + d.ty, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  ok(await s.evaluate(() => pathOf(FILES.find(f => f.name == 'notes.txt')).map(p => p.name).join('/') == 'XX'), 'drag a file from the From card onto a folder: it goes there (✋ by hand)');
  await s.click('#bGo'); await page.waitForTimeout(150); await s.click('#plRun'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\Sorted\\XX\\5013-KEO-T1-ZZ-SEC-INT-30100-T2.pdf') && LT.fso.FileExists('P:\\Sorted\\XX\\notes.txt') && LT.fso.FileExists('P:\\Sorted\\T1\\5013-KEO-T1-ZZ-SEC-INT-30140-T2.pdf')), 'Check, then copy: into XX / T1 / No tower');
  // tick boxes centred in their buttons
  const cen = await s.evaluate(() => [...document.querySelectorAll('#chips .gch')].slice(0, 6).map(l => { const a = l.getBoundingClientRect(), i = l.querySelector('input').getBoundingClientRect(); return Math.abs((a.top + a.bottom) / 2 - (i.top + i.bottom) / 2); }));
  ok(cen.every(x => x <= 1.5), 'the tick box sits in the middle of its button (off by ' + cen.map(x => x.toFixed(1)).join(', ') + ' px)');
};
