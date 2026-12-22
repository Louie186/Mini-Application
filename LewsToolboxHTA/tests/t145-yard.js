// Live yard (2026.12.87, from branch kind-gates): Live yard tab + the yard-feed.js the Tracker writes, in the pretend Windows
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const D = 'tmp\\claude-0\\hta-run\\LewsToolbox-data\\';
  const file = (n) => page.evaluate((p) => { const f = window.__mockFs.files[p.toLowerCase()]; return f ? f.text : null; }, n);
  const feed = async () => { const t = await file(D + 'yard-feed.js'); return t ? JSON.parse(t.replace(/^[\s\S]*?yardFeed\(/, '').replace(/\);\s*$/, '')) : null; };
  ok((await page.$$eval('.nb', b => b.map(x => x.textContent.trim()))).some(t => /Live yard/.test(t)), 'Live yard is in the side menu');
  ok(!!(await feed()), 'feed written when the Toolbox starts');
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const tf = page.frame({ url: /tracker\.html/ });
  await tf.evaluate(() => { data.view = 'open'; });
  for (const s of ['Model audit #Tower_1', 'Clash test !', 'Send sheets @Anna']) { await tf.fill('#quick', s); await tf.press('#quick', 'Enter'); }
  await tf.evaluate(() => { setStatus(data.tasks[1], 'Doing'); var d = new Date(); d.setDate(d.getDate() - 2); data.tasks[0].due = LT.iso(d); save(); });
  let f = await feed();
  const by = n => f.tasks.find(t => t.name.indexOf(n) == 0);
  ok(f.tasks.length == 3, 'feed has the 3 Tracker tasks');
  ok(by('Model audit').st == 'idle' && by('Model audit').late && by('Model audit').project == 'Tower 1', 'To do -> idle, late flag, project');
  ok(by('Clash test').st == 'loading' && by('Clash test').high, 'Doing -> loading, high priority');
  ok(by('Send sheets').st == 'idle' && by('Send sheets').waitOn == 'Anna', 'Waiting -> idle, waiting on Anna');
  await tf.evaluate(() => setStatus(data.tasks[1], 'Done')); f = await feed();
  ok(by('Clash test').st == 'deliver' && f.doneTotal == 1, 'Done -> deliver right after the tick');
  ok(/^window\.YARD_FEED = "file:\/\/\/tmp\/claude-0\/hta-run\/LewsToolbox-data\/yard-feed\.js";/.test(await file('tmp\\claude-0\\hta-run\\yard\\yard-where.js')), 'yard-where.js points at the feed');
  ok(await page.evaluate(() => LT.fileUrl('\\\\server\\share\\My #1\\a.js')) == 'file://server/share/My%20%231/a.js', 'network paths become file:// links');
  // the tab
  await page.click('.nb[data-k="yard"]'); await page.waitForTimeout(600);
  const y = page.frame({ url: /yard\.html/ });
  ok(await y.evaluate(() => LT.$('kIdle').innerText == '2' && LT.$('kLoad').innerText == '0' && LT.$('kDone').innerText == '1'), 'tab counts: 2 waiting, 0 doing, 1 done');
  ok(await y.evaluate(() => !LT.$('yFr').getAttribute('src') && LT.$('webY').style.display == 'none'), 'in the HTA the 3D page is never loaded in the tab (IE11 can\'t run it) - it opens in the browser');
  ok(!/\.Run\s*\(|cmd /.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'tabs', 'yard.html'), 'utf8')), 'Safe Edition: the tab never starts cmd or a browser by name');
  { const Y = require('fs').readFileSync(require('path').join(__dirname, '..', 'yard', 'yard.html'), 'utf8');
    ok(!/https?:\/\//.test(Y.replace(/<!--[\s\S]*?-->/g, '')) && !/fetch\(|XMLHttpRequest|WebSocket|googleapis/.test(Y), 'Safe Edition: the 3D yard page asks the internet for nothing (no web fonts, no fetch) (.93)');
    ok(/data-v="docks"/.test(Y) && /data-v="follow"/.test(Y) && /id="bFull"/.test(Y) && /function drive\(/.test(Y), 'yard page has the camera views, Expand and lane-keeping traffic (.93)'); }
  await page.screenshot({ path: out + '/h_yard.png' });
  // theme change writes the feed again
  await page.evaluate(() => { var s = LT.settings(); s.theme = 'slate'; LT.saveSettings(s); });
  ok((await feed()).theme == 'dark', 'Slate look -> dark yard');
  ok(await page.evaluate(() => { var a = LT.yardTasks(); return a.length > 0 && a.every(x => 'code' in x && 'status' in x); }), 'feed carries the task code + status for the truck card (.95)');
  ok(await page.evaluate(() => { var o = LT.yardSubs({ subs: [{ title: 'Not on the register', dwg: 'ZZ-NOT-999', status: 'Done', who: 'Ana', due: '2026-12-24' }] })[0]; return o.t == 'Not on the register' && o.d == 1 && o.no == '' && o.tw == '' && o.who == 'Ana'; }), 'clipboard items: drawing details only when the drawing is on the register (.95)');
  // .95: click a truck in the 3D yard - even while it is driving / backing in - and its card opens
  const yp = await page.context().newPage(); await yp.setViewportSize({ width: 1300, height: 800 });
  await yp.goto('file://' + require('path').join(__dirname, '..', 'yard', 'yard.html')); await yp.waitForTimeout(3500);
  await yp.evaluate(() => { __yard.setView('docks'); }); await yp.waitForTimeout(2500);
  let hit = null;
  for (let k = 0; k < 40 && !hit; k++) {
    hit = await yp.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(), v = new THREE.Vector3();
      for (const t of __yard.tasks) { if (!t.g.visible) continue; v.set(t.g.position.x, 1.8, t.g.position.z); const cam = window.__yardCam; if (!cam) return null; v.project(cam);
        const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height; if (x < r.left + 330 || x > r.right - 330 || y < r.top + 80 || y > r.bottom - 60) continue;
        if (__yard.hitTruck(x, y) === t) return { id: t.id, x, y, moving: (t.path && t.path.length > 0) || t.cruise }; } return null; });
    if (!hit) await yp.waitForTimeout(250); }
  ok(!!hit, 'a truck can be found under the mouse');
  if (hit) { await yp.mouse.click(hit.x, hit.y); await yp.waitForTimeout(400);
    const c = await yp.evaluate(() => ({ sel: __yard.sel, on: document.getElementById('card').classList.contains('on'), txt: document.getElementById('card').innerText }));
    ok(c.sel == hit.id && c.on && /km\/h/.test(c.txt) && /WORKING ON IT|WAITING ON/.test(c.txt), 'clicking the truck opens its clipboard: who, live speed (' + (hit.moving ? 'it was moving' : 'parked') + ')');
    await yp.screenshot({ path: out + '/h_yard_card.png' });
    await yp.keyboard.press('Escape'); await yp.waitForTimeout(300);
    ok(await yp.evaluate(() => !__yard.sel && !document.getElementById('card').classList.contains('on')), 'Esc closes the truck card'); }
  // .95: the clipboard checklist (sample task TSK-106: 5 items, 2 ticked, register details only on register items), full screen, hero truck
  await yp.evaluate(() => __yard.select('TSK-106', true)); await yp.waitForTimeout(300);
  const ck = await yp.evaluate(() => { const c = document.getElementById('card'), L = [...c.querySelectorAll('.ck li')]; return { n: L.length, d: c.querySelectorAll('.ck li.d').length, det: L.map(l => !!l.querySelector('small')), done: /2 of 5 done/.test(c.innerText) }; });
  ok(ck.n == 5 && ck.d == 2 && ck.done && ck.det.join() == 'true,true,true,false,false', 'clipboard: 5 checklist items, 2 ticked, drawing details only on the 3 register items');
  await yp.click('#card [data-c="big"]'); await yp.waitForTimeout(300);
  ok(await yp.evaluate(() => document.getElementById('card').classList.contains('big') && document.getElementById('dim').classList.contains('on')), 'full screen sheet opens (yard dimmed behind)');
  await yp.keyboard.press('Escape'); await yp.waitForTimeout(200);
  ok(await yp.evaluate(() => !document.getElementById('card').classList.contains('big') && document.getElementById('card').classList.contains('on')), 'Esc: full screen back to the clipboard first');
  ok(await yp.evaluate(() => { const h = __yard.hero; return !!h && __yard.tasks.filter(t => t.hero).length == 1; }), 'exactly one hero truck in the yard');
  ok(await yp.evaluate(() => !/CircleGeometry\(2,40\)/.test(document.documentElement.innerHTML)), 'no logo on the roof any more (.97)');
  // .97: status + ticks on the clipboard, History lot, hero re-picked, clipboard keeps its scroll
  const y97 = await yp.evaluate(async () => { const Y = __yard, w = ms => new Promise(r => setTimeout(r, ms)), o = {}; if (Y.sel == null) Y.select('TSK-106', true);
    const bt = [...document.querySelectorAll('#card .stset button')]; o.st = bt.map(b => b.dataset.st).join(); document.querySelector('#card .ck li[data-i="2"]').click(); o.tick = document.querySelectorAll('#card .ck li.d').length;
    document.querySelector('#card [data-c="next"]').click(); await w(100); const t = Y.tasks.find(x => x.id == 'TSK-106'); o.done = t.st; o.goal = t.tg.kind + ':' + (t.tg.lot != null) + ':' + (t.tg.x > 48); o.tag = t.tag.className; o.road = Y.tasks.some(x => x.tg && x.tg.road);
    document.querySelector('#list .row[data-id="TSK-101"] .nx').click(); await w(100); o.list = Y.all.find(x => x.id == 'TSK-101').st; o.hero = Y.tasks.filter(x => x.hero).length; return o; });
  ok(y97.st == 'To do,Doing,Waiting,Done' && y97.tick == 3, 'clipboard: four status buttons, a click ticks a checklist line (.97) ' + JSON.stringify(y97));
  ok(y97.done == 'deliver' && y97.goal == 'deliver:true:true' && /hist/.test(y97.tag) && !y97.road, 'Finish sends the truck to a History bay with a paper tag; no done truck drives on the road (.97)');
  ok(y97.list == 'loading', 'the button on a row of the right pane moves the task on (.97)');
  // .97: changes made while the yard was away are played one truck at a time, Skip ends it
  const aw = await yp.evaluate(async () => { const Y = __yard, w = ms => new Promise(r => setTimeout(r, ms)), T = (id, st, status) => ({ id, code: id, name: 'Task ' + id, st, status, subs: [] }); let n = 1; const f = (tasks, away) => yardFeed({ updated: n++, theme: 'light', tasks, away });
    localStorage.removeItem('lt-yard-seen'); f([T('A', 'idle', 'To do'), T('B', 'loading', 'Doing'), T('C', 'idle', 'Waiting')]); await w(100); const o = { none: !!Y.away };
    f([T('A', 'loading', 'Doing'), T('B', 'deliver', 'Done'), T('C', 'idle', 'Waiting'), T('D', 'idle', 'To do')], true); o.on = !!Y.away; o.before = Y.all.filter(x => 'AB'.includes(x.id)).map(x => x.id + x.st).join(); o.txt = document.getElementById('away').innerText.replace(/\s+/g, ' ');
    document.querySelector('#away [data-w="skip"]').click(); await w(100); o.after = Y.all.map(x => x.id + x.st).join(); o.off = !Y.away; o.seen = Object.keys(JSON.parse(localStorage.getItem('lt-yard-seen'))).length; o.again = !document.getElementById('bAway').disabled; return o; });
  ok(!aw.none && aw.on && aw.before == 'Aidle,Bloading' && /3 changes/.test(aw.txt) && /To do → Doing/.test(aw.txt) && /new/.test(aw.txt), 'back after changes: the yard starts from what you last saw and lists what changed (.97) ' + JSON.stringify(aw));
  ok(aw.after == 'Aloading,Bdeliver,Cidle,Didle' && aw.off && aw.seen == 4 && aw.again, 'Skip goes straight to now; the list can be opened again (.97)');
  ok(/LEW\\u2019S  WAREHOUSE/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'yard', 'yard.html'), 'utf8')) && !/WH-01/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'yard', 'yard.html'), 'utf8')), 'warehouse sign says LEW\'S WAREHOUSE');
  ok(await yp.evaluate(() => /Dock 1/.test(document.getElementById('docks').innerText) && /of 4 in use/.test(document.getElementById('docks').innerText)), 'docks board lists the 4 docks');
  await yp.close();
};
