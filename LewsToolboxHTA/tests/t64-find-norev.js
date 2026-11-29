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
  ok(await f.evaluate(() => shown.length == 14 && /no rev in name/.test($('res').innerText)), 'latest revision only off: all 14 listed; the ones without a revision say "no rev in name"');
  await f.evaluate(() => { $('latest').checked = true; render(); });
  const sum = await f.evaluate(() => $('sum').innerText), res = await f.evaluate(() => $('res').innerText);
  ok(await f.evaluate(() => shown.length == 4) && /10 more file\(s\) hidden by “latest revision only” \(10 with no revision in the name\)/.test(sum) && /\+ 10 older \/ no-revision file\(s\) hidden/.test(res), 'latest revision only on: the 4 T1 files, and it says 10 more are hidden: ' + sum);
  await page.screenshot({ path: out + '/find_hidden.png' });
  await f.click('#sum [data-showall]'); await page.waitForTimeout(100);
  ok(await f.evaluate(() => !$('latest').checked && shown.length == 14), '"show all revisions": unticks it, all 14 back');
};
