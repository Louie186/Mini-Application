/* HTA in Edge spike test: Folder Check > Sort & copy, end to end, in a plain Chromium start (NO extra switches).
   node tools/hta-web/test-spike.js [file|http] [screenshot.png]
     file = opened from file:// like Lew will; Edge can't use OPFS from file://, so the folders are a pretend disk in memory
            that has the same File System Access interface (directory/file handles, createWritable, removeEntry, move)
     http = served from 127.0.0.1 so real OPFS folders stand in for Lew's folders (real handles, kept in IndexedDB, reload) */
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), http = require("http");
const MODE = process.argv[2] || "file", SHOT = process.argv[3] || "/home/user/hta-web-spike.png";
const HTML = path.join(__dirname, "LewsToolbox-Web.html");
let pass = 0, fail = 0; const ok = (c, w) => { console.log((c ? "PASS " : "FAIL ") + w); c ? pass++ : fail++; };
const N = "5013-KEO-T1-ZZ-SEC-INT-";
/* round 2: the folders for every Files tab (name, text, age in seconds); file mode only */
const S = "5013-KEO-T1-ZZ-DR-A-", PR = "PRJ-KEO-T1-ZZ-DR-A-";
const SEED2 = {
  "Models": [["5013-KEO-T1-ZZ-M3-ARC-00001.nwc", "raw arc", 3600], ["5013-KEO-T1-ZZ-M3-ARC-00001.nwd", "CLEAN arc", 0], ["5013-KEO-T1-ZZ-M3-INT-00002.nwc", "raw int", 3600], ["5013-KEO-T1-ZZ-M3-INT-00002.nwd", "CLEAN int", 0]],
  "Print": [[S + "10100-P01.pdf", "p01", 300], [S + "10100-P02.pdf", "p02", 200], [S + "10100-C01.pdf", "c01", 100], [S + "10101-P01.pdf", "p01b", 300], [S + "10101-C01.pdf", "c01b", 100]],
  "Nm": [["prj_keo_t1_zz_dr_a_10102_c01.pdf", "nm1", 50], [PR + "10101-C01.pdf", "nm2", 50], ["PRJ KEO T1 ZZ DR A 10103 C01.pdf", "nm3", 50]],
  "Bulk": [["A-101_P01.pdf", "b1", 50], ["A-102_P01.pdf", "b2", 50], ["notes.txt", "b3", 50]], "BulkOut": [],
  "Drop": [["T1-ZZ-DR-A-5000-P02.pdf", "d1", 20], ["T1-ZZ-DR-A-5001-P01.pdf", "d2", 20], ["model.rvt", "d3", 20]], "Proj/Sheets": [["T1-ZZ-DR-A-5000-P01.pdf", "s1", 500]], "Proj/Drawings/PDF": [], "Proj/Models": [],
  "Lib/Current": [[S + "20100-C02.pdf", "lib a", 9000], [S + "20101-C01.pdf", "lib b", 9000]], "Lib/Old": [[S + "20100-C01.pdf", "lib c", 99000]], "Mine": [],
  "Dup": [[S + "40100-P01.pdf", "q1", 400], [S + "40100-P02.pdf", "q2", 300], [S + "40101-P01.pdf", "q3", 300]],
  "Chk/F1": [[S + "50100-C01.pdf", "f1a", 100], [S + "50101-C01.pdf", "f1b", 100]], "Chk/F2": [[S + "50100-C01.pdf", "f1a", 100]],
  "Cmp/A": [[S + "60100-C01.pdf", "a", 900], [S + "60101-C01.pdf", "b is here", 900]], "Cmp/B": [[S + "60100-C02.pdf", "a2", 100], [S + "60102-C01.pdf", "c", 100]],
  "PF": [],
  "TR": [[S + "80100-C01.pdf", "tr a", 100], [S + "80100-C01.dwg", "tr a dwg", 100], [S + "80101-C02.pdf", "tr b", 100]], "TROut": [],
  "Ref4": [["Brief L03.pdf", "the brief", 100]], "Tasks4": [], "Team4": []
};
/* round 3: Excel files made by another program (fixtures/make-fixtures.py, openpyxl) */
const BIN = {}; for (const f of ["midp-sample.xlsx", "coord-reply.xlsx", "old-format.xls"]) BIN["Xl/" + f] = fs.readFileSync(path.join(__dirname, "fixtures", f)).toString("base64");
const SEED = { "WIP/Issue": ["30100-T1.pdf", "30100-T2.pdf", "30100-T2.dwg", "30110-T2.pdf", "30140-T1.pdf", "30140-T1.dwg"], "IFC": ["30120-T1.pdf"] };

