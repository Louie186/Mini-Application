// Tasks > Checklist view: drawing items show Tower, Typology and Model (from the Drawing Register) in their own columns; the model opens with a click
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 900 });
  await page.evaluate(() => { LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (n, title, tower, typo, model) => { D[n] = { num: n, title: title, tower: tower, typo: typo, model: model, ok: true, inMidp: true }; };
    put('5013-KEO-T1-ZZ-SEC-INT-30100', 'UNIT TYPE 1 BR - Type A (Res.1) - SECTIONAL ELEVATIONS', 'T1', '1BRA', '5013-KEO-T1-ZZ-M3-INT-1BRA');
    put('5013-KEO-T2-ZZ-SEC-INT-30140', 'SV UNIT TYPE 1 BR - Type A (Res.2) - SECTIONAL ELEVATIONS', 'T2', 'SV1BRA', '5013-KEO-T2-ZZ-M3-INT-SV1BRA');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [{ tower: 'T1', typo: '1BRA', model: '5013-KEO-T1-ZZ-M3-INT-1BRA', link: 'https://acc.example/m1' }], sets: [] }); });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { const a = blank(); a.title = 'Kitchen material change'; addTask(a);
    a.subs = [{ code: 'TL-001.1', title: '5013-KEO-T1-ZZ-SEC-INT-30100 – UNIT TYPE 1 BR - Type A (Res.1) - SECTIONAL ELEVATIONS', status: 'To do', refs: [], dwg: '5013-KEO-T1-ZZ-SEC-INT-30100' },
      { code: 'TL-001.2', title: '5013-KEO-T2-ZZ-SEC-INT-30140 – SV UNIT TYPE 1 BR - Type A (Res.2) - SECTIONAL ELEVATIONS', status: 'To do', refs: [], dwg: '5013-KEO-T2-ZZ-SEC-INT-30140' },
      { code: 'TL-001.3', title: 'Check the legend', status: 'To do', refs: [] }];
    data.view = 'ck'; data.ckTask = a.id; save(); render(); });
  await page.waitForTimeout(200);
  const head = await t.evaluate(() => [...document.querySelectorAll('.ckt tr:first-child th')].map(x => x.innerText.replace(/[▾▼▲•]/g, '').trim()).join('|'));
  ok(/Description\|Tower\|Typology\|Model\|Who/.test(head), 'Checklist view: Tower, Typology, Model columns after the description: ' + head);
  const rows = await t.evaluate(() => [...document.querySelectorAll('.ckt tr[data-ck]')].map(tr => [...tr.querySelectorAll('.ckinf')].map(c => c.innerText.trim()).join(' / ')));
  ok(/^T1 \/ 1BRA \/ .*INT-1BRA$/.test(rows[0]) && rows[1] == 'T2 / SV1BRA / INT-SV1BRA' && await t.evaluate(() => document.querySelector('.ckt tr[data-ck="1"] .ckmod').title == '5013-KEO-T2-ZZ-M3-INT-SV1BRA'), 'filled from the Drawing Register (model short, full name on hover): ' + rows.slice(0, 2).join(' | '));
  ok(rows[2] == ' /  / ', 'an item that is not a drawing: empty');
  ok(await t.evaluate(() => { const m = document.querySelector('.ckt tr[data-ck="0"] .mlk'); return m && m.getAttribute('data-ml') == 'https://acc.example/m1'; }), 'the model is a link (opens with a click) when the register knows where it opens');
  ok(await t.evaluate(() => document.querySelector('.ckt tr.ckadd td[colspan]').getAttribute('colspan') == '9'), 'the "add an item" row spans the new columns');
  await page.screenshot({ path: out + '/m_checklist_info.png' });
};
