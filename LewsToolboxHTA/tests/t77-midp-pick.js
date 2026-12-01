// Tasks > From the MIDP: only what you tick is ticked; ticks kept across searches; shift-click range; Update follows only the picked ones
// (based on t29) (Drawing Register) as checklist items; update from a newer MIDP; check a folder against the list
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.evaluate(() => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    window.__add = add;
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Tower 1' }], current: 'p1' });
    var D = {}, put = (n, title, cat, typo, inMidp) => { D[n] = { num: n, title: title, cat: cat, tower: 'T1', typo: typo, ok: true, inMidp: inMidp !== false }; };
    put('T1-ZZ-DR-A-2101', 'Serviced Apartment 1BR Type A - Plan', 'SERVICED APARTMENTS', '1BRA'); put('T1-ZZ-DR-A-2102', 'Serviced Apartment 1BR Type A - RCP', 'SERVICED APARTMENTS', '1BRA');
    put('T1-ZZ-DR-A-2103', 'Serviced Apartment 1BR Type A - Elevations', 'SERVICED APARTMENTS', '1BRA'); put('T1-ZZ-DR-A-2201', 'Serviced Apartment 2BR Type B - Plan', 'SERVICED APARTMENTS', '2BRB');
    put('T1-ZZ-DR-A-1001', 'GA Level 1', 'GENERAL ARRANGEMENT', '-'); put('T1-ZZ-DR-A-2199', 'Old 1BRA detail', 'SERVICED APARTMENTS', '1BRA', false);
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower 1', setup: {}, rules: [], models: [], history: [], changes: {}, drawings: D });
    ['T1-ZZ-DR-A-2101-P02.pdf', 'T1-ZZ-DR-A-2103_P01.pdf', 'T1-ZZ-DR-A-21011-P01.pdf'].forEach(n => add('C:\\Prints\\' + n, 'PDF')); });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(500); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.click('#bDetail'); await t.click('#eMidp'); await page.waitForTimeout(100);
  const search = async (q) => { await t.fill('#mpQ', q); await t.press('#mpQ', 'A'); await t.press('#mpQ', 'Backspace'); await page.waitForTimeout(100); };
  await search('serviced apartment');
  ok(await t.evaluate(() => mpRows.length == 4 && mpOrder.length == 0 && $('mpOk').disabled), 'search: 4 found, none ticked, Add is off');
  await t.click('#mpList tr[data-mpr="0"] td.n');
  ok(await t.evaluate(() => mpOrder.join() == 'T1-ZZ-DR-A-2101' && /mpon/.test($('mpList').querySelector('tr[data-mpr="0"]').className)), 'click a row (not only the box): ticked and highlighted');
  await t.click('#mpList tr[data-mpr="2"] td.n', { modifiers: ['Shift'] });
  ok(await t.evaluate(() => mpOrder.length == 3 && /3 ticked/.test($('mpN').innerText)), 'shift-click: all rows in between ticked (3)');
  await t.click('#mpList tr[data-mpr="1"] td.n');
  ok(await t.evaluate(() => mpOrder.length == 2 && !mpTick['T1-ZZ-DR-A-2102']), 'click a ticked row again: unticked');
  await search('GA Level');
  ok(await t.evaluate(() => mpRows.length == 1 && mpOrder.length == 2 && /2 ticked/.test($('mpN').innerText) && /2 from earlier searches/.test($('mpN').innerText)), 'new search: earlier ticks kept, nothing new ticked');
  await t.click('#mpList input[data-mp="0"]');
  await page.screenshot({ path: out + '/m_midp_pick.png' });
  await t.click('#mpOk'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => work.subs.map(s => s.dwg.slice(-4)).join() == '2101,2103,1001' && work.midp.only && Object.keys(work.midp.only).length == 3), 'Add: all 3 picked from both searches, in MIDP order');
  await page.evaluate(() => { var P = LT.readJson(LT.registerFile('p1')); P.drawings['T1-ZZ-DR-A-2104'] = { num: 'T1-ZZ-DR-A-2104', title: 'Serviced Apartment 1BR Type A - Sections', cat: 'SERVICED APARTMENTS', tower: 'T1', typo: '1BRA', ok: true }; LT.saveJson(LT.registerFile('p1'), P); });
  await t.evaluate(() => { window.confirm = () => true; mpUpdate(); });
  ok(await t.evaluate(() => work.subs.length == 3 && !work.subs.some(s => /2102|2104|2201/.test(s.dwg))), 'Update from the MIDP: does not add drawings you did not pick');
};
