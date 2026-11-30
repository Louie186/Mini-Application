// Folder Check > Check: several folders, near-match names (40440.pdf, Revit's own "Sheet - 40441 - ..." export, a wrong code, spaces) counted but flagged; Fix the names; no checklist
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const F = () => page.evaluate(() => Object.values(window.__mockFs.files).map(x => x.path));
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'X ' + p, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    ['40440.pdf', 'Akala - Sheet - 40441 - FLOOR PLAN.pdf', '5013-KEO-T2-ZZ-SEC-INT-40442-T1.pdf', '5013 KEO T2 ZZ PLN INT 40443.pdf', '5013-KEO-T1-ZZ-PLN-INT-10100-T1.pdf', '40450.pdf', 'Random notes.pdf'].forEach(n => add('C:\\Out\\PDF\\' + n));
    ['40440.dwg', '5013-KEO-T2-ZZ-PLN-INT-40441-T1.dwg', '5013-KEO-T1-ZZ-PLN-INT-10100-T1.dwg'].forEach(n => add('C:\\Out\\DWG\\' + n));
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}; ['5013-KEO-T2-ZZ-PLN-INT-40440', '5013-KEO-T2-ZZ-PLN-INT-40441', '5013-KEO-T1-ZZ-PLN-INT-10100'].forEach(k => { D[k] = { num: k, title: 'T ' + k.slice(-5), tower: k.split('-')[2], typo: '2BRA', ok: true }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [] }); });
  await page.click('.nb[data-k="check"]'); await page.waitForTimeout(500); await page.mouse.move(900, 650);
  const c = page.frame({ url: /check\.html/ }); await c.click('[data-fv="checkall"]'); await page.waitForTimeout(600);
  const k = page.frame({ url: /checkall\.html/ });
  ok(await k.evaluate(() => /Folder\(s\) to check/i.test(document.body.innerText) && /Checklist/i.test(document.body.innerText) && /Other/i.test(document.body.innerText) && $('acts').style.display == 'none'), 'three drop-downs: Folder(s), Checklist, Other; the fix buttons are hidden until there is something to fix');
  // 1. folders: two of them, from the drop-down
  await k.evaluate(() => { const q = ['C:\\Out\\PDF', 'C:\\Out\\DWG']; LT.pickFolder = () => q.shift(); });
  for (let i = 0; i < 2; i++) { await k.click('#bFold'); await k.click('#menu .mi >> text=Add a folder'); await page.waitForTimeout(50); }
  ok(await k.evaluate(() => cfg.folders.length == 2 && /2 folders: PDF, DWG/.test($('bFold').innerText)), 'Folder(s) ▾ > Add a folder: two folders (PDF + DWG)');
  // 2. checklist: pasted; 3. other: pdf, dwg
  await k.evaluate(() => { cfg.src = { kind: 'paste', lines: ['5013-KEO-T2-ZZ-PLN-INT-40440', '5013-KEO-T2-ZZ-PLN-INT-40441', '5013-KEO-T2-ZZ-PLN-INT-40442', '5013-KEO-T2-ZZ-PLN-INT-40443', '5013-KEO-T1-ZZ-PLN-INT-10100', '5013-KEO-T1-ZZ-PLN-INT-40450', '5013-KEO-T2-ZZ-PLN-INT-40450', '5013-KEO-T2-ZZ-PLN-INT-40460'] }; save(); show(); window.prompt = () => 'pdf, dwg'; });
  await k.click('#bOth'); await k.click('#menu .mi >> text=Each drawing needs'); await page.waitForTimeout(50);
  ok(await k.evaluate(() => cfg.need == 'pdf, dwg' && /pdf, dwg/.test($('bOth').innerText) && /near matches/.test($('bOth').innerText)), 'Other ▾: each drawing needs pdf, dwg; near matches on');
  await k.click('#bRun'); await page.waitForTimeout(250);
  const rows = await k.evaluate(() => R.rows.map(r => r.it.base.slice(-8) + ':' + r.st + (r.flags.nm ? '+nm' : '')));
  console.log('   ' + rows.join(' '));
  ok(rows.join(' ') == 'NT-40440:OK+nm NT-40441:OK+nm NT-40442:Missing file type+nm NT-40443:Missing file type+nm NT-10100:OK NT-40450:Missing NT-40450:Missing NT-40460:Missing', 'short names counted for their drawing (40440 pdf + dwg = OK) but flagged; Revit "Sheet - 40441 - ..." too');
  const notes = await k.evaluate(() => R.rows.slice(0, 4).map(r => r.notes.join(' | ')).join(' || '));
    ok(/40440\.pdf \(short name \(sheet number only\)\) → 5013-KEO-T2-ZZ-PLN-INT-40440\.pdf/.test(notes) && /wrong code: SEC → PLN/.test(notes) && /spaces \/ separators differ/.test(notes) && /sheet number only, with other text/.test(notes), 'each says why: short name, extra text (Revit), wrong code SEC → PLN, spaces');
  ok(await k.evaluate(() => R.extra.length == 2 && R.extra.some(f => f.name == 'Random notes.pdf') && R.extra.some(f => f.name == '40450.pdf' && f.amb && f.amb.length == 2)), 'not on the list: only Random notes.pdf; 40450.pdf could be T1 or T2 - asked, not guessed');
  const cards = await k.evaluate(() => [...document.querySelectorAll('.cd')].map(c => c.innerText.replace(/\s+/g, ' ')).join(' | '));
  console.log('   ' + cards);
  ok(/5 ✎ Incorrect names/.test(cards) && /3 ✖ Missing/.test(cards) && /1 ➕ Not on the checklist/.test(cards), 'cards: 5 incorrect names (4 matched + 1 which one?), 3 missing, 1 not on the checklist');
  ok(/checklist 8 drawings · found 5 \(4 with an incorrect name\) · missing 3/.test(await k.evaluate(() => $('qty').innerText)), 'quantity vs list: found 5 (4 with an incorrect name), missing 3');
  ok(await k.evaluate(() => $('acts').style.display == 'block' && $('bFix').style.display == '' && /Fix 5 names/.test($('bFix').innerText) && $('bCollect').style.display == 'none'), 'after the check: "Fix 5 names" shows (Collect stays hidden - no Folder 1)');
  await k.click('.cd[data-cf="nm"]'); await page.waitForTimeout(100);
  await page.screenshot({ path: out + '/check_near.png' });
  // fix the names
  await k.evaluate(() => { window.confirm = () => true; window.alert = () => {}; }); await k.click('#bFix'); await page.waitForTimeout(250);
  const files = await F();
  ok(['C:\\Out\\PDF\\5013-KEO-T2-ZZ-PLN-INT-40440.pdf', 'C:\\Out\\DWG\\5013-KEO-T2-ZZ-PLN-INT-40440.dwg', 'C:\\Out\\PDF\\5013-KEO-T2-ZZ-PLN-INT-40441.pdf', 'C:\\Out\\PDF\\5013-KEO-T2-ZZ-PLN-INT-40442-T1.pdf', 'C:\\Out\\PDF\\5013-KEO-T2-ZZ-PLN-INT-40443.pdf'].every(p => files.includes(p)) && !files.includes('C:\\Out\\PDF\\40440.pdf'), 'Fix the names: renamed to the drawing number in the same folder (revision kept when it had one)');
  ok(await k.evaluate(() => !R.rows.some(r => r.flags.nm) && R.rows[0].st == 'OK'), '... checked again: no incorrect names left');
  // no checklist: the folder is the list; short names found through the Drawing Register
  await page.evaluate(() => { const fs = window.__mockFs, p = 'C:\\Out2\\40440.pdf'; fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; fs.dirs['c:\\out2'] = 'C:\\Out2';
    const q = 'C:\\Out2\\5013-KEO-T1-ZZ-PLN-INT-10100-T1.pdf'; fs.files[q.toLowerCase()] = { path: q, text: 'x', time: Date.now() }; });
  await k.evaluate(() => { cfg.folders = ['C:\\Out2']; cfg.need = ''; save(); show(); });
  await k.click('#bSrc'); await k.click('#menu .mi >> text=None'); await page.waitForTimeout(50);
  ok(await k.evaluate(() => !cfg.src && /None/.test($('bSrc').innerText)), 'Checklist ▾ > None - just the folder');
  await k.click('#bRun'); await page.waitForTimeout(200);
  ok(await k.evaluate(() => R.noList && R.rows.length == 2 && R.rows.some(r => r.it.base == '5013-KEO-T2-ZZ-PLN-INT-40440' && r.flags.nm) && /no checklist · 2 drawings in the folder · 1 with an incorrect name/.test($('qty').innerText)), 'no checklist: 40440.pdf found as 5013-KEO-T2-ZZ-PLN-INT-40440 through the Drawing Register, flagged');
  ok(await k.evaluate(() => !document.querySelector('.cd[data-cf="miss"]') && !!document.querySelector('.cd[data-cf="nm"]')), '... only the cards that make sense without a list');
};
