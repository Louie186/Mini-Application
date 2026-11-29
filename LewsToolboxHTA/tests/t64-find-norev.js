// Find: files with no revision in their name (…-10100.pdf) are found too; "latest revision only" never hides them silently
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => {
    const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = '5013-KEO-T1-ZZ-PLN-INT-10100', C = 'C:\\302-DES\\CLIENT\\';
    add(C + '20260820_PSPC Tender\\FOH\\01 - CAD\\' + N + '-T1.dwg'); add(C + '20260820_PSPC Tender\\FOH\\02 - PDF\\' + N + '-T1.pdf');
    add(C + '20261016_Stage 4T\\ID\\02 Residential\\CAD\\' + N + '-T1.dwg'); add(C + '20261016_Stage 4T\\ID\\02 Residential\\PDF\\' + N + '-T1.pdf');
    ['20260817_Issue A', '20260513_Issue B', '20260426_Issue C', '20260314_Issue D', '20260116_Issue E'].forEach(d => { add(C + d + '\\' + N + '.pdf'); add(C + d + '\\' + N + '.dwg'); });
  });
  await page.evaluate(() => LTMain.show('find')); await page.waitForTimeout(1200);
  const f = page.frame({ url: /find\.html/ });
  await f.evaluate(() => { top.__nextFolder = 'C:\\302-DES\\CLIENT'; }); await f.click('#bAdd');
  await f.fill('#q', '5013-KEO-T1-ZZ-PLN-INT-10100'); await f.click('#bFind'); await page.waitForTimeout(800);
  ok(await f.evaluate(() => last.groups[0].files.length == 14), 'all 14 files found (4 with T1, 10 with no revision in the name)');
  await f.evaluate(() => { $('show').value = 'all'; $('latest').checked = false; render(); });
  ok(await f.evaluate(() => shown.length == 14 && /no rev/.test($('res').innerText) && shown[0].latest && /T1/.test(shown[0].rec.rev) && /\d{4} \d\d:\d\d/.test($('res').innerText)), 'latest revision only off: all 14 listed, the latest (T1) on top, each with its date modified; the ones without a revision say "no rev"');
  await f.evaluate(() => { $('latest').checked = true; render(); });
  const sum = await f.evaluate(() => $('sum').innerText), res = await f.evaluate(() => $('res').innerText);
  ok(await f.evaluate(() => shown.length == 4) && /10 more file\(s\) hidden by “latest revision only” \(10 with no revision in the name\)/.test(sum) && /10 older \/ no-revision files hidden/.test(res), 'latest revision only on: the 4 T1 files, and it says 10 more are hidden: ' + sum);
  await page.screenshot({ path: out + '/find_hidden.png' });
  await f.click('#sum [data-showall]'); await page.waitForTimeout(100);
  ok(await f.evaluate(() => !$('latest').checked && shown.length == 14), '"show all revisions": unticks it, all 14 back');
  // folders with very long paths (over 260 characters): read through their short (8.3) path; a folder that can't be read is reported
  const LONG = 'C:\\302-DES\\CLIENT\\20261016_Stage 4T - PC Package_Supply only of Ceramic and Porcelain\\PC Package - Ceramics and Porcelain for the Residential Towers\\Volume 04 - Drawings and Schedules for Interior Design Packages\\ID\\02 Residential Apartments and Common Areas\\Superseded and older issues';
  await page.evaluate((L) => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    add(L + '\\5013-KEO-T1-ZZ-PLN-INT-10100-T0.pdf'); add('C:\\302-DES\\CLIENT\\Locked\\x.pdf'); add('C:\\302-DES\\CLIENT\\Odd\\MARKUP5013-KEO-T1-ZZ-PLN-INT-10100-T1 COMMENTS.pdf'); }, LONG);
  await f.evaluate(() => { const F = LT.fso, orig = F.GetFolder, alias = {}; let n = 0;
    F.GetFolder = function (p) { const real = alias[p] || p; if (/\\Locked$/.test(real)) throw new Error('Permission denied'); if (real.length > 240 && !alias[p]) throw new Error('Path not found');
      const fo = orig.call(F, real); fo.SubFolders.forEach(sf => { if (sf.Path.length > 230) { const sh = 'C:\\SHORT~' + (++n); alias[sh] = sf.Path; sf.ShortPath = sh; } }); return fo; }; });
  await f.click('#bRead'); await page.waitForTimeout(600); await f.click('#bFind'); await page.waitForTimeout(600);
  await f.evaluate(() => { $('latest').checked = false; render(); });
  const all = await f.evaluate(() => last.groups[0].files.map(x => x.rec.rev + '|' + x.rec.n + '|' + (x.rec.loose ? 'loose' : '')));
  ok(all.some(t => /^T0\|5013-KEO-T1-ZZ-PLN-INT-10100-T0\.pdf/.test(t)), 'a folder with a path too long for Windows\' file functions is read through its short path (T0 found)');
  ok(await f.evaluate(() => { const x = last.groups[0].files.find(y => y.rec.rev == 'T0'); return /SHORT~/.test(x.full) && x.real.length > 240 && /Superseded and older issues/.test(IDX.dirs[x.rec.d].full); }), '... it opens through the short path; the real long path is what you see and copy');
  ok(all.some(t => /^T1\|MARKUP5013-KEO-T1-ZZ-PLN-INT-10100-T1 COMMENTS\.pdf\|loose/.test(t)) && /contains/.test(await f.evaluate(() => $('res').innerText)), 'a name that only CONTAINS the number is found too (like Explorer)');
  ok(/1 folder\(s\) couldn't be read/.test(await f.evaluate(() => $('sum').innerText)), 'a folder that can\'t be read is reported (not skipped silently)');
  await page.setViewportSize({ width: 1680, height: 1000 }); await f.evaluate(() => { $('q').value = '5013-KEO-T1-ZZ-PLN-INT-10100\r\n5013-KEO-T1-ZZ-PLN-INT-10101'; qCount(); find(); }); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/find_clean.png' });
  // column widths: drag the edge of the "File name" heading wider; kept after a new render; double-click = normal widths
  const box = await f.evaluate(() => { const r = document.querySelector('#ft th:nth-child(4) .rz').getBoundingClientRect(); const w = document.querySelector('#ft th:nth-child(4)').offsetWidth; return { x: r.left + r.width / 2, y: r.top + r.height / 2, w }; });
  const bb = await f.locator('#ft th:nth-child(4) .rz').boundingBox(), fr = { x: bb.x + bb.width / 2 - box.x, y: bb.y + bb.height / 2 - box.y };
  await page.mouse.move(fr.x + box.x, fr.y + box.y); await page.mouse.down(); await page.mouse.move(fr.x + box.x + 60, fr.y + box.y, { steps: 5 }); await page.mouse.move(fr.x + box.x + 120, fr.y + box.y, { steps: 5 }); await page.mouse.up();
  const w1 = await f.evaluate(() => document.querySelector('#ft th:nth-child(4)').offsetWidth);
  ok(Math.abs(w1 - box.w - 120) < 6, 'drag a column edge: File name column ' + box.w + 'px -> ' + w1 + 'px');
  await f.evaluate(() => render());
  ok(await f.evaluate(() => Math.abs(document.querySelector('#ft th:nth-child(4)').offsetWidth - cfg.cw[3]) < 3), '... the width is kept (saved with the Find settings)');
  await page.screenshot({ path: out + '/find_resized.png' });
  await f.dblclick('#ft th:nth-child(4) .rz');
  ok(await f.evaluate(() => !cfg.cw && Math.abs(document.querySelector('#ft th:nth-child(4)').offsetWidth - 0) > 0), 'double-click a column edge: back to the normal widths');
};
