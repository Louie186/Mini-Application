// Picking rows with click / Shift / Ctrl must not paint the text blue (Lew, .72) - Task manager, task list, Delegate, Transmittal, Find
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(700);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10'; window.confirm = () => true;
    const x = blank(); x.title = '30000 Series update'; x.due = '2026-12-14';
    for (let i = 0; i < 12; i++) x.subs.push({ title: '5013-KEO-T1-ZZ-SEC-INT-301' + (10 + i) + ' – UNIT TYPE 1 BR - Type A (Res.1) - SECTIONAL ELEVATIONS', grp: 'INT-2100' + (i % 4), status: 'To do' });
    addTask(x); window.__T = x.id; data.pnTask = x.id; data.view = 'tm'; save(); render(); });
  const selTxt = f => f.evaluate(() => String(window.getSelection()).length);
  await t.click('#tmList [data-ti="0"] .c2'); await t.click('#tmList [data-ti="6"] .c2', { modifiers: ['Shift'] });
  const n1 = await t.evaluate(() => Object.keys(TM.sel).length); ok(n1 >= 5, 'Task manager: click + Shift+click picks a range (' + n1 + ')');
  ok(await selTxt(t) == 0, 'Task manager: no text painted blue after Shift+click');
  await t.click('#tmList [data-ti="11"] .c2', { modifiers: ['Control'] });
  const n2 = await t.evaluate(() => Object.keys(TM.sel).length); ok(n2 == n1 + 1 && await selTxt(t) == 0, 'Ctrl+click adds one (' + n1 + ' → ' + n2 + '), still no text painted');
  // a drag across rows with the mouse must not select text either
  const a = await t.evaluate(() => { const r1 = document.querySelector('#tmList [data-ti="1"] .c2').getBoundingClientRect(), r2 = document.querySelector('#tmList [data-ti="4"] .c2').getBoundingClientRect(); return [r1.left + 20, r1.top + 8, r2.left + 200, r2.top + 8]; });
  const fb = await (await t.frameElement()).boundingBox();
  await page.mouse.move(fb.x + a[0], fb.y + a[1]); await page.mouse.down(); await page.mouse.move(fb.x + a[2], fb.y + a[3], { steps: 6 }); await page.mouse.up();
  const dt = await t.evaluate(() => String(window.getSelection()).slice(0, 80) + ' | ' + (window.getSelection().anchorNode && window.getSelection().anchorNode.parentNode.className)); ok(await selTxt(t) == 0, 'Task manager: dragging over rows paints no text ' + dt);
  // typing boxes still work like normal boxes
  await t.click('#tmList [data-ti="3"] .tqin'); await page.keyboard.press('Control+A'); await page.keyboard.type('2'); await page.keyboard.press('Enter');
  ok(await t.evaluate(() => byId(window.__T).subs[3].hrs == 2), 'the Time box can still be typed in (select + type 2)');
  // task list view
  await t.evaluate(() => { for (let i = 0; i < 4; i++) { const y = blank(); y.title = 'Task ' + i; addTask(y); } data.view = 'list'; save(); render(); });
  const rows = await t.$$('#main tr[data-i]');
  await rows[0].click({ position: { x: 200, y: 8 } }); await rows[3].click({ position: { x: 200, y: 8 }, modifiers: ['Shift'] });
  ok(await selTxt(t) == 0, 'Task list: Shift+click paints no text');
  // Delegate + Transmittal + Find have the guard too
  for (const k of ['delegate', 'transmittal', 'find']) {
    await page.click('.nb[data-k="' + k + '"]'); await page.waitForTimeout(600);
    const f = page.frame({ url: new RegExp(k + '\\.html') });
    ok(await f.evaluate(() => { const el = document.createElement('div'); return !!LT.noSelect; }), k + ': guard loaded');
  }
  await page.screenshot({ path: out + '/t132.png' });
};
