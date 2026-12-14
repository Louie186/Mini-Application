/* ---------- Folder Check: check an output folder, then fix it ----------
   Tools: Quick check (quick.js: against the MIDP, part of it, My list, My set, a task, one drawing),
   contents, compare two folders, names, superseded, sort & copy, review (what you accepted). Checking only reads. */
const CK = { dir: null, dirB: null, tool: "quick", rows: [], f: "all", files: null, filesFor: null, acc: {} };
const FC_TOOLS = {
  quick: { run: "Check", cols: [] },
  contents: { run: "Read", cols: ["Drawing", "Title", "Revisions", "Files", "Types", "Folders"] },
  compare: { run: "Compare", cols: ["Drawing", "Title", "First folder", "Second folder", "Result"] },
  names: { run: "Check", cols: ["File", "Drawing", "Problem", "New name"] },
  super: { run: "Check", cols: ["Drawing", "Title", "Stays", "Old revisions", "Folder"] },
  sort: { run: "List", cols: ["File", "Drawing", "Revision", "Goes in"] },
  review: { run: "Show", cols: ["What", "Result", "Accepted"] }
};
const reg = k => (S.P && S.P.drawings[k]) || null;
async function readFolder(dir, force) {
  if (!force && CK.filesFor === dir && CK.files) return CK.files;
  if (!(await canUse(dir, "read"))) throw new Error("Not allowed to read " + dir.name);
  workStart("Reading " + dir.name); try { CK.files = (await walk(dir, { sub: $("#fcSubs").checked, skipSup: CK.tool !== "super" })).map(f => Object.assign(f, parseName(f.name))); CK.filesFor = dir; } finally { workEnd(); }
  return CK.files;
}
function byKeyOf(files) { const m = {}; for (const f of files) if (f.key) (m[f.key] = m[f.key] || []).push(f); return m; }
const revsOf = L => [...new Set(L.map(f => f.rev).filter(Boolean))].sort(revCmp);
const typesOf = L => [...new Set(L.map(f => f.ext.toUpperCase()).filter(Boolean))].sort();

