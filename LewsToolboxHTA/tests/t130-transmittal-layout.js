// Transmittal new layout (2026.12.70): side steps (What goes out / To whom / Checks / Send), checks summary, amber + red rows,
// preview card, Recent transmittals with "replied" / "no reply N d"
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.click('.nb[data-k="transmittal"]'); await page.waitForTimeout(700);
  const f = page.frame({ url: /transmittal\.html/ });
  await f.evaluate(() => { const iso = n => { var d = new Date(); d.setDate(d.getDate() + n); return LT.iso(d); };
    var s = LT.trLoad(); s.log = [
      { no: 'TR-001', date: iso(-9), to: 'Client', purpose: 'For comment', items: [{ number: 'A-101', rev: 'P01', title: 'Plan' }], replies: [{ date: iso(-3), code: 'B', note: 'ok' }] },
      { no: 'TR-002', date: iso(-6), to: 'Consultant', purpose: 'For review and approval', items: [{ number: 'A-102', rev: 'P02', title: 'Section' }] },
      { no: 'TR-003', date: iso(-2), to: 'Site', purpose: 'For information', items: [{ number: 'A-103', rev: 'P01', title: 'Elev' }] }];
    s.next = 4; LT.trSave(s); load(); header();
    docs = [{ number: 'A-102', title: 'Section', rev: 'P02', types: ['pdf'], files: [] }, { number: 'A-101', title: 'Plan', rev: 'P02', types: ['pdf'], files: [] }, { number: 'A-104', title: '', rev: 'P01', types: ['pdf'], files: [] }, { number: 'A-103', title: 'Elev', rev: 'C01', types: ['pdf'], files: [] }];
    var ps = docs[3]; ps.rev = 'P00'; render(); });
  ok(await f.evaluate(() => document.querySelectorAll('#tnSide .tsc').length == 4 && !!$('bFolder') && !!$('bPaste') && !!$('bTitles') && !!$('bMake') && !!$('hTo') && !!$('copyFiles') && !!$('zipFiles')), 'side: 4 steps, every old button + field kept');
  const ck = await f.evaluate(() => $('tnChk').innerText.replace(/\s+/g, ' '));
  ok(/1 revision problem/.test(ck) && /1 already sent \(same rev\)/.test(ck) && /1 without a title/.test(ck), 'Checks: 1 revision problem · 1 already sent (same rev) · 1 without a title (' + ck + ')');
  ok(await f.evaluate(() => document.querySelectorAll('#docs tr.rbad').length == 1 && document.querySelectorAll('#docs tr.ramb').length == 2), 'rows: 1 red (lower rev), 2 amber (re-issue, no title)');
  const rec = await f.evaluate(() => $('tnRec').innerText.replace(/\s+/g, ' '));
  ok(/TR-003 Site sent/.test(rec) && /TR-002 Consultant no reply 6 d/.test(rec) && /TR-001 Client ✔ replied/.test(rec), 'Recent: replied / no reply 6 d / sent (for information) (' + rec + ')');
  ok(await f.evaluate(() => /TR-004/.test($('tnPrev').innerText) && /Documents\s*4/.test($('tnPrev').innerText) && /A-104/.test($('tnPrev').innerText)), 'Preview: next number, 4 documents, the list');
  await f.fill('#hTo', 'Client'); await f.dispatchEvent('#hTo', 'change');
  ok(await f.evaluate(() => /To\s*Client/.test($('tnPrev').innerText)), 'Preview follows To');
  await f.fill('#hTo', ''); await f.dispatchEvent('#hTo', 'change');   // same rev sent to anyone (A-102 P02 went to the Consultant)
  await f.evaluate(() => { var a = $('dropSame2') || $('dropSame'); if (a) a.click(); });
  ok(await f.evaluate(() => docs.length <= 3 && !docs.some(d => d.number == 'A-102' && d.rev == 'P02') ), 'leave out = the already-sent one gone');
  await f.click('[data-tv="hist"]'); ok(await f.evaluate(() => getComputedStyle($('tnBody')).display == 'none' && getComputedStyle($('trHead')).display != 'none'), 'History: the new body hides, the header stays');
  await f.click('[data-tv="new"]'); ok(await f.evaluate(() => getComputedStyle($('tnBody')).display == 'flex'), 'back to New = side + cards');
  await page.screenshot({ path: out + '/t130-transmittal.png' });
};
