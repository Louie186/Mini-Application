// Find: choose what to copy - a tick box per file, "all of this drawing", one in the heading; only the ticked files are copied
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x' + p.length, time: Date.now() - 864e5 }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = n => '5013-KEO-T1-ZZ-PLN-INT-' + n;
    for (const n of ['10100', '10110', '10120']) { add('L:\\Library\\History\\2026-10\\' + N(n) + '-T0.pdf'); add('L:\\Library\\Current\\' + N(n) + '-T1.pdf'); add('L:\\Library\\Current\\' + N(n) + '-T1.dwg'); }
    fs.dirs['p:\\pick'] = 'P:\\Pick'; });
  await page.evaluate(() => LTMain.show('find')); await page.waitForTimeout(800);
  const f = page.frame({ url: /find\.html/ });
  await f.evaluate(() => { cfg.roots = []; cfg.cw = null; save(); showRoots(); top.__nextFolder = 'L:\\Library'; }); await f.click('#bAdd');
  await f.fill('#q', '5013-KEO-T1-ZZ-PLN-INT-10100\n5013-KEO-T1-ZZ-PLN-INT-10110\n5013-KEO-T1-ZZ-PLN-INT-10120'); await f.click('#bFind'); await page.waitForTimeout(800);
  const n0 = await f.evaluate(() => ({ s: shown.length, b: document.querySelectorAll('#ft input[data-tk]').length, c: document.querySelectorAll('#ft input[data-tk]:checked').length, g: document.querySelectorAll('#ft input[data-gtk]').length, all: $('tkAll').checked }));
  ok(n0.s == 9 && n0.b == 9 && n0.c == 9 && n0.g == 3 && n0.all, 'a tick box on each of the 9 files, all ticked to start; 3 "all of this drawing" boxes; heading box ticked');
  ok(await f.evaluate(() => /9<\/b> of 9 ticked/.test($('pick').innerHTML) && /Copy the files/.test($('bCopyTo').innerText)), 'count "9 of 9 ticked" next to the button');
  // untick one drawing, and one more file
  await f.click('#ft input[data-gtk="0-3"]'); await page.waitForTimeout(100);
  await f.click('#ft input[data-tk="5"]'); await page.waitForTimeout(100);
  const n1 = await f.evaluate(() => ({ p: picked().length, off: document.querySelectorAll('#ft tr.off').length, all: $('tkAll').checked, ind: $('tkAll').indeterminate, g2: document.querySelector('#ft input[data-gtk="3-6"]').indeterminate, btn: $('bCopyTo').innerText }));
  ok(n1.p == 5 && n1.off == 4 && !n1.all && n1.ind && n1.g2 && /the 5 ticked files/.test(n1.btn), 'untick a drawing + one file: 5 ticked, unticked rows dimmed, heading and drawing boxes show "some" (' + n1.btn + ')');
  // filter change keeps the choice
  await f.selectOption('#show', 'found'); await page.waitForTimeout(100);
  ok(await f.evaluate(() => picked().length == 5), 'redrawing the list keeps the ticks');
  // copy only ticked
  await f.evaluate(() => { top.__nextFolder = 'P:\\Pick'; window.confirm = (m) => !/Sort them now/.test(m); }); await f.click('#bCopyTo'); await page.waitForTimeout(500);
  const got = await page.evaluate(() => Object.keys(window.__mockFs.files).filter(k => /^p:\\pick\\/.test(k)));
  ok(got.length == 5 && !got.some(k => /10100/.test(k)), 'Copy: only the 5 ticked files go into P:\\Pick (' + got.length + ')');
  // untick all -> refused; heading box -> all again
  await f.click('#pick a[data-pk="0"]'); await page.waitForTimeout(100);
  await f.evaluate(() => { window.__al = ''; window.alert = (m) => { window.__al = m; }; }); await f.click('#bCopyTo'); await page.waitForTimeout(200);
  ok(await f.evaluate(() => picked().length == 0 && /No files ticked/.test(window.__al)), 'untick all, then Copy: "No files ticked" - nothing asked, nothing copied');
  await f.click('#tkAll'); await page.waitForTimeout(100);
  ok(await f.evaluate(() => picked().length == 9 && $('tkAll').checked), 'the heading box ticks every file again');
  // a new search starts all ticked
  await f.click('#ft input[data-tk="0"]'); await f.click('#bFind'); await page.waitForTimeout(800);
  ok(await f.evaluate(() => picked().length == 9), 'a new search starts with every file ticked');
  await f.click('#ft input[data-gtk="0-3"]'); await f.click('#ft input[data-tk="5"]'); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/m_find_ticks.png' });
};
