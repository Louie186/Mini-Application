// Coordination tab: Ctrl+V a snip = a row with the picture (or into the clicked row), Description / Location, own columns, export HTML (Excel when the PC has it), log as sent -> Sent log + Transmittal history
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  const PNG = require('fs').readFileSync(require('path').join(__dirname, 'fixtures_snap.txt'), 'utf8');   // a real snip
  ok(await page.evaluate(() => !!document.querySelector('.nb[data-k="coord"]')), 'a Coordination tab in the side menu');
  await page.click('.nb[data-k="coord"]'); await page.waitForTimeout(500);
  const c = page.frame({ url: /coord\.html/ });
  ok(await c.evaluate(() => /Win\+Shift\+S/.test($('paste').innerText) && /How it works/.test($('list').innerText)), 'the paste bar and how it works');
  /* Ctrl+V outside a text box: the hidden box takes the paste */
  await c.evaluate(() => document.body.focus()); await c.press('body', 'Control+v');
  ok(await c.evaluate(() => document.activeElement && document.activeElement.id == 'catch'), 'Ctrl+V (not in a text box): the paste goes to the picture catcher');
  /* the HTA engine puts the picture into the box: */
  await c.evaluate((src) => { $('catch').innerHTML = '<img src="' + src + '">'; ltCoord.catchDone(); }, PNG);
  ok(await c.evaluate(() => T && T.items.length == 1 && T.items[0].no == 1 && T.items[0].img && /\.png$/.test(T.items[0].img.file) && data.picWay == 'text' && document.querySelector('#ct .snap img')), 'a snip pasted: item 1 with the picture - saved as a PNG file (this test PC blocks ADODB and WIA: the plain-file way worked)');
  ok(await page.evaluate((png) => { const f = Object.keys(top.__mockFs.files).find(k => /coord\\.*\.png$/.test(k)); const t = f && top.__mockFs.files[f].text; const b = atob(png.replace(/^data:[^,]*,/, '')); if (!t || t.length != b.length) return false; const M = { 128: 8364, 130: 8218, 131: 402, 132: 8222, 133: 8230, 134: 8224, 135: 8225, 136: 710, 137: 8240, 138: 352, 139: 8249, 140: 338, 142: 381, 145: 8216, 146: 8217, 147: 8220, 148: 8221, 149: 8226, 150: 8211, 151: 8212, 152: 732, 153: 8482, 154: 353, 155: 8250, 156: 339, 158: 382, 159: 376 }; for (let i = 0; i < b.length; i++) { const c = b.charCodeAt(i); if (t.charCodeAt(i) != (M[c] || c)) return false; } return true; }, PNG), '... the file holds the picture byte for byte');
  ok(await c.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-c') == 'desc'), '... the cursor goes to its Description');
  await c.fill('#ct tr[data-i] textarea[data-c="desc"]', 'Duct clashes with beam at gridline C'); await c.dispatchEvent('#ct tr[data-i] textarea[data-c="desc"]', 'change');
  await c.fill('#ct tr[data-i] textarea[data-c="loc"]', 'T1 · L05 · Corridor'); await c.dispatchEvent('#ct tr[data-i] textarea[data-c="loc"]', 'change');
  ok(await c.evaluate(() => T.items[0].v.desc == 'Duct clashes with beam at gridline C' && T.items[0].v.loc == 'T1 · L05 · Corridor'), 'Description and Location typed in, saved');
  /* + Item (no picture), click it, Ctrl+V: the picture goes into that row */
  await c.click('#bAdd'); await c.click('#ct tr[data-i]:nth-child(3) td.no');
  await c.evaluate((src) => { $('catch').innerHTML = '<img src="' + src + '">'; ltCoord.catchDone(); }, PNG);
  ok(await c.evaluate(() => T.items.length == 2 && T.items[1].no == 2 && T.items[1].img), 'click a row without a picture, Ctrl+V: the picture goes into that row (no new row)');
  await c.evaluate(() => { $('catch').innerHTML = 'some text'; ltCoord.catchDone(); });
  ok(await c.evaluate(() => T.items.length == 2), 'text on the clipboard: no new row ("No picture on the clipboard")');
  /* own columns */
  await c.click('#bCol'); await c.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Responsible/.test(m.innerText)).click(); });
  await c.evaluate(() => { window.prompt = () => 'Clash ID'; }); await c.click('#bCol'); await c.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Another column/.test(m.innerText)).click(); });
  ok(await c.evaluate(() => T.cols.map(x => x.name).join() == 'Description,Location,Responsible,Clash ID' && [...document.querySelectorAll('#ct th')].length == 7), '+ Column: Responsible (suggested) and Clash ID (your own)');
  await c.fill('#ct tr[data-i]:nth-child(2) textarea[data-c="' + await c.evaluate(() => T.cols[2].id) + '"]', 'MEP'); await c.dispatchEvent('#ct tr[data-i]:nth-child(2) textarea[data-c="' + await c.evaluate(() => T.cols[2].id) + '"]', 'change');
  await c.evaluate(() => { const i = T.cols.findIndex(x => x.name == 'Clash ID'); colMenu(i, 10, 10); [...document.querySelectorAll('#menu .mi')].find(m => /Move left/.test(m.innerText)).click(); });
  ok(await c.evaluate(() => T.cols.map(x => x.name).join() == 'Description,Location,Clash ID,Responsible'), 'a column moves left / right (and can be renamed / deleted)');
  await page.screenshot({ path: out + '/m_coord.png' });
  /* export HTML -> log as sent */
  await c.evaluate(() => { T.name = 'MEP clashes - T1 L05'; T.project = 'Akala'; T.type = 'MEP'; save(); draw(); });
  /* pick what to send: click row 1 only */
  await c.click('#ct tr[data-i]:nth-child(2) td.no'); await c.click('#ct tr[data-i]:nth-child(2) td.no'); await c.click('#ct tr[data-i]:nth-child(2) td.no');
  ok(await c.evaluate(() => nSel() == 1 && /1 selected/.test($('sum').innerText) && document.querySelector('#ct tr.on')), 'click a row: picked for sending (1 selected)');
  await c.click('#ct tr[data-i]:nth-child(3) td.no', { modifiers: ['Control'] }); ok(await c.evaluate(() => nSel() == 2), 'Ctrl+click: another one');
  await c.click('#ct tr[data-i]:nth-child(3) td.no', { modifiers: ['Control'] }); ok(await c.evaluate(() => nSel() == 1), 'Ctrl+click again: taken off');
  /* Export and send: To and Purpose first */
  await c.click('#bExp');
  ok(await c.evaluate(() => $('snd').style.display == 'block' && /The 1 selected/.test($('sndWhich').innerText) && document.querySelector('#sndWhich input[value=sel]').checked && $('sndOk').disabled && /Who is it to/.test($('sndHint').innerText)), 'Export and send: the 1 selected; Export is off until you say who and why');
  await c.fill('#sndTo', 'MEP consultant'); await c.dispatchEvent('#sndTo', 'keyup');
  ok(await c.evaluate(() => $('sndOk').disabled && /What is it for/.test($('sndHint').innerText)), '... a name but no purpose: still off');
  await c.selectOption('#sndPur', 'For response / comment'); await c.fill('#sndNote', 'please reply by Thursday'); await c.check('#sndH');
  ok(await c.evaluate(() => !$('sndOk').disabled && /1 item\(s\) to MEP consultant/.test($('sndHint').innerText)), '... to whom + what for: Export is on');
  await page.screenshot({ path: out + '/m_coord_send.png' });
  await c.click('#sndOk'); await page.waitForTimeout(150);
  const html = await c.evaluate(() => { const f = Object.keys(top.__mockFs.files).find(k => /coordination - \[mep\] mep clashes - t1 l05 - to mep consultant.*\.html$/.test(k)); return f ? top.__mockFs.files[f].text : ''; });
  ok(/<h1>\[MEP\] MEP clashes - T1 L05/.test(html) && /<b>To:<\/b> MEP consultant/.test(html) && /<b>Purpose:<\/b> For response \/ comment/.test(html) && /please reply by Thursday/.test(html), 'the file (named "... to MEP consultant") says To, Purpose and the note');
  ok(/<img src="pictures\/item-1\.png"/.test(html) && /Duct clashes with beam/.test(html) && /<th>Clash ID<\/th><th>Responsible<\/th>/.test(html) && !/<td class="n">2</.test(html), '... only the item you picked (1), with its picture and your columns');
  ok(await c.evaluate(() => T.items[0].sent.length == 1 && T.items[0].sent[0].purpose == 'For response / comment' && !(T.items[1].sent || []).length && T.sent[0].to == 'MEP consultant' && nSel() == 0), 'logged straight away: item 1 sent to MEP consultant for response; item 2 not sent');
  /* the next export offers what's not sent yet */
  await c.click('#bExp'); ok(await c.evaluate(() => document.querySelector('#sndWhich input[value=new]').checked && /Not sent yet \(1\)/.test($('sndWhich').innerText) && [...$('sndPpl').options].some(o => o.value == 'MEP consultant')), 'next time: "Not sent yet (1)" is picked; past names are offered');
  await c.click('#sndNo');
  await c.click('#bLog'); ok(await c.evaluate(() => /\[MEP\] MEP clashes - T1 L05/.test($('logL').innerText) && /MEP consultant/.test($('logL').innerText) && /For response \/ comment/.test($('logL').innerText) && /please reply by Thursday/.test($('logL').innerText)), 'Sent log: when, tracker, to whom, purpose, which items, the file');
  await c.click('#logOk');
  /* Excel: the test PC has none -> says so, nothing logged */
  await c.evaluate(() => { window.__al = ''; window.alert = (m) => { window.__al = m; }; });
  await c.click('#bExp'); await c.fill('#sndTo', 'Anna'); await c.dispatchEvent('#sndTo', 'keyup'); await c.selectOption('#sndPur', 'For information'); await c.check('#sndX'); await c.click('#sndOk');
  ok(await c.evaluate(() => /Excel couldn't be started/.test(window.__al) && T.sent.length == 1), 'Excel without Excel on the PC: says so - and nothing is logged');
  /* columns: drag to make wider; they're remembered for the type */
  const w0 = await c.evaluate(() => colW(T.cols[1]));
  const box = await c.evaluate(() => { const r = document.querySelector('.crz[data-crz="1"]').getBoundingClientRect(); return { x: r.left + 3, y: r.top + 5 }; });
  await page.mouse.move(box.x + 0, box.y); /* frame offset */
  const fr = await (await page.$('iframe[src*="coord"]')).boundingBox();
  await page.mouse.move(fr.x + box.x, fr.y + box.y); await page.mouse.down(); await page.mouse.move(fr.x + box.x + 90, fr.y + box.y, { steps: 4 }); await page.mouse.up();
  ok(await c.evaluate((w0) => colW(T.cols[1]) >= w0 + 80 && data.typeCols.MEP[1].w == colW(T.cols[1]), w0), 'drag a column edge: wider (and remembered)');
  ok(await c.evaluate(() => !document.querySelector('#ct th:nth-child(1) .crz') && !document.querySelector('#ct th:nth-child(2) .crz')), 'No. and Issue snap: fixed width');
  /* a tracker per type: a new MEP tracker starts with the MEP columns; an ARC one with its own */
  await c.evaluate(() => { window.prompt = () => 'MEP clashes - T2 L03'; }); await c.click('#bTr'); await c.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /New MEP tracker/.test(m.innerText)).click(); });
  ok(await c.evaluate(() => T.type == 'MEP' && T.items.length == 0 && T.cols.map(x => x.name).join() == 'Description,Location,Clash ID,Responsible'), 'New MEP tracker: starts with the MEP columns (Clash ID, Responsible)');
  await c.evaluate(() => { window.prompt = () => 'Architectural RFIs'; }); await c.click('#bTr'); await c.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /New ARC tracker/.test(m.innerText)).click(); });
  ok(await c.evaluate(() => T.type == 'ARC' && T.cols.length == 2), 'New ARC tracker: its own columns (Description, Location to start)');
  await c.evaluate(() => { addCol('Room'); });
  await c.evaluate(() => { window.prompt = () => 'ARC comments - 2BR'; }); await c.click('#bTr'); await c.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /New ARC tracker/.test(m.innerText)).click(); });
  ok(await c.evaluate(() => T.cols.map(x => x.name).join() == 'Description,Location,Room'), '... the next ARC tracker starts with the ARC columns (Room)');
  ok(await c.evaluate(() => [...$('trSel').querySelectorAll('optgroup')].map(g => g.label).join() == 'MEP coordination,ARC coordination' && /\[MEP\]/.test($('trSel').innerText)), 'the drop-down groups them: MEP coordination / ARC coordination');
  await c.evaluate(() => { data.cur = data.trackers.find(t => t.type == 'ARC' && t.name == 'Architectural RFIs').id; save(); load(); draw(); });
  /* a picture kept inside (an older version / a PC that blocked it then): saved as a file when the tab opens */
  await c.evaluate((png) => { T.items.push({ id: 'old1', no: 9, v: {}, img: { data: png }, sent: [] }); save(); }, PNG);
  await c.evaluate(() => window.ltReload && 0); await page.click('.nb[data-k="home"]'); await page.click('.nb[data-k="coord"]'); await page.waitForTimeout(300);
  await c.evaluate(() => { load(); for (const t of data.trackers) toFiles(t); });
  ok(await c.evaluate(() => { for (const t of data.trackers) for (const i of t.items) if (i.id == 'old1') return /\.png$/.test(i.img.file || ''); return false; }), 'a picture kept inside the data is saved as a file (so Excel gets it)');
  /* the look: fixed row height, no boxes, lines between cells, text wraps */
  await c.evaluate(() => { data.cur = data.trackers.slice().sort((a, b) => b.items.length - a.items.length)[0].id; save(); load(); draw(); });
  ok(await c.evaluate(() => { const ta = document.querySelector('#ct textarea'), cs = getComputedStyle(ta), td = getComputedStyle(ta.parentNode); return cs.borderTopWidth == '0px' && cs.resize == 'none' && cs.overflowWrap == 'break-word' && cs.height == '162px' && td.borderTopWidth == '1px'; }), 'the look: no box around the text, the same height for every row, lines between the cells, long text wraps');
  /* picture for the eyes (the test browser can't show the files on the pretend drive) */
  await c.evaluate(() => { data.cur = data.trackers.slice().sort((a, b) => b.items.length - a.items.length)[0].id; save(); load(); });
  await c.evaluate((png) => { T.items.forEach(i => { if (i.img) i.img = { data: png }; }); T.items[0].v.desc = 'Duct 600x300 clashes with the transfer beam at gridline C/4. Lower the duct below the beam or reroute it through the corridor ceiling void - confirm the clear height with the ID ceiling at +2.700.'; T.items[1].v.desc = 'Door tag missing on the kitchen door of the 1BR-A unit plan.'; T.items[1].v.loc = 'T1 · Typical floor · 1BR-A'; draw(); }, PNG);
  await page.screenshot({ path: out + '/m_coord.png' });
  /* pictures kept inside: loaded first, then the Excel copy / paste runs (a picture still loading gave Excel nothing) */
  const prep = await c.evaluate((png) => new Promise(res => { const L = [{ id: 'p1', img: { data: png } }, { id: 'p2', img: { data: png } }]; const t0 = Date.now(); prepPics(L, () => { const im = [...$('clipBox').querySelectorAll('img')]; res({ n: im.length, ready: im.every(i => i.complete && i.naturalWidth > 0), ms: Date.now() - t0 }); }); }), PNG);
  ok(prep.n == 2 && prep.ready, 'Excel export: every picture is loaded before it is copied in (' + prep.ms + ' ms)');
  /* the picture big: scroll zooms where the mouse is, drag moves, double-click fits */
  await c.click('#ct tr[data-i]:nth-child(2) .snap'); await page.waitForTimeout(200);
  const fz = await (await page.$('iframe[src*="coord"]')).boundingBox();
  const z0 = await c.evaluate(() => ({ on: $('big').style.display == 'block', s: BZ.s, x: BZ.x, y: BZ.y, w: BZ.w }));
  ok(z0.on && z0.w == 360 && z0.s > 0, 'click a picture: big, fitted to the window (' + Math.round(z0.s * 100) + '%)');
  const px = 500, py = 400, before = await c.evaluate(([px, py]) => ({ ix: (px - BZ.x) / BZ.s, iy: (py - BZ.y) / BZ.s }), [px, py]);
  await page.mouse.move(fz.x + px, fz.y + py); for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(30); }
  const z1 = await c.evaluate(([px, py]) => ({ s: BZ.s, ix: (px - BZ.x) / BZ.s, iy: (py - BZ.y) / BZ.s, pc: $('bigPc').innerText }), [px, py]);
  ok(z1.s > z0.s * 2.5 && Math.abs(z1.ix - before.ix) < 1 && Math.abs(z1.iy - before.iy) < 1, 'scroll up: zooms in at the mouse - the spot under the mouse stays put (' + z1.pc + ')');
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -120); await page.waitForTimeout(100);
  ok(await c.evaluate(() => Math.abs(BZ.s - 10) < 0.001 && /1000%/.test($('bigPc').innerText)), 'zooms up to 10x the real size');
  const x0 = await c.evaluate(() => BZ.x); await page.mouse.down(); await page.mouse.move(fz.x + px - 150, fz.y + py - 80, { steps: 5 }); await page.mouse.up();
  ok(await c.evaluate((x0) => Math.abs(BZ.x - (x0 - 150)) < 2 && $('big').style.display == 'block', x0), 'drag: moves the picture (and does not close it)');
  await page.screenshot({ path: out + '/m_coord_zoom.png' });
  await c.dblclick('#bigI'); ok(await c.evaluate((s0) => Math.abs(BZ.s - s0) < 0.001, z0.s), 'double-click: fits again');
  await c.click('#bigBar [data-bz="one"]'); ok(await c.evaluate(() => Math.abs(BZ.s - 1) < 0.001 && /100%/.test($('bigPc').innerText)), '100%: real size');
  await c.click('#bigBar [data-bz="in"]'); ok(await c.evaluate(() => BZ.s > 1.3), '+ zooms in');
  await c.press('body', 'Escape'); ok(await c.evaluate(() => $('big').style.display == 'none'), 'Esc closes');
  await c.click('#ct tr[data-i]:nth-child(2) .snap'); await page.waitForTimeout(150); await page.mouse.click(fz.x + 20, fz.y + 300);
  ok(await c.evaluate(() => $('big').style.display == 'none'), 'a click on the dark area closes it');
  /* No. and Issue snap: fixed widths, the picture in the middle; only the other columns change */
  const g = () => c.evaluate(() => { const th = [...document.querySelectorAll('#ct tr:first-child th')].map(x => Math.round(x.getBoundingClientRect().width)); const td = document.querySelector('#ct td.sn').getBoundingClientRect(), sn = document.querySelector('#ct td.sn .snap').getBoundingClientRect(); return { th, mid: Math.abs((td.left + td.right) / 2 - (sn.left + sn.right) / 2) }; });
  const g1 = await g();
  ok(g1.th[0] == 92 && g1.th[1] == 254 && g1.mid < 2, 'No. and Issue snap keep their width (92 / 254 px) in a wide window; the picture is in the middle of its cell: ' + g1.th.join('/'));
  await c.evaluate(() => { T.cols[0].w = colW(T.cols[0]) + 200; draw(); });
  const g2 = await g(); ok(g2.th[0] == 92 && g2.th[1] == 254 && g2.th[2] == g1.th[2] + 200, 'a wider Description: No. and Issue snap don\'t move');
  await page.screenshot({ path: out + '/m_coord_cols.png' });
};
