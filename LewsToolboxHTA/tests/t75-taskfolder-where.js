// Task folder: the Windows picker has no "Make New Folder" (it loses typing); folders typed at the end of "Where" are made by the Toolbox
module.exports = async ({ page }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => { const fs = window.__mockFs; fs.dirs['c:\\projects'] = 'C:\\Projects'; fs.dirs['c:\\projects\\tasks'] = 'C:\\Projects\\Tasks'; });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const t = page.frame({ url: /tracker\.html/ });
  ok(await t.evaluate(() => { let fl = null; const sh = LT.shell(), o = sh.BrowseForFolder; sh.BrowseForFolder = (h, ti, f) => { fl = f; return null; }; LT.pickFolder('x', true); sh.BrowseForFolder = o; return (fl & 0x200) == 0x200; }), 'the task-folder picker has no "Make New Folder" button');
  const dir = await t.evaluate(() => LT.tfMake('C:\\Projects\\Tasks\\2026\\December', 'TL-001 Lighting coordination'));
  ok(dir == 'C:\\Projects\\Tasks\\2026\\December\\TL-001 Lighting coordination' && await t.evaluate((d) => LT.fso.FolderExists(d + '\\Reference') && LT.fso.FolderExists('C:\\Projects\\Tasks\\2026'), dir), 'Where = an existing place + new folders typed after it: all made, then the task folder: ' + dir);
  ok(await t.evaluate(() => { try { LT.tfMake('Tasks\\2026', 'x'); return false; } catch (e) { return /isn't there/.test(e.message); } }), 'a path that isn\'t a full path is refused with a clear message');
  ok(await t.evaluate(() => /type it at the end of the path/i.test(document.body.innerHTML)), 'the task-folder window says so (under Where)');
};
