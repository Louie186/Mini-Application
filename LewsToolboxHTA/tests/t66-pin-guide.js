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
  await f.evaluate(() => LT.$('pinH').scrollIntoView()); await page.screenshot({ path: out + '/pin_guide.png' });
};
