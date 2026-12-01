// Drawing Register > List lookup > Export ▾ > Choose columns: add Rev / Drawing number + revision, order the columns, freeze up to a column (Excel)
module.exports = async ({ page }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; [['50000', 'T0'], ['50001', 'T1'], ['50010', '']].forEach(([n, r]) => { const k = '5013-KEO-ZZ-ZZ-DET-INT-' + n; D[k] = { num: k, title: 'TYPICAL DETAILS ' + n, rev: r, cat: 'DETAILS', tower: '-', typo: '-', ok: true }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', setup: {}, rules: [], history: [], changes: {}, drawings: D, models: [] }); });
  await page.click('.nb[data-k="register"]'); await page.waitForTimeout(500); await page.mouse.move(900, 600);
  const r = page.frame({ url: /register\.html/ });
  await r.evaluate(() => { loadAll(); }); await r.click('#views [data-v="look"]'); await page.waitForTimeout(100);
  await r.fill('#lkText', '5013-KEO-ZZ-ZZ-DET-INT-50000\n5013-KEO-ZZ-ZZ-DET-INT-50001-T2\n5013-KEO-ZZ-ZZ-DET-INT-50010'); await r.click('#lkGo'); await page.waitForTimeout(150);
  await r.click('#lkExp'); await r.click('#menu .mi >> text=Choose columns');
  ok(await r.evaluate(() => $('lkColDlg').style.display == 'block' && $('lkCL').querySelectorAll('input[data-lkc]').length == 13), 'Export ▾ > Choose columns: every column to tick (13)');
  await r.click('#lkCL input[data-lkc="numrev"]'); await r.click('#lkCL input[data-lkc="rev"]'); await r.click('#lkCL input[data-lkc="comments"]');
  // move "Drawing number + revision" up to the 2nd place
  for (let i = 0; i < 1; i++) await r.evaluate(() => { const rows = [...$('lkCL').querySelectorAll('.lkcr')]; const ix = rows.findIndex(x => x.querySelector('[data-lkc="numrev"]')); rows[ix].querySelector('[data-lkup]').click(); });
  await r.selectOption('#lkFz', 'desc'); await r.click('#lkCok');
  ok(await r.evaluate(() => P.lookCols.on.join(',') == 'no,numrev,num,rev,desc,tower,typo,model,checked' && P.lookCols.freeze == 'desc'), 'ticked + ordered + "keep in view up to Description" - saved with the project: ' + await r.evaluate(() => P.lookCols.on.join(',')));
  await r.evaluate(() => { lookExcel(); lookHtml(); });
  const ex = await page.evaluate(() => Object.values(window.__mockFs.files).filter(f => /Drawing list_Akala_/.test(f.path)).map(f => f.path + '\n' + f.text));
  const csv = ex.find(t => /\.csv\n/.test(t)) || '';
  ok(/No\.,Drawing number \+ revision,Drawing number,Rev,Description/.test(csv) && /5013-KEO-ZZ-ZZ-DET-INT-50000-T0,5013-KEO-ZZ-ZZ-DET-INT-50000,T0/.test(csv) && /50001-T2,.*,T2/.test(csv) && /50010,5013-KEO-ZZ-ZZ-DET-INT-50010,,/.test(csv) && !/Comments/.test(csv), 'export: "Drawing number + revision" (…50000-T0; your list\'s T2 wins; no revision = just the number), Rev, no Comments');
  ok(ex.some(t => /\.html\n/.test(t) && /<th>Drawing number \+ revision<\/th>/.test(t) && /50001-T2/.test(t)), 'the HTML page uses the same columns');
  await r.evaluate(() => { window.__clip = ''; LT.copyText = s => { window.__clip = s; return true; }; }); await r.click('#lkExp'); await r.click('#menu .mi >> text=Copy as text');
  ok(await r.evaluate(() => /^No\.\tDrawing number \+ revision\tDrawing number\tRev\tDescription/.test(window.__clip)), 'Copy as text too');
  await r.click('#lkExp'); await r.click('#menu .mi >> text=Choose columns'); await r.click('#lkCdef');
  ok(await r.evaluate(() => !P.lookCols && lkCfg().on.join(',') == 'no,num,desc,tower,typo,model,checked,comments'), 'Back to normal');
};
