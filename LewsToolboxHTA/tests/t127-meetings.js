// Tasks › 📝 Meetings: notes with ACTION / DECISION / INFO markers read with fixed rules, a check table (amber = check it), row picking,
// nothing made until "Create N tasks"; each task remembers its meeting + line; Decisions -> Project Diary; Actions from the last meeting
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10'; window.confirm = () => true;   // Thu
    LT.saveJson(LT.dataPath('delegate.json'), { groups: [{ name: 'BIM team', lead: 'Lew', members: ['Sam', 'Akram'] }], tasks: [] });
    const x = blank(); x.title = 'MIDP update'; addTask(x); window.__P = x.id; data.view = 'mt'; save(); render(); });
  ok(await t.evaluate(() => /No meeting notes yet/.test($('main').innerText) && !!$('mtNew')), 'no meetings yet: a note + New meeting');
  await t.click('#mtNew'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => !!$('mtTx') && !!$('mtRes') && data.meets.length == 1), 'New meeting: notes box + "What it read"');
  await t.fill('#mtTitle', 'Coordination #12'); await t.dispatchEvent('#mtTitle', 'change');
  const notes = ['Attendees: Lew, Sam, Akram', '- ACTION: @Sam update wall types T1 by Fri after: TL-001', 'ACTION: Akram to check the door schedule by 15/12',
    'ACTION: @Bob send the RFI by next week', 'action: issue the drawings', 'DECISION: keep the 200 block on T2', 'INFO: client review on the 18th', 'Just a comment line'].join('\n');
  await t.fill('#mtTx', notes); await page.waitForTimeout(600);
  const rows = () => t.evaluate(() => [...document.querySelectorAll('#mtRes .mtrw:not(.pl)')].map(r => { var c = r.cloneNode(true); [...c.querySelectorAll('.mtit')].forEach(x => x.remove()); document.body.appendChild(c); var s = c.innerText.replace(/\s+/g, ' '); c.remove(); return s; }));
  let r = await rows();
  ok(r.length == 6, '6 marked lines read (4 actions, 1 decision, 1 info) (the comment and the attendees line go under Other lines, .88) (' + r.length + ')');
  ok(/ACTION Sam Update wall types T1 Fri 11 Dec TL-001/.test(r[0]), 'line 1: ACTION · Sam · "Update wall types T1" · Fri 11 Dec · waits for TL-001 (' + r[0] + ')');
  ok(/ACTION Akram Check the door schedule Tue 15 Dec/.test(r[1]), '"Akram to check…" = Akram (in the team list) · by 15/12 = Tue 15 Dec (' + r[1] + ')');
  ok(/Bob isn't in your team list/.test(r[2]) && /"next week" - which day\?/.test(r[2]) && await t.evaluate(() => /am/.test(document.querySelectorAll('#mtRes .mtrw')[2].className)), '@Bob + "next week" = amber: "Bob isn\'t in your team list · next week - which day?"');
  ok(/me Issue the drawings/.test(r[3]) && /no date/.test(r[3]), 'no who = me · no date = amber (' + r[3] + ')');
  ok(/DECISION Keep the 200 block on T2|DECISION keep the 200 block on T2/.test(r[4]) && /INFO client review/.test(r[5]), 'DECISION + INFO lines listed');
  ok(await t.evaluate(() => /4 actions · 1 decision · 1 info · 2 to check/.test($('mtCnt').innerText)), 'count: 4 actions · 1 decision · 1 info · 2 to check');
  ok(await t.evaluate(() => $('mtMake').innerText == 'Create 2 tasks' && /with nothing to check/.test($('mtNote').innerText)), 'nothing picked = only the 2 actions with nothing to check: "Create 2 tasks"');
  ok(await t.evaluate(() => data.tasks.length == 1), 'nothing is made before the click');
  await t.click('#mtMake'); await page.waitForTimeout(200);
  const made = await t.evaluate(() => data.tasks.slice(1).map(k => ({ c: k.code, ti: k.title, w: k.who, d: k.due, a: (k.after || []).join(), m: k.meet && k.meet.line, n: k.notes })));
  ok(made.length == 2 && made[0].ti == 'Update wall types T1' && made[0].w == 'Sam' && made[0].d == '2026-12-11' && made[0].a == await t.evaluate(() => window.__P) && /^- ACTION: @Sam/.test(made[0].m) && /From the meeting: Coordination #12 \(Thu 10 Dec( 2026)?\)/.test(made[0].n), 'task 1: title, Sam, Fri 11, waits for TL-001, remembers the meeting + line (' + JSON.stringify(made[0]) + ')');
  ok(made[1].ti == 'Check the door schedule' && made[1].w == 'Akram' && made[1].d == '2026-12-15', 'task 2: Check the door schedule · Akram · Tue 15 Dec');
  r = await rows(); ok(/✔ TL-002 made/.test(r[0]) && /✔ TL-003 made/.test(r[1]), 'the rows show ✔ TL-002 made / ✔ TL-003 made');
  ok(await t.evaluate(() => $('mtMake').disabled), 'made rows can\'t be made twice (button off: nothing left without checks)');
  // fix a line in the notes -> it reads again
  await t.fill('#mtTx', notes.replace('@Bob send the RFI by next week', '@Sam send the RFI by Mon')); await page.waitForTimeout(600);
  r = await rows(); ok(/ACTION Sam Send the RFI Mon 14 Dec/.test(r[2]) && !/am/.test(await t.evaluate(() => document.querySelectorAll('#mtRes .mtrw')[2].className)), 'fix the line in the notes → it reads again, no longer amber (' + r[2] + ')');
  ok(/✔ TL-002 made/.test(r[0]), 'the made rows stay made after editing other lines');
  // pick the amber one explicitly
  await t.click('#mtRes .mtrw[data-mn="5"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('mtMake').innerText == 'Create 1 task (picked)'), 'pick the amber "issue the drawings" row → "Create 1 task (picked)"');
  await page.screenshot({ path: out + '/t127-meetings.png' });
  await t.click('#mtMake'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => data.tasks.some(k => k.title == 'Issue the drawings' && !k.due && !k.who)), 'picked amber row made as it is (no date, me)');
  // decisions -> diary
  await t.click('#mtDec'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const d = LT.readJson(LT.diaryFile(), {}); const e = (d.events || []).filter(x => x.kind == 'decision'); return e.length == 1 && /keep the 200 block on T2/.test(e[0].text) && e[0].meeting == 'Coordination #12'; }), 'Decisions → Project Diary: 1 decision with the meeting name');
  r = await rows(); ok(/in the Diary/.test(r[4]) && await t.evaluate(() => $('mtDec').disabled), 'the decision row shows ✔ in the Diary; not added twice');
  // next meeting: actions from the last one
  await t.evaluate(() => { const T = data.tasks.find(k => k.title == 'Check the door schedule'); T.status = 'Done'; const U = data.tasks.find(k => k.title == 'Update wall types T1'); U.due = '2026-12-09'; save(); });
  await t.click('#mtNew'); await page.waitForTimeout(150);
  await t.fill('#mtDate', '17/12/2026'); await t.dispatchEvent('#mtDate', 'change'); await page.waitForTimeout(100);
  await t.click('#mtLast'); await page.waitForTimeout(150);
  const ac = await t.evaluate(() => [$('mtAcLead').innerText, $('mtAcTx').value]);
  ok(/Coordination #12/.test(ac[0]) && /1 done · 1 open · 1 late/.test(ac[0]) && /^TL-002 {2}Update wall types T1 \(Sam\) {2}- {2}LATE/.test(ac[1]) && /TL-003.*- {2}done$/m.test(ac[1]), 'Actions from the last meeting: late first, then open, then done (' + ac.join(' | ').replace(/\r?\n/g, ' / ') + ')');
  await t.click('#mtAcAdd'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => /^INFO: TL-002 Update wall types T1 - LATE/.test(mtCur().text) && document.querySelectorAll('#mtRes .mtrw').length == 3), 'Add to these notes: INFO lines at the top of the new meeting');
  ok(await t.evaluate(() => $('mtSelM').options.length == 2 && /17 Dec/.test($('mtSelM').options[0].text)), 'both meetings in the drop-down, newest first');
};
