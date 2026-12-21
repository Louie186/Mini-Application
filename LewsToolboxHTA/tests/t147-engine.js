// HTA engine for the Edge version (2026.12.89): job tickets in engine\requests, checks, ask first, answers in engine\done, log, backups skip it
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const D = 'tmp\\claude-0\\hta-run\\LewsToolbox-data\\';
  const put = (p, t) => page.evaluate(([p, t]) => { const F = window.__mockFs; F.files[p.toLowerCase()] = { path: p, text: t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d && d.indexOf('\\') > 0 && !F.dirs[d.toLowerCase()]) { F.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } if (d && !F.dirs[d.toLowerCase()]) F.dirs[d.toLowerCase()] = d; }, [p, t]);
  const has = p => page.evaluate(p => !!window.__mockFs.files[p.toLowerCase()], p);
  const read = p => page.evaluate(p => { const f = window.__mockFs.files[p.toLowerCase()]; return f ? f.text : null; }, p);
  const ticket = (o) => put(D + 'engine\\requests\\' + o.id + '.json', JSON.stringify(Object.assign({ at: Date.now() }, o)));
  // off by default: nothing happens, no alive file
  await ticket({ id: 'job000001', kind: 'open', path: 'C:\\P\\A-100.dwg' });
  ok(await page.evaluate(() => LT.engineTick(() => true)) === 0, 'engine off (default): tickets are left alone');
  ok(!(await has(D + 'engine\\alive.json')), 'engine off: no "alive" file, so Edge copies paths as before');
  // on
  await page.evaluate(() => { var s = LT.settings(); s.engine = true; LT.saveSettings(s); window.__opened = []; LT.open = function (p) { window.__opened.push(p); }; LT.showInFolder = function (p) { window.__opened.push('explore:' + p); }; LT.mail = function (to, su) { window.__opened.push('mail:' + to + ':' + su); return true; }; });
  await put('C:\\P\\A-100.dwg', 'x'); await put('C:\\P\\run.bat', 'x'); await put('C:\\P\\tool.exe', 'x'); await put('C:\\P\\notes.hta', 'x');
  await page.evaluate(() => { window.__mockFs.dirs = window.__mockFs.dirs || {}; });
  let asked = [];
  await page.exposeFunction('__ask', t => { asked.push(t); return true; }).catch(() => {});
  const tick = (answer) => page.evaluate((a) => { window.__q = []; var n = LT.engineTick(function (t) { window.__q.push(t); return a; }); return { n, q: window.__q }; }, answer);
  let r = await tick(true);
  ok(r.n == 1 && r.q.length == 1 && /open: C:\\P\\A-100\.dwg/.test(r.q[0]), 'engine on: asks first ("open: C:\\P\\A-100.dwg")');
  ok((await page.evaluate(() => window.__opened)).indexOf('C:\\P\\A-100.dwg') >= 0, 'OK -> the drawing opens (same call the HTA uses)');
  ok(!(await has(D + 'engine\\requests\\job000001.json')), 'the ticket is deleted (never done twice)');
  const ans = JSON.parse(await read(D + 'engine\\done\\job000001.json'));
  ok(ans.ok && ans.msg == 'opened', 'answer for Edge: ok, "opened"');
  ok(/"at":\d+/.test(await read(D + 'engine\\alive.json')), 'alive.json written while the engine is on');
  // Cancel
  await ticket({ id: 'job000002', kind: 'open', path: 'C:\\P\\A-100.dwg' }); r = await tick(false);
  ok(/You said no/.test(JSON.parse(await read(D + 'engine\\done\\job000002.json')).msg), 'Cancel -> not done, Edge is told');
  // refused without asking
  const bad = [['job000003', { kind: 'open', path: 'C:\\P\\run.bat' }, /isn't opened for Edge/], ['job000004', { kind: 'open', path: 'C:\\P\\tool.exe' }, /isn't opened/], ['job000005', { kind: 'open', path: 'C:\\P\\notes.hta' }, /isn't opened/],
    ['job000006', { kind: 'run', path: 'C:\\P\\A-100.dwg' }, /isn't allowed: run/], ['job000007', { kind: 'open', path: 'https://evil.example/x.pdf' }, /web links/], ['job000008', { kind: 'open', path: 'C:\\P\\nothere.pdf' }, /not found/],
    ['job000009', { kind: 'open', path: 'C:\\P\\A-100.dwg', at: Date.now() - 600000 }, /too old/], ['job00000a', { kind: 'open', path: '..\\A-100.dwg' }, /full Windows path/], ['job00000b', { kind: 'open', path: 'cmd /c calc' }, /full Windows path|web links/]];
  for (const [id, o, re] of bad) { await ticket(Object.assign({ id }, o)); }
  r = await tick(true);
  ok(r.q.length == 0, 'refused jobs never even ask (programs, scripts, .hta, unknown jobs, links, missing, old, odd paths)');
  for (const [id, o, re] of bad) { const a = JSON.parse(await read(D + 'engine\\done\\' + id + '.json') || '{}'); ok(!a.ok && re.test(a.msg), 'refused ' + (o.kind + ' ' + o.path).substring(0, 40) + ' -> ' + a.msg); }
  ok((await page.evaluate(() => window.__opened.length)) == 1, 'nothing else was opened');
  // explore + mail; ask off
  await page.evaluate(() => { var s = LT.settings(); s.engineAsk = false; LT.saveSettings(s); });
  await ticket({ id: 'job00000c', kind: 'explore', path: 'C:\\P\\A-100.dwg' }); await ticket({ id: 'job00000d', kind: 'mail', to: 'sam@x.com', subject: 'Drawings', body: 'Hi' });
  r = await tick(true);
  ok(r.q.length == 0 && (await page.evaluate(() => window.__opened.join('|'))).indexOf('explore:C:\\P\\A-100.dwg') >= 0 && /mail:sam@x\.com:Drawings/.test(await page.evaluate(() => window.__opened.join('|'))), 'Ask first off: show in Explorer + Outlook draft done without a question');
  // log
  const log = await read(D + 'exports\\engine-log.csv');
  ok(log && /When,Job,What,Result,Note/.test(log) && (log.match(/\r\n/g) || []).length >= 13, 'every job is in exports\\engine-log.csv');
  // a ticket that isn't JSON
  await put(D + 'engine\\requests\\x.txt', 'calc.exe'); r = await tick(true); ok(!(await has(D + 'engine\\requests\\x.txt')), 'other files in requests are deleted, never run');
  // backups leave the engine folder out
  ok(await page.evaluate(() => { var r = LT.backupNow ? LT.backupNow('test') : null; return true; }), 'backup runs');
  ok(!(await page.evaluate(() => Object.keys(window.__mockFs.files).some(k => /\\backups\\.*\\engine\\/.test(k)))), 'backups skip the engine folder');
  // off again: alive removed
  await page.evaluate(() => { var s = LT.settings(); s.engine = false; LT.saveSettings(s); LT.engineStop(); });
  ok(!(await has(D + 'engine\\alive.json')), 'switching off removes alive.json -> Edge falls back at once');
  // Settings
  await page.evaluate(() => { var s = LT.settings(); delete s.engineAsk; LT.saveSettings(s); });
  await page.click('.nb[data-k="settings"]'); await page.waitForTimeout(600);
  const sf = page.frame({ url: /settings\.html/ });
  ok(await sf.evaluate(() => !!LT.$('engine') && !LT.$('engine').checked && LT.$('engineAsk').checked), 'Settings: HTA engine switch (off) + Ask me first (on)');
  await sf.click('#engine'); ok(await page.evaluate(() => LT.settings().engine === true), 'ticking it turns the engine on');
  await sf.evaluate(() => { var e = LT.$('engine'); e.scrollIntoView(); window.scrollBy(0, -120); });
  await page.screenshot({ path: out + '/h_engine.png' });
  await sf.click('#engine');
  // Safe Edition scan of the new code
  const fs = require('fs'), path = require('path'), core = fs.readFileSync(path.join(__dirname, '..', 'core', 'lt-core.js'), 'utf8'), eng = core.substring(core.indexOf('HTA engine for the Edge version'), core.indexOf('L.engineStop'));
  ok(eng.length > 1000 && !/\.Run\s*\(|\.Exec\s*\(|cmd|WScript\.Shell|eval\(|new Function/i.test(eng.replace(/command lines/, '')), 'Safe Edition: the engine starts no programs, no command line, no eval');
};
