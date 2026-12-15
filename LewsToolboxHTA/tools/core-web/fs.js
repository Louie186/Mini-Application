/* ---------- files on disk: read a folder, and safe copy / move / rename ----------
   Rules (same as the toolbox): check first, then Run. Never overwrite: a file that is already
   there is skipped, and no "(2)" copies are made. Every run is written down, so Undo can put it back.
   Undo only removes a copy the core made itself, and only if it has not changed since. */
async function canUse(h, mode) { const o = { mode }; if (await h.queryPermission(o) === "granted") return true; return (await h.requestPermission(o)) === "granted"; }
async function pickDir(id, mode) { try { return await showDirectoryPicker({ id, mode }); } catch { return null; } }
const SKIP_FILE = /^~\$|^thumbs\.db$|^desktop\.ini$|\.tmp$|\.bak$|\.\d{4}\.rvt$|\.dwl2?$/i;
const SUP_DIR = /^(_?superseded|ss|archive|old|_replaced|backups?|_core)$/i;
/* what the toolbox's own scans leave out (LT.skipDir): _Superseded, Superseded, _Replaced, the Superseded tool's folder name, and the names in skipfolders.json */
const HTA_SKIP = { names: ["_superseded", "superseded", "_replaced"] }, HTA_FILE = /^~\$|^thumbs\.db$|^desktop\.ini$|^_review/i;
async function htaSkipLoad() { const n = ["_superseded", "superseded", "_replaced"]; try { const sp = await readJson("superseded.json", {}); if (sp.subName) n.push(String(sp.subName).toLowerCase()); } catch { }
  try { const o = await readJson("skipfolders.json", {}); for (const x of o.list || []) { const v = String(x).trim().replace(/\\+$/, ""); if (v && !v.includes("\\")) n.push(v.toLowerCase()); } } catch { } HTA_SKIP.names = n; }
/* every file under a folder: { name, path, h (file), dir (its folder), dirPath, depth } */
async function walk(root, opt = {}) {
  const out = [], sub = opt.sub !== false, max = opt.max || 60000, skipSup = opt.skipSup !== false;
  async function go(dir, path, depth) {
    for await (const [name, h] of dir.entries()) {
      if (work.stop || out.length >= max) return;
      if (h.kind === "file") { if (!(opt.hta ? HTA_FILE : SKIP_FILE).test(name)) { out.push({ name, path: path + name, h, dir, dirPath: path.replace(/\\$/, ""), depth, sup: /(^|\\)_?superseded\\/i.test(path) }); if (out.length % 250 === 0) workStep(0, 0, out.length + " files read"); } }
      else if (sub && depth < 12 && !(opt.hta ? HTA_SKIP.names.includes(name.toLowerCase()) || /^_core$/i.test(name) : skipSup && SUP_DIR.test(name))) await go(h, path + name + "\\", depth + 1);
    }
  }
  await go(root, "", 0); return out;
}
/* a file name, the toolbox's way: number (revision taken off), revision, type */
function parseName(name) {
  const k = name.lastIndexOf("."), stem = k > 0 ? name.slice(0, k) : name, ext = k > 0 ? name.slice(k + 1).toLowerCase() : "";
  const clean = stem.replace(/^copy of\s+/i, "").replace(/\s*\(\d+\)$/, "").replace(/\s*-\s*copy$/i, "").trim();
  const first = clean.split(/\s+/)[0].replace(/[_.]/g, "-"), s = splitNo(first);
  let rev = s.rev; if (!rev) { const m = /[-_ ]([A-Z]{1,2}\d{1,3})$/i.exec(clean); if (m && isDocNo(first)) rev = m[1].toUpperCase(); }
  return { stem, ext, key: isDocNo(first) ? s.key : "", rev, clean };
}
/* the name it should have: the register's number, a dash, the revision; same type */
function goodName(f, regNum) {
  const p = parseName(f.name); if (!p.key || !regNum) return "";
  let rev = p.rev; const want = /^([A-Z]{1,2})(\d+)$/.exec(rev || ""), reg = S.P && S.P.drawings[p.key], rr = reg && /^([A-Z]{1,2})(\d+)$/.exec(reg.rev || "");
  if (want && rr && rr[2].length > want[2].length) rev = want[1] + want[2].padStart(rr[2].length, "0");
  const nm = regNum + (rev ? "-" + rev : "") + (p.ext ? "." + p.ext : "");
  return nm === f.name ? "" : nm;
}
async function exists(dir, name) { try { await dir.getFileHandle(name); return true; } catch { return false; } }
async function subDir(dir, rel, create) { let d = dir; for (const p of String(rel || "").split(/[\\/]+/).filter(Boolean)) { try { d = await d.getDirectoryHandle(p, { create }); } catch { return null; } } return d; }
async function copyInto(fh, dir, name) { const f = await fh.getFile(), nh = await dir.getFileHandle(name, { create: true }), w = await nh.createWritable(); await w.write(f); await w.close(); const g = await nh.getFile(); return { size: g.size, mod: g.lastModified }; }
/* move: the browser's own move when it has one, else copy then remove the original once the copy matches */
async function moveInto(fh, fromDir, dir, name) {
  if (typeof fh.move === "function") { try { await fh.move(dir, name); return; } catch (e) { if (await exists(dir, name)) throw e; } }
  const f = await fh.getFile(), c = await copyInto(fh, dir, name);
  if (c.size !== f.size) throw new Error("the copy did not match, so the original was kept");
  await fromDir.removeEntry(fh.name);
}

