// Folder Check > Two folders with many files: the plan is a short summary (one line per group, files folded), smart choices
// (a newer revision moves ALL the older ones there - T0 and the one with no revision - to _Superseded), one choice for a whole group,
// after the run: older revisions still next to the new ones are offered to _Superseded; Undo puts everything back; CSV log
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p, t, time) => { fs.files[p.toLowerCase()] = { path: p, text: t, time: time }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const now = Date.now(), old = now - 5 * 864e5, A = 'P:\\A\\', B = 'P:\\B\\', N = i => '5013-KEO-T1-ZZ-PLN-INT-' + (40000 + i);
    for (let i = 0; i < 500; i++) add(A + N(i) + '-T1.pdf', 'new ' + i, now);
    for (let i = 0; i < 60; i++) { add(B + N(i) + '-T0.pdf', 'old', old); if (i < 20) add(B + N(i) + '.pdf', 'oldest', old - 864e5); }   // 60 newer revisions; 20 of them also have a copy with no revision
    for (let i = 60; i < 70; i++) add(B + N(i) + '-T1.pdf', 'new ' + i, now);            // 10 already there, the same
    for (let i = 70; i < 75; i++) add(B + N(i) + '-T1.pdf', 'edited there', now + 864e5);  // 5 newer there: need a look
    add(B + N(80) + '-T1.pdf', 'old T1', old); add(B + N(80) + '-T0.pdf', 'old T0', old);   // same name (yours newer) + an older T0 left behind
    add(A + '5013-KEO-T1-ZZ-PLN-INT-40920-T1.pdf', 'T1', now); add(B + '5013-KEO-T1-ZZ-PLN-INT-40920-T0.pdf', 'T0', old); add(B + '5013-KEO-T1-ZZ-PLN-INT-40920.pdf', 'none', old - 864e5);   // Lew's case
  });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'twin'); await page.waitForTimeout(600);
  const t = page.frame({ url: /twin\.html/ });
  for (const [s, p] of [['L', 'P:\\A'], ['R', 'P:\\B']]) { await t.evaluate((p) => { top.__nextFolder = p; }, p); await t.click('[data-pick="' + s + '"]'); }
  ok(await t.evaluate(() => P.L.files.length == 501), '501 files on the left');
  await t.evaluate(() => { P.L.sel = {}; P.L.files.forEach(f => P.L.sel[f.name] = 1); draw('L'); }); await t.click('[data-op="copy|L"]');
  const G = await t.evaluate(() => { const g = {}; PLAN.items.forEach(i => g[i.g] = (g[i.g] || 0) + 1); return g; });
  ok(G.newrev == 61 && G.same == 10 && G.look == 5 && G.newer == 1 && G.ok == 424, 'the plan sorts the 501 files into groups: ' + JSON.stringify(G));
  ok(await t.evaluate(() => PLAN.items.filter(i => i.g == 'newrev').every(i => i.what == 'superseded') && PLAN.items.filter(i => i.g == 'same').every(i => i.what == 'skip') && PLAN.items.filter(i => i.g == 'newer').every(i => i.what == 'replace')), 'already chosen for you: newer revision → old one(s) to _Superseded · same file → skip · yours newer → replace');
  ok(await t.evaluate(() => document.querySelectorAll('#planL tr').length < 20 && document.querySelectorAll('#planL tr.pg').length == 5), 'a short summary, not 501 rows: one line per group, only "need a look" opened (5 files)');
  ok(await t.evaluate(() => { const h = $('planH').textContent.replace(/\s+/g, ' '); window.__h = h; return /Copy 486 · skip 15/.test(h) && /✔ 496 ready/.test(h) && /⚠ 5 to look at/.test(h); }), '▶ Copy 486 · skip 15 – ✔ 496 ready, ⚠ 5 to look at');
  const lew = await t.evaluate(() => PLAN.items.find(i => /40920-T1/.test(i.f.name)));
  ok(lew.g == 'newrev' && lew.note == 'T1 replaces T0 + no rev' && lew.olds.length == 2, 'your case: …40920-T1 in, "T1 replaces T0 + no rev" – both older ones go');
  await page.screenshot({ path: out + '/m_twin_bulk.png' });
  await t.click('#planL tr[data-gx="newrev"]'); ok(await t.evaluate(() => /T1 replaces T0 \+ no rev/.test($('planL').innerText)), 'click the group line: its files show');
  await t.evaluate(() => { const s = document.querySelector('#planL select[data-gw="newrev"]'); s.value = 'both'; $('planL').onchange({ target: s }); });
  ok(await t.evaluate(() => PLAN.items.filter(i => i.g == 'newrev').every(i => i.what == 'both')), 'one choice for the whole group (all 61: keep both)');
  await t.evaluate(() => { const s = document.querySelector('#planL select[data-gw="newrev"]'); s.value = 'superseded'; $('planL').onchange({ target: s }); });
  await t.evaluate(() => { window.__cf = ''; window.confirm = m => { window.__cf = m; return true; }; window.alert = () => {}; }); await t.click('#plRun'); await page.waitForTimeout(300);
  const R = await page.evaluate(() => { const f = window.__mockFs.files, k = Object.keys(f); return { sup: k.filter(x => /^p:\\b\\_superseded\\/.test(x)).length, t1: k.filter(x => /^p:\\b\\[^\\]*-t1\.pdf$/.test(x)).length, t0: k.filter(x => /^p:\\b\\[^\\]*-t0\.pdf$/.test(x)).length, lew: !!f['p:\\b\\_superseded\\5013-keo-t1-zz-pln-int-40920.pdf'] && !!f['p:\\b\\_superseded\\5013-keo-t1-zz-pln-int-40920-t0.pdf'] }; });
  ok(R.sup == 83 && R.t0 == 0 && R.t1 == 501 && R.lew, 'Run: every older revision (T0 and no-rev) is in _Superseded, all T1 in B: ' + JSON.stringify(R));
  ok(await t.evaluate(() => /1 older revision\(s\) are still in B/.test(window.__cf) && /40080-T0/.test(window.__cf)), 'after the run: "1 older revision still here next to the new one - move it to _Superseded too?"');
  const csv = await page.evaluate(() => { const k = Object.keys(window.__mockFs.files).find(x => /two folders_.*\.csv$/.test(x)); return k ? window.__mockFs.files[k].text : ''; });
  ok(/old revision to _Superseded/.test(csv) && /skipped/.test(csv), 'the log (CSV in Exports) lists copied, old revisions moved and skipped');
  await t.evaluate(() => { window.confirm = () => true; }); await t.click('#bUndo'); await page.waitForTimeout(300);
  const U = await page.evaluate(() => { const f = window.__mockFs.files, k = Object.keys(f); return { sup: k.filter(x => /^p:\\b\\_superseded\\.+\.pdf$/.test(x)).length, t0: k.filter(x => /^p:\\b\\[^\\]*-t0\.pdf$/.test(x)).length, t1: k.filter(x => /^p:\\b\\[^\\]*-t1\.pdf$/.test(x)).length, lew: !!f['p:\\b\\5013-keo-t1-zz-pln-int-40920.pdf'] }; });
  ok(U.sup == 0 && U.t0 == 62 && U.t1 == 16 && U.lew, 'Undo: the old revisions back, the copies gone: ' + JSON.stringify(U));
};
