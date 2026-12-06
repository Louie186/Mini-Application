// Tasks > Checklist view: Excel-like filter on every column title (tick values, counts, Blanks, search, sort), "Showing x of y" subtotal, Clear all; no tick boxes - pick rows like My Sets; columns resizable; scroll fix
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 700 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const a = blank(); a.title = 'Big checklist'; addTask(a); const W = ['Mark', 'Anna', '', 'Mark'];
    for (let i = 0; i < 60; i++) a.subs.push({ code: a.code + '.' + (i + 1), title: 'Item ' + (i + 1), who: W[i % 4], status: i % 5 == 0 ? 'Doing' : 'To do', refs: [] });
    window.__a = a.id; data.view = 'ck'; data.ckTask = ''; data.ckFlt = {}; data.ckCw = {}; data.ckShow = 'todo'; save(); render(); });
  const rows = () => t.evaluate(() => document.querySelectorAll('#ckWrap tr[data-ck]').length);
  ok(await rows() == 60 && await t.evaluate(() => !document.querySelector('#ckWrap input[type=checkbox]')), '60 rows, no tick boxes any more');
  ok(await t.evaluate(() => { const m = $('main'); m.scrollTop = 99999; return m.scrollHeight > m.clientHeight && m.scrollTop > 0 && getComputedStyle($('mid')).flexBasis == '0%'; }), 'the list scrolls (the panel no longer grows as tall as the list)');
  await t.evaluate(() => { $('main').scrollTop = 0; });
  /* filter Who */
  await t.click('.ckfb[data-ckfc="who"]');
  ok(await t.evaluate(() => $('ckFp').style.display == 'block' && /Mark\s*30/.test($('ckFl').innerText) && /Anna\s*15/.test($('ckFl').innerText) && /\(Blanks\)\s*15/.test($('ckFl').innerText) && $('ckFall').checked), '▾ on Who: Select all, every value with how many (Mark 30, Anna 15, Blanks 15)');
  await page.screenshot({ path: out + '/m_ck_filter.png' });
  await t.click('#ckFall'); await t.evaluate(() => { const l = [...document.querySelectorAll('#ckFl label[data-ckfv]')].find(x => /Anna/.test(x.innerText)); l.querySelector('input').click(); });
  await t.click('#ckFok'); await page.waitForTimeout(100);
  ok(await rows() == 15 && await t.evaluate(() => /Showing 15 of 60 · 0 done · 15 to do/.test(document.querySelector('.cksub').innerText) && document.querySelector('.ckfb[data-ckfc="who"]').className.indexOf('on') > 0 && /Filtered on Who/.test(document.querySelector('.ckfltbar').innerText)), 'only Anna ticked: 15 rows, "Showing 15 of 60 · 0 done · 15 to do" above them, the ▾ lit');
  /* second filter shows only values left */
  await t.click('.ckfb[data-ckfc="st"]');
  ok(await t.evaluate(() => /Doing\s*\d+/.test($('ckFl').innerText) && /To do\s*\d+/.test($('ckFl').innerText) && !/Done/.test($('ckFl').innerText)), 'Status filter lists only what the other filters leave');
  await t.fill('#ckFq', 'doing'); await t.press('#ckFq', 'Enter'); await page.waitForTimeout(100);
  const n2 = await rows(); ok(n2 > 0 && n2 < 15 && await t.evaluate(() => [...document.querySelectorAll('#ckWrap .ckst')].every(x => x.innerText == 'Doing')), 'search in the box + Enter = only what matches (like Excel): ' + n2 + ' rows, all Doing');
  await t.evaluate(() => { document.getElementById('ckFclrAll').click(); }); await page.waitForTimeout(100);
  ok(await rows() == 60 && !(await t.evaluate(() => document.querySelector('.ckfltbar'))), 'Clear all filters: back to 60');
  /* blanks + sort from the box */
  await t.click('.ckfb[data-ckfc="who"]'); await t.click('#ckFall'); await t.evaluate(() => { [...document.querySelectorAll('#ckFl label[data-ckfv]')].find(x => /Blanks/.test(x.innerText)).querySelector('input').click(); }); await t.click('#ckFok');
  ok(await rows() == 15 && await t.evaluate(() => [...document.querySelectorAll('#ckWrap input[data-ckf="who"]')].every(x => !x.value)), '(Blanks) only: the 15 with nobody');
  await t.evaluate(() => { data.ckFlt = {}; render(); }); await t.click('.ckfb[data-ckfc="no"]'); await t.click('.ckfs[data-ckfsort="-1"]');
  ok(await t.evaluate(() => document.querySelector('#ckWrap tr[data-ck] td.ckc').innerText.trim().endsWith('.60')), 'Sort Z → A from the filter box');
  await t.evaluate(() => { data.ckSort = null; render(); });
  /* pick rows like My Sets */
  const r = i => '#ckWrap tr[data-ck="' + i + '"] td.ckc';
  await t.click(r(2)); ok(await t.evaluate(() => ckSel().length == 1 && /With the 1 selected/.test($('ckAct').innerText)), 'click a row: picked, "With the 1 selected…"');
  await t.click(r(4)); ok(await t.evaluate(() => ckSel().length == 1 && document.querySelector('#ckWrap tr[data-ck="4"]').className.indexOf('ckon') >= 0), 'click another: only that one (like My Sets)');
  await t.click(r(6), { modifiers: ['Control'] }); await t.click(r(9), { modifiers: ['Shift'] });
  ok(await t.evaluate(() => ckSel().length == 4), 'Shift+click: the range from the last one');
  await t.click(r(1), { modifiers: ['Control'] }); ok(await t.evaluate(() => ckSel().length == 5), 'Ctrl+click adds one');
  await t.click('#ckWrap tr[data-ck="3"] input[data-ckf="who"]'); ok(await t.evaluate(() => ckSel().length == 5), 'clicking into a box to type does not change the pick');
  await t.click(r(0)); await page.keyboard.press('Control+a'); ok(await t.evaluate(() => ckSel().length == 60), 'Ctrl+A: every row shown');
  await page.keyboard.press('Escape'); ok(await t.evaluate(() => ckSel().length == 0), 'Esc: none');
  /* resize */
  const h = await t.evaluate(() => { const b = document.querySelector('.crz[data-ckrz="who"]').getBoundingClientRect(); return { x: b.left + 3, y: b.top + 5 }; });
  const fr = await (await t.frameElement()).boundingBox();
  await page.mouse.move(fr.x + h.x, fr.y + h.y); await page.mouse.down(); await page.mouse.move(fr.x + h.x + 80, fr.y + h.y, { steps: 4 }); await page.mouse.up();
  ok(await t.evaluate(() => Math.abs(data.ckCw.who - 250) < 4 && document.querySelector('col[data-ckcw="who"]').style.width == data.ckCw.who + 'px'), 'drag the edge of Who: 170 → 250 px');
  ok(await t.evaluate(() => { render(); return document.querySelector('col[data-ckcw="who"]').style.width == data.ckCw.who + 'px' && LT.readJson(LT.dataPath('tracker.json')).ckCw.who == data.ckCw.who; }), 'the width is kept (saved)');
  ok(await t.evaluate(() => { const tb = document.querySelector('table.ckt'), r = tb.rows[1]; let n = 0; for (const c of r.cells) n += c.colSpan; return n == tb.querySelectorAll('col').length && [...tb.rows].every(x => [...x.cells].reduce((s, c) => s + c.colSpan, 0) == n); }), 'every row has as many cells as there are columns (the table fills its width)');
  /* the title row that stays on top while scrolling: its ▾ opens the filter too */
  await t.evaluate(() => { $('main').scrollTop = 900; $('main').onscroll && $('main').onscroll(); }); await page.waitForTimeout(250);
  const cp = await t.evaluate(() => { const b = document.querySelector('.fhcopy .ckfb[data-ckfc="who"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + 3, y: r.top + 5 }; });
  if (cp) { await t.evaluate(() => ckFltClose()); await page.mouse.click(fr.x + cp.x, fr.y + cp.y); await page.waitForTimeout(150);
    ok(await t.evaluate(() => $('ckFp').style.display == 'block' && CKFP && CKFP.c == 'who' && $('ckFp').getBoundingClientRect().top > 0), 'scrolled down: the ▾ on the title that stays on top opens the filter (on screen)'); await t.evaluate(() => ckFltClose()); }
  else ok(true, '(no floating title row here)');
  await page.screenshot({ path: out + '/m_ck_select.png' });
};
