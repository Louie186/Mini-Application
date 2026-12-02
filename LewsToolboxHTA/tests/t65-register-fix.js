// Drawing Register: correct a wrong drawing number; the old number stays as a note; a MIDP that still has the old number keeps it corrected
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => { window.__excel = 1;
    const add = (p, t) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const xl = (p, rows) => { const cells = {}; rows.forEach((r, i) => r.forEach((v, j) => { if (v !== '') cells[(i + 1) + ',' + (j + 1)] = { show: v }; })); add(p, 'MOCKXL' + JSON.stringify([{ name: 'INT', visible: -1, cells }])); };
    const H = ['Drawing Number', 'Title', 'Rev'];
    const v1 = [H, ['APARTMENTS', '', ''], ['5013-KEO-T1-ZZ-PLN-INT-30100-T1', 'UNIT TYPE 2 BR - Type A (Res.1) - DETAILED PLANS', 'T1'], ['5013-KEO-T1-ZZ-PLN-INT-30160-T1', 'UNIT TYPE 2 BR - Type A (Res.1) - SECTIONAL ELEVATIONS', 'T1']];
    xl('C:\\MIDP\\V1.xlsx', v1);
    xl('C:\\MIDP\\V2.xlsx', v1.concat([['5013-KEO-T1-ZZ-PLN-INT-30170-T1', 'UNIT TYPE 2 BR - Type B (Res.1) - DETAILED PLANS', 'T1']]));
    xl('C:\\MIDP\\V3.xlsx', v1.map(r => /30160/.test(r[0]) ? ['5013-KEO-T1-ZZ-SEC-INT-30160-T1', r[1], 'T1'] : r).concat([['5013-KEO-T1-ZZ-PLN-INT-30170-T1', 'UNIT TYPE 2 BR - Type B (Res.1) - DETAILED PLANS', 'T1']]));
  });
  await page.click('.nb[data-k="register"]'); await page.waitForTimeout(400);
  const f = page.frame({ url: /register\.html/ });
  await f.evaluate(() => { window.prompt = () => 'Akala'; }); await f.click('#bFirst');
  await f.evaluate(() => { P.setup.sheet = 'INT'; P.setup.towerPart = 3; saveP(); loadMidp('C:\\MIDP\\V1.xlsx'); }); await f.click('#ldOk'); await page.waitForTimeout(200);
  const OLD = '5013-KEO-T1-ZZ-PLN-INT-30160', NEW = '5013-KEO-T1-ZZ-SEC-INT-30160';
  await f.evaluate((k) => { P.sets = [{ id: 's1', name: 'Elevations', keys: [k] }]; P.drawings[k].st = 'In progress'; P.drawings[k].tower = 'T1'; P.drawings[k].typo = '2BRA'; P.drawings[k].ok = true; saveP(); render(); }, OLD);
  // right-click the row -> Correct the drawing number...
  await f.click('tr[data-k="' + OLD + '"] td.no', { button: 'right' }); await page.waitForTimeout(100);
  await f.evaluate(() => { const m = document.querySelectorAll('#menu .mi'); for (let i = 0; i < m.length; i++) if (/Correct the drawing number/.test(m[i].innerText)) m[i].click(); }); await page.waitForTimeout(100);
  ok(await f.evaluate(() => $('ovFix').style.display == 'block' && /30160-T1/.test($('fxOld').innerText)), 'right-click > Correct the drawing number opens the dialog with the number now in the register');
  await f.fill('#fxNew', '5013-KEO-T1-ZZ-PLN-INT-30100'); await f.press('#fxNew', 'X'); await f.fill('#fxNew', '5013-KEO-T1-ZZ-PLN-INT-30100'); await f.evaluate(() => fixHint());
  ok(await f.evaluate(() => /already in the register/.test($('fxHint').innerText) && $('fxOk').disabled), 'a number that is already in the register is refused');
  await f.fill('#fxNew', NEW + '-T0'); await f.evaluate(() => fixHint()); await f.fill('#fxWhy', 'wrong code in the MIDP - PLN should be SEC');
  ok(await f.evaluate(() => /PLN/.test($('fxHint').innerText) && /SEC/.test($('fxHint').innerText) && !$('fxOk').disabled), 'it shows the part that changes (PLN -> SEC) and the revision');
  await page.screenshot({ path: out + '/register_fix_dialog.png' });
  await f.click('#fxOk'); await page.waitForTimeout(200);
  const st = await f.evaluate(([o, n]) => { const d = P.drawings[n]; return { gone: !P.drawings[o], num: d && d.num, rev: d && d.rev, st: d && d.st, typo: d && d.typo, from: d && d.fixes[0].from, why: d && d.fixes[0].why, set: P.sets[0].keys[0], map: P.fix[o], log: P.fixLog.length }; }, [OLD, NEW]);
  ok(st.gone && st.num == NEW && st.rev == 'T0' && st.st == 'In progress' && st.typo == '2BRA' && st.set == NEW && st.map == NEW && st.log == 1, 'corrected: new number + revision; keeps its status, Tower / Typology and set: ' + JSON.stringify(st));
  ok(st.from == OLD + '-T1' && /PLN should be SEC/.test(st.why), 'the old number and the reason are kept as a note');
  ok(await f.evaluate((n) => { const t = document.querySelector('tr[data-k="' + n + '"]').innerText; return /NUMBER CORRECTED/.test(t) && /number was/.test(t) && /PLN-INT-30160-T1/.test(t); }, NEW), 'the list shows NUMBER CORRECTED and "number was ..." under the title');
  await f.evaluate(() => { $('search').value = 'PLN-INT-30160'; render(); });
  ok(await f.evaluate((n) => shown.length == 1 && shown[0] == n, NEW), 'searching the old number still finds it');
  await f.evaluate(() => { $('search').value = ''; render(); });
  await page.screenshot({ path: out + '/register_fix_list.png' });
  ok(await f.evaluate((o) => { const r = LT.register(); const h = r.find(o + '-T1.pdf'); return h && /SEC-INT-30160/.test(h.number); }, OLD), 'other tabs looking up a file with the old number find the corrected drawing');
  // the next MIDP still has the old number: stays corrected, not "new" / "removed"
  await f.evaluate(() => loadMidp('C:\\MIDP\\V2.xlsx')); await page.waitForTimeout(100);
  ok(await f.evaluate(() => /still have their old \(wrong\) number/.test($('ldTxt').innerText) && pending.diff.nw.length == 1 && pending.diff.gone.length == 0), 'next MIDP with the old number: says so; only the real new drawing is new, nothing removed');
  await f.click('#ldOk'); await page.waitForTimeout(200);
  ok(await f.evaluate(([o, n]) => !P.drawings[o] && P.drawings[n].num == n && P.drawings[n].rev == 'T1' && P.drawings[n].inMidp !== false && P.drawings[n].fixes.length == 1, [OLD, NEW]), '... the drawing keeps the corrected number (revision from the MIDP)');
  // the MIDP is fixed at the source: still one drawing, nothing new / removed
  await f.evaluate(() => loadMidp('C:\\MIDP\\V3.xlsx')); await page.waitForTimeout(100);
  ok(await f.evaluate(() => pending.diff.nw.length == 0 && pending.diff.gone.length == 0), 'MIDP corrected at the source: nothing new, nothing removed');
  await f.click('#ldOk'); await page.waitForTimeout(200);
  // History > Drawing numbers corrected
  ok(await f.evaluate(() => /was:\s+5013-KEO-T1-ZZ-PLN-INT-30160-T1[\s\S]*now:\s+5013-KEO-T1-ZZ-SEC-INT-30160-T0[\s\S]*PLN should be SEC/.test(fixText())), 'History > Drawing numbers corrected lists was / now / why');
  ok(await f.evaluate(() => { shown = Object.keys(P.drawings); const r = exportRows(true); return r[0][10] == 'NOTE' && r[0][7] == 'SCOPE' && r.some(x => /Number corrected .* was 5013-KEO-T1-ZZ-PLN-INT-30160-T1/.test(x[10])); }), 'the Excel export (with revision...) has a NOTE column with the correction');
};
