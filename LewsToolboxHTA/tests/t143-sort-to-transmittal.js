// Sort & copy (Lew, .83): "Copied → Transmittal" - after a copy / move run, a button in the done message + a small one next to Undo open the Transmittal with those files (their new paths)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
  await page.evaluate((n) => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: 'x' + p.length, time: t }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const W = 'P:\\WIP\\Issue\\', now = Date.now();
    ['30100-T1.pdf', '30100-T1.dwg', '30110-T2.pdf', '30120-T1.pdf'].forEach((x, i) => add(W + n + x, now - i * 1000)); fs.dirs['p:\\out'] = 'P:\\Out';
  }, N(''));
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('sort')); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { cfg.levels = []; cfg.extra = []; cfg.pins = {}; cfg.latest = false; cfg.target = {}; cfg.types = ''; cfg.runs = []; save(); top.__nextFolder = 'P:\\WIP\\Issue'; window.alert = () => {}; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate(() => { top.__nextFolder = 'P:\\Out'; }); await s.click('#bDestI'); await page.waitForTimeout(300);
  ok(await s.evaluate(() => $('undoRow').style.display == 'none' && $('doneBox').style.display == 'none'), 'before a run: no Undo row, no done message');
  const sel = n => '#fromL .ff[data-fp*="' + n + '"]';
  await s.click(sel('30100-T1.pdf')); await s.click(sel('30100-T1.dwg'), { modifiers: ['Control'] }); await s.click(sel('30110'), { modifiers: ['Control'] });
  await s.click('[data-op="copy|F"]'); await page.waitForTimeout(150); await s.click('#plRun'); await page.waitForTimeout(300);
  const d = await s.evaluate(() => ({ box: $('doneBox').style.display, txt: $('doneBox').innerText, row: $('undoRow').style.display, tr: !$('bToTr').disabled }));
  ok(d.box == '' && /3 file\(s\) copied into Out/.test(d.txt) && /Add them to a transmittal/.test(d.txt), 'done message: "3 file(s) copied into Out" + "Add them to a transmittal"');
  ok(d.row == '' && d.tr, 'a small 📨 Transmittal button next to Undo');
  await page.screenshot({ path: out + '/t143-sort-done-transmittal.png' });
  await s.click('#dnTr'); await page.waitForTimeout(1500);
  const t = page.frame({ url: /transmittal\.html/ });
  const T = await t.evaluate(() => docs.map(r => r.number + '|' + r.rev + '|' + r.types.sort().join('+') + '|' + r.files.join(';')));
  ok(T.length == 2 && T.some(x => /30100\|T1\|dwg\+pdf\|P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30100-T1\.(pdf|dwg);P:\\Out/.test(x)) && T.some(x => /30110\|T2\|pdf\|P:\\Out\\/.test(x)) && !T.some(x => /WIP/.test(x)), 'Transmittal: 2 documents (30100 T1 pdf+dwg, 30110 T2) with the new paths in Out: ' + T.join(' / '));
  ok(await page.evaluate(() => { const f = document.querySelector('iframe[src*="transmittal"]') || [...document.querySelectorAll('iframe')].find(x => /transmittal/.test(x.src)); return f && f.offsetWidth > 0; }), 'the Transmittal tab is open');
  // the small button does the same (after a Move too)
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(400);
  await t.evaluate(() => { docs.length = 0; render(); });
  await s.click(sel('30120')); await s.click('[data-op="move|F"]'); await page.waitForTimeout(150); await s.click('#plRun'); await page.waitForTimeout(300);
  ok(await s.evaluate(() => /1 file\(s\) moved into Out/.test($('doneBox').innerText)), 'move: done message too');
  await s.click('#bToTr'); await page.waitForTimeout(1500);
  const T2 = await t.evaluate(() => docs.map(r => r.files.join(';')));
  ok(T2.length == 1 && /^P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30120-T1\.pdf$/.test(T2[0]), 'small button: the moved file, new path: ' + T2.join(' / '));
  await t.evaluate(() => { docs.length = 0; render(); });
};
