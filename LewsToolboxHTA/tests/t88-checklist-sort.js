// Tasks > Checklist view: click a column title to sort (A-Z, again Z-A, again the checklist's own order); empty ones last; only the view - the items keep their numbers
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 900 });
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (n, tower, typo, model) => { D[n] = { num: n, title: 't', tower, typo, model, ok: true, inMidp: true }; };
    put('5013-KEO-T1-ZZ-SEC-INT-30110', 'T1', '1BRB', 'INT-21001'); put('5013-KEO-T2-ZZ-SEC-INT-30140', 'T2', '1BRA', 'INT-22000'); put('5013-KEO-T1-ZZ-PLN-INT-40530', 'T1', '1BRD', 'INT-21003');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] }); });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const a = blank(); a.title = 'Kitchen material change'; addTask(a); const y = new Date().getFullYear();
    const it = (c, n, d, due, who) => ({ code: c, title: n + ' – ' + d, status: 'To do', refs: [], dwg: n, due: due, who: who });
    a.subs = [it('TL-001.1', '5013-KEO-T1-ZZ-SEC-INT-30110', 'UNIT TYPE 1 BR - Type B', y + '-12-20', 'Mark'), it('TL-001.2', '5013-KEO-T2-ZZ-SEC-INT-30140', 'SV UNIT TYPE 1 BR - Type A', '', 'Anna'),
      it('TL-001.10', '5013-KEO-T1-ZZ-PLN-INT-40530', 'ENLARGED KITCHEN DRAWING - TYPE 4', y + '-12-05', '')];
    data.view = 'ck'; data.ckTask = a.id; data.ckSort = null; save(); render(); });
  const order = () => t.evaluate(() => [...document.querySelectorAll('.ckt tr[data-ck] td.ckc')].map(x => x.innerText.trim()).join());
  ok(await order() == 'TL-001.1,TL-001.2,TL-001.10', 'the checklist\'s own order to start');
  await t.click('.cksh[data-cksort="typo"]');
  ok(await order() == 'TL-001.2,TL-001.1,TL-001.10' && await t.evaluate(() => /Typology ▲/.test(document.querySelector('.cksh.on').innerText)), 'click Typology: A-Z (1BRA, 1BRB, 1BRD), ▲ on the title');
  await t.click('.cksh[data-cksort="typo"]'); ok(await order() == 'TL-001.10,TL-001.1,TL-001.2', 'click again: Z-A ▼');
  await t.click('.cksh[data-cksort="typo"]'); ok(await order() == 'TL-001.1,TL-001.2,TL-001.10' && !(await t.evaluate(() => document.querySelector('.cksh.on'))), 'a third time: back to the checklist\'s own order');
  await t.click('.cksh[data-cksort="due"]'); ok(await order() == 'TL-001.10,TL-001.1,TL-001.2', 'Due: earliest first, no date last');
  await t.click('.cksh[data-cksort="no"]'); await t.click('.cksh[data-cksort="no"]'); ok(await order() == 'TL-001.10,TL-001.2,TL-001.1', 'No. Z-A: 10 after 2 (numbers in order, not as text)');
  await t.click('.cksh[data-cksort="desc"]'); ok(await order() == 'TL-001.10,TL-001.2,TL-001.1', 'Description A-Z');
  await t.click('.cksh[data-cksort="who"]'); ok(await order() == 'TL-001.2,TL-001.1,TL-001.10', 'Who A-Z, nobody last');
  /* the ticks and edits still go to the right item */
  await t.click('.ckt tr[data-ck="0"] input[data-cks]'); await t.click('.ckt tr[data-ck="0"] .ckst');
  ok(await t.evaluate(() => byCode('TL-001').subs[1].status != 'To do' && byCode('TL-001').subs.map(s => s.code).join() == 'TL-001.1,TL-001.2,TL-001.10'), 'sorted, the row you change is still the right item; the items keep their numbers and order');
  await page.screenshot({ path: out + '/m_checklist_sort.png' });
  ok(await t.evaluate(() => { const s = data.ckSort; render(); return data.ckSort && data.ckSort.c == s.c && /Who ▲/.test(document.querySelector('.cksh.on').innerText); }), 'the sort is remembered');
};
