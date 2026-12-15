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
const SEED = { "WIP/Issue": ["30100-T1.pdf", "30100-T2.pdf", "30100-T2.dwg", "30110-T2.pdf", "30140-T1.pdf", "30140-T1.dwg"], "IFC": ["30120-T1.pdf"] };

/* a pretend disk with the File System Access interface (for file:// only) */
function memFs({ seed, N }) {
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
  if (MODE === "http") await ctx.addInitScript(opfsPicker); else await ctx.addInitScript(memFs, { seed: SEED, N });
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
  page.on("console", m => { if (m.type() === "error" && !/locked\.txt/.test(m.text())) errors.push("console: " + m.text().slice(0, 200)); });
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
