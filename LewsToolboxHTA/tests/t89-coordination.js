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
  await c.evaluate(() => { T.name = 'MEP clashes - T1 L05'; T.project = 'Akala'; save(); });
  await c.click('#bExp'); await c.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /HTML page/.test(m.innerText)).click(); }); await page.waitForTimeout(150);
  const html = await c.evaluate(() => { const f = Object.keys(top.__mockFs.files).find(k => /coordination - mep clashes.*\.html$/.test(k)); return f ? top.__mockFs.files[f].text : ''; });
  ok(/<h1>MEP clashes - T1 L05/.test(html) && /<img src="pictures\/item-1\.png"/.test(html) && /Duct clashes with beam/.test(html) && /<th>Clash ID<\/th><th>Responsible<\/th>/.test(html), 'Export › HTML page: the title, the pictures, the descriptions and your columns');
  ok(await c.evaluate(() => $('snd').style.display == 'block'), '... then: Log it as sent?');
  await c.fill('#sndTo', 'MEP consultant'); await c.click('#sndOk');
  ok(await c.evaluate(() => T.items.every(i => i.sent.length == 1 && i.sent[0].to == 'MEP consultant') && T.sent.length == 1 && /sent .* to MEP consultant/.test($('ct').innerText)), 'logged: every item marked "sent ... to MEP consultant"');
  await c.click('#bLog'); ok(await c.evaluate(() => /MEP clashes - T1 L05/.test($('logL').innerText) && /MEP consultant/.test($('logL').innerText) && /1, 2/.test($('logL').innerText)), 'Sent log: when, which tracker, to whom, which items, the file');
  await c.click('#logOk');
  /* Excel: the test PC has none -> says so */
  await c.evaluate(() => { window.__al = ''; window.alert = (m) => { window.__al = m; }; ltCoord.exportExcel(); });
  ok(await c.evaluate(() => /Excel isn't available/.test(window.__al)), 'Export › Excel without Excel on the PC: says to use the HTML page');
  /* a second tracker keeps its own columns */
  await c.evaluate(() => { window.prompt = () => 'Architectural RFIs'; }); await c.click('#bTr'); await c.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /New tracker/.test(m.innerText)).click(); });
  ok(await c.evaluate(() => data.trackers.length == 2 && T.name == 'Architectural RFIs' && T.cols.length == 2 && $('trSel').options.length == 2), 'New tracker: its own items and columns; the drop-down switches between them');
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
};
