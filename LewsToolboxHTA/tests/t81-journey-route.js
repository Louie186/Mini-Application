// Journey step 3: plan the route (stops not reached show grey), a template keeps the route (or the route the task took), the close-out pack gets a Journey.html page
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const a = blank(); a.title = 'Print 1BRA set'; a.due = LT.iso(new Date(Date.now() + 9 * 864e5)); addTask(a); a.events = [{ at: '2026-11-18 09:00', text: 'Created' }, { at: '2026-11-18 09:05', text: 'Checklist: 3 drawing(s) from the MIDP' }]; save(); window.__a = a.id; journey(a); });
  ok(await t.evaluate(() => JY.S.map(s => s.k).join() == 'new,ck,end'), 'no plan: Created, Checklist, Finish');
  await t.click('#jyPlan'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('jyRoute').style.display == 'block' && $('jyRoute').querySelectorAll('[data-jr]').length == 6), 'Plan the route: 6 stops to tick');
  for (const k of ['ck', 'dg', 'tr', 'chk']) await t.check('[data-jr="' + k + '"]');
  await page.screenshot({ path: out + '/m_journey_plan.png' });
  await t.click('#jrOk'); await page.waitForTimeout(100);
  const st = await t.evaluate(() => JY.S.map(s => s.k + ':' + s.st).join());
  ok(st == 'new:done,ck:now,dg:todo,tr:todo,chk:todo,end:todo', 'planned stops not reached show grey, in order, before Finish: ' + st);
  ok(await t.evaluate(() => /planned/.test($('jyLine').querySelectorAll('.jst')[2].innerText) && /Route planned: Checklist . Delegated . Sent . Folder checked/.test(byId(window.__a).events.map(e => e.text).join('|'))), 'shows "planned"; noted on the timeline');
  await page.screenshot({ path: out + '/m_journey_route.png' }); await t.click('#jyClose');
  /* a template keeps the route */
  await t.evaluate(() => { window.prompt = () => 'Print set'; saveTemplate(byId(window.__a)); $('dlg').style.display = 'none'; });
  ok(await t.evaluate(() => data.templates.find(x => x.name == 'Print set').route.join() == 'ck,dg,tr,chk'), 'Save as template: the template keeps the route');
  await t.evaluate(() => { fromTemplate(data.templates.find(x => x.name == 'Print set')); });
  ok(await t.evaluate(() => (work.route || []).join() == 'ck,dg,tr,chk'), 'a task from the template gets the route');
  await t.click('#eCancel');
  /* no plan: a template takes the route the task actually took */
  await t.evaluate(() => { const b = blank(); b.title = 'Done one'; addTask(b); b.events = [{ at: '2026-11-01 09:00', text: 'Created' }, { at: '2026-11-02 09:00', text: 'Task folder made: C:\\T' }, { at: '2026-11-03 09:00', text: 'Delegated to Ann as DL-001' }, { at: '2026-11-04 09:00', text: 'Checked a folder: 2 of 2 found' }]; save(); window.__b = b.id;
    window.prompt = () => 'Taken'; saveTemplate(b); $('dlg').style.display = 'none'; });
  ok(await t.evaluate(() => data.templates.find(x => x.name == 'Taken').route.join() == 'tf,dg,chk'), 'no plan: the template keeps the route the task took (Task folder, Delegate, Folder Check)');
  /* close-out pack: Journey.html */
  await page.evaluate(() => { LT.mkdirs('C:\\Tasks\\TL-001\\Output'); });
  await t.evaluate(() => { const a = byId(window.__a); a.folder = 'C:\\Tasks\\TL-001'; save(); window.__r = closeOut(a); });
  const j = await t.evaluate(() => { const f = window.__r.folder + '\\Journey.html'; return LT.fso.FileExists(f) ? LT.readText(f) : ''; });
  ok(/<h1>Journey &ndash; TL-001 Print 1BRA set/.test(j) && /Checklist: 3 drawing\(s\) from the MIDP/.test(j) && /still to come/.test(j), 'close-out pack: Journey.html with the line and each stop\'s history');
  ok(!/<script/i.test(j) && !/javascript:/i.test(j), '... a plain page: no scripts');
};
