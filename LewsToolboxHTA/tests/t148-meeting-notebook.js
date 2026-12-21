// Meeting notebook (2026.12.94): jot notes / links / snips on a meeting line, mark to review, Notebook view, make a task carrying it all
// + pop-out calendar on every date box (core LT.isDateBox, any tab)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const tf = page.frame({ url: /tracker\.html/ });
  await tf.evaluate(() => { data.view = 'mt'; save(); render(); });
  await tf.click('#mtNew');
  await tf.fill('#mtTitle', 'Design team'); await tf.press('#mtTitle', 'Tab');
  await tf.fill('#mtBy', 'Priya'); await tf.press('#mtBy', 'Tab');
  await tf.fill('#mtTx', 'ACTION: update door schedule by Fri\nclient wants the lobby brighter\nDECISION: keep 200 block');
  await tf.waitForTimeout(600);
  // open the line's notebook with the pencil
  const k1 = await tf.evaluate(() => mtLines(mtCur())[1].key), n1 = await tf.evaluate(() => mtLines(mtCur())[1].n);
  await tf.click('#mtRes [data-mx="' + n1 + '"]'); await tf.waitForTimeout(200);
  ok(await tf.evaluate(() => !!document.querySelector('.mtx') && !!$('mtJot')), 'pencil opens the line notebook with a jot box');
  await tf.fill('#mtJot', 'Ask lighting consultant for lux levels'); await tf.press('#mtJot', 'Enter');
  await tf.fill('#mtJot', 'https://example.com/lobby-ref'); await tf.press('#mtJot', 'Enter');
  await tf.fill('#mtJot', 'C:\\Projects\\Tower\\lobby.pdf'); await tf.press('#mtJot', 'Enter');
  const it = await tf.evaluate((k) => { var i = mtCur().items[k]; return { n: i.n.length, l: i.l.length }; }, k1);
  ok(it.n == 1 && it.l == 2, 'Enter adds: 1 note + 2 links (web address and file path found by themselves)');
  ok(await tf.evaluate(() => document.activeElement && document.activeElement.id == 'mtJot'), 'jot box keeps the cursor after adding');
  // a snip on the line (as if pasted)
  await tf.evaluate((k) => { var m = mtCur(); snipAdd({ to: 'mti', m: m, key: k }, 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='); }, k1);
  await tf.waitForTimeout(300);
  ok(await tf.evaluate((k) => mtCur().items[k].s.length == 1 && document.querySelectorAll('.mtx .snp').length == 1, k1), 'pasted snip lands on the open line');
  ok(await tf.evaluate((k) => { var r = document.querySelector('#mtRes [data-mn="' + k + '"]'); return r && /\u{1F4DD}1/u.test(r.innerText) && /\u{1F517}2/u.test(r.innerText); }, n1), 'row shows note / link badges');
  // mark it to review later
  await tf.click('.mtx [data-ia="rv-task"]'); await tf.waitForTimeout(200);
  ok(await tf.evaluate((k) => mtCur().items[k].rv == 'task', k1), 'marked: review later as a task');
  await page.screenshot({ path: out + '/h_mt_notebook.png' });
  await tf.press('#mtJot', 'Escape'); await tf.waitForTimeout(200);
  ok(await tf.evaluate(() => !document.querySelector('.mtx')), 'Esc closes the line notebook');
  // a second line kept as a note
  const n2 = await tf.evaluate(() => mtLines(mtCur())[2].n);
  await tf.click('#mtRes [data-mx="' + n2 + '"]'); await tf.fill('#mtJot', 'Structural to confirm'); await tf.press('#mtJot', 'Enter');
  await tf.click('.mtx [data-ia="rv-note"]'); await tf.waitForTimeout(200);
  // Notebook view
  ok(await tf.evaluate(() => /1 to review/.test($('mtNb').innerText)), 'Notebook button counts 1 to review');
  await tf.click('#mtNb'); await tf.waitForTimeout(300);
  ok(await tf.evaluate(() => document.querySelectorAll('.nbc').length == 1 && /lobby brighter/.test($('nbCard').innerText)), 'Notebook opens on "To review" with the marked line');
  await tf.click('.nbf[data-nbf="all"]'); await tf.waitForTimeout(200);
  ok(await tf.evaluate(() => document.querySelectorAll('.nbc').length == 2), 'All shows both kept lines');
  await tf.fill('#nbQ', 'structural'); await tf.press('#nbQ', 'l'); await tf.fill('#nbQ', 'structural'); await tf.evaluate(() => { MT.nbQ = 'structural'; render(); });
  ok(await tf.evaluate(() => document.querySelectorAll('.nbc').length == 1), 'search narrows the Notebook');
  await tf.evaluate(() => { MT.nbQ = ''; MT.nbF = 'rv'; render(); });
  await page.screenshot({ path: out + '/h_notebook.png' });
  // make the task from the Notebook card
  await tf.click('.nbc [data-ia="make"]'); await tf.waitForTimeout(400);
  const t = await tf.evaluate(() => { var t = data.tasks[data.tasks.length - 1]; return { title: t.title, notes: t.notes || '', refs: (t.refs || []).map(r => r.kind + ':' + r.value), snips: (t.snips || []).length, meet: !!t.meet }; });
  ok(/lobby brighter/i.test(t.title) && /lux levels/.test(t.notes) && t.meet, 'task made from the line carries its notes');
  ok(t.refs.some(r => /^link:https:\/\/example\.com/.test(r)) && t.refs.some(r => /lobby\.pdf/.test(r)) && t.snips == 1, 'links become references, the snip goes with it');
  ok(await tf.evaluate((k) => mtCur().items[k].rv == 'made' && nbCount().rv == 0, k1), 'line now shows as made, nothing left to review');
  await tf.evaluate(() => { MT.nb = false; render(); });
  // ---- pop-out calendar on every date box ----
  ok(await tf.evaluate(() => { var y = function (h) { var d = document.createElement('div'); d.innerHTML = h; return LT.isDateBox(d.firstChild); };
    return y('<input type="text" id="eDue">') && y('<input type="text" class="sD">') && y('<input type="text" placeholder="dd/mm/yyyy">') && y('<input type="text" id="fDate" placeholder="YYYY-MM-DD">') && y('<input type="text" id="tmStart">')
      && !y('<input type="checkbox" id="plDue">') && !y('<input type="text" id="sndTo">') && !y('<input type="text" id="fFrom">') && !y('<input type="text" id="xDate" data-nodate>') && !y('<input type="text" id="qDate" readonly>'); }),
    'date boxes found by name / hint; check boxes, To / From names and data-nodate left alone');
  const p = await tf.evaluate(() => { var f = function (s) { var d = LT.parseAnyDate(s); return d ? d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() : ''; }; return [f('25/12/2026'), f('2026-12-25'), f('25 Dec 2026'), f('Fri 25 Dec 2026')]; });
  ok(p.every(x => x == '2026-12-25'), 'calendar reads dd/mm/yyyy, YYYY-MM-DD and "Fri 25 Dec 2026" (' + p.join(', ') + ')');
  // a real box in another tab: Transmittal register date + Launcher ISO box
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(600);
  const df = page.frame({ url: /delegate\.html/ });
  const box = await df.evaluate(() => { var i = document.createElement('input'); i.type = 'text'; i.id = 'zzDate'; i.placeholder = 'YYYY-MM-DD'; i.value = '2026-03-04'; document.body.appendChild(i); var got = ''; i.addEventListener('change', function () { got = i.value; }); window.__got = function () { return got; }; return true; });
  await df.click('#zzDate'); await page.waitForTimeout(200);
  ok(await df.evaluate(() => $('datePop') && $('datePop').style.display == 'block' && /March 2026/.test($('datePop').innerText)), 'clicking a date box pops the calendar open on its own month');
  await df.click('#datePop [data-day="9"]'); await page.waitForTimeout(150);
  ok(await df.evaluate(() => $('zzDate').value == '2026-03-09' && window.__got() == '2026-03-09' && $('datePop').style.display != 'block'), 'picking a day keeps the box\'s own format (YYYY-MM-DD) and tells the page (change)');
  ok(await df.evaluate(() => /Tomorrow/.test($('datePop').innerHTML) && /Friday/.test($('datePop').innerHTML)), 'quick picks: Today, Tomorrow, Friday, +1 week');
  await df.evaluate(() => { var i = document.createElement('input'); i.type = 'text'; i.className = 'iD'; i.id = 'zz2'; document.body.appendChild(i); });
  await df.focus('#zz2'); await page.waitForTimeout(150);
  ok(await df.evaluate(() => $('datePop').style.display == 'block'), 'tabbing into a date box opens the calendar too');
  await page.screenshot({ path: out + '/h_calendar.png' });
};
