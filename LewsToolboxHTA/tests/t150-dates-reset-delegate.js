// 2026.12.97: Folder Check > Contents > Dates, Reset, and Delegate cards that fit a small window
module.exports = async ({ page, out, errors }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const day = 864e5, now = Date.now();
  await page.evaluate(([now, day]) => { const F = window.__mockFs.files, D = window.__mockFs.dirs, put = (p, t) => { F[p.toLowerCase()] = { path: p, text: 'x', time: t }; };
    if (Array.isArray(D)) D.push('c:\\jobs', 'c:\\jobs\\dates'); else { D['c:\\jobs'] = 'C:\\Jobs'; D['c:\\jobs\\dates'] = 'C:\\Jobs\\Dates'; }
    put('C:\\Jobs\\Dates\\5013-KEO-T1-ZZ-DR-A-10100-C01.pdf', now); put('C:\\Jobs\\Dates\\5013-KEO-T1-ZZ-DR-A-10101-C01.pdf', now - day); put('C:\\Jobs\\Dates\\old notes.txt', now - 90 * day); put('C:\\Jobs\\Dates\\this is a very long file name that goes on and on - revised after the coordination meeting with everyone.dwg', now - 4 * day); }, [now, day]);
  await page.evaluate(() => { LT.saveJson(LT.dataPath('contents.json'), { folder: 'C:\\Jobs\\Dates', subs: true, refKind: 'none' }); });
  await page.click('.nb[data-k="check"]'); await page.waitForTimeout(600);
  const ck = page.frame({ url: /tabs\/check\.html/ }); await ck.evaluate(() => setView('contents')); await page.waitForTimeout(600);
  let ct = page.frame({ url: /parts\/contents\.html/ });
  ok(await ct.evaluate(() => fso.FolderExists('C:\\Jobs\\Dates')), 'test folder is there');
  await ct.evaluate(() => { run(); $('bDates').onclick(); });
  const r = await ct.evaluate(() => ({ g: [].map.call(document.querySelectorAll('.dts tr.dg'), x => x.innerText.replace(/\s+\d+\s*$/, '').trim()), f: [].map.call(document.querySelectorAll('.dts tr[data-s] td:nth-child(3)'), x => x.innerText), h: document.querySelector('.dts tr').innerText, d: document.querySelector('.dts tr[data-s] td').innerText }));
  ok(r.g.join('|') == 'Today|Yesterday|Last 7 days|Older' && r.f.length == 4 && /10100/.test(r.f[0]), 'Dates: every file, newest first, in day groups: ' + r.g.join(', '));
  ok(/Modified/.test(r.h) && /Created/.test(r.h) && /^\d\d\/\d\d\/\d{4}\s\d\d:\d\d$/.test(r.d.trim()), 'Dates: Modified and Created columns with day and time: ' + r.d);
  await ct.evaluate(() => document.querySelector('.dts th[data-d="mod"]').click());
  ok(/old notes/.test(await ct.evaluate(() => document.querySelector('.dts tr[data-s] td:nth-child(3)').innerText)), 'Dates: click the title = oldest first');
  ok(await ct.evaluate(() => document.querySelector('.dts tr[data-s] td:nth-child(3)').offsetWidth) > 180, 'Dates: the file name has room at a small window');
  ok((await ct.evaluate(() => datesOut())).length == 5, 'Dates: export has every file');
  await page.screenshot({ path: out + '/dates.png' });
  await ct.evaluate(() => $('bDates').onclick()); ok(await ct.evaluate(() => $('show').value != 'dates' && !document.querySelector('.dts')), 'Dates: click again = back to the list');
  // the folder disappears
  await page.evaluate(() => { const c = LT.readJson(LT.dataPath('contents.json')); c.folder = 'C:\\Jobs\\Gone'; LT.saveJson(LT.dataPath('contents.json'), c); });
  await ck.evaluate(() => setView('contents')); ok(await ck.evaluate(() => $('fcGone').style.display == 'block' && /Jobs\\Gone/.test($('fcGone').innerText)), 'a folder that is gone is named in a bar');
  await page.screenshot({ path: out + '/gone.png' });
  await ck.evaluate(() => resetView('gone')); await page.waitForTimeout(700);
  ok(await ck.evaluate(() => $('fcGone').style.display == 'none' && LT.readJson(LT.dataPath('contents.json')).folder == '') && !!page.frame({ url: /parts\/contents\.html/ }), 'Take it out: the view opens clean and can pick again');
  await ck.evaluate(() => { LT.saveJson(LT.dataPath('quick.json'), { folders: ['C:\\Jobs\\Dates'], presets: [{ name: 'Mine', folders: ['C:\\Jobs\\Gone'] }] }); setView('quick'); }); await page.waitForTimeout(500);
  await ck.evaluate(() => resetView('all')); await page.waitForTimeout(600);
  const q = await ck.evaluate(() => LT.readJson(LT.dataPath('quick.json'))); ok(q.folders.length == 0 && q.presets.length == 1 && q.presets[0].folders.length == 1, 'Start fresh forgets the folders, keeps the saved set-ups');
  // Delegate
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => { LT.saveJson(LT.dataPath('delegate.json'), { tasks: [{ code: 'T001', title: 'North Elevation and curtain wall details for the third submission', who: 'Internal team', group: 'Internal team', due: '2026-12-24', notes: 'Use the latest architect model', updated: '2026-12-21', refs: [], subs: [{ code: 'T001.1', title: 'North Elevation - level 1 to 12 with all the louvres and gridlines checked', who: 'Alexandra', due: '2026-12-24', status: 'In progress', notes: 'second round', updated: '2026-12-20', refs: [] }, { code: 'T001.2', title: 'Short one', who: 'Sam', due: '2026-12-28', status: 'Not started', refs: [] }] }], groups: [] }); });
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(900);
  const dg = page.frame({ url: /tabs\/delegate\.html/ });
  const fit = () => dg.evaluate(() => { const m = document.getElementById('main'), T = [].slice.call(m.querySelectorAll('.dcard td, .dcard th')).filter(c => c.offsetWidth); return { n: T.length, over: m.scrollWidth - m.clientWidth, card: [].some.call(m.querySelectorAll('.dcard'), c => c.scrollWidth > c.clientWidth + 1), cut: T.filter(c => c.scrollWidth > c.clientWidth + 1).map(c => c.innerText.slice(0, 30)), txt: m.innerText }; });
  let f = await fit(); await page.screenshot({ path: out + '/delegate.png' });
  ok(f.n > 0 && f.over <= 1 && !f.card && !f.cut.length, 'Delegate at 1366 px: every card fits, no cell is cut off ' + JSON.stringify([f.over, f.card, f.cut]));
  ok(/Use the latest architect model/.test(f.txt) && /Internal team/.test(f.txt) && /all the louvres and gridlines checked/.test(f.txt), 'Delegate: long names in full; what has no column moves to the small line');
  await page.setViewportSize({ width: 1900, height: 950 }); await page.waitForTimeout(600); f = await fit();
  ok(f.over <= 1 && !f.card && !f.cut.length, 'Delegate at 1900 px: fits too ' + JSON.stringify([f.over, f.card, f.cut])); await page.screenshot({ path: out + '/delegate_big.png' });
  ok(await page.evaluate(() => { var s = [].map.call(document.querySelectorAll('.ng'), x => x.innerText.trim().toLowerCase()); return s.filter(x => x == 'work').length == 1; }), 'side menu: WORK heading once');
  { const E = errors.filter(e => !/^DIALOG/.test(e)); ok(!E.length, 'no errors ' + E.join(' | ')); }
};
