// Folder Check > Check: Checklist = the MIDP's revisions (only the folder's drawings: same / older / newer / not in the MIDP) and Options > Compare with an earlier submission (new / revised / same revision but changed / gone)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: t || 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = n => '5013-KEO-T1-ZZ-PLN-INT-' + n;
    // earlier submission
    add('C:\\Sub1\\' + N(10100) + '-T0.pdf', 'aaa'); add('C:\\Sub1\\' + N(10101) + '-T1.pdf', 'bbb'); add('C:\\Sub1\\' + N(10102) + '-T1.pdf', 'ccc'); add('C:\\Sub1\\' + N(10199) + '-T1.pdf', 'old one');
    // this submission
    add('C:\\Sub2\\' + N(10100) + '-T1.pdf', 'aaa2'); add('C:\\Sub2\\' + N(10101) + '-T1.pdf', 'bbb'); add('C:\\Sub2\\' + N(10102) + '-T1.pdf', 'ccc changed!'); add('C:\\Sub2\\' + N(10103) + '-T2.pdf', 'new'); add('C:\\Sub2\\9999-OTHER-XX-ZZ-DR-A-0001-P01.pdf');
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; [[10100, 'T1'], [10101, 'T1'], [10102, 'T2'], [10103, 'T1'], [10104, 'T1']].forEach(([n, r]) => { D[N(n)] = { num: N(n), title: 'Plan ' + n, rev: r, tower: 'T1', typo: '1BRA', ok: true }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [] }); });
  await page.click('.nb[data-k="check"]'); await page.waitForTimeout(500); await page.mouse.move(900, 650);
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'checkall'); await page.waitForTimeout(500);
  const k = page.frame({ url: /checkall\.html/ });
  ok(await c.evaluate(() => ![...$('fcSel').options].slice(0, 3).some(o => /revisions|compare/.test(o.value)) && !$('fcSel').querySelector('option[value="revisions"]') && !!$('fcSel').querySelector('optgroup[label="Tools"] option[value="compare"]')), 'View ▾: Revisions is retired (inside Check); Compare is under Tools');
  await k.evaluate(() => { cfg.folders = ['C:\\Sub2']; cfg.src = null; cfg.prev = ''; save(); show(); });
  await k.click('#bSrc'); await k.click('#menu .mi >> text=MIDP'); await page.waitForTimeout(50);
  ok(await k.evaluate(() => cfg.src && cfg.src.kind == 'midp' && /MIDP revisions/.test($('bSrc').innerText)), 'Checklist ▾ > The MIDP\'s revisions');
  await k.click('#bRun'); await page.waitForTimeout(200);
  const rows = await k.evaluate(() => R.rows.map(r => r.it.base.slice(-5) + ':' + r.st + (r.revDir ? '/' + r.revDir : '')));
  console.log('   ' + rows.join(' '));
  ok(rows.join(' ') == '10100:OK 10101:OK 10102:Wrong revision/older 10103:Wrong revision/newer', 'only the folder\'s drawings, each against the MIDP revision: same (OK) / older / newer - 10104 (not in the folder) isn\'t listed as missing');
  ok(await k.evaluate(() => R.extra.length == 1 && /Not in the MIDP/.test($('res').innerText) && /MIDP revisions: 4 drawings of the folder checked/.test($('qty').innerText)), 'a file not in the MIDP says so; the summary: 4 drawings of the folder checked');
  const cards = await k.evaluate(() => $('cards').innerText.replace(/\s+/g, ' '));
  ok(/1 ⬇ Older than wanted/.test(cards) && /1 ⬆ Newer than wanted/.test(cards) && !/Missing/.test(cards), 'counts: older 1, newer 1 (no "missing"): ' + cards);
  // compare with the earlier submission
  await k.evaluate(() => { LT.pickFolder = () => 'C:\\Sub1'; cfg.src = null; save(); show(); }); await k.click('#bOth'); await k.click('#menu .mi >> text=Compare with an earlier submission');
  ok(await k.evaluate(() => cfg.prev == 'C:\\Sub1' && /vs earlier/.test($('bOth').innerText)), 'Options ▾ > Compare with an earlier submission (the last one sent)');
  await k.click('#bRun'); await page.waitForTimeout(200);
  const f = await k.evaluate(() => { const g = b => R.rows.find(r => r.it.base.endsWith(b)).flags; return { n103: g('10103').cnew, r100: g('10100').crev, c102: g('10102').cchg, same101: !g('10101').crev && !g('10101').cchg && !g('10101').cnew, gone: R.removed.map(x => x.base.slice(-5)).join(',') }; });
  ok(f.n103 && f.r100 && f.c102 && f.same101 && f.gone == '10199', 'compared: 10103 new, 10100 revised (T0 → T1), 10102 same revision but the file changed, 10101 unchanged, 10199 gone: ' + JSON.stringify(f));
  const cards2 = await k.evaluate(() => $('cards').innerText.replace(/\s+/g, ' '));
  ok(/2 🆕 New since the earlier one/.test(cards2) && /1 ⬆ Revised/.test(cards2) && /1 ≠ Changed, same revision/.test(cards2) && /1 ➖ Gone since the earlier one/.test(cards2), 'counts: new / revised / changed same revision / gone: ' + cards2);
  await k.click('#cards [data-cf="crem"]'); await page.waitForTimeout(80);
  ok(await k.evaluate(() => /10199/.test($('res').innerText) && /Gone since the earlier one/.test($('res').innerText)), 'click "Gone": the drawing that was in the earlier submission and isn\'t now');
  ok(/SAME REVISION, FILE CHANGED[\s\S]*10102/.test(await k.evaluate(() => reportText())), 'the copied report has the compare sections');
  await page.screenshot({ path: out + '/check_compare.png' });
};
