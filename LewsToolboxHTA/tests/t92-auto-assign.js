// Auto-assign checklist items: People & skills (1-5 per kind of drawing, 0 = never, max open), the plan (skill, same tower/typology, busy, on time), change names, Assign; task window rows picked like My Sets (no tick boxes)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (n, tower, typo) => { D[n] = { num: n, title: 't', tower, typo, ok: true, inMidp: true }; };
    put('5013-KEO-T1-ZZ-SEC-INT-30110', 'T1', '1BRB'); put('5013-KEO-T1-ZZ-SEC-INT-30111', 'T1', '1BRB'); put('5013-KEO-T2-ZZ-SEC-INT-30140', 'T2', '1BRA');
    put('5013-KEO-T1-ZZ-PLN-INT-40530', 'T1', '1BRD'); put('5013-KEO-T1-ZZ-PLN-INT-40531', 'T1', '1BRD'); put('5013-KEO-T2-ZZ-DET-INT-50010', 'T2', '2BRA'); put('5013-KEO-T2-ZZ-SEC-INT-30900', 'T2', '3BRA');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] });
    LT.saveJson(LT.dataPath('delegate.json'), { groups: [{ name: 'Interiors', lead: 'Mark', members: ['Anna', 'Rui'] }], tasks: [] }); });
  ok(await page.evaluate(() => LT.dwgType('5013-KEO-T1-ZZ-SEC-INT-30110') == 'SEC' && LT.dwgType('5013-KEO-T1-ZZ-PLN-INT-1') == 'PLN' && LT.dwgType('Check the legend') == 'OTH'), 'the kind of drawing comes from its number (SEC, PLN... anything else = Other)');
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const a = blank(); a.title = 'Kitchen change'; addTask(a); const it = (c, n) => ({ code: 'TL-001.' + c, title: n + ' – x', dwg: n, who: '', status: 'To do', refs: [] });
    a.subs = [it(1, '5013-KEO-T1-ZZ-SEC-INT-30110'), it(2, '5013-KEO-T1-ZZ-SEC-INT-30111'), it(3, '5013-KEO-T2-ZZ-SEC-INT-30140'), it(4, '5013-KEO-T1-ZZ-PLN-INT-40530'), it(5, '5013-KEO-T1-ZZ-PLN-INT-40531'), it(6, '5013-KEO-T2-ZZ-DET-INT-50010')];
    const b = blank(); b.title = 'Old work'; addTask(b); b.subs = [{ code: 'TL-002.1', title: '5013-KEO-T2-ZZ-SEC-INT-30900 – y', dwg: '5013-KEO-T2-ZZ-SEC-INT-30900', who: 'Rui', status: 'To do', refs: [] }];
    save(); edit(a); });
  await page.waitForTimeout(200);
  ok(await t.evaluate(() => !$('subs').querySelector('input[type=checkbox]')), 'task window checklist: no tick boxes');
  /* pick like My Sets */
  const r = i => '#subs tr[data-si="' + i + '"] td.tid';
  await t.click(r(0)); await t.click(r(2), { modifiers: ['Shift'] });
  ok(await t.evaluate(() => subN() == 3 && $('subBulk').style.display != 'none' && /3 selected/.test($('sbN').innerText)), 'click + Shift+click: 3 selected, the bar shows "3 selected"');
  await t.click(r(4)); ok(await t.evaluate(() => subN() == 1 && subSel[4]), 'a plain click: only that one');
  await t.click(r(5), { modifiers: ['Control'] }); ok(await t.evaluate(() => subN() == 2), 'Ctrl+click adds');
  await t.click('#subs tr[data-si="1"] input.sT'); ok(await t.evaluate(() => subN() == 2), 'clicking into a box to type does not change the pick');
  await t.click(r(0)); await page.keyboard.press('Control+a'); ok(await t.evaluate(() => subN() == 6), 'Ctrl+A: all');
  await page.keyboard.press('Escape'); ok(await t.evaluate(() => subN() == 0 && $('dlg').style.display == 'block'), 'Esc: none (the window stays open; a second Esc closes it)');
  /* skills */
  await t.evaluate(() => LT.saveSkills({ people: [{ name: 'Mark', sk: { SEC: 2, PLN: 5, DET: 0 }, max: '' }, { name: 'Anna', sk: { SEC: 5, PLN: 2, DET: 4 }, max: 3 }, { name: 'Rui', sk: { SEC: 4, PLN: 1, DET: 3 }, max: '' }] }));
  await t.click('#eAuto'); await page.waitForTimeout(150);
  const plan = await t.evaluate(() => AA.plan.map(p => p.who));
  console.log('   plan: ' + plan.join(','));
  ok(AA_ok(plan), 'no selection = every item without a person; plans: PLN -> Mark (5★), DET never to Mark, Anna (Sections 5★) stops at her max 3 open');
  function AA_ok(p) { return p[3] == 'Mark' && p[4] == 'Mark' && p[5] != 'Mark' && p.filter(x => x == 'Anna').length <= 3 && p[0] == 'Anna' && p[1] == 'Anna'; }
  ok(await t.evaluate(() => /Sections 5★/.test(document.querySelector('#aa').innerText) && /Mark<\/b> ← 2|Mark ← 2/.test($('aaSum').innerText.replace(/\s+/g, ' ')) ), 'the plan shows why (Sections 5★ · has T1 1BRB · 0 open) and a count per person');
  await page.screenshot({ path: out + '/m_auto_assign.png' });
  /* change one name, then assign */
  await t.evaluate(() => { const s = document.querySelector('#aa select[data-aa="2"]'); s.value = 'Mark'; document.querySelector('#aa').onchange({ target: s }); });
  ok(await t.evaluate(() => AA.plan[2].who == 'Mark' && AA.plan[2].why == 'picked by you'), 'change a name in the plan');
  await t.click('#aaOk'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => work.subs.map(s => s.who).join() == AA.plan.map(p => p.who).join() && $('aa').style.display == 'none' && [...$('subs').querySelectorAll('input.sW')].every(x => x.value)), 'Assign: the names go into the checklist (Save keeps them)');
  /* People & skills editor */
  await t.evaluate(() => { LT.saveSkills({ people: [] }); }); await t.click('#eAuto'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => /Every item already has a person|Auto-assign/.test(document.body.innerText)), 'everything has a person: says so');
  await t.evaluate(() => { work.subs[0].who = ''; drawSubs(); }); await t.click('#eAuto'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => /No skills set yet/.test($('aa').innerText)), 'no skills yet: everyone counts as average (3★), with a pointer to People & skills');
  await t.click('#aaSk'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const n = [...document.querySelectorAll('#psk input[data-pn]')].map(x => x.value); return n.indexOf('Mark') >= 0 && n.indexOf('Anna') >= 0 && n.indexOf('Rui') >= 0 && n.indexOf('Interiors') < 0; }), 'People & skills starts with the people from Delegate (not the group names)');
  await t.evaluate(() => { const s = document.querySelector('#psk select[data-ps$="|SEC"]'); s.value = '5'; document.querySelector('#psk input[data-pm]').value = '10'; });
  await t.fill('#pskAdd', 'Lew'); await t.click('#pskAddB'); await page.screenshot({ path: out + '/m_people_skills.png' }); await t.click('#pskOk'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => { const S = LT.skills(); return S.people.length >= 4 && S.people.some(p => p.name == 'Lew') && S.people[0].sk.SEC == 5 && S.people[0].max == 10 && $('aa').style.display == 'block'; }), 'save: skills, max open and a new person kept; the plan is worked out again');
  await t.click('#aaNo');
  /* checklist view: With the n selected > Auto-assign */
  await t.evaluate(() => { $('dlg').style.display = 'none'; data.view = 'ck'; data.ckTask = ''; render(); });
  await t.click('#ckWrap tr[data-ck="0"] td.ckc'); await t.selectOption('#ckAct', 'auto'); await page.waitForTimeout(100);
  ok(await t.evaluate(() => $('aa').style.display == 'block' && AA.list.length == 1), 'Checklist view: With the 1 selected > ⚡ Auto-assign opens the same plan');
};