/* ---------- one run: a list of steps, shown first, then done, then undoable ----------
   step: { op: "copy" | "move", f (file from walk, or {h, dir, name}), to (folder handle), toRel (text), name, why } */
const RUN = { last: {} };
function stepRow(s) {
  return "<tr><td class=\"mono\">" + esc(s.f.path || s.f.name) + '</td><td class="muted">' + (s.op === "copy" ? "copy to" : s.toSame ? "rename to" : "move to") + '</td><td class="mono">' + esc((s.toSame ? "" : (s.toRel ? s.toRel + "\\" : "")) + s.name) + "</td><td>" + (s.skip ? '<span class="st warn">' + esc(s.skip) + "</span>" : '<span class="st ok">ready</span>') + "</td></tr>";
}
/* look first: mark steps that can't run (already there, the same target twice) */
async function preflight(steps) {
  const seen = new Set();
  for (const s of steps) {
    s.skip = "";
    if (!s.to && s.toMake) { const d = await subDir(s.toMake[0], s.toMake[1], false); if (!d) { const k = (s.toRel || "") + "\\" + s.name.toLowerCase(); if (seen.has(k)) s.skip = "twice in this run"; seen.add(k); continue; } s.to = d; }
    if (!s.to) { s.skip = "no folder"; continue; }
    const key = (s.toRel || "") + "\\" + s.name.toLowerCase();
    if (seen.has(key)) { s.skip = "twice in this run"; continue; }
    if (s.freedBy && s.freedBy.skip) { s.skip = "the old one could not be put aside"; continue; }
    if (!s.freedBy && await exists(s.to, s.name)) { s.skip = "already there, kept"; continue; }
    seen.add(key);
  }
  return steps;
}
/* show the list, run it if OK, remember it for Undo. tag = "fc" or "inbox" */
async function runSteps(tag, title, steps, note) {
  await preflight(steps);
  const go = steps.filter(s => !s.skip);
  if (!steps.length) { toast("Nothing to do"); return null; }
  const ok = await dialog(title, '<p class="muted small">' + esc(note || "") + " Nothing is overwritten.</p>" +
    '<div class="tbl" style="max-height:50vh"><table><thead><tr><th>File</th><th></th><th>To</th><th>Check</th></tr></thead><tbody>' + steps.slice(0, 400).map(stepRow).join("") + "</tbody></table></div>" +
    (steps.length > 400 ? '<p class="muted small">and ' + (steps.length - 400) + " more</p>" : ""), go.length ? "Run " + go.length : "", go.length ? "Cancel" : "Close");
  if (!ok || !go.length) return null;
  workStart(title); const done = [], errs = [];
  try {
    for (let i = 0; i < go.length; i++) {
      if (work.stop) break; const s = go[i]; workStep(i, go.length, s.name);
      try {
        if (!s.to && s.toMake) s.to = await subDir(s.toMake[0], s.toMake[1], true);
        if (!s.to) throw new Error("couldn't make the folder");
        if (await exists(s.to, s.name)) throw new Error("already there");
        if (s.op === "copy") { const c = await copyInto(s.f.h, s.to, s.name); done.push({ op: "copy", to: s.to, name: s.name, size: c.size, mod: c.mod, s }); }
        else { const fromName = s.f.h.name; await moveInto(s.f.h, s.f.dir, s.to, s.name); done.push({ op: "move", to: s.to, name: s.name, from: s.f.dir, fromName, s }); }
      } catch (e) { errs.push(s.f.name + ": " + (e.message || e)); }
    }
  } finally { workEnd(); }
  RUN.last[tag] = { title, done, at: stamp() };
  /* kept in the browser's own store too (folder handles can be kept there), so Undo last run still works after a restart */
  try { await kvSet("run_" + tag, { title, at: RUN.last[tag].at, done: done.map(d => ({ op: d.op, to: d.to, name: d.name, size: d.size, mod: d.mod, from: d.from, fromName: d.fromName })) }); } catch { }
  if (errs.length) await dialog("Some files were not done", '<ul class="small">' + errs.slice(0, 30).map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>", "OK", "");
  return done;
}
/* Undo the last run of one tool: moves go back; copies the core made are removed if they have not changed */
async function undoRun(tag) {
  const L = RUN.last[tag]; if (!L || !L.done.length) { toast("Nothing to undo"); return false; }
  if (!(await dialog("Undo the last run?", "<p>" + esc(L.title) + ", " + L.done.length + " file" + (L.done.length === 1 ? "" : "s") + " at " + esc(L.at) + ".</p><p class=\"muted small\">Moved and renamed files go back. Copies made by that run are removed, but only if they have not changed since.</p>", "Undo", "Cancel"))) return false;
  let back = 0, kept = 0; const asked = new Set();
  for (const d of [...L.done].reverse()) {
    for (const h of [d.to, d.from]) if (h && !asked.has(h)) { asked.add(h); try { await canUse(h, "readwrite"); } catch { } }
    try {
      const h = await d.to.getFileHandle(d.name);
      if (d.op === "copy") { const f = await h.getFile(); if (f.size === d.size && f.lastModified === d.mod) { await d.to.removeEntry(d.name); back++; } else kept++; }
      else { if (await exists(d.from, d.fromName)) { kept++; continue; } await moveInto(h, d.to, d.from, d.fromName); back++; }
    } catch { kept++; }
  }
  RUN.last[tag] = null; kvSet("run_" + tag, null); toast(back + " put back" + (kept ? ", " + kept + " left as they are (changed or missing)" : ""));
  return true;
}
/* a text file for the user, through the browser's normal download (goes to Downloads) */
function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
const csvCell = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
/* picking rows like My sets: click, Ctrl, Shift; Ctrl+A and Esc are in main.js. Only a class changes: still view */
function rowPicker(tbody, onChange) {
  let last = -1;
  tbody.addEventListener("click", e => {
    const tr = e.target.closest("tr[data-i]"); if (!tr || e.target.closest("button,input,select,a")) return;
    const rows = [...tbody.querySelectorAll("tr[data-i]")], i = rows.indexOf(tr);
    if (e.shiftKey && last >= 0) { const a = Math.min(i, last), b = Math.max(i, last); rows.forEach((r, k) => r.classList.toggle("pick", k >= a && k <= b)); }
    else if (e.ctrlKey || e.metaKey) { tr.classList.toggle("pick"); last = i; }
    else { const only = tr.classList.contains("pick") && tbody.querySelectorAll("tr.pick").length === 1; rows.forEach(r => r.classList.remove("pick")); if (!only) tr.classList.add("pick"); last = i; }
    onChange();
  });
  return { all() { tbody.querySelectorAll("tr[data-i]").forEach(r => r.classList.add("pick")); onChange(); }, none() { tbody.querySelectorAll("tr.pick").forEach(r => r.classList.remove("pick")); onChange(); }, picked: () => [...tbody.querySelectorAll("tr.pick")].map(r => +r.dataset.i) };
}
const rv = (r, cls) => r ? '<span class="rv' + (cls ? " " + cls : "") + '"><b>' + esc(r) + "</b></span>" : '<span class="rv none"><b>—</b></span>';
const fmtMod = t => { const d = new Date(t); return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" }) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); };

/* after a restart: the last run of each tool, from the browser's store */
async function runLoad() { for (const tag of ["fc", "qc", "inbox"]) { try { const L = await kvGet("run_" + tag); if (L && L.done && L.done.length && !RUN.last[tag]) RUN.last[tag] = L; } catch { } } }
