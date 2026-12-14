// Web core round 3 (Task tab): the toolbox's planner takes the core's default working days (tracker.json planDays) when this PC has none,
// and a task handed out in the core (delegate.json record in the core's format + task.delegated) shows in the toolbox's Delegate and Tasks tabs
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  // what the core writes when it hands out TL-007 to Sam (task.js handOut)
  const rec = { id: 'tcore1', code: 'TL-007', outline: '', hideNums: false, setId: '', log: 'TL-007', title: 'Enlarged plans T2', group: '', project: '5013 Akala', who: 'Sam', due: '2026-12-28', status: 'Not started', notes: '',
    refs: [], created: '2026-12-14', updated: '14 Dec 16:05 · me', history: ['14 Dec 16:05 · me  From Tasks TL-007 (core)'],
    subs: [{ id: 'sc1', code: 'TL-007.1', title: '5013-KEO-T1-T1-DRG-INT-00101 – LEVEL 1 PLAN', who: '', due: '', status: 'Not started', notes: '', refs: [{ kind: 'drawing', value: '5013-KEO-T1-T1-DRG-INT-00101' }], updated: '', dwg: '5013-KEO-T1-T1-DRG-INT-00101' },
      { id: 'sc2', code: 'TL-007.2', title: '5013-KEO-T1-T1-DRG-INT-00102 – LEVEL 2 PLAN', who: '', due: '', status: 'In progress', notes: '', refs: [], updated: '', dwg: '5013-KEO-T1-T1-DRG-INT-00102' }], zzCore: 'kept' };
  const task = { id: 'tk7', code: 'TL-007', title: 'Enlarged plans T2', project: '5013 Akala', due: '2026-12-28', priority: 'Normal', status: 'Waiting', waitingOn: '', who: 'Sam', notes: '', repeat: '', created: '2026-12-10', doneOn: '', log: [], timer: 0, refs: [], folder: '', fnotes: [],
    subs: [{ code: 'TL-007.1', title: '5013-KEO-T1-T1-DRG-INT-00101 – LEVEL 1 PLAN', who: '', due: '', status: 'To do', refs: [], dwg: '5013-KEO-T1-T1-DRG-INT-00101' }, { code: 'TL-007.2', title: '5013-KEO-T1-T1-DRG-INT-00102 – LEVEL 2 PLAN', who: '', due: '', status: 'Doing', refs: [], dwg: '5013-KEO-T1-T1-DRG-INT-00102' }],
    delegated: { code: 'TL-007', to: 'Sam', on: '2026-12-14', tr: '' }, events: [{ at: '2026-12-14 16:05', text: 'Delegated to Sam as TL-007 (core)' }] };
  await page.evaluate(([rec, task]) => { const s = LT.settings(); delete s.planDays; LT.saveSettings(s);
    LT.saveJson(LT.dataPath('tracker.json'), { seq: 7, planDays: [1, 1, 1, 1, 1, 0, 0], dgOrder: ['tk7'], nodePos: { tk7: [40, 40] }, tasks: [task] });
    LT.saveJson(LT.dataPath('delegate.json'), { seq: 7, groups: [], tasks: [rec] }); }, [rec, task]);
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(800);
  const t = page.frame({ url: /tracker\.html/ });
  const r1 = await t.evaluate(() => { load(); render(); return { days: plDaysOn().join(''), st: statusText(byCode('TL-007')) }; });
  ok(r1.days === '1111100', 'planner: no per-PC days, so tracker.json planDays (Sun–Thu) is the default (' + r1.days + ')');
  ok(/^Delegated to Sam/.test(r1.st), 'Tasks shows the core hand-out as delegated (' + r1.st + ')');
  const r2 = await t.evaluate(() => { var s = LT.settings(); s.planDays = [0, 1, 1, 1, 1, 1, 0]; LT.saveSettings(s); var a = plDaysOn().join(''); delete s.planDays; LT.saveSettings(s); return a; });
  ok(r2 === '0111110', 'a per-PC setting still wins over planDays (' + r2 + ')');
  const r3 = await t.evaluate(() => { save(); var d = LT.readJson(LT.dataPath('tracker.json'), null); return !!(d.planDays && d.dgOrder && d.nodePos && d.nodePos.tk7); });
  ok(r3, 'the toolbox keeps planDays, dgOrder and nodePos when it saves tracker.json');
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(800);
  const d = page.frame({ url: /delegate\.html/ });
  const r4 = await d.evaluate(() => { load(); view = 'list'; render(); var m = document.getElementById('main').innerText, x = findTask('TL-007');
    return { shown: m.indexOf('TL-007') >= 0 && m.indexOf('Enlarged plans T2') >= 0 && m.indexOf('Sam') >= 0, items: x && x.subs.length, st: x && statusOf(x), keep: x && x.zzCore }; });
  ok(r4.shown, 'the Delegate tab lists the core record (code, title, Sam)');
  ok(r4.items === 2 && r4.st === 'In progress', 'with its 2 items and their status (' + r4.st + ')');
  const r5 = await d.evaluate(() => { linkNow(); writeFeed(); var x = LT.readJson(LT.dataPath('delegate.json'), null).tasks[0], f = LT.readJson(LT.dataPath('delegate-feed.json'), []);
    return { codes: x.subs.map(function (s) { return s.code; }).join(','), keep: x.zzCore, feed: f.some(function (e) { return e.log == 'TL-007' && e.who == 'Sam'; }) }; });
  ok(r5.codes === 'TL-007.1,TL-007.2' && r5.keep === 'kept', 'linking with Tasks keeps the record and its item codes (' + r5.codes + ')');
  ok(r5.feed, 'the toolbox writes the same feed line for Tasks');
  await page.screenshot({ path: out + '/t139_delegate.png' });
};
