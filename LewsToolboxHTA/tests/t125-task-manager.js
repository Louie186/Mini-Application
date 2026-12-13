// Task manager (2026.12.70, simpler): 1 time for each item (type it, or S/M/L on picked rows) · 2 when will it finish (estimate from hours a day,
// or squeeze to a date) · 3 move items to a day (bulk / one: click a day, next work day, to a date, no day, drag) + Undo
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1900, height: 1000 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(700);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10'; window.confirm = () => true;   // Thu
    const x = blank(); x.title = 'Update wall types'; x.due = '2026-12-16';
    [['ARC-T1', 'W01 Brick', 1], ['ARC-T1', 'W02 Block', 2], ['ARC-T1', 'W03 Curtain wall', 3], ['ARC-T1', 'W04 Partition', null], ['ARC-T2', 'W05 Glass', 1.5], ['ARC-T2', 'W06 Fire wall', 2]].forEach(r => { const s = { title: r[1], grp: r[0], status: 'To do' }; if (r[2] != null) s.hrs = r[2]; x.subs.push(s); });
    addTask(x); window.__T = x.id; data.pnTask = x.id; data.view = 'tm'; save(); render(); });
  const T = () => t.evaluate(() => byId(window.__T));
  ok(await t.evaluate(() => document.querySelectorAll('.tqcard').length >= 2 && /All items/.test(document.querySelector('.tq1').innerText) && /When will it finish/.test(document.querySelector('.tq2').innerText) && /Overview/.test(document.querySelector('.tqov').innerText) && /Plan the days/.test(document.querySelector('.tq3').innerText)), 'panels: 1 All items · 2 Overview · 3 Plan the days + the When will it finish strip (.75)');
  ok(await t.evaluate(() => document.querySelectorAll('#tmList .tqg').length == 2 && document.querySelectorAll('#tmList .tqr').length == 6), 'items listed under their groups (ARC-T1, ARC-T2)');
  ok(await t.evaluate(() => /1 without a time \(counted as 1h\)/.test(document.querySelector('.tqfoot').innerText)), 'footer: 1 without a time (counted as 1h)');
  // 1 - time: type in the box
  await t.fill('.tqin[data-hi="3"]', '2.5'); await t.dispatchEvent('.tqin[data-hi="3"]', 'change'); await page.waitForTimeout(100);
  ok((await T()).subs[3].hrs == 2.5, 'type 2.5 in the Time box → W04 = 2.5 h');
  // S / M / L for picked rows
  await t.click('#tmList [data-ti="0"] .c2'); await t.click('#tmList [data-ti="1"] .c2', { modifiers: ['Shift'] });
  ok(await t.evaluate(() => keys(TM.sel).length == 2 && $('tmN').innerText == '2'), 'click + Shift+click = 2 picked');
  await t.click('#tmTimeB').then(() => t.click('.tmsz[data-sz="L"]')); let x = await T();
  ok(x.subs[0].hrs == 3 && x.subs[1].hrs == 3, 'L on the 2 picked → 3 h each');
  await t.evaluate(() => { TM.sel = { 0: 1 }; window.prompt = () => '1'; }); await t.click('#tmTimeB').then(() => t.click('.tmsz[data-sz="?"]')); x = await T();
  ok(x.subs[0].hrs == 1, 'Hours… on 1 picked → 1 h');
  // 2 - estimate
  ok(await t.evaluate(() => /Type your hours a day/.test($('tmEst').innerText) && $('tmPlanE').disabled), 'no hours a day yet → "Type your hours a day", Plan disabled');
  await t.fill('#tmHpd', '4'); await t.dispatchEvent('#tmHpd', 'change'); await page.waitForTimeout(100);
  const est = await t.evaluate(() => $('tmEst').innerText.replace(/\s+/g, ' '));
  ok(/Done Tue 15 Dec/.test(est) && /in time/.test(est), 'hours a day 4 (13 h left) → "Done Tue 15 Dec · in time" (' + est + ')');
  await t.click('#tmPlanE'); x = await T();
  ok(x.subs.every(s => s.plan) && x.subs[5].plan == '2026-12-15' && x.planUndo && x.planUndo.n == 6, 'Plan the days like this → every item on a day, the last on Tue 15 Dec, Undo kept');
  ok(await t.evaluate(() => { const d = document.querySelector('.tmday[data-tday="2026-12-10"]'); return d && /4h\/4h/.test(d.innerText); }), 'day boxes show hours / my hours (Thu 4h/4h)');
  // squeeze
  await t.fill('#tmDue', '14/12/2026'); await t.dispatchEvent('#tmDue', 'change'); await page.waitForTimeout(100);
  const sq = await t.evaluate(() => $('tmSq').innerText.replace(/\s+/g, ' '));
  ok(/Needs 4\.4h a day/.test(sq) && /3 work days/.test(sq) && /more than your 4h/.test(sq) && await t.evaluate(() => /bad/.test($('tmSq').className)), 'finish by Mon 14 Dec → "Needs 4.4h a day · 3 work days · more than your 4h" in red (' + sq + ')');
  ok(await t.evaluate(() => /after the due date/.test($('tmEst').innerText)), 'the estimate now says "after the due date"');
  await t.click('#tmPlanQ'); x = await T();
  ok(x.subs.every(s => s.plan && s.plan <= '2026-12-14'), 'Spread the items to fit → every item on or before Mon 14 Dec');
  // 3 - move: click a day
  await t.evaluate(() => { TM.sel = { 4: 1, 5: 1 }; tmPaint(); });
  await t.click('.tmday[data-tday="2026-12-17"] .tmdh'); x = await T();
  ok(x.subs[4].plan == '2026-12-17' && x.subs[5].plan == '2026-12-17', 'pick 2, click Thu 17 Dec → both moved there');
  await t.click('#tmMoveB').then(() => t.click('#tmUndo')); x = await T();
  ok(x.subs[4].plan != '2026-12-17' && x.subs[5].plan != '2026-12-17', 'Undo → back on their old days');
  // next work day (Fri → Mon)
  await t.evaluate(() => { var y = byId(window.__T); y.subs[2].plan = '2026-12-11'; save(); TM.sel = { 2: 1 }; render(); });
  await t.click('#tmMoveB').then(() => t.click('#tmNext')); x = await T(); ok(x.subs[2].plan == '2026-12-14', '→ Next work day: Fri 11 → Mon 14 Dec (skips the weekend)');
  await t.evaluate(() => { TM.sel = { 2: 1 }; window.prompt = () => '18/12/2026'; }); await t.click('#tmMoveB').then(() => t.click('#tmDate')); x = await T();
  ok(x.subs[2].plan == '2026-12-18', 'To a date… 18/12/2026 → Fri 18 Dec');
  await t.evaluate(() => { TM.sel = { 2: 1 }; }); await t.click('#tmMoveB').then(() => t.click('#tmUnplan')); x = await T(); ok(!x.subs[2].plan, '× No day → taken off its day');
  // drag one item onto a day
  const a = await t.evaluate(() => { const r = document.querySelector('#tmList [data-ti="1"] .c2').getBoundingClientRect(), d = document.querySelector('.tmday[data-tday="2026-12-21"]').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2, d.left + 40, d.top + 30]; });
  const fb = await (await page.$('#f_tracker')).boundingBox();
  await t.evaluate(() => { TM.sel = {}; tmPaint(); });
  await page.mouse.move(fb.x + a[0], fb.y + a[1]); await page.mouse.down(); await page.mouse.move(fb.x + a[2], fb.y + a[3], { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  x = await T(); ok(x.subs[1].plan == '2026-12-21', 'drag W02 onto Mon 21 Dec → moved there');
  // keys
  await t.evaluate(() => document.body.focus()); await page.keyboard.press('Control+a');
  ok(await t.evaluate(() => keys(TM.sel).length == 6), 'Ctrl+A = all 6 picked'); await page.keyboard.press('Escape'); ok(await t.evaluate(() => keys(TM.sel).length == 0), 'Esc = none');
  await t.evaluate(() => { TM.sel = { 0: 1 }; tmPaint(); }); await page.keyboard.press('Space'); x = await T(); ok(x.subs[0].status == 'Done', 'Space = done');
  // + Items
  await t.evaluate(() => window.prompt = () => 'ARC-T2 ; W07 Cladding ; 2\nW08 Shaft wall'); await t.click('#tmMore'); await t.click('#tmAdd'); x = await T();
  ok(x.subs.length == 8 && x.subs[6].grp == 'ARC-T2' && x.subs[6].hrs == 2 && x.subs[7].title == 'W08 Shaft wall', '+ Items… adds pasted lines (group ; item ; hours)');
  // late items
  await t.evaluate(() => { var y = byId(window.__T); y.subs[7].plan = '2026-12-08'; save(); render(); });
  ok(await t.evaluate(() => !!$('tmLate') && !!document.querySelector('.tmday.late')), 'a late item → "Move what\'s left" button + a Late box');
  await page.screenshot({ path: out + '/t125-task-manager.png' });
};
