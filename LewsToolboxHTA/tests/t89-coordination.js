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
  ok(await c.evaluate(() => T && T.items.length == 1 && T.items[0].no == 1 && T.items[0].img && /^data:image\/png/.test(T.items[0].img.data) && document.querySelector('#ct .snap img')), 'a snip pasted: item 1 with the picture (kept in the data - this test PC blocks writing it as a file)');
  ok(await c.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-c') == 'desc'), '... the cursor goes to its Description');
  await c.fill('#ct tr[data-i] textarea[data-c="desc"]', 'Duct clashes with beam at gridline C'); await c.dispatchEvent('#ct tr[data-i] textarea[data-c="desc"]', 'change');
  await c.fill('#ct tr[data-i] textarea[data-c="loc"]', 'T1 · L05 · Corridor'); await c.dispatchEvent('#ct tr[data-i] textarea[data-c="loc"]', 'change');
  ok(await c.evaluate(() => T.items[0].v.desc == 'Duct clashes with beam at gridline C' && T.items[0].v.loc == 'T1 · L05 · Corridor'), 'Description and Location typed in, saved');
  /* + Item (no picture), click it, Ctrl+V: the picture goes into that row */
  await c.click('#bAdd'); await c.click('#ct tr[data-i]:nth-child(3) td.no');
  await c.evaluate((src) => { $('catch').innerHTML = '<img src="' + src + '">'; ltCoord.catchDone(); }, PNG);
  ok(await c.evaluate(() => T.items.length == 2 && T.items[1].no == 2 && T.items[1].img && document.querySelector('#ct .snap img').naturalWidth > 0), 'click a row without a picture, Ctrl+V: the picture goes into that row (no new row)');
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
  ok(/<h1>MEP clashes - T1 L05/.test(html) && /<img src="data:image\/png/.test(html) && /Duct clashes with beam/.test(html) && /<th>Clash ID<\/th><th>Responsible<\/th>/.test(html), 'Export › HTML page: the title, the pictures, the descriptions and your columns');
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
};
