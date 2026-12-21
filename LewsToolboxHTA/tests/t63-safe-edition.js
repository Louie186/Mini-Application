// Safe Edition: nothing in the program runs PowerShell / scripts / hidden programs, changes the registry, makes shortcuts, rewrites itself,
// builds code at run time, reaches the internet, or scrambles what it writes. Task packs are plain, readable HTML.
const fs = require('fs'), path = require('path');
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const root = path.join(__dirname, '..'), files = [];
  const walk = d => fs.readdirSync(d).forEach(f => { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (f != 'tests' && f != 'node_modules') walk(p); } else if (/\.(html|hta|js)$/i.test(f) && !/^FOR-IT/i.test(f)) files.push(p); });
  walk(root);
  const RULES = [[/powershell/i, 'PowerShell'], [/cmd\.exe|cscript|wscript\.exe/i, 'command line / script hosts'], [/--headless|msedge\.exe|chrome\.exe/i, 'a hidden browser'],
    [/\.Run\s*\(/, 'WScript.Shell Run (starting programs)'], [/\.Exec\s*\(/, 'Exec'], [/RegWrite|RegDelete|RegRead/, 'the registry'], [/CreateShortcut/, 'making shortcuts'],
    [/\beval\s*\(|new Function\s*\(/, 'code built at run time'], [/ExecutionPolicy|\biex\b/i, 'policy bypass'], [/XMLHTTP|WinHttp|fetch\s*\(|XMLHttpRequest/i, 'internet requests'],
    [/https?:\/\/(?!www\.w3\.org)[a-z0-9.-]+\.[a-z]{2,}\/\S*\.(js|exe|ps1|bat|cmd|vbs|dll)\b/i, 'downloads'], [/google\.com\/s2\/favicons/i, 'icons from the internet'],
    [/Word\.Application/i, 'Word in the background'], [/atob\s*\([^)]*\)[^;]*\^/, 'unscrambling'], [/scramble\s*\(/, 'scrambling']];
  /* .90: the Pin guide only SHOWS Edge's path for Lew's own shortcut (never starts it) - this exact text only, as written and as bundled in LewsToolbox-Web.html */
  const EDGE_RAW = 'var a = "C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe", b = "C:\\\\Program Files\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe";', EDGE_ESC = JSON.stringify(EDGE_RAW).slice(1, -1);
  ok(fs.readFileSync(path.join(root, 'tabs', 'settings.html'), 'utf8').indexOf(EDGE_RAW) > 0, 'the one allowed mention of Edge (Pin guide text) is where it should be');
  const hits = [];
  files.forEach(p => { const s = fs.readFileSync(p, 'utf8').split('\n'); s.forEach((line, i) => { const code = line.replace(/\/\*.*?\*\//g, '').split(EDGE_RAW).join('').split(EDGE_ESC).join(''); RULES.forEach(([re, what]) => { if (re.test(code) && !/^\s*(\/\/|\*|\/\*)/.test(code)) hits.push(path.relative(root, p) + ':' + (i + 1) + ' ' + what); }); }); });
  ok(!hits.length, 'the program has none of: PowerShell, hidden programs, registry, shortcuts, eval / new Function, internet, scrambling' + (hits.length ? '\n   ' + hits.slice(0, 20).join('\n   ') : ''));
  // the HTA never writes its own file
  const hta = fs.readFileSync(path.join(root, 'LewsToolbox.hta'), 'utf8');
  ok(!/OpenTextFile\(SELF|CopyFile\(tmp, SELF/.test(hta), 'the HTA never rewrites itself');
  // a task pack: plain data + plain code
  await page.evaluate(() => { LT.saveJson(LT.dataPath('delegate.json'), { seq: 1, groups: [], tasks: [{ id: 'a', code: 'T001', title: 'Lobby <ceiling> & "details"', who: 'Ana', due: '', status: 'Not started', subs: [{ code: 'T001.1', title: 'Sheet 1 – café', who: '', due: '', status: 'Not started', notes: '' }], history: [] }] }); });
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(700);
  const d = page.frame({ url: /delegate\.html/ }); await d.evaluate(() => { load(); LT.mkdirs('C:\\Out'); buildPack('C:\\Out\\S.html', [findTask('T001')], 'Akala', 'Lew', 'Ana', 'Ana', 'X', [], {}); });
  const html = await page.evaluate(() => window.__mockFs.files['c:\\out\\s.html'].text);
  ok(/<script type="application\/json" id="lt-pack-data">/.test(html) && /"title":"Lobby \\u003cceiling> & \\"details\\""/.test(html) && !/new Function|atob\(|eval\(/.test(html) && /^[\x09\x0a\x0d\x20-\x7e]*$/.test(html), 'task pack: the data is plain JSON you can read, the code plain - nothing scrambled, plain ASCII');
  fs.writeFileSync('/tmp/claude-0/pack-safe.html', html);
  const pg = await page.context().newPage(); const perr = []; pg.on('pageerror', e => perr.push(e.message)); await pg.goto('file:///tmp/claude-0/pack-safe.html'); await pg.waitForTimeout(600);
  ok(!perr.length && /Lobby <ceiling> & "details"/.test(await pg.evaluate(() => document.body.innerText)) && /Sheet 1 – café/.test(await pg.evaluate(() => document.body.innerText)), 'the pack opens and shows the tasks (special letters too)');
  await pg.close();
  ok(fs.existsSync(path.join(root, 'FOR-IT.md')) && fs.existsSync(path.join(root, 'FOR-IT.html')), 'the "For IT" document is in the folder (FOR-IT.md + FOR-IT.html)');
};
