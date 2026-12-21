// Map (2026.12.88) + meeting notes: attendees / notes by, any line -> task, attach notes to a task, stuck days, Map <-> Tasks
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  ok((await page.$$eval('.nb', b => b.map(x => x.textContent.trim()))).every(t => !/^Map$/.test(t)), 'Map is not a side-menu tab (it lives in Tasks, .93)');
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const tf = page.frame({ url: /tracker\.html/ });
  await tf.evaluate(() => { data.view = 'open'; });
  for (const s of ['Wall types T1 #Tower_1', 'Clash report #Tower_1', 'Book dentist #Personal', 'Very long task name for the map that goes on and on to test the labels #Podium']) { await tf.fill('#quick', s); await tf.press('#quick', 'Enter'); }
  await tf.evaluate(() => { setStatus(data.tasks[1], 'Doing'); var d = new Date(); d.setDate(d.getDate() - 9); data.tasks[0].created = LT.iso(d); data.tasks[0].events = []; d.setDate(d.getDate() + 6); data.tasks[0].due = LT.iso(d); save(); });
  ok(await tf.evaluate(() => LT.stuckDays(data.tasks[0]) >= 9 && LT.stuckDays(data.tasks[1]) == 0), 'stuck days: 9 days no change counts, a fresh status change does not');
  // meetings
  await tf.evaluate(() => { data.view = 'mt'; save(); render(); });
  await tf.click('#mtNew');
  await tf.fill('#mtTitle', 'Design team'); await tf.press('#mtTitle', 'Tab');
  await tf.fill('#mtWho', 'Sam, Priya'); await tf.press('#mtWho', 'Tab');
  await tf.fill('#mtBy', 'Priya'); await tf.press('#mtBy', 'Tab');
  await tf.fill('#mtTx', 'ACTION: update door schedule by Fri\nclient wants the lobby brighter\nDECISION: keep 200 block\nINFO: review on the 18th');
  await tf.waitForTimeout(600);
  ok(await tf.evaluate(() => { var m = mtCur(); return m.who == 'Sam, Priya' && m.by == 'Priya'; }), 'attendees + notes by saved');
  ok(await tf.evaluate(() => /NOTE/.test($('mtRes').innerText) && $('mtRes').querySelectorAll('[data-mn]').length == 4), 'plain lines show as NOTE rows (4 rows)');
  // pick the plain line -> make a task from it
  await tf.click('#mtRes [data-mn="2"]');
  ok(await tf.evaluate(() => /Create 1 task/.test($('mtMake').innerText)), 'a picked plain line can become a task');
  await tf.click('#mtMake'); await tf.waitForTimeout(300);
  ok(await tf.evaluate(() => { var t = data.tasks[data.tasks.length - 1]; return /lobby brighter/i.test(t.title) && /notes by Priya/.test(t.notes) && t.meet && t.meet.id == mtCur().id; }), 'task made from the plain line, notes say who took them');
  // attach the DECISION line to an existing task
  await tf.click('#mtRes [data-mn="3"]');
  await tf.click('#mtAtt'); await tf.waitForTimeout(200);
  ok(await tf.evaluate(() => $('mtAt').style.display == 'block' && /1 picked line/.test($('mtAtLead').innerText)), 'Attach window opens for the picked line');
  await tf.fill('#mtAtQ', 'clash'); await tf.press('#mtAtQ', 'k'); await tf.fill('#mtAtQ', 'clash'); await tf.evaluate(() => mtAtList());
  ok(await tf.evaluate(() => $('mtAtL').querySelectorAll('[data-at]').length == 1), 'find box narrows the task list');
  await tf.click('#mtAtL [data-at]'); await tf.waitForTimeout(200);
  const att = await tf.evaluate(() => { var t = data.tasks[1], r = (t.refs || []).filter(x => x.kind == 'note' && x.mtg); return { n: r.length, v: r[0] && r[0].value, l: r[0] && r[0].label, chip: /\u{1F4CE}/u.test($('mtRes').innerText) }; });
  ok(att.n == 1 && /keep 200 block/.test(att.v) && /Design team/.test(att.l) && /notes by Priya/.test(att.l), 'note attached to the task as a reference (meeting + who)');
  ok(att.chip, 'the line shows a paperclip with the task code');
  await page.screenshot({ path: out + '/h_meetings.png' });
  // attaching the same again is refused
  await tf.click('#mtRes [data-mn="3"]'); await tf.click('#mtAtt'); await tf.evaluate(() => mtAtList()); await tf.click('#mtAtL [data-at="' + await tf.evaluate(() => data.tasks[1].id) + '"]');
  ok(await tf.evaluate(() => data.tasks[1].refs.filter(x => x.mtg).length == 1), 'same note is not attached twice');
  // personal meeting -> personal task
  await tf.click('#mtNew'); await tf.fill('#mtTx', 'ACTION: pick up the kids by tomorrow'); await tf.waitForTimeout(500); await tf.check('#mtPers');
  await tf.click('#mtMake'); await tf.waitForTimeout(200);
  ok(await tf.evaluate(() => { var t = data.tasks[data.tasks.length - 1]; return t.project == 'Personal' && t.personal; }), 'a Personal meeting makes Personal tasks');
  // the map
  ok(await page.evaluate(() => !document.querySelector('.nb[data-k="map"]')), 'Map is not in the side menu any more (.93)');
  await tf.click('#bMap'); await page.waitForTimeout(1200);
  ok(await tf.evaluate(() => MAPON && $('tBody').style.display == 'none' && $('mapPane').style.display == 'flex' && /List/.test($('bMap').innerText)), 'Tasks > Map button swaps the list for the Map');
  const mf = page.frame({ url: /map\.html/ });
  const info = await mf.evaluate(() => { var b = {}, k; for (k in M.br) b[k.replace(/^[\u0001-\u0003]/, '')] = M.br[k].tasks.length; return { br: b, tasks: M.nodes.filter(n => n.kind == 'task').length, meets: M.nodes.filter(n => n.kind == 'meet').length, ml: M.links.filter(l => l.kind == 'mlink').length, stuck: M.nodes.filter(n => n.stuck).length }; });
  ok(info.br['Tower 1'] == 2 && info.br['Personal'] == 2 && info.br['Podium'] == 1, 'planets: Tower 1 (2), Personal (2), Podium (1)');
  ok(info.meets == 2 && info.ml >= 2, 'Meetings planet with 2 meetings, linked to their tasks');
  ok(info.stuck == 1, 'one stuck task shows the hourglass');
  const st = await mf.evaluate(() => [].map.call(document.querySelectorAll('#strip b'), b => b.getAttribute('data-n')));
  ok(st[2] == '1', 'bottom strip counts 1 late task');
  await page.screenshot({ path: out + '/h_map.png' });
  // only Personal
  await mf.click('#tgShow [data-f="personal"]'); await page.waitForTimeout(300);
  ok(await mf.evaluate(() => Object.keys(M.br).length == 1 && !!M.br['\u0001Personal']), 'Personal filter shows only the Personal planet');
  await mf.click('#tgShow [data-f="all"]'); await page.waitForTimeout(300);
  // focus a planet
  await mf.evaluate(() => focus(M.br['Tower 1'])); await page.waitForTimeout(900);
  ok(await mf.evaluate(() => $('focus').style.display == 'block' && $('fCards').querySelectorAll('.fc').length == 5 && /Tower 1/.test($('fhT').innerText)), 'click a planet: zoom in + 5 cards');
  await page.screenshot({ path: out + '/h_map_focus.png' });
  // select a task, change status from the map (Tasks open -> Tasks does it)
  await mf.evaluate(() => { var n = M.nodes.filter(x => x.kind == 'task' && /Wall types/.test(x.label))[0]; SEL = n; side(); });
  ok(await mf.evaluate(() => /Wall types/.test($('side').innerText) && /9 days|\d+ days/.test($('side').innerText)), 'task card shows the task and how long it has been stuck');
  await mf.evaluate(() => { var n = M.nodes.filter(x => x.kind == 'task' && /Clash/.test(x.label))[0]; SEL = n; side(); });
  ok(await mf.evaluate(() => /Meeting notes/.test($('side').innerText) && /keep 200 block/.test($('side').innerText)), 'task card shows the attached meeting note');
  await mf.click('#side [data-st="Done"]'); await page.waitForTimeout(300);
  ok(await tf.evaluate(() => data.tasks[1].status == 'Done' && !!data.tasks[1].doneOn), 'Done on the map -> Tasks marks it done');
  ok(await mf.evaluate(() => !!HOST && D.tasks === HOST.data().tasks && D.tasks[1].status == 'Done' && !M.nodes.some(n => n.kind == 'task' && n.t === D.tasks[1])), 'the Map reads Tasks in memory (HOST) and is updated at once');
  await tf.evaluate(() => { var t = blank(); t.title = 'Fresh from the list'; data.tasks.push(t); save(); }); await page.waitForTimeout(200);
  ok(await mf.evaluate(() => M.nodes.some(n => n.kind == 'task' && /Fresh from the list/.test(n.label))), 'a task saved in Tasks shows on the open Map straight away');
  await mf.evaluate(() => { SEL = M.nodes.filter(x => x.kind == 'task' && /Fresh/.test(x.label))[0]; side(); $('sOpen').click(); }); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/h_map_open.png' });
  // Open the notes from a meeting star
  ok(await tf.evaluate(() => !MAPON && $('tBody').style.display == ''), 'Open the task -> the Map closes, the task opens');
  await page.evaluate(() => LTMain.show('map')); await page.waitForTimeout(600);
  ok(await tf.evaluate(() => MAPON), 'old "map" link (search / last tab) opens Tasks with the Map on');
  await mf.evaluate(() => { SEL = M.nodes.filter(x => x.kind == 'meet')[0]; side(); });
  ok(await mf.evaluate(() => /Sam, Priya/.test($('side').innerText) && /Notes by/.test($('side').innerText)), 'meeting card shows attendees + notes by');
  await mf.evaluate(() => $('sMeet').click()); await page.waitForTimeout(500);
  ok(await tf.evaluate(() => data.view == 'mt' && mtCur().title == 'Design team'), 'Open the notes -> Tasks > Meetings on that meeting');
  // Safe Edition
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'tabs', 'parts', 'map.html'), 'utf8');
  ok(!/\.Run\s*\(|\.Exec\s*\(|ShellExecute|ActiveXObject|XMLHttpRequest|eval\(|new Function/.test(src), 'Safe Edition: the Map starts nothing, reads no internet, no eval');
  await mf.evaluate(() => { SEL = null; FOC = null; side(); document.onkeydown({ keyCode: 27, target: document.body }); });
  ok(await tf.evaluate(() => !MAPON), 'Esc on the Map (nothing picked) goes back to the list');
};
