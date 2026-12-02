// Drawing Register: select rows like My sets (click = this one, Ctrl+click = add / take off, Shift+click = all in between, Ctrl+A / Esc), set a scope on all of them, the list stays where you were
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, order = []; for (let i = 0; i < 80; i++) { const n = '5013-KEO-T1-ZZ-DRG-INT-' + (10000 + i * 10); D[n] = { num: n, title: 'Drawing ' + i, rev: 'T0', cat: 'GENERAL', tower: 'T1', typo: '1BRA', ok: true, inMidp: true }; order.push(n); }
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, order: order, models: [], sets: [], history: [], changes: {}, setup: {}, rules: [], last: { file: 'MIDP.xlsx', date: '2026-12-01 10:00', count: 80 } }); });
  await page.click('.nb[data-k="register"]'); await page.waitForTimeout(600);
  const r = page.frame({ url: /register\.html/ });
  const K = i => '5013-KEO-T1-ZZ-DRG-INT-' + (10000 + i * 10), row = i => '#tbl tr[data-k="' + K(i) + '"] td:nth-child(4)';
  const sel = () => r.evaluate(() => Object.keys(ticked).map(k => +k.slice(-5)).sort((a, b) => a - b).join());
  await r.click(row(2));
  ok(await sel() == '10020' && await r.evaluate(() => /rsel/.test(document.querySelector('#tbl tr[data-k="5013-KEO-T1-ZZ-DRG-INT-10020"]').className) && $('tickBar').style.display == 'block'), 'click a row: just that one, highlighted, the bar shows (Set scope ▾...)');
  await r.click(row(5), { modifiers: ['Control'] }); await r.click(row(7), { modifiers: ['Control'] });
  ok(await sel() == '10020,10050,10070', 'Ctrl+click: adds rows');
  await r.click(row(5), { modifiers: ['Control'] }); ok(await sel() == '10020,10070', 'Ctrl+click a selected row: takes it off');
  await r.click(row(9)); ok(await sel() == '10090', 'click (no key): only that row again');
  await r.click(row(14), { modifiers: ['Shift'] }); ok(await sel() == '10090,10100,10110,10120,10130,10140', 'Shift+click: every row in between (6)');
  ok(await r.evaluate(() => { const s = window.getSelection(); return !s || !String(s); }), '... no text gets selected by Shift+click');
  await r.click(row(20), { modifiers: ['Control'] }); ok(await sel() == '10090,10100,10110,10120,10130,10140,10200', 'Ctrl+click adds one more');
  ok(await r.evaluate(() => !document.querySelector('#tbl td.tk, #tbl input[type=checkbox]')), 'no tick boxes in the list any more');
  ok(await r.evaluate(() => { const b = $('tickBar').getBoundingClientRect(), t = $('res').getBoundingClientRect(); return b.bottom <= t.top + 1 && /7 selected/.test($('tickBar').innerText); }), 'the bar sits in the line above the list (never over a row): "7 selected"');
  /* a scope for all of them, from the bar - and the list stays where it was */
  await r.evaluate(() => { $('res').scrollTop = 300; $('res').scrollLeft = 200; window.prompt = () => 'Interiors'; });
  const before = await r.evaluate(() => [$('res').scrollTop, $('res').scrollLeft]);
  await r.click('#bScope'); await r.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /New scope/.test(m.innerText)).click(); }); await page.waitForTimeout(150);
  ok(await r.evaluate(() => Object.keys(P.drawings).filter(k => P.drawings[k].scope == 'Interiors').length == 7), 'Set scope ▾ › New scope: all 7 selected rows get it');
  const after = await r.evaluate(() => [$('res').scrollTop, $('res').scrollLeft]);
  ok(after[0] == before[0] && after[1] == before[1] && before[0] > 0, 'the list stays where you were (up / down and sideways): ' + before + ' → ' + after);
  /* double-click edit keeps the place too */
  await r.evaluate(() => { edit([Object.keys(ticked)[0]]); }); await page.waitForTimeout(100);
  await r.evaluate(() => { $('res').scrollTop = 250; }); await r.evaluate(() => { const b = $('edOk') || document.querySelector('#ovEdit .btn.primary'); b.click(); }); await page.waitForTimeout(150);
  ok(await r.evaluate(() => $('res').scrollTop == 250), '... and after editing a row (double-click > OK)');
  await page.screenshot({ path: out + '/m_reg_select.png' });
  /* Esc, Ctrl+A */
  await r.evaluate(() => document.activeElement && document.activeElement.blur()); await r.press('#res', 'Escape'); ok(await sel() == '', 'Esc: nothing selected');
  await r.click('#bAllSh').catch(() => {}); await r.evaluate(() => { ticked = {}; paintTicks(); });
  await r.press('#res', 'Control+a'); ok(await r.evaluate(() => Object.keys(ticked).length == shown.length && shown.length == 80), 'Ctrl+A: every drawing shown');
  /* right-click a selected row: the menu acts on all of them */
  await r.click(row(3)); await r.click(row(4), { modifiers: ['Shift'] });
  await r.click(row(4), { button: 'right' }); ok(await r.evaluate(() => /Set Tower \/ Typology\.\.\. \(2\)/.test($('menu').innerText) && /Scope/.test($('menu').innerText)), 'right-click a selected row: the menu is for all selected (2)');
};
