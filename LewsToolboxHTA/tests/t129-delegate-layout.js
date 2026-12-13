// Delegate new layout (2026.12.69): side steps, chips, flow strip, workload this week, details of the clicked row, "no reply after N days"
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 900 });
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(700);
  const f = page.frame({ url: /delegate\.html/ });
  await f.evaluate(() => { const iso = n => { var d = new Date(); d.setDate(d.getDate() + n); return LT.iso(d); };
    const st = n => { var d = new Date(); d.setDate(d.getDate() + n); return d.getDate() + ' ' + LT.MON[d.getMonth()] + ' 09:00'; };
    data.tasks = [
      { id: 'a', code: 'T001', title: 'Level 16 walls', group: 'Model', project: '', who: 'Anna', due: iso(3), status: 'Not started', notes: '', subs: [{ code: 'T001.1', title: 'Doors', who: 'Anna', due: iso(-2), status: 'Not started', notes: '' }, { code: 'T001.2', title: 'Windows', who: 'Anna', due: iso(2), status: 'Completed', doneOn: iso(0), notes: '' }], history: [st(-6) + '  Sent to Anna'] },
      { id: 'b', code: 'T002', title: 'Sheet set', group: '', project: '', who: 'Ben', due: iso(1), status: 'Not started', notes: '', subs: [], history: [st(-5) + '  Sent to Ben', st(-2) + '  T002 → In progress  (Ben)'] },
      { id: 'c', code: 'T003', title: 'Door schedule', group: '', project: '', who: 'Cara', due: iso(4), status: 'Not started', notes: '', subs: [], history: [st(-1) + '  Sent to Cara'] }];
    data.seq = 3; data.noReplyDays = 3; save(); render(); });
  ok(await f.evaluate(() => document.querySelectorAll('#top .tsc').length == 6 && !!$('bFrom') && !!$('bSend') && !!$('bLoad') && !!$('bPaste') && !!$('bChase') && !!$('bMore') && !!$('person') && !!$('hideDone')), 'side: 6 steps, every old button + filter kept');
  const chips = await f.evaluate(() => $('dChips').innerText.replace(/\s+/g, ' '));
  ok(/3 with the team/.test(chips) && /1 no reply/.test(chips) && /1 late/.test(chips), 'chips: 3 with the team · 1 no reply · 1 late (' + chips + ')');
  ok(await f.evaluate(() => !!noReply(findTask('T001')) && !noReply(findTask('T002')) && !noReply(findTask('T003'))), 'no reply: T001 (sent 6 d ago, nothing back) yes · T002 (replied) no · T003 (sent yesterday) no');
  ok(await f.evaluate(() => /T001 Anna · no reply 6 d/.test($('dChase').innerText) && /Anna · 1 late/.test($('dChase').innerText)), 'Chase up step lists late people + no reply');
  await f.fill('#nrDays', '7'); await f.dispatchEvent('#nrDays', 'change');
  ok(await f.evaluate(() => data.noReplyDays == 7 && !noReply(findTask('T001')) && /0 no reply/.test($('dChips').innerText)), 'no reply after 7 days → T001 no longer flagged');
  await f.fill('#nrDays', '3'); await f.dispatchEvent('#nrDays', 'change');
  console.log('   WL ' + await f.evaluate(() => $('dWl').innerText.replace(/\s+/g, ' ')));
  ok(await f.evaluate(() => /Anna/.test($('dWl').innerText) && /1 late/.test($('dWl').innerText) && (new Date().getDay() == 0 || /Ben/.test($('dWl').innerText))), 'Workload this week card: per person, late / open / done');
  await f.evaluate(() => { var r = document.querySelector('#main [data-r]'); r.click(); });
  ok(await f.evaluate(() => DPK && /T001/.test($('dDet').innerText) && /none yet · sent 6 days ago/.test($('dDet').innerText) && !!$('ddChase')), 'click a row = details card (trail, reply none yet, Chase up)');
  await f.click('[data-v="board"]'); await page.waitForTimeout(150);
  ok(await f.evaluate(() => /dwide/.test(document.body.className) && getComputedStyle($('dRight')).display == 'none'), 'Board/Calendar/… = full width (no right card)');
  await f.click('[data-v="list"]'); await page.waitForTimeout(150);
  ok(await f.evaluate(() => !/dwide/.test(document.body.className)), 'back to Tasks list = right card again');
  await page.screenshot({ path: out + '/t129-delegate.png' });
};
