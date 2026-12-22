// Task manager new layout (Lew, .74): slim "when will it finish" strip, 2 panes side by side with a splitter, column grips,
// Show All/Open/No day/Late + search, calendar weeks (Planner merged, + Week), fewer buttons (⋯ menu). Present: ★ Samples basic + complex.
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(700);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10'; window.confirm = () => true;
    const x = blank(); x.title = 'Update wall types'; x.due = '2026-12-18';
    for (let i = 1; i <= 30; i++) x.subs.push({ title: 'W' + String(i).padStart(2, '0') + ' Very long wall type name for checking the layout - ' + (i % 3 ? 'Blockwork 200' : 'Curtain wall system'), grp: i <= 15 ? 'ARC-T1' : 'ARC-T2', status: i <= 3 ? 'Done' : 'To do', hrs: 1 });
    addTask(x); window.__T = x.id; data.pnTask = x.id; data.view = 'tm'; save(); render(); });
  const vb = await t.evaluate(() => [...document.querySelectorAll('#views [data-v], #views button')].map(b => b.innerText).join('|'));
  ok(!/Planner/.test(vb), 'Planner button merged into Task manager (' + vb.slice(0, 120) + ')');
  ok(await t.evaluate(() => { data.view = 'plan'; save(); location.reload(); return true; }).catch(() => true), 'old saved view "plan" ...');
  await page.waitForTimeout(1200); const t2 = page.frame({ url: /tracker\.html/ });
  ok(await t2.evaluate(() => data.view == 'tm'), '... opens the Task manager');
  const L = await t2.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { q2: r('.tq2').height, q1: r('.tq1').width, q3: r('.tq3').width, sp: !!document.getElementById('tmSpl'), cal: document.querySelectorAll('.tmcal td.tmday').length, gr: document.querySelectorAll('.tqgr[data-cw]').length }; });
  ok(L.q2 < 110, '"When will it finish" is a slim strip (' + Math.round(L.q2) + 'px)');
  ok(L.sp && L.q1 > 300 && L.q3 > 500, 'two panes side by side with a splitter (' + Math.round(L.q1) + ' | ' + Math.round(L.q3) + ')');
  ok(L.cal >= 10, 'days shown as a calendar (' + L.cal + ' work days)');
  ok(L.gr >= 3, 'column grips to change widths (' + L.gr + ')');
  ok(await t2.evaluate(() => !!document.getElementById('tmMore') && getComputedStyle(document.getElementById('tmMoreM')).display == 'none'), 'less-used buttons folded into ⋯');
  // splitter drag
  const sp = await t2.evaluate(() => { const r = document.getElementById('tmSpl').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 60 }; });
  const fr = await (await t2.frameElement()).boundingBox();
  await page.mouse.move(fr.x + sp.x, fr.y + sp.y); await page.mouse.down(); await page.mouse.move(fr.x + sp.x + 200, fr.y + sp.y, { steps: 5 }); await page.mouse.up();
  ok(await t2.evaluate(() => +data.tmSplit > 56), 'drag the splitter = wider items pane, remembered (' + await t2.evaluate(() => data.tmSplit) + '%)');
  // column grip drag
  const g = await t2.evaluate(() => { const r = document.querySelector('.tqgr[data-cw]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, k: document.querySelector('.tqgr[data-cw]').getAttribute('data-cw') }; });
  await page.mouse.move(fr.x + g.x, fr.y + g.y); await page.mouse.down(); await page.mouse.move(fr.x + g.x + 40, fr.y + g.y, { steps: 4 }); await page.mouse.up();
  ok(await t2.evaluate(() => !!data.tmCw && Object.keys(data.tmCw).length > 0), 'drag a column grip = column width saved');
  // filters
  await t2.click('#tmShow [data-tsh="open"]'); ok(await t2.evaluate(() => document.querySelectorAll('#tmList .tqr[data-ti]').length == 27), 'Show › Open = 27 items');
  await t2.fill('#tmQ', 'Curtain'); await page.waitForTimeout(600);
  ok(await t2.evaluate(() => document.querySelectorAll('#tmList .tqr[data-ti]').length == 9), 'search "Curtain" = 9 open items');
  await t2.fill('#tmQ', ''); await page.waitForTimeout(600); await t2.click('#tmShow [data-tsh="all"]');
  // move a picked item to a calendar day
  await t2.click('#tmList .tqr[data-ti="5"]'); const cd = await t2.evaluate(() => [...document.querySelectorAll('.tmcal td.tmday[data-tday]')].filter(x => !/\boff\b/.test(x.className)).pop().getAttribute('data-tday')); await t2.click('.tmcal td.tmday[data-tday="' + cd + '"]');   // any day in sight (a fixed date runs out)
  ok(await t2.evaluate(cd => byId(data.pnTask).subs[5].day == cd || (byId(data.pnTask).subs[5].plan || '') == cd || JSON.stringify(byId(window.__T)).indexOf(cd) > 0, cd), 'pick an item, click a calendar day = moved there');
  const wk = await t2.evaluate(() => document.querySelectorAll('.tmcal td.tmday').length); await t2.click('#tmWk');
  ok(await t2.evaluate(n => document.querySelectorAll('.tmcal td.tmday').length > n, wk), '+ Week adds a week to the calendar');
  await page.screenshot({ path: out + '/t134-tm.png' });

  // Present samples
  await page.click('.nb[data-k="present"]'); await page.waitForTimeout(700);
  const p = page.frame({ url: /present\.html/ });
  ok(await p.evaluate(() => /Samples/.test(document.getElementById('pMain').innerText)), 'empty Present suggests ★ Samples');
  await p.evaluate(() => smpMake('basic'));
  let r = await p.evaluate(() => { const k = pack(); return { t: k.title, n: k.points.length, s: k.points[1].snips.length, rf: k.points[1].refs.length }; });
  ok(/Basic/.test(r.t) && r.n == 3 && r.rf == 1, 'Basic sample: 3 points, a file to open (' + JSON.stringify(r) + ')');
  await p.evaluate(() => smpMake('complex'));
  r = await p.evaluate(() => { const k = pack(); let rf = 0, sn = 0; k.points.forEach(q => { rf += q.refs.length; sn += q.snips.length; }); return { t: k.title, n: k.points.length, rf, sn, nx: k.points.some(q => q.st == 'next'), au: k.points.some(q => q.auto) }; });
  ok(/Complex/.test(r.t) && r.n == 6 && r.rf >= 6 && r.nx && r.au, 'Complex sample: 6 points, many files, a next-time point, actions from last meeting (' + JSON.stringify(r) + ')');
  await p.click('#bChk'); await page.waitForTimeout(300);
  const ck = await p.evaluate(() => document.getElementById('pChk').innerText);
  ok(/newer/.test(ck) && /missing/.test(ck), 'Check pack on the complex sample shows a newer revision + a missing file (' + ck + ')');
  ok(await p.evaluate(() => D.packs.length == 2), 'both samples kept as packs');
  await page.screenshot({ path: out + '/t134-present.png' });
  await p.click('#bGo'); await page.waitForTimeout(400);
  ok(await p.evaluate(() => document.body.className.indexOf('showing') >= 0), 'the complex sample can be presented');
  await page.screenshot({ path: out + '/t134-show.png' });
};
