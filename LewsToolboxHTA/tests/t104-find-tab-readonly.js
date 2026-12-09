// Find is its own tab again (FILES, like Smart Inbox / Bulk Files) and READ-ONLY for the folders it searches (company library, history):
// the only file action is "Copy the files to a folder..." - never into a searched folder; already there = skipped; then Sort & copy
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x' + p.length, time: Date.now() - 864e5 }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = n => '5013-KEO-T1-ZZ-PLN-INT-' + n;
    for (const n of ['10100', '10110', '10120']) { add('L:\\Library\\History\\2026-10\\' + N(n) + '-T0.pdf'); add('L:\\Library\\History\\2026-11\\' + N(n) + '-T1.pdf'); add('L:\\Library\\Current\\' + N(n) + '-T1.dwg'); }
    add('P:\\Mine\\keep.txt'); });
  // its own tab, in FILES
  const nav = await page.evaluate(() => { const b = [...document.querySelectorAll('#tabs .nb')].map(x => x.getAttribute('data-k')); return b; });
  ok(nav.includes('find') && nav.indexOf('find') < nav.indexOf('files') && nav.indexOf('find') > nav.indexOf('check'), 'Find is a tab of its own in the side menu (FILES, before Bulk Files): ' + nav.join(', '));
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ });
  ok(await c.evaluate(() => ![...$('fcSel').options].some(o => o.value == 'find')), 'not inside Folder Check any more');
  await c.evaluate(() => setView('find')); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => !!document.querySelector('#tabs .nb.on[data-k="find"]')), 'an old "Find" view in Folder Check opens the Find tab');
  const f = page.frame({ url: /find\.html/ });
  ok(await f.evaluate(() => /Read-only/.test($('ro').innerText) && /never changes, moves, renames or deletes/.test($('ro').innerText)), '🔒 Read-only note at the top');
  await f.evaluate(() => { cfg.roots = []; save(); showRoots(); top.__nextFolder = 'L:\\Library'; }); await f.click('#bAdd');
  await f.fill('#q', '5013-KEO-T1-ZZ-PLN-INT-10100\n5013-KEO-T1-ZZ-PLN-INT-10110\n5013-KEO-T1-ZZ-PLN-INT-10120'); await f.click('#bFind'); await page.waitForTimeout(800);
  await f.check('#latest'); await page.waitForTimeout(100);
  ok(await f.evaluate(() => shown.length == 6 && shown.every(x => x.latest)), 'found, latest revision only: 6 files shown (T1 pdf + dwg)');
  const before = await page.evaluate(() => JSON.stringify(Object.keys(window.__mockFs.files).filter(k => /^l:\\/.test(k)).sort()));
  // inside the library: refused
  await f.evaluate(() => { top.__nextFolder = 'L:\\Library\\Current\\Export'; window.__al = ''; window.alert = (m) => { window.__al = m; }; }); await f.click('#bCopyTo'); await page.waitForTimeout(200);
  ok(await f.evaluate(() => /inside a folder you search/.test(window.__al)) && await page.evaluate(() => !Object.keys(window.__mockFs.files).some(k => /^l:\\library\\current\\export\\/.test(k))), 'a folder inside the searched library is refused - nothing copied there');
  // into my folder
  await f.evaluate(() => { top.__nextFolder = 'P:\\Mine'; window.confirm = (m) => !/Sort them now/.test(m); }); await f.click('#bCopyTo'); await page.waitForTimeout(400);
  const mine = await page.evaluate(() => Object.keys(window.__mockFs.files).filter(k => /^p:\\mine\\/.test(k)).length);
  ok(mine == 7, 'Copy the files to a folder: the 6 latest files copied into P:\\Mine (' + mine + ' files there with keep.txt)');
  const after = await page.evaluate(() => JSON.stringify(Object.keys(window.__mockFs.files).filter(k => /^l:\\/.test(k)).sort()));
  // stricter: every library file has the same text and date, and nothing in the log wrote, moved, deleted or ran anything in the library
  const snap = () => page.evaluate(() => JSON.stringify(Object.keys(window.__mockFs.files).filter(k => /^l:\\/.test(k)).sort().map(k => [k, window.__mockFs.files[k].text, window.__mockFs.files[k].time])));
  const s1 = await snap();
  await f.evaluate(() => { try { exportRows(); } catch (e) { } $('q').value = 'zzz-nothing'; }); await f.click('#bFind').catch(() => {}); await page.waitForTimeout(300);
  ok(s1 == await snap() && await page.evaluate(() => !window.__mockFs.log.some(l => /^(move|delete|run|excel save)/.test(l) && /l:\\library/i.test(l) || /^copy /.test(l) && / -> l:\\library/i.test(l))), 'strict: the library files keep the same contents and dates; nothing was written, moved, deleted or run there (searching again too)');
  ok(before == after && await page.evaluate(() => !window.__mockFs.log.some(l => /^(move|delete)/.test(l) && /l:\\library/i.test(l))), 'the library is untouched: the same files, nothing moved or deleted');
  ok(await page.evaluate(() => Object.keys(window.__mockFs.files).some(k => /find copied_/.test(k))), 'a CSV log of what was copied goes to Exports');
  // again: already there = skipped; then Sort & copy
  await page.evaluate(() => { const F = window.__mockFs.files; Object.keys(F).filter(k => /^p:\\mine\\5013/.test(k)).forEach(k => { const src = Object.keys(F).find(x => /^l:\\/.test(x) && x.endsWith(k.substring(k.lastIndexOf('\\')))); if (src) F[k].time = F[src].time; }); });   // Windows keeps the date when it copies
  await f.evaluate(() => { top.__nextFolder = 'P:\\Mine'; window.confirm = () => true; window.__t = ''; const t0 = LT.toast; LT.toast = (m) => { window.__t = m; t0(m); }; }); await f.click('#bCopyTo'); await page.waitForTimeout(1200);
  ok(await f.evaluate(() => /0 file\(s\) copied.*6 already there/.test(window.__t)) && await page.evaluate(() => Object.keys(window.__mockFs.files).filter(k => /^p:\\mine\\/.test(k)).length == 7), 'copy again: the same files are skipped (already there), no "(2)" copies');
  const s = page.frame({ url: /sort\.html/ });
  ok(!!s && await s.evaluate(() => cfg.folder == 'P:\\Mine') && await page.evaluate(() => !!document.querySelector('#tabs .nb.on[data-k="check"]')), '"Sort them now?" opens Folder Check › Sort & copy with P:\\Mine as From');
  await page.evaluate(() => LTMain.show('find')); await page.waitForTimeout(300); await page.screenshot({ path: out + '/m_find_tab.png' });
};
