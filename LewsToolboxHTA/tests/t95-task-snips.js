// Tasks: snips - a screenshot kept with a task without a task folder (Ctrl+V in the task window, on a clicked task, or nothing clicked = a new task from it); see it big, note, previous / next, delete
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const PNG = require('fs').readFileSync(require('path').join(__dirname, 'fixtures_snap.txt'), 'utf8');
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const x = blank(); x.title = 'Kitchen joinery drawings to Markup and QAQC'; x.project = 'Akala'; addTask(x); window.__id = x.id; data.view = 'all'; save(); render(); });
  // 1. nothing clicked: Ctrl+V = a new task from the snip
  await t.evaluate(() => { picked = null; document.body.focus(); }); await page.keyboard.press('Control+v');
  ok(await t.evaluate(() => document.activeElement && document.activeElement.id == 'snipCatch' && SNIP && SNIP.to == 'new'), 'Ctrl+V with nothing clicked: the paste goes to the snip catcher (for a new task)');
  await t.evaluate((src) => { $('snipCatch').innerHTML = '<img src="' + src + '">'; snipDone(); }, PNG); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('dlg').style.display == 'block' && work.snips.length == 1 && !!work.snips[0].file && /snips\\/.test(work.snips[0].file) && document.querySelectorAll('#eSnips .snp img').length == 1), '... a new task window opens with the snip in it (saved as a PNG in data\\snips - no task folder)');
  ok(await page.evaluate((p) => LT.fso.FileExists(p), await t.evaluate(() => work.snips[0].file)), '... the PNG is on disk');
  await t.evaluate(() => { $('eTitle').value = 'From Teams: Akram - joinery'; }); await t.click('#eOk'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.title == 'From Teams: Akram - joinery'); return x && x.snips.length == 1; }), 'Save: the task keeps its snip');
  // 2. a clicked task: Ctrl+V = kept with it
  await t.click('#main tr[data-i] td.t >> text=Kitchen joinery'); await page.keyboard.press('Control+v');
  await t.evaluate((src) => { $('snipCatch').innerHTML = '<img src="' + src + '">'; snipDone(); }, PNG); await page.waitForTimeout(100);
  await t.evaluate((src) => { snipArm({ to: 'task', t: picked }); $('snipCatch').innerHTML = '<img src="' + src + '">'; snipDone(); }, PNG); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.snips.length == 2 && !x.folder && x.events.some(e => /Snip added/.test(e.text)); }), 'click a task + Ctrl+V: the snip is kept with that task (no folder needed; in its timeline)');
  ok(await t.evaluate(() => /📷 2/.test($('main').innerText)), 'the list shows 📷 2 on the task');
  await page.screenshot({ path: out + '/m_task_snips_list.png' });
  // 3. the viewer
  await t.click('#main [data-snip]'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => $('sv').style.display == 'block' && /Snip 1 of 2/.test($('svH').innerText) && /^file:\/\/\/.*\.png$/.test($('svImg').src)), 'click 📷: the snip big (Snip 1 of 2) - the picture from its PNG');
  await t.fill('#svNote', 'Akram, Teams 9:59'); await t.click('#svNext');
  ok(await t.evaluate(() => /Snip 2 of 2/.test($('svH').innerText) && data.tasks.find(k => k.id == window.__id).snips[0].note == 'Akram, Teams 9:59'), '▶ next; the note on the first one is kept');
  await page.screenshot({ path: out + '/m_task_snip_view.png' });
  await t.evaluate(() => { window.confirm = () => true; }); await t.click('#svDel'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => data.tasks.find(k => k.id == window.__id).snips.length == 1), 'Delete: one snip removed');
  await t.click('#svClose');
  // 4. in the task window
  await t.evaluate(() => edit(data.tasks.find(k => k.id == window.__id))); await page.waitForTimeout(100);
  ok(await t.evaluate(() => document.querySelectorAll('#eSnips .snp').length == 1), 'the task window shows its snips');
  await t.click('#eSnipP'); ok(await t.evaluate(() => SNIP && SNIP.to == 'dlg' && document.activeElement.id == 'snipCatch'), '📋 Paste snip: ready for Ctrl+V');
  await t.evaluate((src) => { $('snipCatch').innerHTML = '<img src="' + src + '">'; snipDone(); }, PNG);
  ok(await t.evaluate(() => document.querySelectorAll('#eSnips .snp').length == 2), '... the snip shows in the window');
  await page.screenshot({ path: out + '/m_task_snips_window.png' });
  await t.click('#eOk'); ok(await t.evaluate(() => data.tasks.find(k => k.id == window.__id).snips.length == 2), 'Save: 2 snips');
  await t.evaluate(() => { snipArm({ to: 'task', t: data.tasks[0] }); $('snipCatch').innerHTML = 'some text'; window.__toast = ''; const o = LT.toast; LT.toast = m => { window.__toast = m; }; snipDone(); LT.toast = o; });
  ok(await t.evaluate(() => /No picture on the clipboard/.test(window.__toast)), 'no picture on the clipboard: says so');
};
