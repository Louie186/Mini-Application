// Settings: pin to the taskbar - step-by-step guide with the user's own paths to copy; the Toolbox itself makes no shortcut
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => LTMain.makeShortcut()); await page.waitForTimeout(1200);
  const f = page.frame({ url: /settings\.html/ });
  ok(!!f, 'the taskbar button opens Settings');
  const t = await f.evaluate(() => [LT.$('pinTarget').innerText, LT.$('pinStart').innerText, LT.$('pinIco').innerText]);
  ok(/^.:\\Windows\\System32\\mshta\.exe ".+\\LewsToolbox\.hta"$/i.test(t[0]), 'shortcut location filled in: ' + t[0]);
  ok(t[1].length > 2 && !/\\$/.test(t[1]) && t[0].indexOf(t[1] + '\\') > 0, 'Start in = the Toolbox folder: ' + t[1]);
  ok(t[2] == t[1] + '\\LewsToolbox.ico', 'icon file: ' + t[2]);
  await f.evaluate(() => { window.__clip = ''; window.clipboardData = { setData: (a, b) => { window.__clip = b; return true; } }; });
  await f.click('[data-copy="pinTarget"]');
  ok(await f.evaluate(() => window.__clip == LT.$('pinTarget').innerText), 'Copy puts it on the clipboard');
  ok(await f.evaluate(() => { const r = LT.$('pinH').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'it scrolls to the steps');
  ok(await f.evaluate(() => LT.$('icoFind').innerText == 'icon="LewsToolbox.ico"' && LT.$('icoRepl').innerText == 'icon="' + LT.$('pinIco').innerText + '"' && /not done/.test(LT.$('icoState').innerText)), 'window icon: Notepad find / replace text with the full icon path; says not done yet');
  await f.evaluate(() => LT.$('pinH').scrollIntoView()); await page.screenshot({ path: out + '/pin_guide_icon.png' });
  ok(await f.evaluate(() => { const ico = 'C:\\LT\\LewsToolbox.ico', rt = LT.readText, fe = LT.fso.FileExists; LT.readText = () => '<hta:application id="ltApp" icon="' + ico + '" />'; LT.fso.FileExists = (p) => p == ico || fe.call(LT.fso, p);
    pinFill(); const r = /done/.test(LT.$('icoState').innerText) && !/not/.test(LT.$('icoState').innerText) && LT.$('icoSteps').style.display == 'none'; LT.readText = rt; LT.fso.FileExists = fe; return r; }), '... once the file has the full path: "done", the steps hide');
  await f.evaluate(() => LT.$('pinH').scrollIntoView()); await page.screenshot({ path: out + '/pin_guide.png' });
};
