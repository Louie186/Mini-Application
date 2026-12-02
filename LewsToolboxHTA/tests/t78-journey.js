// Tasks: 🚆 Journey - one task's route through the tabs (Tasks, Register, Task folder, Delegate, Transmittal, Folder Check, milestone), with the history of each stop
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.evaluate(() => {
    LT.saveJson(LT.dataPath('delegate.json'), { tasks: [{ code: 'DL-007', title: 'Print 1BRA', subs: [], history: ['20 Nov 10:05  Created', '20 Nov 10:06  From Tasks TL-001: added DL-007', '25 Nov 09:12  Transmittal TR-031 made', '25 Nov 09:13  Sent to Client', '27 Nov 16:40  DL-007.2 sent back for changes: ceiling level', '28 Nov 11:00  DL-007.2: output added (2)'] }] }); });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const day = n => LT.iso(new Date(Date.now() + n * 864e5)), y = new Date().getFullYear();
    const mk = (title) => { const x = blank(); x.title = title; x.due = day(10); addTask(x); return x; };
    const a = mk('Issue T1 1BRA plans for IFC'), b = mk('Fix 1BRA RCP ceiling level'), c = mk('Coordination fixes'); linkTasks(c, a, ''); c.status = 'Done'; c.doneOn = y + '-11-21'; a.status = 'In progress';
    a.events = [{ at: y + '-11-18 09:00', text: 'Created from template: Print 1BRA set' }, { at: y + '-11-18 09:05', text: 'Checklist: 12 drawing(s) from the MIDP' }, { at: y + '-11-18 09:30', text: 'Due moved: 10 Dec' },
      { at: y + '-11-19 08:00', text: 'Task folder made: C:\\Tasks\\TL-001' }, { at: y + '-11-20 10:06', text: 'Delegated to Mark as DL-007 (TR-031)' }, { at: y + '-11-29 15:00', text: 'Checked a folder: 11 of 12 found' }];
    a.delegated = { code: 'DL-007', to: 'Mark' }; a.who = 'Lew'; b.from = a.id; b.status = 'Done'; b.doneOn = y + '-11-28';
    data.miles = [{ id: 'm1', name: 'IFC Tower 1', date: day(12) }]; a.ms = 'm1'; save(); render(); window.__a = a.id; window.__b = b.id; });
  await t.evaluate(() => journey(byId(window.__a))); await page.waitForTimeout(200);
  const st = await t.evaluate(() => [...document.querySelectorAll('#jyLine .jst')].map(s => s.className.match(/j-(\w+)/)[1] + ':' + s.querySelector('.jtab').innerText.toLowerCase() + ':' + s.querySelector('.jt').innerText));
  ok(st.length == 10, 'journey has 10 stops: ' + st.length);
  ok(/done:tasks:Created/.test(st[0]) && /register:Checklist/.test(st[1]) && /task folder:Folder made/.test(st[2]) && /delegate:Delegated/.test(st[3]), 'Created → Checklist (Register) → Task folder → Delegate');
  ok(/done:transmittal:Sent/.test(st[4]) && /warn:delegate:Sent back/.test(st[5]) && /delegate:Work came back/.test(st[6]), 'Delegate history joins in: Transmittal sent, sent back (red), work came back');
  ok(/now:folder check:Folder checked/.test(st[7]), 'the last thing that happened is "now" (gold): Folder Check');
  ok(/todo:milestone/.test(st[8]) && /todo:tasks:Finish/.test(st[9]), 'still to come (grey): the milestone, then Finish with the due date');
  ok(await t.evaluate(() => /Due moved/.test($('jyLine').querySelectorAll('.jst')[1].innerText) || JY.S[1].ev.length == 2), 'small things (Due moved) stay with the stop before');
  ok(await t.evaluate(() => /Folder checked/.test($('jyDet').innerText) && /11 of 12 found/.test($('jyDet').innerText)), 'opens on the current stop, its history underneath');
  ok(await t.evaluate(() => /Found while doing|Follow-up/.test($('jyDet').innerText) && /Fix 1BRA RCP/.test($('jyDet').innerText) && /Waits for/.test($('jyDet').innerText)), 'side branches: follow-up and waits for');
  await t.click('#jyLine .jst[data-jst="4"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => /TR-031/.test($('jyDet').innerText) && /Sent to Client/.test($('jyDet').innerText) && /Open in Transmittal/.test($('jyDet').innerText)), 'click a stop: what happened there + Open in Transmittal');
  await page.screenshot({ path: out + '/m_journey.png' });
  await t.evaluate(() => { window.__clip = ''; LT.copyText = x => { window.__clip = x; return true; }; }); await t.click('#jyCopy');
  ok(await t.evaluate(() => /Transmittal - Sent/.test(window.__clip) && /still to come/.test(window.__clip)), 'Copy as text');
  await t.click('#jyDet [data-jto]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => JY.t.id == window.__b || JY.t.id != window.__a), 'click a side branch: opens its journey');
  await t.click('#jyClose');
  await t.evaluate(() => edit(byId(window.__a))); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('eJy').style.display == ''), 'task window has a 🚆 Journey button'); await t.click('#eJy');
  ok(await t.evaluate(() => $('jy').style.display == 'block' && JY.t.id == window.__a), '... it opens the journey'); await t.click('#jyClose'); await t.click('#eCancel');
  await t.evaluate(() => edit(null)); ok(await t.evaluate(() => $('eJy').style.display == 'none'), 'not on a new task'); await t.click('#eCancel');
  ok(await t.evaluate(() => { var r = false, M = LT.menu; LT.menu = (x, y, m) => { r = m.some(i => i.label && /Journey/.test(i.label)); }; taskMenu(byId(window.__a), 10, 10); LT.menu = M; return r; }), 'right-click menu: Journey');
};
