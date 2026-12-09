// Quick check in the Folder Check layout: side panel with steps 1-4, two cards, green/red bars with 5/8 grouped by Tower | Typology | Model, "all drawings" one line each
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
  const r = await q.evaluate(() => ({ big: document.querySelector('#pgL .pbig').innerText, heads: [...document.querySelectorAll('#pgL .pgh')].map(h => h.innerText.replace(/\s+/g, ' ')), td: [...document.querySelectorAll('#pgL .pl2.td')].map(x => x.innerText), foot: $('pgF').innerText, bar: document.querySelector('#pgL .pgh .pbg i').style.width }));
  ok(/All/.test(r.big) && /7\/11/.test(r.big) && /64%/.test(r.big), 'All bar: 7/11 · 64%: ' + r.big.replace(/\s+/g, ' '));
  ok(r.heads.length == 2 && /Typology 1BRA 8 drawings 6\/8 75%/.test(r.heads[0]) && /Typology 2BRA 3 drawings 1\/3 33%/.test(r.heads[1]), 'Typology bars: 1BRA 6/8 75% · 2BRA 1/3 33%: ' + r.heads.join(' | '));
  ok(r.bar == '75%', 'the 1BRA bar is 75% green');
  ok(r.td.length == 4 && r.td.some(x => /30170/.test(x) && /still to come/.test(x)) && r.td.some(x => /40230/.test(x)), 'red lines: the 4 still to come (30170, 30180, 40220, 40230)');
  ok(/7\/11 of the list in the folder/.test(r.foot) && /4 still to come/.test(r.foot), 'footer: 7/11 · 4 still to come');
  /* groups with red start open (all lines), click the heading = fold */
  ok(await q.evaluate(() => document.querySelectorAll('#pgL .pl2.dn').length == 7 && /30110\s*T2/.test($('pgL').innerText)), 'groups with red are open: the 7 green lines show, 30110 with its latest revision T2');
  await q.evaluate(() => document.querySelector('#pgL .pgh[data-g="1BRA"]').click());
  ok(await q.evaluate(() => !/30110/.test($('pgL').innerText) && /▸ Typology 1BRA/.test($('pgL').innerText) && /40220/.test($('pgL').innerText)), 'click the 1BRA heading: folded (▸), 2BRA still open');
  await q.evaluate(() => document.querySelector('#chkB [data-fold="0"]').click());
  ok(await q.evaluate(() => !document.querySelector('#pgL .pl2')), 'Fold all: no lines');
  await q.evaluate(() => document.querySelector('#chkB [data-fold="1"]').click());
  ok(await q.evaluate(() => document.querySelectorAll('#pgL .pl2').length == 11), 'Open all: all 11 lines');
  /* switch: more than one grouping at once (Tower + Typology), then Tower alone */
  const clk = (t) => q.evaluate((t) => [...document.querySelectorAll('#gSeg span')].find(s => s.innerText == t).click(), t);
  await clk('Tower');
  ok(await q.evaluate(() => cfg.grp == 'tower,typo' && document.querySelectorAll('#gSeg span.on').length == 2 && [...document.querySelectorAll('#pgL .pgh')].map(h => h.innerText.replace(/\s+/g, ' ')).join('|').match(/Tower T1 · Typology 1BRA 8 drawings 6\/8.*Tower T2 · Typology 2BRA 3 drawings 1\/3/)), 'Tower + Typology together: "Tower T1 · Typology 1BRA 6/8" · "Tower T2 · Typology 2BRA 1/3"');
  await clk('Typology');
  ok(await q.evaluate(() => cfg.grp == 'tower' && [...document.querySelectorAll('#pgL .pgh')].map(h => h.innerText.replace(/\s+/g, ' ')).join('|').match(/Tower T1 8 drawings 6\/8.*Tower T2 3 drawings 1\/3/)), 'Typology clicked again = off: Tower alone T1 6/8 · T2 1/3');
  await clk('Model');
  ok(await q.evaluate(() => cfg.grp == 'tower,model' && /Tower T1 · Model INT-1BRA/.test($('pgL').innerText)), 'Tower + Model: "Tower T1 · Model INT-1BRA"');
  await clk('None');
  ok(await q.evaluate(() => cfg.grp == '' && !document.querySelector('#pgL .pgh') && document.querySelector('#gSeg span.on').innerText == 'None'), 'None: no groups');
  await clk('Typology');
  /* left card: all drawings, one line each */
  await q.click('[data-q="all"]');
  const L = await q.evaluate(() => ({ h: $('lH').innerText, n: document.querySelectorAll('#qtab tr[data-r]').length, l: [...document.querySelectorAll('#qtab tr[data-r]')].find(x => /30110/.test(x.innerText)).innerText.replace(/\s+/g, ' '), cells: [...[...document.querySelectorAll('#qtab tr[data-r]')].find(x => /30110/.test(x.innerText)).cells].map(c => c.innerText) }));
  ok(/All the drawings in the folder/.test(L.h) && L.n == 7, 'left card: 7 drawings, one line each: ' + L.h);
  ok(/PDF/i.test(L.l) && /DWG/i.test(L.l) && /3 revs T0 · T1 · T2/.test(L.l) && /4 files/.test(L.l) && /×3 PDF/.test(L.l), "30110: PDF + DWG, 3 revs T0 · T1 · T2, 4 files, ×3 PDF flagged: " + L.l);
  ok(L.cells[0] == '5013-KEO-T1-ZZ-SEC-INT-30110' && L.cells[1] == 'T0, T1, T2' && L.cells[2] == 'T1' && L.cells[3] == '1BRA' && L.cells[4] == 'INT-1BRA', 'columns: Drawing | Rev | Tower | Typology | Model: ' + L.cells.slice(0, 5).join(' | '));
  await q.click('[data-q="miss"]');
  ok(await q.evaluate(() => [...document.querySelectorAll('#qtab tr[data-r]')].every(x => x.cells[2].innerText && x.cells[3].innerText)), 'Missing list: every line has its Tower and Typology');
  await q.click('[data-q="all"]');
  /* step 4 */
  ok(await q.evaluate(() => !!document.querySelector('#tidy #bKeep')), 'step 4 offers Keep the latest');
  await page.screenshot({ path: out + '/m_quick_layout.png' });
};
