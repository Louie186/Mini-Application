// Folder Check > Find: a big folder never freezes the window - a "still working" box (spinner, counts, the folder it is in, time, Stop); one folder with thousands of files is read over several steps; long lists are matched in steps too
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    for (let i = 0; i < 2500; i++) add('P:\\Big\\Prints\\PRJ-ABC-T1-ZZ-PLN-INT-' + (10000 + i) + '-T1.pdf');
    for (let s = 0; s < 40; s++) for (let i = 0; i < 5; i++) add('P:\\Big\\Sub ' + s + '\\Deep\\PRJ-ABC-T2-ZZ-PLN-INT-' + (20000 + s * 10 + i) + '-P0' + (i % 3) + '.pdf'); });
  await page.evaluate(() => LTMain.show('find')); await page.waitForTimeout(1200);
  const f = page.frame({ url: /find\.html/ });
  await f.evaluate(() => { top.__nextFolder = 'P:\\Big'; }); await f.click('#bAdd');
  /* a slow drive: every clock read moves 25 ms on, so each step only gets through a few files */
  await f.evaluate(() => { window.__real = LT.now; let c = 0; LT.now = () => (c += 25); window.__seen = []; const B = busyShow; busyShow = function (w, n, d) { B(w, n, d); window.__seen.push({ w: $('busyW').innerText, n: $('busyN').innerText, f: $('busyF').innerText, t: $('busyT').innerText, vis: $('busy').style.display }); }; });
  await f.fill('#q', Array.from({ length: 30 }, (_, i) => 'PRJ-ABC-T1-ZZ-PLN-INT-' + (10000 + i * 50)).join('\n') + '\n20013');
  await f.click('#bFind');
  await f.waitForFunction(() => window.__seen.length > 3, null, { timeout: 30000 });
  const mid = await f.evaluate(() => { const x = window.__seen[2], a1 = document.querySelector('#busy .bsp').style.transform; busyShow('x', 'y', ''); const a2 = document.querySelector('#busy .bsp').style.transform; return { vis: x.vis, w: x.w, n: x.n, f: x.f, spin: a1 != a2 && /rotate/.test(a2) ? 'turns' : a1 + '/' + a2 }; });
  ok(mid.vis == 'block' && /Reading the folders/.test(mid.w) && /files/.test(mid.n) && /folders to go/.test(mid.n), 'while reading: the box shows "Reading the folders..." with files / folders read / to go: ' + mid.n);
  ok(/P:\\Big/.test(mid.f), '... and the folder it is reading: ' + mid.f);
  ok(mid.spin == 'turns', '... the circle turns a notch on every step (also in Smooth mode): ' + mid.spin);
  await f.waitForFunction(() => last && last.groups && last.groups.length == 31, null, { timeout: 60000 });
  const r = await f.evaluate(() => ({ steps: IDX.steps, n: IDX.nFiles, dirs: IDX.nDirs, vis: $('busy').style.display, match: window.__seen.some(x => /Finding the drawings/.test(x.w) && /of 31 drawings/.test(x.n)), times: window.__seen.map(x => x.t), found: last.groups.filter(g => g.files.length).length }));
  ok(r.n == 2700 && r.dirs == 82, 'every file read: ' + r.n + ' files in ' + r.dirs + ' folders');
  ok(r.steps > 20, 'the 2,500-file folder was read over many small steps (' + r.steps + '), so the window kept working');
  ok(r.match, 'matching a long list shows "Finding the drawings... x of 31"');
  ok(r.found == 31 && r.vis == 'none', 'all 31 found, the box goes away at the end');
  ok(await f.evaluate(() => { busy.t0 = LT.now() - 65000; busyShow('x', 'y', ''); const t = $('busyT').innerText; busyHide(); return /^1:0\d/.test(t) && /large or network folders/.test(t); }), 'shows the time so far (1:05); after 20 seconds: large or network folders can take a few minutes');
  /* Stop part way */
  await f.evaluate(() => { $('bRead').click(); window.__vis = $('busy').style.display; $('busyStop').click(); });
  await f.waitForFunction(() => !scanning, null, { timeout: 30000 });
  ok(await f.evaluate(() => window.__vis == 'block' && IDX.stopped && $('busy').style.display == 'none' && /stopped part way/.test($('idxLbl').innerText)), 'Stop: ends part way, the box goes, "stopped part way" shown');
  await f.evaluate(() => { LT.now = window.__real; busy.t0 = LT.now() - 47000; busyShow('Reading the folders&hellip;', '<b>48,210</b> files &middot; <b>3,412</b> folders read &middot; <b>1,207</b> folders to go', 'P:\\Projects\\Akala\\04 Published\\2026-11-01 Submission\\CAD\\Tower 1'); });
  await page.screenshot({ path: out + '/m_find_busy.png' }); await f.evaluate(() => busyHide());
  await f.click('#bRead'); await f.waitForFunction(() => !scanning && IDX && !IDX.stopped, null, { timeout: 30000 });
  ok(await f.evaluate(() => IDX.nFiles == 2700 && IDX.steps <= 30), 'on a normal drive it reads in a few steps (' + await f.evaluate(() => IDX.steps) + ')');
  /* Folder Check > Check: the same box while it reads the folder */
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'checkall'); await page.waitForTimeout(600);
  const k = page.frame({ url: /checkall\.html/ });
  await k.evaluate(() => { cfg.folders = ['P:\\Big']; cfg.src = null; let n = 0; LT.now = () => (n += 25); window.__seen = []; const B = busyShow; busyShow = function (w, x, d) { B(w, x, d); window.__seen.push(w + ' | ' + $('busyN').innerText + ' | ' + $('busyF').innerText); }; });
  await k.click('#bRun');
  await k.waitForFunction(() => window.R && R.rows && R.rows.length > 2000, null, { timeout: 60000 });
  const ck = await k.evaluate(() => ({ seen: window.__seen.length, first: window.__seen[0], vis: $('busy').style.display, sc: SC }));
  ok(ck.seen > 5 && /Reading the folders/.test(ck.first) && /folders to go/.test(ck.first), 'Check: the same "Reading the folders..." box while it reads (' + ck.seen + ' updates): ' + ck.first);
  ok(ck.vis == 'none' && ck.sc === null, '... gone when the result shows; the next Check reads the folders again');
};
