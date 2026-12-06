// Tasks <-> Delegate: one checklist (changes go both ways, new / deleted items too), the same code (TL-...) with old codes still found, a code clash flagged; Delegate as cards per task (or one table), no tick boxes - rows picked like My Sets
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(500); const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const a = blank(); a.title = '30000 Series update'; a.who = 'Lew'; addTask(a); for (let i = 0; i < 5; i++) a.subs.push({ code: a.code + '.' + (i + 1), title: '5013-KEO-T1-ZZ-SEC-INT-' + (30100 + i) + ' – UNIT ' + i, who: 'Lew', status: 'To do', refs: [] });
    const b = blank(); b.title = 'Kitchen change'; b.who = 'Anna'; addTask(b); b.subs = [{ code: b.code + '.1', title: 'Plan', who: 'Anna', status: 'To do', refs: [] }]; save(); });
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(500); const d = page.frame({ url: /delegate\.html/ });
  await d.evaluate(() => { const T = LT.readJson(LT.dataPath('tracker.json')); fromLog(T.tasks[0]); $('send').style.display = 'none'; fromLog(T.tasks[1]); $('send').style.display = 'none'; });
  ok(await d.evaluate(() => data.tasks.map(x => x.code).join() == 'TL-001,TL-002' && findTask('TL-001').subs.map(s => s.code).join() == 'TL-001.1,TL-001.2,TL-001.3,TL-001.4,TL-001.5'), 'delegated tasks keep the Tasks code (TL-001) and the item codes (TL-001.1...)');
  /* Tasks -> Delegate */
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(200);
  await t.evaluate(() => { const a = byCode('TL-001'); a.subs[0].status = 'Done'; a.subs[1].status = 'Doing'; a.subs[2].who = 'Mark'; a.subs.push({ code: 'TL-001.6', title: 'New one', who: '', status: 'To do', refs: [] }); a.subs.splice(4, 1); save(); });
  ok(await d.evaluate(() => { const x = findTask('TL-001').subs; return x[0].status == 'Completed' && x[0].doneOn && x[1].status == 'In progress' && x[2].who == 'Mark' && x.some(s => s.code == 'TL-001.6' && s.title == 'New one') && !x.some(s => s.code == 'TL-001.5'); }), 'a change in the Tasks checklist shows in Delegate straight away: Done → Completed, Doing → In progress, who, a new item, a deleted item');
  /* Delegate -> Tasks */
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(200);
  await d.evaluate(() => { const x = findTask('TL-001'); x.subs[3].status = 'Completed'; x.subs[2].due = '2026-12-20'; x.subs.push({ id: 'n', code: nextSub(x), title: 'Added in Delegate', who: 'Ana', due: '', status: 'Not started', notes: '', refs: [] }); save(); });
  ok(await t.evaluate(() => { const a = byCode('TL-001').subs; return a[3].status == 'Done' && a[2].due == '2026-12-20' && a.some(s => s.title == 'Added in Delegate' && s.who == 'Ana' && /^TL-001\.\d+$/.test(s.code)); }), 'and back: a reply / change in Delegate shows in the Tasks checklist (status, due, a new item)');
  ok(await t.evaluate(() => { const a = byCode('TL-001'), done = a.subs.filter(s => s.status == 'Done').length; const D = LT.readJson(LT.dataPath('delegate.json')).tasks.find(x => x.code == 'TL-001'); return done == D.subs.filter(s => s.status == 'Completed').length && a.subs.length == D.subs.length; }), 'both show the same progress');
  /* the Checklist view also syncs */
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(200);
  await t.evaluate(() => { data.view = 'ck'; data.ckTask = byCode('TL-001').id; data.ckShow = 'all'; render(); }); await t.click('#ckWrap tr[data-ck="4"] .ckst');
  ok(await d.evaluate(() => findTask('TL-001').subs[4].status != 'Not started'), 'clicking a status in the Checklist view updates Delegate too');
  /* old codes still found (replies to older packs) */
  ok(await d.evaluate(() => { const x = { id: 'o', code: 'T009', log: 'TL-002', title: 'Kitchen change', who: 'Anna', status: 'Not started', subs: [{ id: 'q', code: 'T009.1', title: 'Plan', who: 'Anna', status: 'Not started', notes: '', refs: [] }], history: [], refs: [] };
    data.tasks = data.tasks.filter(z => z.code != 'TL-002'); data.tasks.push(x); save(); return x.code == 'TL-002' && findTask('T009') === x && findItem('T009.1').s.code == 'TL-002.1'; }), 'an older delegated task (T009) takes the Tasks code TL-002; T009 / T009.1 in a reply still find it');
  /* one numbering + a clash flagged */
  ok(await d.evaluate(() => { const c = nextCode(); return /^TL-\d{3}$/.test(c) && !LT.readJson(LT.dataPath('tracker.json')).tasks.some(x => x.code == c); }), 'a task made in Delegate gets the next free TL- number (not one Tasks uses)');
  await d.evaluate(() => { data.tasks.push({ id: 'cl', code: 'TL-002', title: 'Another thing', who: 'Ben', status: 'Not started', subs: [], history: [], refs: [] }); LT.saveJson(FILE(), data); });
  await page.click('.nb[data-k="tracker"]'); await t.evaluate(() => { data.view = 'all'; render(); });
  ok(await t.evaluate(() => /TL-002 is also used in Delegate/.test($('main').innerText)), 'a code used by a different task in Delegate is flagged in Tasks: "⚠ TL-002 is also used in Delegate"');
  await d.evaluate(() => { data.tasks = data.tasks.filter(z => z.id != 'cl'); LT.saveJson(FILE(), data); });
  /* cards, no tick boxes, selection like My Sets */
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(200); await d.evaluate(() => { view = 'list'; render(); });
  ok(await d.evaluate(() => document.querySelectorAll('#main .dcard').length == 2 && !document.querySelector('#main input[type=checkbox]') && document.querySelectorAll('.dcard tr.dih').length == 2), 'Delegate: one card per task (its items under it, the column titles in each), no tick boxes');
  const row = (code) => d.evaluate(c => { const r = [...document.querySelectorAll('#main tr[data-r]')].find(x => rowMap[+x.getAttribute('data-r')].s && rowMap[+x.getAttribute('data-r')].s.code == c); return '#main tr[data-r="' + r.getAttribute('data-r') + '"] td.dcode'; }, code);
  await d.click(await row('TL-001.1')); await d.click(await row('TL-001.3'), { modifiers: ['Shift'] });
  ok(await d.evaluate(() => Object.keys(SEL).length == 3 && /3 selected/.test($('sbN').innerText)), 'click + Shift+click: 3 selected');
  await d.click(await row('TL-002.1'), { modifiers: ['Control'] }); ok(await d.evaluate(() => Object.keys(SEL).length == 4), 'Ctrl+click adds one from another card');
  await page.screenshot({ path: out + '/m_delegate_cards.png' });
  await page.keyboard.press('Escape'); ok(await d.evaluate(() => !Object.keys(SEL).length), 'Esc: none');
  await d.click(await row('TL-001.2')); await page.keyboard.press('Control+a'); ok(await d.evaluate(() => Object.keys(SEL).length >= 7), 'Ctrl+A: every item shown');
  await d.click('#bCards'); ok(await d.evaluate(() => !document.querySelector('.dcard') && document.querySelectorAll('#main table.dlist').length == 1 && /One table/.test($('bCards').innerText)), '"Cards" button: switch to one table (and back)');
  await d.click('#bCards');
};
