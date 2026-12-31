/* ================================================================
   Lew's Toolbox in Edge - the Windows bridge (spike).
   Stands in for the ActiveX objects the HTA uses, so the HTA pages run unchanged in Edge / Chrome:
     Scripting.FileSystemObject, ADODB.Stream, Microsoft.XMLDOM (base64 only), Shell.Application,
     WScript.Shell (environment only), Excel.Application (xl.js: reads and writes real, styled .xlsx files)
   Files come from folders Lew gave the toolbox once (File System Access API, handles kept in IndexedDB).
   Everything the HTA asks for answers at once from an in-memory copy of the folder tree; writes change
   that copy at once and go to disk in order, one at a time ("Saving..." shows while they run; a failed
   write stops the queue and says so - nothing is lost silently).
   Safe Edition: no code built from text, no internet, no programs started. Runs in Edge / Chrome only.
   ================================================================ */
(function () {
  "use strict";
  const W = window;
  if (W !== W.top || W.__ltBridge) return;

  /* ---------------- small helpers ---------------- */
  const norm = p => ("" + p).replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();
  const clean = p => ("" + p).replace(/\//g, "\\").replace(/\\+$/, "");
  const parentOf = p => { p = clean(p); const i = p.lastIndexOf("\\"); return i > 0 ? p.substring(0, i) : ""; };
  const nameOf = p => { p = clean(p); return p.substring(p.lastIndexOf("\\") + 1); };
  const err = (msg, num) => { const e = new Error(msg); e.number = num || -2146828235; e.description = msg; return e; };
  const esc = s => ("" + s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const CP = { 128: 8364, 130: 8218, 131: 402, 132: 8222, 133: 8230, 134: 8224, 135: 8225, 136: 710, 137: 8240, 138: 352, 139: 8249, 140: 338, 142: 381, 145: 8216, 146: 8217, 147: 8220, 148: 8221, 149: 8226, 150: 8211, 151: 8212, 152: 732, 153: 8482, 154: 353, 155: 8250, 156: 339, 158: 382, 159: 376 };
  const CPR = {}; for (const k in CP) CPR[CP[k]] = +k;
  /* the encodings the FileSystemObject writes: Unicode = UTF-16 LE with a BOM, otherwise ANSI (Western code page) */
  function enc16(t) { const b = new Uint8Array(2 + t.length * 2); b[0] = 255; b[1] = 254; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); b[2 + i * 2] = c & 255; b[3 + i * 2] = c >> 8; } return b; }
  function encAnsi(t) { const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); b[i] = c < 256 && !(c >= 128 && c < 160) ? c : (CPR[c] || 63); } return b; }
  function dec16(b) { let s = "", i = (b[0] === 255 && b[1] === 254) ? 2 : 0; const parts = []; for (; i + 1 < b.length; i += 2) { s += String.fromCharCode(b[i] | (b[i + 1] << 8)); if (s.length > 8192) { parts.push(s); s = ""; } } parts.push(s); return parts.join(""); }
  function decAnsi(b) { const parts = []; let s = ""; for (let i = 0; i < b.length; i++) { const c = b[i]; s += String.fromCharCode(c >= 128 && c < 160 && CP[c] ? CP[c] : c); if (s.length > 8192) { parts.push(s); s = ""; } } parts.push(s); return parts.join(""); }
  const utf8 = t => new TextEncoder().encode(t);
  const fromUtf8 = b => new TextDecoder().decode(b);

  /* ---------------- IndexedDB: granted folders, settings, true dates of copied files, the private "AppData" files ---------------- */
  const idbP = new Promise((res, rej) => { const q = indexedDB.open("lt-hta-web", 1); q.onupgradeneeded = () => { q.result.createObjectStore("kv"); q.result.createObjectStore("local"); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const idb = (store, mode, fn) => idbP.then(db => new Promise((res, rej) => { const tx = db.transaction(store, mode), st = tx.objectStore(store), r = fn(st); tx.oncomplete = () => res(r && "result" in r ? r.result : undefined); tx.onerror = () => rej(tx.error); }));
  const kvGet = k => idb("kv", "readonly", s => s.get(k));
  const kvSet = (k, v) => idb("kv", "readwrite", s => s.put(v, k));

  /* ---------------- the in-memory copy of the folders ---------------- */
  const F = new Map();   // norm path -> { path, size, time, bytes (Uint8Array | null), text (bundle files), ro, root }
  const D = new Map();   // norm path -> { path, files: Set(norm), dirs: Set(norm), seen (ms), root }
  const ROOTS = [];      // { path, n, kind: "disk" | "bundle" | "local", handle }
  const TIMES = {};      // norm -> { size, lm, t }: a copy keeps the source's date (the browser can't set a file's date)
  function rootOf(p) { const n = norm(p); let best = null; for (const r of ROOTS) if ((n === r.n || n.startsWith(r.n + "\\")) && (!best || r.n.length > best.n.length)) best = r; return best; }
  function addDir(p, root) {
    p = clean(p); const n = norm(p); if (D.has(n)) return D.get(n);
    const d = { path: p, files: new Set(), dirs: new Set(), seen: 0, root: root || rootOf(p) }; D.set(n, d);
    const par = parentOf(p), pn = norm(par), inRoot = d.root && (pn === d.root.n || pn.startsWith(d.root.n + "\\"));
    if (par && (inRoot || D.has(pn))) (D.get(pn) || addDir(par, d.root)).dirs.add(n);
    return d;
  }
  function addFile(p, o) { p = clean(p); const n = norm(p), par = parentOf(p); const pd = D.get(norm(par)) || addDir(par); pd.files.add(n); const f = Object.assign({ path: p, size: 0, time: Date.now(), bytes: null }, o || {}); F.set(n, f); return f; }
  function dropFile(p) { const n = norm(p); F.delete(n); const pd = D.get(norm(parentOf(p))); if (pd) pd.files.delete(n); }
  function dropDir(p) { const n = norm(p); for (const k of [...F.keys()]) if (k.startsWith(n + "\\")) F.delete(k); for (const k of [...D.keys()]) if (k === n || k.startsWith(n + "\\")) D.delete(k); const pd = D.get(norm(parentOf(p))); if (pd) pd.dirs.delete(n); }

  /* ---------------- disk: handles for a Windows path inside a granted folder ---------------- */
  async function dirHandle(p, create) {
    const r = rootOf(p); if (!r || r.kind !== "disk") throw err("Not inside a folder the toolbox may use: " + p);
    let h = r.handle; const rest = clean(p).substring(r.path.length).split("\\").filter(Boolean);
    for (const part of rest) h = await h.getDirectoryHandle(part, { create: !!create });
    return h;
  }
  async function fileHandle(p, create) { return (await dirHandle(parentOf(p), create)).getFileHandle(nameOf(p), { create: !!create }); }

  /* ---------------- private files (the HTA's %APPDATA% settings): kept in IndexedDB ---------------- */
  const localPut = (p, bytes) => idb("local", "readwrite", s => s.put({ path: clean(p), bytes }, norm(p)));
  const localDel = p => idb("local", "readwrite", s => s.delete(norm(p)));

  /* ---------------- the write queue ---------------- */
  const Q = []; let qBusy = false, qErr = null; const PENDING = new Map();
  function enqueue(label, paths, fn) { const job = { label, paths, fn }; Q.push(job); for (const p of paths) PENDING.set(norm(p), (PENDING.get(norm(p)) || 0) + 1); ui.saving(); pump(); }
  async function pump() {
    if (qBusy || qErr) return; qBusy = true;
    while (Q.length && !qErr) {
      const job = Q[0];
      if (LEFT.size && job.paths.some(p => touches(norm(p)))) { leave(job); continue; }   // needs a file that was left out: never delete or move on from it
      try { await job.fn(); done(job); }
      catch (e) { if (nameNo(e) && !job.paths.some(isData)) { console.warn("lt-bridge name refused", job.label); leave(job); } else { qErr = { job, e }; console.error("lt-bridge write failed", job.label, e); } }
      ui.saving();
    }
    if (!Q.length && LEFT.size) { const dirs = new Map([...LEFT.values()].map(p => [norm(parentOf(p)), parentOf(p)])); LEFT.clear(); for (const p of dirs.values()) { const r = rootOf(p); if (r && r.kind === "disk") try { await dirHandle(p); await scanDisk(r, p, null, 0); } catch (e) { } } }   // show what is really on the disk
    qBusy = false; ui.saving(); if (Q.length && !qErr) pump();
  }
  /* a file Edge won't take (its name isn't allowed) or that Lew skips: left out, together with every later step that touches the same file; the rest goes on (2026.12.99) */
  const LEFT = new Map(); let leftOut = [];
  const nameNo = e => !!e && e.name === "TypeError" && /name is not allowed/i.test(e.message || "");
  function done(job) { Q.shift(); for (const p of job.paths) { const n = norm(p), c = (PENDING.get(n) || 1) - 1; if (c) PENDING.set(n, c); else PENDING.delete(n); } }
  const touches = n => [...LEFT.keys()].some(k => k === n || k.startsWith(n + "\\") || n.startsWith(k + "\\"));   // the file itself, a folder it is in, or something inside it
  function leave(job) { done(job); for (const p of job.paths) LEFT.set(norm(p), p); const x = job.paths[job.paths.length - 1]; if (!leftOut.some(p => norm(p) === norm(x))) leftOut.push(x); }
  function retry() { if (!qErr) { leftOut = []; ui.saving(); return; } qErr = null; pump(); }
  function skip() { if (!qErr || qErr.job.paths.some(isData)) return; const j = qErr.job; qErr = null; leave(j); pump(); }
  const idle = () => new Promise(res => { const t = () => (!Q.length || qErr) && !qBusy ? res(!qErr) : setTimeout(t, 30); t(); });
  async function srcBytes(from) {   // a file's bytes at the moment the queue reaches it (earlier jobs already on disk)
    const r = rootOf(from); const f = F.get(norm(from));
    if (r && r.kind === "bundle") return utf8(f ? f.text : "");
    if (r && r.kind === "local") return f && f.bytes ? f.bytes : new Uint8Array(0);
    return new Uint8Array(await (await (await fileHandle(from)).getFile()).arrayBuffer());
  }
  function diskWrite(p, bytes, keepTime) {
    const r = rootOf(p);
    if (r && r.kind === "local") { enqueue("save " + p, [p], () => localPut(p, bytes)); return; }
    if (!r || r.kind !== "disk") throw err("Permission denied: " + p + " is not inside a folder the toolbox may use", -2146828218);
    enqueue("save " + p, [p], async () => { const fh = await fileHandle(p, true), w = await fh.createWritable(); await w.write(bytes); await w.close(); if (keepTime) await stamp(p, fh, keepTime); });
  }
  async function stamp(p, fh, t) { const f = await fh.getFile(); TIMES[norm(p)] = { size: f.size, lm: f.lastModified, t }; saveTimes(); }
  /* ---------------- two windows, one data folder (.96): the HTA may change a data file while Edge has it open ----------------
     safeSave = a data file's save: just before writing, the real file is read once more; if the HTA changed it since, both sides' changes are kept (LT.mergeText).
     watchData = every 2.5 s: files the HTA changed are read again, so the pages always see the newest version. */
  const LMS = new Map();   // norm -> "lastModified|size" of the version Edge has
  const sigF = f => f.lastModified + "|" + f.size, asText = b => b[0] === 255 && b[1] === 254 ? dec16(b) : fromUtf8(b).replace(/^\uFEFF/, ""), nap = ms => new Promise(r => setTimeout(r, ms));
  const readable = t => { try { JSON.parse(t); return true; } catch (e) { return false; } };
  function safeSave(p, text, base, merge) {
    const r = rootOf(p); if (!r || r.kind !== "disk") return false; const n = norm(p), had = F.has(n); if (!D.has(norm(parentOf(p)))) W.__ltFso.CreateFolder(parentOf(p));
    const bytes = enc16(text); addFile(p, { size: bytes.length, time: Date.now(), bytes }); if (had) { const old = base ? enc16(base) : null; addFile(p + ".backup", { size: old ? old.length : 0, time: Date.now(), bytes: old }); }
    enqueue("save " + p, [p, p + ".backup"], async () => {
      let cur = null, now = "", out = bytes, good = true;
      for (let i = 0; i < 8; i++) { try { cur = new Uint8Array(await (await (await fileHandle(p)).getFile()).arrayBuffer()); } catch (e) { if (e && e.name === "NotFoundError") { cur = null; break; } throw e; } now = asText(cur); good = readable(now); if (good) break; await nap(150); }   // half a file = the HTA is writing it now
      const put1 = async (path, b) => { const fh = await fileHandle(path, true), w = await fh.createWritable(); await w.write(b); await w.close(); return fh; };
      if (cur && !good) { const c = p + ".damaged-" + new Date().toISOString().slice(0, 19).replace("T", " ").replace(/:/g, ""); await put1(c, cur); addFile(c, { size: cur.length, bytes: null }); }
      else if (cur && base != null && now !== base && now !== text) out = enc16(merge(base, now, text, p));
      if (cur && good) await put1(p + ".backup", cur);
      LMS.set(n, sigF(await (await put1(p, out)).getFile()));
      if (out !== bytes && PENDING.get(n) === 1) addFile(p, { size: out.length, time: Date.now(), bytes: out });   // the page takes it in at its next look
    });
    return true;
  }
  const dataDirs = () => { const b = clean(DATA || APP + "\\LewsToolbox-data"); return [b, b + "\\register", b + "\\coord", b + "\\present"]; };
  const isData = p => /\.json$/i.test(p) && dataDirs().some(d => norm(parentOf(p)) === norm(d));
  let watching = false;
  async function watchData() {
    if (watching || Q.length || qBusy || qErr) return; watching = true;
    try {
      const look = async () => { const m = new Map(); for (const dir of dataDirs()) { const d = D.get(norm(dir)); if (!d || !d.root || d.root.kind !== "disk") continue; const h = await dirHandle(dir);
          for await (const [name, kh] of h.entries()) if (kh.kind === "file" && /\.json$/i.test(name)) { const f = await kh.getFile(); m.set(norm(dir + "\\" + name), { path: dir + "\\" + name, sig: sigF(f), f, kh }); } } return m; };
      const fresh = (n, x) => { if (LMS.get(n) === x.sig) return false; const o = F.get(n); if (!LMS.has(n) && o && o.bytes && o.size === x.f.size && o.time === x.f.lastModified) { LMS.set(n, x.sig); return false; } return true; };
      const a = await look(); if (![...a].some(([n, x]) => fresh(n, x)) && ![...LMS.keys()].some(n => !a.has(n))) return;
      await nap(500); const b = await look();   // all of them quiet for half a second: Tasks and Delegate are taken together
      for (const [n, x] of b) if (!a.has(n) || a.get(n).sig !== x.sig) return;
      const got = []; for (const [n, x] of b) if (fresh(n, x)) { const by = new Uint8Array(await (await x.kh.getFile()).arrayBuffer()); if (readable(asText(by))) got.push([n, x, by]); }
      if (Q.length || qBusy) return;   // a save came in between: next time
      for (const [n, x, by] of got) { const o = F.get(n); LMS.set(n, x.sig); if (o && o.bytes && o.bytes.length === by.length && o.bytes.every((v, i) => v === by[i])) continue; addFile(x.path, { size: by.length, time: x.f.lastModified, bytes: by }); }
      for (const n of [...LMS.keys()]) if (!b.has(n)) { LMS.delete(n); if (F.has(n)) dropFile(F.get(n).path); }
    } catch (e) { console.warn("lt-bridge watch", e); } finally { watching = false; }
  }
  let timesT = 0; function saveTimes() { clearTimeout(timesT); timesT = setTimeout(() => kvSet("times", TIMES).catch(() => { }), 300); }

  /* ---------------- reading folders (background, with the "still working" box) ---------------- */
  let stopScan = false;
  async function scanDisk(r, p, prog, depth) {
    if (stopScan || W.__ltStopScan || (prog && prog.stop)) return; const d = addDir(p, r); d.seen = Date.now(); const h = await dirHandle(p);
    const kids = [];
    for await (const [name, kh] of h.entries()) { if (prog && prog.stop) return; kids.push([name, kh]); }
    const files = kids.filter(k => k[1].kind === "file"), dirs = kids.filter(k => k[1].kind === "directory");
    for (let i = 0; i < files.length; i += 32) {
      await Promise.all(files.slice(i, i + 32).map(async ([name, kh]) => {
        const fp = p + "\\" + name, n = norm(fp); if (PENDING.has(n)) return;
        if (F.has(n) && F.get(n).bytes && isData(fp)) return;   // watchData keeps these
        let file; try { file = await kh.getFile(); } catch (e) { if (!prog || !prog.bad) throw e; prog.bad.push(fp); return; } if (prog && prog.stop) return; const old = F.get(n), tm = TIMES[n];
        const time = tm && tm.size === file.size && tm.lm === file.lastModified ? tm.t : file.lastModified;
        const same = old && old.size === file.size && old.time === time;
        addFile(fp, { size: file.size, time, bytes: same ? old.bytes : null });
        if (prog) prog.files++;
        if (prog && prog.want && prog.want(fp, file.size)) prog.load.push(fp);
      }));
      if (prog) ui.busyMsg(prog, p);
    }
    if (prog && prog.stop) return; const here = new Set(files.map(k => norm(p + "\\" + k[0])));
    for (const fp of [...d.files]) if (!here.has(fp) && !PENDING.has(fp)) dropFile(F.get(fp) ? F.get(fp).path : fp);
    for (const [name] of dirs) {
      const sp = p + "\\" + name;
      if (D.has(norm(sp)) && D.get(norm(sp)).root && D.get(norm(sp)).root !== r) continue;   // a bundled folder (tabs, core) wins
      addDir(sp, r); if (prog) prog.dirs++;
      if (depth !== 0) try { await scanDisk(r, sp, prog, depth == null ? null : depth - 1); } catch (e) { if (!prog || !prog.bad || (prog.stop)) throw e; prog.bad.push(sp); }
    }
  }
  async function loadBytes(p) {
    const n = norm(p), f = F.get(n); if (!f) return null; if (f.bytes || f.text != null) return f;
    if (f.loading) return f.loading;
    f.loading = (async () => { const r = rootOf(p); if (r && r.kind === "disk") f.bytes = new Uint8Array(await (await (await fileHandle(p)).getFile()).arrayBuffer()); f.loading = null; return f; })();
    return f.loading;
  }
  /* one folder level again, now and then (files arriving from outside show up at the next look) */
  function refresh(p) {
    const d = D.get(norm(p)); if (!d || !d.root || d.root.kind !== "disk" || Date.now() - d.seen < 15000 || d.refreshing || Q.length) return;
    d.refreshing = true; scanDisk(d.root, d.path, null, 0).catch(() => { }).finally(() => { d.refreshing = false; });
  }
  const notYet = p => err("The toolbox is still reading this file - it carries on by itself in a moment:\n" + p, -2146828238);
  /* "still reading": the page that asked is woken when the file is in. A page that was opening is opened again; a click is played again
     (once); anything else gets a toast. So nobody has to reload by hand. */
  const WAIT = new Map();   // norm path -> [{ win, kind: "load" | "click" | "tell", tgt, type }]
  function asked(win, p) {
    const n = norm(p), a = WAIT.get(n) || [];
    if (win) { const ev = win.event, opening = !win.__ltLoaded || Date.now() - win.__ltLoaded < 1500;
      const e = opening ? { win, kind: "load" } : ev && ev.target && /^(click|dblclick|change|keydown)$/.test(ev.type) ? { win, kind: "click", tgt: ev.target, type: ev.type } : { win, kind: "tell" };
      if (!a.some(x => x.win === win && x.kind === e.kind)) a.push(e); }
    WAIT.set(n, a); ui.reading(nameOf(p));
    return notYet(p);
  }
  function fetchFor(p, win, how) { asked(win, p); (how || loadBytes)(p).then(() => wake(p), e => { WAIT.delete(norm(p)); ui.toast("Couldn't read " + nameOf(p) + ": " + (e && (e.message || e.name) || e)); }); return notYet(p); }
  function wake(p) {
    const a = WAIT.get(norm(p)) || []; WAIT.delete(norm(p)); ui.reading(null);
    for (const e of a) {
      const w = e.win; let alive = false; try { alive = !!(w && w.document && (w === W || w.frameElement && w.frameElement.isConnected)); } catch (x) { }
      if (!alive) continue;
      if (e.kind === "load") { let more = false; for (const [, b] of WAIT) if (b.some(x => x.win === w && x.kind === "load")) more = true; if (more) continue;   // the last file it waits for opens it again
        const fe = w.frameElement || null, k = fe || W; k.__ltWakes = (k.__ltWakes || 0) + 1; if (k.__ltWakes > 3) { ui.toast("Ready - open the tab again"); continue; } if (!rebuild(fe)) w.location.reload(); }
      else if (e.kind === "click" && e.tgt && e.tgt.isConnected) replay(w, e.tgt, e.type);
      else ui.toast("Ready: " + nameOf(p) + " has been read - try again");
    }
  }
  /* a page inside the toolbox is put back from the bundle, never "reloaded": a reload can send Edge to file:///.../tabs/parts/x.html, which isn't on disk (2026.12.97) */
  function rebuild(f) { if (!f || !f.__ltRel || BUNDLE[f.__ltRel] == null) return false; f.srcdoc = page(f.__ltRel); return true; }
  /* every 1.5 s: a view that shows Edge's own "file not found" page (its document can't be reached) is put back, at most 3 times */
  function watchFrames(win) { let L = []; try { L = win.document.querySelectorAll("iframe"); } catch (e) { return; }
    for (const f of L) { let d = null; try { d = f.contentDocument; } catch (e) { }
      if (d) { if (f.contentWindow) watchFrames(f.contentWindow); continue; }
      if (!f.__ltRel && win.__ltFix) { f.__ltSrc = null; win.__ltFix(f); }
      if (f.__ltRel && (f.__ltFixed = (f.__ltFixed || 0) + 1) <= 3) rebuild(f); } }
  setInterval(() => { if (BUNDLE) watchFrames(W); }, 1500);
  function replay(win, tgt, type) {
    if (type === "change") tgt.dispatchEvent(new win.Event("change", { bubbles: true }));
    else if (type === "click" && /^(checkbox|radio)$/i.test(tgt.type || "")) { tgt.checked = !tgt.checked; tgt.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true })); }
    else tgt.dispatchEvent(new win.MouseEvent(type === "keydown" ? "click" : type, { bubbles: true, cancelable: true, view: win }));
  }
  function bytesOf(p, win) { const f = F.get(norm(p)); if (!f) throw err("File not found: " + p, -2146828235); if (f.text != null) return utf8(f.text); if (!f.bytes) throw fetchFor(p, win); return f.bytes; }
  function textOf(p, fmt, win) {
    const f = F.get(norm(p)); if (!f) throw err("File not found: " + p);
    if (f.text != null) return f.text;   // a page of the toolbox itself
    const b = bytesOf(p, win); const bom16 = b[0] === 255 && b[1] === 254;
    return fmt == -1 || (fmt == -2 && bom16) ? dec16(b) : decAnsi(b);
  }

  /* ---------------- FileSystemObject ---------------- */
  function makeFso(win) {
    const date = t => new win.Date(t);
    const coll = arr => { const a = win.Array.from(arr); a.Count = a.length; a.Item = k => a.find(x => x.Name.toLowerCase() === ("" + k).toLowerCase()); return a; };
    function fileObj(n) { const f = F.get(n); return { Path: f.path, Name: nameOf(f.path), Size: f.text != null ? f.text.length : f.size, DateLastModified: date(f.time), DateCreated: date(f.time), Attributes: f.ro ? 1 : 32, Type: (nameOf(f.path).split(".").pop() || "").toUpperCase() + " File", ShortPath: f.path, get ParentFolder() { return folderObj(parentOf(f.path)); }, Drive: fso.GetDriveName(f.path),
      Copy: (to, ow) => fso.CopyFile(f.path, to, ow), Move: to => fso.MoveFile(f.path, to), Delete: () => fso.DeleteFile(f.path), OpenAsTextStream: (m, fmt) => fso.OpenTextFile(f.path, m, false, fmt) }; }
    function folderObj(p) { const d = D.get(norm(p)); if (!d) throw err("Path not found: " + p, -2146828212); refresh(d.path);
      return { Path: d.path, Name: nameOf(d.path), Attributes: 16, IsRootFolder: !parentOf(d.path), DateLastModified: date(d.seen || Date.now()),
        get Files() { return coll([...d.files].filter(k => F.has(k)).map(fileObj)); }, get SubFolders() { return coll([...d.dirs].filter(k => D.has(k)).map(k => folderObj(D.get(k).path))); },
        get ParentFolder() { const pp = parentOf(d.path); return pp && D.has(norm(pp)) ? folderObj(pp) : null; },
        get Size() { let s = 0; const n = norm(d.path); for (const [k, f] of F) if (k.startsWith(n + "\\")) s += f.size; return s; },
        Copy: (to) => fso.CopyFolder(d.path, to), Move: to => fso.MoveFolder(d.path, to), Delete: () => fso.DeleteFolder(d.path) }; }
    function reader(text) { let pos = 0; return { get AtEndOfStream() { return pos >= text.length; }, get AtEndOfLine() { return pos >= text.length || text[pos] === "\r" || text[pos] === "\n"; },
      ReadAll() { const s = text.substring(pos); pos = text.length; return s; }, Read(n) { const s = text.substr(pos, n); pos += n; return s; },
      ReadLine() { let e = text.indexOf("\n", pos); if (e < 0) e = text.length; const s = text.substring(pos, e).replace(/\r$/, ""); pos = e + 1; return s; }, SkipLine() { this.ReadLine(); }, Skip(n) { pos += n; }, Close() { } }; }
    function writer(p, unicode, start) { const buf = [start || ""]; return { Write(t) { buf.push("" + t); }, WriteLine(t) { buf.push((t == null ? "" : t) + "\r\n"); }, WriteBlankLines(n) { for (let i = 0; i < n; i++) buf.push("\r\n"); },
      Close() { const t = buf.join(""), b = unicode ? enc16(t) : encAnsi(t); put(p, b); } }; }
    function put(p, b, time) { const ex = F.get(norm(p)); if (ex && ex.text != null) throw err("Permission denied: the toolbox's own files can't be changed here", -2146828218); addFile(p, { size: b.length, time: time || Date.now(), bytes: b }); diskWrite(p, b, time); }
    function needDir(p) { if (!D.has(norm(parentOf(p)))) throw err("Path not found: " + parentOf(p), -2146828212); }
    function copyOne(a, b, ow) {
      const f = F.get(norm(a)); if (!f) throw err("File not found: " + a, -2146828235);
      if (D.has(norm(b))) b = clean(b) + "\\" + nameOf(a);
      needDir(b); if (F.has(norm(b)) && ow === false) throw err("File already exists: " + b, -2146828230);
      if (norm(a) === norm(b)) throw err("Permission denied", -2146828218);
      const bytes = f.text != null ? utf8(f.text) : f.bytes, time = f.time, size = f.text != null ? bytes.length : f.size;
      addFile(b, { size, time, bytes });
      const rb = rootOf(b);
      if (rb && rb.kind === "local") { const now = bytes; enqueue("copy " + a + " -> " + b, [a, b], async () => localPut(b, now || await srcBytes(a))); return; }
      if (!rb || rb.kind !== "disk") throw err("Permission denied: " + b, -2146828218);
      enqueue("copy " + a + " -> " + b, [a, b], async () => { const data = await srcBytes(a), fh = await fileHandle(b, true), w = await fh.createWritable(); await w.write(data); await w.close(); await stamp(b, fh, time); });
    }
    const wild = s => /[*?]/.test(s);
    const wildRe = s => new RegExp("^" + nameOf(s).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");
    const fso = {
      FileExists: p => F.has(norm(p)),
      FolderExists: p => D.has(norm(p)),
      DriveExists: d => ROOTS.some(r => r.n.startsWith(norm(d))),
      GetParentFolderName: p => parentOf(p), GetFileName: p => nameOf(p), GetBaseName: p => nameOf(p).replace(/\.[^.]*$/, ""), GetExtensionName: p => { const m = /\.([^.\\]*)$/.exec(nameOf(p)); return m ? m[1] : ""; },
      GetAbsolutePathName: p => clean(p), BuildPath: (a, b) => clean(a) + "\\" + b,
      GetDriveName: p => { const m = /^([a-z]:|\\\\[^\\]+\\[^\\]+)/i.exec(p || ""); return m ? m[1] : ""; },
      GetDrive: d => Object.assign(FB.space(), { DriveLetter: ("" + d).charAt(0) }),   // the browser can't see free space (see the stand-ins)
      GetSpecialFolder: n => n == 2 ? wsh.ExpandEnvironmentStrings("%TEMP%") : "C:\\Windows",
      GetTempName: () => "rad" + Math.random().toString(36).slice(2, 7) + ".tmp",
      GetFolder: p => folderObj(p),
      GetFile: p => { const n = norm(p); if (!F.has(n)) throw err("File not found: " + p, -2146828235); return fileObj(n); },
      CreateFolder: p => { p = clean(p); if (D.has(norm(p))) throw err("File already exists: " + p, -2146828230); needDir(p); const r = rootOf(p); if (!r || r.kind === "bundle") throw err("Permission denied: " + p, -2146828218);
        addDir(p, r); if (r.kind === "disk") enqueue("folder " + p, [p], () => dirHandle(p, true)); return folderObj(p); },
      CreateTextFile: (p, ow, unicode) => { needDir(p); if (F.has(norm(p)) && ow === false) throw err("File already exists: " + p, -2146828230); return writer(p, !!unicode); },
      OpenTextFile: (p, mode, create, fmt) => {
        mode = mode || 1; const ex = F.has(norm(p));
        if (mode == 1) { if (!ex) throw err("File not found: " + p, -2146828235); return reader(textOf(p, fmt, win)); }
        if (!ex && !create) throw err("File not found: " + p, -2146828235);
        needDir(p); const f = F.get(norm(p)); if (f && f.text != null) throw err("Permission denied", -2146828218);
        if (mode == 2) return writer(p, fmt == -1);
        /* append: only touches the file when something is written (the HTA opens for append just to ask "is it open in another program?"; a browser can't tell, so the answer is no) */
        const buf = []; return { Write(t) { buf.push("" + t); }, WriteLine(t) { buf.push((t == null ? "" : t) + "\r\n"); }, WriteBlankLines(n) { for (let i = 0; i < n; i++) buf.push("\r\n"); },
          Close() { if (!buf.length) return; const t = buf.join(""), cur = F.get(norm(p)); let old = new Uint8Array(0);
            if (cur && cur.size) { if (!cur.bytes) throw fetchFor(p, win); old = cur.bytes; }
            const add = fmt == -1 ? enc16(t).subarray(old.length ? 2 : 0) : encAnsi(t), all = new Uint8Array(old.length + add.length); all.set(old); all.set(add, old.length); put(p, all); } };
      },
      CopyFile: (a, b, ow) => { if (wild(a)) { const d = D.get(norm(parentOf(a))); if (!d) throw err("Path not found: " + a, -2146828212); const re = wildRe(a); let n = 0; for (const k of [...d.files]) { const f = F.get(k); if (f && re.test(nameOf(f.path))) { copyOne(f.path, clean(b) + "\\" + nameOf(f.path), ow); n++; } } if (!n) throw err("File not found: " + a, -2146828235); return; } copyOne(a, b, ow); },
      MoveFile: (a, b) => {
        const f = F.get(norm(a)); if (!f) throw err("File not found: " + a, -2146828235); if (f.text != null) throw err("Permission denied", -2146828218);
        if (D.has(norm(b))) b = clean(b) + "\\" + nameOf(a);
        needDir(b); if (F.has(norm(b)) && norm(a) !== norm(b)) throw err("File already exists: " + b, -2146828230);
        const ra = rootOf(a), rb = rootOf(b); dropFile(a); addFile(b, { size: f.size, time: f.time, bytes: f.bytes });
        if (ra && rb && ra === rb && ra.kind === "local") { enqueue("move " + a, [a, b], async () => { const v = await idb("local", "readonly", s => s.get(norm(a))); await localPut(b, v ? v.bytes : new Uint8Array(0)); await localDel(a); }); return; }
        enqueue("move " + a + " -> " + b, [a, b], async () => {
          if (ra.kind === "disk" && rb.kind === "disk") {
            const fh = await fileHandle(a);
            if (ra === rb && typeof fh.move === "function") { try { await fh.move(await dirHandle(parentOf(b), true), nameOf(b)); const t = TIMES[norm(a)]; if (t) { TIMES[norm(b)] = t; delete TIMES[norm(a)]; saveTimes(); } return; } catch (e) { if (e && e.name === "NoModificationAllowedError") throw e; } }
            const data = await srcBytes(a), th = await fileHandle(b, true), w = await th.createWritable(); await w.write(data); await w.close(); await stamp(b, th, f.time);
            await (await dirHandle(parentOf(a))).removeEntry(nameOf(a)); return;
          }
          const data = await srcBytes(a);
          if (rb.kind === "local") await localPut(b, data); else { const th = await fileHandle(b, true), w = await th.createWritable(); await w.write(data); await w.close(); await stamp(b, th, f.time); }
          if (ra.kind === "local") await localDel(a); else await (await dirHandle(parentOf(a))).removeEntry(nameOf(a));
        });
      },
      DeleteFile: p => {
        if (wild(p)) { const d = D.get(norm(parentOf(p))); if (!d) throw err("Path not found", -2146828212); const re = wildRe(p); for (const k of [...d.files]) { const f = F.get(k); if (f && re.test(nameOf(f.path))) fso.DeleteFile(f.path); } return; }
        const f = F.get(norm(p)); if (!f) throw err("File not found: " + p, -2146828235); if (f.text != null) throw err("Permission denied", -2146828218);
        const r = rootOf(p); dropFile(p);
        enqueue("delete " + p, [p], async () => { if (r.kind === "local") return localDel(p); await (await dirHandle(parentOf(p))).removeEntry(nameOf(p)); });
      },
      CopyFolder: (a, b, ow) => {
        if (wild(a)) { const d = D.get(norm(parentOf(a))); if (!d) throw err("Path not found", -2146828212); const re = wildRe(a); for (const k of [...d.dirs]) { const s = D.get(k); if (s && re.test(nameOf(s.path))) fso.CopyFolder(s.path, clean(b) + "\\" + nameOf(s.path), ow); } return; }
        const src = D.get(norm(a)); if (!src) throw err("Path not found: " + a, -2146828212);
        if (!D.has(norm(b))) fso.CreateFolder(b);
        for (const k of [...src.files]) { const f = F.get(k); if (f) copyOne(f.path, clean(b) + "\\" + nameOf(f.path), ow); }
        for (const k of [...src.dirs]) { const s = D.get(k); if (s) fso.CopyFolder(s.path, clean(b) + "\\" + nameOf(s.path), ow); }
      },
      MoveFolder: (a, b) => { fso.CopyFolder(a, b, false); fso.DeleteFolder(a); },
      DeleteFolder: p => {
        if (wild(p)) { const d = D.get(norm(parentOf(p))); if (!d) throw err("Path not found", -2146828212); const re = wildRe(p); for (const k of [...d.dirs]) { const s = D.get(k); if (s && re.test(nameOf(s.path))) fso.DeleteFolder(s.path); } return; }
        const d = D.get(norm(p)); if (!d) throw err("Path not found: " + p, -2146828212); const r = rootOf(p); if (!r || r.kind === "bundle" || r.n === norm(p)) throw err("Permission denied", -2146828218);
        const locals = [...F.keys()].filter(k => k.startsWith(norm(p) + "\\")); dropDir(p);
        enqueue("delete folder " + p, [p], async () => { if (r.kind === "local") { for (const k of locals) await localDel(k); return; } await (await dirHandle(parentOf(p))).removeEntry(nameOf(p), { recursive: true }); });
      }
    };
    return fso;
  }

  /* ---------------- WScript.Shell: the environment only (Safe Edition: Run / Exec / registry are not there) ---------------- */
  const ENV = { username: "User" };
  const wsh = {
    ExpandEnvironmentStrings: s => ("" + s).replace(/%([^%]+)%/g, (m, k) => {
      const u = ENV.username, h = "C:\\Users\\" + u;
      const map = { username: u, userprofile: h, appdata: h + "\\AppData\\Roaming", localappdata: h + "\\AppData\\Local", temp: h + "\\AppData\\Local\\Temp", tmp: h + "\\AppData\\Local\\Temp", windir: "C:\\Windows", programfiles: "C:\\Program Files", "programfiles(x86)": "C:\\Program Files (x86)", computername: "PC", userdomain: "" };
      const v = map[k.toLowerCase()]; return v == null ? m : v; }),
    SpecialFolders: () => wsh.ExpandEnvironmentStrings("%USERPROFILE%\\Desktop"),
    Popup: (t) => { alert(t); return 1; }
  };

  /* ---------------- ADODB.Stream (UTF-8 text and binary) + Microsoft.XMLDOM (base64 -> bytes) ---------------- */
  function makeStream(win) {
    let buf = new Uint8Array(0), len = 0;
    const grow = n => { if (n > buf.length) { const b = new Uint8Array(Math.max(n, buf.length * 2, 256)); b.set(buf.subarray(0, len)); buf = b; } };
    const s = { Type: 2, Charset: "unicode", Position: 0, Open() { len = 0; s.Position = 0; }, Close() { },
      get Size() { return len; }, get EOS() { return s.Position >= len; },
      WriteText(t) { let b = utf8("" + t); if (/utf-?8/i.test(s.Charset) && len === 0) { const x = new Uint8Array(b.length + 3); x.set([239, 187, 191]); x.set(b, 3); b = x; } else if (!/utf-?8/i.test(s.Charset)) b = enc16("" + t).subarray(len === 0 ? 0 : 2); s.Write(b); },
      Write(bytes) { bytes = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes || []); grow(s.Position + bytes.length); buf.set(bytes, s.Position); s.Position += bytes.length; len = Math.max(len, s.Position); },
      ReadText() { const b = buf.subarray(s.Position, len); s.Position = len; return /utf-?8/i.test(s.Charset) ? fromUtf8(b).replace(/^\uFEFF/, "\uFEFF") : dec16(b); },
      Read(n) { const e = n == null || n < 0 ? len : Math.min(len, s.Position + n), b = buf.slice(s.Position, e); s.Position = e; return b; },
      CopyTo(other, n) { other.Write(s.Read(n)); },
      SetEOS() { len = s.Position; },
      LoadFromFile(p) { const b = bytesOf(p, win); len = 0; s.Position = 0; s.Write(b); s.Position = 0; },
      SaveToFile(p, opt) { if (opt != 2 && W.__ltFso.FileExists(p)) throw err("Write to file failed.", -2146825284); W.__ltFso.__put(p, buf.slice(0, len)); } };
    return s;
  }
  function makeXmlDom() { return { createElement() { const el = { dataType: "", _t: "" }; Object.defineProperty(el, "text", { get() { return el._t; }, set(v) { el._t = v; } });
    Object.defineProperty(el, "nodeTypedValue", { get() { const bin = atob(("" + el._t).replace(/\s/g, "")), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; } }); return el; } }; }

  /* ---------------- Excel.Application: the Excel stand-in in xl.js. A .xlsx is read (all of it, in the background) when it is picked or
     first asked for; Workbooks.Open then answers at once from that copy. Saving writes a real, styled .xlsx through the write queue. ---------------- */
  const XL = new Map();   // norm path -> { size, time, book (read model) | error }
  async function xlPrepare(p) {
    if (!/\.xls[xmb]?$/i.test(p)) return;
    const f = await loadBytes(p); if (!f) return;
    const c = XL.get(norm(p)); if (c && c.size === f.size && c.time === f.time) return;
    if (/\.(xls|xlsb)$/i.test(p)) { XL.set(norm(p), { size: f.size, time: f.time, error: W.__ltXl.OLD_MSG }); return; }
    const bytes = f.text != null ? utf8(f.text) : f.bytes;
    try { XL.set(norm(p), { size: f.size, time: f.time, book: await W.__ltXl.readBook(bytes) }); }
    catch (e) { XL.set(norm(p), { size: f.size, time: f.time, error: (e && e.message) || "This Excel file can't be read." }); }
  }
  function makeExcel(win) {
    return W.__ltXl.app({
      bytes: p => bytesOf(p, win),
      save: (p, bytes, book) => { W.__ltFso.__put(p, bytes); const f = F.get(norm(p)); if (book && f && /\.xls[xm]$/i.test(p)) XL.set(norm(p), { size: f.size, time: f.time, book: W.__ltXl.snap(book) }); },
      open: p => { const n = norm(p); if (!F.has(n)) throw err("Excel can't find '" + p + "'. Check the name and where it is.", -2146827284);
        const c = XL.get(n), f = F.get(n);
        if (!c || c.size !== f.size || c.time !== f.time) throw fetchFor(p, win, xlPrepare);
        if (c.error) throw err(c.error, -2146827284); return c.book; } });
  }

  /* ================= what a browser can't do: every stand-in, in one place =================
     - Outlook draft (LT.mail)        -> the text is copied, and the mail program opens with To + Subject (mailto:)
     - open a dwg / rvt / Office file -> the path is copied + a toast "paste it in Explorer"
     - open a folder / show in folder -> the path is copied + a toast
     - open a PDF, picture or text    -> a new Edge tab
     - web links                      -> a new Edge tab, only right after a click by the user (2026.12.117); otherwise copied
     - Recycle Bin (Bulk Files Undo)  -> moved to "_Deleted\<date>" next to the file, logged there, with Undo in the toast
     - file dates                     -> Edge can't set them: on disk a copy gets today's date; the toolbox remembers the
                                         original date, so its "same file" checks still work
     - free disk space                -> unknown: the answer is "plenty" so nothing is blocked
     ========================================================================================= */
  /* ---------------- the HTA engine (.89): jobs Edge can't do, handed to the HTA when Lew has it open with Settings > HTA engine on ----------------
     Edge writes engine\requests\<id>.json in the data folder; the HTA checks it, asks Lew, does it and answers in engine\done\<id>.json.
     Only open / explore / mail. If the HTA isn't running (engine\alive.json older than 15 s), Edge does what it did before (copies the path). */
  const ENG = { on: false, at: 0, ask: true, pill: null };
  const engDir = sub => DATA ? DATA + "\\engine" + (sub ? "\\" + sub : "") : "";
  async function engRead(p) { const f = await (await fileHandle(p)).getFile(); return (await f.text()).replace(/^\ufeff/, ""); }
  async function engPoll() {
    let on = false;
    try { const a = JSON.parse(await engRead(engDir() + "\\alive.json")); on = Date.now() - (+a.at || 0) < 15000; ENG.ask = a.ask !== false; } catch (e) { }
    ENG.on = on; ENG.at = Date.now();
    if (!ENG.pill && document.body) { ENG.pill = document.createElement("div"); ENG.pill.id = "ltEngine"; ENG.pill.style.cssText = "position:fixed;left:12px;bottom:10px;z-index:9999;font:12px Segoe UI,sans-serif;padding:3px 10px;border-radius:12px;pointer-events:none;opacity:.85"; document.body.appendChild(ENG.pill); }
    if (ENG.pill) { ENG.pill.textContent = on ? "\u2699 HTA engine on" : "\u2699 HTA engine off"; ENG.pill.style.background = on ? "#1f7a55" : "#555"; ENG.pill.style.color = "#fff"; ENG.pill.title = on ? "Drawings, folders and Outlook drafts go to the HTA" : "Open the HTA and tick Settings > HTA engine to open drawings from here"; }
    return on;
  }
  async function engSend(job, fallback) {
    if (!ENG.on || Date.now() - ENG.at > 4000) await engPoll();   /* "off" is never trusted from memory: switching the HTA on works at once */
    if (!ENG.on) { fallback(); return; }
    const id = (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).replace(/[^a-z0-9]/g, "");
    job.id = id; job.at = Date.now(); job.from = "edge";
    try { const w = await (await fileHandle(engDir("requests") + "\\" + id + ".json", true)).createWritable(); await w.write(JSON.stringify(job)); await w.close(); }
    catch (e) { fallback(); return; }
    ui.toast(ENG.ask ? "Sent to the HTA - click OK there (it flashes in the taskbar)" : "Sent to the HTA\u2026");
    const done = engDir("done") + "\\" + id + ".json", t0 = Date.now();
    while (Date.now() - t0 < 60000) {
      await new Promise(r => setTimeout(r, 700));
      let res = null; try { res = JSON.parse(await engRead(done)); } catch (e) { continue; }
      try { await (await dirHandle(engDir("done"))).removeEntry(id + ".json"); } catch (e) { }
      FB.last = { kind: "engine", job, res }; ui.toast((res.ok ? "\u2714 HTA: " : "HTA: ") + res.msg); return;
    }
    FB.last = { kind: "engine-timeout", job }; fallback(); ui.toast("The HTA didn't answer in a minute - path copied instead");
  }
  setInterval(() => { if (DATA) engPoll(); }, 5000);
  setInterval(() => { if (OPENED) watchData(); }, 2500);
  W.__ltEngine = ENG;

  const VIEW = /\.(pdf|png|jpe?g|gif|bmp|svg|txt|csv|html?|json|log)$/i;
  const MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", svg: "image/svg+xml", txt: "text/plain", csv: "text/plain", log: "text/plain", json: "text/plain", htm: "text/html", html: "text/html" };
  const FB = {
    async open(p) {
      p = ("" + p).trim(); if (!/^(https?:|mailto:|www\.)/i.test(p)) p = clean(p);
      if (/^mailto:/i.test(p)) { FB.mailto(p); return; }
      if (/^(https?:|www\.)/i.test(p)) { FB.web(p); return; }
      if (D.has(norm(p))) { FB.explore(p); return; }
      if (F.has(norm(p)) && VIEW.test(p)) { const f = await loadBytes(p); const b = f.text != null ? utf8(f.text) : f.bytes; const u = URL.createObjectURL(new Blob([b], { type: MIME[p.split(".").pop().toLowerCase()] || "application/octet-stream" })); W.open(u, "_blank"); setTimeout(() => URL.revokeObjectURL(u), 60000); FB.last = { kind: "tab", path: p }; return; }
      return engSend({ kind: "open", path: p }, () => { copy(p); FB.last = { kind: "copied", path: p }; ui.toast("Edge can't open this kind of file. Path copied - paste it in Explorer: " + nameOf(p)); });
    },
    /* a web link: always its own tab, that tab gets no hold on the toolbox (noopener). Never by itself: without a fresh click it is only copied */
    web(p) {
      let u = null; try { u = new URL(/^www\./i.test(p) ? "https://" + p : p); } catch (e) { }
      const A = W.navigator.userActivation;
      if (!u || !/^https?:$/.test(u.protocol) || (A && !A.isActive)) { copy(p); FB.last = { kind: "copied", path: p }; ui.toast("Link copied - paste it in a new tab: " + p); return; }
      const a = document.createElement("a"); a.href = u.href; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove(); FB.last = { kind: "web", url: u.href }; ui.toast("Opened in a new tab: " + u.host);
    },
    explore(p) { p = clean(p); return engSend({ kind: "explore", path: p }, () => { copy(p); FB.last = { kind: "copied", path: p }; ui.toast((D.has(norm(p)) ? "Folder" : "File") + " path copied - paste it in Explorer's address bar: " + p); }); },
    mailto(url) { const a = document.createElement("a"); a.href = url; a.style.display = "none"; document.body.appendChild(a); try { a.click(); } catch (e) { } a.remove(); FB.last = { kind: "mailto", url }; },
    mail(to, subject, body) {
      engSend({ kind: "mail", to: to || "", subject: subject || "", body: body || "" }, () => FB.mailOld(to, subject, body)); return true;
    },
    mailOld(to, subject, body) {
      copy((subject ? subject + "\r\n\r\n" : "") + (body || ""));
      FB.mailto("mailto:" + encodeURIComponent(to || "").replace(/%40/g, "@").replace(/%3B/g, ";") + "?subject=" + encodeURIComponent(subject || ""));
      ui.toast("The email text is copied - your mail program opens: paste it in (Ctrl+V), check it and press Send");
      return true;
    },
    /* the Recycle Bin: the file goes to _Deleted\<date> in its own folder (never over another file), logged, Undo in the toast */
    DELETED: [],
    recycle(p) {
      const fso = W.__ltFso; p = clean(p); if (!F.has(norm(p))) throw err("File not found: " + p, -2146828235);
      const d = new Date(), day = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      let dir = parentOf(p) + "\\_Deleted\\" + day, to = dir + "\\" + nameOf(p);
      if (F.has(norm(to))) { dir = dir + " " + ("0" + d.getHours()).slice(-2) + ("0" + d.getMinutes()).slice(-2) + ("0" + d.getSeconds()).slice(-2); to = dir + "\\" + nameOf(p); }
      if (F.has(norm(to))) throw err("File already exists: " + to, -2146828230);
      for (const x of [parentOf(p) + "\\_Deleted", dir]) if (!D.has(norm(x))) fso.CreateFolder(x);
      fso.MoveFile(p, to);
      const log = dir + "\\_deleted-log.csv", f = F.get(norm(log)), line = '"' + d.toISOString() + '","' + p.replace(/"/g, '""') + '","' + to.replace(/"/g, '""') + '"\r\n';
      if (f && f.bytes) { const add = encAnsi(line), all = new Uint8Array(f.bytes.length + add.length); all.set(f.bytes); all.set(add, f.bytes.length); fso.__put(log, all); }
      else if (!f) fso.__put(log, encAnsi('"When","Was","Now in"\r\n' + line));
      const rec = { from: p, to, at: Date.now() }; FB.DELETED.push(rec);
      ui.toast("Not in the Recycle Bin (Edge can't reach it): moved to " + parentOf(to).substring(parentOf(p).length + 1) + " next to the file", { label: "Undo", fn: () => FB.undelete() });
      return true;
    },
    /* puts back the files of the last few seconds' deletes (one Bulk Files Undo = one batch); a file that is back meanwhile is kept */
    undelete() {
      const fso = W.__ltFso, last = FB.DELETED.length ? FB.DELETED[FB.DELETED.length - 1].at : 0, batch = FB.DELETED.filter(r => last - r.at < 10000 && !r.back);
      let n = 0; const kept = [];
      for (const r of batch) { if (!F.has(norm(r.to))) { kept.push(nameOf(r.to) + " (not in _Deleted any more)"); continue; } if (F.has(norm(r.from))) { kept.push(nameOf(r.from) + " (a file with that name is back)"); continue; } fso.MoveFile(r.to, r.from); r.back = true; n++; }
      ui.toast(n + " file(s) put back" + (kept.length ? " - kept: " + kept.join(", ") : ""));
      return n;
    },
    space: () => ({ FreeSpace: 1e12, AvailableSpace: 1e12, TotalSize: 2e12, IsReady: true })
  };
  const openFile = p => FB.open(p);
  /* the clipboard: the browser's own copy (needs the page in front); if it says no, the old way through a hidden text box */
  function copy(t) { W.__clip = t; const old = () => { try { const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove(); } catch (e) { } };
    try { const p = navigator.clipboard && navigator.clipboard.writeText(t); if (p && p.catch) p.catch(old); else if (!p) old(); } catch (e) { old(); } }
  /* ---------------- pictures and links to files on disk ----------------
     The HTA shows pictures straight from disk (<img src="file:///P:/...">). Inside Edge the pages can't load file:/// themselves,
     so every file:/// picture is served by the bridge from the folders Lew gave it (a blob: address). A picture not read yet shows
     blank for a moment and appears when its bytes are in. A link to a file (<a href="file:///...">) opens like LT.open. */
  const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==";
  const URLS = new Map(), WINS = new Set();
  function pathOfUrl(u) { const m = /^file:(\/*)(.*)$/i.exec(("" + u).trim()); if (!m) return null; let s = m[2]; try { s = decodeURIComponent(s); } catch (e) { }
    s = s.replace(/[?#].*$/, "").replace(/\//g, "\\"); return m[1].length === 2 ? "\\\\" + s : s; }
  function blobFor(p) { const n = norm(p), f = F.get(n); if (!f) return null; const key = f.size + ":" + f.time, c = URLS.get(n); if (c && c.key === key) return c.url;
    if (!f.bytes && f.text == null) return undefined;
    const b = f.text != null ? utf8(f.text) : f.bytes, u = URL.createObjectURL(new Blob([b], { type: MIME[p.split(".").pop().toLowerCase()] || "application/octet-stream" }));
    if (c) URL.revokeObjectURL(c.url); URLS.set(n, { key, url: u }); return u; }
  /* the address to really load for a picture; "" = keep the page's own (not a file:/// one) */
  function picSrc(u) { const p = pathOfUrl(u); if (!p) return ""; const b = blobFor(p); if (b) return b;
    if (b === null) { const r = rootOf(p); return r && r.kind !== "bundle" ? BLANK : ""; }   // not on disk in a folder the toolbox may use: blank (the page says "not found" itself)
    loadBytes(p).then(() => picsIn(p), () => { }); return BLANK; }
  function picsIn(p) { const n = norm(p); for (const w of [...WINS]) { let alive = false; try { alive = !!(w.document && (w === W || w.frameElement && w.frameElement.isConnected)); } catch (e) { }
      if (!alive) { WINS.delete(w); continue; }
      for (const im of w.document.querySelectorAll("img[data-ltsrc]")) { const q = pathOfUrl(im.getAttribute("data-ltsrc")); if (q && norm(q) === n) { const b = blobFor(q); if (b) { if (im.__ltSet) im.__ltSet(b); else im.src = b; im.removeAttribute("data-ltsrc"); } } } } }
  const FILEIMG = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])(file:[^"']*)\2/gi, IFR = /(<iframe\b[^>]*?\s)src(\s*=\s*)(["'])([^"']*)\3/gi;
  /* HTML the pages write: file:/// pictures -> the bridge's copy; <iframe src="tabs/x.html"> -> the bundled page (no load from file:/// first) */
  function htmlPics(h, rel) { if (typeof h !== "string") return h;
    if (h.indexOf("file:") >= 0) h = h.replace(FILEIMG, (m, pre, q, u) => { const raw = u.replace(/&amp;/g, "&"), s = picSrc(raw); if (!s) return m; return pre + q + s + q + (s === BLANK ? " data-ltsrc=" + q + u + q : ""); });
    if (rel != null && /<iframe/i.test(h)) h = h.replace(IFR, (m, pre, eq, q, u) => BUNDLE && BUNDLE[resolve(rel, u.replace(/&amp;/g, "&"))] != null ? pre + "data-ltifr" + eq + q + u + q : m);
    return h; }
  /* The hooks go on the prototypes the page's nodes really use. Edge can give a frame's parsed nodes the prototypes of another
     realm than its window's (seen with srcdoc frames), so each node's own prototype chain is hooked too, once (DONE). */
  const DONE = new WeakSet();
  const protoWith = (o, k) => { for (let p = o && Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) if (Object.prototype.hasOwnProperty.call(p, k)) return p; return null; };
  function hookProto(p, kind, win, rel, fix) {
    if (!p || DONE.has(p)) return; DONE.add(p);
    if (kind === "img") { const sd = Object.getOwnPropertyDescriptor(p, "src");
      Object.defineProperty(p, "__ltSet", { value: function (v) { sd.set.call(this, v); }, configurable: true });
      Object.defineProperty(p, "src", { configurable: true, enumerable: true, get() { return sd.get.call(this); },
        set(v) { const s = picSrc(v); if (s === BLANK) this.setAttribute("data-ltsrc", v); else this.removeAttribute("data-ltsrc"); sd.set.call(this, s || v); } }); return; }
    if (kind === "ifr") { const fd = Object.getOwnPropertyDescriptor(p, "src");   /* a frame's page: straight from the bundle (the browser never tries file:///C:/.../tabs/x.html) */
      Object.defineProperty(p, "src", { configurable: true, enumerable: true,
        get() { const s = this.getAttribute("data-ltifr"); return s ? new win.URL(s, win.__ltHref).href : fd.get.call(this); },
        set(v) { if (BUNDLE && BUNDLE[resolve(rel, "" + v)] != null) { this.setAttribute("data-ltifr", "" + v); fix(this); } else fd.set.call(this, v); } }); return; }
    /* Element: HTML written by the page, and setAttribute("src") */
    const sa = p.setAttribute; p.setAttribute = function (k, v) { if (/^src$/i.test(k) && /^(IMG|IFRAME)$/.test(this.tagName)) { hookNode(this, win, rel, fix); this.src = v; return; } return sa.call(this, k, v); };
    for (const k of ["innerHTML", "outerHTML"]) { const d = Object.getOwnPropertyDescriptor(p, k); if (d) Object.defineProperty(p, k, { configurable: true, enumerable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, htmlPics(v, rel)); } }); }
    const ia = p.insertAdjacentHTML; if (ia) p.insertAdjacentHTML = function (w, h) { return ia.call(this, w, htmlPics(h, rel)); };
  }
  function hookNode(n, win, rel, fix) { if (!n || n.nodeType !== 1) return; hookProto(protoWith(n, "innerHTML"), "el", win, rel, fix);
    if (n.tagName === "IMG") hookProto(protoWith(n, "src"), "img", win, rel, fix); else if (n.tagName === "IFRAME") hookProto(protoWith(n, "src"), "ifr", win, rel, fix); }
  function picHooks(win, rel, fix) {
    WINS.add(win);
    hookProto(win.HTMLImageElement.prototype, "img", win, rel, fix); hookProto(win.HTMLIFrameElement.prototype, "ifr", win, rel, fix); hookProto(win.Element.prototype, "el", win, rel, fix);
    hookNode(win.document.documentElement, win, rel, fix);
    const dw = win.document.write; win.document.write = function () { return dw.apply(this, [...arguments].map(x => htmlPics(x, rel))); };
    /* a link to a file: opened by the bridge (Edge can't follow file:/// links from here) */
    win.document.addEventListener("click", e => { const a = e.target && e.target.closest && e.target.closest("a[href]"); if (!a) return; const p = pathOfUrl(a.getAttribute("href")); if (!p) return; e.preventDefault(); FB.open(p); }, true);
  }
  function makeShell(win) { return {
    BrowseForFolder: (h, title) => { const p = pickSync(win, title || "Pick a folder", "folder"); return p ? { Self: { Path: p } } : null; },
    ShellExecute: (p, args) => { if (/explorer(\.exe)?$/i.test("" + p)) { const m = /\/select,"?([^"]+)"?/i.exec(args || ""); FB.explore(m ? m[1] : ""); return; } FB.open("" + p); },
    Explore: p => FB.explore("" + p), Open: p => FB.open("" + p),
    NameSpace: n => n == 10 ? { MoveHere: (p) => FB.recycle("" + p) } : null
  }; }

  /* ---------------- pickers ---------------- */
  /* the HTA's pages ask with LT.pickFolderCb (the answer comes when Lew has picked). Old-style LT.pickFolder (synchronous) is kept as a
     safety net: the first call opens the picker and returns null; when Lew picks, the click that asked is played again and answers at once. */
  let ANSWER = null;
  function pickSync(win, title, mode) {
    if (ANSWER && ANSWER.title === title && Date.now() - ANSWER.at < 30000) { const p = ANSWER.path; ANSWER = null; return p; }
    const ev = win.event, tgt = ev && ev.target, type = ev && ev.type;
    pick(title, mode).then(p => { if (!p) return; ANSWER = { title, path: p, at: Date.now() };
      if (tgt && tgt.isConnected && /^(click|change|dblclick|keydown)$/.test(type || "")) replay(win, tgt, type);
      else ui.toast("Picked " + p + " - click the same button again to use it"); });
    return null;
  }
  async function pick(title, mode, start) { const p = await ui.picker(title, mode, start); if (!p) return null;
    if (mode === "folder") await scanTree(p); else { await loadBytes(p); if (/\.xls[xmb]?$/i.test(p)) await xlPrepare(p); }
    return p; }
  /* a picked folder is read again (names, sizes, dates) and its small text files (json, csv, txt) are read in full, so the page can use them at once */
  async function scanTree(p) { const d = D.get(norm(p)); if (!d || !d.root || d.root.kind !== "disk") return; const prog = { files: 0, dirs: 0, load: [], t0: Date.now(), want: (fp, size) => size < 2e6 && /\.(json|csv|txt|xml|ini)$/i.test(fp) }; stopScan = false; W.__ltStopScan = false; ui.busy(true, "Reading the folder...");
    try { await scanDisk(d.root, d.path, prog); for (const f of prog.load.slice(0, 400)) await loadBytes(f).catch(() => { }); } finally { ui.busy(false); } }

  /* ---------------- each page (top frame, the shell, every tab and view) ---------------- */
  let BUNDLE = null, APPURL = "", APP = "";
  function install(win, rel) {
    win.__ltHref = APPURL + rel; win.addEventListener("load", () => { win.__ltLoaded = Date.now(); });
    const fso = makeFso(win); fso.__put = (p, b) => { const ex = F.get(norm(p)); if (ex && ex.text != null) throw err("Permission denied", -2146828218); if (!D.has(norm(parentOf(p)))) throw err("Path not found: " + parentOf(p), -2146828212); addFile(p, { size: b.length, time: Date.now(), bytes: b }); diskWrite(p, b); };
    if (!W.__ltFso) W.__ltFso = fso;
    win.ActiveXObject = function (name) {
      name = "" + name;
      if (/FileSystemObject/i.test(name)) return fso;
      if (/^WScript\.Shell$/i.test(name)) return wsh;
      if (/^Shell\.Application$/i.test(name)) return makeShell(win);
      if (/^ADODB\.Stream$/i.test(name)) return makeStream(win);
      if (/XMLDOM|DOMDocument/i.test(name)) return makeXmlDom();
      if (/^Excel\.Application$/i.test(name)) return makeExcel(win);
      throw err("Automation server can't create object: " + name + " (not available in Edge)", -2146827859);   // Outlook, WIA, Word...
    };
    win.Enumerator = function (c) { let i = 0; const a = c ? Array.from(c) : []; this.atEnd = () => i >= a.length; this.moveNext = () => { i++; }; this.item = () => a[i]; this.moveFirst = () => { i = 0; }; };
    win.VBArray = function (a) { const d = (a && a.__dims) || [(a || []).length]; this.toArray = () => win.Array.from(a || []); this.ubound = i => (d[(i || 1) - 1] || 1) - (d.length > 1 ? 0 : 1); this.lbound = () => (d.length > 1 ? 1 : 0); this.dimensions = () => d.length; this.getItem = (i, j) => (d.length > 1 ? a[(j - 1) * d[0] + (i - 1)] : a[i]); };
    win.clipboardData = { setData: (k, t) => { copy("" + t); return true; }, getData: () => W.__clip || "" };
    /* <iframe src="tabs/x.html"> -> the bundled page (srcdoc keeps it the same origin, like the HTA) */
    const fix = f => { const src = f.getAttribute("data-ltifr") || f.getAttribute("src"); if (!src || f.__ltSrc === src) return; const r = resolve(rel, src); if (BUNDLE[r] == null) return; f.__ltSrc = src; f.__ltRel = r; f.srcdoc = page(r); }; win.__ltFix = fix; win.__ltRebuild = f => { f.__ltFixed = 0; return rebuild(f); };
    picHooks(win, rel, fix);
    const mo = new win.MutationObserver(ms => { for (const m of ms) { if (m.type === "attributes") fix(m.target); else for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; hookNode(n, win, rel, fix);
      if (n.tagName === "IFRAME") fix(n); else if (n.querySelectorAll) { n.querySelectorAll("img,iframe").forEach(x => hookNode(x, win, rel, fix)); n.querySelectorAll("iframe[src],iframe[data-ltifr]").forEach(fix); } } } });
    mo.observe(win.document, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "data-ltifr"] });
    win.addEventListener("DOMContentLoaded", () => win.document.querySelectorAll("iframe[src],iframe[data-ltifr]").forEach(fix));
  }
  function afterCore(win) {   // the HTA's own pickers -> the bridge's
    const L = win.LT; if (!L) return;
    L.web = true;   // the toolbox runs in Edge (the HTA pages only look at this where Edge needs another way)
    L.pickFolder = (title) => pickSync(win, title || "Pick a folder", "folder");
    /* the answer is handed over on its own turn, so an error in the page shows like any click error */
    L.pickFolderCb = (title, fn, start) => { pick(title || "Pick a folder", "folder", start).then(p => win.setTimeout(() => fn(p || null), 0), e => { ui.toast("Couldn't read that folder: " + (e && (e.message || e.name))); win.setTimeout(() => fn(null), 0); }); };
    L.readTextCb = (p, fn) => { const say = (t, w) => win.setTimeout(() => fn(t, w), 0); if (!F.get(norm(p))) return say(null, "The file is not there any more"); const had = !!F.get(norm(p)).bytes; loadBytes(p).then(f => { const g = F.get(norm(p)); if (g && g !== f) { if (!g.bytes) g.bytes = f.bytes; f = g; } /* the folder was looked through again meanwhile: a new entry for the same file */ let t = null, w = ""; try { t = L.readText(p); } catch (e) { w = e.message; } const r = rootOf(p); if (!had && r && r.kind === "disk") f.bytes = null; say(t, w); }, e => { const f = F.get(norm(p)); if (f) f.loading = null; say(null, (e && e.message) || "" + e); }); };   /* not kept in memory afterwards: these files can be big */
    L.pickFile = cb => { pick("Pick a file", "file").then(p => { if (p) win.setTimeout(() => cb(p), 0); }); };
    L.mail = FB.mail;
  }
  function resolve(fromRel, src) { const base = fromRel.split("/"); base.pop(); for (const part of decodeURI(src.replace(/[?#].*$/, "")).split("/")) { if (part === "..") base.pop(); else if (part && part !== ".") base.push(part); } return base.join("/"); }
  function page(rel) {
    let t = BUNDLE[rel];
    t = t.replace(/<script\s+src="([^"]+)"\s*><\/script>/gi, (m, s) => { const r = resolve(rel, s); if (BUNDLE[r] == null) return m;
      return "<script>" + BUNDLE[r].replace(/<\/script/gi, "<\\/script") + "\n<\/script>" + (/core\/lt-core\.js$/.test(r) ? "<script>top.__ltBridge.afterCore(window)<\/script>" : ""); });
    t = t.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/gi, (m, s) => { const r = resolve(rel, s); return BUNDLE[r] == null ? m : "<style>" + BUNDLE[r] + "</style>"; });
    t = t.replace(IFR, (m, pre, eq, q, u) => BUNDLE[resolve(rel, u.replace(/&amp;/g, "&"))] != null ? pre + "data-ltifr" + eq + q + u + q : m);   /* frames in the page itself: no file:/// load first */
    const pre = "<script>top.__ltBridge.install(window," + JSON.stringify(rel) + ")<\/script>";
    return /<head[^>]*>/i.test(t) ? t.replace(/<head[^>]*>/i, h => h + pre) : pre + t;
  }

  /* ---------------- the screen around the toolbox: start, picker, still working, saving ---------------- */
  const ui = (() => {
    const $ = id => document.getElementById(id);
    let toastT = 0;
    function toast(m, act) { const t = $("bxToast"); t.textContent = m; if (act) { const b = document.createElement("button"); b.className = "bxb"; b.id = "bxToastAct"; b.textContent = act.label; b.onclick = () => { t.style.display = "none"; act.fn(); }; t.appendChild(b); }
      t.style.display = "block"; clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = "none"; }, act ? 12000 : 5000); }
    /* "Reading <file>..." while a file a page asked for is fetched */
    function reading(name) { const r = $("bxRead"); if (!r) return; if (name) { r.querySelector("span").textContent = name; r.style.display = "flex"; } else if (!WAIT.size) r.style.display = "none"; }
    function saving() { const s = $("bxSave"), e = $("bxErr"); if (!s) return;
      const n = Q.length; s.style.display = n && !qErr ? "flex" : "none"; s.querySelector("b").textContent = n;
      if (qErr) { e.style.display = "block"; e.querySelector("span").textContent = "Couldn't save: " + qErr.job.label + " - " + (qErr.e && (qErr.e.message || qErr.e.name) || qErr.e) + ". Nothing after it was saved yet (" + n + " waiting)."; }
      else if (leftOut.length) { e.style.display = "block"; e.querySelector("span").textContent = leftOut.length + " file(s) left out, everything else was saved: " + leftOut.slice(0, 3).map(nameOf).join(", ") + (leftOut.length > 3 ? "..." : "") + ". Edge didn't take the name, or you skipped it. The original is untouched."; }
      else e.style.display = "none";
      $("bxRetry").textContent = qErr ? "Try again" : "OK"; $("bxSkip").style.display = qErr && !qErr.job.paths.some(isData) ? "" : "none"; }
    function busy(on, title) { const b = $("bxBusy"); b.style.display = on ? "block" : "none"; if (on) { b.querySelector("h4").textContent = title; b.querySelector(".bm").textContent = ""; b.querySelector(".bp").textContent = ""; } }
    function busyMsg(prog, where) { const b = $("bxBusy"); if (b.style.display !== "block") return; b.querySelector(".bm").textContent = prog.files + " files, " + prog.dirs + " folders read - " + Math.round((Date.now() - prog.t0) / 1000) + " s"; b.querySelector(".bp").textContent = where; }
    /* the picker: a tree of the folders the toolbox may use, read from memory (rows pick like My sets: click = pick, double-click = open) */
    function picker(title, mode, start) { return new Promise(res => {
      const box = $("bxPick"), tree = $("bxTree"), path = $("bxPath"); let cur = null;
      box.querySelector("h3").textContent = title; box.dataset.mode = mode; path.value = ""; box.style.display = "flex";
      const row = (p, isDir, depth) => { const n = norm(p); return '<div class="pr' + (isDir ? " d" : " f") + '" data-p="' + esc(p) + '" style="padding-left:' + (10 + depth * 18) + 'px"><span class="tw">' + (isDir ? "&#9656;" : "") + "</span>" + esc(depth === 0 ? p : nameOf(p)) + "</div>" + (isDir ? '<div class="kids" data-k="' + esc(n) + '"></div>' : ""); };
      const kidsHtml = (p, depth) => { const d = D.get(norm(p)); if (!d) return ""; const ds = [...d.dirs].map(k => D.get(k)).filter(Boolean).map(x => x.path).sort((a, b) => a.localeCompare(b));
        const fs = mode === "file" ? [...d.files].map(k => F.get(k)).filter(Boolean).map(x => x.path).sort((a, b) => a.localeCompare(b)) : [];
        return ds.map(x => row(x, true, depth)).join("") + fs.map(x => row(x, false, depth)).join(""); };
      const draw = () => { tree.innerHTML = ROOTS.filter(r => r.kind === "disk").map(r => row(r.path, true, 0)).join("") || '<div class="muted">No folders yet. Add one below.</div>'; };
      const toggle = el => { const k = el.nextElementSibling; if (!k || !k.classList.contains("kids")) return; const open = !el.classList.contains("open"); el.classList.toggle("open", open); if (open && !k.dataset.done) { const depth = (parseInt(el.style.paddingLeft) - 10) / 18 + 1; k.innerHTML = kidsHtml(el.dataset.p, depth); k.dataset.done = 1; } k.style.display = open ? "block" : "none"; };
      const choose = el => { if (cur) cur.classList.remove("on"); cur = el; el.classList.add("on"); path.value = el.dataset.p; $("bxHow").style.display = "none"; $("bxAdd").classList.remove("pri"); $("bxOk").classList.add("pri"); $("bxAdd").textContent = "Add a folder to the toolbox..."; };
      const done = p => { box.style.display = "none"; tree.onclick = tree.ondblclick = $("bxOk").onclick = $("bxCancel").onclick = $("bxAdd").onclick = box.onkeydown = path.oninput = null; res(p); };
      draw();
      /* start: open the tree down to that folder and pick it */
      const reveal = start => { if (!start || !D.has(norm(start))) return; const chain = []; for (let q = D.get(norm(start)).path; q; q = parentOf(q)) { chain.unshift(q); if (ROOTS.some(r => r.kind === "disk" && r.n === norm(q))) break; }
        for (const q of chain) { const el = tree.querySelector('.pr[data-p="' + CSS.escape(q) + '"]'); if (!el) break; if (q === chain[chain.length - 1]) { choose(el); el.scrollIntoView({ block: "nearest" }); } else if (!el.classList.contains("open")) toggle(el); } }; reveal(start);
      tree.onclick = e => { const el = e.target.closest(".pr"); if (!el) return; if (e.target.classList.contains("tw")) { toggle(el); return; } choose(el); };
      tree.ondblclick = e => { const el = e.target.closest(".pr"); if (!el) return; if (el.classList.contains("d")) toggle(el); else if (mode === "file") done(el.dataset.p); };
      const ok = () => { const p = clean(path.value.trim()); if (!p) return; const want = mode === "folder" ? D.has(norm(p)) : F.has(norm(p));
        if (!want && typed()) { add(); return; } if (!want) { toast(mode === "folder" ? "That folder isn't in a folder the toolbox may use. Add it first." : "Pick a file in the list."); return; } done((mode === "folder" ? D.get(norm(p)) : F.get(norm(p))).path); };
      $("bxOk").onclick = ok; $("bxCancel").onclick = () => done(null);
      box.onkeydown = e => { if (e.key === "Escape") done(null); else if (e.key === "Enter") ok(); };
      /* a path typed or pasted here that the toolbox doesn't know yet goes along: copied for the Windows window, and not asked again afterwards */
      const typed = () => { let v = fullPath(path.value); if (v && mode === "file" && !F.has(norm(v)) && !D.has(norm(v)) && /\.[a-z0-9]{2,5}$/i.test(v)) v = parentOf(v); return v && !D.has(norm(v)) && !F.has(norm(v)) ? v : D.has(norm(v)) && D.get(norm(v)).virtual ? v : ""; };
      const hint = () => { const t = typed(), h = $("bxHow"); h.style.display = t ? "block" : "none"; $("bxAdd").classList.toggle("pri", !!t); $("bxOk").classList.toggle("pri", !t); $("bxAdd").textContent = t ? "Add this folder" : "Add a folder to the toolbox..."; };
      const add = async () => { const was = fullPath(path.value), r = await addRootAsk(typed()); if (r) { draw(); reveal(r.path); path.value = mode === "file" && F.has(norm(was)) ? was : r.path; } hint(); };
      path.oninput = hint; hint(); $("bxAdd").onclick = add;
      $("bxMan").onclick = async () => { await W.__ltFolders(); draw(); };
      setTimeout(() => tree.focus(), 0);
    }); }
    /* a folder's Windows path: the browser only tells the folder's name, so Lew pastes it once (Explorer address bar) */
    function askPath(name, guess) { return new Promise(res => { const b = $("bxRoot"), i = $("bxRootIn"); b.querySelector("b").textContent = name; i.value = guess || ""; b.style.display = "flex"; $("bxRootSay").textContent = ""; i.focus();
      const end = v => { b.style.display = "none"; $("bxRootOk").onclick = $("bxRootNo").onclick = i.onkeydown = null; res(v); };
      $("bxRootOk").onclick = () => { const v = fullPath(i.value); if (!v) { i.focus(); $("bxRootSay").textContent = "Paste the full path, for example P:\\Projects\\Akala"; return; } if (nameOf(v).toLowerCase() !== name.toLowerCase() && !/^([a-z]:|\\\\[^\\]+\\[^\\]+)$/i.test(v)) { i.focus(); $("bxRootSay").textContent = "This path ends in \"" + nameOf(v) + "\", but you picked \"" + name + "\". Paste the path of the folder you picked."; return; } end(v); };
      $("bxRootNo").onclick = () => end(null); i.onkeydown = e => { if (e.key === "Enter") $("bxRootOk").click(); else if (e.key === "Escape") end(null); }; }); }
    return { toast, reading, saving, busy, busyMsg, picker, askPath };
  })();

  /* ---------------- granted folders ---------------- */
  async function saveRoots() { const list = ROOTS.filter(r => r.kind === "disk").map(r => ({ path: r.path, handle: r.handle, sure: !!r.sure }));   /* a folder not allowed this time stays remembered */
    const old = W.__ltRootsMemOnly || (await kvGet("roots").catch(() => null)) || []; for (const o of old) if (!list.some(x => norm(x.path) === norm(o.path))) list.push(o);
    try { await kvSet("roots", list); } catch (e) { await kvSet("roots", []); W.__ltRootsMemOnly = list; } }
  async function addRoot(handle, path, scan, sure) {
    path = clean(path); const old = ROOTS.findIndex(r => r.n === norm(path)); if (old >= 0) ROOTS.splice(old, 1);
    const r = { path, n: norm(path), kind: "disk", handle, sure: !!sure }; ROOTS.push(r); addDir(path, r);
    for (let p = parentOf(path); p; p = parentOf(p)) if (!D.has(norm(p))) { const d = addDir(p, null); d.virtual = true; }   // parents exist (read only) so "does this folder exist" works up the path
    for (const [k, d] of D) if (k === r.n || k.startsWith(r.n + "\\")) if (!d.root || d.root.kind !== "bundle") d.root = r;
    await saveRoots(); if (scan !== false) await scanTree(path); return r;
  }
  const savedRoots = async () => W.__ltRootsMemOnly || (await kvGet("roots").catch(() => null)) || [];
  const setSaved = async l => { if (W.__ltRootsMemOnly) W.__ltRootsMemOnly = l; try { await kvSet("roots", l); } catch (e) { W.__ltRootsMemOnly = l; } };
  /* before 2026.12.115 the box was filled in with "toolbox folder + name": those locations are not trusted */
  const guessed = r => !r.sure && !!DATA && norm(r.path) !== norm(DATA) && norm(parentOf(r.path)) === norm(parentOf(DATA));
  /* where is the folder Lew picked? Edge tells only its name, but it can compare it with a folder whose place is known: the same, inside it, or around it. null = not known (then ask, never guess) */
  async function placeOf(h) {
    const all = (await savedRoots()).concat(ROOTS.filter(r => r.kind === "disk")).filter(r => !guessed(r));
    for (const r of all) try { const a = await r.handle.resolve(h); if (a) return { path: [clean(r.path)].concat(a).join("\\"), inside: a.length > 0 }; } catch (e) { }
    for (const r of all) try { const a = await h.resolve(r.handle); if (a && a.length) { let p = r.path; for (let i = 0; i < a.length; i++) p = parentOf(p); if (p && nameOf(p).toLowerCase() === h.name.toLowerCase()) return { path: p, inside: false }; } } catch (e) { }
    return null;
  }
  /* typed or pasted text -> a full Windows path, without the quotes of "Copy as path"; "" = not a full path */
  const fullPath = t => { const v = clean(("" + (t || "")).trim().replace(/^"+|"+$/g, "").trim()); return /^([a-z]:|\\\\[^\\]+\\[^\\]+)(\\|$)/i.test(v + "\\") ? v : ""; };
  /* want = the path Lew already gave: it is copied for the Windows window (Ctrl+V there), the window starts in the nearest folder the toolbox knows, and the location isn't asked a second time */
  async function addRootAsk(want) {
    const o = { mode: "readwrite", id: "lt-root" };
    if (want) { const n = norm(want), near = ROOTS.filter(r => r.kind === "disk" && !guessed(r)).map(r => { const a = r.n.split("\\"), b = n.split("\\"); let i = 0; while (i < a.length && a[i] === b[i]) i++; return [i, r]; }).sort((a, b) => b[0] - a[0])[0]; if (near && near[0] > 1) o.startIn = near[1].handle;
      copy(want); ui.toast("Path copied. In the Windows window: click in the Folder box, Ctrl+V, then Select Folder"); await new Promise(r => setTimeout(r, 60)); }
    let h; try { h = await W.showDirectoryPicker(o); } catch (e) { return null; }
    if (want && h.name.toLowerCase() !== nameOf(want).toLowerCase() && !/^([a-z]:|\\\\[^\\]+\\[^\\]+)$/i.test(want)) { ui.toast("Not added: you gave ..." + "\\" + nameOf(want) + ", but the folder picked is " + h.name + ". Press Add this folder and paste the path again (Ctrl+V)."); return null; }
    if ((await h.requestPermission({ mode: "readwrite" })) !== "granted") { ui.toast("The toolbox needs read and write access to that folder."); return null; }
    const at = await placeOf(h);
    if (want && at && norm(at.path) !== norm(want)) { ui.toast("Not added: the folder picked is " + at.path + ", not the one you gave. Paste the path again (Ctrl+V)."); return null; }
    if (at) { const r = rootOf(at.path); if (r && r.kind === "disk" && at.inside) { if (!D.has(norm(at.path))) addDir(at.path, r); await scanTree(at.path); return { path: at.path }; } return addRoot(h, at.path, true, true); }
    const p = want || await ui.askPath(h.name, ""); if (!p) return null;
    /* the same folder was kept under a guessed place: that one goes */
    for (const o of await savedRoots()) try { if (guessed(o) && norm(o.path) !== norm(p) && await o.handle.isSameEntry(h)) await forget(o.path); } catch (e) { }
    return addRoot(h, p, true, true);
  }
  /* out of the toolbox's memory only; nothing on the disk is touched */
  function unload(p) { const n = norm(p), i = ROOTS.findIndex(r => r.kind === "disk" && r.n === n); if (i < 0) return; ROOTS.splice(i, 1); const inner = ROOTS.filter(r => r.kind === "disk" && r.n.startsWith(n + "\\")); dropDir(p); return inner; }
  async function forget(p) { if (norm(p) === norm(DATA)) return; for (const r of unload(p) || []) { addDir(r.path, r); await scanTree(r.path); } await setSaved((await savedRoots()).filter(o => norm(o.path) !== norm(p))); }
  async function moveRoot(p) { const o = (await savedRoots()).find(x => norm(x.path) === norm(p)); if (!o) return null; const to = await ui.askPath(nameOf(p), guessed(o) ? "" : o.path); if (!to) return null; const was = ROOTS.some(r => r.kind === "disk" && r.n === norm(p)); await forget(p);
    if (was) await addRoot(o.handle, to, OPENED, true); else await setSaved((await savedRoots()).filter(x => norm(x.path) !== norm(to)).concat([{ path: clean(to), handle: o.handle, sure: true }])); return to; }

  /* ---------------- start ---------------- */
  let DATA = "", OPENED = false;
  async function start(opts) {
    BUNDLE = opts.bundle;
    for (const k in TIMES) delete TIMES[k]; Object.assign(TIMES, (await kvGet("times").catch(() => null)) || {});
    ENV.username = (await kvGet("username").catch(() => null)) || ENV.username;
    const app = await kvGet("app").catch(() => null), data = await kvGet("data").catch(() => null);
    const urlPath = (() => { let h = decodeURIComponent(location.href.replace(/[?#].*$/, "").replace(/^file:/i, "")); if (/^\/\/\/[a-z]:/i.test(h)) h = h.substring(3); else if (/^\/\//.test(h)) h = "\\\\" + h.substring(2); return parentOf(h.replace(/\//g, "\\")); })();
    setApp((app && app.path) || opts.appPath || urlPath); DATA = data && data.path || "";
    /* folders Lew gave the toolbox (the data folder is one of them) */
    const saved = W.__ltRootsMemOnly || (await kvGet("roots").catch(() => null)) || [];
    return { APP, DATA, urlPath, saved, needAsk: !DATA || !saved.length };
  }
  function setApp(p) { APP = clean(p); APPURL = "file:///" + APP.replace(/\\/g, "/") + "/"; }
  /* first start: Lew picks the toolbox's data folder once (the LewsToolbox-data folder next to LewsToolbox.hta, or wherever the HTA keeps it) */
  async function pickData() {
    let h; try { h = await W.showDirectoryPicker({ mode: "readwrite", id: "lt-data" }); } catch (e) { return null; }
    if ((await h.requestPermission({ mode: "readwrite" })) !== "granted") { ui.toast("The toolbox needs read and write access to its data folder."); return null; }
    const guess = /^lewstoolbox-data$/i.test(h.name) ? APP + "\\" + h.name : APP + "\\LewsToolbox-data";
    const p = await ui.askPath(h.name, guess); if (!p) return null;
    const r = await addRoot(h, p, false); DATA = r.path; await kvSet("data", { path: DATA });
    if (/\\lewstoolbox-data$/i.test(DATA)) { setApp(parentOf(DATA)); await kvSet("app", { path: APP }); }
    return r;
  }
  /* later starts: one click gives every remembered folder back (all asked at once, inside that click) */
  async function allow(saved, load) {
    const res = saved.map(() => null), ask = saved.map((s, i) => (async () => { try { let q = await s.handle.queryPermission({ mode: "readwrite" }); if (q !== "granted") q = await s.handle.requestPermission({ mode: "readwrite" }); res[i] = q === "granted"; } catch (e) { console.warn("lt-bridge root", s.path, e); res[i] = false; } })());
    const di = saved.findIndex(s => norm(s.path) === norm(DATA)), rest = Promise.all(ask);
    if (load) { if (di >= 0) { load.step("Waiting for Edge", "If Edge asks, choose Allow (top left of the window)", 0, false); await ask[di]; } await Promise.race([rest, load.wait("Waiting for Edge", "If Edge asks, choose Allow (top left of the window)")]); } else await rest;
    const no = []; for (let i = 0; i < saved.length; i++) { if (res[i]) { if (!ROOTS.some(r => r.kind === "disk" && r.n === norm(saved[i].path))) await addRoot(saved[i].handle, saved[i].path, false, saved[i].sure); } else no.push(saved[i].path); }
    return no;
  }
  /* private settings (the HTA keeps them in %APPDATA%): IndexedDB. Made when the toolbox opens, so the user name typed on the start screen counts */
  async function localRoot() {
    const ad = wsh.ExpandEnvironmentStrings("%APPDATA%"); if (ROOTS.some(r => r.kind === "local" && r.n === norm(ad))) return;
    const lr = { path: ad, n: norm(ad), kind: "local" }; ROOTS.push(lr); addDir(ad, lr); for (let p = parentOf(ad); p; p = parentOf(p)) if (!D.has(norm(p))) addDir(p, lr).virtual = true;
    const locals = await idb("local", "readonly", s => s.getAllKeys());
    for (const k of locals || []) { const v = await idb("local", "readonly", s => s.get(k)); if (v && v.bytes && (norm(v.path) === lr.n || norm(v.path).startsWith(lr.n + "\\"))) { addDir(parentOf(v.path), lr); addFile(v.path, { size: v.bytes.length, time: Date.now(), bytes: v.bytes }); } }
  }
  /* load (loader.html) = the loading screen: step(title, text, part done, can skip), wait() = a promise that ends when Lew clicks Skip.
     Gives back what was left out: [{ path, why }]. A folder that is gone, not allowed or skipped never stops the start (2026.12.115) */
  async function open(st, load) {
    const out = []; await localRoot();
    if (st) { const sv = await savedRoots(), no = await allow(sv.filter(s => !ROOTS.some(r => r.kind === "disk" && r.n === norm(s.path))), load); for (const p of no) out.push({ path: p, why: "not allowed" }); }
    if (!ROOTS.some(r => r.kind === "disk" && r.n === norm(DATA))) throw err("Edge has no permission for the toolbox's data folder:\n" + DATA);
    /* the data folder isn't next to the program: tell the toolbox where it is (its own settings file, like the HTA's Settings > Data folder) */
    if (DATA && norm(DATA) !== norm(APP + "\\LewsToolbox-data")) {
      const sf = wsh.ExpandEnvironmentStrings("%APPDATA%") + "\\LewsToolbox\\settings-hta.json"; let js = {};
      try { const f = F.get(norm(sf)); if (f && f.bytes) js = JSON.parse(textOf(sf, -2).replace(/^﻿/, "")) || {}; } catch (e) { js = {}; }
      if (norm(js.dataFolder || "") !== norm(DATA)) { js.dataFolder = DATA; if (!D.has(norm(parentOf(sf)))) addDir(parentOf(sf)); const b = enc16(JSON.stringify(js)); addFile(sf, { size: b.length, bytes: b }); diskWrite(sf, b); }
    }
    /* the bundled pages sit over the toolbox folder (tabs, core) */
    if (!D.has(norm(APP))) { addDir(APP, null).virtual = true; for (let p = parentOf(APP); p; p = parentOf(p)) addDir(p, null).virtual = true; }
    for (const x of ["tabs", "core"]) { const r = { path: APP + "\\" + x, n: norm(APP + "\\" + x), kind: "bundle" }; if (ROOTS.some(q => q.n === r.n)) continue; ROOTS.push(r); if (D.has(r.n)) dropDir(r.path); addDir(r.path, r); }
    for (const rel in BUNDLE) { const p = APP + "\\" + rel.replace(/\//g, "\\"); if (/^(tabs|core)\//.test(rel)) { addDir(parentOf(p)); addFile(p, { text: BUNDLE[rel], size: BUNDLE[rel].length, ro: true }); } }
    /* read every granted folder (names, sizes, dates); the data folder's small files are read in full */
    const dn = norm(DATA || APP + "\\LewsToolbox-data");
    const prog = { files: 0, dirs: 0, load: [], t0: Date.now(), want: (p, size) => { const n = norm(p); if (size >= 4e6 || !n.startsWith(dn + "\\")) return false; const rest = n.substring(dn.length + 1); return rest.indexOf("\\") < 0 || /^(saves|register|coord|present|sort-undo|swap-undo|names-undo|superseded-undo)\\/.test(rest); } };
    const disks = ROOTS.filter(r => r.kind === "disk").sort((a, b) => (b.n === norm(DATA)) - (a.n === norm(DATA)));
    for (let i = 0; i < disks.length; i++) { const r = disks[i], isD = r.n === norm(DATA), pg = Object.assign({}, prog, { files: 0, dirs: 0, load: prog.load, t0: Date.now(), bad: [], stop: false }); W.__ltStopScan = false;
      let tick = 0; const show = () => load && load.step(isD ? "Reading your toolbox data" : "Reading " + nameOf(r.path), pg.files + " files, " + pg.dirs + " folders read", i / disks.length, !isD, r.path);
      show(); tick = setInterval(show, 200);
      try { const run = scanDisk(r, r.path, pg).then(() => "ok"); const e = isD || !load ? await run : await Promise.race([run, load.wait().then(() => "skip")]);
        if (e === "skip") { pg.stop = true; run.catch(() => { }); unload(r.path); out.push({ path: r.path, why: "skipped" }); }
        else if (pg.bad.length) out.push({ path: pg.bad[0] + (pg.bad.length > 1 ? " and " + (pg.bad.length - 1) + " more" : ""), why: "could not be read", part: true }); }
      catch (e) { pg.stop = true; if (isD) throw err("The toolbox's data folder can't be read:\n" + DATA + "\n" + (e && (e.message || e.name) || e)); unload(r.path); out.push({ path: r.path, why: e && e.name === "NotFoundError" ? "not there any more" : "could not be read", gone: !!e && e.name === "NotFoundError" }); }
      finally { clearInterval(tick); } }
    /* a folder inside one that was left out is read again */
    for (const r of disks) if (ROOTS.includes(r) && !D.has(r.n)) { addDir(r.path, r); await scanDisk(r, r.path, Object.assign({}, prog, { bad: [] })).catch(() => { }); }
    if (load) load.step("Opening", "Almost there", 1, false); for (const p of prog.load) await loadBytes(p).catch(e => { console.warn("lt-bridge load", p, e); });
    OPENED = true; return out;
  }

  W.__ltBridge = { safeSave, watchData, install, afterCore, page, start, open, pickData, allow, addRoot, addRootAsk, savedRoots, guessed, forget, moveRoot, placeOf, retry, skip, idle, pick, pickSync, ui, kvSet, kvGet, ENV, FB, WAIT,
    get APP() { return APP; }, get DATA() { return DATA; }, picSrc, htmlPics, pathOfUrl, F, D, ROOTS, Q, get qErr() { return qErr; }, loadBytes, xlPrepare, XL, enc16, dec16, norm };
})();
