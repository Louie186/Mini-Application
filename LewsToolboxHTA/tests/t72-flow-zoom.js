// Workflow: a moved card follows when the pills are hidden / shown, and nothing overlaps; hide the details pane; zoom (buttons, Fit, Ctrl + wheel)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' }); LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: {}, sets: [{ id: 's1', name: 'Residential Apartments', keys: [] }, { id: 's2', name: 'Elevations', keys: [] }], models: [] });
    LT.saveJson(LT.dataPath('delegate.json'), { tasks: [], groups: [{ name: 'North Egypt', lead: 'Ana', members: ['Ana', 'Mark', 'Sara'] }] }); });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const mk = (title, n) => { const x = blank(); x.title = title; x.due = LT.today(); for (let i = 0; i < n; i++) x.subs.push({ code: '', title: 'item ' + i, status: 'To do', refs: [] }); addTask(x); return x; };
    const a = mk('40000 Series update', 89), b = mk('30000 Series update', 109), c = mk('Resi plans printing', 3); a.who = 'North Egypt'; a.midp = { set: 's1' }; b.midp = { set: 's2' };
    linkTasks(a, c, ''); linkTasks(b, c, ''); data.view = 'flow'; data.flPeople = true; data.flInfo = true; data.flTray = false; save(); render(); window.__ids = [a.id, b.id, c.id]; });
  await page.waitForTimeout(250);
  const noClash = () => t.evaluate(() => { const r = [...document.querySelectorAll('#flIn .fn, #flIn .fpp, #flIn .fip, #flIn .fms')].map(e => [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]); for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], b = r[j]; if (a[0] < b[2] - 2 && b[0] < a[2] - 2 && a[1] < b[3] - 2 && b[1] < a[3] - 2) return false; } return true; });
  const X = (i) => t.evaluate((i) => document.querySelector('[data-fl="' + window.__ids[i] + '"]').offsetLeft, i);
  // drag TL-002 left, right next to TL-001 (like in your screenshot)
  const fr = await page.evaluate(() => { const b = [...document.querySelectorAll('iframe')].find(x => /tracker/.test(x.src)).getBoundingClientRect(); return [b.left, b.top]; });
  const b2 = await t.evaluate(() => { const r = document.querySelector('[data-fl="' + window.__ids[1] + '"] .ft').getBoundingClientRect(); return [r.left + 30, r.top + 8]; });
  const gap0 = (await X(1)) - (await X(0));
  await page.mouse.move(fr[0] + b2[0], fr[1] + b2[1]); await page.mouse.down(); await page.mouse.move(fr[0] + b2[0] - 400, fr[1] + b2[1], { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(200);
  ok(await noClash(), 'moved a card onto its neighbour: it is pushed clear - nothing overlaps (cards, people pill, My set pills)');
  ok(await t.evaluate(() => { const p = data.flPos[window.__ids[1]]; return p && p.dx != null; }), 'a moved card remembers how far it moved from its own place (not a fixed point)');
  await t.click('#flPpl'); await t.click('#flInf'); await page.waitForTimeout(200);
  const gapOff = (await X(1)) - (await X(0));
  ok(await noClash() && gapOff < gap0 - 150, 'pills hidden: the cards close up (gap ' + gap0 + ' → ' + gapOff + ' px), nothing overlaps');
  await t.click('#flPpl'); await t.click('#flInf'); await page.waitForTimeout(200);
  ok(await noClash(), 'pills shown again: no clash');
  await page.screenshot({ path: out + '/flow_noclash.png' });
  ok(await t.evaluate(() => !document.querySelector('#flIn [marker-end], #flIn [marker-start], #flIn text.flab') && getComputedStyle(document.querySelector('#flIn .fn .fdot')).opacity == '0'), 'plain lines (no arrowheads, no words on them); the ● dots are hidden until you point at a card');
  const hv = await t.evaluate(() => { const r = document.querySelector('[data-fl="' + window.__ids[2] + '"] .ft').getBoundingClientRect(); return [r.left + 20, r.top + 8]; });
  await page.mouse.move(fr[0] + hv[0], fr[1] + hv[1]); await page.waitForTimeout(250);
  ok(await t.evaluate(() => getComputedStyle(document.querySelector('[data-fl="' + window.__ids[2] + '"] .fdot')).opacity == '1'), '... pointing at a card shows its two dots (drag one to connect)');
  await page.screenshot({ path: out + '/flow_lines.png' });
  // hide the details pane
  await t.click('#flSideB'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('flSide').style.display == 'none' && data.flSideOff), '◫ hides the details pane (the boxes get the room)');
  await t.evaluate(() => render()); ok(await t.evaluate(() => $('flSide').style.display == 'none'), '... and it stays hidden');
  await t.click('#flSideB'); ok(await t.evaluate(() => $('flSide').style.display != 'none' && /TL-/.test($('flSide').innerText)), '◫ again: back, with the details');
  // zoom
  const w0 = await t.evaluate(() => $('flIn').getBoundingClientRect().width);
  await t.click('.fzoom [data-fz="+"]'); await t.click('.fzoom [data-fz="+"]'); await page.waitForTimeout(80);
  ok(await t.evaluate((w0) => Math.abs($('flIn').getBoundingClientRect().width - w0 * 1.2) < 3 && $('fzv').innerText == '120%', w0), 'zoom + : 120% (everything bigger)');
  await t.click('.fzoom [data-fz="fit"]'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => { const c = $('flCan'); return $('flZ').offsetWidth <= c.clientWidth && FZ <= 1.2; }), 'Fit: everything fits the view (' + await t.evaluate(() => $('fzv').innerText) + ')');
  const z1 = await t.evaluate(() => FZ), cb = await t.evaluate(() => { const r = $('flCan').getBoundingClientRect(); return [r.left + 200, r.top + 200]; });
  await page.mouse.move(fr[0] + cb[0], fr[1] + cb[1]); await page.keyboard.down('Control'); await page.mouse.wheel(0, -200); await page.keyboard.up('Control'); await page.waitForTimeout(100);
  ok(await t.evaluate((z1) => FZ > z1, z1), 'Ctrl + mouse wheel zooms in');
  await t.evaluate(() => render()); ok(await t.evaluate((z) => Math.abs(FZ - z) < 0.01, await t.evaluate(() => FZ)), 'the zoom is kept');
  // dragging still lands right at another zoom
  await t.evaluate(() => { flZoom(0.7); });
  const k0 = await t.evaluate(() => { const e = document.querySelector('[data-fl="' + window.__ids[2] + '"]'); return [e.offsetLeft, e.offsetTop]; }), b3 = await t.evaluate(() => { const r = document.querySelector('[data-fl="' + window.__ids[2] + '"] .ft').getBoundingClientRect(); return [r.left + 20, r.top + 6]; });
  await page.mouse.move(fr[0] + b3[0], fr[1] + b3[1]); await page.mouse.down(); await page.mouse.move(fr[0] + b3[0], fr[1] + b3[1] + 70, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(150);
  ok(await t.evaluate((k0) => { const e = document.querySelector('[data-fl="' + window.__ids[2] + '"]'); return Math.abs(e.offsetTop - k0[1] - 100) < 4; }, k0), 'at 70% a card moves with the mouse (70 px on screen = 100 px on the canvas)');
  await page.screenshot({ path: out + '/flow_zoom.png' });
};
