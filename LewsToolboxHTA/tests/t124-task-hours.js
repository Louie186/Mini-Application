// Tasks › Planner: time per item (S / M / L or typed hours), my hours a day -> "Need X h/day to finish by the due date", "At 3h/day -> done <date>",
// ⏱ Fill days by my hours (checked first, Undo), day headers "hours / my hours" (red when too much)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate(() => { LT.today = () => '2026-12-10';   // Thu
    const x = blank(); x.title = 'Update walls - ARC models'; x.due = '2026-12-18'; addTask(x);
    ['W01 Block 200', 'W02 Curtain wall', 'W03 Drywall 100', 'W04 Drywall 75', 'W05 Fire wall', 'W06 Parapet'].forEach((n, i) => x.subs.push({ code: x.code + '.' + (i + 1), title: n, who: 'Lew', status: 'To do', refs: [] }));
    x.subs.push({ code: x.code + '.7', title: 'W00 done already', status: 'Done', refs: [] });
    save(); window.__id = x.id; data.pnTask = x.id; data.view = 'plan'; render(); });
  const X = () => t.evaluate(() => data.tasks.find(k => k.id == window.__id));
  ok(await t.evaluate(() => /6h of work left/.test(document.querySelector('.pnh').innerText) && /6 without a time/.test(document.querySelector('.pnh').innerText)), 'no times yet: 6 open items count as M (1h) = 6h of work left (6 without a time)');
  ok(await t.evaluate(() => /Need 54m\/day to finish by Fri 18 Dec/.test(document.querySelector('.pnh').innerText)), 'Need 54m/day to finish by Fri 18 Dec (6h over 7 work days)');
  // pick 2, L; pick 2, S
  const pick = async (a, b) => { await t.click('.pnleft [data-pi="' + a + '"]'); await t.click('.pnleft [data-pi="' + b + '"]', { modifiers: ['Control'] }); };
  await pick(0, 1); await t.click('.pnsz[data-sz="L"]'); await page.waitForTimeout(150);
  await pick(2, 3); await t.click('.pnsz[data-sz="S"]'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs.map(s => s.hrs == null ? '-' : s.hrs).join() == '3,3,0.5,0.5,-,-,-'; }), 'S / M / L for the picked items: W01 + W02 = L (3h), W03 + W04 = S (30m), the rest no time');
  await t.evaluate(() => { window.prompt = () => '1.5'; }); await t.click('.pnleft [data-pi="4"]'); await t.click('.pnsz[data-sz="?"]'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => data.tasks.find(k => k.id == window.__id).subs[4].hrs == 1.5), 'h… = type the hours: W05 = 1.5h');
  let s = await t.evaluate(() => document.querySelector('.pnh').innerText);
  ok(/9\.5h of work left/.test(s) && /1 without a time/.test(s) && /type your hours a day/.test(s), 'the summary: 9.5h of work left (1 without a time) - type your hours a day (' + s.replace(/\s+/g, ' ') + ')');
  await t.fill('#pnHpd', '3'); await t.dispatchEvent('#pnHpd', 'change'); await page.waitForTimeout(150);
  s = await t.evaluate(() => document.querySelector('.pnh').innerText);
  ok(/At 3h\/day → done Tue 15 Dec ✔/.test(s), 'my hours a day = 3 → "At 3h/day → done Tue 15 Dec ✔" (4 work days, by the due date) (' + s.replace(/\s+/g, ' ') + ')');
  // fill days
  await t.click('#pnFill'); await page.waitForTimeout(150);
  const rows = await t.evaluate(() => [...document.querySelectorAll('#mvTbl tr')].slice(1).map(r => r.innerText.replace(/\s+/g, ' ')));
  ok(rows.length == 6 && /Thu 10 Dec$/.test(rows[0]) && /Fri 11 Dec$/.test(rows[1]) && rows.slice(2, 5).every(r => /Mon 14 Dec$/.test(r)) && /Tue 15 Dec$/.test(rows[5]), 'Fill days by my hours (3h): W01 (3h) Thu, W02 (3h) Fri, W03 + W04 + W05 (0.5 + 0.5 + 1.5) Mon, W06 Tue (' + rows.join(' | ') + ')');
  ok(await t.evaluate(() => /up to 3h a day/.test($('mvLead').innerText) && $('mvOpt').style.display == 'none'), 'the check says "up to 3h a day"; the Move-what\'s-left options are hidden');
  await page.screenshot({ path: out + '/t124-fill.png' });
  await t.click('#mvOk'); await page.waitForTimeout(200);
  ok(await t.evaluate(() => { const x = data.tasks.find(k => k.id == window.__id); return x.subs.map(s => s.plan || '-').join() == '2026-12-10,2026-12-11,2026-12-14,2026-12-14,2026-12-14,2026-12-15,-'; }), 'Move: the days are set; the done item stays off the plan');
  ok(await t.evaluate(() => { const h = n => (document.querySelector('td[data-pday="' + n + '"] .pnhd') || {}).innerText || ''; return h('2026-12-10') == '3h/3h' && h('2026-12-14') == '2.5h/3h'; }), 'day headers: Thu "3h/3h", Mon "2.5h/3h"');
  await t.fill('#pnHpd', '2'); await t.dispatchEvent('#pnHpd', 'change'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => { const e = document.querySelector('td[data-pday="2026-12-10"] .pnhd'); return /3h\/2h/.test(e.innerText) && /bad/.test(e.className); }), 'my hours a day = 2: Thu shows "3h/2h ⚠" in red (too much)');
  await page.screenshot({ path: out + '/t124-days.png' });
  await t.click('#pnUndoMv'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => data.tasks.find(k => k.id == window.__id).subs.every(s => !s.plan)), 'Undo: no days again');
  await t.evaluate(() => { window.prompt = () => '0.25, 2, 4'; }); await t.click('#pnSizes'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => data.sizes.S == 0.25 && data.sizes.L == 4 && /4h/.test(document.querySelector('.pnsz[data-sz="L"]').title)), '"sizes": S, M, L can be changed (0.25, 2, 4)');
};
