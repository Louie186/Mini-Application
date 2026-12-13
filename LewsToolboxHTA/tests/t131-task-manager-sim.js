// Task manager - real-life simulation (Lew, .71): 108 drawings with long names, items done together (3 sections = 1h), plan by hours a day,
// squeeze to a date, bulk + single moves, drag, weekends, done items, speed, nothing lost or doubled
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(700);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10'; window.confirm = () => true;   // Thu
    const x = blank(); x.title = 'Sectional elevations - all unit types'; x.due = '2026-12-24';
    const add = (g, tw, n0, n, txt) => { for (let i = 0; i < n; i++) x.subs.push({ title: '5013-KEO-' + tw + '-ZZ-SEC-INT-' + (n0 + i) + ' – UNIT TYPE ' + txt + ' (Res.' + (i % 2 + 1) + ') - SECTIONAL ELEVATIONS', grp: g, status: 'To do' }); };
    add('4BRA', 'T1', 30430, 3, '4 BR - Type A'); add('4BRA', 'T2', 30450, 2, '4 BR - Type A'); add('4BRB', 'T1', 30460, 3, '4 BR - Type B');
    add('1BRA', 'T1', 30100, 40, '1 BR - Type A'); add('2BRA', 'T2', 30200, 60, '2 BR - Type A');
    addTask(x); window.__T = x.id; data.pnTask = x.id; data.view = 'tm'; save(); render(); });
  const T = () => t.evaluate(() => byId(window.__T));
  const sum = x => Math.round(x.subs.filter(s => s.status != 'Done').reduce((a, s) => a + (s.hrs != null ? +s.hrs : 1), 0) * 100) / 100;
  ok((await T()).subs.length == 108, '108 drawings in 4 groups');
  // speed
  const ms = await t.evaluate(() => { const a = Date.now(); for (let i = 0; i < 5; i++) render(); return (Date.now() - a) / 5; });
  ok(ms < 400, 'redraw with 108 items: ' + Math.round(ms) + ' ms (< 400)');
  ok(await t.evaluate(() => { const l = $('tmList'); const c = document.querySelector('#tmList .tqr .c2'); return c.scrollWidth > c.clientWidth && getComputedStyle(c).textOverflow == 'ellipsis' && document.querySelector('.tq1').getBoundingClientRect().bottom <= document.querySelector('.tqov').getBoundingClientRect().top; }), 'long drawing names cut with "…" (full name on hover); the list sits above the Overview and day cards (.75)');
  // Lew's example: the 3 T1 sections of 4BRA together = 1h
  const idx = await t.evaluate(() => { const y = byId(window.__T); return [0, 1, 2]; });
  await t.click('#tmList [data-ti="0"] .c2'); await t.click('#tmList [data-ti="2"] .c2', { modifiers: ['Shift'] });
  await t.evaluate(() => window.prompt = () => '1'); await t.click('#tmTimeB').then(() => t.click('#tmTog'));
  let x = await T();
  ok(x.subs.slice(0, 3).every(s => Math.abs(s.hrs - 1 / 3) < 0.001 && s.tog && s.tog.h == 1 && s.tog.n == 3), '3 picked → ∑ Together… 1h → 20m each (shared out)');
  ok(Math.abs(x.subs.slice(0, 3).reduce((a, s) => a + s.hrs, 0) - 1) < 0.001, 'the 3 shares add up to exactly 1h');
  ok(await t.evaluate(() => /20m/.test(LT.$ ? '' : '') || fmtH(1 / 3) == '20m' && fmtH(0.5) == '30m' && fmtH(1.5) == '1.5h' && fmtH(0.25) == '15m'), 'times read 20m / 30m / 15m / 1.5h');
  ok(await t.evaluate(() => /4BRA · 0\/5 done · 3h left/.test([...document.querySelectorAll('#tmList .tqg')].map(g => g.innerText).join(' | '))), 'group 4BRA: 1h (3 together) + 2 × 1h = 3h left');
  // the other groups: 1BRA 2 at a time = 1h (pairs), 2BRA = 30m each, 4BRB = L
  await t.evaluate(() => { const y = byId(window.__T); for (let i = 8; i < 48; i += 2) { TM.sel = {}; TM.sel[i] = 1; TM.sel[i + 1] = 1; window.prompt = () => '1'; $('tmTog').click(); } TM.sel = {}; for (let i = 48; i < 108; i++) TM.sel[i] = 1; tmPaint(); });
  await t.click('#tmTimeB').then(() => t.click('.tmsz[data-sz="S"]')); await t.evaluate(() => { TM.sel = { 5: 1, 6: 1, 7: 1 }; }); await t.click('#tmTimeB').then(() => t.click('.tmsz[data-sz="L"]'));
  x = await T(); const total = sum(x);
  ok(total == 1 + 2 + 9 + 20 + 30, 'total work: 4BRA 3h + 4BRB 9h + 1BRA 20h + 2BRA 30h = 62h (' + total + ')');
  // plan at 6h a day
  await t.fill('#tmHpd', '6'); await t.dispatchEvent('#tmHpd', 'change'); await t.click('#tmPlanE'); x = await T();
  const work = d => { const k = new Date(d + 'T12:00:00').getDay(); return k > 0 && k < 6; };
  const load = {}; x.subs.forEach(s => { load[s.plan] = (load[s.plan] || 0) + (s.hrs != null ? +s.hrs : 1); });
  const days = Object.keys(load).sort();
  ok(x.subs.every(s => s.plan), 'Plan: every one of the 108 items has a day');
  ok(days.every(work), 'no item on a Saturday or Sunday (' + days.join(' ') + ')');
  ok(days.every(d => load[d] <= 6.01 || x.subs.filter(s => s.plan == d).length == 1), 'no day over 6h (' + days.map(d => d.slice(8) + ':' + Math.round(load[d] * 100) / 100).join(' ') + ')');
  const est = await t.evaluate(() => $('tmEst').innerText.replace(/\s+/g, ' '));
  ok(new RegExp('Done ' + (await t.evaluate(d => LT.fmtDate(d), days[days.length - 1]))).test(est), 'the estimate = the last planned day (' + est + ')');
  ok(Math.abs(days.reduce((a, d) => a + load[d], 0) - 62) < 0.01, 'nothing lost or doubled: the days add up to 62h');
  ok(days.slice(0, -1).every(d => load[d] >= 4.99), 'days are filled (≥ 5h each, apart from the last)');
  // squeeze to Fri 18 Dec (7 work days → 62/7 = 8.9h)
  await t.fill('#tmDue', '18/12/2026'); await t.dispatchEvent('#tmDue', 'change');
  const sq = await t.evaluate(() => $('tmSq').innerText.replace(/\s+/g, ' '));
  ok(/Needs 8\.9h a day/.test(sq) && /7 work days/.test(sq) && /more than your 6h/.test(sq), 'squeeze to Fri 18 Dec → "Needs 8.9h a day · 7 work days · more than your 6h" (' + sq + ')');
  await t.click('#tmPlanQ'); x = await T(); const l2 = {}; x.subs.forEach(s => { l2[s.plan] = (l2[s.plan] || 0) + (s.hrs != null ? +s.hrs : 1); });
  ok(x.subs.every(s => s.plan && s.plan <= '2026-12-18'), 'Spread to fit: all 108 on or before Fri 18 Dec');
  ok(Object.keys(l2).every(d => l2[d] <= 8.9 + 1.5 + 0.01) && Math.max(...Object.values(l2)) - Math.min(...Object.values(l2)) <= 3.01, 'and the days are even: none more than 8.9h + half a big item, no big gaps (' + Object.keys(l2).sort().map(d => d.slice(8) + ':' + Math.round(l2[d] * 100) / 100).join(' ') + ')');
  // impossible: finish today
  await t.fill('#tmDue', '10/12/2026'); await t.dispatchEvent('#tmDue', 'change');
  ok(await t.evaluate(() => /Needs 62h a day/.test($('tmSq').innerText) && /bad/.test($('tmSq').className)), 'finish by today → "Needs 62h a day" in red (it tells you it can\'t be done)');
  await t.fill('#tmDue', '09/12/2026'); await t.dispatchEvent('#tmDue', 'change');
  ok(await t.evaluate(() => /That date has gone/.test($('tmSq').innerText) && $('tmPlanQ').disabled), 'a date that has gone → "That date has gone", button off');
  await t.fill('#tmDue', '24/12/2026'); await t.dispatchEvent('#tmDue', 'change');
  // bulk: all 2BRA (60) to Mon 21 Dec by clicking a day
  await t.evaluate(() => { TM.sel = {}; for (let i = 48; i < 108; i++) TM.sel[i] = 1; tmPaint(); });
  await t.click('.tmday[data-tday="2026-12-21"] .tmdh'); x = await T();
  ok(x.subs.slice(48).every(s => s.plan == '2026-12-21'), 'bulk: 60 picked → click Mon 21 Dec → all 60 moved');
  ok(await t.evaluate(() => /60/.test(document.querySelector('.tmov[data-tday="2026-12-21"]').innerText) && /bad/.test(document.querySelector('.tmov[data-tday="2026-12-21"]').innerHTML)), 'the Overview day shows 60 items and its hours in red (30h/6h) (.75)');
  await t.click('#tmMoveB').then(() => t.click('#tmUndo')); x = await T(); ok(x.subs.slice(48).every(s => s.plan != '2026-12-21'), 'Undo → the 60 go back');
  // one item: drag a chip from a day onto another day
  const src = await t.evaluate(() => { const c = document.querySelector('.tmday[data-tday="2026-12-11"] .tmdi'); return c ? +c.getAttribute('data-ti') : -1; });
  const a = await t.evaluate(() => { document.querySelector('.tqdays').scrollTop = 0; const r = document.querySelector('.tmday[data-tday="2026-12-11"] .tmdi').getBoundingClientRect(), d = document.querySelector('.tmday[data-tday="2026-12-16"]').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2, d.left + 40, d.top + 40]; });
  const fb = await (await page.$('#f_tracker')).boundingBox();
  await t.evaluate(() => { TM.sel = {}; tmPaint(); });
  await page.mouse.move(fb.x + a[0], fb.y + a[1]); await page.mouse.down(); await page.mouse.move(fb.x + a[2], fb.y + a[3], { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  x = await T(); ok(src >= 0 && x.subs[src].plan == '2026-12-16' && x.subs.filter(s => s.plan == '2026-12-16').length > 1, 'one item: drag it from Fri 11 onto Wed 16 Dec → moved, the rest stay');
  // next work day over the weekend for a bulk pick
  await t.evaluate(() => { const y = byId(window.__T); TM.sel = {}; y.subs.forEach((s, i) => { if (s.plan == '2026-12-11') TM.sel[i] = 1; }); tmPaint(); });
  const nFri = await t.evaluate(() => keys(TM.sel).length); await t.click('#tmMoveB').then(() => t.click('#tmNext')); x = await T();
  ok(nFri > 0 && x.subs.filter(s => s.plan == '2026-12-11').length == 0, '→ Next work day: the ' + nFri + ' Friday items go to Monday (weekend skipped)');
  // done items: hours left + estimate drop
  const before = await t.evaluate(() => tmOpenH(byId(window.__T)));
  await t.evaluate(() => { TM.sel = {}; for (let i = 8; i < 28; i++) TM.sel[i] = 1; tmDoneToggle(byId(window.__T)); });
  const after = await t.evaluate(() => tmOpenH(byId(window.__T)));
  ok(Math.abs(before - after - 10) < 0.01, '20 done (10 pairs × 30m = 10h) → work left drops by 10h (' + before + ' → ' + after + ')');
  // a time typed by hand ends the "together" share for that item only
  await t.fill('.tqin[data-hi="0"]', '0.5'); await t.dispatchEvent('.tqin[data-hi="0"]', 'change'); x = await T();
  ok(x.subs[0].hrs == 0.5 && !x.subs[0].tog && x.subs[1].tog, 'typing a time on 1 of the 3 → only that one changes');
  await page.screenshot({ path: out + '/t131-sim.png' });
};