/* each tool makes rows: { cls: ok|warn|bad|extra|info, cells: [html], files: [f], fix: text, key } */
const TOOLS_RUN = {
  async contents(files) {
    const bk = byKeyOf(files), rows = [], none = files.filter(f => !f.key);
    for (const k of Object.keys(bk).sort()) {
      const L = bk[k], r = reg(k), revs = revsOf(L), top = revs[revs.length - 1], dirs = [...new Set(L.map(f => f.dirPath || "(top)"))];
      rows.push({ key: "n|" + k, cls: r ? "ok" : "warn", files: L, sec: r ? r.cat || "On the register" : "Not on the register", cells: ['<span class="mono">' + esc(r ? r.num : L[0].clean) + "</span>", esc(r ? r.title : ""), revs.map(x => rv(x, x === top ? "" : "old")).join(" "), '<span class="num">' + L.length + "</span>", typesOf(L).map(t => '<span class="chip">' + t + "</span>").join(" "), '<span class="mono muted">' + esc(dirs.slice(0, 2).join(", ")) + (dirs.length > 2 ? " +" + (dirs.length - 2) : "") + "</span>"] });
    }
    for (const f of none) rows.push({ key: "o|" + f.path, cls: "extra", files: [f], sec: "No drawing number", cells: ['<span class="muted">—</span>', '<span class="mono">' + esc(f.name) + "</span>", "", "1", '<span class="chip">' + esc(f.ext.toUpperCase()) + "</span>", '<span class="mono muted">' + esc(f.dirPath || "(top)") + "</span>"] });
    return rows;
  },
  async compare(files) {
    if (!CK.dirB) throw new Error("Pick the second folder");
    if (!(await canUse(CK.dirB, "read"))) throw new Error("Not allowed to read " + CK.dirB.name);
    let fb; workStart("Reading " + CK.dirB.name); try { fb = (await walk(CK.dirB, { sub: $("#fcSubs").checked })).map(f => Object.assign(f, parseName(f.name))); } finally { workEnd(); }
    const A = byKeyOf(files.filter(f => !f.sup)), B = byKeyOf(fb.filter(f => !f.sup)), rows = [];
    for (const k of [...new Set([...Object.keys(A), ...Object.keys(B)])].sort()) {
      const a = A[k] || [], b = B[k] || [], ra = revsOf(a).pop() || "", rb = revsOf(b).pop() || "", r = reg(k);
      let res, cls; if (!a.length) { res = "Only in the second"; cls = "warn"; } else if (!b.length) { res = "Only in the first"; cls = "warn"; } else if (ra !== rb) { res = revCmp(ra, rb) < 0 ? "Second is newer" : "First is newer"; cls = "bad"; } else { res = "Same revision"; cls = "ok"; }
      rows.push({ key: "m|" + k + "|" + res, cls, files: [...a, ...b], sec: res, cells: ['<span class="mono">' + esc(r ? r.num : (a[0] || b[0]).clean) + "</span>", esc(r ? r.title : ""), a.length ? rv(ra) + ' <span class="muted small">' + typesOf(a).join(" ") + "</span>" : '<span class="muted">—</span>', b.length ? rv(rb) + ' <span class="muted small">' + typesOf(b).join(" ") + "</span>" : '<span class="muted">—</span>', '<span class="st ' + cls + '">' + res + "</span>"] });
    }
    return rows;
  },
  async names(files) {
    const rows = [];
    for (const f of files) {
      if (f.sup) continue; const r = f.key && reg(f.key); let prob = "", nm = "";
      if (!f.key) prob = "No drawing number found";
      else if (!r) prob = "Not on the register";
      else { nm = goodName(f, r.num); if (nm) prob = /\(\d+\)|copy/i.test(f.stem) ? "A copy's name" : !f.rev ? "No revision" : f.stem.toUpperCase() !== f.stem ? "Lower case" : /[_ .]/.test(f.stem.replace(/\s.*$/, "")) ? "Wrong separator" : "Differs from the register"; }
      if (!prob) continue;
      rows.push({ key: "r|" + f.path + "|" + prob, cls: nm ? "warn" : "extra", files: [f], ren: nm ? [{ f, name: nm }] : [], sec: nm ? "Can be fixed" : "Look at these yourself", cells: ['<span class="mono">' + esc(f.path) + "</span>", r ? '<span class="mono">' + esc(r.num) + "</span>" : '<span class="muted">—</span>', '<span class="st ' + (nm ? "warn" : "todo") + '">' + prob + "</span>", nm ? '<div class="ren"><del>' + esc(f.name) + "</del><br><ins>" + esc(nm) + "</ins></div>" : '<span class="muted">—</span>'] });
    }
    return rows.sort((a, b) => (b.ren.length > 0) - (a.ren.length > 0));
  },
  async super(files) {
    const rows = [], groups = {};
    for (const f of files) if (f.key && f.rev && !f.sup) (groups[f.key + "|" + f.dirPath] = groups[f.key + "|" + f.dirPath] || []).push(f);
    for (const g of Object.keys(groups).sort()) {
      const L = groups[g], revs = revsOf(L); if (revs.length < 2) continue;
      const k = L[0].key, r = reg(k), keep = revs[revs.length - 1], old = L.filter(f => revCmp(f.rev, keep) < 0), newer = r && r.rev && revCmp(keep, r.rev) > 0;
      if (!old.length) continue;
      rows.push({ key: "s|" + g, cls: newer ? "bad" : "warn", files: old, keep, sec: r ? r.cat || "On the register" : "Not on the register", cells: ['<span class="mono">' + esc(r ? r.num : L[0].clean) + "</span>", esc(r ? r.title : ""), rv(keep) + ' <span class="muted small">latest</span>' + (newer ? ' <span class="st warn">register still says ' + esc(r.rev) + "</span>" : ""), [...new Set(old.map(f => f.rev))].map(x => rv(x, "old")).join(" ") + ' <span class="muted small">' + old.length + " file" + (old.length > 1 ? "s" : "") + "</span>", '<span class="mono muted">' + esc(L[0].dirPath || "(top)") + "</span>"] });
    }
    return rows;
  },
  async sort(files) {
    const by = $("#fcSortBy").value, rows = [];
    for (const f of files) { if (f.sup) continue; const r = f.key && reg(f.key); const sub = sortSub(f, r, by);
      rows.push({ key: "t|" + f.path, cls: "info", files: [f], sub, sec: sub || "One folder", cells: ['<span class="mono">' + esc(f.path) + "</span>", r ? '<span class="mono">' + esc(r.num) + "</span>" : '<span class="muted">—</span>', f.rev ? rv(f.rev) : "", '<span class="dest">' + esc(sub || "(the folder you pick)") + "</span>"] }); }
    return rows;
  },
  async review() {
    return Object.keys(CK.acc).sort().map(k => { const a = CK.acc[k]; return { key: k, cls: "ok", files: [], sec: a.tool || "Accepted", cells: ['<span class="mono">' + esc(a.what) + "</span>", '<span class="st warn">' + esc(a.res) + "</span>", '<span class="muted">' + esc(a.at) + (a.why ? ", " + esc(a.why) : "") + "</span>"] }; });
  }
};
function sortSub(f, r, by) { if (by === "type") return (f.ext || "other").toUpperCase(); if (by === "tower") return r && r.tower ? r.tower : "No tower"; if (by === "cat") return r && r.cat ? r.cat.replace(/[\\/:*?"<>|]/g, "-").slice(0, 60) : "Not on the register"; return ""; }

function fcTool(t) {
  if (!FC_TOOLS[t]) t = "quick";
  CK.tool = t; CK.rows = []; $$("#fcTools button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === t));
  $("#qcPane").hidden = t !== "quick"; $("#fcPane").hidden = t === "quick";
  if (!CK.dir && t !== "quick" && t !== "review" && QC.cfg && QC.cfg.dirs.length) { CK.dir = QC.cfg.dirs[0]; $("#fcPath").textContent = CK.dir.name; }
  $("#fcBW").hidden = t !== "compare"; $("#fcSortW").hidden = t !== "sort";
  $("#fcRun").textContent = FC_TOOLS[t].run; $("#fcFilt").hidden = t === "review";
  const show = { rename: t === "names", super: t === "super", copy: t !== "review", move: t !== "review" && t !== "compare", accept: t === "names" || t === "review" };
  $$("#fcAct [data-a]").forEach(b => b.hidden = !show[b.dataset.a]);
  $('#fcAct [data-a="accept"]').textContent = t === "review" ? "Forget" : "Accept";
  $('#fcAct [data-a="copy"]').textContent = t === "sort" ? "Copy, sorted, to…" : "Copy to…";
  $('#fcAct [data-a="move"]').textContent = t === "sort" ? "Move, sorted, to…" : "Move to…";
  kvSet("fcTool", t); renderCheck(); if (t === "review") fcRun();
}
async function fcRun() {
  try {
    if (CK.tool === "quick") { qcRun(); return; }
    if (CK.tool !== "review") { if (!CK.dir) { toast("Pick the folder first"); return; } await readFolder(CK.dir, true); }
    CK.rows = await TOOLS_RUN[CK.tool](CK.files || []);
    for (const r of CK.rows) if (CK.acc[r.key] && CK.tool !== "review") { r.accepted = true; r.cls = "ok"; }
    renderCheck();
  } catch (e) { toast(e.message || String(e)); }
}
function counts() { const R = CK.rows; return { all: R.length, ok: R.filter(r => r.cls === "ok").length, warn: R.filter(r => r.cls === "warn").length, bad: R.filter(r => r.cls === "bad").length, extra: R.filter(r => r.cls === "extra").length }; }
function sumText() { const c = counts(); return c.ok + " fine, " + c.warn + " to look at, " + c.bad + " to fix, " + c.extra + " not on the list"; }
function renderCheck() {
  $("#fcKept").textContent = (Object.keys(CK.acc).length + Object.keys(QC.acc).length) || "";
  if (CK.tool === "quick") { if (QC.cfg) qcBar(); return; }
  $("#fcHead").innerHTML = "<tr>" + FC_TOOLS[CK.tool].cols.map(c => "<th>" + c + "</th>").join("") + "</tr>";
  const c = counts(), t = CK.tool, n = CK.files ? CK.files.length : 0;
  const S4 = t === "contents" ? [["Drawings", c.all - c.extra], ["On the register", c.ok, "ok"], ["Not on the register", c.warn, "warn"], ["No number", c.extra], ["Files read", n]]
    : t === "compare" ? [["Drawings", c.all], ["Same", c.ok, "ok"], ["Only in one", c.warn, "warn"], ["Different revision", c.bad, "bad"]]
    : t === "names" ? [["Names to fix", c.warn, "warn"], ["To look at", c.extra], ["Files read", n]]
    : t === "super" ? [["Drawings with old revisions", c.all, "warn"], ["Old files", CK.rows.reduce((a, r) => a + r.files.length, 0)], ["Newer than the register", c.bad, "warn"]]
    : t === "sort" ? [["Files", c.all], ["Folders", new Set(CK.rows.map(r => r.sub)).size]] : [["Accepted", c.all]];
  $("#fcSum").innerHTML = S4.map(x => '<div class="' + (x[2] || "") + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>").join("");
  const rows = CK.rows.map((r, i) => [r, i]).filter(([r]) => inF(r));
  const cols = FC_TOOLS[t].cols.length; let h = "", sec = null;
  for (const [r, i] of rows.slice(0, 3000)) {
    if (r.sec !== sec) { sec = r.sec; h += '<tr class="sec"><td colspan="' + cols + '">' + esc(sec || "") + "</td></tr>"; }
    const cells = r.accepted ? r.cells.map((x, j) => j === 2 && t === "names" ? '<span class="st ok">Accepted</span>' : x) : r.cells;
    h += '<tr data-i="' + i + '">' + cells.map(x => "<td>" + x + "</td>").join("") + "</tr>";
  }
  $("#fcBody").innerHTML = h || '<tr><td colspan="' + cols + '" class="empty">' + (CK.rows.length ? "Nothing in this filter" : t === "review" ? "Nothing accepted yet. Accept a row in Names when it is right as it is. Quick check keeps its own accepted list, under Against" : CK.dir ? "Click " + FC_TOOLS[t].run : "Pick the folder to check. Checking only reads it") + "</td></tr>";
  fcP.reset();
}
function fcPickUI() { const n = fcP.picked().length; $("#fcN").textContent = n ? n + " picked" : "None picked = every row"; $("#fcUndo").disabled = !(RUN.last.fc && RUN.last.fc.done.length); }
const fcP = gridPicker($("#fcTab"), { id: "fcTab", onChange: () => fcPickUI() });
const inF = r => CK.f === "all" || (CK.f === "fix" && (r.cls === "warn" || r.cls === "bad")) || (CK.f === "ok" && r.cls === "ok") || (CK.f === "extra" && r.cls === "extra");
function fcTargets() { const p = fcP.picked(); if (p.length) return p.map(i => CK.rows[i]); return CK.rows.filter(r => inF(r) && !r.accepted); }
async function needWrite() { if (!CK.dir) throw new Error("Pick the folder first"); if (!(await canUse(CK.dir, "readwrite"))) throw new Error("Not allowed to change " + CK.dir.name); }
async function fcAction(a) {
  try {
    if (!CK.rows.length) { toast("Run the check first"); return; }
    const R = fcTargets(), name = CK.dir ? CK.dir.name : "";
    if (a === "accept") {
      if (CK.tool === "review") { const p = fcP.picked().map(i => CK.rows[i].key); if (!p.length) { toast("Pick what to forget"); return; } p.forEach(k => delete CK.acc[k]); await kvSet("fcAcc", CK.acc); fcRun(); return; }
      const p = fcP.picked().map(i => CK.rows[i]).filter(r => r.cls !== "ok"); if (!p.length) { toast("Pick the rows that are right as they are"); return; }
      const why = await askText("Accept " + p.length + " row" + (p.length > 1 ? "s" : ""), "Why is it right as it is? (optional)");
      if (why === null) return;
      for (const r of p) CK.acc[r.key] = { what: r.files[0] ? r.files[0].clean || r.files[0].name : r.key.split("|")[1], res: (r.cells[5] || r.cells[2] || "").replace(/<[^>]+>/g, ""), at: today(), why, tool: "Names" };
      await kvSet("fcAcc", CK.acc); for (const r of p) { r.accepted = true; r.cls = "ok"; } renderCheck(); toast(p.length + " accepted. It comes back if the finding changes"); return;
    }
    await needWrite(); let steps = [], title = "", note = "";
    if (a === "rename") { for (const r of R) for (const x of r.ren || []) steps.push({ op: "move", f: x.f, to: x.f.dir, toRel: x.f.dirPath, toSame: true, name: x.name }); title = "Rename in " + name; note = "Each file keeps its folder and gets the register's number and its revision."; }
    if (a === "super") {
      for (const r of R) { const old = r.files; for (const f of old) steps.push({ op: "move", f, toMake: [f.dir, "_Superseded"], toRel: (f.dirPath ? f.dirPath + "\\" : "") + "_Superseded", name: f.name }); }
      title = "Old revisions to _Superseded"; note = "Each old revision moves into a _Superseded folder next to it. The latest stays.";
    }
    if (a === "copy" || a === "move") {
      const files = [...new Set(R.flatMap(r => r.files))]; if (!files.length) { toast("No files in these rows"); return; }
      const dest = await pickDir("ltdest", "readwrite"); if (!dest) return; if (!(await canUse(dest, "readwrite"))) return;
      for (const f of files) { const sub = CK.tool === "sort" ? sortSub(f, f.key && reg(f.key), $("#fcSortBy").value) : ""; steps.push({ op: a, f, to: sub ? null : dest, toMake: sub ? [dest, sub] : null, toRel: dest.name + (sub ? "\\" + sub : ""), name: f.name }); }
      title = (a === "copy" ? "Copy " : "Move ") + files.length + " file" + (files.length > 1 ? "s" : "") + " to " + dest.name; note = a === "copy" ? "The originals stay." : "The files leave " + name + ".";
    }
    if (!steps.length) { toast("Nothing to " + (a === "rename" ? "rename" : a === "super" ? "move to _Superseded" : "do") + " in these rows"); return; }
    const done = await runSteps("fc", title, steps, note);
    if (done && done.length) { diary("file", "Folder Check: " + title + ", " + done.length + " file" + (done.length > 1 ? "s" : "") + " (" + done.slice(0, 5).map(d => d.name).join(", ") + (done.length > 5 ? ", …" : "") + ")"); toast(done.length + " done. Undo last run puts them back"); await fcRun(); }
    fcPickUI();
  } catch (e) { toast(e.message || String(e)); }
}
async function askText(title, label) { const ok = await dialog(title, '<div class="field"><span>' + esc(label) + '</span><input id="askT"></div>', "OK", "Cancel"); return ok ? $("#askT").value.trim() : null; }

$("#fcTools").onclick = e => { const b = e.target.closest("button"); if (b) fcTool(b.dataset.t); };
$("#fcPick").onclick = async () => { const d = await pickDir("ltout", "read"); if (!d) return; CK.dir = d; CK.files = null; $("#fcPath").textContent = d.name; kvSet("fcDir", d); fcRun(); };
$("#fcPickB").onclick = async () => { const d = await pickDir("ltout2", "read"); if (!d) return; CK.dirB = d; $("#fcPathB").textContent = d.name; };
$("#fcSortBy").onchange = () => { if (CK.tool === "sort" && CK.files) fcRun(); };
$("#fcRun").onclick = fcRun;
$("#fcF").onclick = e => { const b = e.target.closest("button"); if (!b) return; CK.f = b.dataset.f; $$("#fcF button").forEach(x => x.setAttribute("aria-pressed", x === b)); renderCheck(); };
$$("#fcAct [data-a]").forEach(b => b.onclick = () => fcAction(b.dataset.a));
$("#fcUndo").onclick = async () => { if (await undoRun("fc")) { diary("file", "Folder Check: undid the last run"); fcRun(); } fcPickUI(); };
async function initCheck() { CK.acc = (await kvGet("fcAcc")) || {}; const d = await kvGet("fcDir"); if (d) { CK.dir = d; $("#fcPath").textContent = d.name; } fcTool((await kvGet("fcTool")) || "quick"); }
