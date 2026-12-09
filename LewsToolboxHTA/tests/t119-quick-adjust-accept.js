// Quick check: columns hide / resize, the cards line drags, Accept a problem (one, all like it, undo) - accepted ones stop counting everywhere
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
    add('P:\\Iss\\5013-KEO-T2-ZZ-SEC-INT-40210-T1.pdf'); add('P:\\Iss\\5013-KEO-T1-ZZ-SEC-INT-30170.pdf'); add('P:\\Iss\\5013-KEO-T1-ZZ-SEC-INT-30180.pdf');
    LT.saveJson(LT.dataPath('naming.json'), { last: 0, rules: [{ name: 'Akala', sep: '-', parts: ['Project','Orig','Tower','Lvl','Type','Role','Number'].map(n => ({ name: n, kind: 'any' })).concat([{ name: 'Revision', kind: 'rev' }]) }] });
  });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(900);
  const q = page.frame({ url: /quick\.html/ });
  ok(await q.evaluate(() => /The folder\(s\) to check/.test($('side').innerText) && /Check against/.test($('side').innerText) && /What to check/.test($('side').innerText) && /Tidy up/.test($('side').innerText) && document.querySelectorAll('.card2').length == 2), 'side panel with steps 1-4 + two cards');
  await q.evaluate(() => { top.__nextFolder = 'P:\\Iss'; }); await q.click('#pFold'); await q.click('#fAdd');
  await q.evaluate(() => { document.onclick(); cfg.against = { kind: 'midp' }; cfg.types = ['pdf']; cfg.grp = 'typo'; save(); bar(); });
  await q.click('#bRun'); await page.waitForTimeout(400);
  await q.evaluate(() => { cfg.qmode = 'checks'; save(); drawPg(); });
  const S = () => q.evaluate(() => ({ am: [...document.querySelectorAll('#pgL .pl2.am')].map(x => x.querySelector('.n').innerText + ' ' + [...x.querySelectorAll('.tag.t-warn')].map(t => t.innerText).join(' | ')), cards: $('cards').innerText.replace(/\s+/g, ' '), chk: $('chkB').innerText.replace(/\s+/g, ' '), foot: $('pgF').innerText }));
  let a = await S();
  ok(a.am.filter(x => /3017|3018/.test(x) && /name:/.test(x)).length == 2 && /2 name not as the naming rule/.test(a.cards), 'the 2 files with no revision are amber "name" + card 4 says 2');
  ok(await q.evaluate(() => document.querySelectorAll('#pgL .pl2.am .acc').length >= 2), 'each problem tag has a ✔ accept button');
  /* accept one: there are 2 like it -> menu: this one / all 2 */
  await q.evaluate(() => [...document.querySelectorAll('#pgL .pl2.am')].find(x => /30170/.test(x.innerText)).querySelector('[data-it^="name|"] .acc').click());
  const mi = await q.evaluate(() => [...document.querySelectorAll('#menu .mi')].map(x => x.innerText));
  ok(mi.length == 2 && /this drawing/.test(mi[0]) && /all 2 drawings/.test(mi[1]), 'accept: "this drawing" or "all 2 drawings with ..." : ' + mi.join(' | '));
  await q.evaluate(() => document.querySelectorAll('#menu .mi')[0].click());
  a = await S();
  ok(!a.am.some(x => /30170/.test(x) && /name:/.test(x)) && a.am.some(x => /30180/.test(x)) && /1 name not as the naming rule/.test(a.cards), 'accepted 30170: no longer amber for its name, card 4 now 1');
  ok(/1 accepted/.test(a.chk) && await q.evaluate(() => /✔ name:/.test([...document.querySelectorAll('#pgL .pl2')].find(x => /30170/.test(x.innerText)).innerText)), 'the line shows a grey "✔ name: ..." accepted tag + "1 accepted · undo all"');
  ok(await q.evaluate(() => Object.keys(LT.readJson(LT.dataPath('quick.json')).acc).length == 1), 'remembered in quick.json');
  await q.evaluate(() => document.querySelector('#pgL .unacc').click());
  a = await S(); ok(/2 name not as the naming rule/.test(a.cards) && !/accepted/.test(a.chk), '↶ undo: counts again (2)');
  /* accept all like it */
  await q.evaluate(() => document.querySelector('#pgL .pl2.am [data-it^="name|"] .acc').click()); await q.evaluate(() => document.querySelectorAll('#menu .mi')[1].click());
  a = await S(); ok(!/name not as/.test(a.cards) && !a.am.some(x => /name:/.test(x)) && /2 accepted/.test(a.chk), 'accept for all 2: no name problems left anywhere');
  await q.evaluate(() => { run(); }); await page.waitForTimeout(400);
  a = await S(); ok(!/name not as/.test(a.cards) && /2 accepted/.test(a.chk), 'still accepted after Check again');
  ok(!a.am.some(x => /3017|3018/.test(x)) && await q.evaluate(() => [...document.querySelectorAll('#pgL .pl2.dn')].some(x => /30170/.test(x.innerText))), 'a new file with no revision: accepting its name also stops the "no rev" flag - the line is green');
  await page.screenshot({ path: out + '/t119-accepted.png' });
  await q.evaluate(() => document.querySelector('#chkB [data-unaccall]').click());
  a = await S(); ok(/2 name not as/.test(a.cards), 'undo all: both count again');
  /* columns: hide */
  await q.click('[data-q="all"]');
  await q.click('#qCols');
  ok(await q.evaluate(() => document.querySelectorAll('#menu .mi').length == 8), 'Columns menu: 7 columns + reset');
  await q.evaluate(() => [...document.querySelectorAll('#menu .mi')].find(x => /Model/.test(x.innerText)).click());
  await q.evaluate(() => [...document.querySelectorAll('#menu .mi')].find(x => /Files/.test(x.innerText)).click());
  await q.evaluate(() => LT.hideMenu());
  let hd = await q.evaluate(() => [...document.querySelectorAll('#qtab th')].map(t => t.innerText.trim()).join('|'));
  ok(hd == 'Drawing number|Rev|Tower|Typology|Problem', 'Model + Files hidden: ' + hd);
  ok(await q.evaluate(() => { CS = { r0: 0, c0: 3, r1: 0, c1: 4 }; return /^1BRA\t/.test(csText()); }), 'copy uses the shown columns (Typology then Problem)');
  /* column width: drag the Rev edge */
  const fr = await (await q.frameElement()).boundingBox();
  const e1 = await q.evaluate(() => { const r = document.querySelectorAll('#qtab .crz')[1].getBoundingClientRect(); return [r.left + 2, r.top + 5, document.querySelectorAll('#qtab th')[1].offsetWidth]; });
  await page.mouse.move(fr.x + e1[0], fr.y + e1[1]); await page.mouse.down(); await page.mouse.move(fr.x + e1[0] + 80, fr.y + e1[1], { steps: 5 }); await page.mouse.up();
  const w2 = await q.evaluate(() => document.querySelectorAll('#qtab th')[1].offsetWidth);
  ok(w2 >= e1[2] + 60, 'drag the Rev edge 80px wider: ' + e1[2] + ' -> ' + w2);
  ok(await q.evaluate(() => { const c = LT.readJson(LT.dataPath('quick.json')); return c.qcw && c.qcw[1] > 60 && c.qhide[4] && c.qhide[6]; }), 'widths + hidden columns saved');
  await q.evaluate(() => { cfg.qhide = {}; cfg.qcw = null; save(); drawList(); });
  /* the line between the cards */
  const sp = await q.evaluate(() => { const r = $('qSplit').getBoundingClientRect(); return [r.left + 5, r.top + 100, $('cL').offsetWidth]; });
  await page.mouse.move(fr.x + sp[0], fr.y + sp[1]); await page.mouse.down(); await page.mouse.move(fr.x + sp[0] + 200, fr.y + sp[1], { steps: 5 }); await page.mouse.up();
  const sp2 = await q.evaluate(() => [$('cL').offsetWidth, cfg.split]);
  ok(sp2[0] > sp[2] + 150 && sp2[1] > 50, 'drag the line between the cards: the left card is wider (' + sp[2] + ' -> ' + sp2[0] + ', ' + sp2[1] + '%)');
  await page.screenshot({ path: out + '/t119-quick.png' });
  await q.evaluate(() => $('qSplit').ondblclick());
  ok(await q.evaluate(() => cfg.split == 50), 'double-click the line = half and half');
};