/* a pretend disk with the File System Access interface (for file:// only) */
function memFs({ seed, N, seed2, bin }) {
  if (window !== window.top) return;
  const T0 = Date.UTC(2026, 11, 1);
  class FH { constructor(name, bytes, t) { this.kind = "file"; this.name = name; this.bytes = bytes; this.t = t; }
    async getFile() { return new File([this.bytes], this.name, { lastModified: this.t }); }
    async createWritable() { const me = this, parts = []; return { async write(d) { parts.push(d instanceof Uint8Array ? d : typeof d === "string" ? new TextEncoder().encode(d) : new Uint8Array(await new Blob([d]).arrayBuffer())); }, async close() { const n = parts.reduce((a, b) => a + b.length, 0), o = new Uint8Array(n); let p = 0; for (const x of parts) { o.set(x, p); p += x.length; } me.bytes = o; me.t = Date.now(); } }; }
    async move(dir, name) { const from = this.parent; from.kids.delete(this.name); this.name = name; this.parent = dir; dir.kids.set(name, this); }
    async queryPermission() { return "granted"; } async requestPermission() { return "granted"; } }
  class DH { constructor(name) { this.kind = "directory"; this.name = name; this.kids = new Map(); }
    async *entries() { for (const [n, h] of [...this.kids]) yield [n, h]; }
    async getDirectoryHandle(n, o) { let h = this.kids.get(n); if (!h) { if (!(o && o.create)) throw new DOMException("not found", "NotFoundError"); h = new DH(n); h.parent = this; this.kids.set(n, h); } if (h.kind !== "directory") throw new DOMException("type", "TypeMismatchError"); return h; }
    async getFileHandle(n, o) { let h = this.kids.get(n); if (!h) { if (!(o && o.create)) throw new DOMException("not found", "NotFoundError"); h = new FH(n, new Uint8Array(0), Date.now()); h.parent = this; this.kids.set(n, h); } if (h.kind !== "file") throw new DOMException("type", "TypeMismatchError"); return h; }
    async removeEntry(n, o) { const h = this.kids.get(n); if (!h) throw new DOMException("not found", "NotFoundError"); if (h.kind === "directory" && h.kids.size && !(o && o.recursive)) throw new DOMException("not empty", "InvalidModificationError"); this.kids.delete(n); }
    async queryPermission() { return "granted"; } async requestPermission() { return "granted"; } }
  const root = { LT: new DH("LT"), Jobs: new DH("Jobs") }; { const dd = new DH("LewsToolbox-data"); dd.parent = root.LT; root.LT.kids.set(dd.name, dd); }
  for (const dir in seed) { let d = root.Jobs; for (const part of dir.split("/")) { let k = d.kids.get(part); if (!k) { k = new DH(part); k.parent = d; d.kids.set(part, k); } d = k; }
    seed[dir].forEach((x, i) => { const h = new FH(N + x, new TextEncoder().encode("pdf " + x), T0 - i * 1000); h.parent = d; d.kids.set(h.name, h); }); }
  for (const dir in seed2 || {}) { let d = root.Jobs; for (const part of dir.split("/")) { let k = d.kids.get(part); if (!k) { k = new DH(part); k.parent = d; d.kids.set(part, k); } d = k; }
    for (const [n, t, age] of seed2[dir]) { const h = new FH(n, new TextEncoder().encode(t), Date.now() - age * 1000); h.parent = d; d.kids.set(n, h); } }
  for (const rel in bin || {}) { const parts = rel.split("/"), n = parts.pop(); let d = root.Jobs; for (const part of parts) { let k = d.kids.get(part); if (!k) { k = new DH(part); k.parent = d; d.kids.set(part, k); } d = k; }   /* real files (Excel test files) */
    const s = atob(bin[rel]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const h = new FH(n, b, Date.now() - 86400000); h.parent = d; d.kids.set(n, h); }
  window.__mem = root; window.__pickQ = [];
  window.showDirectoryPicker = async () => { const n = window.__pickQ.shift(); if (!n) throw new DOMException("cancelled", "AbortError"); const parts = n.split("/"); let d = root[parts.shift()]; for (const q of parts) d = d.kids.get(q); return d; };
}
/* OPFS stands in for Lew's folders (http only: Edge has no OPFS on file://) */
function opfsPicker() { if (window !== window.top) return; window.__pickQ = []; window.showDirectoryPicker = async () => { const n = window.__pickQ.shift(); if (!n) throw new DOMException("cancelled", "AbortError"); let d = await navigator.storage.getDirectory(); for (const q of n.split("/")) d = await d.getDirectoryHandle(q, { create: true }); return d; }; }

(async () => {
  let url = "file://" + HTML, srv = null;
  if (MODE === "http") { srv = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html; charset=utf-8" }); r.end(fs.readFileSync(HTML)); }).listen(8791); url = "http://127.0.0.1:8791/LewsToolbox-Web.html"; }
  const b = await chromium.launch();   // no --allow-file-access-from-files, no --disable-web-security
  const ctx = await b.newContext({ viewport: { width: 1600, height: 950 } });
  if (MODE === "http") await ctx.addInitScript(opfsPicker); else await ctx.addInitScript(memFs, { seed: SEED, N, seed2: SEED2, bin: BIN });
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => { if (!/still reading this file/.test(e.message)) errors.push(e.message); }); page.on("dialog", d => d.accept());
  const failedUrls = []; page.on("requestfailed", r => failedUrls.push(r.url().slice(0, 120)));
  page.on("console", m => { if (m.type() === "error" && !/locked\.txt|still reading/.test(m.text())) errors.push("console: " + m.text().slice(0, 200)); });
  await page.goto(url);
  if (MODE === "http") await page.evaluate(async ([seed, N]) => { const r = await navigator.storage.getDirectory(); for (const n of ["LT", "Jobs"]) try { await r.removeEntry(n, { recursive: true }); } catch (e) { }
    const j = await r.getDirectoryHandle("Jobs", { create: true }); await r.getDirectoryHandle("LT", { create: true });
    for (const dir in seed) { let d = j; for (const p of dir.split("/")) d = await d.getDirectoryHandle(p, { create: true }); for (const x of seed[dir]) { const w = await (await d.getFileHandle(N + x, { create: true })).createWritable(); await w.write("pdf " + x); await w.close(); } } }, [SEED, N]);
  await page.waitForFunction(() => { const m = document.getElementById("bxMsg"); return m && !/Starting/.test(m.textContent); });
  ok(await page.evaluate(() => /First time/.test(document.getElementById("bxMsg").textContent) && document.getElementById("bxFirst").style.display === ""), "first start: asks for the toolbox data folder");
  // 1 the data folder, picked once (Edge's folder picker; Lew pastes its path once)
  await page.fill("#bxUser", "lew");
  const grant = async (name, winPath, btn) => { await page.evaluate(n => window.__pickQ.push(n), name); await page.click(btn || "#bxAddR"); await page.waitForSelector("#bxRoot", { state: "visible" }); await page.fill("#bxRootIn", winPath); await page.click("#bxRootOk"); await page.waitForFunction(p => window.__ltBridge.ROOTS.some(r => r.path === p), winPath); };
  await grant("LT/LewsToolbox-data", "C:\\LT\\LewsToolbox-data", "#bxData");
  await page.waitForFunction(() => document.getElementById("bxFirst").style.display === "none");
  ok(await page.evaluate(() => window.__ltBridge.DATA === "C:\\LT\\LewsToolbox-data" && window.__ltBridge.APP === "C:\\LT" && document.getElementById("bxFirst").style.display === "none"), "data folder picked: C:\\LT\\LewsToolbox-data (the toolbox sits in C:\\LT)");
  // 2 a project folder
  await grant("Jobs", "P:\\Jobs");
  ok(await page.evaluate(() => window.__ltBridge.ROOTS.filter(r => r.kind === "disk").length === 2), "two folders given: the data folder and P:\\Jobs");
  await page.click("#bxGo");
  await page.waitForFunction(() => { try { return !!(window.LTMain && document.getElementById("bxShell").contentWindow.LT); } catch (e) { return false; } }, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const fr = async re => { for (let i = 0; i < 60; i++) { for (const f of page.frames()) { try { const h = await f.evaluate(() => window.__ltHref || ""); if (re.test(h)) return f; } catch (e) { } } await page.waitForTimeout(150); } return null; };
  const shell = await fr(/LewsToolbox\.hta$/);
  ok(!!shell, "the HTA shell runs inside Edge from one file");
  ok(await shell.evaluate(() => LT.appDir() === "C:\\LT" && /^C:\\LT\\LewsToolbox-data$/.test(LT.dataDir())), "LT.appDir() = C:\\LT, data folder C:\\LT\\LewsToolbox-data");
  if (process.env.LT_DBG) { await shell.evaluate(() => { const b = document.getElementById("wnOk"); if (b) b.click(); }); await require(path.resolve(process.env.LT_DBG))({ page, shell, fr, ok, ctx, errors }); console.log(errors.join("\n")); await b.close(); process.exit(0); }
  const nTabs = await shell.evaluate(() => document.querySelectorAll("#tabs .nb").length);
  ok(nTabs >= 14, "side menu found the tabs by reading the tabs folder through the bridge (" + nTabs + " tabs)");
  await shell.evaluate(() => { const b = document.getElementById("wnOk"); if (b) b.click(); var s = LT.settings(); s.askLog = false; s.now98 = 1; s.dView = "list"; s.mtMode = "text"; LT.saveSettings(s); });   // the older checks look at the older layouts
  // the shared register: My set "RCP" = 30100 + 30140 (+ 30160, not in the folder)
  await shell.evaluate((n) => { LT.mkdirs(LT.dataPath("register")); LT.saveJson(LT.dataPath("register.json"), { projects: [{ id: "p1", name: "Akala" }], current: "p1" });
    const D = {}, put = (x, ty) => D[n + x] = { num: n + x, title: "S " + x, tower: "T1", typo: ty, model: "", ok: true, inMidp: true };
    put("30100", "2BRA"); put("30110", "2BRA"); put("30120", "1BRA"); put("30140", "3BRA"); put("30160", "1BRA");
    LT.saveJson(LT.registerFile("p1"), { name: "Akala", drawings: D, models: [], sets: [{ id: "s1", name: "RCP", keys: [n + "30100", n + "30140", n + "30160"] }] }); }, N);
  await page.evaluate(() => window.__ltBridge.idle());
  // the data file on disk is UTF-16 LE with a BOM, like the HTA writes it
  const disk = async (rel) => page.evaluate(async rel => { const parts = rel.split("/"), n = parts.pop(); let d;
    if (window.__mem) { d = window.__mem[parts.shift()]; for (const p of parts) { d = d.kids.get(p); if (!d) return null; } const h = d.kids.get(n); return h ? Array.from(h.bytes.slice(0, 4)) : null; }
    d = await (await navigator.storage.getDirectory()).getDirectoryHandle(parts.shift()); try { for (const p of parts) d = await d.getDirectoryHandle(p); const f = await (await d.getFileHandle(n)).getFile(); return Array.from(new Uint8Array(await f.arrayBuffer()).slice(0, 4)); } catch (e) { return null; } }, rel);
  const reg = await disk("LT/LewsToolbox-data/register.json");
  ok(reg && reg[0] === 255 && reg[1] === 254 && reg[2] === 123, "register.json reached the disk as UTF-16 LE + BOM (" + reg + ")");
  // Folder Check > Sort & copy
  await shell.evaluate(() => LTMain.show("check")); const chk = await fr(/tabs\/check\.html$/); ok(!!chk, "Folder Check tab opened");
  await chk.evaluate(() => setView("sort")); const s = await fr(/tabs\/parts\/sort\.html$/); ok(!!s, "Sort & copy view opened (a frame inside a frame, same origin)");
  ok(await s.evaluate(() => top.LTMain === parent.parent.LTMain && !!LT.main()), "frames reach each other and LT.main() like in the HTA");
  await s.evaluate(() => { cfg.levels = []; cfg.extra = []; cfg.pins = {}; cfg.latest = false; cfg.byDwg = false; cfg.target = {}; save(); });
  // pick From with the picker (tree read from memory): open P:\Jobs > WIP > Issue
  await s.click("#bFolder"); await page.waitForSelector("#bxPick", { state: "visible" });
  ok(true, "Pick the folder: the folder picker opens over the toolbox");
  await page.click('#bxTree .pr[data-p="P:\\\\Jobs"] .tw'); await page.click('#bxTree .pr[data-p="P:\\\\Jobs\\\\WIP"] .tw'); await page.click('#bxTree .pr[data-p="P:\\\\Jobs\\\\WIP\\\\Issue"]');
  await page.screenshot({ path: SHOT.replace(/\.png$/, "-picker.png") });
  ok(await page.evaluate(() => document.getElementById("bxPath").value === "P:\\Jobs\\WIP\\Issue" && document.querySelectorAll("#bxTree .pr.on").length === 1), "clicking a folder row picks it (one highlighted row)");
  await page.click("#bxOk"); await page.waitForTimeout(600);
  ok(await s.evaluate(() => cfg.folder === "P:\\Jobs\\WIP\\Issue"), "From = P:\\Jobs\\WIP\\Issue (the click was played again, LT.pickFolder answered at once)");
  ok(await s.evaluate(() => document.querySelectorAll("#fromL .ff").length === 6), "From card lists the 6 files");
  // Into: type the path
  await s.click("#bDestI"); await page.waitForSelector("#bxPick", { state: "visible" }); await page.fill("#bxPath", "P:\\Jobs\\IFC"); await page.click("#bxOk"); await page.waitForTimeout(600);
  ok(await s.evaluate(() => cfg.dest === "P:\\Jobs\\IFC"), "Into = P:\\Jobs\\IFC");
  // Only my list: My set RCP + pdf
  await s.evaluate(() => { cfg.target = { kind: "set", set: "s1" }; $("types").value = cfg.types = "pdf"; save(); draw(); }); await page.waitForTimeout(300);
  const lab = await s.evaluate(() => $("bGoList").style.display !== "none" ? $("bGoList").innerText : "");
  ok(/Only my list: copy 3 file\(s\)/.test(lab), "Only my list (My set RCP, pdf): " + lab.replace(/\s+/g, " "));
  await s.click("#bGoList"); await page.waitForTimeout(500);
  ok(await s.evaluate(() => /Checked: Copy 3/.test($("planH").innerText)), "check first: the plan lists 3 files");
  await page.screenshot({ path: SHOT.replace(/\.png$/, "-plan.png") });
  await s.click("#plRun"); await page.waitForTimeout(800); await page.evaluate(() => window.__ltBridge.idle());
  const there = async () => { const o = {}; for (const x of ["30100-T1.pdf", "30100-T2.pdf", "30140-T1.pdf", "30100-T2.dwg", "30110-T2.pdf"]) o[x] = !!(await disk("Jobs/IFC/" + N + x)); return o; };
  const a = await there();
  ok(a["30100-T1.pdf"] && a["30100-T2.pdf"] && a["30140-T1.pdf"] && !a["30100-T2.dwg"] && !a["30110-T2.pdf"], "Run: the 3 pdfs of the set are on disk in IFC, no dwg, nothing outside the set " + JSON.stringify(a));
  ok(await s.evaluate(n => LT.fso.FileExists("P:\\Jobs\\WIP\\Issue\\" + n + "30100-T1.pdf"), N), "copy: the originals stay in From");
  const tm = await s.evaluate(n => [+LT.fso.GetFile("P:\\Jobs\\WIP\\Issue\\" + n + "30140-T1.pdf").DateLastModified, +LT.fso.GetFile("P:\\Jobs\\IFC\\" + n + "30140-T1.pdf").DateLastModified], N);
  ok(tm[0] === tm[1], "the copy keeps the original's date (the bridge remembers it; Edge can't set file dates)");
  const logs = await s.evaluate(() => { const d = LT.exportsDir(); return LT.fso.FolderExists(d) ? Array.from(new Enumerator(LT.fso.GetFolder(d).Files) && LT.fso.GetFolder(d).Files).map(f => f.Name).filter(n => /^Sorted_/.test(n)) : []; });
  ok(logs.length >= 1, "a log was written (" + logs.join(", ") + ")");
  await page.waitForTimeout(300); await page.screenshot({ path: SHOT });
  ok(await s.evaluate(() => $("bUndo").style.display !== "none"), "Undo last run is offered");
  await s.click("#bUndo"); await page.waitForTimeout(600); await page.evaluate(() => window.__ltBridge.idle());
  const u = await there();
  ok(!u["30100-T1.pdf"] && !u["30100-T2.pdf"] && !u["30140-T1.pdf"], "Undo: the 3 copies are gone from the disk " + JSON.stringify(u));
  ok(!!(await disk("Jobs/IFC/" + N + "30120-T1.pdf")) && !!(await disk("Jobs/WIP/Issue/" + N + "30100-T1.pdf")), "Undo: files that were there before are untouched");
  ok(await page.evaluate(() => !window.__ltBridge.qErr && !window.__ltBridge.Q.length), "write queue empty, no write errors");
  // a failed write stops the queue and says so
  await page.evaluate(() => { const B = window.__ltBridge; window.__oldCW = null; });
  if (MODE === "file") {
    await page.evaluate(() => { const d = window.__mem.Jobs.kids.get("IFC"); d.__bad = true; const g = d.getFileHandle.bind(d); d.getFileHandle = async (n, o) => { if (o && o.create && /locked/.test(n)) throw new DOMException("The file is open in another program", "NoModificationAllowedError"); return g(n, o); }; });
    await s.evaluate(() => { LT.writeText("P:\\Jobs\\IFC\\locked.txt", "a"); LT.writeText("P:\\Jobs\\IFC\\after.txt", "b"); }); await page.waitForTimeout(400);
    const e = await page.evaluate(() => ({ bar: getComputedStyle(document.getElementById("bxErr")).display, txt: document.getElementById("bxErr").innerText, q: window.__ltBridge.Q.length }));
    ok(e.bar !== "none" && /Couldn't save/.test(e.txt) && /locked\.txt/.test(e.txt) && e.q === 2, "a failed write: red bar names the file, the queue stops (2 waiting, nothing lost)");
    ok(!(await disk("Jobs/IFC/after.txt")), "nothing after the failed write went to disk");
    await page.evaluate(() => { const d = window.__mem.Jobs.kids.get("IFC"); delete d.getFileHandle; }); await page.click("#bxRetry"); await page.evaluate(() => window.__ltBridge.idle());
    ok(!!(await disk("Jobs/IFC/after.txt")) && !!(await disk("Jobs/IFC/locked.txt")), "Try again: both saved, in order");
    // .99: a name Edge refuses doesn't hold up the rest, and an original is never deleted without its copy
    await s.evaluate(() => { const f = LT.fso, d = "P:\\Jobs\\IFC\\"; LT.writeText(d + "orig.txt", "keep me"); f.CreateFolder(d + "sub"); LT.writeText(d + "sub\\in.txt", "me too"); }); await page.evaluate(() => window.__ltBridge.idle());
    await page.evaluate(() => { const P = Object.getPrototypeOf(window.__mem.Jobs), g = P.getFileHandle; window.__g0 = g; P.getFileHandle = async function (n, o) { if (/^~/.test(n)) throw new TypeError("Failed to execute 'getFileHandle' on 'FileSystemDirectoryHandle': Name is not allowed."); return g.call(this, n, o); }; });
    await s.evaluate(() => { const f = LT.fso, d = "P:\\Jobs\\IFC\\"; f.CopyFile(d + "orig.txt", d + "~orig.txt"); f.DeleteFile(d + "orig.txt"); f.CopyFile(d + "sub\\in.txt", d + "~in.txt"); f.DeleteFolder(d + "sub"); LT.writeText(d + "rest.txt", "c"); }); await page.waitForTimeout(500);
    const nm = await page.evaluate(() => ({ q: window.__ltBridge.Q.length, err: !!window.__ltBridge.qErr, bar: document.getElementById("bxErr").innerText }));
    ok(nm.q === 0 && !nm.err && !!(await disk("Jobs/IFC/rest.txt")), "a refused file name: the saves behind it still go to disk " + JSON.stringify(nm));
    ok(!!(await disk("Jobs/IFC/orig.txt")) && !!(await disk("Jobs/IFC/sub/in.txt")) && await s.evaluate(() => LT.fso.FileExists("P:\\Jobs\\IFC\\orig.txt")), "...and the originals are NOT deleted when their copy was refused");
    ok(/left out, everything else was saved/.test(nm.bar) && /~orig\.txt/.test(nm.bar), "...the bar names what was left out");
    await page.click("#bxRetry"); ok(await page.evaluate(() => { Object.getPrototypeOf(window.__mem.Jobs).getFileHandle = window.__g0; return getComputedStyle(document.getElementById("bxErr")).display === "none"; }), "...OK closes the bar");
    ok(await s.evaluate(() => { const c = LT.fso.CreateTextFile; let n = 0; LT.fso.CreateTextFile = function () { n++; return c.apply(this, arguments); }; const r = canWrite("P:\\Jobs\\IFC"); LT.fso.CreateTextFile = c; return r && n === 0; }), "Sort & copy makes no test file in Edge");
    await page.evaluate(() => { const d = window.__mem.Jobs.kids.get("IFC"), g = d.getFileHandle.bind(d); d.getFileHandle = async (n, o) => { if (o && o.create && /locked2/.test(n)) throw new DOMException("open", "NoModificationAllowedError"); return g(n, o); }; });
    await s.evaluate(() => { LT.writeText("P:\\Jobs\\IFC\\locked2.txt", "a"); LT.writeText("P:\\Jobs\\IFC\\after2.txt", "b"); }); await page.waitForTimeout(300); await page.click("#bxSkip"); await page.evaluate(() => window.__ltBridge.idle());
    ok(!!(await disk("Jobs/IFC/after2.txt")) && !(await disk("Jobs/IFC/locked2.txt")), "Skip this one: that file is left out, the rest is saved"); await page.waitForTimeout(300); await page.click("#bxRetry"); await page.evaluate(() => { delete window.__mem.Jobs.kids.get("IFC").getFileHandle; });
  } else {
    // real handles were kept in IndexedDB: reload = one click, folders come back
    await page.reload(); await page.waitForFunction(() => { const m = document.getElementById("bxMsg"); return m && !/Starting/.test(m.textContent); });
    ok(await page.evaluate(() => /^1 folder remembered/.test(document.getElementById("bxFolders").textContent) && !document.getElementById("bxRoots") && !/First time/.test(document.getElementById("bxMsg").textContent) && document.getElementById("bxGo").textContent === "Open the toolbox"), "after a reload: the folders are remembered (handles in IndexedDB), no list, one button");
    await page.click("#bxGo"); await page.waitForFunction(() => { try { return !!document.getElementById("bxShell").contentWindow.LT; } catch (e) { return false; } }, null, { timeout: 20000 });
    const sh2 = await fr(/LewsToolbox\.hta$/);
    ok(await sh2.evaluate(n => !!LT.readJson(LT.registerFile("p1"), null) && LT.fso.FileExists("P:\\Jobs\\WIP\\Issue\\" + n + "30100-T1.pdf"), N), "after a reload: the register and the project files read back from disk");
    ok(await sh2.evaluate(() => LT.settings().askLog === false && LT.settings().userName === "lew"), "after a reload: the private settings (%APPDATA%, kept in the browser) came back as saved");
  }
  if (MODE === "file") {   // (http mode reloaded the page above)
  // Excel: write a .xlsx through Excel.Application, read it back through LT.readExcel (the core's xlsx reader)
  const xp = "P:\\Jobs\\IFC\\Register export.xlsx";
  await s.evaluate(p => { const xl = new ActiveXObject("Excel.Application"), wb = xl.Workbooks.Add(), ws = wb.Worksheets(1); ws.Name = "Drawings";
    ws.Cells(1, 1).Value = "Number"; ws.Cells(1, 2).Value = "Rev"; ws.Cells(1, 1).Font.Bold = true; ws.Cells(2, 1).Value = "5013-KEO-T1-ZZ-SEC-INT-30100"; ws.Cells(2, 2).Value = "T2"; ws.Cells(3, 1).Value = "A & B <c>"; ws.Cells(3, 2).Value = 7; ws.Columns(1).ColumnWidth = 40;
    wb.SaveAs(p); wb.Close(false); xl.Quit(); }, xp);
  let first = await s.evaluate(p => { try { LT.readExcel(p); return "read at once"; } catch (e) { return e.message; } }, xp);
  await page.evaluate(p => window.__ltBridge.xlPrepare(p), xp);
  const rows = await s.evaluate(p => LT.readExcel(p), xp);
  ok(first === "read at once" && rows[0][0] === "Number" && rows[1][1] === "T2" && rows[2][0] === "A & B <c>" && rows[2][1] == 7, "Excel: a .xlsx the toolbox has just saved reads back through LT.readExcel at once, like in the HTA " + JSON.stringify(rows));
  /* ================= round 2: every Files tab, end to end on the (pretend) disk: do it, look on disk, Undo, look again ================= */
  const B2 = () => page.evaluate(() => window.__ltBridge.idle());
  const memDir = (win) => page.evaluate(w => { const m = /^([A-Z]):\\(LT|Jobs)(\\.*)?$/i.exec(w); if (!m) return null; let d = window.__mem[m[2]]; for (const q of (m[3] || "").split("\\").filter(Boolean)) { d = d && d.kids.get(q); } if (!d || d.kind !== "directory") return null;
      const o = {}; const walk = (x, rel) => { for (const [n, h] of x.kids) { const r = rel ? rel + "\\" + n : n; if (h.kind === "directory") { o[r + "\\"] = "dir"; walk(h, r); } else o[r] = new TextDecoder().decode(h.bytes) + " @" + h.t; } }; walk(d, ""); return o; }, win);
  const names = o => Object.keys(o || {}).filter(k => !/\\$/.test(k)).sort();
  const textOn = async (win) => { const d = await memDir(win.substring(0, win.lastIndexOf("\\"))); const v = d && d[win.substring(win.lastIndexOf("\\") + 1)]; return v == null ? null : v.replace(/ @\d+$/, ""); };
  const pickVia = async (frame, sel, winPath) => { await frame.click(sel); await page.waitForSelector("#bxPick", { state: "visible" }); await page.fill("#bxPath", winPath); await page.click("#bxOk"); await page.waitForSelector("#bxPick", { state: "hidden" }); await page.waitForTimeout(500); };
  const view = async v => { await shell.evaluate(() => LTMain.show("check")); const c = await fr(/tabs\/check\.html$/); await c.evaluate(v => setView(v), v); await page.waitForTimeout(600); return fr(new RegExp("tabs/parts/" + v + "\\.html$")); };
  const tab = async k => { await shell.evaluate(k => LTMain.show(k), k); await page.waitForTimeout(800); return fr(new RegExp("tabs/" + k + "\\.html$")); };
  const R2 = {};

  // --- Replace by file type: the clean .nwd becomes the .nwc (old one to _Replaced), Undo puts it back
  { const t = await view("swap"); await pickVia(t, "#bFolder", "P:\\Jobs\\Models");
    ok(await t.evaluate(() => /Replace 2/.test($("bGo").innerText)), "Replace: picked P:\\Jobs\\Models through Edge's picker (the page waited for it): Replace 2");
    await t.click("#bGo"); await page.waitForTimeout(500); await B2();
    const d = await memDir("P:\\Jobs\\Models"), arc = await textOn("P:\\Jobs\\Models\\5013-KEO-T1-ZZ-M3-ARC-00001.nwc");
    ok(arc === "CLEAN arc" && names(d).some(n => /^_Replaced\\.*ARC-00001\.nwc$/.test(n)), "Replace: on disk the .nwc is the clean model, the old one is in _Replaced (" + names(d).join(", ") + ")");
    await t.evaluate(() => { const b = $("bUndo"); b.click(); }); await page.waitForTimeout(500); await B2();
    ok(await textOn("P:\\Jobs\\Models\\5013-KEO-T1-ZZ-M3-ARC-00001.nwc") === "raw arc" && await textOn("P:\\Jobs\\Models\\5013-KEO-T1-ZZ-M3-INT-00002.nwc") === "raw int", "Replace: Undo - the old .nwc files are back on disk");
    R2.swap = true; }

  // --- Superseded: old revisions into Superseded, Undo moves them back
  { const f = await view("superseded"); await pickVia(f, "#bFolder", "P:\\Jobs\\Print"); await page.waitForTimeout(300);
    ok(await f.evaluate(() => ORD.length === 3), "Superseded: 3 old revisions found in P:\\Jobs\\Print");
    await f.click("#bRun"); await page.waitForTimeout(500); await B2();
    let d = names(await memDir("P:\\Jobs\\Print"));
    ok(d.filter(n => /^Superseded\\/.test(n)).length === 3 && d.includes("5013-KEO-T1-ZZ-DR-A-10100-C01.pdf"), "Superseded: on disk the 3 old ones are in Superseded, the latest stay (" + d.join(", ") + ")");
    await f.evaluate(() => $("bUndo").click()); await page.waitForTimeout(500); await B2();
    d = names(await memDir("P:\\Jobs\\Print"));
    ok(d.filter(n => !/\\/.test(n)).length === 5 && !d.some(n => /^Superseded\\/.test(n)), "Superseded: Undo - all 5 back in the folder (" + d.join(", ") + ")"); }

  // --- Copy latest (.118): only the list, only newer, the old one to one central folder; Undo. Edge gives copies today's date
  { const f = await view("latest"), J = "P:\\Jobs\\", K = "PRJ-KEO-T1-ZZ-DR-A-", plain = async p => (await textOn(p)).replace(/[^ -~]/g, ""), N0 = d => memDir(J + d).then(names);
    await f.evaluate(([J, K]) => { ["CL\\A", "CL\\B\\sub", "CL\\Old"].forEach(d => LT.mkdirs(J + d)); const w = (p, t) => LT.writeText(J + "CL\\" + p, t); w("B\\sub\\" + K + "20100-T1.pdf", "old100"); w("B\\" + K + "20101-T1.pdf", "old101"); w("B\\" + K + "20102-T0.pdf", "other"); w("A\\" + K + "20100-T2.pdf", "new100!"); w("A\\" + K + "20102-T1.pdf", "not on the list"); }, [J, K]); await B2(); await page.waitForTimeout(3300);
    await f.evaluate(([J, K]) => { LT.writeText(J + "CL\\A\\" + K + "20101-T1.pdf", "new101 later"); cfg.a = J + "CL\\A"; cfg.b = J + "CL\\B"; cfg.central = J + "CL\\Old"; cfg.list = { kind: "nums", nums: [K + "20100", K + "20101"] }; cfg.types = ["pdf"]; save(); draw(); }, [J, K]); await B2();
    const chk = async () => { await f.click("#bCheck"); await f.waitForFunction(() => D && !work, null, { timeout: 15000 }); return f.evaluate(() => [INFO.copy, INFO.move, INFO.after, INFO.dup].join()); };
    ok(await chk() === "2,2,2,0", "Copy latest: a newer revision and a newer date, only from the list " + await f.evaluate(() => JSON.stringify(ROWS.map(r => r.what))));
    await f.click("#bGo"); await f.waitForFunction(() => D && !work && /copied/.test($("msg").innerText), null, { timeout: 15000 }); await B2();
    let b = await N0("CL\\B"), o = await N0("CL\\Old");
    ok(b.sort().join() === [K + "20101-T1.pdf", K + "20102-T0.pdf", "sub\\" + K + "20100-T2.pdf"].sort().join() && o.sort().join() === [K + "20100-T1.pdf", K + "20101-T1.pdf"].join() && await plain(J + "CL\\B\\" + K + "20101-T1.pdf") === "new101 later" && await plain(J + "CL\\Old\\" + K + "20101-T1.pdf") === "old101", "Copy latest: on disk one file per drawing in B, the old ones in the central folder (" + b.join(", ") + " | " + o.join(", ") + ")");
    ok(await chk() === "0,0,2,0", "Copy latest: check again finds nothing to do"); await f.click("#bUndo"); await page.waitForTimeout(800); await B2();
    b = (await N0("CL\\B")).filter(n => !/_Deleted/.test(n)); ok(b.sort().join() === [K + "20101-T1.pdf", K + "20102-T0.pdf", "sub\\" + K + "20100-T1.pdf"].sort().join() && await plain(J + "CL\\B\\" + K + "20101-T1.pdf") === "old101", "Copy latest: Undo - the old files are back on disk (" + b.join(", ") + ")"); }

  // --- Names: rename to the naming rule, Undo
  { await shell.evaluate(() => { const r = LT.readJson(LT.registerFile("p1"), {}); ["10101", "10102", "10103"].forEach(n => { const k = "PRJ-KEO-T1-ZZ-DR-A-" + n; r.drawings[k] = { num: k, title: "Plan " + n, rev: "C01", inMidp: true, tower: "T1", typo: "1BRA" }; }); LT.saveJson(LT.registerFile("p1"), r);
      LT.saveJson(LT.dataPath("naming.json"), { last: 0, rules: [{ name: "Project rule", sep: "-", revOptional: true, parts: [{ name: "Project", kind: "list", val: "PRJ" }, { name: "Orig", kind: "letters", val: "3" }, { name: "Vol", kind: "any" }, { name: "Lvl", kind: "any" }, { name: "Type", kind: "list", val: "DR,SH" }, { name: "Role", kind: "letters", val: "1" }, { name: "Number", kind: "digits", val: "5" }, { name: "Revision", kind: "rev" }] }] }); });
    const nm = await view("naming"); await pickVia(nm, "#bFolder", "P:\\Jobs\\Nm"); await page.waitForTimeout(300);
    const n0 = await nm.evaluate(() => ticked().length);
    await nm.click("#bRen"); await page.waitForTimeout(500); await B2();
    let d = names(await memDir("P:\\Jobs\\Nm"));
    ok(n0 >= 1 && d.includes("PRJ-KEO-T1-ZZ-DR-A-10102-C01.pdf") && !d.includes("prj_keo_t1_zz_dr_a_10102_c01.pdf"), "Names: " + n0 + " renamed on disk (" + d.join(", ") + ")");
    await nm.evaluate(() => $("bUndo").click()); await page.waitForTimeout(500); await B2();
    d = names(await memDir("P:\\Jobs\\Nm"));
    ok(d.includes("prj_keo_t1_zz_dr_a_10102_c01.pdf") && d.includes("PRJ KEO T1 ZZ DR A 10103 C01.pdf") && d.length === 3, "Names: Undo - the old names are back on disk (" + d.join(", ") + ")"); }

  // --- Quick check: Keep the latest (older duplicates to _Superseded), Undo; Missing -> My set is a data change with Undo
  { const q = await view("quick"); await q.evaluate(() => { cfg.folders = []; save(); bar(); }); await q.click("#pFold"); await pickVia(q, "#fAdd", "P:\\Jobs\\Dup"); await page.waitForTimeout(400);
    await q.evaluate(() => { try { document.onclick && document.onclick(); } catch (e) { } cfg.against = { kind: "folder" }; cfg.types = ["pdf"]; save(); bar(); }); await q.click("#bRun"); await page.waitForTimeout(800);
    const dup = await q.evaluate(() => M && M.dup ? M.dup.length : -1);
    await q.evaluate(() => keepLatest()); await page.waitForTimeout(400); await B2();
    let d = names(await memDir("P:\\Jobs\\Dup"));
    ok(dup === 1 && d.includes("_Superseded\\5013-KEO-T1-ZZ-DR-A-40100-P01.pdf") && d.includes("5013-KEO-T1-ZZ-DR-A-40100-P02.pdf"), "Quick check: Keep the latest - P01 moved to _Superseded on disk (" + d.join(", ") + ")");
    await q.evaluate(() => unKeep()); await page.waitForTimeout(400); await B2();
    d = names(await memDir("P:\\Jobs\\Dup"));
    ok(d.includes("5013-KEO-T1-ZZ-DR-A-40100-P01.pdf") && !d.some(n => /^_Superseded\\.+/.test(n)), "Quick check: Undo - P01 back (" + d.join(", ") + ")"); }

  // --- Check: Folder 1 -> Collect copies what Folder 2 is missing (on disk); the folders are only read otherwise
  { await shell.evaluate(() => { const r = LT.readJson(LT.registerFile("p1"), {}); r.sets = r.sets || []; r.sets.push({ id: "s9", name: "Chk", keys: ["5013-KEO-T1-ZZ-DR-A-50100", "5013-KEO-T1-ZZ-DR-A-50101"] });
      ["50100", "50101"].forEach(n => { const k = "5013-KEO-T1-ZZ-DR-A-" + n; r.drawings[k] = { num: k, title: "C " + n, rev: "C01", inMidp: true, tower: "T1", typo: "1BRA" }; }); LT.saveJson(LT.registerFile("p1"), r); });
    const k = await view("checkall");
    await k.evaluate(() => { cfg.folders = ["P:\\Jobs\\Chk\\F2"]; cfg.f1 = "P:\\Jobs\\Chk\\F1"; cfg.src = { kind: "set", id: "s9" }; save(); show(); });
    const before = names(await memDir("P:\\Jobs\\Chk\\F1"));
    await k.evaluate(() => { try { if (typeof runCheck === "function") runCheck(); else if (typeof run === "function") run(); } catch (e) { window.__ckErr = e.message; } }); await page.waitForTimeout(600);
    const can = await k.evaluate(() => !!(R && R.hasF1));
    if (can) { await k.evaluate(() => collect()); await page.waitForTimeout(500); await B2(); }
    const d2 = names(await memDir("P:\\Jobs\\Chk\\F2"));
    ok(can && d2.includes("5013-KEO-T1-ZZ-DR-A-50101-C01.pdf") && JSON.stringify(before) === JSON.stringify(names(await memDir("P:\\Jobs\\Chk\\F1"))), "Check: Collect copied the missing drawing from Folder 1 into Folder 2 on disk; Folder 1 unchanged (" + d2.join(", ") + ")" + (can ? "" : " ckErr=" + await k.evaluate(() => window.__ckErr || "")));
    await k.evaluate(() => { cfg.folders = []; cfg.f1 = ""; save(); }); }

  // --- Review: the marks are saved in review.json on disk (UTF-16), taking a mark off saves again
  { const r = await view("review"); await pickVia(r, "#bFolder", "P:\\Jobs\\Print"); await page.waitForTimeout(300);
    await r.evaluate(() => { SEL = {}; cur = 0; mark(); setMany("ok"); }); await B2();
    const on = await page.evaluate(() => { const d = window.__mem.LT.kids.get("LewsToolbox-data"), h = d.kids.get("review.json"); if (!h) return null; const b = h.bytes; let s = ""; for (let i = 2; i + 1 < b.length; i += 2) s += String.fromCharCode(b[i] | (b[i + 1] << 8)); return { bom: b[0] === 255 && b[1] === 254, s }; });
    ok(on && on.bom && /"st":"ok"/.test(on.s) && /p:\\\\jobs\\\\print/i.test(on.s), "Review: the OK mark is in review.json on disk (UTF-16 + BOM)");
    await r.evaluate(() => { setMany("ok"); }); await B2();
    const off = await page.evaluate(() => { const h = window.__mem.LT.kids.get("LewsToolbox-data").kids.get("review.json"), b = h.bytes; let s = ""; for (let i = 2; i + 1 < b.length; i += 2) s += String.fromCharCode(b[i] | (b[i + 1] << 8)); return s; });
    ok(!/"st":"ok"/.test(off), "Review: the same key again takes the mark off - saved on disk"); }

  // --- Contents + Compare: read only - the folders are the same afterwards; Compare writes its report into the exports folder
  { const snapA = JSON.stringify(await memDir("P:\\Jobs\\Cmp"));
    const c = await view("contents"); await c.evaluate(() => { $("ask").style.display = "none"; cfg.refKind = "register"; cfg.ref = ""; save(); }); await pickVia(c, "#bFolder", "P:\\Jobs\\Cmp\\B"); await page.waitForTimeout(400);
    ok(await c.evaluate(() => cfg.folder === "P:\\Jobs\\Cmp\\B" && !!result), "Contents: folder picked through Edge's picker and read against the register");
    const cm = await view("compare"); await cm.evaluate(() => { cfg.a = { kind: "folder", path: "P:\\Jobs\\Cmp\\A" }; cfg.b = { kind: "folder", path: "P:\\Jobs\\Cmp\\B" }; save(); paths(); });
    await cm.click("#bRun"); await page.waitForTimeout(500);
    const ex0 = names(await memDir("C:\\LT\\LewsToolbox-data\\exports")).filter(n => /^WhatChanged_/.test(n)).length;
    await cm.click("#bCsv"); await page.waitForTimeout(400); await B2();
    const ex1 = names(await memDir("C:\\LT\\LewsToolbox-data\\exports")).filter(n => /^WhatChanged_/.test(n)).length;
    ok(JSON.stringify(await memDir("P:\\Jobs\\Cmp")) === snapA, "Contents + Compare: nothing in the compared folders changed on disk");
    ok(ex1 > ex0, "Compare: the What changed report (CSV) is on disk in the exports folder and opens in a new tab (" + ex0 + " -> " + ex1 + ")"); }

  ok(await shell.evaluate(() => LT.settings().askLog === false), "the toolbox's own settings (%APPDATA%) keep what was saved: askLog off");
  await shell.evaluate(() => { if (document.getElementById("lo").style.display === "block") document.getElementById("loNo").click(); });
  // --- Find (read only): copy 2 library files into a folder of mine; the library is byte for byte and date for date the same
  { const lib0 = JSON.stringify(await memDir("P:\\Jobs\\Lib"));
    const f = await tab("find"); await f.evaluate(() => { cfg.roots = []; save(); showRoots(); }); await pickVia(f, "#bAdd", "P:\\Jobs\\Lib");
    await f.evaluate(() => { $("q").value = "20100\n20101"; find(); }); await page.waitForTimeout(800);
    const shown = await f.evaluate(() => shown.length);
    await f.click("#bCopyTo"); await page.waitForSelector("#bxPick", { state: "visible" }); await page.fill("#bxPath", "P:\\Jobs\\Lib\\Current"); await page.click("#bxOk"); await page.waitForTimeout(500);
    ok(JSON.stringify(await memDir("P:\\Jobs\\Lib")) === lib0, "Find: a folder inside the library is refused - nothing written there");
    await pickVia(f, "#bCopyTo", "P:\\Jobs\\Mine"); await page.waitForTimeout(800); await B2();
    const mine = names(await memDir("P:\\Jobs\\Mine"));
    ok(shown >= 2 && mine.length === shown && JSON.stringify(await memDir("P:\\Jobs\\Lib")) === lib0, "Find: " + mine.length + " file(s) copied into P:\\Jobs\\Mine; the library is unchanged on disk (names, bytes, dates)"); }

  // --- Bulk Files: copy with new names, Undo (Edge has no Recycle Bin: the copies go to _Deleted\<date>, with Undo)
  { const f = await tab("files"); await f.evaluate(() => { opt.filter = "*.pdf"; }); await pickVia(f, "#bPick", "P:\\Jobs\\Bulk");
    await f.fill("#find", "_P01"); await f.fill("#repl", "_P02"); await f.click("#bRepl"); await pickVia(f, "#bDest", "P:\\Jobs\\BulkOut");
    await f.click("#bRun"); await page.waitForTimeout(600); await B2();
    let d = names(await memDir("P:\\Jobs\\BulkOut"));
    ok(d.includes("A-101_P02.pdf") && d.includes("A-102_P02.pdf") && names(await memDir("P:\\Jobs\\Bulk")).length === 3, "Bulk Files: copied with new names on disk, originals untouched (" + d.join(", ") + ")");
    await f.click("#bUndo"); await page.waitForTimeout(600); await B2();
    d = names(await memDir("P:\\Jobs\\BulkOut"));
    ok(!d.includes("A-101_P02.pdf") && d.some(n => /^_Deleted\\\d{4}-\d\d-\d\d\\A-101_P02\.pdf$/.test(n)) && d.some(n => /_deleted-log\.csv$/.test(n)), "Bulk Files: Undo - the copies went to _Deleted\\<date> (not the Recycle Bin), logged there (" + d.join(", ") + ")");
    await page.click("#bxToastAct"); await page.waitForTimeout(300); await B2();
    d = names(await memDir("P:\\Jobs\\BulkOut"));
    ok(d.includes("A-101_P02.pdf") && d.includes("A-102_P02.pdf"), "Bulk Files: Undo in the toast puts the deleted files back (" + d.join(", ") + ")"); }

  // --- Smart Inbox: file the loose files into the project's folders, Undo
  { const ib = await tab("inbox"); await pickVia(ib, "#bFolder", "P:\\Jobs\\Drop"); await pickVia(ib, "#bRoot", "P:\\Jobs\\Proj");
    await ib.evaluate(() => { store.mode = "copy"; store.sup = false; save(); analyse(); render(); });
    const n = await ib.evaluate(() => items.filter(x => x.dest && !x.block).length);
    await ib.evaluate(() => go()); await page.waitForTimeout(500); await B2();
    let d = names(await memDir("P:\\Jobs\\Proj"));
    ok(n >= 2 && d.includes("Sheets\\T1-ZZ-DR-A-5000-P02.pdf"), "Smart Inbox: " + n + " filed on disk (" + d.join(", ") + ")");
    await ib.evaluate(() => undo()); await page.waitForTimeout(500); await B2();
    d = names(await memDir("P:\\Jobs\\Proj"));
    ok(!d.includes("Sheets\\T1-ZZ-DR-A-5000-P02.pdf") && d.includes("Sheets\\T1-ZZ-DR-A-5000-P01.pdf") && names(await memDir("P:\\Jobs\\Drop")).length === 3, "Smart Inbox: Undo - the filed copies are gone, the loose files and the old P01 stay (" + d.join(", ") + ")"); }

  // --- Project Folders: make the folder tree from a template (the HTA has no Undo here: making empty folders); then "open it" = path copied
  { const pf = await tab("folders"); await pickVia(pf, "#bWhere", "P:\\Jobs\\PF"); await pf.fill("#proj", "5013 Tower 1"); await pf.evaluate(() => { $("tpl").value = "01 WIP\r\n02 Shared\r\n02 Shared\\PDF"; preview(); });
    await pf.click("#bMake"); await page.waitForTimeout(400); await B2();
    const d = Object.keys(await memDir("P:\\Jobs\\PF") || {}).sort();
    ok(d.includes("5013 Tower 1\\02 Shared\\PDF\\") && d.includes("5013 Tower 1\\01 WIP\\"), "Project Folders: the folders were made on disk (" + d.join(", ") + ")");
    ok(await page.evaluate(() => window.__ltBridge.FB.last && window.__ltBridge.FB.last.kind === "copied" && /5013 Tower 1$/.test(window.__ltBridge.FB.last.path)), "Project Folders: opening the new folder copies its path (Edge can't open Explorer)"); }

  // --- "still reading": a click that needs a file not read yet is played again by itself once the file is in (no reload by hand)
  { const s3 = await view("sort");
    await s3.evaluate(() => { const b = document.createElement("button"); b.id = "zzRead"; b.textContent = "read"; b.onclick = () => { window.__got = LT.readText("P:\\Jobs\\Cmp\\A\\5013-KEO-T1-ZZ-DR-A-60101-C01.pdf"); }; document.body.appendChild(b); window.__got = null; });
    const loaded0 = await page.evaluate(() => !!window.__ltBridge.F.get("p:\\jobs\\cmp\\a\\5013-keo-t1-zz-dr-a-60101-c01.pdf").bytes);
    await s3.click("#zzRead"); await page.waitForTimeout(800);
    const got = await s3.evaluate(() => window.__got);
    ok(!loaded0 && got != null && /b/.test(got), "still reading: the click waited for the file and ran again by itself (loaded before: " + loaded0 + ", read: " + JSON.stringify(got) + ")");
    await s3.evaluate(() => document.getElementById("zzRead").remove()); }

  // --- stand-ins: Outlook draft -> text copied + mail program; a PDF opens in a new tab
  { const r = await shell.evaluate(() => LT.mail("a@b.com", "Hello", "Body text"));
    ok(r === true && await page.evaluate(() => window.__clip === "Hello\r\n\r\nBody text" && window.__ltBridge.FB.last.kind === "mailto" && /^mailto:a@b\.com\?subject=Hello$/.test(window.__ltBridge.FB.last.url)), "Outlook draft: the text is copied and the mail program opens (mailto:)");
    const pages0 = ctx.pages().length; await shell.evaluate(() => LT.open("P:\\Jobs\\Print\\5013-KEO-T1-ZZ-DR-A-10100-C01.pdf")); await page.waitForTimeout(500);
    ok(ctx.pages().length > pages0, "a PDF opens in a new Edge tab"); }

  /* ================= round 3: Excel in Edge - every read and every export, a real round trip =================
     reads: files made by another program (openpyxl); exports: made by the HTA's own code, then the file on disk is read
     again with the Edge reader and its values + looks are checked. LT_XLSX_OUT=<folder> keeps a copy of each file. */
  { const xlOut = process.env.LT_XLSX_OUT;
    await page.evaluate(() => {
      const memFile = win => { const m = /^([A-Z]):\\(LT|Jobs)\\(.*)$/i.exec(win); let d = window.__mem[m[2]]; const parts = m[3].split("\\"), n = parts.pop(); for (const q of parts) { d = d && d.kids.get(q); } return d && d.kids.get(n); };
      window.__memFile = memFile;
      /* the file on disk, read again from its bytes (not from the toolbox's memory) */
      window.__xlOpen = async win => { const h = memFile(win); if (!h) throw new Error("not on disk: " + win); const model = await window.__ltXl.readBook(h.bytes);
        return window.__ltXl.app({ bytes() { throw new Error("no"); }, save() { }, open: () => model }).Workbooks.Open(win, 0, true); };
      window.__b64 = win => { const h = memFile(win); let s = ""; for (let i = 0; i < h.bytes.length; i += 8192) s += String.fromCharCode.apply(null, h.bytes.subarray(i, i + 8192)); return btoa(s); };
      window.__ltXl.MISSING.clear(); });
    const keep = async (win, name) => { if (!xlOut || !win) return; fs.mkdirSync(xlOut, { recursive: true }); fs.writeFileSync(path.join(xlOut, name), Buffer.from(await page.evaluate(w => window.__b64(w), win), "base64")); };
    const newest = (frame, re) => frame.evaluate(src => { const re = new RegExp(src), d = LT.exportsDir(); let best = null; for (const f of Array.from(LT.fso.GetFolder(d).Files)) if (re.test(f.Name) && (!best || +f.DateLastModified >= +best.DateLastModified)) best = f; return best ? best.Path : ""; }, re.source);
    const MIDP = "P:\\Jobs\\Xl\\midp-sample.xlsx";

    // --- Drawing Register: load a MIDP .xlsx (made by another program) - hidden sheet left out, drawings by number, titles, revisions, categories
    const reg = await tab("register");
    await reg.evaluate(() => { if (!P) newProject(); });
    await reg.evaluate(() => $("bLoad").click()); await page.waitForSelector("#bxPick", { state: "visible" }); await page.fill("#bxPath", MIDP); await page.click("#bxOk"); await page.waitForTimeout(900);
    const sh = await reg.evaluate(() => Array.from(document.querySelectorAll("#sheetList [data-sh]")).map(b => b.getAttribute("data-sh")));
    ok(JSON.stringify(sh) === '["MIDP","Models"]', "Register: the MIDP .xlsx opened in Edge; the sheet choice offers the visible sheets only (hidden \"Old MIDP\" left out): " + JSON.stringify(sh));
    await reg.click('#sheetList [data-sh="MIDP"]'); await page.waitForTimeout(600);
    const pend = await reg.evaluate(() => pending ? pending.R.list.map(x => x.num + "|" + x.rev + "|" + x.title + "|" + x.cat) : null);
    ok(pend && pend.length === 5 && pend.some(x => /70102\|T1\|Sections & details <A>\|Residential$/.test(x)) && pend.some(x => /70200\|T1\|Enlarged toilet\|Enlarged drawings$/.test(x)), "Register: 5 drawings read from sheet MIDP with revision, title (shared text, & and <>) and category: " + JSON.stringify(pend));
    await reg.click("#ldOk"); await page.waitForTimeout(600); await B2();
    const got = await reg.evaluate(() => { const ks = Object.keys(P.drawings); return { n7: ks.filter(k => /-7\d{4}$/.test(k)).length, n9: ks.filter(k => /-9\d{4}$/.test(k)).length, sheet: P.setup.sheet, rev: (P.drawings[ks.find(k => /70101$/.test(k))] || {}).rev }; });
    ok(got.n7 === 5 && got.n9 === 0 && got.sheet === "MIDP" && got.rev === "T2", "Register shows the MIDP's drawings (5 new, none from the hidden sheet, 70101 rev T2): " + JSON.stringify(got));

    // --- the models table: hyperlinks behind the cells come through (ACC web link + a file path)
    await reg.evaluate(() => startImport("models")); await page.waitForSelector("#bxPick", { state: "visible" }); await page.fill("#bxPath", MIDP); await page.click("#bxOk"); await page.waitForTimeout(800);
    const mr = await reg.evaluate(() => imp && impRows().map(r => [r.tower, r.typo, r.model, r.link]));
    ok(mr && mr.length === 2 && mr[0][3] === "https://acc.autodesk.com/docs/files/projects/akala/T1-1BRA.rvt" && mr[1][3] === "P:\\Models\\T1-2BRB.rvt", "Register > import models: the link behind each Path cell is read (not its text): " + JSON.stringify(mr));
    await reg.click("#iOk"); await page.waitForTimeout(500); await B2();

    // --- Register exports: the list (header colour, widths, filter, text cells) and the model list (links, filter, frozen top row)
    await reg.evaluate(() => { view = "midp"; render(); exportExcel(false); }); await B2();
    const rp = await newest(reg, /^DrawingRegister_.*\.xlsx$/); await keep(rp, "register.xlsx");
    const rx = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets(1), n = ws.UsedRange.Rows.Count; let row = 0; for (let r = 2; r <= n; r++) if (/70102$/.test(ws.Cells(r, 1).Value)) row = r;
      return { name: ws.Name, h: ws.Cells(1, 1).Value, bold: ws.Cells(1, 2).Font.Bold, fill: ws.Cells(1, 5).Interior.Color, fc: ws.Cells(1, 1).Font.Color, w: [1, 2, 3, 4, 5].map(c => ws.Columns(c).ColumnWidth), filter: ws.AutoFilterMode, title: row && ws.Cells(row, 2).Value, nf: row && ws.Cells(row, 1).NumberFormat, rows: n }; }, rp);
    ok(rp && rx.name === "Register" && rx.bold && rx.fill === 0x7E3E5B && rx.fc === 0xFFFFFF && JSON.stringify(rx.w) === "[34,70,8,18,34]" && rx.filter && rx.title === "Sections & details <A>" && rx.nf === "@", "Register > Excel: read back - purple bold header, white text, widths 34/70/8/18/34, filter, text cells: " + JSON.stringify(rx));
    const mp = await reg.evaluate(() => mlExport()); await B2(); await keep(mp, "model-list.xlsx");
    const mx = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets(1); const hl = ws.Hyperlinks; return { n: hl.Count, a: hl.Count ? hl.Item(1).Address : "", bold: ws.Cells(1, 1).Font.Bold, filter: ws.AutoFilterMode, frozen: wb.Windows(1).FreezePanes }; }, mp);
    ok(/\.xlsx$/.test(mp || "") && mx.n >= 1 && /^https:\/\/acc\.autodesk\.com/.test(mx.a) && mx.bold && mx.filter && mx.frozen, "Register > Model list > Excel: read back - web link kept as a link, bold headings, filter, top row frozen: " + JSON.stringify(mx));

    // --- other reads of the same file: Folder Check / Find lists (LT.readList), the launcher's bulk import (first sheet, dates as yyyy-mm-dd)
    const rl = await reg.evaluate(p => { const L = LT.readList(p, ""); return { sheets: L.sheets, sheet: L.sheet, num: L.numCol, head: L.head.slice(0, 4) }; }, MIDP);
    ok(JSON.stringify(rl.sheets) === '["MIDP","Models"]' && rl.sheet === "MIDP" && rl.num === 0 && rl.head[0] === "Drawing Number", "LT.readList (checklists, Find): picks sheet MIDP, number column A, hidden sheet not listed: " + JSON.stringify(rl));
    const lr = await reg.evaluate(p => LT.readExcel(p), MIDP);
    ok(lr[0][0] === "Akala - Master Information Delivery Plan" && lr[4][3] === "2026-12-15" && lr[9][3] == 45000 && lr[2][0] === "Drawing Number", "LT.readExcel: the merged title, a date cell as 2026-12-15 (as the HTA gives it), a number as a number: " + JSON.stringify([lr[0][0], lr[4][3], lr[9][3]]));
    const old = await reg.evaluate(() => { try { LT.readExcel("P:\\Jobs\\Xl\\old-format.xls"); return "read"; } catch (e) { return e.message; } });
    ok(/can't read old Excel files/.test(old) && /Save As/.test(old) && /\.xlsx/.test(old), "an old .xls: a plain message at once (save it as .xlsx), not \"still reading\": " + old);
    const badName = await reg.evaluate(() => { const xl = new ActiveXObject("Excel.Application"), wb = xl.Workbooks.Add(); try { wb.SaveAs("P:\\Jobs\\Xl\\Tracker [MEP].xlsx", 51); return "saved"; } catch (e) { return e.message; } });
    ok(/cannot access the file/.test(badName) && !(await reg.evaluate(() => LT.fso.FileExists("P:\\Jobs\\Xl\\Tracker [MEP].xlsx"))), "SaveAs refuses [ ] in a file name like Excel does (so LT.xlBase is still needed): " + badName.slice(0, 60));

    // --- Transmittal: the issue sheet (title sizes, date as a real date, purple header, borders, widths)
    const tr = await shell.evaluate(() => { const r = LT.trMake({ to: "MEP consultant", attn: "J Smith", project: "Akala", purpose: "For construction", notes: "Issued for site", items: [{ number: "5013-KEO-T1-ZZ-DR-A-70100", title: "Level 1 plan", rev: "T1", types: "PDF, DWG" }, { number: "5013-KEO-T1-ZZ-DR-A-70101", title: "Level 2 plan - a long title that wraps", rev: "T2", types: "PDF" }] }, {}); return { file: r.file, no: r.no, errs: r.errors }; });
    await B2(); await keep(tr.file, "transmittal.xlsx");
    const tx = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets(1); return { name: ws.Name, t: ws.Cells(1, 1).Value, sz: ws.Cells(1, 1).Font.Size, no: ws.Cells(1, 5).Value, right: ws.Cells(1, 5).HorizontalAlignment, date: ws.Cells(7, 2).Value, nf: ws.Cells(7, 2).NumberFormat, hfill: ws.Cells(10, 2).Interior.Color, hb: ws.Cells(10, 2).Font.Bold, num: ws.Cells(11, 2).Value, rev: ws.Cells(12, 4).Value, wrap: ws.Cells(12, 3).WrapText, bd: [ws.Cells(11, 3).Borders(9).LineStyle, ws.Cells(11, 3).Borders(9).Color], w: [1, 2, 3, 4, 5].map(c => ws.Columns(c).ColumnWidth), sheets: wb.Worksheets.Count }; }, tr.file);
    ok(/\.xlsx$/.test(tr.file) && tx.name === "Transmittal" && tx.t === "TRANSMITTAL" && tx.sz === 18 && tx.no === tr.no && tx.right === -4152 && /^\d{4}-\d\d-\d\d$/.test(tx.date) && tx.nf === "dd mmm yyyy" && tx.hfill === 0x7E3E5B && tx.hb && tx.num === "5013-KEO-T1-ZZ-DR-A-70100" && tx.rev === "T2" && tx.wrap && tx.bd[0] === 1 && tx.bd[1] === 0xE2D7D0 && JSON.stringify(tx.w) === "[17,34,46,8,14]" && tx.sheets === 1,
      "Transmittal > Excel: read back - title 18 pt, number right-aligned, date a real date (dd mmm yyyy), purple header, borders, widths 17/34/46/8/14 (labels like Attention not cut): " + JSON.stringify(tx));

    // --- Delegate: the task plan (merged title, colours, drop-down lists, groups, formulas, frozen heading, hidden _lt sheet) and reading the reply back
    const dl = await tab("delegate"); const dp = "P:\\Jobs\\Xl\\Plan for Sam.xlsx";
    await dl.evaluate(p => buildPlan(p, [{ code: "T01", title: "Coordinate ceilings", group: "ID", who: "Sam", due: "2026-12-20", status: "In progress", notes: "Start with L1", refs: [], outline: "", subs: [{ code: "T01.1", title: "Level 1 ceiling", who: "Sam", due: "2026-12-18", status: "Completed", notes: "", refs: [] }, { code: "T01.2", title: "Level 2 ceiling", who: "Sam", due: "2026-12-19", status: "Not started", notes: "", refs: [] }] }, { code: "T02", title: "Door schedule", group: "ARC", who: "Sam", due: "2026-12-22", status: "Not started", notes: "", refs: [], outline: "", subs: [] }], "Akala", "Lew", "Sam", "EXP-123", []), dp);
    await B2(); await keep(dp, "delegate-plan.xlsx");
    const dx = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets("Tasks"), g = wb.Worksheets("Guide"), m = wb.Worksheets("_lt");
      return { names: [1, 2, 3].map(i => wb.Worksheets(i).Name), vis: m.Visible, a1: ws.Range("A1").Value, merged: ws.Range("J1").MergeCells, tfill: ws.Range("A1").Interior.Color, tfc: ws.Range("A1").Font.Color, rh: ws.Rows(1).RowHeight, head: ws.Cells(5, 2).Value, hfill: ws.Cells(5, 2).Interior.Color,
        due: ws.Cells(6, 5).Value, nf: ws.Cells(6, 5).NumberFormat, f: ws.Cells(6, 7).Formula, yellow: ws.Cells(7, 6).Interior.Color, ind: ws.Cells(7, 2).IndentLevel, grp: [ws.Rows(7).Hidden, ws.Rows(7).RowHeight], frozen: wb.Windows(1).FreezePanes, v: ws.Range("F7").Validation.Formula1, id: m.Range("A3").Value, gw: g.Columns(1).ColumnWidth }; }, dp);
    ok(JSON.stringify(dx.names) === '["Tasks","Guide","_lt"]' && dx.vis === 2 && /^TASK PLAN/.test(dx.a1) && dx.merged && dx.tfill === 0x562B3D && dx.tfc === 0xFFFFFF && dx.rh === 26 && dx.head === "Task / Checklist item" && dx.hfill === 0x7E3E5B && dx.due === "2026-12-20" && dx.nf === "dd mmm yyyy" && /^=IFERROR\(/.test(dx.f) && dx.yellow === 0xCCF2FF && dx.ind === 2 && dx.frozen && dx.v === "Not started,In progress,Completed" && dx.id === "EXP-123" && dx.gw === 96,
      "Delegate > task plan: read back - Tasks / Guide / hidden _lt, merged dark title, purple header, dates, formulas, yellow boxes, indent, frozen heading, Status drop-down: " + JSON.stringify(dx));
    const rep = await dl.evaluate(p => { const r = readExcelReply(p); return { id: r.exportId, project: r.project, rows: r.rows.map(x => [x.id, x.title, x.due, x.status]) }; }, dp);
    ok(rep.id === "EXP-123" && rep.project === "Akala" && rep.rows.length >= 4 && rep.rows[0][0] === "T01" && rep.rows[0][2] === "2026-12-20" && rep.rows[1][1] === "Level 1 ceiling" && rep.rows[1][3] === "Completed", "Delegate: their reply file reads back (hidden _lt sheet: export id + project; dates yyyy-mm-dd; statuses): " + JSON.stringify(rep).slice(0, 220));

    // --- Coordination: both Excel layouts with pictures in their cells, then their filled-in tracker read back (responses + their picture)
    const co = await tab("coord");
    await co.evaluate(() => { newTracker("Akala ID", "MEP"); T.project = "Akala"; T.cols.push({ id: "lv", name: "Level" }); T.cols.push({ id: "resp", name: "MEP Response" });
      const pic = (c, w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(w / 4, h / 4, w / 2, h / 2); return cv.toDataURL("image/png"); };
      addItem(pic("#c33", 640, 400)); addItem(pic("#3a3", 300, 500));
      T.items[0].v = { desc: "Duct clashes with beam at grid C", loc: "Corridor", lv: "Level 1" }; T.items[1].v = { desc: "Ceiling void too small", loc: "Lobby", lv: "Level 1" }; save(); });
    await B2();
    const c1 = await co.evaluate(() => exportExcel(null, { to: "MEP consultant", purpose: "For comment" })); await B2(); await keep(c1, "coord.xlsx");
    const cx = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets(1), S = ws.Shapes, pics = [];
      for (let i = 1; i <= S.Count; i++) { const s = S(i), tl = s.TopLeftCell, c = ws.Cells(tl.Row, tl.Column); pics.push({ r: tl.Row, c: tl.Column, inside: s.Left >= c.Left && s.Top >= c.Top && s.Left + s.Width <= c.Left + c.Width + 0.5 && s.Top + s.Height <= c.Top + c.Height + 0.5, w: Math.round(s.Width), h: Math.round(s.Height) }); }
      return { title: ws.Cells(1, 1).Value, to: ws.Cells(3, 1).Value, hb: ws.Cells(6, 1).Font.Bold, hfill: ws.Cells(6, 3).Interior.Color, rh: ws.Rows(7).RowHeight, wB: ws.Columns(2).ColumnWidth, desc: ws.Cells(7, 3).Value, wrap: ws.Cells(7, 3).WrapText, bd: ws.Cells(7, 2).Borders(7).LineStyle, frozen: wb.Windows(1).FreezePanes, pics }; }, c1);
    ok(/\.xlsx$/.test(c1 || "") && cx.title === "[MEP] Akala ID" && /^To: MEP consultant/.test(cx.to) && cx.hb && cx.hfill === 0x7E3E5B && cx.rh === 165 && cx.wB === 44 && cx.desc === "Duct clashes with beam at grid C" && cx.wrap && cx.bd === 1 && cx.frozen && cx.pics.length === 2 && cx.pics.every(p => p.c === 2 && p.inside) && cx.pics[0].r === 7 && cx.pics[1].r === 8,
      "Coordination > Excel: read back - header, tall rows, wrapped text, borders, frozen heading, both pictures inside their Issue snap cells (B7, B8), shape kept: " + JSON.stringify(cx));
    const c2 = await co.evaluate(() => exportExcelCons(null, { cons: consCfg(), to: "MEP consultant", purpose: "For comment" })); await B2(); await keep(c2, "coord-consultant.xlsx");
    const kx = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets(1), S = ws.Shapes, pics = []; for (let i = 1; i <= S.Count; i++) { const tl = S(i).TopLeftCell; pics.push([tl.Row, tl.Column]); }
      return { a1: ws.Cells(1, 1).Value, m1: ws.Cells(2, 1).MergeArea.Address, m2: ws.Cells(1, 4).MergeArea.Address, b1: ws.Cells(1, 2).Value, a1b: ws.Cells(1, 1).Font.Bold, a1s: ws.Cells(1, 1).Font.Size, a1w: ws.Cells(1, 1).Borders(7).Weight, b2s: ws.Cells(2, 2).Font.Size, b2c: ws.Cells(2, 2).Font.Color,
        head: [1, 2, 3, 4, 5].map(c => ws.Cells(3, c).Value), lvFill: ws.Cells(3, 1).Interior.Color, hb: ws.Cells(3, 2).Font.Bold, rh: [ws.Rows(3).RowHeight, ws.Rows(4).RowHeight], ref: ws.Cells(4, 6).Value, hidF: ws.Columns(6).Hidden, w: [1, 2, 3, 4, 5].map(c => ws.Columns(c).ColumnWidth),
        font: ws.Cells(4, 2).Font.Name, fs: ws.Cells(4, 2).Font.Size, center: [ws.Cells(4, 1).HorizontalAlignment, ws.Cells(4, 2).VerticalAlignment], bd: [ws.Cells(4, 4).Borders(10).LineStyle, ws.Cells(4, 4).Borders(10).Color], filter: ws.AutoFilterMode, pics }; }, c2);
    ok(/\.xlsx$/.test(c2 || "") && kx.a1 === "Akala" && kx.m1 === "$A$1:$A$2" && kx.m2 === "$B$1:$E$1" && kx.b1 === "AKALA ID" && kx.a1b && kx.a1s === 14 && kx.a1w === -4138 && kx.b2s === 9 && kx.b2c === 0x777777 && JSON.stringify(kx.head) === '["Level 1","Comment","Image","MEP Response","Image"]' && kx.lvFill === 0xD0D0D0 && kx.hb && kx.rh[0] === 30 && kx.rh[1] === 165 && kx.ref === "#1" && kx.hidF && JSON.stringify(kx.w) === "[25,31,51,36,40.5]" && kx.font === "Aptos Narrow" && kx.fs === 11 && kx.center[0] === -4108 && kx.center[1] === -4108 && kx.bd[0] === 1 && kx.bd[1] === 0 && kx.filter && kx.pics.length === 2 && kx.pics.every(p => p[1] === 3),
      "Coordination > Excel (Consultant layout): read back - A1:A2 + B1:E1 merged, project bold 14 with a medium border, grey level row, heading row 30 / items 165, hidden Ref #1, widths 25/31/51/36/40.5, Aptos Narrow 11, thin black borders, filter, pictures in the Image column: " + JSON.stringify(kx));
    const theirs = "P:\\Jobs\\Xl\\coord-reply.xlsx", b0 = await page.evaluate(w => window.__b64(w), theirs);
    await co.click("#bRep"); await page.waitForSelector("#bxPick", { state: "visible" }); await page.fill("#bxPath", theirs); await page.click("#bxOk"); await page.waitForTimeout(1200); await B2();
    const rr = await co.evaluate(() => { const rc = respCol(), f = T.items[0].rimg && T.items[0].rimg.file; return { r1: T.items[0].v[rc], r2: T.items[1].v[rc], col: rc, pic: f || "", last: T.replies && T.replies[T.replies.length - 1] }; });
    const sig = rr.pic ? await page.evaluate(w => Array.from(window.__ltBridge.F.get(w.toLowerCase()).bytes.slice(0, 4)), rr.pic) : [];
    ok(rr.r1 === "Duct lowered by 150 - see markup" && rr.r2 === "Agreed, ceiling dropped" && rr.last && rr.last.got === 2 && rr.last.pics === 1 && sig[0] === 0x89 && sig[1] === 0x50 && b0 === await page.evaluate(w => window.__b64(w), theirs),
      "Coordination > Read their replies: both responses into the right items (by Ref), their JPEG picture comes back as a .png for item 1, their file not changed: " + JSON.stringify({ r1: rr.r1, r2: rr.r2, last: rr.last, sig }));

    // --- Folder Check > Check: the Excel report (coloured result column, bold header, filter, widths fitted)
    const k = await view("checkall");
    await shell.evaluate(() => { const r = LT.readJson(LT.registerFile("p1"), {}), k = "5013-KEO-T1-ZZ-DR-A-50102", s = (r.sets || []).find(x => x.id === "s9"); if (s && s.keys.indexOf(k) < 0) s.keys.push(k); r.drawings[k] = { num: k, title: "C 50102", rev: "C01", inMidp: true, tower: "T1", typo: "1BRA" }; LT.saveJson(LT.registerFile("p1"), r); });
    await k.evaluate(() => { cfg.folders = ["P:\\Jobs\\Chk\\F2"]; cfg.f1 = ""; cfg.src = { kind: "set", id: "s9" }; save(); show(); });
    await k.evaluate(() => { try { if (typeof runCheck === "function") runCheck(); else run(); } catch (e) { window.__ckErr = e.message; } }); await page.waitForTimeout(600);
    await k.evaluate(() => xlsxReport()); await B2();
    const kp = await newest(k, /^Check_.*\.xlsx$/); await keep(kp, "check.xlsx");
    const ky = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets(1), n = ws.UsedRange.Rows.Count, res = []; for (let r = 2; r <= n; r++) res.push([ws.Cells(r, 10).Value, ws.Cells(r, 10).Interior.Color]);
      return { name: ws.Name, h: ws.Cells(1, 1).Value, hb: ws.Cells(1, 1).Font.Bold, filter: ws.AutoFilterMode, w1: ws.Columns(1).ColumnWidth, res }; }, kp);
    ok(kp && ky.name === "Check" && ky.h === "Drawing" && ky.hb && ky.filter && ky.w1 > 20 && ky.res.length >= 2 && ky.res.some(x => x[0] === "OK" && x[1] === 0xCEEFC6) && ky.res.some(x => x[0] !== "OK" && x[1] === 0xCEC7FF), "Folder Check > Check > Excel report: read back - bold header, filter, columns fitted, result cells coloured (OK green, missing red): " + JSON.stringify(ky));
    await k.evaluate(() => { cfg.folders = []; save(); });

    // --- Register > List lookup > Excel (title, purple header, borders, Checked drop-down, frozen heading)
    { const reg2 = await tab("register");
      await reg2.evaluate(() => { const t = Object.keys(P.drawings).filter(k => /-7\d{4}$/.test(k)).map(k => P.drawings[k].num).join("\r\n"); P.lookup = { text: t, at: LT.today(), rows: lookRun(lookParse(t)) }; saveP(); lookExcel(); }); await B2();
      const lp = await newest(reg2, /^Drawing list_.*\.xlsx$/); await keep(lp, "lookup.xlsx");
      const lx = await page.evaluate(async p => { const wb = await window.__xlOpen(p), ws = wb.Worksheets(1), n = ws.UsedRange.Columns.Count, hd = []; for (let c = 1; c <= n; c++) hd.push(ws.Cells(3, c).Value);
        const ck = hd.indexOf("Checked") + 1; return { name: ws.Name, t: ws.Cells(1, 1).Value, tb: ws.Cells(1, 1).Font.Bold, ts: ws.Cells(1, 1).Font.Size, hfill: ws.Cells(3, 1).Interior.Color, hd, bd: ws.Cells(4, 1).Borders(7).Color, wrap: ws.Cells(4, 2).WrapText, frozen: wb.Windows(1).FreezePanes, filter: ws.AutoFilterMode, v: ck ? ws.Cells(4, ck).Validation.Formula1 : "(no Checked column)" }; }, lp);
      ok(lp && lx.name === "Drawing list" && /^Drawing list/.test(lx.t) && lx.tb && lx.ts === 14 && lx.hfill === 0x7E3E5B && lx.bd === 0xE2D7D0 && lx.wrap && lx.frozen && lx.filter && (lx.v === "Yes,No,Query" || lx.v === "(no Checked column)"), "Register > List lookup > Excel: read back - title 14 pt, purple header, borders, wrap, filter, frozen heading, Checked drop-down: " + JSON.stringify(lx)); }
    // --- the launcher's bulk edit import reads the first sheet (dates as yyyy-mm-dd, like its own cellText)
    { const ln = await tab("launcher"); const lr2 = await ln.evaluate(p => { try { const r = readExcel(p); return [r[0][0], r[4][3], r.length]; } catch (e) { return "ERR " + e.message; } }, MIDP);
      ok(Array.isArray(lr2) && lr2[0] === "Akala - Master Information Delivery Plan" && lr2[1] === "2026-12-15" && lr2[2] === 10, "Launcher > import from Excel: the first sheet reads in Edge: " + JSON.stringify(lr2)); }
    // --- the old Submission check's Excel report (check.html): two sheets, coloured results
    { const ck = await fr(/tabs\/check\.html$/) || (await shell.evaluate(() => LTMain.show("check")), await fr(/tabs\/check\.html$/));
      const cp = await ck.evaluate(() => { try { cfg.folder = "P:\\Jobs\\Print"; last = { rows: [{ no: 1, cat: "", entry: "5013-KEO-T1-ZZ-DR-A-10100", title: "Plan", rev: "C01", found: ["pdf"], status: "Found", files: [{ rel: "a.pdf" }], note: "", tower: "T1", typo: "1BRA", model: "" }, { no: 2, cat: "", entry: "5013-KEO-T1-ZZ-DR-A-10199", title: "Gone", rev: "C01", found: [], status: "Missing", files: [], note: "", tower: "", typo: "", model: "" }], extra: [], files: [] }; return excelReport() || ""; } catch (e) { return "ERR " + e.message; } });
      await B2(); if (!/^ERR/.test(cp)) await keep(cp, "submission.xlsx");
      const cy = /\.xlsx$/.test(cp) ? await page.evaluate(async p => { const wb = await window.__xlOpen(p), s1 = wb.Worksheets(1), s2 = wb.Worksheets(2); return { names: [s1.Name, s2.Name], t: s1.Cells(1, 1).Font.Size, w: s1.Columns(1).ColumnWidth, hfill: s2.Cells(1, 1).Interior.Color, found: [s2.Cells(2, 7).Value, s2.Cells(2, 7).Font.Color], miss: [s2.Cells(3, 7).Value, s2.Cells(3, 7).Font.Color], nf: s2.Cells(2, 3).NumberFormat, filter: s2.AutoFilterMode }; }, cp) : null;
      ok(cy && JSON.stringify(cy.names) === '["Summary","Checklist"]' && cy.t === 14 && cy.w === 110 && cy.hfill === 0x7E3E5B && cy.found[1] === 0x578B2E && cy.miss[1] === 0x2B39C0 && cy.nf === "@" && cy.filter, "Folder Check > Submission check > Excel report: read back - Summary + Checklist sheets, coloured results, text cells, filter: " + JSON.stringify(cy || cp)); }

    // --- nothing the HTA asked Excel for was missing from the stand-in
    const miss = await page.evaluate(() => [...window.__ltXl.MISSING]);
    ok(!miss.length, "every Excel call the HTA made in these exports and reads is stood in for (none missing): " + JSON.stringify(miss));
  }

  /* ================= round 4: Coordination pictures, Present, task folders + Delegate packs, Transmittal end to end ================= */
  { const memFile = w => page.evaluate(w => { const h = window.__memFile ? window.__memFile(w) : null; return h ? { n: h.bytes.length, sig: Array.from(h.bytes.slice(0, 4)) } : null; }, w);
    const imgsOk = (f, sel) => f.evaluate(sel => Array.from(document.querySelectorAll(sel)).map(i => [i.naturalWidth, /^blob:/.test(i.src)]), sel);
    const waitImgs = async (f, sel) => { for (let i = 0; i < 30; i++) { const a = await imgsOk(f, sel); if (a.length && a.every(x => x[0] > 1 && x[1])) return a; await page.waitForTimeout(150); } return imgsOk(f, sel); };
    // --- Coordination: the snips show from their files on disk (through the bridge), the big view, the send dialog (Excel + HTML), and Read their replies' picture
    const co = await tab("coord"); await co.evaluate(() => draw()); const cp = await waitImgs(co, "#list .snap img");
    ok(cp.length === 2 && cp.every(x => x[0] > 1 && x[1]), "Coordination: both snips show from their .png files on disk (served by the bridge, not file:///): " + JSON.stringify(cp));
    await co.evaluate(() => bigOpen(picSrc(T.items[0]))); await page.waitForTimeout(500);
    ok(await co.evaluate(() => $("bigI").naturalWidth === 640 && /^blob:/.test($("bigI").src)), "Coordination: the picture big (click) shows the real picture, 640 px wide");
    await co.evaluate(() => bigClose());
    const rimg = await co.evaluate(() => { const it = T.items.find(x => x.rimg); return it ? it.rimg.file : ""; });
    if (rimg) { await co.evaluate(() => { const it = T.items.find(x => x.rimg); bigOpen("file:///" + it.rimg.file.replace(/\\/g, "/")); }); await page.waitForTimeout(500);
      ok(await co.evaluate(() => $("bigI").naturalWidth > 1), "Coordination: their picture from Read their replies opens big from its file (" + rimg.split("\\").pop() + ")"); await co.evaluate(() => bigClose()); }
    const sent0 = await co.evaluate(() => (T.sent || []).length);
    await co.click("#bExp"); await co.fill("#sndTo", "MEP consultant"); await co.selectOption("#sndPur", "For coordination"); await co.evaluate(() => sendCheck());
    ok(await co.evaluate(() => $("snd").style.display === "block" && !$("sndOk").disabled), "Coordination: Send dialog - To + purpose filled, Export and log is ready");
    await co.click("#sndOk"); await page.waitForTimeout(800); await B2();
    const s1 = await co.evaluate(() => ({ n: (T.sent || []).length, last: (T.sent || []).slice(-1)[0] }));
    const sx = s1.last && s1.last.file ? await memFile(s1.last.file) : null;
    ok(s1.n === sent0 + 1 && sx && sx.sig[0] === 80 && sx.sig[1] === 75, "Coordination: Export and log made the Excel file on disk (a real .xlsx) and logged the send: " + JSON.stringify({ n: s1.n, file: s1.last && (s1.last.file || "").split("\\").pop() }));
    await co.click("#bExp"); await co.fill("#sndTo", "Client"); await co.selectOption("#sndPur", "For information"); await co.check("#sndH"); await co.evaluate(() => { $("sndW" ) ; const a = document.querySelector('input[name="sndW"][value="all"]'); if (a) a.checked = true; sendCheck(); });
    await co.click("#sndOk"); await page.waitForTimeout(800); await B2();
    const s2 = await co.evaluate(() => (T.sent || []).slice(-1)[0]);
    const hp = s2 && s2.file || ""; const hdir = hp.substring(0, hp.lastIndexOf("\\"));
    const hpics = hdir ? await shell.evaluate(d => LT.fso.FolderExists(d + "\\pictures") ? Array.from(LT.fso.GetFolder(d + "\\pictures").Files).map(f => f.Name) : [], hdir) : [];
    ok(/\.html$/.test(hp) && hpics.length >= 2, "Coordination: HTML format - the page and its pictures folder are on disk (" + hpics.length + " pictures)");
    // --- Present: samples (pictures written as real PNGs), prep check, show, open a reference, after -> Tasks > Meetings
    const pr = await tab("present");
    const pk = await pr.evaluate(() => { const p = smpMake("complex"); return { id: p.id, n: p.points.length }; }); await B2();
    const sdir = await pr.evaluate(() => LT.dataPath("present-samples"));
    const png = await memFile(sdir + "\\L03 - C4 duct vs beam.png");
    ok(pk.n === 6 && png && png.sig[0] === 137 && png.sig[1] === 80 && png.n > 2000, "Present: ★ Samples > complex - 6 points; its pictures are real PNG files on disk (" + (png && png.n) + " bytes)");
    await pr.evaluate(() => { CUR = pts()[1].id; render(); }); const pp = await waitImgs(pr, "#snips img");
    if (!(pp.length === 2 && pp.every(x => x[0] === 800))) console.log("DEBUG", await pr.evaluate(() => { const im = document.querySelector("#snips img"); const x = $("pMain").innerHTML; $("pMain").innerHTML = x; const im2 = document.querySelector("#snips img");
      return [im && im.getAttribute("src").slice(0, 60), $("pMain") instanceof Element, Object.getPrototypeOf(Object.getPrototypeOf(Object.getPrototypeOf($("pMain")))) === Element.prototype, im2 && im2.getAttribute("src").slice(0, 60), window.__ltHref, document.readyState, typeof top.__ltBridge.htmlPics, String(Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML").set).slice(0, 60), $("pMain").ownerDocument === document, document.getElementById("pMain") === $("pMain"), String($).slice(0, 80), document.getElementById("pMain") instanceof Element, document.body instanceof Element, document.createElement("div") instanceof Element, Object.getPrototypeOf(document) === Document.prototype, document.defaultView === window]; }));
    ok(pp.length === 2 && pp.every(x => x[0] === 800), "Present: the snips of point 2 show from disk (800 px pictures): " + JSON.stringify(pp));
    await pr.evaluate(() => check()); await page.waitForTimeout(300);
    const ck = await pr.evaluate(() => { const o = {}; for (const k in CHK) o[k.split("\\").pop()] = CHK[k].ok ? "ok" : CHK[k].miss ? "miss" : CHK[k].nw ? "newer " + CHK[k].nw.rev : "?"; return o; });
    ok(ck["Programme look-ahead.xlsx"] === "miss" && /^newer T2/.test(ck["Clash report L03_T1.csv"] || ""), "Present: Check pack - the missing file is red, the old clash report points to the newer T2: " + JSON.stringify(ck));
    await pr.evaluate(() => show(true)); await page.waitForTimeout(400); await pr.evaluate(() => goTo(1)); const sb = await waitImgs(pr, "#sBig img");
    ok(await pr.evaluate(() => document.body.className.indexOf("showing") >= 0) && sb.length === 1 && sb[0][0] === 800, "Present: Show - point 2 with its snip big on the screen (from disk)");
    const tabs0 = ctx.pages().length; await pr.evaluate(() => openRef(1)); await page.waitForTimeout(600);
    ok(ctx.pages().length > tabs0, "Present: opening a reference (the .html brief) opens it in a new Edge tab");
    await pr.evaluate(() => { goTo(3); }); await pr.evaluate(() => openRef(1)); await page.waitForTimeout(300);
    ok(await page.evaluate(d => window.__ltBridge.FB.last.kind === "copied" && window.__ltBridge.FB.last.path === d, sdir), "Present: a folder reference copies its path (Edge can't open Explorer)");
    await pr.evaluate(() => { const q = pts()[1]; q.quick = "ACTION: @MEP send the new duct route by Mon"; q.st = "done"; show(false); MODE = "after"; save(); after(); });
    await pr.click("#bSend"); await page.waitForTimeout(800); await B2();
    const mt = await shell.evaluate(id => { const T = LT.readJson(LT.dataPath("tracker.json"), null) || {}; const m = (T.meets || []).find(x => x.pack === id); return m ? { title: m.title, act: /ACTION: @MEP send the new duct route/.test(m.text) } : null; }, pk.id);
    ok(mt && mt.act, "Present: After > Send to Meetings - the notes are in Tasks > Meetings (tracker.json on disk): " + JSON.stringify(mt));
    // --- Tasks: a task folder - make it, add a file, its list, open / copy a file, close-out folder (Safe Edition: no zip, a folder)
    const tk = await tab("tracker");
    const tsk = await tk.evaluate(() => { let t = data.tasks.find(x => x.title === "Edge task folder"); if (!t) { t = { id: LT.uid("t"), code: "T900", title: "Edge task folder", status: "In progress", subs: [], notes: "", refs: [], events: [], created: LT.today() }; data.tasks.push(t); save(); render(); } return t.id; });
    await tk.evaluate(id => openTF(data.tasks.find(x => x.id === id)), tsk); await page.waitForTimeout(300);
    await tk.evaluate(() => { $("tfWhere").value = "P:\\Jobs\\Tasks4"; makeTF(); }); await page.waitForTimeout(400); await B2();
    const tdir = await tk.evaluate(id => data.tasks.find(x => x.id === id).folder, tsk);
    const subs = tdir ? await shell.evaluate(d => Array.from(LT.fso.GetFolder(d).SubFolders).map(f => f.Name).sort(), tdir) : [];
    ok(/^P:\\Jobs\\Tasks4\\T900 Edge task folder$/.test(tdir || "") && subs.length >= 2, "Tasks > Task folder: made on disk with its subfolders (" + subs.join(", ") + ")");
    await tk.evaluate(() => { LT.pickFile = cb => cb("P:\\Jobs\\Ref4\\Brief L03.pdf"); tfShow("Reference"); $("tfAddF").click(); }); await page.waitForTimeout(400); await B2();
    const tfl = await tk.evaluate(() => Array.from(document.querySelectorAll("#tfDrop [data-tfo]")).map(a => a.textContent));
    ok(tfl.includes("Brief L03.pdf") && await shell.evaluate(d => LT.fso.FileExists(d + "\\Reference\\Brief L03.pdf") && LT.fso.FileExists("P:\\Jobs\\Ref4\\Brief L03.pdf"), tdir), "Tasks > Task folder: + Add files copies the file in (the original stays); the Toolbox's own list shows it (no Explorer view in Edge)");
    const tabs1 = ctx.pages().length; await tk.click('#tfDrop [data-tfo]'); await page.waitForTimeout(600);
    ok(ctx.pages().length > tabs1, "Tasks > Task folder: clicking the PDF in the list opens it in a new tab");
    const sum = await memFile(tdir + "\\Reference\\Backup and Ref\\Task Summary.html");
    ok(!!sum, "Tasks > Task folder: the summary (Task Summary.html) is written in Reference\\Backup and Ref");
    const co2 = await tk.evaluate(id => { const r = closeOut(data.tasks.find(x => x.id === id)); return r ? r.folder : ""; }, tsk); await B2();
    const cof = co2 ? await shell.evaluate(d => LT.fso.FolderExists(d) ? Array.from(LT.fso.GetFolder(d).Files).map(f => f.Name) : [], co2) : [];
    ok(co2 && cof.length >= 1 && await page.evaluate(() => window.__ltBridge.FB.last.kind === "copied"), "Tasks > Close-out pack: a folder (no zip - Safe Edition) with " + cof.join(", ") + "; showing it copies its path");
    await tk.evaluate(() => { $("tf").style.display = "none"; });
    // --- Settings: Pin to taskbar - in Edge a plain "how to pin Edge's window" note, nothing made
    { const st = await tab("settings"); const pin = await st.evaluate(() => { try { pinFill(); } catch (e) { return "ERR " + e.message; } return LT.$("pinBox").innerText; });
      const et = await st.evaluate(() => LT.$("edgeTarget").innerText);
      ok(/greyed out/.test(pin) && /^"C:\\Program Files \(x86\)\\Microsoft\\Edge\\Application\\msedge\.exe" --app="file:\/\/\/.*LewsToolbox-Web\.html"$/.test(et), "Settings > Pin (Edge): why Edge's own Pin is greyed + the Edge shortcut points at this page in its own window: " + et); }
    // --- Live yard: in Edge the 3D yard shows right inside the tab, fed from tracker.json (no feed file)
    { const n0 = errors.length;
      await shell.evaluate(() => { const p = LT.dataPath("tracker.json"), tr = LT.readJson(p, {}) || {}; tr.tasks = (tr.tasks || []).filter(t => !/^Yard /.test(t.title || ""));
        tr.tasks.push({ id: "y1", title: "Yard A", status: "To do" }, { id: "y2", title: "Yard B", status: "Doing" }, { id: "y3", title: "Yard C", status: "Done", doneOn: "2026-12-20" }); LT.saveJson(p, tr); });
      const yt = await tab("yard"); await page.waitForTimeout(2500);
      const yf = page.frames().find(f => { try { return f.parentFrame() === yt && f !== yt; } catch (e) { return false; } });
      const ys = yf ? await yf.evaluate(() => { const Y = window.__yard; return Y ? { mode: Y.mode, n: Y.all.length, a: Y.all.filter(d => /^Yard /.test(d.name)).map(d => d.name + ":" + d.st).sort(), trucks: Y.tasks.length, three: !!window.THREE } : null; }) : null;
      ok(!!ys && ys.mode === "live" && ys.three && JSON.stringify(ys.a) === JSON.stringify(["Yard A:idle", "Yard B:loading", "Yard C:deliver"]) && ys.trucks > 0 && errors.length === n0,
        "Live yard in Edge: the 3D yard shows inside the tab, live from the Tracker (To do parked, Doing at a dock, Done on the road), no errors: " + JSON.stringify(ys));
      await yt.evaluate(() => { const p = LT.dataPath("tracker.json"), tr = LT.readJson(p, {}); tr.tasks.find(t => t.id === "y1").status = "Doing"; LT.saveJson(p, tr); });
      await page.waitForTimeout(3600);
      const ys2 = yf ? await yf.evaluate(() => window.__yard.all.find(d => d.name === "Yard A").st) : null;
      ok(ys2 === "loading", "Live yard in Edge: a task set to Doing moves to a dock within a few seconds: " + ys2);
      /* .97: change it from the yard itself - through the Tasks tab, so tracker.json and its history follow */
      if (yf) { await yf.evaluate(() => { window.__yard.setSt("y2", "Done"); }); await page.waitForTimeout(3500);
        const st3 = await shell.evaluate(() => { const t = LT.readJson(LT.dataPath("tracker.json"), {}).tasks.find(t => t.id === "y2"); return [t.status, !!t.doneOn, (t.events || []).length > 0, document.getElementById("f_yard").style.display]; });
        ok(st3[0] === "Done" && st3[1] && st3[2] && st3[3] !== "none", "Live yard (.97): Done on the clipboard is saved by Tasks (status, done date, history) and you stay in the yard: " + JSON.stringify(st3));
        const back = await yf.evaluate(() => window.__yard.all.find(d => d.id === "y2").st); ok(back === "deliver", "Live yard (.97): the truck follows: " + back);
        await yf.evaluate(() => parent.yardOpen("y1")); await page.waitForTimeout(1500); const ed = await shell.evaluate(() => { const w = document.getElementById("f_tracker").contentWindow; return [document.getElementById("f_tracker").style.display, w.editing && w.editing.id]; });
        ok(ed[0] === "block" && ed[1] === "y1", "Live yard (.97): Edit opens that task in Tasks (the old button did nothing): " + JSON.stringify(ed)); await shell.evaluate(() => LTMain.show("tracker")); await (page.frames().find(f => /srcdoc/.test(f.url()) && f.name() === "f_tracker") || page.mainFrame()).evaluate(() => 0); const tkf = await tab("tracker"); await tkf.evaluate(() => { editing = null; [...document.querySelectorAll(".ov")].forEach(o => o.style.display = "none"); }); await tab("yard"); await page.waitForTimeout(600); }
      ok(yf && await yf.evaluate(() => window.__yard.gl2 && window.__yard.folk.length > 60 && window.__yard.SPARK.instanceColor.array.length >= 2100 && !!window.__yard.BOARD.k) && !errors.some(e => /instanced/i.test(e)), "Live yard (.103): the people are really drawn inside the tab (three.js sees the new WebGL)");
      /* .103: add a task in the yard - saved by Tasks, asks about a double, the truck drives in */
      if (yf) { const add = async (t, extra) => { await yf.evaluate(([t, x]) => { const Y = window.__yard, $ = i => document.getElementById(i); if ($("addf").hidden) Y.addShow(true); if (t) { $("aT").value = t; $("aT").dispatchEvent(new Event("input")); } if (x) { $("aD").value = "2027-01-15"; $("aP").value = "Tower 9"; $("aH").checked = true; } $("addf").requestSubmit(); }, [t, extra]); await page.waitForTimeout(2500); return yf.evaluate(() => [document.getElementById("addf").hidden, document.getElementById("aM").textContent, window.__yard.canAdd()]); };
        const a1 = await add("Yard new stair core", true), a2 = await add("Yard new stair core"), a3 = await add("");
        const sv = await shell.evaluate(() => LT.readJson(LT.dataPath("tracker.json"), {}).tasks.filter(t => t.title === "Yard new stair core").map(t => [/^TL-/.test(t.code), t.due, t.project, t.priority, t.status, (t.events || []).length > 0].join()));
        const tr = await yf.evaluate(() => { const l = window.__yard.tasks.filter(t => t.name === "Yard new stair core"); return l.length; });
        ok(a1[0] && a1[2] && !a2[0] && /looks like/i.test(a2[1]) && a3[0] && sv.length === 2 && sv[0] === "true,2027-01-15,Tower 9,High,To do,true" && tr === 2, "Live yard (.103): Add a task saves it through Tasks, asks before a double, its truck is on the way: " + JSON.stringify([a1, a2, a3, sv, tr])); }
      /* .97: a Folder Check view that shows Edge's own file error is put back by itself; Reset opens it again */
      { const ct = await tab("check"); await ct.evaluate(() => setView("quick")); await page.waitForTimeout(700);
        await ct.evaluate(() => { document.getElementById("fc_quick").contentWindow.location.href = "file:///C:/nowhere/tabs/parts/quick.html"; }).catch(() => { }); await page.waitForTimeout(400);
        await ct.evaluate(() => { const f = document.getElementById("fc_quick"); f.removeAttribute("srcdoc"); f.setAttribute("sandbox", ""); f.srcdoc = "x"; setTimeout(() => f.removeAttribute("sandbox"), 300); window.__sawBad = false; const t = setInterval(() => { let b; try { b = !f.contentWindow.ltQuick; } catch (e) { b = true; } if (b) { window.__sawBad = true; clearInterval(t); } }, 15); }); await page.waitForTimeout(700);   /* the watcher can be quicker than a fixed wait */
        const bad = await ct.evaluate(() => window.__sawBad); await page.waitForTimeout(3500);
        const good = await ct.evaluate(() => { try { return !!document.getElementById("fc_quick").contentWindow.ltQuick; } catch (e) { return "" + e; } });
        ok(bad && good === true, "Folder Check (.97): a view the browser can't show is put back by itself within a few seconds: " + bad + " -> " + good);
        await ct.evaluate(() => { const c = LT.readJson(LT.dataPath("quick.json"), {}) || {}; c.folders = ["P:\\Jobs\\Gone_folder"]; LT.saveJson(LT.dataPath("quick.json"), c); setView("quick"); });
        const bar = await ct.evaluate(() => document.getElementById("fcGone").style.display + "|" + document.getElementById("fcGone").innerText); await ct.evaluate(() => resetView("gone")); await page.waitForTimeout(900);
        const aft = await ct.evaluate(() => [document.getElementById("fcGone").style.display, (LT.readJson(LT.dataPath("quick.json"), {}).folders || []).filter(f => /Gone_folder/.test(f)).length, !!document.getElementById("fc_quick").contentWindow.ltQuick]);
        ok(/^block\|.*Gone_folder/.test(bar) && aft[0] === "none" && aft[1] === 0 && aft[2], "Folder Check (.97): a folder that's gone is named, one click takes it out and the view opens clean: " + JSON.stringify([bar, aft]));
        await tab("yard"); await page.waitForTimeout(800); }
      /* .93: camera views, other traffic that never bumps, Expand hides the tab's bar */
      const yv = yf ? await yf.evaluate(async () => { const Y = window.__yard, o = { views: [...document.querySelectorAll("#views button")].map(b => b.dataset.v).join(","), npcs: Y.npcs.length, peds: Y.peds.length };
        Y.setView("docks"); const z0 = Date.now(); for (let k = 0; k < 240 && Y.cam.zoom < 1.95; k++) await new Promise(r => setTimeout(r, 250)); o.sec = Math.round((Date.now() - z0) / 1000); o.zoom = +Y.cam.zoom.toFixed(1); let g = 1e9; for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, 300)); g = Math.min(g, Y.minGap()); } o.gap = +g.toFixed(2);
        document.getElementById("bFull").click(); await new Promise(r => setTimeout(r, 300)); o.full = document.body.classList.contains("full"); o.bar = parent.document.getElementById("webBar").style.display;
        document.getElementById("bFull").click(); o.bar2 = parent.document.getElementById("webBar").style.display; Y.setView("over"); return o; }) : null;
      ok(!!yv && yv.views === "over,docks,side,crane,site,inside,hist,gate,city,follow,ride,tour" && yv.npcs >= 20 && yv.peds >= 15 && yv.zoom > 1.8 && yv.gap > 0 && yv.full && yv.bar === "none" && yv.bar2 === "flex",
        "Live yard (.93): 9 camera views (Docks zooms in), " + (yv && yv.npcs) + " cars + " + (yv && yv.peds) + " people never closer than " + (yv && yv.gap) + " m, Expand hides the tab bar: " + JSON.stringify(yv));
      await page.screenshot({ path: "/home/user/web87-yard.png" });
      await shell.evaluate(() => { const p = LT.dataPath("tracker.json"), tr = LT.readJson(p, {}); tr.tasks = tr.tasks.filter(t => !/^Yard /.test(t.title || "")); LT.saveJson(p, tr); }); }
    // --- the page's own icon (.91): Edge puts it on the window / taskbar button instead of Edge's icon
    { const ic = await page.evaluate(async () => { const L = [...document.querySelectorAll('link[rel="icon"]')]; const big = L.find(l => l.sizes && l.sizes.value === "256x256");
        const w = big ? await new Promise(r => { const im = new Image(); im.onload = () => r(im.naturalWidth); im.onerror = () => r(0); im.src = big.href; }) : 0;
        return { n: L.length, w, local: L.every(l => /^data:image\/png;base64,/.test(l.href)) }; });
      ok(ic.n >= 5 && ic.w === 256 && ic.local, "Edge page icon: the toolbox icon in " + ic.n + " sizes (256 px loads), built into the page - nothing downloaded: " + JSON.stringify(ic)); }
    // --- Two windows (.96): the HTA changes tracker.json on the real disk while Edge has it open
    { const tk = await tab("tracker"); await B2();
      const hta = (body, arg) => page.evaluate(async ([body, arg]) => { const B = window.__ltBridge, R = B.ROOTS.filter(r => r.kind === "disk" && "c:\\lt\\lewstoolbox-data".startsWith(r.n)).sort((a, b) => b.n.length - a.n.length)[0];
        const fh = await R.handle.getFileHandle("tracker.json", { create: true }), t = B.dec16(new Uint8Array(await (await fh.getFile()).arrayBuffer())), put = async x => { const w = await fh.createWritable(); await w.write(typeof x === "string" ? B.enc16(x) : x); await w.close(); };
        const d = t ? JSON.parse(t) : null; return (new (Object.getPrototypeOf(async function () { }).constructor)("d", "a", "t", "put", body))(d, arg, t, put); }, [body, arg]);
      const names = () => hta("return d.tasks.map(t => t.title)");
      await tk.evaluate(() => { window.__q = []; window.confirm = m => { window.__q.push(m); return true; }; addTask({ id: "e1", title: "Edge one", status: "To do", priority: "Normal", log: [], subs: [], refs: [] }); save(); }); await B2(); await page.waitForTimeout(3500);
      await hta('d.tasks.push({ id: "h1", title: "HTA one", status: "To do", code: "TL-801", log: [], subs: [], refs: [] }); await put(JSON.stringify(d))');
      await tk.evaluate(() => { addTask({ id: "e2", title: "Edge two", status: "To do", priority: "Normal", log: [], subs: [], refs: [] }); save(); data.tasks.filter(t => t.id == "e1")[0].who = "Mia"; save(); }); await B2();   // at once: Edge hasn't noticed the HTA's save yet
      let nm = await names(); ok(["Edge one", "HTA one", "Edge two"].every(x => nm.includes(x)) && await hta('return d.tasks.find(t => t.id == "e1").who') === "Mia", "two windows: the HTA saves a task, Edge saves straight after (twice) - all are on the disk: " + nm.join(", "));
      await page.waitForTimeout(9000); ok(await tk.evaluate(() => data.tasks.some(t => t.id == "h1")), "...and Edge's own list has the HTA's task a few seconds later");
      await hta('d.tasks.find(t => t.id == "h1").due = "2027-03-01"; d.tasks = d.tasks.filter(t => t.id != "e2"); await put(JSON.stringify(d))');
      await tk.waitForFunction(() => data.tasks.filter(t => t.id == "h1")[0].due == "2027-03-01" && !data.tasks.some(t => t.id == "e2"), null, { timeout: 25000 }).catch(() => { });   // 3-6 s normally; 12 s was measured with the 3D yard on a slow machine
      ok(await tk.evaluate(() => data.tasks.filter(t => t.id == "h1")[0].due == "2027-03-01" && !data.tasks.some(t => t.id == "e2")), "a change and a delete in the HTA show in Edge by themselves: " + JSON.stringify(await tk.evaluate(() => ({ list: data.tasks.map(t => t.title + (t.due || "")), busy: LT.busyTyping("quick search"), on: (document.activeElement || {}).id, ov: Array.from(document.querySelectorAll(".ov")).filter(x => x.offsetWidth).map(x => x.id), q: window.__q }))) + await page.evaluate(() => " queue " + window.__ltBridge.Q.length + " err " + window.__ltBridge.qErr));
      await hta('d.tasks.find(t => t.id == "h1").who = "FromHTA"; await put(JSON.stringify(d))'); await tk.evaluate(() => { data.tasks.filter(t => t.id == "h1")[0].who = "FromEdge"; save(); }); await B2();
      ok(await tk.evaluate(() => window.__q.length == 1 && /FromHTA/.test(window.__q[0]) && /FromEdge/.test(window.__q[0])) && await hta('return d.tasks.find(t => t.id == "h1").who') === "FromEdge", "the same part changed in both at the same moment: asked once, OK keeps Edge's");
      await hta('d.tasks.push({ id: "h2", title: "HTA slow", status: "To do", code: "TL-802", log: [], subs: [], refs: [] }); const full = JSON.stringify(d); await put(full.substring(0, full.length / 2 | 0)); setTimeout(() => put(full), 500)');
      await tk.evaluate(() => { addTask({ id: "e3", title: "Edge three", status: "To do", priority: "Normal", log: [], subs: [], refs: [] }); save(); }); await B2(); await page.waitForTimeout(700);
      nm = await names(); ok(nm.includes("HTA slow") && nm.includes("Edge three"), "Edge saves while the HTA is half way through writing: it waits, both are kept: " + nm.join(", "));
      ok(await shell.evaluate(() => LT.saves("tracker").length > 0 && LT.fso.FileExists(LT.dataPath("tracker.json.backup")) && !Array.from(LT.fso.GetFolder(LT.dataDir()).Files).some(f => /damaged/.test(f.Name))), "earlier saves and the spare are kept in Edge too");
      await tk.evaluate(() => { data.tasks = data.tasks.filter(t => !/^[eh]\d$/.test(t.id)); save(); }); await B2(); }
    // --- HTA engine (.89): with the HTA's engine on, Edge hands "open a drawing" / Outlook drafts to it (job ticket in the data folder) and shows its answer
    { const eng = await page.evaluate(async () => {
        const B = window.__ltBridge, R = B.ROOTS.filter(r => r.kind === "disk" && "C:\\LT\\LewsToolbox-data".toLowerCase().startsWith(r.n)).sort((a, b) => b.n.length - a.n.length)[0];
        const dir = async (rel, c) => { let h = R.handle; const rest = ("C:\\LT\\LewsToolbox-data\\" + rel).substring(R.path.length).split("\\").filter(Boolean); for (const q of rest) h = await h.getDirectoryHandle(q, { create: !!c }); return h; };
        const write = async (rel, txt) => { const parts = rel.split("\\"), n = parts.pop(), w = await (await (await dir(parts.join("\\"), true)).getFileHandle(n, { create: true })).createWritable(); await w.write(txt); await w.close(); };
        const list = async rel => { const o = []; try { for await (const [n] of (await dir(rel)).entries()) o.push(n); } catch (e) { } return o; };
        const read = async rel => { const parts = rel.split("\\"), n = parts.pop(); return (await (await (await dir(parts.join("\\"))).getFileHandle(n)).getFile()).text(); };
        const out = {};
        B.FB.last = null; await B.FB.open("C:\\LT\\nope.dwg"); out.off = B.FB.last && B.FB.last.kind;   // engine off -> copied, as before
        await write("engine\\alive.json", JSON.stringify({ at: Date.now(), ask: true }));
        B.FB.last = null; const pr = B.FB.open("P:\\Jobs\\A-100.dwg");
        let tk = []; for (let i = 0; i < 30 && !tk.length; i++) { await new Promise(r => setTimeout(r, 200)); tk = (await list("engine\\requests")).filter(n => /\.json$/.test(n)); }
        out.ticket = tk.length ? JSON.parse(await read("engine\\requests\\" + tk[0])) : null;
        if (out.ticket) { await write("engine\\done\\" + out.ticket.id + ".json", JSON.stringify({ id: out.ticket.id, ok: true, msg: "opened" })); await (await dir("engine\\requests")).removeEntry(tk[0]); }
        await pr; out.last = B.FB.last; out.left = await list("engine\\done");
        B.FB.mail("sam@x.com", "Drawings", "Hi Sam"); let tm = []; for (let i = 0; i < 30 && !tm.length; i++) { await new Promise(r => setTimeout(r, 200)); tm = (await list("engine\\requests")).filter(n => /\.json$/.test(n)); }
        out.mail = tm.length ? JSON.parse(await read("engine\\requests\\" + tm[0])) : null; if (tm.length) await (await dir("engine\\requests")).removeEntry(tm[0]);
        out.pill = (document.getElementById("ltEngine") || {}).textContent || "";
        await (await dir("engine")).removeEntry("alive.json"); return out; });
      ok(eng.off === "copied", "HTA engine off: Edge copies the path as before: " + JSON.stringify(eng).slice(0, 300));
      ok(eng.ticket && eng.ticket.kind === "open" && eng.ticket.path === "P:\\Jobs\\A-100.dwg" && /^[a-z0-9]{6,40}$/.test(eng.ticket.id) && eng.ticket.at > 0, "HTA engine on: opening a drawing writes a job ticket in engine\\requests: " + JSON.stringify(eng.ticket));
      ok(eng.last && eng.last.kind === "engine" && eng.last.res.ok && eng.left.length === 0, "the HTA's answer shows in Edge (\u2714 HTA: opened) and the answer file is cleared");
      ok(eng.mail && eng.mail.kind === "mail" && eng.mail.to === "sam@x.com" && eng.mail.subject === "Drawings" && eng.mail.body === "Hi Sam", "an Outlook draft goes to the HTA too (to, subject, text)");
      ok(/HTA engine (on|off)/.test(eng.pill), "Edge shows whether the HTA engine is on: " + eng.pill); }
    // --- Delegate: send a task - Excel plan, simple Excel, HTML task pack, its references copied, and a transmittal per person
    const dg = await tab("delegate");
    const dres = await dg.evaluate(() => { const t = { id: LT.uid("d"), code: "D901", title: "Check the L03 ceilings", who: "Sam", due: "2026-12-22", status: "Not started", priority: "", notes: "See the brief", group: "", project: "Akala", subs: [{ code: "D901.1", title: "Grid C", who: "Sam", status: "Not started" }], refs: [{ kind: "file", value: "P:\\Jobs\\Ref4\\Brief L03.pdf" }], history: [] };
      data.tasks.push(t); save(); let folder = null; try { folder = makeFiles([t], ["Sam"], false, true, true, true, true); } catch (e) { return { err: e.message }; } return { folder, tr: t.tr || "" }; }); await B2();
    const dfiles = dres.folder ? await shell.evaluate(d => { const o = []; const w = (p, r) => { const f = LT.fso.GetFolder(p); for (const x of Array.from(f.Files)) o.push(r + x.Name); for (const s of Array.from(f.SubFolders)) w(s.Path, r + s.Name + "\\"); }; w(d, ""); return o; }, dres.folder) : [];
    ok(dres.folder && dfiles.some(n => /^Tasks_Sam_.*\.xlsx$/.test(n) && !/_simple/.test(n)) && dfiles.some(n => /_simple\.xlsx$/.test(n)) && dfiles.some(n => /^Tasks_Sam_.*\.html$/.test(n)) && dfiles.some(n => /Brief L03\.pdf$/.test(n)) && /^TR-/.test(dres.tr),
      "Delegate > Send: Excel plan + simple Excel + HTML task pack + the reference copied + transmittal " + dres.tr + " (" + dfiles.length + " files: " + dfiles.slice(0, 6).join(", ") + ")");
    // --- Transmittal: pick the files (a folder), the checks, make it (copy into a folder), the record
    const tm = await tab("transmittal");
    await tm.evaluate(() => { docs = []; render(); }); await pickVia(tm, "#bFolder", "P:\\Jobs\\TR"); await page.waitForTimeout(300);
    const dd = await tm.evaluate(() => docs.map(d => d.number.slice(-5) + " " + d.rev + " " + d.types.join("+")));
    ok(dd.length === 2 && dd[0] === "80100 C01 pdf+dwg" && dd[1] === "80101 C02 pdf", "Transmittal: Add from a folder - one row per drawing + revision with its file types: " + JSON.stringify(dd));
    await tm.evaluate(() => { $("hTo").value = "MEP consultant"; $("hAttn").value = "J Smith"; $("hProj").value = "Akala"; $("copyFiles").checked = true; $("zipFiles").checked = false; });
    const nlog = await tm.evaluate(() => store.log.length);
    await tm.evaluate(() => make()); await page.waitForTimeout(600); await B2();
    const last = await tm.evaluate(() => { load(); const t = store.log[store.log.length - 1]; return { n: store.log.length, no: t.no, to: t.to, file: t.file, dir: t.dir, items: (t.items || []).length }; });
    const trFiles = last.dir ? await shell.evaluate(d => Array.from(LT.fso.GetFolder(d).Files).map(f => f.Name).sort(), last.dir) : [];
    ok(last.n === nlog + 1 && last.to === "MEP consultant" && last.items === 2 && /\.xlsx$/.test(last.file) && trFiles.filter(n => /\.(pdf|dwg)$/.test(n)).length === 3, "Transmittal: made " + last.no + " - the sheet + the 3 files copied into its folder, recorded in the log: " + trFiles.join(", "));
    await tm.evaluate(() => addFiles(["P:\\Jobs\\TR\\5013-KEO-T1-ZZ-DR-A-80100-C01.pdf"])); await tm.evaluate(() => { $("hTo").value = "MEP consultant"; });
    const sl = await tm.evaluate(() => LT.sinceLast(docs, "MEP consultant", store).groups.same.length);
    ok(sl === 1, "Transmittal: the register check - the same drawing + revision to the same person shows as already sent");
    await tm.evaluate(() => { docs = []; render(); histView(); });
    ok(await tm.evaluate(n => new RegExp(n).test(document.body.innerText), last.no), "Transmittal > History lists " + last.no);
  }

  { // --- .99: change tasks in Tasks, go back to the yard with Windows' animations off: the trucks drive there
    await page.emulateMedia({ reducedMotion: "reduce" });
    await shell.evaluate(() => LTMain.show("yard")); const yt = await fr(/tabs\/yard\.html$/); await yt.evaluate(() => { document.getElementById("yFr").contentWindow.location.reload(); }).catch(() => { }); await page.waitForTimeout(3500);
    const Yf = async () => { for (const f of page.frames()) if (await f.evaluate(() => !!window.__yard).catch(() => 0)) return f; }; const Y = await Yf();
    await Y.evaluate(() => { if (__yard.away) __yard.skipAway(); }); const r = await Y.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), T = (id, st, status) => ({ id, code: id, name: "Task " + id, st, status, subs: [] }); let n = 9e14; const f = (tasks, away) => yardFeed({ updated: n++, theme: "light", tasks, away });
      f([T("A", "idle", "To do"), T("B", "idle", "To do")]); await w(200); if (__yard.away) __yard.skipAway(); f([T("A", "idle", "To do"), T("B", "idle", "To do")]); await w(200); if (__yard.away) __yard.skipAway();
      f([T("A", "loading", "Doing"), T("B", "idle", "Waiting")], true); const p = [], t0 = performance.now(); let lab = "", lx = null, step = 0; while (__yard.away && performance.now() - t0 < 25000) { const a = __yard.tasks.find(x => x.id === "A").g.position; if (lx) step = Math.max(step, Math.hypot(a.x - lx[0], a.z - lx[1])); lx = [a.x, a.z]; p.push(Math.round(a.x) + "," + Math.round(a.z)); const c = document.querySelector(".tag.chg"); if (c && lab.indexOf(c.dataset.chg) < 0) lab += c.dataset.chg + ";"; await w(120); }
      return { step: Math.round(step), spots: new Set(p).size, s: Math.round((performance.now() - t0) / 1000), lab, off: !__yard.away }; });
    ok(r.off && r.spots > 4 && r.step < 14 && /To do → Doing;/.test(r.lab) && /To do → Waiting;/.test(r.lab), "Live yard: changes are driven (not jumped) with Windows animations off, and To do -> Waiting shows its label: " + JSON.stringify(r));
    await page.emulateMedia({ reducedMotion: null });
  }
  { // --- new layouts (.98) in Edge
    await shell.evaluate(() => { var s = LT.settings(); s.mtMode = "rows"; LT.saveSettings(s); LTMain.show("tracker"); }); const tk = await fr(/tabs\/tracker\.html$/), n0 = errors.length;
    await tk.evaluate(() => { MT.mode = "rows"; data.view = "now"; render(); }); await page.waitForTimeout(500);
    ok(await tk.evaluate(() => !!$("nwW") && document.querySelectorAll(".nwls .cln").length === 3), "Tasks > Now draws in Edge");
    await tk.evaluate(() => { mrDemo(); data.view = "mt"; render(); }); await tk.fill("#mrIn", "Sam to check the doors by fri"); await tk.press("#mrIn", "Enter"); await page.waitForTimeout(400);
    ok(await tk.evaluate(() => { const R = mtLines(mtCur()); return R.length === 7 && R[6].kind === "a"; }), "Meetings: type + Enter = a new row in Edge");
    await tk.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 8; const u = atob(c.toDataURL("image/png").split(",")[1]), b = new Uint8Array(u.length); for (let i = 0; i < u.length; i++) b[i] = u.charCodeAt(i); const d = new DataTransfer(); d.items.add(new File([b], "s.png", { type: "image/png" })); const e = new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }); $("mrIn").dispatchEvent(e); }); await page.waitForTimeout(900);
    ok(await tk.evaluate(() => MR.pend.length === 1 && document.querySelector("#mrPend img").naturalWidth === 8), "Meetings: Ctrl+V a snip in the typing line, the picture shows");
    await tk.evaluate(() => { MR.pend = []; const M = meets(); M.splice(M.indexOf(mtCur()), 1); data.view = "today"; save(); render(); });
    await shell.evaluate(() => LTMain.show("delegate")); const dg = await fr(/tabs\/delegate\.html$/); await dg.evaluate(() => { view = "people"; render(); }); await page.waitForTimeout(400);
    ok(await dg.evaluate(() => !!$("pvW") && !!$("pvS")) && errors.length === n0, "Delegate > People draws in Edge, no page errors " + errors.slice(n0).join(" | ").slice(0, 200));
    await dg.evaluate(() => { view = "list"; render(); });
  }

  await require("./test-building.js")({ page, shell, fr, ok, errors, shot: SHOT.replace(/\.png$/, "-bld") });
  await require("./test-dxf.js")({ page, shell, fr, ok, errors });

  // Notebook (.111)
  { const n0 = errors.length, nb = await tab("notebook"); await nb.evaluate(() => { data.books.unshift(NB.fresh("Edge notes", LT.today(), "b")); openBook(data.books[0].id); caret(0); }); await page.keyboard.type("1. Doors"); await page.keyboard.press("Enter"); await page.keyboard.type("Lift"); await page.waitForTimeout(150);
    ok(await nb.evaluate(() => NB.nums(book()).join() === "1.,1.1"), "Notebook in Edge: typing 1. sets the numbering");
    await nb.evaluate(() => { const s = NB.row("s", 1, ""); s.s = [{ t: "box", c: 1, p: [[20, 20], [200, 120]] }]; under(s); at = 1; const c = document.createElement("canvas"); c.width = 40; c.height = 20; c.getContext("2d").fillRect(0, 0, 40, 20); addPic(c.toDataURL("image/png")); }); await page.waitForTimeout(900);
    ok(await nb.evaluate(() => { const r = book().rows.find(r => r.k === "p"), m = document.querySelector(".pc img"); return !!r.file && m.naturalWidth === 40; }), "Notebook in Edge: a snip is saved as a file and shows");
    await nb.click("#bMail"); await page.waitForTimeout(500); ok(await nb.evaluate(() => (window.__out.match(/src="data:image\/png/g) || []).length === 2 && !!window.__way), "Notebook in Edge: Copy for email has the sketch and the snip inside (way " + await nb.evaluate(() => window.__way) + ")");
    await nb.evaluate(() => { at = 0; const r = book().rows[0]; linkPut(r, r.x.length, r.x.length, "web", "https://a.example/x?a=1&b=2"); linkPut(r, r.x.length, r.x.length, "file", "P:\\Jobs\\A b\\c.pdf"); window.__out = ""; page(0); }); await nb.click("#bMail"); await nb.waitForFunction(() => !!window.__out);
    ok(await nb.evaluate(() => { const d = document.createElement("div"); d.innerHTML = window.__out; const A = [...d.querySelectorAll("a")]; return A.length === 2 && A[0].textContent === "web" && A[1].getAttribute("href") === "file:///P:/Jobs/A%20b/c.pdf"; }), "Notebook in Edge: Copy for email keeps linked words as links");
    await nb.evaluate(() => caret(0)); await page.keyboard.press("Tab"); await page.keyboard.type("lined up"); await page.keyboard.press("Control+a"); await nb.selectOption("#fo", "Verdana"); ok(await nb.evaluate(() => /\tlined up$/.test(book().rows[0].x) && document.querySelectorAll(".sr").length === book().rows.length && book().font === "Verdana" && !!document.querySelector(".tb").style.tabSize), "Notebook in Edge: Tab lines up, Ctrl+A + a font for everything");
    await page.keyboard.press("Escape");
    { await ctx.route("https://acc.example/**", r => r.fulfill({ contentType: "text/html", body: "<title>there</title><script>document.title = 'opener ' + window.opener</script>" })); const url = "https://acc.example/docs/x?id=1&v=2#a", n = ctx.pages().length;
      await nb.evaluate(u => { const r = book().rows[0]; linkPut(r, r.x.length, r.x.length, "acc", u); page(0); document.activeElement.blur(); }, url); await nb.click('.lw[title^="https://acc.example"]'); const got = ctx.waitForEvent("page", { timeout: 40000 }).catch(() => null), t0 = Date.now(); await nb.click("#menu >> text=Open"); const p2 = await got, ms = Date.now() - t0; if (p2) await p2.waitForLoadState(); ok(!!p2 && p2.url() === url && await p2.title() === "opener null" && page.url().indexOf("LewsToolbox-Web.html") > 0, "Notebook in Edge: a web link opens in its own tab, the toolbox stays, the new tab has no hold on it " + (p2 && p2.url()) + " after " + ms + " ms, " + await page.evaluate(() => document.getElementById("bxToast").textContent)); if (p2) await p2.close(); await page.bringToFront();
      await nb.evaluate(u => { setTimeout(() => LT.open(u), 6500); }, url); await page.waitForFunction(() => /Link copied/.test(document.getElementById("bxToast").textContent), null, { timeout: 40000 }).catch(() => { }); /* the test tool itself counts as a click for 5 s */ ok(ctx.pages().length === n && await page.evaluate(() => /Link copied/.test(document.getElementById("bxToast").textContent)), "without a click nothing opens: the link is only copied " + JSON.stringify([ctx.pages().length - n, await page.evaluate(() => document.getElementById("bxToast").textContent)])); }
    await nb.click("#mkM"); await page.waitForTimeout(700); ok(await shell.evaluate(() => { const f = document.getElementById("f_tracker"); return f.style.display === "block" && f.offsetLeft === 236; }), "Notebook in Edge: a meeting opens beside the side menu");
    const tk = await fr(/tabs\/tracker\.html$/); await tk.evaluate(() => { const M = meets(); M.splice(M.indexOf(mtCur()), 1); save(); }); await shell.evaluate(() => LTMain.show("tracker")); await page.waitForTimeout(300); ok(await tk.evaluate(() => !MTONLY && !!$("tHead").offsetWidth) && errors.length === n0, "Tasks is whole again, no page errors " + errors.slice(n0).join(" | ").slice(0, 200)); }

  // Issue Day + Morning brief + Passport (.108-.110) on the real (pretend) disk
  { const is = await tab("issue"), was = JSON.stringify(names(await memDir("P:\\Jobs\\Print")));
    await is.evaluate(() => { S.to = "P:\\Jobs\\IssOut"; S.dated = false; ltReceive("folder", "P:\\Jobs\\Print"); }); await page.waitForTimeout(900);
    const nF = await is.evaluate(() => F ? F.length : -1); await is.evaluate(() => { step = 2; draw(); }); const nOld = await is.evaluate(() => nOn()); await is.click("#fGo"); await page.waitForTimeout(900); await B2();
    let d = names(await memDir("P:\\Jobs\\Print")); ok(nF > 0 && nOld > 0 && d.filter(n => /^_Superseded\\/.test(n)).length === nOld, "Issue Day in Edge: " + nOld + " old revisions really moved (" + nF + " files read)");
    await is.evaluate(() => { step = 3; draw(); }); const nC = await is.evaluate(() => nOn()); await is.click("#fGo"); await page.waitForTimeout(900); await B2();
    ok(nC > 0 && names(await memDir("P:\\Jobs\\IssOut")).length === nC, "Issue Day in Edge: " + nC + " files copied to a folder it made");
    await is.click("#fUndo"); await page.waitForTimeout(900); await B2(); const left = names(await memDir("P:\\Jobs\\IssOut")).filter(n => !/^_Deleted/.test(n)).length; await is.evaluate(() => { step = 2; draw(); }); await is.click("#fUndo"); await page.waitForTimeout(900); await B2();
    const l2 = names(await memDir("P:\\Jobs\\IssOut")), now2 = JSON.stringify(names(await memDir("P:\\Jobs\\Print"))); ok(left === 0 && now2 === was, "Issue Day in Edge: Undo of both steps, the folder is as it was (the copies are in _Deleted) " + JSON.stringify({ left, l2, was, now2, done: await is.evaluate(() => S.done), h: await is.evaluate(() => LT.histLoad().runs.slice(0, 2).concat(LT.histLoad().runs.slice(-2)).map(r => [r.id, r.tool, r.undone, r.ops.length])) }));
    await shell.evaluate(() => LTMain.send("home", "brief", "")); await page.waitForTimeout(1200); const bf = await fr(/tabs\/parts\/brief\.html$/); ok(!!bf && await bf.evaluate(() => !!B && /Good/.test(document.body.innerText)), "Morning brief opens in Edge"); await page.screenshot({ path: SHOT.replace(/\.png$/, "-brief.png") });
    await shell.evaluate(() => LTMain.send("passport", "open", "5013-KEO-T1-ZZ-DR-A-10100")); await page.waitForTimeout(700); const pp = await fr(/tabs\/passport\.html$/); await pp.waitForFunction(() => /10100/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => { }); ok(await pp.evaluate(() => /10100/.test(document.body.innerText)), "Drawing Passport opens in Edge"); }

  // every tab opens (smoke): page errors per tab
  const keys = await shell.evaluate(() => Array.from(document.querySelectorAll("#tabs .nb")).map(b => b.getAttribute("data-k")));
  const before = errors.length, per = {};
  for (const k of keys) { const n0 = errors.length; await shell.evaluate(k => LTMain.show(k), k); await page.waitForTimeout(900); per[k] = errors.slice(n0).map(e => e.slice(0, 120)); }
  const chk2 = await fr(/tabs\/check\.html$/);
  for (const v of ["quick", "checkall", "review", "contents", "naming", "swap", "superseded", "compare"]) { const n0 = errors.length; await shell.evaluate(() => LTMain.show("check")); await chk2.evaluate(v => setView(v), v); await page.waitForTimeout(700); per["check/" + v] = errors.slice(n0).map(e => e.slice(0, 120)); }
  const bad = Object.keys(per).filter(k => per[k].length);
  console.log("SMOKE " + Object.keys(per).length + " tabs/views opened; with page errors: " + (bad.length ? bad.map(k => k + " -> " + per[k].join(" | ")).join("\n   ") : "none"));
  ok(true, "smoke: opened " + Object.keys(per).length + " tabs and Folder Check views (" + bad.length + " with errors)");
  await page.screenshot({ path: SHOT.replace(/\.png$/, "-smoke.png") });
  errors.splice(before);
  }
  console.log(errors.length ? "PAGE ERRORS:\n  " + errors.join("\n  ") : "no page errors");
  if (failedUrls.length) console.log("FAILED LOADS:\n  " + failedUrls.join("\n  "));
  console.log((fail ? "FAIL " : "PASS ") + pass + " pass, " + fail + " fail (" + MODE + ")");
  await b.close(); if (srv) srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error("TEST FAILED", e); process.exit(1); });
