// Quick check: Count only | With checks (amber + problem tags), fold/open groups, plain file-type card, columns + Excel-like cell copy, double-click = show in folder
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: t == null ? 'x' : t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (n, typo, tower) => { D[n] = { num: n, title: 'Section ' + n.slice(-5), rev: 'T1', tower: tower, typo: typo, cat: 'APARTMENTS', ok: true, inMidp: true, model: '5013-KEO-' + tower + '-ZZ-M3-INT-' + typo }; };
    for (let i = 0; i < 8; i++) put('5013-KEO-T1-ZZ-SEC-INT-301' + (10 + i * 10), '1BRA', 'T1');     // 8 x 1BRA
    for (let i = 0; i < 3; i++) put('5013-KEO-T2-ZZ-SEC-INT-402' + (10 + i * 10), '2BRA', 'T2');     // 3 x 2BRA
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] });
    // 6 of the 8 1BRA there (30110 with 3 revisions + DWG), 1 of the 3 2BRA
    ['30110', '30120', '30130', '30140', '30150', '30160'].forEach(s => add('P:\\Iss\\5013-KEO-T1-ZZ-SEC-INT-' + s + '-T1.pdf'));
    add('P:\\Iss\\5013-KEO-T1-ZZ-SEC-INT-30110-T0.pdf'); add('P:\\Iss\\5013-KEO-T1-ZZ-SEC-INT-30110-T2.pdf'); add('P:\\Iss\\5013-KEO-T1-ZZ-SEC-INT-30110-T2.dwg');
    add('P:\\Iss\\5013-KEO-T2-ZZ-SEC-INT-40210-T1.pdf');
  });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(900);
  const q = page.frame({ url: /quick\.html/ });
  ok(await q.evaluate(() => /The folder\(s\) to check/.test($('side').innerText) && /Check against/.test($('side').innerText) && /What to check/.test($('side').innerText) && /Tidy up/.test($('side').innerText) && document.querySelectorAll('.card2').length == 2), 'side panel with steps 1-4 + two cards');
  await q.evaluate(() => { top.__nextFolder = 'P:\\Iss'; }); await q.click('#pFold'); await q.click('#fAdd');
  await q.evaluate(() => { document.onclick(); cfg.against = { kind: 'midp' }; cfg.types = ['pdf']; cfg.grp = 'typo'; save(); bar(); });
  await q.click('#bRun'); await page.waitForTimeout(400);
  const T = () => q.evaluate(() => ({ heads: [...document.querySelectorAll('#pgL .pgh')].map(h => h.innerText.replace(/\s+/g, ' ')), am: [...document.querySelectorAll('#pgL .pl2.am')].map(x => x.innerText.replace(/\s+/g, ' ')), chk: $('chkB').innerText.replace(/\s+/g, ' '), foot: $('pgF').innerText }));
  await q.evaluate(() => { cfg.qmode = 'count'; save(); drawPg(); });
  let a = await T();
  ok(/Count only/.test(a.chk) && /With checks/.test(a.chk) && a.am.length == 0, 'Count only: no amber lines: ' + a.chk);
  await q.evaluate(() => document.querySelector('#mSeg [data-m="checks"]').click());
  a = await T();
  ok(/Duplicates/.test(a.chk) && /Revision/.test(a.chk) && /Name/.test(a.chk), 'With checks: the check chips show: ' + a.chk);
  ok(a.am.length >= 1 && a.am.some(x => /30110/.test(x) && /×3 PDF/.test(x) && /T0, T2 are ≠ MIDP T1/.test(x)), '30110 is amber with its problem tags (×3 PDF, T0, T2 are ≠ MIDP T1): ' + a.am.join(' | '));
  ok(/with problems/.test(a.heads[0]) && /6\/8/.test(a.heads[0]), '1BRA bar still 6/8 + "with problems": ' + a.heads[0]);
  ok(/with problems/.test(a.foot), 'footer counts the problems: ' + a.foot);
  await q.evaluate(() => document.querySelector('#chkB [data-ck="dup"]').click());
  a = await T();
  ok(!a.am.some(x => /×\d PDF/.test(x)), 'Duplicates check off: no ×N PDF tag: ' + a.am.join(' | '));
  await q.evaluate(() => document.querySelector('#chkB [data-ck="dup"]').click());
  /* fold / open */
  await q.evaluate(() => document.querySelector('#chkB [data-fold="0"]').click());
  ok(await q.evaluate(() => !document.querySelector('#pgL .pl2') && /▸/.test($('pgL').innerText)), 'Fold all: lines hidden, ▸ on headings');
  await q.evaluate(() => document.querySelector('#pgL .pgh').click());
  ok(await q.evaluate(() => /▾/.test($('pgL').innerText) && /30110/.test($('pgL').innerText)), 'click a heading: that group opens');
  /* card 2: plain file types */
  const c2 = await q.evaluate(() => document.querySelector('#cards').innerText.replace(/\s+/g, ' '));
  ok(/PDF/.test(c2) && /\d+\/\d+/.test(c2) && /without/.test(c2), 'file type card in plain words: ' + c2);
  /* left table: columns + cell copy */
  await q.click('[data-q="all"]');
  const hd = await q.evaluate(() => [...document.querySelectorAll('#qtab th')].map(t => t.innerText.trim()));
  ok(hd.join('|') == 'Drawing number|Rev|Tower|Typology|Model|Problem|Files / title', 'columns: ' + hd.join(' | '));
  const txt = await q.evaluate(() => { CS = { r0: 0, c0: 0, r1: 2, c1: 0 }; csPaint(); return csText(); });
  ok(txt.split('\r\n').length == 3 && txt.split('\r\n').every(x => /^5013-KEO-/.test(x)), 'drag down 3 drawing numbers = 3 lines to copy: ' + JSON.stringify(txt));
  const txt2 = await q.evaluate(() => { CS = { r0: 0, c0: 0, r1: 0, c1: 2 }; return csText(); });
  ok(/\t/.test(txt2) && txt2.split('\t').length == 3, 'across 3 columns = tab separated: ' + JSON.stringify(txt2));
  ok(await q.evaluate(() => document.querySelectorAll('#qtab td.cs').length == 3), 'the picked cells are highlighted');
  /* drag with the mouse in the drawing column */
  const b = await q.evaluate(() => { const r = [...document.querySelectorAll('#qtab tr[data-r]')]; const g = c => { const x = c.getBoundingClientRect(); return [x.left + 5, x.top + x.height / 2]; }; return [g(r[0].cells[0]), g(r[3].cells[0])]; });
  const fr = await (await q.frameElement()).boundingBox();
  await page.mouse.move(fr.x + b[0][0], fr.y + b[0][1]); await page.mouse.down(); await page.mouse.move(fr.x + b[1][0], fr.y + b[1][1], { steps: 4 }); await page.mouse.up();
  ok(await q.evaluate(() => csText().split('\r\n').length == 4), 'mouse drag down 4 rows picks 4 drawing numbers');
  /* double-click = show in folder */
  await q.evaluate(() => { top.__shown = []; LT.showInFolder = p => top.__shown.push(p); });
  await q.dblclick('#qtab tr[data-r] td[data-c="0"]');
  ok(await q.evaluate(() => top.__shown.length == 1 && /\.pdf$/i.test(top.__shown[0])), 'double-click a left row = show the PDF in its folder: ' + await q.evaluate(() => top.__shown.join()));
  await q.evaluate(() => document.querySelector('#chkB [data-fold="1"]').click());
  await q.dblclick('#pgL .pl2.am');
  ok(await q.evaluate(() => top.__shown.length == 2), 'double-click an amber line on the right = show in folder');
  await page.screenshot({ path: out + '/t118-quick.png' });
};
