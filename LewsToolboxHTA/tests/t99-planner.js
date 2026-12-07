// Tasks: Plan by day - open / fold a day to see its drawings (Tower · Typology · Model), drag drawings to another day;
// 📅 Planner view: drawings on the left, a calendar on the right - drag one or many to a day, drag back = not planned; the report (text, Excel, page)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; for (let i = 0; i < 24; i++) { const n = '5013-KEO-T1-ZZ-SEC-INT-' + (30100 + i); D[n] = { num: n, title: 'UNIT TYPE ' + (i % 3 + 1) + ' BR - SECTIONAL ELEVATIONS', ok: true, tower: 'T1', typo: (i % 3 + 1) + 'BRA', model: '5013-KEO-ZZ-ZZ-BIM-INT-2100' + (i % 3) }; }
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] }); });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ }), fr = await (await t.frameElement()).boundingBox();
  await t.evaluate(() => { LT.today = () => '2026-12-07';
    const x = blank(); x.title = '30000 Series update'; x.project = 'Akala'; x.due = '2026-12-11'; addTask(x);
    for (let i = 0; i < 24; i++) { const n = '5013-KEO-T1-ZZ-SEC-INT-' + (30100 + i); x.subs.push({ code: x.code + '.' + (i + 1), title: n + ' - UNIT TYPE ' + (i % 3 + 1) + ' BR - SECTIONAL ELEVATIONS', dwg: n, who: 'Lew', status: i < 4 ? 'Done' : 'To do', refs: [] }); }
    save(); window.__id = x.id; data.view = 'all'; render(); });
  const drag = async (fromSel, toSel) => { const a = await t.evaluate(([f, to]) => { const r = document.querySelector(f).getBoundingClientRect(), b = document.querySelector(to).getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2, tx: b.left + Math.min(40, b.width / 2), ty: b.top + Math.min(14, b.height / 2) }; }, [fromSel, toSel]);
    await page.mouse.move(fr.x + a.x, fr.y + a.y); await page.mouse.down(); await page.mouse.move(fr.x + a.tx, fr.y + a.ty, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150); };
  // 1. the Plan by day window: open a day, drag a drawing to another day
  await t.evaluate(() => plOpen(data.tasks.find(k => k.id == window.__id), false)); await t.fill('#plPer', '5'); await t.evaluate(() => $('plPer').onkeyup());
  ok(await t.evaluate(() => PL.g.day['2026-12-07'].length == 5 && PL.g.finish == '2026-12-10'), 'Plan by day: 20 to go, 5 a day → Thu 10 Dec');
  await t.click('#plTbl [data-pltg="2026-12-07"]');
  ok(await t.evaluate(() => document.querySelectorAll('#plTbl tr.pldet .plit').length == 5 && /T1 · 2BRA · INT-21001/.test(document.querySelector('#plTbl .plit').innerText) && /30104/.test(document.querySelector('#plTbl .plit').innerText)), '▸ a day: its drawings below - number, description and T1 · 2BRA · INT-21001 in small text');
  await page.screenshot({ path: out + '/m_plan_day_open.png' });
  await t.click('#plTbl .plit >> nth=0'); await t.click('#plTbl .plit >> nth=1', { modifiers: ['Control'] });
  await drag('#plTbl .plit.sel', '#plTbl tr.plday[data-pday="2026-12-11"]');
  ok(await t.evaluate(() => PL.manual && PL.g.day['2026-12-11'].length == 2 && PL.g.day['2026-12-07'].length == 3 && PL.g.finish == '2026-12-11'), 'pick 2 (click, Ctrl+click) and drag them onto Fri 11 Dec: moved (by hand from now on)');
  ok(await t.evaluate(() => /moved by hand/.test($('plSum').innerText) && $('plRe').style.display == ''), '... the summary says "moved by hand"; ↺ Spread again is there');
  await t.click('#plOk');
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs[4].plan == '2026-12-11' && x.subs[5].plan == '2026-12-11' && x.subs[6].plan == '2026-12-07' && x.plan.manual; }), 'Keep this plan: the moved drawings keep their new day');
  await t.evaluate(() => plOpen(data.tasks.find(k => k.id == window.__id), false));
  ok(await t.evaluate(() => PL.manual && PL.g.day['2026-12-11'].length == 2), 'open it again: the kept plan as it was (moves included)');
  await t.click('#plCancel');
  // 2. the Planner view
  await t.evaluate(() => { data.view = 'plan'; data.pnTask = window.__id; data.pnShow = 'un'; render(); }); await page.waitForTimeout(150);
  ok(await t.evaluate(() => !!document.querySelector('.pnleft') && document.querySelectorAll('.pnd').length >= 10 && document.querySelectorAll('.pnd .pnc').length == 20 && document.querySelectorAll('.pnlist .plit').length == 0), '📅 Planner: drawings on the left (none unplanned), a calendar on the right with the 20 planned');
  ok(await t.evaluate(() => /20 to go|to go/.test(document.querySelector('.pnsum').innerText) && /today: 0 \/ 3/.test(document.querySelector('.pnsum').innerText) && /1 ahead/.test(document.querySelector('.pnsum').innerText)), 'the top line: items, done, to go, last planned day, today 0 / 3 - 1 ahead');
  // take two back off the plan, then drag them onto Tue 8 Dec
  await t.click('.pnd[data-pday="2026-12-10"] .pnc >> nth=0'); await t.click('.pnd[data-pday="2026-12-10"] .pnc >> nth=1', { modifiers: ['Control'] });
  await drag('.pnd[data-pday="2026-12-10"] .pnc.sel', '.pnleft');
  ok(await t.evaluate(() => document.querySelectorAll('.pnlist .plit').length == 2 && /2 not planned/.test(document.querySelector('.pnsum').innerText)), 'drag 2 back onto the left: not planned (2 not planned)');
  await t.click('.pnlist .plit >> nth=0'); await t.click('.pnlist .plit >> nth=1', { modifiers: ['Shift'] });
  await drag('.pnlist .plit.sel', '.pnd[data-pday="2026-12-08"]');
  ok(await t.evaluate(() => document.querySelectorAll('.pnd[data-pday="2026-12-08"] .pnc').length == 7 && !document.querySelectorAll('.pnlist .plit').length), 'pick both (Shift) and drag them onto Tue 8 Dec: 7 that day');
  ok(await t.evaluate(() => /T1 · 2BRA/.test(document.querySelector('.pnd[data-pday="2026-12-08"]').innerText)), 'each drawing in the calendar shows Tower · Typology · Model in small text');
  await page.screenshot({ path: out + '/m_planner.png' });
  await t.dblclick('.pnd[data-pday="2026-12-07"] .pnc >> nth=0');
  ok(await t.evaluate(() => /1✔/.test(document.querySelector('.pnd[data-pday="2026-12-07"] .pndh').innerText)), 'double-click a drawing: done (the day shows 3 · 1✔)');
  // 3. the report
  await t.evaluate(() => { window.__cp = ''; LT.copyText = s => { window.__cp = s; return true; }; window.__op = []; LT.open = p => window.__op.push(p); }); await t.click('#pnCopy');
  ok(await t.evaluate(() => /Target per day:/.test(window.__cp) && /Mon 7 Dec: 3 \(1 done\)/.test(window.__cp) && /Tue 8 Dec: 7/.test(window.__cp) && /24 items: 5 done/.test(window.__cp)), 'Copy report: where it stands + the target per day (for an email / Teams)');
  await t.click('#pnCsv'); await t.click('#pnHtml');
  const files = await page.evaluate(() => Object.keys(window.__mockFs.files).filter(k => /\\exports\\plan tl-/.test(k)).map(k => k + '|' + window.__mockFs.files[k].text.length));
  ok(files.some(f => /\.csv\|/.test(f)) && files.some(f => /\.html\|/.test(f)), 'Excel (CSV) and a Report page (HTML, print to PDF) saved in Exports and opened');
  const html = await page.evaluate(() => { const k = Object.keys(window.__mockFs.files).find(x => /\\exports\\plan tl-.*\.html$/.test(x)); return window.__mockFs.files[k].text; });
  require('fs').writeFileSync('/tmp/claude-0/plan-report.html', html);
  const pg = await page.context().newPage(); await pg.setViewportSize({ width: 1100, height: 800 }); await pg.goto('file:///tmp/claude-0/plan-report.html'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => /last planned day/.test(document.body.innerText) && document.querySelectorAll('tr').length >= 5), 'the report page: the numbers on top, a row per day with its drawings');
  await pg.screenshot({ path: out + '/m_plan_report.png' }); await pg.close();
  // every day the same size; a full day scrolls inside; no box left behind after a drop
  await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); for (let i = 6; i < 24; i++) if (x.subs[i].status != 'Done') x.subs[i].plan = '2026-12-09'; save(); render(); });
  ok(await t.evaluate(() => { const a = document.querySelector('.pnd[data-pday="2026-12-09"]'), b = document.querySelector('.pnd[data-pday="2026-12-10"]'), bx = a.querySelector('.pnbox'); return Math.abs(a.offsetHeight - b.offsetHeight) < 3 && bx.scrollHeight > bx.clientHeight + 20; }), 'a day with many drawings keeps the same size as the others - its list scrolls inside');
  await t.evaluate(() => { document.querySelector('.pnd[data-pday="2026-12-09"] .pnbox').scrollTop = 60; });
  await t.click('.pnd[data-pday="2026-12-09"] .pnc >> nth=10'); await drag('.pnd[data-pday="2026-12-09"] .pnc.sel', '.pnd[data-pday="2026-12-15"]');
  await page.mouse.move(fr.x + 700, fr.y + 500, { steps: 3 }); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('dgGhost').style.display == 'none' && !DRG && document.querySelectorAll('.pnd[data-pday="2026-12-15"] .pnc').length == 1 && document.querySelector('.pnd[data-pday="2026-12-09"] .pnbox').scrollTop > 0), 'after a drop and moving the mouse: no ⇵ box left on screen; the day keeps its scroll');
  await page.screenshot({ path: out + '/m_planner_scroll.png' });
};
