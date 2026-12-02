// Folder Check > ⚡ Quick check: one or more folders vs the MIDP (whole / part / My set / only the folder), ignore revision on / off, quantity per file type, duplicates (+ Keep the latest), missing pairs, empty files, not drawings, named differently
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: t == null ? 'x' : t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = s => '5013-KEO-T1-ZZ-' + s;
    // MIDP: 5 drawings in T1 (revs T1), one in T2
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (n, rev, tower, typo, inMidp) => { D[n] = { num: n, title: 'Title ' + n.slice(-5), rev: rev, tower: tower, typo: typo, cat: 'APARTMENTS', ok: true, inMidp: inMidp !== false }; };
    ['10100', '10110', '10120', '10130', '10140'].forEach(s => put(N('SEC-INT-' + s), 'T1', 'T1', '1BRA'));
    put('5013-KEO-T2-ZZ-SEC-INT-20100', 'T1', 'T2', '2BRB'); put(N('SEC-INT-10199'), 'T0', 'T1', '1BRA', false);
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [{ id: 's1', name: 'Two', keys: [N('SEC-INT-10100'), N('SEC-INT-10110')] }] });
    // folder PDF
    add('P:\\Out\\PDF\\' + N('SEC-INT-10100-T1.pdf')); add('P:\\Out\\PDF\\' + N('SEC-INT-10100-T0.pdf'));          // duplicate: two revisions
    add('P:\\Out\\PDF\\' + N('SEC-INT-10110-T1.pdf')); add('P:\\Out\\PDF\\' + N('SEC-INT-10110-T1 - Copy (2).pdf'));  // duplicate: a copy
    add('P:\\Out\\PDF\\' + N('SEC-INT-10120-T0.pdf'));                                                              // revision not as the MIDP
    add('P:\\Out\\PDF\\' + N('SEC-INT-10130-T1.pdf'), '');                                                          // empty file
    add('P:\\Out\\PDF\\' + N('SEC-INT-10199-T0.pdf'));                                                              // taken out of the MIDP
    add('P:\\Out\\PDF\\' + N('SEC-INT-77777-T1.pdf'));                                                              // not in the MIDP
    add('P:\\Out\\PDF\\MARKUP ' + N('SEC-INT-10100') + '.pdf'); add('P:\\Out\\PDF\\notes.txt');
    // folder DWG
    add('P:\\Out2\\DWG\\' + N('SEC-INT-10100-T1.dwg')); add('P:\\Out2\\DWG\\' + N('SEC-INT-10110-T1.dwg')); add('P:\\Out2\\DWG\\' + N('SEC-INT-10120-T1.dwg'));
  });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(900);
  const c = page.frame({ url: /check\.html/ });
  ok(await c.evaluate(() => $('fcSel').options[0].value == 'quick' && $('fcSel').value == 'quick'), 'Folder Check opens on ⚡ Quick check (first in the View list)');
  const q = page.frame({ url: /quick\.html/ });
  for (const p of ['P:\\Out', 'P:\\Out2']) { await q.evaluate((p) => { top.__nextFolder = p; }, p); await q.click('#pFold'); await q.click('#fAdd'); }
  await q.evaluate(() => { document.onclick(); cfg.against = { kind: 'midp', tower: 'T1' }; save(); bar(); });
  ok(await q.evaluate(() => /2 folders/.test($('pFold').innerText) && /MIDP · T1/.test($('pAg').innerText) && /PDF \+ DWG/.test($('pTy').innerText) && /on/.test($('tRev').className)), 'one line: 2 folders · against MIDP · T1 · expected PDF + DWG · ignore revision on');
  await q.click('#bRun'); await page.waitForTimeout(400);
  const m1 = await q.evaluate(() => ({ ok: M.ok.length, n: M.order.length, miss: M.miss.map(x => x.k.slice(-5)).join(), nl: M.notList.map(x => x.k.slice(-5) + ':' + x.why).join(), rev: M.rev.length }));
  ok(m1.n == 5 && m1.ok == 4 && m1.miss == '10140' && m1.rev == 0, '1. numbers vs MIDP (T1 only, revision ignored): 4 of 5 OK, 10140 missing: ' + JSON.stringify(m1));
  ok(/10199:taken out of the MIDP/.test(m1.nl) && /77777:not in the MIDP/.test(m1.nl), '... not on the list: 10199 (taken out of the MIDP), 77777 (not in the MIDP)');
  const ty = await q.evaluate(() => ({ pdf: M.types.pdf, dwg: M.types.dwg }));
  ok(ty.pdf.exp == 5 && ty.pdf.dw == 4 && ty.pdf.files == 6 && ty.dwg.dw == 3 && ty.dwg.files == 3, '2. quantity per type: PDF 4/5 drawings but 6 files; DWG 3/5: ' + JSON.stringify(ty));
  const dup = await q.evaluate(() => M.dup.map(d => d.k.slice(-5) + '.' + d.ext + ':' + d.fs.length + ':' + d.why).sort().join(' | '));
  ok(/10100\.pdf:2:different revisions/.test(dup) && /10110\.pdf:2:1 copy/.test(dup) && !/MARKUP/.test(dup), '3. duplicates: 10100 (T1 + T0), 10110 (+ a Copy (2)); the markup is not counted: ' + dup);
  const a4 = await q.evaluate(() => ({ pair: M.pair.map(x => x.k.slice(-5) + ':' + x.why).join(), empty: M.empty.length, loose: M.loose.length, nd: M.notDwg.map(x => x.f.name).join() }));
  ok(a4.pair == '10130:no DWG' && a4.empty == 1 && a4.loose == 1 && a4.nd == 'notes.txt', '4. also: 10130 has no DWG, 1 empty file, 1 named differently (MARKUP ...), notes.txt not a drawing: ' + JSON.stringify(a4));
  await page.screenshot({ path: out + '/m_quick.png' });
  /* revision on */
  await q.click('#tRev'); await page.waitForTimeout(150);
  ok(await q.evaluate(() => M.rev.map(x => x.k.slice(-5)).sort().join() == '10100,10120' && M.ok.length == 2 && /revision ≠ MIDP/.test($('cards').innerText)), 'ignore revision off: 10120 (PDF T0, MIDP T1) and 10100 (an old T0 PDF next to the T1) flagged; 2 OK');
  await q.click('[data-q="rev"]'); ok(await q.evaluate(() => /T0 \(PDF\) ≠ MIDP T1/.test($('lst').innerText)), 'click: the list shows T0 (PDF) ≠ MIDP T1');
  await q.click('[data-q="t:pdf"]'); ok(await q.evaluate(() => /no PDF/.test($('lst').innerText) && /×2 files/.test($('lst').innerText)), 'click PDF: the drawing without a PDF and the ones with 2 files');
  /* My set / only the folder */
  await q.evaluate(() => { cfg.against = { kind: 'set', set: 's1', setName: 'Two' }; cfg.ignoreRev = true; save(); analyse(); });
  ok(await q.evaluate(() => M.order.length == 2 && M.ok.length == 2 && M.notList.some(x => /not on this list/.test(x.why))), 'against a My set: 2 of 2 OK; the other drawings are "not on this list"');
  await q.evaluate(() => { cfg.against = { kind: 'folder' }; save(); analyse(); });
  ok(await q.evaluate(() => M.miss.length == 0 && M.order.length == 4), 'only what\'s in the folder: nothing missing, 4 drawings in the MIDP checked');
  /* summary + saved */
  await q.evaluate(() => { cfg.against = { kind: 'midp', tower: 'T1' }; save(); analyse(); window.__c = ''; LT.copyText = x => { window.__c = x; return true; }; });
  await q.click('#pExp'); await q.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Copy the summary/.test(m.innerText)).click(); });
  ok(await q.evaluate(() => /Drawings: 4\/5 OK, 1 missing/.test(window.__c) && /PDF: 4\/5 drawings, 6 file/.test(window.__c) && /Duplicates: 2/.test(window.__c)), 'Copy the summary: ' + await q.evaluate(() => window.__c.split('\r\n').slice(1, 3).join(' / ')));
  await q.evaluate(() => { window.prompt = () => 'T1 issue'; }); await q.click('#pSaved'); await q.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Save this check/.test(m.innerText)).click(); });
  ok(await q.evaluate(() => cfg.presets.length == 1 && cfg.presets[0].folders.length == 2 && cfg.presets[0].against.tower == 'T1'), '★ Saved: the whole check saved (folders, against, types, revision)');
  /* keep the latest */
  await q.click('#bKeep'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\Out\\PDF\\_Superseded\\5013-KEO-T1-ZZ-SEC-INT-10100-T0.pdf') && LT.fso.FileExists('P:\\Out\\PDF\\5013-KEO-T1-ZZ-SEC-INT-10100-T1.pdf') && LT.fso.FileExists('P:\\Out\\PDF\\_Superseded\\5013-KEO-T1-ZZ-SEC-INT-10110-T1 - Copy (2).pdf')), 'Keep the latest: T0 and the Copy (2) moved to _Superseded; T1 kept');
  ok(await q.evaluate(() => M.dup.length == 0 && M.types.pdf.files == 4), '... read again: no duplicates, PDF files = drawings (4)');
  await q.click('#bUnKeep'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\Out\\PDF\\5013-KEO-T1-ZZ-SEC-INT-10100-T0.pdf')) && await q.evaluate(() => M.dup.length == 2), 'Undo: moved back');
};
