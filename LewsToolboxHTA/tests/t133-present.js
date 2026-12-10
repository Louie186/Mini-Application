// 🎤 Present tab (Lew, .73): packs, agenda points, files to open (1-9), snips, Check pack (missing / newer revision + swap), Present view (one point, N hides notes,
// arrows, timer, quick ACTION/DECISION, Discussed / Next time), After -> Tasks > Meetings (nothing made until Create tasks), Copy as next meeting. Files are never changed.
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const F = 'c:\\proj\\akala\\';
  await page.evaluate((F) => { const fs = window.__mockFs, add = (p, t, tm) => { fs.files[p.toLowerCase()] = { path: p, text: t || 'x', time: tm || Date.now() - 86400000 }; };
    fs.dirs[(F + 'drawings').toLowerCase()] = true; fs.dirs['c:\\proj'] = true; fs.dirs['c:\\proj\\akala'] = true;
    add(F + 'drawings\\5013-KEO-T1-L03-DR-M-50210_C01.pdf', 'old', Date.now() - 5 * 86400000); add(F + 'drawings\\5013-KEO-T1-L03-DR-M-50210_C02.pdf', 'new', Date.now() - 86400000);
    add(F + 'drawings\\5013-KEO-T1-ZZ-SEC-INT-30110_T2.pdf'); add(F + 'AKL-ID-X-FED-L03.nwd'); add(F + 'snip1.png'); add(F + 'snip2.png'); }, F);
  const tabs = await page.evaluate(() => [...document.querySelectorAll('.nb')].map(n => n.getAttribute('data-k')));
  ok(tabs.includes('present'), 'Present is a tab in the side bar');
  await page.click('.nb[data-k="present"]'); await page.waitForTimeout(700);
  const t = page.frame({ url: /present\.html/ });
  ok(await t.evaluate(() => /New pack/.test(document.getElementById('pMain').innerText)), 'empty: tells you to make a pack');
  await t.evaluate(() => { window.prompt = () => 'Coordination #13'; }); await t.click('#bNew');
  await t.evaluate(() => { window.prompt = () => null; }); await t.click('#bPt'); await t.click('#bPt');
  let d = await t.evaluate(() => D);
  ok(d.packs.length == 1 && d.packs[0].title == 'Coordination #13' && d.packs[0].points.length == 2, 'new pack + 2 points');
  // add files the way Lew does: Copy as path -> + Paste paths (the first point)
  await t.click('#agL .ag[data-p]');
  await t.evaluate((F) => { window.clipboardData = { getData: () => '"' + F + 'AKL-ID-X-FED-L03.nwd"\r\n"' + F + 'drawings\\5013-KEO-T1-ZZ-SEC-INT-30110_T2.pdf"\r\n"' + F + 'drawings\\5013-KEO-T1-L03-DR-M-50210_C01.pdf"' }; document.getElementById('qT').value = 'Clash L03 grid C4 - duct vs beam'; document.getElementById('qT').onchange(); }, F);
  await t.click('#aPaste');
  await t.evaluate((F) => { const q = pt(); q.snips.push({ path: F + 'snip1.png', cap: 'Clash view from NW' }, { path: F + 'snip2.png', cap: '' }); q.talk = '• Duct hits beam by 120 mm\n• Option A: drop duct'; q.need = 'ACTION: @MEP reroute duct by Fri'; save(); render(); }, F);
  d = await t.evaluate(() => D.packs[0].points[0]);
  ok(d.refs.length == 3 && d.title.indexOf('Clash') == 0, 'Paste paths: 3 files on the point');
  ok(await t.evaluate(() => document.querySelectorAll('#tiles .tile').length == 3 && document.querySelector('#tiles .tile .k').innerText == '1'), 'files show as tiles numbered 1-3');
  // check pack
  await t.evaluate((F) => { const q = D.packs[0].points[1]; q.refs.push({ path: F + 'gone.pdf', cap: '' }); save(); }, F);
  await t.click('#bChk');
  ok(await t.evaluate(() => /4 files OK/.test($('pChk').innerText) && /1 newer revision/.test($('pChk').innerText) && /1 missing/.test($('pChk').innerText)), 'Check pack: 4 OK (2 files + 2 snips) · 1 newer revision · 1 missing: ' + await t.evaluate(() => $('pChk').innerText));
  ok(await t.evaluate(() => /C02 is in the folder/.test(document.querySelector('#tiles .tile.tbad').innerText)), 'the old C01 tile is red: "C02 is in the folder – swap?"');
  await t.evaluate(() => { window.confirm = () => true; document.querySelector('[data-sw]').click(); });
  ok(await t.evaluate(() => /_C02\.pdf$/.test(D.packs[0].points[0].refs[2].path)), 'swap → the tile now points at C02');
  ok(await page.evaluate((F) => window.__mockFs.files[(F + 'drawings\\5013-KEO-T1-L03-DR-M-50210_C01.pdf').toLowerCase()].text == 'old', F), 'the files themselves are not changed');
  // open a file
  await t.evaluate(() => { window.__opened = []; LT.open = p => window.__opened.push(p); });
  await t.click('#tiles .tile[data-o="0"]');
  ok(await t.evaluate(() => /FED-L03\.nwd$/.test(window.__opened[0])), 'click a tile → opens the file in its own program');
  // Present
  await t.click('#bGo');
  ok(await t.evaluate(() => document.body.className.indexOf('showing') >= 0 && /Clash L03/.test($('sH').innerText) && /Point 1 of 2/.test($('sOf').innerText)), 'Start presenting: one point, big title, "Point 1 of 2"');
  ok(await t.evaluate(() => !!document.querySelector('#sBig img') && document.querySelectorAll('#sTh img').length == 2 && document.querySelectorAll('#sTiles .stl').length == 3), 'snip shown big + 2 thumbs + 3 file tiles');
  await t.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('2');
  ok(await t.evaluate(() => /30110_T2\.pdf$/.test(window.__opened[1])), 'key 2 opens the 2nd file');
  await page.keyboard.press('n'); ok(await t.evaluate(() => /nonotes/.test(document.body.className) && getComputedStyle($('sNotes')).display == 'none'), 'N hides my notes');
  await page.keyboard.press('n'); ok(await t.evaluate(() => getComputedStyle($('sNotes')).display != 'none' && /Duct hits beam/.test($('sTalk').innerText)), 'N again shows them (talking points)');
  ok(await t.evaluate(() => /\u23f1 0:0\d \/ 10:00/.test($('sTm').innerText)), 'timer for the point: ' + await t.evaluate(() => $('sTm').innerText));
  await t.click('#sBtns [data-q="DECISION: "]'); await page.keyboard.type('ceiling stays at 2850');
  await t.evaluate(() => { $('sQ').onchange(); }); await t.click('#sBtns [data-st="done"]'); await page.waitForTimeout(400);
  ok(await t.evaluate(() => S.i == 1 && D.packs[0].points[0].st == 'done' && /DECISION: ceiling stays at 2850/.test(D.packs[0].points[0].quick)), '+ DECISION typed and ✔ Discussed → saved, moves to point 2');
  await t.click('#sBtns [data-st="next"]');
  await t.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('ArrowLeft');
  ok(await t.evaluate(() => S.i == 0), '← goes back a point');
  // test pictures (the mock disk has no real images) - only for the screenshot
  await t.evaluate(() => { const mk = (c1, c2, txt) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 650; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 1200, 650); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, 1200, 650); g.fillStyle = '#bcaaa4'; g.fillRect(540, 120, 120, 420); g.fillStyle = 'rgba(79,195,247,.9)'; g.fillRect(150, 280, 800, 80); g.strokeStyle = '#ff5252'; g.lineWidth = 8; g.strokeRect(530, 260, 140, 120); g.fillStyle = '#fff'; g.font = '28px Segoe UI'; g.fillText(txt, 30, 50); return c.toDataURL(); };
    const a = mk('#90a4ae', '#455a64', 'Navisworks – L03 grid C4'), b = mk('#d7ccc8', '#8d6e63', 'Section A-A');
    document.querySelectorAll('#sBig img, #sTh img').forEach((im, i) => im.src = (i == 0 || i == 1) ? a : b); });
  await page.screenshot({ path: out + '/t133-present.png' });
  await page.keyboard.press('Escape');
  ok(await t.evaluate(() => document.body.className.indexOf('showing') < 0), 'Esc leaves Present');
  // After -> Meetings
  await t.click('#pMode [data-m="after"]');
  ok(await t.evaluate(() => /ACTION: @MEP reroute duct by Fri/.test($('pMain').innerText) && /DECISION: ceiling stays at 2850/.test($('pMain').innerText) && /1 of 2 discussed/.test($('pMain').innerText)), 'After: the notes per point + "1 of 2 discussed"');
  const before = await page.evaluate(() => { const f = document.querySelector('iframe[src*="tracker"]'); return f ? 1 : 0; });
  await t.click('#bSend'); await page.waitForTimeout(900);
  const tr = page.frame({ url: /tracker\.html/ });
  ok(!!tr, 'Send to Meetings opens Tasks');
  const m = await tr.evaluate(() => ({ n: data.meets.length, m: data.meets[data.meets.length - 1], v: data.view, tasks: data.tasks.length }));
  ok(m.v == 'mt' && m.m.title == 'Coordination #13' && /ACTION: @MEP reroute duct by Fri/.test(m.m.text) && /DECISION: ceiling stays/.test(m.m.text), 'Tasks > Meetings has the meeting with the ACTION + DECISION lines');
  ok(m.tasks == 0, 'nothing is made until Create tasks');
  await page.click('.nb[data-k="present"]'); await page.waitForTimeout(400);
  await t.click('#bSend'); await page.waitForTimeout(600);
  ok(await tr.evaluate(() => data.meets.length) == m.n, 'sending again updates the same meeting (no double)');
  // next pack
  await page.click('.nb[data-k="present"]'); await page.waitForTimeout(400); await t.click('#pMode [data-m="after"]'); await t.click('#bNext');
  d = await t.evaluate(() => D);
  const d0 = await t.evaluate(() => D.packs[0].date), w = new Date(d0); w.setDate(w.getDate() + 7);
  ok(d.packs.length == 2 && d.packs[1].title == 'Coordination #14' && d.packs[1].points.length == 1 && /^\u21b7 /.test(d.packs[1].points[0].title) && d.packs[1].date == w.toISOString().slice(0, 10), 'Next pack: #14, a week later, with the 1 point left for next time');
  await t.evaluate(() => { D.sel = D.packs[0].id; save(); }); await t.click('#bCopy');
  d = await t.evaluate(() => D.packs[2]);
  ok(d.points.length == 2 && d.points.every(p => !p.quick && !p.st) && d.points.some(p => p.refs.length == 3), 'Copy as next meeting: same points + files, notes and ticks cleared');
  // long names + many points don't break the layout
  await t.evaluate(() => { const p = pack(); for (let i = 0; i < 25; i++) { const q = newPoint('Point with a very long name number ' + i + ' – 5013-KEO-T1-ZZ-SEC-INT-30110 UNIT TYPE 1 BR TYPE A SECTIONAL ELEVATIONS'); p.points.push(q); } save(); render(); });
  ok(await t.evaluate(() => { const a = $('agL'); return a.scrollWidth <= a.clientWidth + 1 && a.scrollHeight > a.clientHeight; }), '27 points with long names: the list scrolls, no sideways scroll');
  ok(await t.evaluate(() => { const r = $('pBody').getBoundingClientRect(); return r.bottom <= window.innerHeight + 1; }), 'the page fits the window');
  await page.screenshot({ path: out + '/t133-prep.png' });
};
