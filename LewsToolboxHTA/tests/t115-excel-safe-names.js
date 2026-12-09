// Excel exports: a file name with [ ] (e.g. "Coordination - [MEP] ...") or a very long path made Excel say "The file could not be accessed" - the toolbox said "Excel isn't available". Now the name is made Excel-safe, and the message says what really went wrong
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  ok(await page.evaluate(() => LT.xlBase('C:\\Data\\exports\\Coordination - [MEP] clashes - 2026', 5) == 'C:\\Data\\exports\\Coordination - (MEP) clashes - 2026'), 'xlBase: [MEP] becomes (MEP)');
  ok(await page.evaluate(() => { const p = LT.xlBase('C:\\Data\\exports\\' + 'x'.repeat(300), 12); return p.length + 12 <= 210 && p.indexOf('C:\\Data\\exports\\') == 0; }), 'xlBase: a very long name is cut so Excel can save it');
  await page.evaluate(() => { top.__excel = true; });
  await page.click('.nb[data-k="coord"]'); await page.waitForTimeout(600);
  const c = page.frame({ url: /coord\.html/ });
  const PNG = require('fs').readFileSync(require('path').join(__dirname, 'fixtures_snap.txt'), 'utf8');   // a real snip
  await c.evaluate((src) => { $('catch').innerHTML = '<img src="' + src + '">'; ltCoord.catchDone(); }, PNG); await page.waitForTimeout(200);
  await c.evaluate(() => { window.alert = (m) => { window.__al = m; }; window.__al = ''; T.name = 'MEP clashes - T1 L05'; T.type = 'MEP'; T.items[0].img = null; save(); draw(); });   /* (the test Excel has no pictures) */
  const p = await c.evaluate(() => { try { return exportExcel(T.items, {}); } catch (e) { return 'ERR ' + e.message; } });
  ok(/\(MEP\) MEP clashes/.test(p) && !/[\[\]]/.test(p.split('\\').pop()) && !(await c.evaluate(() => window.__al)), 'Coordination of an MEP tracker: saved to Excel as "Coordination - (MEP) ..." with no error (' + p.split('\\').pop() + ')');
  ok(await page.evaluate(p => !!window.__mockFs.files[p.toLowerCase()], p), 'the .xlsx is there');
  await c.evaluate(() => { const X = window.ActiveXObject; window.ActiveXObject = function (n) { const o = X(n); if (/Excel/.test(n)) { const add = o.Workbooks.Add; o.Workbooks.Add = function () { const b = add(); b.SaveAs = function () { throw new Error('The file could not be accessed.'); }; return b; }; } return o; }; });
  await c.evaluate(() => { window.__al = ''; exportExcel(T.items, {}); });
  ok(/Excel couldn't save the file/.test(await c.evaluate(() => window.__al)) && !/isn't available/.test(await c.evaluate(() => window.__al)), 'when saving fails it says "Excel couldn\'t save the file" - not "Excel isn\'t available"');
};
