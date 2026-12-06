// Tasks > Checklist view: every checklist item as a row - edit the item, who, due, status in place; add items (paste many); tick rows (shift-click) and change them together
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const mk = (title, n) => { const x = blank(); x.title = title; x.project = 'Akala'; addTask(x); for (let i = 0; i < n; i++) x.subs.push({ code: x.code + '.' + (i + 1), title: '5013-KEO-T1-ZZ-PLN-INT-' + (40000 + i) + ' - plan', who: '', status: 'To do', refs: [] }); return x; };
    window.__a = mk('40000 Series update', 6).id; window.__b = mk('30000 Series update', 3).id; save(); render(); });
  await t.click('#views [data-v="ck"]'); await page.waitForTimeout(200);
  ok(await t.evaluate(() => document.querySelectorAll('.cksec').length == 2 && document.querySelectorAll('tr[data-ck]').length == 9 && /0 \/ 6 done/.test(document.querySelector('.cksec').innerText)), '☑ Checklist: every open task with a checklist, one row per item (9), "0 / 6 done"');
  ok(await t.evaluate(() => { const r = document.querySelector('#ckWrap tr[data-ck="0"]'); return r.querySelector('.ckdw').innerText == '5013-KEO-T1-ZZ-PLN-INT-40000' && r.querySelector('input[data-ckf="title"]').value == 'plan' && /Drawing/.test(document.querySelector('.ckt tr').innerText) && /Description/.test(document.querySelector('.ckt tr').innerText); }), 'drawing items: the number in its own Drawing column, the description separate');
  // edit in place: who, due, title, status
  const row = (i) => '#ckWrap tr[data-ck="' + i + '"]';
  await t.fill(row(0) + ' input[data-ckf="who"]', 'Ana'); await t.press(row(0) + ' input[data-ckf="who"]', 'Tab');
  await t.fill(row(0) + ' input[data-ckf="due"]', '15/12'); await t.press(row(0) + ' input[data-ckf="due"]', 'Tab');
  await t.fill(row(1) + ' input[data-ckf="title"]', 'plan (revised)'); await t.press(row(1) + ' input[data-ckf="title"]', 'Enter');
  ok(await t.evaluate(() => { const s = byId(window.__a).subs; return s[0].who == 'Ana' && /-12-15$/.test(s[0].due) && s[1].title == '5013-KEO-T1-ZZ-PLN-INT-40001 \u2013 plan (revised)' && document.activeElement.getAttribute('data-ckf') == 'title'; }), 'type in the row: who, due (15/12), the item text - Enter goes to the next item');
  await t.click(row(2) + ' .ckst'); await t.click(row(2) + ' .ckst');
  ok(await t.evaluate(() => byId(window.__a).subs[2].status == 'Done' && /1 \/ 6 done/.test(document.querySelector('.cksec').innerText)), 'click the status: To do → Doing → Done; the progress updates');
  // add items: paste several lines
  await t.fill('[data-ckadd="' + await t.evaluate(() => window.__b) + '"]', 'Elevation A\nElevation B'); await t.press('[data-ckadd="' + await t.evaluate(() => window.__b) + '"]', 'Enter'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const s = byId(window.__b).subs; return s.length == 5 && s[3].title == 'Elevation A' && s[4].code == byId(window.__b).code + '.5'; }), 'add items: paste 2 lines + Enter = 2 new items, numbered');
  // tick rows and change together
  await t.click(row(3) + ' td.ckc'); await t.click(row(5) + ' td.ckc', { modifiers: ['Shift'] });
  ok(await t.evaluate(() => ckSel().length == 3 && $('ckAct').style.display != 'none' && /With the 3 selected/.test($('ckAct').innerText)), 'click a row, shift-click another: 3 selected; a "With the 3 selected…" drop-down appears');
  await page.screenshot({ path: out + '/checklist_view.png' });
  await t.evaluate(() => { window.prompt = () => 'North Egypt'; }); await t.selectOption('#ckAct', 'who'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => byId(window.__a).subs.concat(byId(window.__b).subs).filter(s => s.who == 'North Egypt').length == 3 && !ckSel().length), 'With the ticked > Who: all 3 get "North Egypt"');
  await t.click(row(3) + ' td.ckc'); await t.click(row(4) + ' td.ckc', { modifiers: ['Shift'] }); await t.selectOption('#ckAct', 'Done'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => byId(window.__a).subs.filter(s => s.status == 'Done').length == 3 && document.querySelectorAll('.cksec')[0].querySelectorAll('tr[data-ck]').length == 3), 'Mark done: done items leave the "still to do" list');
  // filters
  await t.selectOption('#ckS', 'all'); await t.selectOption('#ckW', 'North Egypt'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => document.querySelectorAll('tr[data-ck]').length == 3), 'Show: everything + Who: North Egypt = their 3 items');
  await t.selectOption('#ckW', ''); await t.selectOption('#ckT', await t.evaluate(() => window.__b)); await page.waitForTimeout(100);
  ok(await t.evaluate(() => document.querySelectorAll('.cksec').length == 1 && document.querySelectorAll('tr[data-ck]').length == 5), 'pick one task: only its checklist');
  // delete + move
  await t.evaluate(() => { window.confirm = () => true; }); await t.click(row(4) + ' .ckx'); await page.waitForTimeout(80);
  ok(await t.evaluate(() => byId(window.__b).subs.length == 4), '✕ deletes an item');
  await t.selectOption('#ckT', ''); await t.click(row(0) + ' td.ckc'); await t.evaluate(() => { window.prompt = () => byId(window.__b).code; }); await t.selectOption('#ckAct', 'move'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => byId(window.__a).subs.length == 5 && byId(window.__b).subs.length == 5), 'Move to another task: the ticked item goes to that task');
  ok(await t.evaluate(() => { const j = LT.readJson(LT.dataPath('tracker.json')); return j.tasks.find(x => x.id == window.__b).subs.length == 5; }), 'everything is saved');
};
