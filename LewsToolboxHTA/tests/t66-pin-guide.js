// Settings: pin to the taskbar - step-by-step guide with the user's own paths to copy; the Toolbox itself makes no shortcut
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => { const fs = window.__mockFs, p = LT.appDir() + '\\LewsToolbox.ico'; fs.files[p.toLowerCase()] = { path: p, text: 'ICONDATA', time: Date.now() }; fs.dirs[LT.appDir().toLowerCase()] = LT.appDir(); });
  await page.evaluate(() => LTMain.makeShortcut()); await page.waitForTimeout(1200);
  const f = page.frame({ url: /settings\.html/ });
  ok(!!f, 'the taskbar button opens Settings');
  const t = await f.evaluate(() => [LT.$('pinTarget').innerText, LT.$('pinStart').innerText, LT.$('pinIco').innerText]);
  ok(/^.:\\Windows\\System32\\mshta\.exe ".+\\LewsToolbox\.hta"$/i.test(t[0]), 'shortcut location filled in: ' + t[0]);
  ok(t[1].length > 2 && !/\\$/.test(t[1]) && t[0].indexOf(t[1] + '\\') > 0, 'Start in = the Toolbox folder: ' + t[1]);
  ok(/LewsToolbox\.ico$/.test(t[2]), 'icon file: ' + t[2]);
  await f.evaluate(() => { window.__clip = ''; window.clipboardData = { setData: (a, b) => { window.__clip = b; return true; } }; });
  await f.click('[data-copy="pinTarget"]');
  ok(await f.evaluate(() => window.__clip == LT.$('pinTarget').innerText), 'Copy puts it on the clipboard');
  ok(await f.evaluate(() => { const r = LT.$('pinH').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'it scrolls to the steps');
  ok(await f.evaluate(() => /set up/.test(LT.$('icoState').innerText) && LT.fso.FileExists(LT.ICON_FILE) && LT.$('pinIco').innerText == LT.ICON_FILE), 'taskbar icon: copied to the fixed place by itself; Settings says set up; the shortcut uses that icon too');
  ok(await f.evaluate(() => LT.iconSetup() == 'ok'), '... next time: already there, nothing copied');
  ok(/icon="C:\\Users\\Public\\Documents\\LewsToolbox\\LewsToolbox\.ico"/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'LewsToolbox.hta'), 'utf8')), 'LewsToolbox.hta points at that fixed place (works wherever the Toolbox folder is)');
  await f.evaluate(() => LT.$('pinH').scrollIntoView()); await page.screenshot({ path: out + '/pin_guide.png' });
};
