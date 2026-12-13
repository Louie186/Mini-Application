// Task manager 3 panels (Lew, .75): 1 all items (min 10 rows, drag the bottom edge; a column's width never changes the others)
// 2 Overview (Start / Finish by editable, work days incl. weekends, weekend marked, ▶ Start ⚑ Finish, status colours, click = show on the right)
// 3 Plan the days (1 / 3 / 5 big day cards, Back / Today / Next, drag items onto a card). 100 items.
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(700);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-13'; window.todayD = () => new Date(2026, 11, 13); window.confirm = () => true;
    const x = blank(); x.title = 'Update wall types'; x.due = '2026-12-18';
    const days = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
    for (let i = 0; i < 100; i++) { const d = (i % 9 < 4) ? days[(i * 3) % 8] : (i < 24 ? days[i % 8] : ''); const s = { title: 'W' + String(i + 1).padStart(3, '0') + ' Wall type with a long name for the layout - Level ' + (i % 7), grp: ['ARC-T1', 'ARC-T2', 'STR', 'MEP'][Math.floor(i / 25)], hrs: [0.5, 1, 1.5][i % 3], status: d && d < '2026-12-13' && i % 9 ? 'Done' : (d == '2026-12-14' && i % 3 == 0 ? 'In progress' : 'To do') }; if (d) s.plan = d; x.subs.push(s); }
    addTask(x); x.plan = { start: '2026-12-09', hpd: 6 }; window.__T = x.id; data.pnTask = x.id; data.view = 'tm'; delete data.tmFoc; delete data.tmH; delete data.tmCw; save(); render(); });
  const T = () => t.evaluate(() => byId(window.__T));
  const fr = await (await t.frameElement()).boundingBox();
  // panel 1
  const p1 = await t.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { h: r('.tq1').height, rows: [...document.querySelectorAll('#tmList .tqr')].filter(e => { const b = e.getBoundingClientRect(), l = r('#tmList'); return b.top >= l.top - 1 && b.bottom <= l.bottom + 1; }).length, b1: r('.tq1').bottom, t1: r('.tq1').top, t2: r('.tqov').top, l1: r('.tq1').left, l2: r('.tqov').left, t3: r('.tq3').top, x3: r('.tq3').left, r1: r('.tq1').right }; });
  ok(p1.rows >= 10, 'panel 1 shows at least 10 items (' + p1.rows + ')');
  ok(p1.b1 <= p1.t2 && Math.abs(p1.l1 - p1.l2) < 2 && Math.abs(p1.t1 - p1.t3) < 2 && p1.x3 > p1.r1, 'layout like Lew\'s snap: 1 items top-left, 2 Overview under it, 3 day cards full height on the right');
  const g = await t.evaluate(() => { const r = document.getElementById('tmHg').getBoundingClientRect(); return { x: r.left + 200, y: r.top + r.height / 2 }; });
  await page.mouse.move(fr.x + g.x, fr.y + g.y); await page.mouse.down(); await page.mouse.move(fr.x + g.x, fr.y + g.y - 200, { steps: 5 }); await page.mouse.up();
  ok(await t.evaluate(() => Math.round(document.querySelector('.tq1').getBoundingClientRect().height) >= TQMIN - 1), 'drag the bottom edge up → never smaller than 10 rows');
  await page.mouse.move(fr.x + g.x, fr.y + g.y); await page.mouse.down(); await page.mouse.move(fr.x + g.x, fr.y + g.y + 120, { steps: 5 }); await page.mouse.up();
  ok(await t.evaluate(() => +data.tmH > TQMIN + 60), 'drag it down → taller, remembered (' + await t.evaluate(() => data.tmH) + 'px)');
  await t.evaluate(() => { delete data.tmH; save(); render(); });
  // column widths: one column changes, the others stay
  const w0 = await t.evaluate(() => ['c2', 'c3', 'c4', 'c5', 'c6'].map(c => Math.round(document.querySelector('#tmList .tqr .' + c).getBoundingClientRect().width)));
  const gr = await t.evaluate(() => { const r = document.querySelector('.tqgr[data-cw="c3"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(fr.x + gr.x, fr.y + gr.y); await page.mouse.down(); await page.mouse.move(fr.x + gr.x + 80, fr.y + gr.y, { steps: 5 }); await page.mouse.up();
  const w1 = await t.evaluate(() => ['c2', 'c3', 'c4', 'c5', 'c6'].map(c => Math.round(document.querySelector('#tmList .tqr .' + c).getBoundingClientRect().width)));
  ok(w1[1] >= w0[1] + 70 && w1[0] == w0[0] && w1[2] == w0[2] && w1[3] == w0[3] && w1[4] == w0[4], 'Group column wider, Item / Time / Day / Status keep their width (' + w0 + ' → ' + w1 + ')');
  ok(await t.evaluate(() => { const h = document.querySelector('#tmHead .c4').getBoundingClientRect(), r = document.querySelector('#tmList .tqr .c4').getBoundingClientRect(); return Math.abs(h.left - r.left) < 2; }), 'headings stay over their columns');
  ok(await t.evaluate(() => document.querySelectorAll('#tmList .tmst.s-done').length > 0 && document.querySelectorAll('#tmList .tmst.s-late').length > 0 && document.querySelectorAll('#tmList .tmst.s-prog').length > 0), 'Status column colour-coded (Done / In progress / Late / To do)');
  // overview
  ok(await t.evaluate(() => /Start/.test(document.querySelector('.tmov[data-tday="2026-12-09"]').innerText) && /Finish/.test(document.querySelector('.tmov[data-tday="2026-12-18"]').innerText)), '▶ Start on Wed 9 Dec, ⚑ Finish on Fri 18 Dec');
  ok(await t.evaluate(() => /\boff\b/.test(document.querySelector('.tmov[data-tday="2026-12-12"]').className) && /Weekend/.test(document.querySelector('.tmov[data-tday="2026-12-12"]').innerText)), 'weekend marked "Weekend" (striped)');
  ok(await t.evaluate(() => document.querySelectorAll('.tmov[data-tday="2026-12-10"] .tmsb i').length >= 1), 'each day has a status colour bar');
  await t.fill('#tmStart', '14/12/2026'); await t.dispatchEvent('#tmStart', 'change');
  await t.fill('#tmDue', '22/12/2026'); await t.dispatchEvent('#tmDue', 'change');
  let x = await T(); ok(x.plan.start == '2026-12-14' && x.due == '2026-12-22', 'Start and Finish by typed in the Overview');
  ok(await t.evaluate(() => /Finish/.test(document.querySelector('.tmov[data-tday="2026-12-22"]').innerText)), '⚑ Finish moves to 22 Dec');
  await t.click('#tmWd [data-wd="6"]'); x = await T();
  ok(x.plan.days[6] === true && !/\boff\b/.test(await t.evaluate(() => document.querySelector('.tmov[data-tday="2026-12-19"]').className)), 'click S = Saturday becomes a work day');
  await t.click('#tmWd [data-wd="6"]');
  // panel 3
  ok(await t.evaluate(() => document.querySelectorAll('.tmfc').length == 3 && document.querySelector('.tmfc').getAttribute('data-tday') == '2026-12-14'), '3 big day cards from Mon 14 Dec');
  ok(await t.evaluate(() => [...document.querySelectorAll('.tmfc .tmit')].every(e => e.scrollWidth <= e.clientWidth + 1)), 'item names on the cards wrap - fully readable');
  await t.click('#tmFn [data-fn="5"]'); ok(await t.evaluate(() => document.querySelectorAll('.tmfc').length == 5), '5 days view');
  await t.click('#tmFn [data-fn="3"]'); await t.click('#tmFf');
  ok(await t.evaluate(() => document.querySelector('.tmfc').getAttribute('data-tday') == '2026-12-17'), 'Next › = the next 3 work days (Thu 17, skips the weekend)');
  await t.click('.tmov[data-tday="2026-12-15"]');
  ok(await t.evaluate(() => document.querySelectorAll('.tmfc').length == 1 && document.querySelector('.tmfc').getAttribute('data-tday') == '2026-12-15' && /foc/.test(document.querySelector('.tmov[data-tday="2026-12-15"]').className)), 'nothing picked: click a day in the Overview = only that day on the right (outlined)');
  await t.click('#tmSdx'); ok(await t.evaluate(() => document.querySelectorAll('.tmfc').length == 3 && document.querySelector('.tmfc').getAttribute('data-tday') == '2026-12-15'), '"show 3 days" = back to 3 cards from that day');
  // drag an unplanned item from the list onto a day card
  const k = await t.evaluate(() => { const x = byId(window.__T); for (let i = 0; i < x.subs.length; i++) if (!x.subs[i].plan) return i; });
  await t.evaluate(k => { data.tmShow = 'un'; save(); render(); }, k);
  const a = await t.evaluate(k => { const r = document.querySelector('#tmList [data-ti="' + k + '"] .c2').getBoundingClientRect(), d = document.querySelector('.tmfc[data-tday="2026-12-16"]').getBoundingClientRect(); return { x: r.left + 30, y: r.top + 8, dx: d.left + d.width / 2, dy: d.top + 60 }; }, k);
  await page.mouse.move(fr.x + a.x, fr.y + a.y); await page.mouse.down(); await page.mouse.move(fr.x + a.dx, fr.y + a.dy, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(400);
  x = await T(); ok(x.subs[k].plan == '2026-12-16', 'drag an item from the list onto Wed 16 Dec card → planned there');
  ok(await t.evaluate(k => !!document.querySelector('.tmfc[data-tday="2026-12-16"] .tmic[data-ti="' + k + '"]'), k), '... and it shows on that card');
  await t.click('#tmMoveB').then(() => t.click('#tmUndo')); x = await T(); ok(!x.subs[k].plan, 'Undo puts it back');
  await t.evaluate(() => { data.tmShow = 'all'; save(); render(); });
  await page.screenshot({ path: out + '/t135-tm3.png' });
};
