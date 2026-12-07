// Folder Check > Two folders: pick files (click / Ctrl / Shift), Copy / Move or drag across; every file checked first (ready / already there / same drawing other revision / same file other name / open in another program); Run skips what can't go; Undo; compare; preview; folder pairs
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
  await page.evaluate((n) => { const fs = window.__mockFs, add = (p, t, time, locked) => { fs.files[p.toLowerCase()] = { path: p, text: t, time: time, locked: !!locked }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const now = Date.now(), old = now - 5 * 864e5, L = 'P:\\WIP\\PDF\\', R = 'P:\\IFC\\PDF\\';
    add(L + n[0], 'new drawing', now); add(L + n[1], 'NEWER version', now); add(L + n[2], 'locked one', now, true); add(L + n[3], 'rev T2', now); add(L + n[4], 'spaces', now); add(L + 'notes.txt', 'Issue notes:\nT1 L05 corridor', now);
    add(R + n[5], 'older version', old); add(R + n[6], 'rev T1', old); add(R + n[7], 'dashes', old); fs.dirs['p:\\ifc\\pdf\\sub'] = 'P:\\IFC\\PDF\\Sub';
  }, [N('30100-T2.pdf'), N('30110-T2.pdf'), N('30120-T2.pdf'), N('30140-T2.pdf'), '5013 KEO T1 ZZ SEC INT 30150.pdf', N('30110-T2.pdf'), N('30140-T1.pdf'), N('30150.pdf')]);
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ });
  ok(await c.evaluate(() => [...$('fcSel').options].some(o => o.value == 'twin' && /Two folders/.test(o.text))), 'Folder Check > View: ⇄ Two folders');
  await c.selectOption('#fcSel', 'twin'); await page.waitForTimeout(600);
  const t = page.frame({ url: /twin\.html/ });
  for (const [s, p] of [['L', 'P:\\WIP\\PDF'], ['R', 'P:\\IFC\\PDF']]) { await t.evaluate((p) => { top.__nextFolder = p; }, p); await t.click('[data-pick="' + s + '"]'); }
  ok(await t.evaluate(() => P.L.files.length == 6 && P.R.files.length == 3 && P.R.dirs.length == 1 && /WIP\\PDF/.test($('pathL').innerText)), 'two folders side by side: 6 files | 3 files + a subfolder');
  /* same file: other revision / other spaces-dots-dashes */
  const k = await t.evaluate(() => { const s = ltTwin.split; return [s('5013-KEO-T1-ZZ-SEC-INT-30140-T2.pdf'), s('5013-KEO-T1-ZZ-SEC-INT-30140-T1.pdf'), s('5013 KEO T1 ZZ SEC INT 30150.pdf'), s('5013-KEO-T1-ZZ-SEC-INT-30150.pdf'), s('5013.KEO.T1.ZZ.SEC.INT.30150 - Copy (2).pdf')]; });
  ok(k[0].key == k[1].key && k[0].rev == 'T2' && k[1].rev == 'T1' && k[2].key == k[3].key && k[3].key == k[4].key, 'the same file is recognised whatever the revision, spaces, dots, dashes or "Copy (2)"');
  /* compare */
  const cmp = await t.evaluate(() => [...document.querySelectorAll('#lL tr[data-f]')].map(r => r.innerText.split('\n')[0].trim()));
  ok(cmp.some(x => /30100-T2\.pdf\s*only here/.test(x)) && cmp.some(x => /30110-T2\.pdf\s*newer here/.test(x)) && cmp.some(x => /30140-T2\.pdf\s*other rev there \(T1\)/.test(x)) && cmp.some(x => /30150\.pdf\s*same, other name there/.test(x)), 'compare: only here / newer here / other rev there (T1) / same, other name there');
  /* pick: click the first, Shift+click the 5th file */
  const row = i => '#lL tr[data-f="' + i + '"] td.n';
  await t.click(row(0)); await t.click(row(4), { modifiers: ['Shift'] });
  ok(await t.evaluate(() => Object.keys(P.L.sel).length == 5 && /5 selected/.test($('fL').innerText)), 'click + Shift+click: 5 picked (size shown)');
  await t.click(row(1), { modifiers: ['Control'] }); await t.click(row(1), { modifiers: ['Control'] });
  /* Copy -> the plan */
  await t.click('[data-op="copy|L"]');
  const pl = await t.evaluate(() => PLAN.items.map(i => i.f.name.slice(-12) + ':' + i.st + ':' + i.what).join(' | '));
  console.log('   ' + pl);
  ok(/30100-T2\.pdf:ok:copy/.test(pl) && /30110-T2\.pdf:auto:replace/.test(pl) && /30140-T2\.pdf:auto:superseded/.test(pl) && /30150\.pdf:warn:both/.test(pl) && /30120-T2\.pdf:ok:copy/.test(pl), 'checked first: ready / already there - yours is newer (replace) / newer revision: T1 there goes to _Superseded / same file other name (keep both); a file open elsewhere can still be copied');
  ok(await t.evaluate(() => /Copy 5/.test($('plRun').innerText) && /need a look/.test($('planL').innerText) && /newer revision/.test($('planL').innerText) && !/T2 replaces T1/.test($('planL').innerText)), 'the plan: one line per group (need a look open, the rest folded); ▶ Copy 5');
  await t.click('#planL tr[data-gx="newrev"]'); ok(await t.evaluate(() => /T2 replaces T1/.test($('planL').innerText)), 'click a group line: its files show ("T2 replaces T1")');
  await page.screenshot({ path: out + '/m_twin.png' });
  await t.evaluate(() => { const j = PLAN.items.findIndex(i => /30140/.test(i.f.name)); const s = document.querySelector('#planL select[data-pw="' + j + '"]'); s.value = 'superseded'; $('planL').onchange({ target: s }); }); await t.evaluate(() => { window.confirm = () => true; });
  await t.click('#plRun'); await page.waitForTimeout(200);
  const R = await page.evaluate(() => { const f = window.__mockFs.files, g = p => f[p.toLowerCase()]; return { n100: !!g('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30100-T2.pdf'), rep: (g('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30110-T2.pdf') || {}).text, sup: !!g('P:\\IFC\\PDF\\_Superseded\\5013-KEO-T1-ZZ-SEC-INT-30140-T1.pdf'), t2: !!g('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30140-T2.pdf'), both: !!g('P:\\IFC\\PDF\\5013 KEO T1 ZZ SEC INT 30150.pdf') && !!g('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30150.pdf'), src: !!g('P:\\WIP\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30100-T2.pdf') }; });
  ok(R.n100 && R.rep == 'NEWER version' && R.sup && R.t2 && R.both && R.src, 'Run: copied; the older one replaced; T1 moved to _Superseded and T2 copied; both kept; the originals stay');
  /* undo */
  await t.evaluate(() => { window.confirm = () => true; }); await t.click('#bUndo'); await page.waitForTimeout(150);
  const U = await page.evaluate(() => { const f = window.__mockFs.files, g = p => f[p.toLowerCase()]; return { n100: !!g('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30100-T2.pdf'), rep: (g('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30110-T2.pdf') || {}).text, t1: !!g('P:\\IFC\\PDF\\5013-KEO-T1-ZZ-SEC-INT-30140-T1.pdf') }; });
  ok(!U.n100 && U.rep == 'older version' && U.t1, 'Undo: copies removed, the replaced file and the superseded one back');
  /* move with a file open in another program: skipped, the rest goes */
  await t.evaluate(() => { P.L.sel = {}; P.L.sel['5013-KEO-T1-ZZ-SEC-INT-30100-T2.pdf'] = 1; P.L.sel['5013-KEO-T1-ZZ-SEC-INT-30120-T2.pdf'] = 1; draw('L'); }); await t.click('[data-op="move|L"]');
  ok(await t.evaluate(() => PLAN.items.some(i => /30120/.test(i.f.name) && i.st == 'bad' && /open in another program/.test(i.why)) && /Move 1 · skip 1/.test($('plRun').innerText)), 'Move: the file open in another program can\'t go (✖) - ▶ Move 1 · skip 1');
  await t.evaluate(() => { window.__al = ''; window.alert = m => { window.__al = m; }; }); await t.click('#plRun'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => { const f = window.__mockFs.files; return !!f['p:\\ifc\\pdf\\5013-keo-t1-zz-sec-int-30100-t2.pdf'] && !f['p:\\wip\\pdf\\5013-keo-t1-zz-sec-int-30100-t2.pdf'] && !!f['p:\\wip\\pdf\\5013-keo-t1-zz-sec-int-30120-t2.pdf']; }) && await t.evaluate(() => /1 file\(s\) moved, 1 skipped/.test(window.__al)), 'Run: 1 moved, the open one skipped and left where it was');
  /* drag across -> Copy / Move */
  await t.click(row(0));
  const fr = await (await c.$('iframe[src*="twin"]')).boundingBox(); const a = await t.evaluate(() => { const r = document.querySelector('#lL tr[data-f="0"] td.n').getBoundingClientRect(), b = $('lR').getBoundingClientRect(); return { x: r.left + 40, y: r.top + 8, tx: b.left + 80, ty: b.top + 60 }; });
  await page.mouse.move(fr.x + a.x, fr.y + a.y); await page.mouse.down(); await page.mouse.move(fr.x + a.tx, fr.y + a.ty, { steps: 6 });
  ok(await t.evaluate(() => $('ghost').style.display == 'block' && /drop/.test($('pR').className)), 'drag: "1 file(s) →" follows the mouse, the other side lights up');
  await page.mouse.up(); ok(await t.evaluate(() => /Copy<\/b> 1 file/.test($('menu').innerHTML) && /Move<\/b> 1 file/.test($('menu').innerHTML)), '... drop: asks Copy or Move');
  await t.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Copy/.test(m.innerText)).click(); }); ok(await t.evaluate(() => PLAN && PLAN.op == 'copy' && PLAN.items.length == 1), '... Copy: a plan for it');
  await t.click('#plClear');
  /* open: double-click, or right-click > Open (no preview pane) */
  ok(await t.evaluate(() => !$('cPrev') && !$('prev')), 'no preview pane');
  await t.evaluate(() => { window.__op = []; LT.open = p => window.__op.push(p); });
  await t.dblclick('#lL tr[data-f]:last-child td.n'); ok(await t.evaluate(() => /notes\.txt$/.test(window.__op[0] || '')), 'double-click a file: opens it');
  await t.click('#lL tr[data-f="1"] td.n', { button: 'right' });
  ok(await t.evaluate(() => /Open/.test($('menu').innerText) && /Show in its folder/.test($('menu').innerText) && /Copy 1 file\(s\) to the other side/.test($('menu').innerText)), 'right-click a file: Open · Show in its folder · Copy / Move to the other side');
  await t.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /^\s*Open/.test(m.innerText)).click(); });
  ok(await t.evaluate(() => window.__op.length == 2 && /\.pdf$/.test(window.__op[1])), '... Open: opens it in its program');
  /* folder pairs */
  await t.evaluate(() => { window.prompt = () => 'WIP PDF ⇄ IFC PDF'; }); await t.click('#bPairs'); await t.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Save these two/.test(m.innerText)).click(); });
  await t.evaluate(() => { cfg.L = ''; cfg.R = ''; save(); }); await t.click('#bPairs'); await t.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /WIP PDF/.test(m.innerText)).click(); });
  ok(await t.evaluate(() => cfg.L == 'P:\\WIP\\PDF' && cfg.R == 'P:\\IFC\\PDF'), '★ Folder pairs: save the two folders, open them again in one click');
  await t.dblclick('#lR tr[data-dir$="\\\\Sub"] td'); ok(await t.evaluate(() => cfg.R == 'P:\\IFC\\PDF\\Sub'), 'double-click a folder: goes into it (↑ goes back up)');
  await t.click('[data-upd="R"]'); ok(await t.evaluate(() => cfg.R == 'P:\\IFC\\PDF'), '↑: one folder up');
};
