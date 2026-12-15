/* ---------- Folder Check: check an output folder, then fix it ----------
   Tools: Quick check (quick.js: against the MIDP, part of it, My list, My set, a task, one drawing),
   contents, compare two folders, names, superseded, sort & copy, review (what you accepted). Checking only reads. */
const CK = { dir: null, dirB: null, tool: "quick", rows: [], f: "all", files: null, filesFor: null, acc: {}, evAg: "folder", need: "" };
const FC_TOOLS = {
  quick: { run: "Check", cols: [] },
  every: { run: "Check every folder", cols: ["Folder", "Files", "Drawings", "Fine", "Missing", "Not on the list", "Other revision", "Duplicates", "Also flagged"] },
  review: { run: "Read again", cols: [] },
  swap: { run: "Check", cols: ["Model", "Clean file", "Old file", "What happens"] },
  contents: { run: "Read", cols: ["Drawing", "Title", "Revisions", "Files", "Types", "Folders"] },
  compare: { run: "Compare", cols: ["Drawing", "Title", "First folder", "Second folder", "Result"] },
  names: { run: "Check", cols: ["File", "Drawing", "Problem", "New name"] },
  super: { run: "Check", cols: ["Drawing", "Title", "Stays", "Old revisions", "Folder"] },
  sort: { run: "List", cols: ["File", "Drawing", "Revision", "Goes in"] },
  accepted: { run: "Show", cols: ["What", "Result", "Accepted"] }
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
      const lack = needTypes().filter(t => !typesOf(L).includes(t));
      rows.push({ key: "n|" + k, cls: r ? (lack.length ? "bad" : "ok") : "warn", files: L, sec: r ? (lack.length ? "Lacking a type" : r.cat || "On the register") : "Not on the register", cells: ['<span class="mono">' + esc(r ? r.num : L[0].clean) + "</span>", esc(r ? r.title : ""), revs.map(x => rv(x, x === top ? "" : "old")).join(" "), '<span class="num">' + L.length + "</span>", typesOf(L).map(t => '<span class="chip">' + t + "</span>").join(" ") + lack.map(t => ' <span class="st bad">No ' + t + "</span>").join(""), '<span class="mono muted">' + esc(dirs.slice(0, 2).join(", ")) + (dirs.length > 2 ? " +" + (dirs.length - 2) : "") + "</span>"] });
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
      let res, cls, chg = false; if (!a.length) { res = "Only in the second"; cls = "warn"; } else if (!b.length) { res = "Only in the first"; cls = "warn"; } else if (ra !== rb) { res = revCmpO(ra, rb) < 0 ? "Second is newer" : "First is newer"; cls = "bad"; }
      else { res = "Same revision"; cls = "ok"; for (const fa of a) { const fb = b.find(x => x.ext === fa.ext && x.rev === fa.rev); if (!fb) continue; try { if ((await fa.h.getFile()).size !== (await fb.h.getFile()).size) { chg = true; break; } } catch { } } if (chg) { res = "Same revision, file changed"; cls = "warn"; } }
      rows.push({ key: "m|" + k + "|" + res, cls, chg, files: [...a, ...b], sec: res, cells: ['<span class="mono">' + esc(r ? r.num : (a[0] || b[0]).clean) + "</span>", esc(r ? r.title : ""), a.length ? rv(ra) + ' <span class="muted small">' + typesOf(a).join(" ") + "</span>" : '<span class="muted">—</span>', b.length ? rv(rb) + ' <span class="muted small">' + typesOf(b).join(" ") + "</span>" : '<span class="muted">—</span>', '<span class="st ' + (cls === "bad" ? "warn" : cls) + '">' + res + "</span>"] });
    }
    const ORD = ["Second is newer", "First is newer", "Same revision, file changed", "Only in the first", "Only in the second", "Same revision"];
    rows.sort((a, b) => ORD.indexOf(a.sec) - ORD.indexOf(b.sec));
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
    /* as the toolbox (parts/superseded.html): one group per folder + drawing + file type; the kept file is your ★ choice (superseded.json keep),
       else the MIDP revision when keepBy is "midp", else the latest. Every other revision of that group moves */
    const rows = [], groups = {}, sn = SUPC.subName.toLowerCase();
    for (const f of files) { if (!f.key || !f.rev || f.sup || f.dirPath.toLowerCase().split("\\").includes(sn)) continue; const b = supBase(f);
      (groups[f.dirPath + "|" + b + "|" + f.ext] = groups[f.dirPath + "|" + b + "|" + f.ext] || []).push(f); }
    for (const g of Object.keys(groups).sort()) {
      const L = groups[g].sort((a, b) => revCmpO(b.rev, a.rev)); if (L.length < 2) continue;
      const k = L[0].key, r = reg(k), base = supBase(L[0]); let ix = -1, why = "latest", midp = "";
      const want = supWant(L[0].dirPath, base, L[0].ext); if (want) { ix = L.findIndex(f => f.rev.toUpperCase() === want.toUpperCase()); if (ix >= 0) why = "mine"; }
      if (ix < 0 && SUPC.keepBy === "midp") { const mr = r && r.rev ? String(r.rev).toUpperCase() : ""; if (mr) { ix = L.findIndex(f => f.rev.toUpperCase() === mr); if (ix >= 0) why = "midp"; else { why = "nomidp"; midp = mr; } } }
      if (ix < 0) ix = 0; const keepF = L[ix], keep = keepF.rev, old = L.filter(f => f !== keepF), newerKept = old.some(f => revCmpO(f.rev, keep) > 0), regNewer = r && r.rev && revCmpO(keep, r.rev) > 0;
      const kTxt = why === "mine" ? ' <span class="small">&#9733; kept, your choice in the toolbox</span>' : why === "midp" ? ' <span class="small">&#9733; kept, as the MIDP</span>' : why === "nomidp" ? ' <span class="muted small">latest</span> <span class="st warn">MIDP ' + esc(midp) + " not here</span>" : ' <span class="muted small">latest</span>';
      rows.push({ key: "s|" + g, cls: regNewer || newerKept ? "warn" : "warn", files: old, keep, why, sec: r ? r.cat || "On the register" : "Not on the register", cells: ['<span class="mono">' + esc(r ? r.num : L[0].clean) + "</span>", esc(r ? r.title : ""), rv(keep) + kTxt + (regNewer && why === "latest" ? ' <span class="st warn">register still says ' + esc(r.rev) + "</span>" : ""), [...new Set(old.map(f => f.rev))].map(x => rv(x, "old")).join(" ") + ' <span class="muted small">' + plural(old.length, "file") + (newerKept ? ", newer than the kept one" : "") + "</span>", '<span class="mono muted">' + esc(L[0].dirPath || "(top)") + "</span>"] });
    }
    return rows;
  },
  async sort(files) {
    const by = $("#fcSortBy").value, rows = [];
    for (const f of files) { if (f.sup) continue; const r = f.key && reg(f.key); const sub = sortSub(f, r, by);
      rows.push({ key: "t|" + f.path, cls: "info", files: [f], sub, sec: sub || "One folder", cells: ['<span class="mono">' + esc(f.path) + "</span>", r ? '<span class="mono">' + esc(r.num) + "</span>" : '<span class="muted">—</span>', f.rev ? rv(f.rev) : "", '<span class="dest">' + esc(sub || "(the folder you pick)") + "</span>"] }); }
    return rows;
  },
  /* every folder inside the picked one: a Quick check each, one line each */
  async every() {
    const subs = []; for await (const [n, h] of CK.dir.entries()) if (h.kind === "directory" && !SUP_DIR.test(n)) subs.push(h);
    subs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (!subs.length) throw new Error(CK.dir.name + " has no folders inside it. Use Quick check for it");
    const keep = { FL: QC.FL, M: QC.M, SEL: QC.SEL, ag: QC.cfg.against }, rows = [];
    if (CK.evAg === "folder") QC.cfg.against = { kind: "folder" };
    workStart("Checking every folder in " + CK.dir.name);
    try {
      for (let i = 0; i < subs.length; i++) {
        if (work.stop) break; const d = subs[i]; workStep(i, subs.length, d.name);
        const L = await walk(d, { sub: $("#fcSubs").checked, skipSup: true });
        for (const f of L) { try { const g = await f.h.getFile(); f.size = g.size; f.mod = g.lastModified; } catch { f.size = 0; } f.root = d; f.rel = f.dirPath; }
        QC.FL = L; qcAnalyse(); const o = QC.M, nd = Object.keys(o.byK).length, more = o.pair.length + o.empty.length + o.name.length + o.notDwg.length + o.loose.length;
        const bad = o.miss.length + o.dup.length + o.empty.length, warn = o.rev.length + o.notList.length + more, cls = !L.length ? "extra" : bad ? "bad" : warn ? "warn" : "ok";
        const n = (v, c) => v ? '<span class="num ' + c + '">' + v + "</span>" : '<span class="muted">0</span>';
        const also = [o.pair.length && o.pair.length + " missing a type", o.empty.length && o.empty.length + " empty", o.name.length && plural(o.name.length, "name not as the register", "names not as the register"), o.notDwg.length && plural(o.notDwg.length, "not a drawing", "not drawings"), o.loose.length && o.loose.length + " named differently"].filter(Boolean).join(", ");
        rows.push({ key: "e|" + d.name, cls, files: [], dirH: d, nf: L.length, sec: "Folders in " + CK.dir.name, sum: o, cells: ['<span class="mono evf">' + esc(d.name) + "</span>", '<span class="num">' + L.length + "</span>", '<span class="num">' + nd + "</span>", '<span class="num">' + o.ok.length + "/" + o.order.length + "</span>", n(o.miss.length, "bad-t"), n(o.notList.length, "warn-t"), QC.cfg.ignoreRev ? '<span class="muted">ignored</span>' : n(o.rev.length, "warn-t"), n(o.dup.length, "bad-t"), also ? '<span class="small warn-t">' + esc(also) + "</span>" : (L.length ? "" : '<span class="muted small">empty folder</span>')] });
      }
    } finally { workEnd(); QC.FL = keep.FL; QC.M = keep.M; QC.SEL = keep.SEL; QC.cfg.against = keep.ag; }
    if (work.stop) toast("Stopped. " + rows.length + " of " + subs.length + " folders checked");
    diary("check", "Checked every folder in " + CK.dir.name + ": " + rows.length + " folders, " + rows.filter(r => r.cls === "ok").length + " fine");
    return rows;
  },
  /* replace by file type, the toolbox's way: Model.nwd (clean) becomes Model.nwc; the old .nwc goes to _Replaced\<date> */
  async swap(files) {
    const F = SW.from, T = SW.to; CK.swExtra = 0;
    if (!/^[a-z0-9]{1,8}$/.test(F) || !/^[a-z0-9]{1,8}$/.test(T)) throw new Error("Type the two file types, letters or numbers, e.g. nwd and nwc");
    if (F === T) throw new Error("The two file types are the same");
    const byDir = new Map(), rows = [], sz = n => n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " B";
    for (const f of files) { if (f.sup) continue; const m = byDir.get(f.dir) || new Map(); m.set(f.name.toLowerCase(), f); byDir.set(f.dir, m); }
    for (const [, m] of byDir) for (const f of m.values()) {
      if (f.ext === T && !m.has((f.stem + "." + F).toLowerCase())) CK.swExtra++;
      if (f.ext !== F) continue;
      const d = m.get((f.stem + "." + T).toLowerCase()), a = await f.h.getFile(), b = d ? await d.h.getFile() : null;
      const g = !d ? "only" : b.lastModified > a.lastModified + 2000 ? "look" : "ok", rel = (f.dirPath ? f.dirPath + "\\" : "") + f.stem;
      const what = g === "only" ? "No ." + T + " there: the clean file is just renamed" : g === "look" ? "The ." + T + " is newer than the clean file. Exported again after you cleaned it? Pick it only if you are sure" : "The clean file replaces the old ." + T;
      rows.push({ key: "w|" + f.path, cls: g === "look" ? "warn" : "ok", files: [f], sw: { src: f, dst: d, g }, sec: g === "look" ? "To look at" : "Ready",
        cells: ['<span class="mono">' + esc(rel) + "</span>", esc(fmtMod(a.lastModified)) + ' <span class="muted small">' + sz(a.size) + "</span>", b ? esc(fmtMod(b.lastModified)) + ' <span class="muted small">' + sz(b.size) + "</span>" : '<span class="muted">—</span>', '<span class="st ' + (g === "look" ? "warn" : "ok") + '">' + esc(what) + "</span>"] });
    }
    return rows.sort((a, b) => (a.cls === "warn") - (b.cls === "warn") || a.key.localeCompare(b.key));
  },
  async accepted() {
    return Object.keys(CK.acc).sort().map(k => { const a = CK.acc[k]; return { key: k, cls: "ok", files: [], sec: a.tool || "Accepted", cells: ['<span class="mono">' + esc(a.what) + "</span>", '<span class="st warn">' + esc(a.res) + "</span>", '<span class="muted">' + esc(a.at) + (a.why ? ", " + esc(a.why) : "") + "</span>"] }; });
  }
};
function sortSub(f, r, by) { if (by === "type") return (f.ext || "other").toUpperCase(); if (by === "tower") return r && r.tower ? r.tower : "No tower"; if (by === "cat") return r && r.cat ? r.cat.replace(/[\\/:*?"<>|]/g, "-").slice(0, 60) : "Not on the register"; return ""; }

function fcTool(t) {
  if (!FC_TOOLS[t]) t = "quick";
  const was = CK.tool; CK.tool = t; CK.rows = []; $$("#fcTools button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === t));
  if (was && was !== t) setTimeout(() => fxEnter([$("#qcPane"), $("#rvPane"), $("#fcPane")].find(x => x && !x.hidden)), 0);
  $("#fcPane").dataset.t = t; $("#qcPane").hidden = t !== "quick"; $("#rvPane").hidden = t !== "review"; $("#fcPane").hidden = t === "quick" || t === "review";
  if (!CK.dir && !["quick", "review", "accepted"].includes(t) && QC.cfg && QC.cfg.dirs.length) { CK.dir = QC.cfg.dirs[0]; $("#fcPath").textContent = CK.dir.name; }
  $("#fcBW").hidden = t !== "compare"; $("#fcSortW").hidden = t !== "sort"; $("#fcSwapW").hidden = t !== "swap"; $("#fcEvW").hidden = t !== "every"; $("#fcRevW").hidden = t !== "super"; $("#fcNeedW").hidden = t !== "contents";
  $("#fcRun").textContent = FC_TOOLS[t].run; $("#fcFilt").hidden = t === "accepted" || t === "swap"; $("#toast").classList.remove("on");
  { const xb = $('#fcF [data-f="extra"]'); xb.hidden = t === "compare"; xb.textContent = t === "contents" ? "Not on the register" : "Not on the list"; if (xb.hidden && CK.f === "extra") { CK.f = "all"; $$("#fcF button").forEach(x => x.setAttribute("aria-pressed", x.dataset.f === "all")); }
    $("#fcHint").textContent = t === "contents" || t === "compare" ? "Drag over cells or pick rows. Ctrl+C copies" : "Drag over cells or pick rows, then choose a fix. Ctrl+C copies"; }
  const show = { rename: t === "names", super: t === "super", swap: t === "swap", openq: t === "every", copy: !["accepted", "every", "swap"].includes(t), move: !["accepted", "compare", "every", "swap"].includes(t), accept: t === "names" || t === "accepted" };
  $$("#fcAct [data-a]").forEach(b => b.hidden = !show[b.dataset.a]);
  $('#fcAct [data-a="accept"]').textContent = t === "accepted" ? "Forget" : "Accept";
  $('#fcAct [data-a="copy"]').textContent = t === "sort" ? "Copy, sorted, to…" : "Copy to…";
  $('#fcAct [data-a="move"]').textContent = t === "sort" ? "Move, sorted, to…" : "Move to…";
  $("#fcNote").textContent = t === "every" ? "Checking only reads. Each folder inside the one you pick gets a Quick check of its own, one line each. Click a line to open that folder in Quick check"
    : t === "swap" ? "Each clean file becomes the old type: the old one goes to a _Replaced folder next to it (dated), then the clean one takes its name. Checked first, never overwritten, nothing deleted. Undo puts both back"
    : "Checking only reads. A fix shows a check list first, then Run. Nothing is overwritten: a file that is already there is skipped. Undo puts the last run back";
  kvSet("fcTool", t); renderCheck(); if (t === "accepted") fcRun(); if (t === "review") rvShow();
}
async function fcRun() {
  try {
    if (CK.tool === "quick") { qcRun(); return; }
    if (CK.tool === "review") { await rvRead(); return; }
    if (CK.tool === "super") { try { const o = await readJson("superseded.json", {}); if (o.order) REV_ORD = String(o.order); supLoad(o); } catch { } }
    if (CK.tool === "compare" && (!CK.dir || !CK.dirB)) { CK.rows = []; renderCheck(); return; }
    if (CK.tool !== "accepted") { if (!CK.dir) { toast("Pick the folder first"); return; } if (CK.tool !== "every") await readFolder(CK.dir, true); else if (!(await canUse(CK.dir, "read"))) throw new Error("Not allowed to read " + CK.dir.name); }
    CK.rows = await TOOLS_RUN[CK.tool](CK.files || []);
    for (const r of CK.rows) if (CK.acc[r.key] && CK.tool !== "accepted") { r.accepted = true; r.cls = "ok"; }
    renderCheck();
  } catch (e) { toast(e.message || String(e)); }
}
function counts() { const R = CK.rows; return { all: R.length, ok: R.filter(r => r.cls === "ok").length, warn: R.filter(r => r.cls === "warn").length, bad: R.filter(r => r.cls === "bad").length, extra: R.filter(r => r.cls === "extra").length }; }
function sumText() { const c = counts(); return c.ok + " fine, " + c.warn + " to look at, " + c.bad + " to fix, " + c.extra + " not on the list"; }
function renderCheck() {
  $("#fcKept").textContent = (Object.keys(CK.acc).length + Object.keys(QC.acc).length) || "";
  if (CK.tool === "quick") { if (QC.cfg) qcBar(); return; }
  if (CK.tool === "review") return;
  $("#fcHead").innerHTML = "<tr>" + FC_TOOLS[CK.tool].cols.map(c => "<th>" + c + "</th>").join("") + "</tr>";
  const c = counts(), t = CK.tool, n = CK.files ? CK.files.length : 0;
  const nChg = CK.rows.filter(r => r.chg).length;
  const S4 = t === "contents" ? [["Drawings", c.all - c.extra], ["On the register", c.ok + c.bad, "ok"], ["Not on the register", c.warn, "warn"]].concat(CK.need ? [["Lacking a type", c.bad, "bad"]] : []).concat([["No number", c.extra], ["Files read", n]])
    : t === "compare" && nChg ? [["Drawings", c.all], ["Same", c.ok, "ok"], ["Only in one", c.warn - nChg, "warn"], ["Same revision, file changed", nChg, "warn"], ["Different revision", c.bad, "warn"]]
    : t === "compare" ? [["Drawings", c.all], ["Same", c.ok, "ok"], ["Only in one", c.warn, "warn"], ["Different revision", c.bad, "warn"]]
    : t === "names" ? [["Names to fix", c.warn, "warn"], ["To look at", c.extra], ["Files read", n]]
    : t === "super" ? [["Drawings with old revisions", c.all, "warn"], ["Old files", CK.rows.reduce((a, r) => a + r.files.length, 0)], ["Newer than the register", c.bad, "warn"]]
    : t === "sort" ? [["Files", c.all], ["Folders", new Set(CK.rows.map(r => r.sub)).size]]
    : t === "every" ? [["Folders", c.all], ["Fine", c.ok, "ok"], ["To look at", c.warn, "warn"], ["To fix", c.bad, "bad"], ["Files read", CK.rows.reduce((a, r) => a + r.nf, 0)]]
    : t === "swap" ? [["Clean files", c.all], ["Ready", c.ok, "ok"], ["To look at", c.warn, "warn"], ["Old files without a clean one", CK.swExtra || 0]] : [["Accepted", c.all]];
  $("#fcSum").innerHTML = S4.map(x => '<div class="' + (x[2] || "") + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>").join("");
  const rows = CK.rows.map((r, i) => [r, i]).filter(([r]) => inF(r));
  const cols = FC_TOOLS[t].cols.length; let h = "", sec = null;
  for (const [r, i] of rows.slice(0, 3000)) {
    if (r.sec !== sec) { sec = r.sec; h += '<tr class="sec"><td colspan="' + cols + '">' + esc(sec || "") + "</td></tr>"; }
    const cells = r.accepted ? r.cells.map((x, j) => j === 2 && t === "names" ? '<span class="st ok">Accepted</span>' : x) : r.cells;
    h += '<tr data-i="' + i + '">' + cells.map(x => "<td>" + x + "</td>").join("") + "</tr>";
  }
  $("#fcBody").innerHTML = h || '<tr><td colspan="' + cols + '" class="empty">' + (CK.rows.length ? "Nothing in this filter" : t === "accepted" ? "Nothing accepted yet. Accept a row in Names when it is right as it is. Quick check keeps its own accepted list, under Against" : t === "compare" && CK.dir && !CK.dirB ? "Pick the second folder to compare with" : CK.dir ? "Click " + FC_TOOLS[t].run : "Pick the folder to check. Checking only reads it") + "</td></tr>";
  fcP.reset();
}
function fcPickUI() { const n = fcP.picked().length; $("#fcN").textContent = n ? n + " picked" : CK.tool === "swap" ? "None picked = every ready row" : "None picked = every row"; $("#fcUndo").disabled = !(RUN.last.fc && RUN.last.fc.done.length); }
const fcP = gridPicker($("#fcTab"), { id: "fcTab", onChange: () => fcPickUI() });
const inF = r => CK.f === "all" || (CK.f === "fix" && (r.cls === "warn" || r.cls === "bad")) || (CK.f === "ok" && r.cls === "ok") || (CK.f === "extra" && (CK.tool === "contents" ? r.cls === "warn" : r.cls === "extra"));
function fcTargets() { const p = fcP.picked(); if (p.length) return p.map(i => CK.rows[i]); return CK.rows.filter(r => inF(r) && !r.accepted); }
async function needWrite() { if (!CK.dir) throw new Error("Pick the folder first"); if (!(await canUse(CK.dir, "readwrite"))) throw new Error("Not allowed to change " + CK.dir.name); }
async function fcAction(a) {
  try {
    if (!CK.rows.length) { toast("Run the check first"); return; }
    const R = fcTargets(), name = CK.dir ? CK.dir.name : "";
    if (a === "accept") {
      if (CK.tool === "accepted") { const p = fcP.picked().map(i => CK.rows[i].key); if (!p.length) { toast("Pick what to forget"); return; } p.forEach(k => delete CK.acc[k]); await kvSet("fcAcc", CK.acc); fcRun(); return; }
      const p = fcP.picked().map(i => CK.rows[i]).filter(r => r.cls !== "ok"); if (!p.length) { toast("Pick the rows that are right as they are"); return; }
      const why = await askText("Accept " + p.length + " row" + (p.length > 1 ? "s" : ""), "Why is it right as it is? (optional)");
      if (why === null) return;
      for (const r of p) CK.acc[r.key] = { what: r.files[0] ? r.files[0].clean || r.files[0].name : r.key.split("|")[1], res: (r.cells[5] || r.cells[2] || "").replace(/<[^>]+>/g, ""), at: today(), why, tool: "Names" };
      await kvSet("fcAcc", CK.acc); for (const r of p) { r.accepted = true; r.cls = "ok"; } renderCheck(); toast(p.length + " accepted. It comes back if the finding changes"); return;
    }
    if (a === "openq") { const p = fcP.picked().map(i => CK.rows[i]); if (!p.length) { toast("Pick a folder line first"); return; } evOpen(p[0]); return; }
    await needWrite(); let steps = [], title = "", note = "";
    if (a === "swap") {
      const P = fcP.picked().map(i => CK.rows[i]), L = P.length ? P : CK.rows.filter(r => r.sw && r.sw.g !== "look"), d0 = new Date(), dt = today() + " " + pad(d0.getHours()) + "." + pad(d0.getMinutes()) + "." + pad(d0.getSeconds());
      for (const r of L) { const { src, dst } = r.sw, nm = dst ? dst.name : src.stem + "." + SW.to; let free = null;
        if (dst) { free = { op: "move", f: dst, toMake: [dst.dir, "_Replaced\\" + dt], toRel: (dst.dirPath ? dst.dirPath + "\\" : "") + "_Replaced\\" + dt, name: dst.name }; steps.push(free); }
        steps.push({ op: SW.keep ? "copy" : "move", f: src, to: src.dir, toRel: src.dirPath, toSame: !SW.keep, name: nm, freedBy: free }); }
      try { await update("swap.json", d => { if (d.from === SW.from && d.to === SW.to && !!d.keep === SW.keep) return false; d.from = SW.from; d.to = SW.to; d.keep = SW.keep; }, {}); } catch { }
      title = "Replace " + L.length + " ." + SW.to + " with the clean ." + SW.from; note = "The old ." + SW.to + " goes to _Replaced\\" + dt + " next to it" + (SW.keep ? ", and the clean ." + SW.from + " is copied, so it stays." : ", then the clean ." + SW.from + " takes its name.") + " Nothing is deleted.";
    }
    if (a === "rename") { for (const r of R) for (const x of r.ren || []) steps.push({ op: "move", f: x.f, to: x.f.dir, toRel: x.f.dirPath, toSame: true, name: x.name }); title = "Rename in " + name; note = "Each file keeps its folder and gets the register's number and its revision."; }
    if (a === "super") {
      let cen = null; if (SUPC.where === "central") { cen = await kvGet("supCentral"); const msg = "<p>The toolbox moves old revisions to one central folder" + (SUPC.central ? ": <b>" + esc(SUPC.central) + "</b>" : "") + ".</p><p>" + (cen ? "This browser uses <b>" + esc(cen.name) + "</b>." : "Pick that folder once, so the moves go there too.") + "</p>";
        const use = await dialog("Central folder", msg, cen ? "Use " + cen.name : "Pick it", cen ? "Pick another" : "Cancel"); if (!cen && !use) return; if (!cen || !use) { const d = await pickDir("ltcentral", "readwrite"); if (!d) return; cen = d; kvSet("supCentral", d); } if (!(await canUse(cen, "readwrite"))) return; }
      for (const r of R) { const old = r.files; for (const f of old) steps.push(cen ? { op: "move", f, to: cen, toRel: SUPC.central || cen.name, name: f.name } : { op: "move", f, toMake: [f.dir, SUPC.subName], toRel: (f.dirPath ? f.dirPath + "\\" : "") + SUPC.subName, name: f.name }); }
      title = "Old revisions to " + (cen ? cen.name : SUPC.subName); note = (cen ? "Each old revision moves to the central folder " + (SUPC.central || cen.name) + "." : "Each old revision moves into a " + SUPC.subName + " folder next to it.") + " The kept revision stays (&#9733; = your choice in the toolbox, or the MIDP).";
    }
    if (a === "copy" || a === "move") {
      const files = [...new Set(R.flatMap(r => r.files))]; if (!files.length) { toast("No files in these rows"); return; }
      const dest = await pickDir("ltdest", "readwrite"); if (!dest) return; if (!(await canUse(dest, "readwrite"))) return;
      for (const f of files) { const sub = CK.tool === "sort" ? sortSub(f, f.key && reg(f.key), $("#fcSortBy").value) : ""; steps.push({ op: a, f, to: sub ? null : dest, toMake: sub ? [dest, sub] : null, toRel: dest.name + (sub ? "\\" + sub : ""), name: f.name }); }
      title = (a === "copy" ? "Copy " : "Move ") + files.length + " file" + (files.length > 1 ? "s" : "") + " to " + dest.name; note = a === "copy" ? "The originals stay." : "The files leave " + name + ".";
    }
    if (!steps.length) { toast("Nothing to " + (a === "swap" ? "replace" : a === "rename" ? "rename" : a === "super" ? "move to " + SUPC.subName : "do") + " in these rows"); return; }
    const done = await runSteps("fc", title, steps, note);
    if (a === "swap" && done && done.length) { try { await update("swap.json", d => { d.coreLast = { at: stamp(), folder: CK.dir.name, items: done.map(x => ({ name: x.name, from: (x.from && x.from.name) || "", to: x.to.name, op: x.op })) }; }, {}); } catch { } }
    if (done && done.length) { diary("file", "Folder Check: " + title + ", " + done.length + " file" + (done.length > 1 ? "s" : "") + " (" + done.slice(0, 5).map(d => d.name).join(", ") + (done.length > 5 ? ", …" : "") + ")"); toast(done.length + " done. Undo last run puts them back"); await fcRun(); }
    fcPickUI();
  } catch (e) { toast(e.message || String(e)); }
}
async function askText(title, label) { const ok = await dialog(title, '<div class="field"><span>' + esc(label) + '</span><input id="askT"></div>', "OK", "Cancel"); return ok ? $("#askT").value.trim() : null; }

$("#fcTools").onclick = e => { const b = e.target.closest("button"); if (b) fcTool(b.dataset.t); };
$("#fcPick").onclick = async () => { const d = await pickDir("ltout", "read"); if (!d) return; CK.dir = d; CK.files = null; $("#fcPath").textContent = d.name; kvSet("fcDir", d); fcRun(); };
$("#fcPickB").onclick = async () => { const d = await pickDir("ltout2", "read"); if (!d) return; CK.dirB = d; $("#fcPathB").textContent = d.name; if (CK.tool === "compare" && CK.dir) fcRun(); };
$("#fcSortBy").onchange = () => { if (CK.tool === "sort" && CK.files) fcRun(); };
$("#fcRun").onclick = () => { if (CK.tool === "compare" && CK.dir && !CK.dirB) toast("Pick the second folder first"); fcRun(); };
$("#fcF").onclick = e => { const b = e.target.closest("button"); if (!b) return; CK.f = b.dataset.f; $$("#fcF button").forEach(x => x.setAttribute("aria-pressed", x === b)); renderCheck(); };
$$("#fcAct [data-a]").forEach(b => b.onclick = () => fcAction(b.dataset.a));
$("#fcUndo").onclick = async () => { if (await undoRun("fc")) { diary("file", "Folder Check: undid the last run"); fcRun(); } fcPickUI(); };
async function initCheck() { await runLoad(); CK.acc = (await kvGet("fcAcc")) || {}; await initFc2(); const d = await kvGet("fcDir"); if (d) { CK.dir = d; $("#fcPath").textContent = d.name; } fcTool((await kvGet("fcTool")) || "quick"); }

/* ---------- the toolbox's revision order (Superseded): letter group T, P, C (changeable), then the number. superseded.json "order" ---------- */
let REV_ORD = "T, P, C";
function revKey(r) { const m = /^([A-Z]{1,2})?(\d{1,3})$/i.exec(String(r || "")); if (!m) return -1; const ord = REV_ORD.toUpperCase().split(/[\s,>]+/).filter(Boolean), g = m[1] ? ord.indexOf(m[1].toUpperCase()) : -1; return (g < 0 ? (m[1] ? 50 : 0) : g + 1) * 10000 + parseInt(m[2], 10); }
function revCmpO(a, b) { const x = revKey(a), y = revKey(b); return x < 0 || y < 0 ? revCmp(a, b) : x - y; }
const needTypes = () => CK.need.toUpperCase().split(/[\s,;.]+/).filter(Boolean);
/* replace by file type: settings shared with the toolbox (swap.json from / to / keep) */
const SW = { from: "nwd", to: "nwc", keep: false };
const cleanExt = v => String(v || "").trim().replace(/^\.+/, "").toLowerCase();
async function swSave() { SW.from = cleanExt($("#swFrom").value) || SW.from; SW.to = cleanExt($("#swTo").value) || SW.to; SW.keep = $("#swKeep").checked; $("#swFrom").value = SW.from; $("#swTo").value = SW.to;
  try { await update("swap.json", d => { d.from = SW.from; d.to = SW.to; d.keep = SW.keep; }, {}); } catch (e) { toast(e.message); } if (CK.tool === "swap" && CK.dir) fcRun(); }
$("#swFrom").onchange = swSave; $("#swTo").onchange = swSave; $("#swKeep").onchange = swSave;
$("#revOrd").onchange = async () => { const v = $("#revOrd").value.trim().toUpperCase() || "T, P, C"; REV_ORD = v; $("#revOrd").value = v; try { await update("superseded.json", d => { d.order = v; }, {}); } catch (e) { toast(e.message); } if (CK.tool === "super" && CK.dir) fcRun(); };
$("#needT").onchange = async () => { CK.need = $("#needT").value.trim().toLowerCase(); await kvSet("needT", CK.need); if (CK.tool === "contents" && CK.dir) fcRun(); };
/* every folder: against what each holds, or Quick check's list. A click on a line opens that folder in Quick check */
$("#evAg").onclick = e => { const b = e.target.closest("[data-a]"); if (!b) return; CK.evAg = b.dataset.a; kvSet("evAg", CK.evAg); $$("#evAg button").forEach(x => x.setAttribute("aria-pressed", x === b)); if (CK.tool === "every" && CK.rows.length) fcRun(); };
async function evOpen(r) { if (!r || !r.dirH) return; QC.cfg.dirs = [r.dirH]; if (CK.evAg === "folder") QC.cfg.against = { kind: "folder" }; await qcSave(); qcClear(); fcTool("quick"); await qcRun(); toast("Quick check: " + r.dirH.name); }
$("#fcBody").addEventListener("click", e => { if (CK.tool !== "every" || e.ctrlKey || e.shiftKey || e.metaKey) return; const tr = e.target.closest("tr[data-i]"); if (tr) evOpen(CK.rows[+tr.dataset.i]); });
async function initFc2() {
  try { const o = await readJson("swap.json", {}); SW.from = cleanExt(o.from) || "nwd"; SW.to = cleanExt(o.to) || "nwc"; SW.keep = !!o.keep; } catch { }
  $("#swFrom").value = SW.from; $("#swTo").value = SW.to; $("#swKeep").checked = SW.keep;
  try { const o = await readJson("superseded.json", {}); if (o.order) REV_ORD = String(o.order); supLoad(o); } catch { } $("#revOrd").value = REV_ORD;
  CK.need = (await kvGet("needT")) || ""; $("#needT").value = CK.need;
  CK.evAg = (await kvGet("evAg")) || "folder"; $$("#evAg button").forEach(x => x.setAttribute("aria-pressed", x.dataset.a === CK.evAg));
  RV.me = (await kvGet("rvMe")) || ""; $("#rvMe").value = RV.me; const l = await kvGet("rvLast"); if (l && l.h) { RV.dir = l.h; RV.full = l.full || ""; }
}

/* ---------- Review: a folder someone sent you becomes a checklist (the toolbox's Review) ----------
   Each line: To check / Checked / Comments / Not OK, a note, who and when. Saved in the toolbox's review.json,
   under the folder's full path (lower case), with the same fields, so both show the same marks. */
const RV_ST = [["", "To check"], ["ok", "Checked"], ["cm", "Comments"], ["no", "Not OK"]];
const rvName = st => (RV_ST.find(x => x[0] === (st || "")) || RV_ST[0])[1];
const RV = { dir: null, full: "", key: "", R: null, store: null, lines: [], shown: [], f: "all", q: "", top: true, me: "", cur: -1 };
const rvIt = L => (RV.R && RV.R.items && RV.R.items[L.key]) || {};
const rvGrp = () => RV.store && RV.store.grp != null ? RV.store.grp : "typo";
function rvInfo(L) { if (L.inf !== undefined) return L.inf; const k = parseName(L.name + ".x").key, d = k && S.P && S.P.drawings[k]; return (L.inf = d ? { tower: d.tower || "", typo: d.typo && d.typo !== "-" ? d.typo : "", model: modelOf(d) || "", title: d.title || "" } : null); }
/* save into review.json, fresh from disk; makes this folder's review the first time */
async function rvSave(key, fn) {
  const o = await update("review.json", d => { d.reviews = d.reviews || {}; let r = d.reviews[key];
    if (!r) r = d.reviews[key] = { folder: RV.full || (RV.dir ? RV.dir.name : key), from: "", title: "", made: today(), by: $("#rvByDwg").checked ? "drawing" : "file", subs: $("#rvSubs").checked, items: {}, seen: {} };
    r.items = r.items || {}; r.seen = r.seen || {}; if (RV.full && key === RV.key) { r.folder = RV.full; d.last = RV.full; } return fn(r, d); }, {});
  RV.store = o; if (key === RV.key) RV.R = o.reviews[key]; return o.reviews[key];
}
async function rvRemember() { const L = ((await kvGet("rvRecent")) || []).filter(x => x && x.h); const out = [{ h: RV.dir, full: RV.full, key: RV.key }];
  for (const x of L) { try { if (!(await x.h.isSameEntry(RV.dir))) out.push(x); } catch { } } await kvSet("rvRecent", out.slice(0, 12)); await kvSet("rvLast", { h: RV.dir, full: RV.full }); }
/* open a folder: its review (found by the full path, or by the folder name when only one review has it) */
async function rvOpen(dir, full) {
  if (!(await canUse(dir, "read"))) { toast("Not allowed to read " + dir.name); return; }
  RV.dir = dir; RV.R = null; RV.cur = -1; RV.store = await readJson("review.json", {}); const revs = RV.store.reviews || {};
  full = String(full || "").trim().replace(/[\\/]+$/, ""); let key = full.toLowerCase();
  if (!key) { const nm = dir.name.toLowerCase(), hit = Object.keys(revs).filter(k => k === nm || k.endsWith("\\" + nm)); if (hit.length === 1) { key = hit[0]; full = /\\/.test(revs[key].folder || "") ? revs[key].folder : ""; } }
  RV.full = full; RV.key = key || dir.name.toLowerCase(); await rvRemember(); await rvRead();
}
async function rvShow() { if (RV.dir && !RV.R) { try { await rvOpen(RV.dir, RV.full); } catch (e) { toast(e.message); rvDraw(); } } else rvDraw(); }
/* read the folder: one line per drawing (same folder + same name without the type) or per file. NEW = first seen after the review began */
async function rvRead() {
  if (!RV.dir) { toast("Pick the folder to review"); rvDraw(); return; }
  const R0 = (RV.store && RV.store.reviews || {})[RV.key]; if (R0) { $("#rvSubs").checked = R0.subs !== false; $("#rvByDwg").checked = R0.by !== "file"; }
  const deep = $("#rvSubs").checked, perDwg = $("#rvByDwg").checked; let files;
  if (!(await canUse(RV.dir, "read"))) { toast("Not allowed to read " + RV.dir.name); return; }
  workStart("Reading " + RV.dir.name); try { await htaSkipLoad(); files = await walk(RV.dir, { sub: deep, hta: true }); } finally { workEnd(); }
  const by = {}, lines = [];
  for (const f of files) { if (/^_review/i.test(f.name)) continue; const dot = f.name.lastIndexOf("."), base = !perDwg || dot <= 0 ? f.name : f.name.slice(0, dot), ext = dot > 0 ? f.name.slice(dot + 1).toLowerCase() : "", key = ((f.dirPath ? f.dirPath + "\\" : "") + base).toLowerCase();
    let L = by[key]; if (!L) { L = by[key] = { key, name: base, rel: f.dirPath, files: [], types: [] }; lines.push(L); } L.files.push(f); if (ext && !L.types.includes(ext)) L.types.push(ext); }
  const now = Date.now(), R = await rvSave(RV.key, r => { const first = !r.started; if (first) r.started = now; let ch = first; for (const L of lines) if (!r.seen[L.key]) { r.seen[L.key] = first ? r.started : now; ch = true; } return ch ? undefined : false; });
  for (const L of lines) L.isNew = (R.seen[L.key] || 0) > R.started;
  for (const k in R.items) if (!by[k] && R.items[k].st) lines.push({ key: k, name: R.items[k].name || k, rel: R.items[k].rel || "", files: [], types: [], gone: true });
  lines.sort((a, b) => (a.rel + "\\" + a.name).toLowerCase().localeCompare((b.rel + "\\" + b.name).toLowerCase(), undefined, { numeric: true }));
  RV.lines = lines; RV.cur = -1; rvDraw();
}
function rvCounts() { const n = { all: 0, left: 0, ok: 0, cm: 0, no: 0, nw: 0 }; for (const L of RV.lines) { if (L.gone) continue; const st = rvIt(L).st || ""; n.all++; if (!st) n.left++; else n[st]++; if (L.isNew) n.nw++; } return n; }
function rvPass(L) { const st = rvIt(L).st || "", v = RV.f;
  if (v === "left" && (st || L.gone)) return false; if (v === "done" && st !== "ok") return false; if (v === "cm" && st !== "cm" && st !== "no") return false;
  const ws = RV.q.toLowerCase().split(/\s+/).filter(Boolean); if (ws.length) { const f = rvInfo(L) || {}, h = (L.rel + " " + L.name + " " + (rvIt(L).note || "") + " " + [f.tower, f.typo, f.model].join(" ")).toLowerCase(); if (!ws.every(w => h.includes(w))) return false; }
  return true; }
const rvWhen = it => it.st ? esc((it.by ? it.by + ", " : "") + (it.at ? niceD(it.at.slice(0, 10)).replace(" " + today().slice(0, 4), "") + " " + it.at.slice(11, 16) : "")) : "";
const rvCells = it => { const st = it.st || ""; return ['<span class="rvst s-' + (st || "to") + '">' + rvName(st) + "</span>", esc(it.note || ""), rvWhen(it)]; };
function rvRow(L, i) { const it = rvIt(L), f = rvInfo(L), c = rvCells(it);
  return '<tr data-i="' + i + '" class="' + (L.gone ? "gone" : "") + '"><td class="mono" title="' + esc(L.name) + '">' + esc(L.name) + (L.isNew ? ' <span class="tag new">new</span>' : "") + (L.gone ? ' <span class="tag">not in the folder now</span>' : "") + "</td><td" + (f ? ' title="' + esc(f.title) + '">' + esc([f.tower, f.typo, f.model].filter(Boolean).join(" · ")) : ' class="muted" title="Not on the register">–') + "</td><td>" + L.types.map(t => '<span class="chip">' + esc(t.toUpperCase()) + "</span>").join(" ") +
    '</td><td>' + c[0] + '</td><td class="rvnt" title="' + esc(it.note || "") + '">' + c[1] + '</td><td class="muted small">' + c[2] + '</td><td class="mono muted">' + esc(L.rel) + "</td></tr>"; }
function rvDraw() {
  $("#rvPath").textContent = RV.dir ? RV.dir.name : "None picked"; $("#rvFull").value = RV.full; $("#rvKeyN").textContent = !RV.dir ? "" : RV.full ? "The toolbox shows the same marks" : "Add the full path so the toolbox's Review shows these marks too";
  $$("#rvF button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === RV.f)); $$("#rvG button").forEach(b => b.setAttribute("aria-pressed", b.dataset.g === rvGrp()));
  const R = RV.R; $("#rvFrom").value = R ? R.from || "" : ""; $("#rvAbout").value = R ? R.title || "" : "";
  if (!R) { $("#rvSum").innerHTML = '<b>Review a folder</b><p class="muted small">Someone sent you drawings to check? Pick their folder: every drawing in it becomes a line. Pick lines like My sets, then Space = checked, C = comments, X = not OK, N = a note. It is remembered, so you can stop and carry on later; files that arrive later show as new.</p>';
    $("#rvBody").innerHTML = '<tr><td colspan="7" class="empty">' + (RV.dir ? "Click Read again" : "Pick the folder to review") + "</td></tr>"; RV.shown = []; rvGrid.reset(); rvSide(); return; }
  rvSum();
  let L = RV.lines.filter(rvPass), split = -1;
  if (RV.top) { const a = L.filter(x => !rvIt(x).st && !x.gone), b = L.filter(x => rvIt(x).st || x.gone); L = a.concat(b); split = a.length && b.length ? a.length : -1; }
  RV.shown = L; let h = "";
  L.forEach((x, i) => { if (split > 0 && i === 0) h += '<tr class="sec"><td colspan="7">To check (' + split + ")</td></tr>"; if (split > 0 && i === split) h += '<tr class="sec"><td colspan="7">Reviewed (' + (L.length - split) + ")</td></tr>"; h += rvRow(x, i); });
  $("#rvBody").innerHTML = h || '<tr><td colspan="7" class="empty">' + (RV.lines.length ? "Nothing here with this filter" : "No files in this folder") + "</td></tr>";
  $("#rvN").textContent = L.length + " line" + (L.length === 1 ? "" : "s"); RV.cur = -1; rvGrid.reset(); rvSide();
}
function rvSum() { const n = rvCounts(), d = n.ok + n.cm + n.no, pc = n.all ? Math.round(d * 100 / n.all) : 0, w = v => n.all ? (v * 100 / n.all).toFixed(2) : 0;
  $("#rvSum").innerHTML = '<div class="rvh"><b>' + d + " of " + n.all + " reviewed</b><span class=\"num muted\">" + pc + "%</span>" + (n.nw ? '<span class="tag new">' + n.nw + " new</span>" : "") + '<span class="sp"></span><span class="mono muted small rvt" title="' + esc(RV.R.folder || "") + '">' + esc(RV.R.title || RV.R.folder || "") + "</span></div>" +
    '<div class="rvbar"><i class="ok" style="width:' + w(n.ok) + '%"></i><i class="cm" style="width:' + w(n.cm) + '%"></i><i class="no" style="width:' + w(n.no) + '%"></i></div>' +
    '<div class="rvleg small"><span><i class="dot todo"></i>To check <b class="num">' + n.left + '</b></span><span><i class="dot ok"></i>Checked <b class="num">' + n.ok + '</b></span><span><i class="dot warn"></i>Comments <b class="num">' + n.cm + '</b></span><span><i class="dot bad"></i>Not OK <b class="num">' + n.no + "</b></span></div>"; }
/* picked lines (or the current one) */
function rvPicked() { const P = rvGrid.picked().map(i => RV.shown[i]).filter(Boolean); if (!P.length && RV.cur >= 0 && RV.shown[RV.cur]) P.push(RV.shown[RV.cur]); return P; }
function rvSide() {
  if (!RV.R) { $("#rvPk").innerHTML = '<div class="empty small">Pick the folder someone sent you. Each drawing becomes a line to check.</div>'; $("#rvBars").innerHTML = ""; $("#rvBarsF").textContent = ""; return; }
  const P = rvPicked(), h = [];
  if (!P.length) h.push('<p class="muted small">Click a line to pick it (Ctrl, Shift for more), then <span class="kc">Space</span> checked, <span class="kc">C</span> comments, <span class="kc">X</span> not OK.</p>');
  else {
    if (P.length === 1) { const L = P[0], f = rvInfo(L), it = rvIt(L);
      h.push('<div class="rvpn mono" title="' + esc(L.name) + '">' + esc(L.name) + "</div>" + (f ? '<div class="muted small">' + esc([f.tower, f.typo, f.title].filter(Boolean).join(" · ")) + "</div>" : "") + '<div class="rvfs">' + L.files.map((x, i) => '<button class="lk" data-pf="' + i + '" title="' + (/\.pdf$/i.test(x.name) ? "Open the PDF in a new tab" : "Only PDFs open here") + '">' + esc(x.name) + "</button>").join("") + "</div>" + (it.st ? '<div class="muted small">' + esc(rvName(it.st)) + (it.by || it.at ? ", " + rvWhen(it) : "") + "</div>" : "")); }
    else h.push('<div class="rvpn">' + P.length + " lines picked</div>");
    const st1 = P.length === 1 ? rvIt(P[0]).st || "" : null;
    h.push('<div class="rvbtns">' + [["ok", "Checked", "Space"], ["cm", "Comments", "C"], ["no", "Not OK", "X"]].map(([k, l, kb]) => '<button class="btn sm" data-k="' + k + '" aria-pressed="' + (st1 === k) + '">' + l + ' <span class="kc">' + kb + "</span></button>").join("") + '<button class="btn sm ghost" data-k="">Back to To check</button></div>');
    h.push('<textarea class="ctl rvnote" id="rvNote" placeholder="Note' + (P.length > 1 ? " for all " + P.length : "") + ' (N)">' + esc(P.length === 1 ? rvIt(P[0]).note || "" : "") + "</textarea>");
  }
  $("#rvPk").innerHTML = h.join(""); rvBars();
}
function rvBars() { const g = rvGrp(), G = {}, ord = []; let D = 0, T = 0;
  const key = L => { if (!g) return ""; const f = rvInfo(L); if (!f) return "Not on the register"; return f[g] || ({ tower: "No tower", typo: "No typology", model: "No model" })[g] || "Not set"; };
  for (const L of RV.lines) { if (L.gone) continue; const k = key(L); if (!G[k]) { G[k] = { d: 0, t: 0 }; ord.push(k); } G[k].t++; T++; if (rvIt(L).st) { G[k].d++; D++; } }
  const odd = k => /^(No |Not on the register|Not set)/.test(k); ord.sort((p, q) => odd(p) !== odd(q) ? (odd(p) ? 1 : -1) : p.localeCompare(q, undefined, { numeric: true }));
  const h = ['<div class="pgbig">' + pbar(D, T) + "<span><b>All</b></span>" + '<span class="num"><b>' + D + "/" + T + "</b> " + (T ? Math.round(D / T * 100) : 0) + "%</span></div>"];
  if (g) for (const k of ord) h.push('<div class="pgh rvg" data-g="' + esc(k) + '" title="Search for it"><span class="tw"></span><b>' + esc(k) + "</b>" + pbar(G[k].d, G[k].t) + '<span class="num">' + G[k].d + "/" + G[k].t + "</span><span></span></div>");
  $("#rvBars").innerHTML = h.join(""); $("#rvBarsF").innerHTML = "<b>" + D + "/" + T + "</b> reviewed" + (T - D ? ", <b>" + (T - D) + "</b> still to check" : ", all done"); }
/* mark the picked lines; the same mark again takes it off. Only their cells change (still view); one undo */
async function rvMark(v) { const P = rvPicked(); if (!P.length) { toast("Pick a line first"); return; } const all = P.every(L => (rvIt(L).st || "") === v); return rvSet(all && v ? "" : v, P); }
async function rvSet(to, P) {
  const ks = P.filter(L => !(L.gone && !to)), key = RV.key, before = {}, me = RV.me, at = stamp();
  try { await rvSave(key, r => { ks.forEach(L => { before[L.key] = r.items[L.key] ? clone(r.items[L.key]) : null; const it = r.items[L.key] || (r.items[L.key] = { st: "", note: "", by: "", at: "" }); it.name = L.name; it.rel = L.rel; it.st = to; it.by = to ? me : ""; it.at = to ? at : ""; }); }); }
  catch (e) { toast(e.message); return; }
  undoable(ks.length + " review mark" + (ks.length > 1 ? "s" : ""), async () => { await rvSave(key, r => { for (const k in before) { if (before[k]) r.items[k] = before[k]; else delete r.items[k]; } }); if (key === RV.key) rvPatch(Object.keys(before)); });
  rvPatch(ks.map(L => L.key)); if (ks.length > 1 || to !== "ok") toast(ks.length + (ks.length === 1 ? " line" : " lines") + " marked " + (to ? rvName(to) : "To check") + ". Ctrl+Z puts it back", 2400);
}
async function rvNote(v) { const P = rvPicked(); if (!P.length || P.every(L => (rvIt(L).note || "") === v)) return; const key = RV.key, before = {}, me = RV.me, at = stamp();
  try { await rvSave(key, r => { P.forEach(L => { before[L.key] = r.items[L.key] ? clone(r.items[L.key]) : null; const it = r.items[L.key] || (r.items[L.key] = { st: "", note: "", by: "", at: "" }); it.name = L.name; it.rel = L.rel; it.note = v; if (v && !it.st) { it.st = "cm"; it.by = me; it.at = at; } }); }); } catch (e) { toast(e.message); return; }
  undoable("review note", async () => { await rvSave(key, r => { for (const k in before) { if (before[k]) r.items[k] = before[k]; else delete r.items[k]; } }); if (key === RV.key) rvPatch(Object.keys(before)); }); rvPatch(P.map(L => L.key)); }
/* after a mark: only the cells of those lines change, then the summary and the side */
function rvPatch(keys) { const K = new Set(keys); RV.shown.forEach((L, i) => { if (!K.has(L.key)) return; const tr = $('#rvBody tr[data-i="' + i + '"]'); if (!tr) return; const c = rvCells(rvIt(L)); tr.cells[3].innerHTML = c[0]; tr.cells[4].innerHTML = c[1]; tr.cells[4].title = rvIt(L).note || ""; tr.cells[5].innerHTML = c[2]; }); rvSum(); rvSide(); }
function rvMove(d, more) { if (!RV.shown.length) return; const n = Math.max(0, Math.min(RV.shown.length - 1, (RV.cur < 0 ? (d > 0 ? -1 : RV.shown.length) : RV.cur) + d)); RV.cur = n; rvGrid.pickRows(more ? [...new Set(rvGrid.picked().concat([n]))] : [n]); const tr = $('#rvBody tr[data-i="' + n + '"]'); if (tr) tr.scrollIntoView({ block: "nearest" }); }
async function rvOpenLine(L) { if (!L || !L.files.length) { toast("Not in the folder now"); return; } const f = L.files.find(x => /\.pdf$/i.test(x.name)) || L.files[0]; if (!/\.pdf$/i.test(f.name)) { toast("Only PDFs open here. " + f.name + " is in " + (L.rel || RV.dir.name)); return; } window.open(URL.createObjectURL(await f.h.getFile()), "_blank"); }
function rvPickUI() { if (CK.tool === "review") rvSide(); }
const rvGrid = gridPicker($("#rvTab"), { id: "rvTab", onChange: rvPickUI, menu: () => ["-"].concat(RV_ST.map(([k, l]) => ({ label: l, fn: () => rvMarkTo(k) }))).concat([{ label: "Open the PDF <span class=\"kc\">Enter</span>", fn: () => rvOpenLine(rvPicked()[0]) }]) });
async function rvMarkTo(k) { const P = rvPicked(); if (!P.length) { toast("Pick a line first"); return; } if (P.every(L => (rvIt(L).st || "") === k)) return; return rvSet(k, P); }
/* reports: text for an email, CSV, an HTML page */
function rvRows(f) { return RV.lines.filter(L => !f || f(rvIt(L).st || "", L)).map(L => ({ L, it: rvIt(L) })); }
function rvText() { const n = rvCounts(), R = RV.R; let s = "Review: " + (R.title || RV.dir.name) + (R.from ? "  (from " + R.from + ")" : "") + "\r\n" + (RV.full || RV.dir.name) + "\r\n" + (n.ok + n.cm + n.no) + " of " + n.all + " reviewed  -  " + n.ok + " checked, " + n.cm + " with comments, " + n.no + " not OK, " + n.left + " still to check\r\n";
  const add = (t, rs) => { if (!rs.length) return; s += "\r\n" + t + " (" + rs.length + ")\r\n"; rs.forEach(x => { const f = rvInfo(x.L); s += "  • " + x.L.name + (f && (f.tower || f.typo) ? "  [" + [f.tower, f.typo].filter(Boolean).join(" ") + "]" : "") + (x.it.note ? "  – " + x.it.note : "") + "\r\n"; }); };
  add("NOT OK", rvRows(st => st === "no")); add("COMMENTS", rvRows(st => st === "cm")); add("STILL TO CHECK", rvRows((st, L) => !st && !L.gone));
  return s + "\r\n" + (RV.me ? "Reviewed by " + RV.me + ", " : "") + niceD(today()) + "\r\n"; }
function rvHtml() { const n = rvCounts(), R = RV.R, e = esc, ord = { no: 0, cm: 1, "": 2, ok: 3 }, rs = rvRows(null).sort((a, b) => ord[a.it.st || ""] - ord[b.it.st || ""] || a.L.name.localeCompare(b.L.name));
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Review - ' + e(R.title || RV.dir.name) + '</title><style>body{margin:0;font:13px/1.5 "Segoe UI",Arial,sans-serif;color:#1d2330;background:#f4f5f7}.page{max-width:920px;margin:24px auto;background:#fff;border:1px solid #dde1e6;border-radius:8px}.hd{padding:20px 24px;border-bottom:1px solid #dde1e6}h1{margin:0;font-size:20px;font-weight:600}.p{color:#5b6372;font-size:12px;word-break:break-all}.f{display:flex;gap:24px;padding:12px 24px;border-bottom:1px solid #dde1e6}.f span{display:block;color:#5b6372;font-size:11px}.f b{font-size:18px;font-variant-numeric:tabular-nums}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:11px;color:#5b6372;border-bottom:1px solid #dde1e6;padding:8px 12px}td{padding:8px 12px;border-bottom:1px solid #eef0f3;vertical-align:top}.s{padding:0 8px;border-radius:4px;font-size:11px;font-weight:600;white-space:nowrap}.ok{background:#e3f4ea;color:#1f7a45}.cm{background:#fff3d6;color:#8a5a0c}.no{background:#fde4e1;color:#b3261e}.to{background:#eef0f3;color:#4b5565}.ft{padding:12px 24px;color:#5b6372;font-size:11px}@media print{body{background:#fff}.page{border:0;margin:0}}</style></head><body><div class="page"><div class="hd"><h1>' + e(R.title || RV.dir.name) + '</h1><div class="p">' + e(RV.full || RV.dir.name) + (R.from ? " · from " + e(R.from) : "") + "</div></div>" +
    '<div class="f"><div><span>Reviewed</span><b>' + (n.ok + n.cm + n.no) + "/" + n.all + "</b></div><div><span>Checked</span><b>" + n.ok + "</b></div><div><span>Comments</span><b>" + n.cm + "</b></div><div><span>Not OK</span><b>" + n.no + "</b></div><div><span>To check</span><b>" + n.left + "</b></div></div><table><tr><th>Drawing / file</th><th>Tower</th><th>Typology</th><th>Review</th><th>Note</th><th>By, when</th></tr>" +
    rs.map(x => { const f = rvInfo(x.L) || {}, st = x.it.st || ""; return "<tr><td>" + e(x.L.name) + (x.L.rel ? '<div class="p">' + e(x.L.rel) + "</div>" : "") + "</td><td>" + e(f.tower || "") + "</td><td>" + e(f.typo || "") + '</td><td><span class="s ' + (st || "to") + '">' + rvName(st) + "</span></td><td>" + e(x.it.note || "") + "</td><td>" + (st ? e((x.it.by ? x.it.by + ", " : "") + (x.it.at || "")) : "") + "</td></tr>"; }).join("") +
    '</table><div class="ft">Made ' + e(niceD(today())) + (RV.me ? " by " + e(RV.me) : "") + " · Lew's Toolbox</div></div></body></html>"; }
function saveFile(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
$("#rvRep").onclick = e => { if (!RV.R) { toast("Pick the folder first"); return; } const r = e.currentTarget.getBoundingClientRect(), nm = (RV.R.title || RV.dir.name).replace(/[\\/:*?"<>|]+/g, "-");
  popMenu(r.left, r.bottom + 4, [{ label: "Copy the review as text (for an email)", fn: () => navigator.clipboard.writeText(rvText()).then(() => toast("Copied. Paste it into an email or Teams")) },
    { label: "Save as CSV (Excel)", fn: () => { const out = [["Drawing / file", "Tower", "Typology", "Model", "Folder", "Types", "Review", "Note", "By", "When"]]; rvRows(null).forEach(x => { const f = rvInfo(x.L) || {}; out.push([x.L.name, f.tower || "", f.typo || "", f.model || "", x.L.rel, x.L.types.join(", "), rvName(x.it.st), x.it.note || "", x.it.st ? x.it.by || "" : "", x.it.st ? x.it.at || "" : ""]); }); download("Review " + nm + " " + today() + ".csv", out.map(r => r.map(csvCell).join(",")).join("\r\n")); } },
    { label: "Save as an HTML report", fn: () => saveFile("Review " + nm + " " + today() + ".html", rvHtml(), "text/html") }, "-",
    { label: "Mark everything shown as checked", fn: async () => { const L = RV.shown.filter(x => !x.gone && !rvIt(x).st); if (!L.length) { toast("Nothing shown is still to check"); return; } if (!(await dialog("Mark " + L.length + " as checked?", "<p>Every line shown that is still to check becomes Checked. Ctrl+Z puts it back.</p>", "Mark checked", "Cancel"))) return; rvGrid.pickRows(L.map(x => RV.shown.indexOf(x))); await rvMark("ok"); } },
    { label: "Start this review again (clear every mark)", fn: async () => { if (!(await dialog("Clear every mark?", "<p>Every mark and note of this review goes. Ctrl+Z puts them back.</p>", "Clear", "Cancel"))) return; const key = RV.key, was = clone(RV.R);
      await rvSave(key, r => { r.items = {}; r.seen = {}; r.started = 0; }); undoable("cleared review", async () => { await rvSave(key, r => { r.items = r.items || {}; r.seen = r.seen || {}; for (const k in was.items || {}) if (!r.items[k]) r.items[k] = was.items[k]; for (const k in was.seen || {}) if (!(k in r.seen)) r.seen[k] = was.seen[k]; if (was.started && !r.started) r.started = was.started; }); await rvRead(); }); await rvRead(); } }]); };
$("#rvRecent").onclick = async e => { const r = e.currentTarget.getBoundingClientRect(), st = await readJson("review.json", {}), H = ((await kvGet("rvRecent")) || []).filter(x => x && x.h), revs = st.reviews || {};
  const A = Object.keys(revs).map(k => ({ k, r: revs[k] })).sort((a, b) => String(b.r.made || "").localeCompare(String(a.r.made || ""))).slice(0, 20);
  popMenu(r.left, r.bottom + 4, A.length ? A.map(({ k, r: rv0 }) => { const n = Object.keys(rv0.seen || {}).length, d = Object.values(rv0.items || {}).filter(x => x.st).length, hit = H.find(x => x.key === k);
    return { label: "<b>" + esc(rv0.title || String(rv0.folder || k).split("\\").pop()) + '</b> <span class="muted">' + (rv0.from ? esc(rv0.from) + " · " : "") + d + " of " + n + " · " + esc(niceD(rv0.made || "")) + "</span>", fn: async () => { if (hit) { if (await hit.h.isSameEntry(RV.dir || hit.h) && RV.R && RV.key === k) return; await rvOpen(hit.h, hit.full); } else toast("Pick that folder with Pick folder: its marks come back"); } }; }) : [{ label: '<span class="muted">No reviews yet</span>', fn: () => { } }]); };
$("#rvPick").onclick = async () => { const d = await pickDir("ltreview", "read"); if (!d) return; await rvOpen(d, ""); };
$("#rvRead").onclick = () => rvRead();
$("#rvF").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; RV.f = b.dataset.f; rvDraw(); };
$("#rvQ").oninput = () => { RV.q = $("#rvQ").value.trim(); rvDraw(); };
$("#rvTop").onchange = () => { RV.top = $("#rvTop").checked; rvDraw(); };
$("#rvG").onclick = async e => { const b = e.target.closest("[data-g]"); if (!b || !RV.dir) return; try { RV.store = await update("review.json", d => { d.grp = b.dataset.g; }, {}); if (RV.store.reviews) RV.R = RV.store.reviews[RV.key] || RV.R; } catch (er) { toast(er.message); } $$("#rvG button").forEach(x => x.setAttribute("aria-pressed", x === b)); rvBars(); };
$("#rvBars").onclick = e => { const g = e.target.closest("[data-g]"); if (!g || /^\(/.test(g.dataset.g)) return; RV.q = g.dataset.g; $("#rvQ").value = RV.q; rvDraw(); };
$("#rvFrom").onchange = () => RV.R && rvSave(RV.key, r => { r.from = $("#rvFrom").value.trim(); }).then(rvSum);
$("#rvAbout").onchange = () => RV.R && rvSave(RV.key, r => { r.title = $("#rvAbout").value.trim(); }).then(rvSum);
$("#rvMe").onchange = () => { RV.me = $("#rvMe").value.trim(); kvSet("rvMe", RV.me); };
$("#rvSubs").onchange = async () => { if (!RV.R) return; await rvSave(RV.key, r => { r.subs = $("#rvSubs").checked; }); rvRead(); };
$("#rvByDwg").onchange = async () => { if (!RV.R) return; const v = $("#rvByDwg").checked; if (Object.keys(RV.R.items || {}).length && !(await dialog("Change how lines are made?", "<p>Marks stay on the lines that keep the same name.</p>", "Change", "Cancel"))) { $("#rvByDwg").checked = !v; return; } await rvSave(RV.key, r => { r.by = v ? "drawing" : "file"; }); rvRead(); };
/* the full path: the key the toolbox uses. A review kept under the folder's name moves to it (if the toolbox has none there) */
$("#rvFull").onchange = async () => { if (!RV.dir) return; const v = $("#rvFull").value.trim().replace(/[\\/]+$/, ""), nk = (v || RV.dir.name).toLowerCase(), old = RV.key; if (nk === old) { RV.full = v; return; }
  try { RV.store = await update("review.json", d => { d.reviews = d.reviews || {}; if (d.reviews[old] && !d.reviews[nk]) { d.reviews[nk] = d.reviews[old]; delete d.reviews[old]; } if (d.reviews[nk] && v) { d.reviews[nk].folder = v; d.last = v; } }, {}); } catch (e) { toast(e.message); return; }
  RV.full = v; RV.key = nk; await rvRemember(); await rvRead(); toast(v ? "Saved under " + v + ". The toolbox's Review shows the same marks" : "Saved under the folder name only"); };
$("#rvBody").addEventListener("mousedown", e => { const tr = e.target.closest("tr[data-i]"); if (tr && e.button === 0) RV.cur = +tr.dataset.i; });
$("#rvBody").addEventListener("dblclick", e => { const tr = e.target.closest("tr[data-i]"); if (tr) rvOpenLine(RV.shown[+tr.dataset.i]); });
$("#rvPk").addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) { const v = b.dataset.k; rvMarkTo(v === "" ? "" : v).then(() => { if ((v === "cm" || v === "no") && rvPicked().length === 1 && !rvIt(rvPicked()[0]).note && $("#rvNote")) $("#rvNote").focus(); }); return; }
  const f = e.target.closest("[data-pf]"); if (f) { const L = rvPicked()[0], x = L && L.files[+f.dataset.pf]; if (x && /\.pdf$/i.test(x.name)) x.h.getFile().then(b2 => window.open(URL.createObjectURL(b2), "_blank")); else toast("Only PDFs open here"); } });
$("#rvPk").addEventListener("change", e => { if (e.target.id === "rvNote") rvNote(e.target.value.trim()); });
/* keys, as the toolbox: Space = Checked, C = Comments, X = Not OK, N = note, Enter = open, arrows move (Shift = more) */
addEventListener("keydown", e => {
  if ($("#rvPane").hidden || !$("#v-check").classList.contains("on") || $("#scrim").classList.contains("on") || edOn() || !RV.R) return;
  const ae = document.activeElement; if (/INPUT|SELECT|TEXTAREA/.test(ae.tagName)) { if (ae.id === "rvNote" && e.key === "Escape") { e.stopPropagation(); ae.blur(); } return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k === "arrowdown" || k === "arrowup") { e.preventDefault(); rvMove(k === "arrowdown" ? 1 : -1, e.shiftKey); return; }
  if (!rvPicked().length) return;
  if (k === " ") { e.preventDefault(); rvMark("ok"); }
  else if (k === "c") { e.preventDefault(); rvMark("cm").then(() => { const n = $("#rvNote"); if (n && rvPicked().length === 1 && rvIt(rvPicked()[0]).st === "cm") n.focus(); }); }
  else if (k === "x") { e.preventDefault(); rvMark("no"); }
  else if (k === "n") { e.preventDefault(); const n = $("#rvNote"); if (n) n.focus(); }
  else if (k === "enter") { e.preventDefault(); rvOpenLine(rvPicked()[0]); }
}, true);

/* the toolbox's Superseded settings (superseded.json): keepBy latest | midp, keep { "full folder|base|ext": rev } (your ★ choices), subName, where next | central, central */
const SUPC = { keepBy: "latest", keep: {}, subName: "Superseded", where: "next", central: "" };
function supLoad(o) { SUPC.keepBy = o.keepBy === "midp" ? "midp" : "latest"; SUPC.keep = o.keep && typeof o.keep === "object" ? o.keep : {}; SUPC.subName = String(o.subName || "Superseded"); SUPC.where = o.where === "central" ? "central" : "next"; SUPC.central = String(o.central || ""); }
const supBase = f => { const st = f.stem, i = Math.max(st.lastIndexOf("-"), st.lastIndexOf("_")); return i > 0 && st.slice(i + 1).toUpperCase() === String(f.rev).toUpperCase() ? st.slice(0, i) : f.clean.replace(new RegExp("[-_ ]" + f.rev + "$", "i"), ""); };
/* the browser can't see full paths: a ★ choice matches when its folder ends with the picked folder's name (+ subfolder), and base and type match */
function supWant(dirPath, base, ext) { const tail = ("\\" + (CK.dir ? CK.dir.name : "") + (dirPath ? "\\" + dirPath : "")).toLowerCase(), end = ("|" + base + "|" + ext).toLowerCase(); let hit = "", n = 0;
  for (const k of Object.keys(SUPC.keep)) { const kl = k.toLowerCase(); if (!kl.endsWith(end)) continue; const dir = kl.slice(0, kl.length - end.length); if (dir.endsWith(tail) || dir === tail.slice(1)) { hit = SUPC.keep[k]; n++; } }
  return n === 1 ? hit : ""; }
const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
