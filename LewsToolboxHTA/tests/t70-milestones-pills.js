// Workflow: milestones (under the tasks that feed them, countdown, at risk), pills on the right: My set, Incoming folder (new files pulse), waiting on someone outside
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    add('C:\\Tasks\\TL-001\\Incoming\\markup-1.pdf'); add('C:\\Tasks\\TL-001\\Incoming\\markup-2.pdf'); add('C:\\Tasks\\TL-001\\Incoming\\markup-3.pdf');
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' }); LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: {}, sets: [{ id: 's1', name: 'Resi Plans', keys: [] }], models: [] }); });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const day = n => LT.iso(new Date(Date.now() + n * 864e5)), mk = (title, due, n, done) => { const x = blank(); x.title = title; x.project = 'Akala'; x.due = due; for (let i = 0; i < n; i++) x.subs.push({ code: '', title: 'item ' + i, status: i < done ? 'Done' : 'To do', refs: [] }); addTask(x); return x; };
    const a = mk('40000 Series update', day(2), 89, 34), b = mk('30000 Series update', day(9), 10, 2), c = mk('Resi plans printing', day(12), 3, 0), d = mk('Facade RFI', day(20), 0, 0);
    a.midp = { set: 's1' }; a.folder = 'C:\\Tasks\\TL-001'; a.created = '2026-01-01'; b.status = 'Waiting'; b.waitingOn = 'MEP consultant'; b.waitSince = LT.iso(new Date(Date.now() - 6 * 864e5));
    linkTasks(a, c, ''); linkTasks(b, c, ''); data.miles = [{ id: 'm1', name: 'IFC Submission', date: day(15) }]; c.ms = 'm1'; data.view = 'flow'; data.flTray = true; save(); render(); window.__ids = [a.id, b.id, c.id, d.id]; });
  await page.waitForTimeout(300);
  const ms = await t.evaluate(() => { const m = document.querySelector('.fms[data-fms="m1"]'), c = document.querySelector('[data-fl="' + window.__ids[2] + '"]'); return m && { txt: m.innerText.replace(/\s+/g, ' '), below: m.offsetTop > c.offsetTop + c.offsetHeight, cls: m.className, edges: document.querySelectorAll('path.fe-ms').length }; });
  ok(ms && /IFC Submission/.test(ms.txt) && /15 days/.test(ms.txt) && ms.below && ms.edges == 1, 'milestone pill under the task that feeds it, with a countdown (15 days): ' + (ms && ms.txt));
  ok(/at risk/.test(ms.txt) && /r-warn|r-bad/.test(ms.cls), '... at risk: a task before it (TL-001) is at risk');
  const pills = await t.evaluate(() => [...document.querySelectorAll('.fip')].map(p => p.getAttribute('data-fip').split('|')[0] + ':' + p.innerText.replace(/\s+/g, ' ')));
  ok(pills.some(p => /^set:\S* ?Resi Plans 34\/89/.test(p)), 'My set pill: Resi Plans 34/89 ✔');
  ok(pills.some(p => /^inc:\S* ?Incoming 3 new/.test(p)) && await t.evaluate(() => !!document.querySelector('.fip.new .pulse')), 'Incoming pill: 3 new files, pulsing');
  ok(pills.some(p => /^wait:\S* ?MEP consultant 6 days/.test(p)), 'waiting-on pill: MEP consultant · 6 days');
  ok(await t.evaluate(() => { const r = [...document.querySelectorAll('#flIn .fn, #flIn .fpp, #flIn .fip, #flIn .fms')].map(e => [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]); for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], b = r[j]; if (a[0] < b[2] - 2 && b[0] < a[2] - 2 && a[1] < b[3] - 2 && b[1] < a[3] - 2) return false; } return true; }), 'nothing overlaps (cards, people pills, right pills, milestone)');
  await page.screenshot({ path: out + '/milestone_pills.png' });
  // click the Incoming pill: opens the folder, marks the files seen
  await t.evaluate(() => { window.__op = ''; LT.open = p => { window.__op = p; }; document.querySelector('.fip[data-fip^="inc|"]').click(); });
  ok(await t.evaluate(() => /TL-001\\Incoming$/.test(window.__op) && /Incoming 3 files/.test(document.querySelector('.fip[data-fip^="inc|"]').innerText.replace(/\s+/g, ' '))), 'click Incoming: the folder opens; the pulse goes (3 files, none new)');
  // drag a task's dot onto the milestone
  await t.evaluate(() => { const c = $('flCan'), m = document.querySelector('.fms'); c.scrollLeft = Math.max(0, m.offsetLeft - 300); c.scrollTop = Math.max(0, m.offsetTop - 300); });
  const fr = await page.evaluate(() => { const b = [...document.querySelectorAll('iframe')].find(x => /tracker/.test(x.src)).getBoundingClientRect(); return [b.left, b.top]; });
  const dd = await t.evaluate(() => { const a = document.querySelector('#flTrayL [data-flu="' + window.__ids[3] + '"] .fdot').getBoundingClientRect(), b = document.querySelector('.fms').getBoundingClientRect(); return [a.left + 6, a.top + 6, b.left + 60, b.top + 20]; });
  await page.mouse.move(fr[0] + dd[0], fr[1] + dd[1]); await page.mouse.down(); await page.mouse.move(fr[0] + dd[2], fr[1] + dd[3], { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  ok(await t.evaluate(() => byId(window.__ids[3]).ms == 'm1' && document.querySelectorAll('path.fe-ms').length == 2 && !document.querySelector('#flTrayL [data-flu="' + window.__ids[3] + '"]')), 'drag a task\'s ● onto the milestone: it feeds it (joins that group, a 2nd arrow into the milestone)');
  // click the milestone: its details
  await t.evaluate(() => document.querySelector('.fms').click()); await page.waitForTimeout(80);
  ok(await t.evaluate(() => /IFC Submission/.test($('flSide').innerText) && /Tasks that feed it \(2\)/i.test($('flSide').innerText) && /Change the date/.test($('flSide').innerText)), 'click the milestone: the tasks that feed it, rename / change date / delete');
  await page.screenshot({ path: out + '/milestone_side.png' });
  // a task due after the milestone = at risk
  await t.evaluate(() => { byId(window.__ids[3]).due = LT.iso(new Date(Date.now() + 30 * 864e5)); save(); render(); });
  ok(await t.evaluate(() => /due after it/.test($('flSide').innerText) && /r-bad/.test(document.querySelector('.fms').className)), 'a task due after the milestone: red, "due after it!"');
  ok(/🏁 IFC Submission/.test(await t.evaluate(() => flText())), 'Copy as text includes the milestone');
};
