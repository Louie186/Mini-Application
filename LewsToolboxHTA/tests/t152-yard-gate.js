// Live yard (2026.12.100): tunnels, the entry with two barriers, trucks that arrive and leave by road; version order .99 < .100
module.exports = async ({ page }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const yp = await page.context().newPage(), errs = []; yp.on('pageerror', e => errs.push(e.message)); await yp.setViewportSize({ width: 640, height: 400 });
  await yp.goto('file://' + require('path').join(__dirname, '..', 'yard', 'yard.html')); await yp.waitForTimeout(1500);
  // .100: a new task's truck comes out of the tunnel and in through the gate; one that no longer has a bay leaves through OUT
  const gt = await yp.evaluate(async () => { const Y = __yard, w = ms => new Promise(r => setTimeout(r, ms)), T = (id, st, on) => ({ id, code: id, name: 'Task ' + id, st, status: st == 'deliver' ? 'Done' : 'To do', doneOn: on || '', subs: [] });
    let n = 9e14; const f = l => yardFeed({ updated: n++, theme: 'light', tasks: JSON.parse(JSON.stringify(l)) }), o = { road: false, turn: false, out: false, up: [0, 0], gap: 9e9, x0: 9e9 };
    const L = [T('P', 'idle')]; for (let i = 1; i <= 15; i++) L.push(T('H' + i, 'deliver', '2026-12-' + ('0' + i).slice(-2))); localStorage.removeItem('lt-yard-seen'); f(L); await w(300); if (Y.away) Y.skipAway(); await w(100);
    o.atOnce = Y.tasks.length == 16 && Y.tasks.every(t => t.g.visible && !t.arr); L.push(T('N', 'idle'), T('H16', 'deliver', '2026-12-20')); f(L);
    for (let k = 0; k < 900; k++) { const N = Y.tasks.find(t => t.id == 'N'); if (N.g.visible) o.x0 = Math.min(o.x0, N.g.position.x); if (N.arr == 'road') o.road = true; if (N.arr == 'turn') o.turn = true; if (Y.outs.length) o.out = Y.outs[0].id; o.up = o.up.map((u, i) => Math.max(u, Y.gateUp[i])); o.gap = Math.min(o.gap, Y.minGap());
      if (!Y.outs.length && !Y.holder && !Y.queue.length && !Y.tasks.some(t => t.arr)) break; await w(80); }
    o.left = Y.outs.length; o.home = Y.tasks.filter(t => t.at && t.at.kind == t.st).length; o.n = Y.tasks.length; return o; });
  ok(gt.atOnce && gt.road && gt.turn && gt.x0 < -66 && gt.up[0] > .9, 'a new truck starts inside the tunnel, drives the road and goes in when the barrier is up (.100) ' + JSON.stringify(gt));
  ok(gt.out == 'H1' && gt.up[1] > .9 && gt.left == 0 && gt.home == 17 && gt.n == 17, 'History full: the oldest truck leaves through OUT and is gone, everyone else is parked (.100)');
  ok(gt.gap > 0, 'nothing bumps on the main road (.100): ' + gt.gap);
  ok(await page.evaluate(() => LT.verOlder('2026.12.99', '2026.12.100') && !LT.verOlder('2026.12.100', '2026.12.99') && !LT.verOlder('2026.12.100', '2026.12.100') && LT.verOlder('2026.12.100', '2027.1.1')), 'version .100 counts as newer than .99 (.100)');
  ok(await yp.evaluate(() => { const p = __yard.poster; return p.userData.ready && p.position.x > 15.3 && p.position.x < 21 && p.geometry.parameters.width < 1.2; }), 'the small poster is on the wall right of Dock 4, picture loaded (.101)');
  ok(/fillText\('LEW QT'/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'yard', 'yard.html'), 'utf8')), 'the poster says LEW QT (.102)');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await yp.close();
};
