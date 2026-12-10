// Coordination: "Consultant" layout (like the trackers other teams send: project | title, Location · Comment · Image · Response · Image, grey level rows,
// hidden Ref) + "Read their replies": their filled-in Excel -> the responses come back into the right items; their file is only read
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.evaluate(() => { top.__excel = true; });
  await page.click('.nb[data-k="coord"]'); await page.waitForTimeout(600);
  const c = page.frame({ url: /coord\.html/ });
  await c.evaluate(() => { window.alert = (m) => { window.__al = m; }; window.confirm = () => true; window.__al = '';
    newTracker('Structural model coordination', 'STR'); T.project = 'AKALA 1'; T.cols.push({ id: 'lv', name: 'Level' });
    const add = (lv, loc, d) => { addItem(null); const it = T.items[T.items.length - 1]; it.img = null; it.v = { desc: d, loc: loc, lv: lv }; };
    add('LEVEL 03', 'LIFT LOBBY 01', 'STR beam clashes with lift door.'); add('GROUND FLOOR', 'GF CORRIDOR', 'Review if beam can be reduced.'); add('LEVEL 03', 'YOGA ROOM', 'Column in the middle of the room.');
    save(); draw(); });
  ok(await c.evaluate(() => T.items.length == 3 && T.items.map(i => i.no).join() == '1,2,3'), 'a STR tracker with 3 items and a Level column');
  // the send dialog offers the layout
  await c.click('#bExp'); await page.waitForTimeout(150);
  ok(await c.evaluate(() => $('sndL0').checked && $('sndCons').style.display == 'none'), 'the dialog: Layout = Ours by default');
  await c.click('#sndL1'); await page.waitForTimeout(100);
  const d = await c.evaluate(() => ({ show: $('sndCons').style.display, lvl: $('sndLvl').value, com: $('sndCom').value, resp: $('sndResp').value }));
  ok(d.show == '' && d.lvl == 'lv' && d.com == 'Comment' && d.resp == 'STR Response', 'Consultant: grey rows from "Level" (found by itself), headings Comment / STR Response (' + JSON.stringify(d) + ')');
  await c.fill('#sndCom', 'ID Comment'); await c.fill('#sndTo', 'STR consultant'); await c.selectOption('#sndPur', 'For response / comment'); await c.dispatchEvent('#sndTo', 'keyup');
  await c.click('#sndOk'); await page.waitForTimeout(500);
  const f = await page.evaluate(() => Object.keys(top.__mockFs.files).filter(k => /coordination.*\.xlsx$/.test(k)).pop());
  const X = await page.evaluate(k => JSON.parse(top.__mockFs.files[k].text.substring(6))[0].cells, f);
  const v = (r, c2) => (X[r + ',' + c2] || {}).show;
  ok(!!f && v(1, 1) == 'AKALA 1' && v(1, 2) == 'STRUCTURAL MODEL COORDINATION' && /To: STR consultant/.test(v(2, 2)), 'Excel made: A1 project "AKALA 1", B1 the title in capitals, line 2 date + To');
  ok(v(3, 1) == 'LEVEL 03' && v(3, 2) == 'ID Comment' && v(3, 3) == 'Image' && v(3, 4) == 'STR Response' && v(3, 5) == 'Image', 'row 3 = grey level row "LEVEL 03" | ID Comment | Image | STR Response | Image');
  ok(v(4, 1) == 'LIFT LOBBY 01' && v(4, 2) == 'STR beam clashes with lift door.' && v(4, 6) == '#1' && v(5, 1) == 'YOGA ROOM' && v(5, 6) == '#3', 'its items: Location | Comment ... Ref #1, then YOGA ROOM #3 (same level together)');
  ok(v(6, 1) == 'GROUND FLOOR' && v(7, 1) == 'GF CORRIDOR' && v(7, 6) == '#2', 'next level row GROUND FLOOR, item #2');
  ok(await c.evaluate(() => data.lastLay == 'cons' && data.cons.com == 'ID Comment' && T.items.every(i => (i.sent || []).length == 1)), 'remembered (layout + headings) and logged as sent');
  // their reply: they typed responses (one row by Ref, one where they removed the Ref but kept the comment), and one row we don't know
  const rep = 'C:\\Users\\Lew\\Downloads\\STR reply.xlsx';
  await page.evaluate(([k, rep]) => { const a = JSON.parse(top.__mockFs.files[k].text.substring(6)); const cl = a[0].cells; cl['4,4'] = { show: 'DONE' }; cl['7,4'] = { show: 'Beam reduced to 600' }; delete cl['7,6'];
    cl['8,1'] = { show: 'GYM' }; cl['8,2'] = { show: 'Something we never sent' }; cl['8,4'] = { show: 'Noted' };
    top.__mockFs.files[rep.toLowerCase()] = { path: rep, text: 'MOCKXL' + JSON.stringify(a), time: 1000 }; }, [f, rep]);
  const before = await page.evaluate(rep => top.__mockFs.files[rep.toLowerCase()].text + '|' + top.__mockFs.files[rep.toLowerCase()].time, rep);
  const r = await c.evaluate(p => { const x = readReplies(p); return x && { got: x.got, miss: x.miss }; }, rep);
  const its = await c.evaluate(() => { const rc = respCol(); return { rc: !!rc, name: T.cols.find(x => x.id == rc).name, a: T.items.map(i => (i.v || {})[rc] || '') }; });
  ok(r && r.got == 2 && its.rc && its.name == 'Response' && its.a[0] == 'DONE' && its.a[1] == 'Beam reduced to 600' && its.a[2] == '', 'Read their replies: #1 DONE (by Ref), #2 "Beam reduced to 600" (by its comment), #3 no answer yet; a Response column was added (' + JSON.stringify(its) + ')');
  ok(r && r.miss.length == 1 && /never sent/.test(r.miss[0]), 'the row we never sent is reported, not guessed');
  ok(await page.evaluate(([rep, b]) => top.__mockFs.files[rep.toLowerCase()].text + '|' + top.__mockFs.files[rep.toLowerCase()].time == b, [rep, before]), 'their file is unchanged (opened read-only, closed without saving)');
  const r2 = await c.evaluate(p => { const x = readReplies(p); return x && x.got + '/' + x.same; }, rep);
  ok(r2 == '0/2', 'reading it again: nothing new, 2 the same (' + r2 + ')');
  ok(await c.evaluate(() => [...document.querySelectorAll('#ct th')].some(th => /Response/.test(th.innerText)) && /DONE/.test([...document.querySelectorAll('#ct textarea')].map(t => t.value).join('|'))), 'the Response column shows in the tracker with DONE');
  // the next export puts our Response text in their Response column; our own layout is unchanged
  const p2 = await c.evaluate(() => exportExcel(T.items, { cons: { lvl: 'lv', com: 'ID Comment', resp: 'STR Response' } }));
  const Y = await page.evaluate(k => JSON.parse(top.__mockFs.files[k.toLowerCase()].text.substring(6))[0].cells, p2);
  ok((Y['4,4'] || {}).show == 'DONE', 'next Consultant export: their DONE is in the STR Response column');
  const p3 = await c.evaluate(() => exportExcel(T.items, {}));
  const Z = await page.evaluate(k => JSON.parse(top.__mockFs.files[k.toLowerCase()].text.substring(6))[0].cells, p3);
  ok((Z['4,1'] || {}).show == 'No.' && (Z['4,2'] || {}).show == 'Issue snap' && (Z['4,3'] || {}).show == 'Description', 'Ours layout: unchanged (No. | Issue snap | Description ...)');
  // HTML in the Consultant layout
  const h = await c.evaluate(() => exportHtml(T.items, { cons: { lvl: 'lv', com: 'ID Comment', resp: 'STR Response' } }));
  const ht = await page.evaluate(k => top.__mockFs.files[k.toLowerCase()].text, h);
  ok(/<td class="lv">LEVEL 03<\/td><td>ID Comment<\/td><td>Image<\/td><td>STR Response<\/td><td>Image<\/td>/.test(ht) && /AKALA 1/.test(ht), 'HTML page in the same layout (level row, headings, project)');
  { require('fs').writeFileSync(out + '/t122-consultant.html', ht); const pg = await page.context().newPage(); await pg.setViewportSize({ width: 1200, height: 700 }); await pg.goto('file://' + out + '/t122-consultant.html'); await pg.screenshot({ path: out + '/t122-consultant.png' }); await pg.close(); }
  await c.evaluate(() => { $('sndL1').checked = true; }); await c.click('#bExp'); await page.waitForTimeout(150); await page.screenshot({ path: out + '/t122-dialog.png' });
};
