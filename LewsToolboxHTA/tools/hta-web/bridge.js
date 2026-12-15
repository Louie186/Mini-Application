/* ================================================================
   Lew's Toolbox in Edge - the Windows bridge (spike).
   Stands in for the ActiveX objects the HTA uses, so the HTA pages run unchanged in Edge / Chrome:
     Scripting.FileSystemObject, ADODB.Stream, Microsoft.XMLDOM (base64 only), Shell.Application,
     WScript.Shell (environment only), Excel.Application (read .xlsx, write a plain .xlsx)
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
      try { await job.fn(); Q.shift(); for (const p of job.paths) { const n = norm(p), c = (PENDING.get(n) || 1) - 1; if (c) PENDING.set(n, c); else PENDING.delete(n); } }
      catch (e) { qErr = { job, e }; console.error("lt-bridge write failed", job.label, e); }
      ui.saving();
    }
    qBusy = false; ui.saving();
  }
  function retry() { qErr = null; pump(); }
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
  let timesT = 0; function saveTimes() { clearTimeout(timesT); timesT = setTimeout(() => kvSet("times", TIMES).catch(() => { }), 300); }

  /* ---------------- reading folders (background, with the "still working" box) ---------------- */
  let stopScan = false;
  async function scanDisk(r, p, prog, depth) {
    if (stopScan || W.__ltStopScan) return; const d = addDir(p, r); d.seen = Date.now(); const h = await dirHandle(p);
    const kids = [];
    for await (const [name, kh] of h.entries()) kids.push([name, kh]);
    const files = kids.filter(k => k[1].kind === "file"), dirs = kids.filter(k => k[1].kind === "directory");
    for (let i = 0; i < files.length; i += 32) {
      await Promise.all(files.slice(i, i + 32).map(async ([name, kh]) => {
        const fp = p + "\\" + name, n = norm(fp); if (PENDING.has(n)) return;
        const file = await kh.getFile(), old = F.get(n), tm = TIMES[n];
        const time = tm && tm.size === file.size && tm.lm === file.lastModified ? tm.t : file.lastModified;
        const same = old && old.size === file.size && old.time === time;
        addFile(fp, { size: file.size, time, bytes: same ? old.bytes : null });
        if (prog) prog.files++;
        if (prog && prog.want && prog.want(fp, file.size)) prog.load.push(fp);
      }));
      if (prog) ui.busyMsg(prog, p);
    }
    const here = new Set(files.map(k => norm(p + "\\" + k[0])));
    for (const fp of [...d.files]) if (!here.has(fp) && !PENDING.has(fp)) dropFile(F.get(fp) ? F.get(fp).path : fp);
    for (const [name] of dirs) {
      const sp = p + "\\" + name;
      if (D.has(norm(sp)) && D.get(norm(sp)).root && D.get(norm(sp)).root !== r) continue;   // a bundled folder (tabs, core) wins
      addDir(sp, r); if (prog) prog.dirs++;
      if (depth !== 0) await scanDisk(r, sp, prog, depth == null ? null : depth - 1);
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
        const fe = w.frameElement || null, k = fe || W; k.__ltWakes = (k.__ltWakes || 0) + 1; if (k.__ltWakes > 3) { ui.toast("Ready - open the tab again"); continue; } w.location.reload(); }
      else if (e.kind === "click" && e.tgt && e.tgt.isConnected) replay(w, e.tgt, e.type);
      else ui.toast("Ready: " + nameOf(p) + " has been read - try again");
    }
  }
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

  /* ---------------- Excel.Application: .xlsx read from memory (parsed when the file was picked), a plain .xlsx written ---------------- */
  const XL = new Map();   // norm path -> { size, time, sheets: [{ name, rows, hidden }] }
  async function xlPrepare(p) {
    const f = await loadBytes(p); if (!f || !/\.xls[xm]$/i.test(p)) return;
    const c = XL.get(norm(p)); if (c && c.size === f.size && c.time === f.time) return;
    const book = await readXlsx(f.bytes.buffer.slice(f.bytes.byteOffset, f.bytes.byteOffset + f.bytes.byteLength)), sheets = [];
    for (const sh of book.sheets) sheets.push({ name: sh.name, rows: await book.rows(sh), hidden: false });
    XL.set(norm(p), { size: f.size, time: f.time, sheets });
  }
  function sink() { const fn = function () { return sink(); }; return new Proxy(fn, { get: (t, k) => k === Symbol.toPrimitive ? () => "" : k === "Count" ? 0 : sink(), set: () => true, apply: () => sink() }); }
  function makeExcel(win) {
    function Sheet(name, rows) { const sh = { Name: name, Visible: -1, cells: {}, bold: {}, widths: {} };
      if (rows) rows.forEach((r, ri) => (r || []).forEach((v, ci) => { if (v !== "" && v != null) sh.cells[(ri + 1) + "," + (ci + 1)] = v; }));
      const maxR = () => { let m = 0; for (const k in sh.cells) m = Math.max(m, +k.split(",")[0]); return m || 1; }, maxC = () => { let m = 0; for (const k in sh.cells) m = Math.max(m, +k.split(",")[1]); return m || 1; };
      const colNum = s => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
      function cell(r, c) { const k = r + "," + c, o = sink(); return new Proxy({}, { get(t, p) {
          if (p === "Value" || p === "Value2" || p === "Text") { const v = sh.cells[k]; return v == null ? (p === "Text" ? "" : null) : v; }
          if (p === "Formula") return sh.cells[k] == null ? "" : "" + sh.cells[k];
          if (p === "Row") return r; if (p === "Column") return c;
          if (p === "Font") return new Proxy({}, { set(t2, q, v) { if (q === "Bold") sh.bold[k] = !!v; return true; }, get(t2, q) { return q === "Bold" ? !!sh.bold[k] : sink(); } });
          if (p === "ColumnWidth") return sh.widths[c] || 8.43;
          return o[p]; },
        set(t, p, v) { if (p === "Value" || p === "Value2" || p === "Formula") { const m = /^=DATE\((\d+),(\d+),(\d+)\)$/.exec("" + v); sh.cells[k] = m ? m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2) : (v == null ? "" : v); }
          else if (p === "ColumnWidth") sh.widths[c] = +v; return true; } }); }
      function range(a, b) { if (typeof a === "object" && a) return cell(a.Row, a.Column);
        const m = /^\$?([A-Z]+)\$?(\d+)/.exec("" + a); if (m) return cell(+m[2], colNum(m[1]));
        const cm = /^([A-Z]+):/.exec("" + a); if (cm) return cell(1, colNum(cm[1])); return sink(); }
      sh.Cells = (r, c) => cell(r, c); sh.Range = range; sh.Rows = () => sink(); sh.Columns = c => typeof c === "number" ? cell(1, c) : range(c); sh.Activate = () => { }; sh.Delete = () => { sh.dead = true; };
      sh.Hyperlinks = { Count: 0, Add: () => sink(), Item: () => sink() }; sh.Shapes = sink(); sh.ChartObjects = () => sink(); sh.Outline = {}; sh.Tab = {}; sh.PageSetup = {};
      sh.UsedRange = { get Rows() { return { Count: maxR() }; }, get Columns() { return { Count: maxC() }; }, Row: 1, Column: 1,
        get Value() { const nr = maxR(), nc = maxC(); if (nr === 1 && nc === 1) return sh.cells["1,1"] == null ? null : sh.cells["1,1"]; const a = []; for (let c = 1; c <= nc; c++) for (let r = 1; r <= nr; r++) { const v = sh.cells[r + "," + c]; a.push(v == null ? null : v); } return a; } };
      return sh; }
    function Book(sheets, path) { const me = this; this.sheets = sheets; this.FullName = path || "";
      const live = () => me.sheets.filter(s => !s.dead);
      const ws = function (i) { const L = live(); if (typeof i === "number") return L[i - 1]; const s = L.find(x => x.Name === i); if (!s) throw err("Subscript out of range"); return s; };
      Object.defineProperty(ws, "Count", { get: () => live().length }); ws.Add = () => { const s = Sheet("Sheet" + (me.sheets.length + 1)); me.sheets.unshift(s); return s; };
      this.Worksheets = ws; this.Sheets = ws; this.Windows = () => sink(); this.Close = () => { }; this.Save = () => me.SaveAs(me.FullName);
      this.SaveAs = function (p) { const fn = nameOf(p); if (/[\[\]]/.test(fn) || ("" + p).length > 218) throw err("The file could not be accessed.");
        W.__ltFso.__put(p, writeXlsx(live().map(s => ({ name: s.Name, cells: s.cells, bold: s.bold, widths: s.widths })))); }; }
    return { Visible: false, DisplayAlerts: true, ScreenUpdating: true, AutomationSecurity: 1, Quit() { }, Version: "16.0 (web bridge)",
      Workbooks: { Add: () => new Book([Sheet("Sheet1")]),
        Open: p => { const n = norm(p); if (!F.has(n)) throw err("Excel can't find " + p); const c = XL.get(n), f = F.get(n);
          if (!c || c.size !== f.size || c.time !== f.time) throw fetchFor(p, win, xlPrepare);
          return new Book(c.sheets.map(s => Sheet(s.name, s.rows)), p); } } };
  }
  /* a plain .xlsx: values, bold, column widths (no colours, borders or pictures yet) - stored zip, no compression */
  function writeXlsx(sheets) {
    const X = s => ("" + s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
    const col = c => { let s = ""; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
    const files = {};
    files["[Content_Types].xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") + "</Types>";
    files["_rels/.rels"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    files["xl/workbook.xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => '<sheet name="' + X(s.name).slice(0, 31) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets></workbook>";
    files["xl/_rels/workbook.xml.rels"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    files["xl/styles.xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Aptos Narrow"/></font><font><b/><sz val="11"/><name val="Aptos Narrow"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>';
    sheets.forEach((s, i) => { const rows = {};
      for (const k in s.cells) { const [r, c] = k.split(",").map(Number); (rows[r] = rows[r] || []).push([c, s.cells[k], s.bold[k]]); }
      const cols = Object.keys(s.widths).map(Number).sort((a, b) => a - b).map(c => '<col min="' + c + '" max="' + c + '" width="' + s.widths[c] + '" customWidth="1"/>').join("");
      const body = Object.keys(rows).map(Number).sort((a, b) => a - b).map(r => '<row r="' + r + '">' + rows[r].sort((a, b) => a[0] - b[0]).map(([c, v, b]) => { const ref = col(c) + r, st = b ? ' s="1"' : "";
        return typeof v === "number" && isFinite(v) ? '<c r="' + ref + '"' + st + "><v>" + v + "</v></c>" : '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + X(v) + "</t></is></c>"; }).join("") + "</row>").join("");
      files["xl/worksheets/sheet" + (i + 1) + ".xml"] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + (cols ? "<cols>" + cols + "</cols>" : "") + "<sheetData>" + body + "</sheetData></worksheet>"; });
    return zipStore(files);
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zipStore(files) {
    const parts = [], central = []; let off = 0;
    for (const name in files) { const nb = utf8(name), data = utf8(files[name]), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
      parts.push(new Uint8Array(h.buffer), nb, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length; }
    const csz = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)), n = Object.keys(files).length;
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, csz, true); e.setUint32(16, off, true);
    const all = [...parts, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
  }

  /* ================= what a browser can't do: every stand-in, in one place =================
     - Outlook draft (LT.mail)        -> the text is copied, and the mail program opens with To + Subject (mailto:)
     - open a dwg / rvt / Office file -> the path is copied + a toast "paste it in Explorer"
     - open a folder / show in folder -> the path is copied + a toast
     - open a PDF, picture or text    -> a new Edge tab
     - web links                      -> not opened (Safe Edition); copied
     - Recycle Bin (Bulk Files Undo)  -> moved to "_Deleted\<date>" next to the file, logged there, with Undo in the toast
     - file dates                     -> Edge can't set them: on disk a copy gets today's date; the toolbox remembers the
                                         original date, so its "same file" checks still work
     - free disk space                -> unknown: the answer is "plenty" so nothing is blocked
     ========================================================================================= */
  const VIEW = /\.(pdf|png|jpe?g|gif|bmp|svg|txt|csv|html?|json|log)$/i;
  const MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", svg: "image/svg+xml", txt: "text/plain", csv: "text/plain", log: "text/plain", json: "text/plain", htm: "text/html", html: "text/html" };
  const FB = {
    async open(p) {
      p = clean(p);
      if (/^mailto:/i.test(p)) { FB.mailto(p); return; }
      if (/^(https?:|www\.)/i.test(p)) { copy(p); ui.toast("Web links don't open from the toolbox (Safe Edition). Copied: " + p); return; }
      if (D.has(norm(p))) { FB.explore(p); return; }
      if (F.has(norm(p)) && VIEW.test(p)) { const f = await loadBytes(p); const b = f.text != null ? utf8(f.text) : f.bytes; const u = URL.createObjectURL(new Blob([b], { type: MIME[p.split(".").pop().toLowerCase()] || "application/octet-stream" })); W.open(u, "_blank"); setTimeout(() => URL.revokeObjectURL(u), 60000); FB.last = { kind: "tab", path: p }; return; }
      copy(p); FB.last = { kind: "copied", path: p }; ui.toast("Edge can't open this kind of file. Path copied - paste it in Explorer: " + nameOf(p));
    },
    explore(p) { p = clean(p); copy(p); FB.last = { kind: "copied", path: p }; ui.toast((D.has(norm(p)) ? "Folder" : "File") + " path copied - paste it in Explorer's address bar: " + p); },
    mailto(url) { const a = document.createElement("a"); a.href = url; a.style.display = "none"; document.body.appendChild(a); try { a.click(); } catch (e) { } a.remove(); FB.last = { kind: "mailto", url }; },
    mail(to, subject, body) {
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
    if (mode === "folder") await scanTree(p); else { await loadBytes(p); if (/\.xls[xm]$/i.test(p)) await xlPrepare(p); }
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
    win.VBArray = function (a) { this.toArray = () => win.Array.from(a || []); this.ubound = () => (a || []).length - 1; this.lbound = () => 0; this.dimensions = () => 1; };
    win.clipboardData = { setData: (k, t) => { copy("" + t); return true; }, getData: () => W.__clip || "" };
    /* <iframe src="tabs/x.html"> -> the bundled page (srcdoc keeps it the same origin, like the HTA) */
    const fix = f => { const src = f.getAttribute("src"); if (!src || f.__ltSrc === src) return; const r = resolve(rel, src); if (BUNDLE[r] == null) return; f.__ltSrc = src; f.srcdoc = page(r); };
    const mo = new win.MutationObserver(ms => { for (const m of ms) { if (m.type === "attributes") fix(m.target); else for (const n of m.addedNodes) { if (n.tagName === "IFRAME") fix(n); else if (n.querySelectorAll) n.querySelectorAll("iframe[src]").forEach(fix); } } });
    mo.observe(win.document, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    win.addEventListener("DOMContentLoaded", () => win.document.querySelectorAll("iframe[src]").forEach(fix));
  }
  function afterCore(win) {   // the HTA's own pickers -> the bridge's
    const L = win.LT; if (!L) return;
    L.web = true;   // the toolbox runs in Edge (the HTA pages only look at this where Edge needs another way)
    L.pickFolder = (title) => pickSync(win, title || "Pick a folder", "folder");
    /* the answer is handed over on its own turn, so an error in the page shows like any click error */
    L.pickFolderCb = (title, fn, start) => { pick(title || "Pick a folder", "folder", start).then(p => win.setTimeout(() => fn(p || null), 0), e => { ui.toast("Couldn't read that folder: " + (e && (e.message || e.name))); win.setTimeout(() => fn(null), 0); }); };
    L.pickFile = cb => { pick("Pick a file", "file").then(p => { if (p) win.setTimeout(() => cb(p), 0); }); };
    L.mail = FB.mail;
  }
  function resolve(fromRel, src) { const base = fromRel.split("/"); base.pop(); for (const part of decodeURI(src.replace(/[?#].*$/, "")).split("/")) { if (part === "..") base.pop(); else if (part && part !== ".") base.push(part); } return base.join("/"); }
  function page(rel) {
    let t = BUNDLE[rel];
    t = t.replace(/<script\s+src="([^"]+)"\s*><\/script>/gi, (m, s) => { const r = resolve(rel, s); if (BUNDLE[r] == null) return m;
      return "<script>" + BUNDLE[r].replace(/<\/script/gi, "<\\/script") + "\n<\/script>" + (/core\/lt-core\.js$/.test(r) ? "<script>top.__ltBridge.afterCore(window)<\/script>" : ""); });
    t = t.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/gi, (m, s) => { const r = resolve(rel, s); return BUNDLE[r] == null ? m : "<style>" + BUNDLE[r] + "</style>"; });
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
      if (qErr) { e.style.display = "block"; e.querySelector("span").textContent = "Couldn't save: " + qErr.job.label + " - " + (qErr.e && (qErr.e.message || qErr.e.name) || qErr.e) + ". Nothing after it was saved yet (" + n + " waiting)."; } else e.style.display = "none"; }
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
      const choose = el => { if (cur) cur.classList.remove("on"); cur = el; el.classList.add("on"); path.value = el.dataset.p; };
      const done = p => { box.style.display = "none"; tree.onclick = tree.ondblclick = $("bxOk").onclick = $("bxCancel").onclick = $("bxAdd").onclick = box.onkeydown = null; res(p); };
      draw();
      /* start: open the tree down to that folder and pick it */
      if (start && D.has(norm(start))) { const chain = []; for (let q = D.get(norm(start)).path; q; q = parentOf(q)) { chain.unshift(q); if (ROOTS.some(r => r.kind === "disk" && r.n === norm(q))) break; }
        for (const q of chain) { const el = tree.querySelector('.pr[data-p="' + CSS.escape(q) + '"]'); if (!el) break; if (q === chain[chain.length - 1]) { choose(el); el.scrollIntoView({ block: "nearest" }); } else if (!el.classList.contains("open")) toggle(el); } }
      tree.onclick = e => { const el = e.target.closest(".pr"); if (!el) return; if (e.target.classList.contains("tw")) { toggle(el); return; } choose(el); };
      tree.ondblclick = e => { const el = e.target.closest(".pr"); if (!el) return; if (el.classList.contains("d")) toggle(el); else if (mode === "file") done(el.dataset.p); };
      const ok = () => { const p = clean(path.value.trim()); if (!p) return; const want = mode === "folder" ? D.has(norm(p)) : F.has(norm(p));
        if (!want) { toast(mode === "folder" ? "That folder isn't in a folder the toolbox may use. Add it first." : "Pick a file in the list."); return; } done((mode === "folder" ? D.get(norm(p)) : F.get(norm(p))).path); };
      $("bxOk").onclick = ok; $("bxCancel").onclick = () => done(null);
      box.onkeydown = e => { if (e.key === "Escape") done(null); else if (e.key === "Enter") ok(); };
      $("bxAdd").onclick = async () => { const r = await addRootAsk(); if (r) { draw(); const el = tree.querySelector('.pr[data-p="' + CSS.escape(r.path) + '"]'); if (el) choose(el); } };
      setTimeout(() => tree.focus(), 0);
    }); }
    /* a folder's Windows path: the browser only tells the folder's name, so Lew pastes it once (Explorer address bar) */
    function askPath(name, guess) { return new Promise(res => { const b = $("bxRoot"), i = $("bxRootIn"); b.querySelector("b").textContent = name; i.value = guess || ""; b.style.display = "flex"; i.focus();
      const end = v => { b.style.display = "none"; $("bxRootOk").onclick = $("bxRootNo").onclick = i.onkeydown = null; res(v); };
      $("bxRootOk").onclick = () => { const v = clean(i.value.trim()); if (!/^([a-z]:|\\\\[^\\]+\\[^\\]+)(\\|$)/i.test(v + "\\")) { i.focus(); toast("Paste the full path, for example P:\\Projects\\Akala"); return; } if (nameOf(v).toLowerCase() !== name.toLowerCase() && !confirm("The path ends in \"" + nameOf(v) + "\" but the folder you picked is \"" + name + "\". Use it anyway?")) return; end(v); };
      $("bxRootNo").onclick = () => end(null); i.onkeydown = e => { if (e.key === "Enter") $("bxRootOk").click(); else if (e.key === "Escape") end(null); }; }); }
    return { toast, reading, saving, busy, busyMsg, picker, askPath };
  })();

  /* ---------------- granted folders ---------------- */
  async function saveRoots() { const list = ROOTS.filter(r => r.kind === "disk").map(r => ({ path: r.path, handle: r.handle }));   /* a folder not allowed this time stays remembered */
    const old = W.__ltRootsMemOnly || (await kvGet("roots").catch(() => null)) || []; for (const o of old) if (!list.some(x => norm(x.path) === norm(o.path))) list.push(o);
    try { await kvSet("roots", list); } catch (e) { await kvSet("roots", []); W.__ltRootsMemOnly = list; } }
  async function addRoot(handle, path, scan) {
    path = clean(path); const old = ROOTS.findIndex(r => r.n === norm(path)); if (old >= 0) ROOTS.splice(old, 1);
    const r = { path, n: norm(path), kind: "disk", handle }; ROOTS.push(r); addDir(path, r);
    for (let p = parentOf(path); p; p = parentOf(p)) if (!D.has(norm(p))) { const d = addDir(p, null); d.virtual = true; }   // parents exist (read only) so "does this folder exist" works up the path
    for (const [k, d] of D) if (k === r.n || k.startsWith(r.n + "\\")) if (!d.root || d.root.kind !== "bundle") d.root = r;
    await saveRoots(); if (scan !== false) await scanTree(path); return r;
  }
  async function addRootAsk() {
    let h; try { h = await W.showDirectoryPicker({ mode: "readwrite", id: "lt-root" }); } catch (e) { return null; }
    if ((await h.requestPermission({ mode: "readwrite" })) !== "granted") { ui.toast("The toolbox needs read and write access to that folder."); return null; }
    const known = ROOTS.find(r => r.kind === "disk"); const guess = known ? parentOf(known.path) + "\\" + h.name : "";
    const p = await ui.askPath(h.name, guess); if (!p) return null; return addRoot(h, p);
  }

  /* ---------------- start ---------------- */
  let DATA = "";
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
  async function allow(saved) {
    const res = await Promise.all(saved.map(s => (async () => { try { let q = await s.handle.queryPermission({ mode: "readwrite" }); if (q !== "granted") q = await s.handle.requestPermission({ mode: "readwrite" }); return q === "granted"; } catch (e) { console.warn("lt-bridge root", s.path, e); return false; } })()));
    const no = []; for (let i = 0; i < saved.length; i++) { if (res[i]) { if (!ROOTS.some(r => r.kind === "disk" && r.n === norm(saved[i].path))) await addRoot(saved[i].handle, saved[i].path, false); } else no.push(saved[i].path); }
    return no;
  }
  /* private settings (the HTA keeps them in %APPDATA%): IndexedDB. Made when the toolbox opens, so the user name typed on the start screen counts */
  async function localRoot() {
    const ad = wsh.ExpandEnvironmentStrings("%APPDATA%"); if (ROOTS.some(r => r.kind === "local" && r.n === norm(ad))) return;
    const lr = { path: ad, n: norm(ad), kind: "local" }; ROOTS.push(lr); addDir(ad, lr); for (let p = parentOf(ad); p; p = parentOf(p)) if (!D.has(norm(p))) addDir(p, lr).virtual = true;
    const locals = await idb("local", "readonly", s => s.getAllKeys());
    for (const k of locals || []) { const v = await idb("local", "readonly", s => s.get(k)); if (v && v.bytes && (norm(v.path) === lr.n || norm(v.path).startsWith(lr.n + "\\"))) { addDir(parentOf(v.path), lr); addFile(v.path, { size: v.bytes.length, time: Date.now(), bytes: v.bytes }); } }
  }
  async function open(st) {
    await localRoot();
    if (st && st.saved) { const no = await allow(st.saved.filter(s => !ROOTS.some(r => r.kind === "disk" && r.n === norm(s.path)))); if (no.length) ui.toast("Not allowed (left out this time): " + no.join(", ")); }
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
    const prog = { files: 0, dirs: 0, load: [], t0: Date.now(), want: (p, size) => { const n = norm(p); if (size >= 4e6 || !n.startsWith(dn + "\\")) return false; const rest = n.substring(dn.length + 1); return rest.indexOf("\\") < 0 || /^(register|coord|present|sort-undo|swap-undo|names-undo|superseded-undo)\\/.test(rest); } };
    ui.busy(true, "Reading your folders...");
    try { for (const r of ROOTS.filter(r => r.kind === "disk")) await scanDisk(r, r.path, prog); for (const p of prog.load) await loadBytes(p); }
    finally { ui.busy(false); }
  }

  W.__ltBridge = { install, afterCore, page, start, open, pickData, allow, addRoot, addRootAsk, retry, idle, pick, pickSync, ui, kvSet, kvGet, ENV, FB, WAIT,
    get APP() { return APP; }, get DATA() { return DATA; }, F, D, ROOTS, Q, get qErr() { return qErr; }, loadBytes, xlPrepare, enc16, dec16, writeXlsx, norm };
})();
