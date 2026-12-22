// Clean-up .107: one Folder Check bar, What changed from Full check, Hours per week inside People, What's new in its own file, retired pages gone
const fs = require('fs'), path = require('path');
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w), R = path.join(__dirname, '..');
  await page.setViewportSize({ width: 1400, height: 850 });
  ok(!fs.existsSync(R + '/tabs/parts/groups.html') && !fs.existsSync(R + '/tabs/parts/revisions.html') && !fs.existsSync(R + '/LewsToolbox-Core.html'), 'the retired pages and the old web version are out');
  ok(fs.statSync(R + '/core/lt-core.js').size < 200000 && (fs.readFileSync(R + '/core/lt-core.js', 'utf8').match(/\\u[0-9a-f]{4}/g) || []).length < 120, 'the shared file is smaller and has few codes in it');
  ok(await page.evaluate(() => LT.WHATS_NEW.length > 150 && LT.WHATS_NEW[0].v == LT.VERSION), "What's new still has every version, newest first");
  await page.evaluate(() => {
    const add = (p, t) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    add('C:\\Old\\5013-KEO-T1-10100-P01.pdf', 'a'); add('C:\\New\\5013-KEO-T1-10100-P02.pdf', 'bb'); add('C:\\New\\5013-KEO-T1-10101-P01.pdf', 'c');
  });
  await page.click('.nb[data-k="check"]'); await page.waitForTimeout(600);
  const c = page.frame({ url: /check\.html/ });
  for (const v of ['checkall', 'review', 'contents', 'compare', 'quick']) { await c.click('#fcSeg [data-fv="' + v + '"]'); await page.waitForTimeout(300); }
  ok(await c.evaluate(() => cfg.view == 'quick' && $('fcSeg').querySelectorAll('.on').length == 1 && ['checkall', 'review', 'contents', 'compare'].every(v => subFrames[v])), 'each of the five buttons opens its check');
  await c.selectOption('#fcSel', 'naming'); await page.waitForTimeout(300);
  ok(await c.evaluate(() => cfg.view == 'naming' && /Tools: Names/.test($('fcT').innerText) && !$('fcSeg').querySelector('.on')), 'the Tools button opens a tool and says which one');
  await c.click('#fcSeg [data-fv="checkall"]'); await page.waitForTimeout(400);
  const k = page.frame({ url: /checkall\.html/ });
  await k.evaluate(() => { cfg.folders = ['C:\\New']; cfg.f2 = 'C:\\New'; cfg.src = null; cfg.prev = 'C:\\Old'; save(); show(); run(); }); await page.waitForTimeout(1500);
  const has = await k.evaluate(() => { const s = [...document.querySelectorAll('select')].find(x => x.querySelector('option[value="both"]')); if (!s) return ''; s.value = 'both'; s.onchange(); return 'yes'; }); await page.waitForTimeout(900);
  const m = page.frame({ url: /compare\.html/ });
  ok(has == 'yes' && await m.evaluate(() => cfg.a.path == 'C:\\Old' && cfg.b.path == 'C:\\New' && !!result && count('New') == 1 && count('Revised') == 1) && await c.evaluate(() => cfg.view == 'compare'), 'Full check > both submissions side by side: filled in and compared');
  await page.screenshot({ path: out + '/check.png' });
  await page.evaluate(() => LTMain.show('delegate')); await page.waitForTimeout(600); const d = page.frame({ url: /delegate\.html/ });
  await d.evaluate(() => { view = 'list'; render(); }); const inList = await d.evaluate(() => !!document.querySelector('[data-v="workload"]'));
  await d.click('[data-v="people"]'); await d.click('[data-v="workload"]'); await page.waitForTimeout(700);
  ok(!inList && !!page.frame({ url: /workload\.html/ }) && await d.evaluate(() => /Hours per week/.test($('views').innerText)), 'Hours per week opens from People, and only there');
  await page.screenshot({ path: out + '/hours.png' });
};
