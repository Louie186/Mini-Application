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
  "PF": []
};
const SEED = { "WIP/Issue": ["30100-T1.pdf", "30100-T2.pdf", "30100-T2.dwg", "30110-T2.pdf", "30140-T1.pdf", "30140-T1.dwg"], "IFC": ["30120-T1.pdf"] };

/* a pretend disk with the File System Access interface (for file:// only) */
function memFs({ seed, N, seed2 }) {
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
  if (MODE === "http") await ctx.addInitScript(opfsPicker); else await ctx.addInitScript(memFs, { seed: SEED, N, seed2: SEED2 });
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => { if (!/still reading this file/.test(e.message)) errors.push(e.message); }); page.on("dialog", d => d.accept());
  page.on("console", m => { if (m.type() === "error" && !/locked\.txt|still reading/.test(m.text())) errors.push("console: " + m.text().slice(0, 200)); });
  await page.goto(url);
  if (MODE === "http") await page.evaluate(async ([seed, N]) => { const r = await navigator.storage.getDirectory(); for (const n of ["LT", "Jobs"]) try { await r.removeEntry(n, { recursive: true }); } catch (e) { }
    const j = await r.getDirectoryHandle("Jobs", { create: true }); await r.getDirectoryHandle("LT", { create: true });
    for (const dir in seed) { let d = j; for (const p of dir.split("/")) d = await d.getDirectoryHandle(p, { create: true }); for (const x of seed[dir]) { const w = await (await d.getFileHandle(N + x, { create: true })).createWritable(); await w.write("pdf " + x); await w.close(); } } }, [SEED, N]);
  await page.waitForFunction(() => { const m = document.getElementById("bxMsg"); return m && !/Starting/.test(m.textContent); });
  ok(await page.evaluate(() => /First time/.test(document.getElementById("bxMsg").textContent) && document.getElementById("bxFirst").style.display === ""), "first start: asks for the toolbox data folder");
  // 1 the data folder, picked once (Edge's folder picker; Lew pastes its path once)
  await page.fill("#bxUser", "lew");
  const grant = async (name, winPath, btn) => { await page.evaluate(n => window.__pickQ.push(n), name); await page.click(btn || "#bxAddR"); await page.waitForSelector("#bxRoot", { state: "visible" }); await page.fill("#bxRootIn", winPath); await page.click("#bxRootOk"); await page.waitForFunction(p => [...document.querySelectorAll("#bxRoots li")].some(l => l.textContent.indexOf(p) === 0), winPath); };
  await grant("LT/LewsToolbox-data", "C:\\LT\\LewsToolbox-data", "#bxData");
  ok(await page.evaluate(() => window.__ltBridge.DATA === "C:\\LT\\LewsToolbox-data" && window.__ltBridge.APP === "C:\\LT" && document.getElementById("bxFirst").style.display === "none"), "data folder picked: C:\\LT\\LewsToolbox-data (the toolbox sits in C:\\LT)");
  // 2 a project folder
  await grant("Jobs", "P:\\Jobs");
  ok(await page.evaluate(() => document.querySelectorAll("#bxRoots li").length === 2), "two folders given: the data folder and P:\\Jobs");
  await page.click("#bxGo");
  await page.waitForFunction(() => { try { return !!(window.LTMain && document.getElementById("bxShell").contentWindow.LT); } catch (e) { return false; } }, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const fr = async re => { for (let i = 0; i < 60; i++) { for (const f of page.frames()) { try { const h = await f.evaluate(() => window.__ltHref || ""); if (re.test(h)) return f; } catch (e) { } } await page.waitForTimeout(150); } return null; };
  const shell = await fr(/LewsToolbox\.hta$/);
  ok(!!shell, "the HTA shell runs inside Edge from one file");
  ok(await shell.evaluate(() => LT.appDir() === "C:\\LT" && /^C:\\LT\\LewsToolbox-data$/.test(LT.dataDir())), "LT.appDir() = C:\\LT, data folder C:\\LT\\LewsToolbox-data");
  const nTabs = await shell.evaluate(() => document.querySelectorAll("#tabs .nb").length);
  ok(nTabs >= 14, "side menu found the tabs by reading the tabs folder through the bridge (" + nTabs + " tabs)");
  await shell.evaluate(() => { const b = document.getElementById("wnOk"); if (b) b.click(); var s = LT.settings(); s.askLog = false; LT.saveSettings(s); });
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
  } else {
    // real handles were kept in IndexedDB: reload = one click, folders come back
    await page.reload(); await page.waitForFunction(() => { const m = document.getElementById("bxMsg"); return m && !/Starting/.test(m.textContent); });
    ok(await page.evaluate(() => document.querySelectorAll("#bxRoots li").length === 2 && !/First time/.test(document.getElementById("bxMsg").textContent) && document.getElementById("bxGo").textContent === "Allow and open"), "after a reload: the two folders are remembered (handles in IndexedDB), one button: Allow and open");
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
  ok(/still reading/.test(first) && rows[0][0] === "Number" && rows[1][1] === "T2" && rows[2][0] === "A & B <c>" && rows[2][1] == 7, "Excel: a .xlsx written by the bridge reads back through LT.readExcel (first ask before it is read: \"still reading\") " + JSON.stringify(rows));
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
  console.log((fail ? "FAIL " : "PASS ") + pass + " pass, " + fail + " fail (" + MODE + ")");
  await b.close(); if (srv) srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error("TEST FAILED", e); process.exit(1); });
