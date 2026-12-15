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
/* ---------- the run, shown live (Full and Calm) ----------
   The same list as the check: each row ticks green as it is done, with an "N of M" bar and a scan line.
   Full also: renamed names morph to the new name with the changed letters lit, files going to Superseded or _Replaced
   fold into a stack badge, Smart Inbox files fly along an arc to their folder. Undo plays the same in reverse.
   Still: the plain "still working" box, as before. Stop (or Esc) stops after the file in hand. */
const STACK_RX = /(^|\\)(_?superseded|_replaced)(\\|$)/i;
function rvDiff(a, b) { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return esc(b.slice(0, i)) + '<span class="chg">' + esc(b.slice(i, b.length - j)) + "</span>" + esc(b.slice(b.length - j)); }
const stackOf = s => s.stack || (STACK_RX.test(s.toRel || "") ? (/_replaced/i.test(s.toRel) ? "_Replaced" : "Superseded") : "");
function runView(tag, title, list, back) {
  const M = list.length, nStack = list.filter(stackOf).length, sName = nStack ? stackOf(list.find(stackOf)) : "";
  const folders = tag === "inbox" ? [...new Set(list.filter(s => !stackOf(s)).map(s => s.toRel || ""))] : [], fIx = new Map(folders.map((f, i) => [f, i]));
  const fTot = folders.map(f => list.filter(s => !stackOf(s) && (s.toRel || "") === f).length);
  const verb = s => back ? (s.op === "copy" ? "remove the copy" : s.toSame ? "name back to" : "back to") : s.op === "copy" ? "copy to" : s.toSame ? "rename to" : "move to";
  const to = s => s.toSame ? s.f.name : (back ? "" : (s.toRel ? s.toRel + "\\" : "")) + s.name;
  const html = '<div class="runv"><div class="rbar"><b id="runN">0 of ' + M + '</b><div class="bar"><i id="runBar" style="width:0%"></i></div>' +
    (nStack ? '<span class="stk" id="runStk" title="Old revisions put aside">' + esc(sName) + ' <b class="num" id="runStkN">' + (back ? nStack : 0) + "</b></span>" : "") + "</div>" + (folders.length ? '<div class="two">' : "") +
    '<div class="tbl" id="runTbl" style="max-height:46vh"><table><thead><tr><th>File</th><th></th><th>To</th><th>Done</th></tr></thead><tbody>' +
    list.slice(0, 400).map((s, i) => '<tr data-k="' + i + '"><td class="mono">' + esc(s.f.path || s.f.name) + '</td><td class="muted">' + verb(s) + '</td><td class="mono rto">' + esc(to(s)) + '</td><td><span class="st wait">' + (back ? "to put back" : "waiting") + "</span></td></tr>").join("") + "</tbody></table></div>" +
    (folders.length ? '<ul class="rfold">' + folders.map((f, i) => '<li data-fo="' + i + '"><span title="' + esc(f) + '">' + esc(f || "filing folder") + '</span><b class="num">' + (back ? fTot[i] : 0) + "</b></li>").join("") + "</ul></div>" : "") +
    (M > 400 ? '<p class="muted small">and ' + (M - 400) + " more</p>" : "") + "</div>";
  let stopped = false, nStk = back ? nStack : 0; const fCnt = back ? fTot.slice() : folders.map(() => 0);
  $("#scrim").classList.add("busy"); work.stop = false;
  dialog(back ? "Undo: " + title : title, html, "", "Stop").then(v => { stopped = true; if (!v) work.stop = true; });
  const stopScan = fxScan($("#runTbl")), full = fxFull(), pace = full ? Math.min(90, 1800 / Math.max(1, M)) : fxGlide() ? Math.min(30, 600 / Math.max(1, M)) : 0;
  return {
    async tick(i, ok, err) {
      if (stopped) return;
      const s = list[i], r = $('#runTbl tr[data-k="' + i + '"]'); $("#runN").textContent = (i + 1) + " of " + M; $("#runBar").style.width = ((i + 1) / M * 100).toFixed(1) + "%";
      if (r) { r.classList.add(ok ? "tk" : "er"); const st = r.querySelector(".st"); st.className = "st " + (ok ? "ok" : "bad"); st.textContent = ok ? (back ? "put back" : "done") : String(err || "not done").slice(0, 40);
        r.scrollIntoView({ block: "nearest" });
        if (ok && s.toSame) { const c = r.querySelector(".rto"); c.innerHTML = rvDiff(s.f.name, s.name); fxAnim(c.querySelector(".chg"), [{ opacity: 0, filter: "blur(3px)", transform: "translateY(-3px)" }, { opacity: 1, filter: "blur(0)", transform: "none" }], { duration: 420 }, true); }
        const sk = ok && stackOf(s);
        if (sk && $("#runStk")) { if (back) { nStk--; fxFly(s.name, $("#runStk"), r.cells[2]); } else { r.classList.add("fold"); fxFly(s.name, r.cells[0], $("#runStk")); nStk++; } fxRoll($("#runStkN"), nStk); }
        else if (ok && folders.length) { const k = fIx.get(s.toRel || ""), li = k != null && $('.rfold li[data-fo="' + k + '"]'); if (li) { fCnt[k] += back ? -1 : 1; back ? fxFly(s.name, li, r.cells[0]) : fxFly(s.name, r.cells[0], li); fxRoll(li.querySelector("b"), fCnt[k]); } }
      }
      if (pace) await fxWait(pace);
    },
    async close() { stopScan(); $("#scrim").classList.remove("busy"); if (stopped) return; if (fxGlide()) await fxWait(full ? 700 : 250); if (!stopped && $("#runTbl")) closeDlg(true); }
  };
}
/* show the list, run it if OK, remember it for Undo. tag = "fc" or "inbox" */
async function runSteps(tag, title, steps, note) {
  const starter = document.activeElement && document.activeElement.closest ? document.activeElement.closest(".btn") : null;
  await preflight(steps);
  const go = steps.filter(s => !s.skip);
  if (!steps.length) { toast("Nothing to do"); return null; }
  const ok = await dialog(title, '<p class="muted small">' + esc(note || "") + " Nothing is overwritten.</p>" +
    '<div class="tbl" style="max-height:50vh"><table><thead><tr><th>File</th><th></th><th>To</th><th>Check</th></tr></thead><tbody>' + steps.slice(0, 400).map(stepRow).join("") + "</tbody></table></div>" +
    (steps.length > 400 ? '<p class="muted small">and ' + (steps.length - 400) + " more</p>" : ""), go.length ? "Run " + go.length : "", go.length ? "Cancel" : "Close");
  if (!ok || !go.length) return null;
  const done = [], errs = [], live = fxGlide() ? runView(tag, title, go, false) : null; if (!live) workStart(title);
  try {
    for (let i = 0; i < go.length; i++) {
      if (work.stop) break; const s = go[i]; if (!live) workStep(i, go.length, s.name); const e0 = errs.length;
      try {
        if (!s.to && s.toMake) s.to = await subDir(s.toMake[0], s.toMake[1], true);
        if (!s.to) throw new Error("couldn't make the folder");
        if (await exists(s.to, s.name)) throw new Error("already there");
        if (s.op === "copy") { const c = await copyInto(s.f.h, s.to, s.name); done.push({ op: "copy", to: s.to, name: s.name, size: c.size, mod: c.mod, s }); }
        else { const fromName = s.f.h.name; await moveInto(s.f.h, s.f.dir, s.to, s.name); done.push({ op: "move", to: s.to, name: s.name, from: s.f.dir, fromName, s }); }
      } catch (e) { errs.push(s.f.name + ": " + (e.message || e)); }
      if (live) await live.tick(i, errs.length === e0, errs.length > e0 ? errs[errs.length - 1].split(": ").pop() : "");
    }
  } finally { if (live) await live.close(); else workEnd(); }
  if (done.length) fxShine(starter && fxSeen(starter) ? starter : $(".view.on .btn.pri"));
  RUN.last[tag] = { title, done, at: stamp(), tag };
  /* kept in the browser's own store too (folder handles can be kept there), so Undo last run still works after a restart */
  try { await kvSet("run_" + tag, { title, at: RUN.last[tag].at, done: done.map(d => ({ op: d.op, to: d.to, name: d.name, size: d.size, mod: d.mod, from: d.from, fromName: d.fromName })) }); } catch { }
  if (errs.length) await dialog("Some files were not done", '<ul class="small">' + errs.slice(0, 30).map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>", "OK", "");
  return done;
}
/* Undo the last run of one tool: moves go back; copies the core made are removed if they have not changed */
async function undoRun(tag) {
  const L = RUN.last[tag]; if (!L || !L.done.length) { toast("Nothing to undo"); return false; }
  if (!(await dialog("Undo the last run?", "<p>" + esc(L.title) + ", " + L.done.length + " file" + (L.done.length === 1 ? "" : "s") + " at " + esc(L.at) + ".</p><p class=\"muted small\">Moved and renamed files go back. Copies made by that run are removed, but only if they have not changed since.</p>", "Undo", "Cancel"))) return false;
  let back = 0, kept = 0; const asked = new Set(), R = [...L.done].reverse();
  /* the same steps in reverse: shown live (Full and Calm) */
  const rows = R.map(d => ({ op: d.op, f: { name: d.name, path: d.name }, toRel: d.s ? d.s.toRel : "", toSame: !!(d.s && d.s.toSame) || (d.op === "move" && d.from === d.to), name: d.op === "copy" ? d.name : d.fromName, stack: d.s ? d.s.stack : "" })),
    live = fxGlide() ? runView(L.tag || "", L.title, rows, true) : null;
  try {
    for (let i = 0; i < R.length; i++) { const d = R[i], b0 = back;
      if (live && work.stop) break;
      for (const h of [d.to, d.from]) if (h && !asked.has(h)) { asked.add(h); try { await canUse(h, "readwrite"); } catch { } }
      try {
        const h = await d.to.getFileHandle(d.name);
        if (d.op === "copy") { const f = await h.getFile(); if (f.size === d.size && f.lastModified === d.mod) { await d.to.removeEntry(d.name); back++; } else kept++; }
        else if (await exists(d.from, d.fromName)) kept++; else { await moveInto(h, d.to, d.from, d.fromName); back++; }
      } catch { kept++; }
      if (live) await live.tick(i, back > b0, back > b0 ? "" : "left as it is");
    }
  } finally { if (live) await live.close(); }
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
