// .98: the three approved layouts - Tasks > Now, Meetings (notes in rows / sort after), Delegate > People. Small window (1180 x 700) + long names
module.exports = async ({ page, out, drag, errors }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w), shot = n => page.screenshot({ path: out + '/' + n + '.png' });
  await page.evaluate(() => { const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return LT.iso(d); };
    const S = (a, d) => a.map((t, i) => ({ code: '', title: t, status: i < d ? 'Done' : 'To do', who: '', due: '', refs: [] }));
    const T = (code, title, project, due, status, x) => Object.assign({ id: code, code, title, project, due: due == null ? '' : iso(due), status, priority: 'Normal', created: iso(-9), subs: [], refs: [], log: [], who: '' }, x || {});
    LT.saveJson(LT.dataPath('tracker.json'), { seq: 60, view: 'today', tasks: [
      T('TL-029', 'Door schedule level 4', 'Tower 2', -1, 'To do', { subs: S(['a', 'b', 'c', 'd'], 3) }), T('TL-031', 'L05 package for the client', 'Tower 1', 2, 'To do', { subs: S(['a', 'b', 'c', 'd', 'e'], 2) }), T('TL-036', 'Book the car service', 'Personal', 6, 'To do', { personal: true }),
      T('TL-035', 'North elevation, third submission', 'Tower 1', 2, 'Doing', { subs: S(['Level 1 to 12 gridlines', 'Louvre positions', "Curtain wall details, with the architect's latest comments", 'Material tags', 'Title block and revision'], 2) }),
      T('TL-033', 'Clash check, core and stairs', 'Tower 2', 1, 'Doing', { subs: S(['a', 'b', 'c', 'd', 'e'], 3) }),
      T('TL-027', 'Structural comments on the slab edge', 'Tower 1', null, 'Waiting', { waitingOn: 'Mark', waitSince: iso(-6) }), T('TL-034', 'Lift lobby finishes sign-off', 'Tower 2', 3, 'Waiting', { waitingOn: 'Client', waitSince: iso(-1) }),
      T('TL-037', 'Stair details, Tower 2', 'Tower 2', 7, 'To do', { who: 'Sam' }),
      T('TL-038', 'P2021-ARC-DWG-TWR1-L05-ENLARGED-PLAN-1BRA-SERVICED-APARTMENT_REV_C02_FOR_COORDINATION', 'Tower 1', 9, 'To do') ] });
    const st = (n, w) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getDate() + ' ' + LT.MON[d.getMonth()] + ' 10:00' + (w ? ' · ' + w : ''); };
    const G = (id, title, who, due, status, x) => Object.assign({ id, code: id, title, who, due: iso(due), status, subs: [], history: [], refs: [], notes: '', project: 'Tower 1', group: '' }, x || {});
    LT.saveJson(LT.dataPath('delegate.json'), { seq: 60, groups: [{ name: 'Internal team', lead: 'Priya', members: ['Sam'] }, { name: 'Structure', lead: 'Mark', members: [] }], tasks: [
      G('TL-040', 'North elevation, level 1 to 12 with louvres and gridlines', 'Sam', 2, 'In progress', { history: [st(-1) + '  Sent to Sam'] }), G('TL-041', 'Wall types, Tower 1', 'Sam', 4, 'In progress', { history: [st(-2) + '  Sent to Sam'], updated: st(0, 'Sam') }),
      G('TL-042', 'Door schedule level 4', 'Priya', -1, 'In progress', { history: [st(-1) + '  Sent to Priya'] }), G('TL-043', 'Door tags on level 3', 'Priya', 1, 'Not started'), G('TL-045', 'Room data sheets, Tower 2', 'Priya', 7, 'Not started'),
      G('TL-044', 'Comments on the slab edge, Tower 1', 'Mark', 5, 'Not started', { history: [st(-6) + '  Sent to Mark'] }), G('TL-046', 'Nobody has this one yet', '', 5, 'Not started') ] }); });
  // ---------- Tasks > Now ----------
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(1500);
  const t = page.frame({ url: /tracker\.html/ });
  const inside = sel => t.evaluate(s => { const m = document.querySelector(s).getBoundingClientRect(); return m.width > 40 && m.height > 20 && m.right <= innerWidth + 1 && m.bottom <= innerHeight + 1; }, sel);
  await shot('now-small');
  ok(await t.evaluate(() => data.view == 'now' && !!$('nwW') && !!document.querySelector('#views [data-v="now"].on')), 'Tasks opens on the new Now view the first time');
  ok(await t.evaluate(() => /North|Clash/.test($('nwF').innerText) && /Now · TL-033/.test($('nwF').innerText)), 'the big card: the Doing task due first');
  ok(await t.evaluate(() => [...document.querySelectorAll('.nwls h3 i')].map(x => x.innerText).join() == '5,2,2'), 'lanes: 5 next, 2 doing, 2 waiting');
  ok(await inside('#nwF') && await inside('.nwls') && await inside('.nwgo') && await inside('#nwQ'), 'everything fits a small window');
  ok(await t.evaluate(() => [...document.querySelectorAll('.nwls .ccard')].every(c => c.scrollWidth <= c.clientWidth + 1)), 'a very long name wraps inside its card');
  await t.click('[data-nwt="TL-035"] .q'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => /TL-035/.test($('nwF').innerText) && /2 of 5/.test($('nwF').innerText)), 'click a card = it goes to the big card');
  ok(await t.evaluate(() => NW.play === false), 'picking does not replay the animation');
  await t.click('[data-nws="2"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => /3 of 5/.test($('nwF').innerText) && byCode('TL-035').subs[2].status == 'Done'), 'tick a line = 3 of 5, saved');
  await drag(t, '[data-nwt="TL-029"] .q', '[data-nwto="Doing"] h3'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => byCode('TL-029').status == 'Doing'), 'drag a card to Doing');
  const day = await t.evaluate(() => [...document.querySelectorAll('[data-nwd]')].pop().getAttribute('data-nwd'));
  await drag(t, '[data-nwt="TL-031"] .q', '[data-nwd="' + day + '"] b'); await page.waitForTimeout(150);
  ok(await t.evaluate(d => byCode('TL-031').due == d, day), 'drag a card on a day = due that day');
  await t.click('[data-nwd="' + day + '"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => !!document.querySelector('.nwd.pk') && !!document.querySelector('[data-nwt="TL-031"]') && !document.querySelector('[data-nwt="TL-036"]')), 'click a day = only that day');
  await t.click('[data-nwd="' + day + '"]');
  await t.click('[data-nwt="TL-036"] [data-nwa="start"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => byCode('TL-036').status == 'Doing' && /TL-036/.test($('nwF').innerText)), 'Start = Doing, on the big card');
  await t.click('#nwF [data-nwa="done"]'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => byCode('TL-036').status == 'Done' && !/TL-036/.test($('nwF').innerText)), 'Finish = done, the next task takes the card');
  await t.evaluate(() => { const b = $('coBox'); if (b) b.style.display = 'none'; });
  await t.fill('#nwQ', 'Check the stair cores fri #Tower2'); await t.press('#nwQ', 'Enter'); await page.waitForTimeout(200);
  ok(await t.evaluate(() => data.tasks.some(x => /Check the stair cores/.test(x.title) && x.due) && data.view == 'now'), 'add a task from the lane');
  ok(await t.evaluate(() => /6 days, chase\?/.test(document.querySelector('[data-nwt="TL-027"]').innerText)), 'waiting 6 days = "chase?"');
  await t.click('[data-nwt="TL-027"] [data-nwa="chase"]'); ok(await t.evaluate(() => /Copy a reminder for Mark/.test(document.getElementById('menu').innerText)), 'chase = a ready reminder'); await t.evaluate(() => LT.hideMenu());
  // ---------- Meetings ----------
  await t.evaluate(() => { data.view = 'mt'; save(); render(); }); await page.waitForTimeout(300);
  ok(await t.evaluate(() => !!$('mrDemo')), 'Meetings: a start page with an example');
  await t.click('#mrDemo'); await page.waitForTimeout(1300); await shot('meet-small');
  ok(await t.evaluate(() => document.querySelectorAll('.mrr').length == 6 && [...document.querySelectorAll('.mrk')].map(x => x.innerText.trim()).join() == 'Info,Action,Decision,Note,Action,Question'), 'the example: 6 rows with their kinds');
  ok(await inside('#mrRows') && await inside('#mrBar'), 'rows + the typing line fit a small window');
  ok(await t.evaluate(() => /Priya to check|Check door tags level 3 with Mark/.test(document.querySelector('.mrsg').innerText) && /Priya/.test(document.querySelector('.mrsg').innerText)), 'tidy-up offer: ' + await t.evaluate(() => document.querySelector('.mrsg').innerText));
  await t.click('.mrsg [data-ma="tidy"]'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const r = mtLines(mtCur())[3]; return r.kind == 'a' && r.who == 'Priya' && !!r.due && !document.querySelector('.mrsg') && mtCur().at[r.key] == '10:15'; }), 'Use this = an action for Priya with a date; the time stays');
  await t.click('[data-mrs="so"]'); await page.waitForTimeout(200);
  ok(await t.evaluate(() => $('mrMake').innerText == 'Make 2 tasks' && /1 waits until you pick who/.test($('mrB').innerText)), 'Sort: 2 ready, 1 waits for a name');
  await page.waitForTimeout(1200); await shot('sort-small');
  const n0 = await t.evaluate(() => data.tasks.length); await t.click('#mrMake'); ok(await t.evaluate(n => data.tasks.length == n, n0), 'the example never makes real tasks');
  // a real one
  await t.click('#mtNew'); await page.waitForTimeout(200); await t.fill('#mtTitle', 'Site call'); await t.dispatchEvent('#mtTitle', 'change');
  const type = async v => { await t.fill('#mrIn', v); await t.press('#mrIn', 'Enter'); await page.waitForTimeout(60); };
  await type('Sam to send the wall types by fri'); await type('We agreed to keep the 200 block'); await type('Is the lobby closed?'); await type('Client was late'); await type('https://example.com/a/b.pdf'); await type('check the core by month end');
  ok(await t.evaluate(() => { const R = mtLines(mtCur()); return R.map(r => r.kind).join() == 'a,d,q,,,a' && R[0].who == 'Sam' && /by \d\d\/\d\d\/\d{4}$/.test(R[0].raw) && !R[5].due; }), 'kinds guessed from the words; "by fri" is written as the real date: ' + await t.evaluate(() => mtCur().text.replace(/\n/g, ' | ')));
  ok(await t.evaluate(() => document.activeElement.id == 'mrIn' && mtCur().items[mtLines(mtCur())[4].key].l.length == 1), 'the cursor stays in the line; a pasted address = a link on the row');
  await t.evaluate(() => { const i = $('mrIn'); i.value = 'half typed'; i.focus(); render(); }); ok(await t.evaluate(() => $('mrIn').value == 'half typed' && document.activeElement.id == 'mrIn'), 'a redraw keeps what you are typing'); await t.fill('#mrIn', '');
  await t.click('.mrr:nth-child(4) [data-ma="kind"]'); await t.click('#menu .mi:nth-child(1)'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => mtLines(mtCur())[3].kind == 'a'), 'click the label = change what it is');
  await t.click('.mrr:nth-child(4) [data-ma="who"]'); await t.click('#menu .mi:nth-child(1)'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => { const r = mtLines(mtCur())[3]; return r.me && !r.who; }), 'pick who: Me');
  await t.fill('.mrr:nth-child(4) [data-mad]', '29/12/2026'); await t.dispatchEvent('.mrr:nth-child(4) [data-mad]', 'change'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => mtLines(mtCur())[3].due == '2026-12-29'), 'a date on the row');
  await t.evaluate(() => LT.hideDate && LT.hideDate()); await page.keyboard.press('Escape');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  await t.evaluate(p => { snipAdd({ to: 'mrp' }, p); }, png); ok(await t.evaluate(() => MR.pend.length == 1 && !!document.querySelector('#mrPend img')), 'a snip waits by the typing line'); await type('Wall clash on grid 4');
  ok(await t.evaluate(() => { const R = mtLines(mtCur()), k = R[R.length - 1].key; return mtCur().items[k].s.length == 1 && !MR.pend.length; }), '...and goes with the next note');
  await t.click('.mrr:nth-child(1) [data-ma="edit"]'); await t.fill('#mrEd', 'Send the new wall types'); await t.press('#mrEd', 'Enter'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => { const r = mtLines(mtCur())[0]; return r.what == 'Send the new wall types' && r.who == 'Sam' && !!r.due; }), 'change the words: who and date stay');
  await t.click('[data-mrs="so"]'); await page.waitForTimeout(150);
  await drag(t, '.cln[data-mto="i"] .ccard .q', '.cln[data-mto="d"] h3'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => mtLines(mtCur()).filter(r => r.kind == 'd').length == 2), 'drag a note to Decisions');
  const n1 = await t.evaluate(() => data.tasks.length); await t.click('#mrMake'); await page.waitForTimeout(200);
  ok(await t.evaluate(n => data.tasks.length == n + 2 && data.tasks.slice(-2).some(x => x.who == 'Sam' && x.title == 'Send the new wall types'), n1), 'Make 2 tasks: made, with who and date');
  await t.click('#mrMore'); await t.evaluate(() => [...document.querySelectorAll('#menu .mi')].find(x => /old layout/.test(x.innerText)).click()); await page.waitForTimeout(150);
  ok(await t.evaluate(() => !!$('mtTx') && /Send the new wall types/.test($('mtTx').value)), 'the old text layout still opens the same notes'); await t.click('#mtRows'); await page.waitForTimeout(150); ok(await t.evaluate(() => !!$('mrW')), '...and back to rows');
  await t.click('#mtNb'); await page.waitForTimeout(150); ok(await t.evaluate(() => !!MT.nb && !$('mrW')), 'Notebook opens'); await t.click('#mtRows');
  // ---------- Delegate > People ----------
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(1500);
  const d = page.frame({ url: /delegate\.html/ }), row = p => '[data-pvp="' + p + '"]';
  await shot('people-small');
  ok(await d.evaluate(() => view == 'people' && document.querySelectorAll('.pvp').length >= 3), 'Delegate opens on People');
  ok(await d.evaluate(() => { const r = document.querySelector('#pvS').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.height > 30; }), 'the send tray fits a small window');
  ok(await d.evaluate(() => /Nobody has this one yet/.test($('pvI').innerText) && /Stair details/.test($('pvI').innerText)), 'To hand out: from Tasks + the ones without a person');
  ok(await d.evaluate(() => { const x = p => document.querySelector('[data-pvp="' + p + '"]').innerText; return /Reply came back/.test(x('Sam')) && /1 day late/.test(x('Priya')) && /No reply for 6 days/.test(x('Mark')) && /Internal team, lead/.test(x('Priya')); }), 'the rows: reply came back / late / no reply / group');
  await drag(d, '[data-pvc="L:TL-037"] .q', row('Mark') + ' .pvn'); await page.waitForTimeout(400);
  ok(await d.evaluate(() => { const t = findTask('TL-037'); return t && t.who == 'Mark' && view == 'people'; }), 'drag from the inbox on Mark: a Delegate task for Mark, the page stays');
  ok(await t.evaluate(() => { const x = LT.readJson(LT.dataPath('tracker.json')).tasks.find(y => y.code == 'TL-037'); return !!x.delegated; }), '...and Tasks knows it is handed out');
  await drag(d, '[data-pvc="T:TL-043"] .q', row('Sam') + ' .pvn'); await page.waitForTimeout(300);
  ok(await d.evaluate(() => findTask('TL-043').who == 'Sam'), 'drag to another person = passed on'); await d.click('#toastUndo'); await page.waitForTimeout(150); ok(await d.evaluate(() => findTask('TL-043').who == 'Priya'), '...Undo puts it back');
  await d.click(row('Mark') + ' [data-pva="remind"]'); ok(await d.evaluate(() => /Copy a reminder/.test(document.getElementById('menu').innerText)), 'Remind = a ready message'); await d.evaluate(() => LT.hideMenu());
  await d.click(row('Sam') + ' [data-pva="check"]'); await page.waitForTimeout(150); ok(await d.evaluate(() => $('dlg').style.display == 'block' && !/Reply came back/.test(document.querySelector('[data-pvp="Sam"]').innerText)), 'Check it opens the task and clears the mark'); await d.click('#eCancel');
  ok(await d.evaluate(() => /Mark 1 new/.test($('pvS').innerText) && /Priya 2 new/.test($('pvS').innerText) && /Send 2 packs/.test($('pvS').innerText)), 'tray: ' + await d.evaluate(() => $('pvS').innerText.replace(/\n/g, ' ')));
  await d.click('#pvLook'); ok(await d.evaluate(() => $('send').style.display == 'block' && sendTasks().length == 3), 'Look first = the send window with the 3 new ones ticked'); await d.evaluate(() => { $('send').style.display = 'none'; });
  await d.click('#pvGo'); await page.waitForTimeout(800); ok(await d.evaluate(() => /Nothing new to send/.test($('pvS').innerText) && !!sentInfo(findTask('TL-037'))), 'Send packs: made, the tray is empty');
  await d.evaluate(() => { for (let i = 0; i < 8; i++) data.tasks.push({ id: 'z' + i, code: 'ZZ-' + i, title: 'Extra ' + i, who: 'Mark', due: '', status: 'In progress', subs: [], history: [], refs: [] }); render(); });
  ok(await d.evaluate(() => document.querySelectorAll('[data-pvp="Mark"] .ccard').length == 5 && /\+ 5 more/.test(document.querySelector('[data-pvall="Mark"]').innerText)), 'many tasks: five cards and "+ 5 more"');
  await d.click('[data-pvall="Mark"]'); ok(await d.evaluate(() => document.querySelectorAll('[data-pvp="Mark"] .ccard').length == 10 && /full this week/.test(document.querySelector('[data-pvp="Mark"]').innerText)), '...click = all of them; 10 open = full');
  await d.evaluate(() => { data.tasks = data.tasks.filter(x => !/^ZZ/.test(x.code)); render(); });
  await d.click('#views [data-v="list"]'); await page.waitForTimeout(150); ok(await d.evaluate(() => LT.settings().dView == 'list' && !/dppl/.test(document.body.className) && $('top').offsetWidth > 100), 'the old list is one click away and is remembered');
  await d.click('#views [data-v="people"]');
  // bigger window, for the pictures
  await page.setViewportSize({ width: 1500, height: 860 }); await page.waitForTimeout(1500); await shot('people');
  ok(await page.evaluate(() => { const p = document.getElementById('pill').getBoundingClientRect(), n = document.querySelector('.nb.on').getBoundingClientRect(); return Math.abs(p.height - n.height) < 3 && Math.abs(p.top - n.top) < 3; }), 'side menu: the highlight still fits its item after the window changed size');
  await page.click('.nb[data-k="tracker"]'); await t.evaluate(() => { data.mtSel = data.meets[0].id; render(); }); await page.waitForTimeout(1300); await shot('sort'); await t.click('[data-mrs="du"]'); await page.waitForTimeout(1300); await shot('meet'); await t.click('#views [data-v="now"]'); await page.waitForTimeout(1500); await shot('now');
};
