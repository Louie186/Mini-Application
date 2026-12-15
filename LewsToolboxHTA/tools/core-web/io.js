/* ---------- Lew's Toolbox core: shared files with the HTA toolbox ----------
   Safe Edition: no internet, no eval, no scripts. Reads and writes only inside the data folder you pick
   (and only reads an output folder you pick for checking). Files are saved the toolbox's way:
   UTF-16 with a BOM, the previous copy kept as .backup. Every save reads the file fresh first,
   so a change the toolbox made a moment ago is never lost. */
const VERSION = "2026.12.9";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = () => iso(new Date());
const stamp = () => { const d = new Date(); return iso(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const D8 = s => new Date(s + "T00:00");
const niceD = s => s ? D8(s.slice(0, 10)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "";
const niceDs = d => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

function toast(t, ms = 3600) { const e = $("#toast"); e.textContent = String(t).replace(/([^.])\.$/, "$1"); e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), ms); }

/* ---------- remembered folders (browser storage) ---------- */
function idb() { return new Promise((res, rej) => { const q = indexedDB.open("lt-core2", 1); q.onupgradeneeded = () => q.result.createObjectStore("kv"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function kvGet(k) { const d = await idb(); return new Promise((res, rej) => { const q = d.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function kvSet(k, v) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function allowed(h, ask) { const o = { mode: "readwrite" }; if (await h.queryPermission(o) === "granted") return true; return ask ? (await h.requestPermission(o)) === "granted" : false; }

/* ---------- text: the toolbox writes UTF-16 LE with a BOM; it also reads UTF-8 ---------- */
function decode(buf) {
  const u = new Uint8Array(buf);
  if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder("utf-16le").decode(u.subarray(2));
  if (u[0] === 0xEF && u[1] === 0xBB && u[2] === 0xBF) return new TextDecoder().decode(u.subarray(3));
  if (u.length > 3 && u[1] === 0 && u[3] === 0) return new TextDecoder("utf-16le").decode(u);
  return new TextDecoder().decode(u);
}
function encode(text) { const b = new Uint8Array(2 + text.length * 2); b[0] = 0xFF; b[1] = 0xFE; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); b[2 + i * 2] = c & 255; b[3 + i * 2] = c >> 8; } return b; }

/* ---------- files in the data folder, by path like "register/p1.json" ---------- */
let DIR = null;
async function handle(path, create = false) {
  const parts = path.split("/"), name = parts.pop(); let d = DIR;
  for (const p of parts) { try { d = await d.getDirectoryHandle(p, { create }); } catch { return null; } }
  try { return await d.getFileHandle(name, { create }); } catch { return null; }
}
async function readRaw(path) { const h = await handle(path); return h ? (await h.getFile()).arrayBuffer() : null; }
async function writeRaw(path, bytes) { const h = await handle(path, true); const w = await h.createWritable(); await w.write(bytes); await w.close(); }
async function readJson(path, dflt) {
  const raw = await readRaw(path); if (raw == null) return dflt;
  try { return JSON.parse(decode(raw)); }
  catch (e) {
    const bk = await readRaw(path + ".backup");
    if (bk != null) { try { const o = JSON.parse(decode(bk)); toast(path + " was damaged, so its backup copy was read. Nothing was changed."); o.__fromBackup = true; return o; } catch { } }
    throw new Error("Couldn't read " + path + ". Nothing was changed.");
  }
}
/* One save at a time. fn gets the file as it is on disk right now and changes it; return false to save nothing. */
let lock = Promise.resolve();
function update(path, fn, dflt) {
  const run = lock.then(async () => {
    const raw = await readRaw(path);
    let o; if (raw == null) o = structuredClone(dflt ?? {}); else { try { o = JSON.parse(decode(raw)); } catch { throw new Error("Couldn't read " + path + ", so nothing was saved (the file was left as it is)."); } }
    const r = await fn(o); if (r === false) return o;
    o._core = { at: stamp() + ":" + Date.now().toString(36), by: "core " + VERSION };
    if (raw != null) await writeRaw(path + ".backup", new Uint8Array(raw));
    await writeRaw(path, encode(JSON.stringify(o)));
    return o;
  });
  lock = run.catch(() => { });
  return run;
}

/* ---------- a "still working" box with stop, for long jobs ---------- */
const work = { stop: false };
function workStart(t) { work.stop = false; $("#workText").textContent = t; $("#workSub").textContent = ""; $("#workBar").style.width = "0%"; $("#working").hidden = false;
  /* Full: a plotter-style scan line sweeps down the table being checked */
  const ae = document.activeElement; work.btn = ae && ae.closest ? ae.closest(".btn") : null;
  if (work.scan) work.scan(); const box = $$(".view.on .tbl").find(x => x.offsetParent !== null && x.clientHeight > 40); work.scan = box && typeof fxScan === "function" ? fxScan(box) : null; }
function workStep(i, n, s) { $("#workBar").style.width = (n ? i / n * 100 : 0) + "%"; if (s) $("#workSub").textContent = s; }
function workEnd() { $("#working").hidden = true; if (work.scan) { work.scan(); work.scan = null; } if (!work.stop && work.btn && typeof fxShine === "function") fxShine(work.btn); work.btn = null; }   // the button the job came from shines once
$("#workStop").onclick = () => { work.stop = true; $("#workSub").textContent = "Stopping"; };

/* ---------- dialog ---------- */
let dlgDone = null, dlgCheck = null;
/* check (optional): called on the yes button; returns a message to keep the dialog open and show it, or "" to close */
function dialog(title, html, yes = "ok", no = "cancel", check = null) {
  dlgCheck = check;
  $("#dTitle").textContent = title; $("#dBody").innerHTML = html; $("#dYes").textContent = yes; $("#dNo").textContent = no; $("#dNo").hidden = !no; $("#dYes").hidden = !yes;
  $("#scrim").classList.add("on"); setTimeout(() => { const f = $("#dBody input, #dBody select"); if (f) f.focus(); }, 60);
  return new Promise(res => { dlgDone = res; });
}
function dlgYes() { if (dlgCheck) { const m = dlgCheck(); if (m) { let e = $("#dErr"); if (!e) { e = document.createElement("p"); e.id = "dErr"; e.className = "small bad-t"; $("#dBody").appendChild(e); } e.textContent = m; const f = $("#dBody input"); if (f) f.focus(); return; } } closeDlg(true); }
function closeDlg(v) { dlgCheck = null; $("#scrim").classList.remove("on"); if (dlgDone) { const d = dlgDone; dlgDone = null; d(v); } }
$("#dYes").onclick = dlgYes; $("#dNo").onclick = () => closeDlg(false);
$("#scrim").addEventListener("pointerdown", e => { if (e.target.id === "scrim" && !e.target.classList.contains("busy")) closeDlg(false); });
$("#dBody").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName === "INPUT") dlgYes(); });
