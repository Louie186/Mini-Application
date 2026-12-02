// Drawing Register: renumbered drawings - while a new MIDP loads (Sure ticked, Likely not, "Which one?" when two match) and afterwards (Find renumbered drawings... in Removed from the MIDP); a ticked pair moves sets and details to the new number
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.evaluate(() => { window.__excel = 1;
    const add = (p, t) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const xl = (p, rows) => { const cells = {}; rows.forEach((r, i) => r.forEach((v, j) => { if (v !== '') cells[(i + 1) + ',' + (j + 1)] = { show: v }; })); add(p, 'MOCKXL' + JSON.stringify([{ name: 'INT', visible: -1, cells }])); };
    const H = ['Drawing Number', 'Title', 'Rev'], N = s => '5013-KEO-T1-ZZ-' + s;
    const v1 = [H, ['APARTMENTS', '', ''], [N('PLN-INT-30150-T1'), 'UNIT TYPE 2 BR - PLANS', 'T1'], [N('PLN-INT-30160-T1'), 'UNIT TYPE 2 BR - SECTIONAL ELEVATIONS', 'T1'], [N('PLN-INT-30170-T1'), 'UNIT TYPE 2 BR - RCP', 'T1'],
      [N('DTL-INT-40441-T1'), 'BALCONY DETAIL', 'T1'], [N('DTL-INT-50010-T1'), 'STAIR DETAIL', 'T1'], [N('DTL-INT-60001-T1'), 'LOBBY FINISHES', 'T1']];
    const v2 = [H, ['APARTMENTS', '', ''], [N('PLN-INT-30150-T1'), 'UNIT TYPE 2 BR - PLANS', 'T1'], [N('SEC-INT-30160-T1'), 'UNIT TYPE 2 BR - SECTIONAL ELEVATIONS', 'T1'], [N('PLN-INT-30170-T1'), 'UNIT TYPE 2 BR - RCP', 'T1'],
      [N('DTL-INT-40451-T1'), 'BALCONY DETAIL', 'T1'], [N('DTL-INT-50011-T1'), 'STAIR DETAIL', 'T1'], [N('DTL-INT-50012-T1'), 'STAIR DETAIL', 'T1'], [N('DTL-INT-70001-T1'), 'SOMETHING ELSE', 'T1']];
    xl('C:\\MIDP\\V1.xlsx', v1); xl('C:\\MIDP\\V2.xlsx', v2); });
  await page.click('.nb[data-k="register"]'); await page.waitForTimeout(400);
  const f = page.frame({ url: /register\.html/ });
  await f.evaluate(() => { window.prompt = () => 'Akala'; }); await f.click('#bFirst');
  await f.evaluate(() => { P.setup.sheet = 'INT'; P.setup.towerPart = 3; saveP(); loadMidp('C:\\MIDP\\V1.xlsx'); }); await f.click('#ldOk'); await page.waitForTimeout(200);
  const K = s => '5013-KEO-T1-ZZ-' + s;
  await f.evaluate((k) => { P.sets = [{ id: 's1', name: 'Elevations', keys: [k, '5013-KEO-T1-ZZ-DTL-INT-40441'] }]; const d = P.drawings[k]; d.st = 'In progress'; d.tower = 'T1'; d.typo = '2BRA'; d.ok = true; d.link = 'acc://m1'; saveP(); render(); }, K('PLN-INT-30160'));
  await f.evaluate(() => loadMidp('C:\\MIDP\\V2.xlsx')); await page.waitForTimeout(150);
  const R = await f.evaluate(() => pending.ren.map(r => r.g.slice(-9) + '>' + r.c[r.pick].x.key.slice(-9) + ':' + r.lvl + ':' + (r.on ? 'on' : 'off') + ':' + r.c.length));
  ok(R.some(x => x == 'INT-30160>INT-30160:sure:on:1'), 'PLN → SEC 30160, same title and place: Sure, ticked for you');
  ok(R.some(x => /^INT-40441>INT-40451:likely:off/.test(x)), '40441 → 40451, same title but another sequence: Likely, not ticked');
  ok(R.some(x => /^INT-50010>INT-5001[12]:unsure:off:2/.test(x)), '50010 with two possible matches: "Which one?", never guessed');
  ok(!R.some(x => /60001/.test(x)), 'a removed drawing with no match is left as removed (60001)');
  ok(await f.evaluate(() => /Renumbered: 3/.test($('ldTxt').innerText) && /which one\?/.test($('ldTxt').innerText) && $('ldTxt').querySelectorAll('[data-rnp]').length == 1), 'the New MIDP window shows "Renumbered: 3" with a Which one? choice');
  await page.screenshot({ path: out + '/m_renumber_load.png' });
  /* pick the second stair drawing; leave 40441 unticked */
  await f.evaluate(() => { const s = $('ldTxt').querySelector('[data-rnp]'); s.value = '1'; s.onchange ? s.onchange() : $('ldTxt').onchange({ target: s }); });
  ok(await f.evaluate(() => { const r = pending.ren.find(r => r.lvl == 'unsure'); return r.on && r.c[r.pick].x.key.slice(-5) == '50012'; }), 'choosing one in "Which one?" ticks that pair');
  await f.click('#ldOk'); await page.waitForTimeout(200);
  const st = await f.evaluate(([o, n]) => { const d = P.drawings[n]; return { gone: !P.drawings[o], num: d.num, st: d.st, typo: d.typo, link: d.link, inMidp: d.inMidp, set: P.sets[0].keys.join(), ch: P.changes[n], note: d.fixes && d.fixes[0].from, map: P.fix[o] }; }, [K('PLN-INT-30160'), K('SEC-INT-30160')]);
  ok(st.gone && st.num == K('SEC-INT-30160') && st.st == 'In progress' && st.typo == '2BRA' && st.link == 'acc://m1' && st.inMidp, 'renumbered: status, Tower / Typology and link moved to the new number');
  ok(/SEC-INT-30160/.test(st.set) && /DTL-INT-40441/.test(st.set), 'My set swapped to the new number (the unticked 40441 stays as it was)');
  ok(st.ch == 'renumbered' && /PLN-INT-30160-T1/.test(st.note) && st.map == K('SEC-INT-30160'), 'marked renumbered; the old number kept as a note; files with the old number still found');
  ok(await f.evaluate((k) => P.drawings[k + '50010'] === undefined && P.drawings[k + '50012'].fixes && P.history[0].renList.length == 2 && P.history[0].gone == 2, '5013-KEO-T1-ZZ-DTL-INT-'), 'MIDP history: 2 renumbered, only 2 removed (40441 and 60001)');
  /* afterwards: Removed from the MIDP > Find renumbered drawings... */
  await f.evaluate(() => { view = 'gone'; render(); }); await page.waitForTimeout(100);
  ok(await f.evaluate(() => !!$('bRenum')), 'Removed from the MIDP shows 🔁 Find renumbered drawings...');
  await f.click('#bRenum'); await page.waitForTimeout(100);
  ok(await f.evaluate(() => $('ovRn').style.display == 'block' && RNL.length == 1 && /40441/.test($('rnTxt').innerText) && /40451/.test($('rnTxt').innerText) && $('rnOk').disabled), 'it finds 40441 → 40451 (Likely, not ticked: Renumber is off until you tick)');
  await page.screenshot({ path: out + '/m_renumber_after.png' });
  await f.check('[data-rn="0"]'); await f.click('#rnOk'); await page.waitForTimeout(150);
  ok(await f.evaluate((k) => !P.drawings[k + '40441'] && P.drawings[k + '40451'].inMidp && P.changes[k + '40451'] == 'renumbered' && P.sets[0].keys.indexOf(k + '40451') >= 0, '5013-KEO-T1-ZZ-DTL-INT-'), 'Renumber: 40441 moved to 40451, in the set too');
};
