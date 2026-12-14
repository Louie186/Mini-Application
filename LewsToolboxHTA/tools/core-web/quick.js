/* ---------- Quick check: the toolbox's Quick check, moved over and made better ----------
   1 folders (one or more)  2 against (whole MIDP, part of it, My set, My list, a task, or only the folder)
   3 file types and revision  ->  four cards (numbers, types, duplicates, also checked), the files table
   (copy cells, rows, columns), the list it should hold (grouped, with accept), and fixes:
   rename to the register, keep the latest (old ones to _Superseded). Checking only reads. */
const QC = { cfg: null, FL: [], M: null, SEL: "num", acc: {}, OPEN: {}, rows: [] };
const QDEF = () => ({ dirs: [], subs: true, against: { kind: "midp" }, types: ["pdf", "dwg"], ignoreRev: false, presets: [], grp: "", mode: "checks", chk: { dup: 1, rev: 1, name: 1, pair: 1, empty: 1 } });
const U = s => String(s || "").toUpperCase();
const COPYRX = /(\s*-\s*copy(\s*\(\d+\))?|\s*\(\d+\)|\s+copy)$/i;
async function qcSave() { await kvSet("qc", QC.cfg); }
function qcSets() { return (S.P && S.P.sets) || []; }
function qcAgText() {
  const a = QC.cfg.against;
  if (a.kind === "set") { const s = qcSets().find(x => x.id === a.set); return "My set: " + (s ? s.name : "(gone)"); }
  if (a.kind === "list") return "My list (" + myList().length + ")";
  if (a.kind === "pick") { const d = S.P && S.P.drawings[a.key]; return "Drawing " + (d ? d.num || a.key : a.key + " (gone)"); }
  if (a.kind === "task") { const t = byId(a.task); return t ? "Task " + t.code + ": " + t.title : "A task (gone)"; }
  if (a.kind === "folder") return "Only what is in the folder";
  const part = ["cat", "tower", "typo"].filter(k => a[k]).map(k => a[k]);
  return part.length ? "MIDP: " + part.join(" · ") : "The whole MIDP";
}
function qcBar() {
  const c = QC.cfg;
  $("#qcFolders").innerHTML = c.dirs.length ? c.dirs.map((d, i) => '<span class="chip fchip">' + esc(d.name) + '<button class="x" data-rmf="' + i + '" title="Take this folder out">&times;</button></span>').join("") : '<span class="muted small">None yet</span>';
  $("#qcSubs").checked = c.subs; $("#qcAg").textContent = qcAgText();
  const all = [...new Set(c.types.concat(["pdf", "dwg", "rvt", "ifc", "nwc", "xlsx"]))];
  $("#qcTypes").innerHTML = all.map(t => '<button class="tchip" data-ty="' + esc(t) + '" aria-pressed="' + c.types.includes(t) + '">' + esc(t.toUpperCase()) + "</button>").join("") + '<button class="tchip" data-ty="+" title="Another file type">+</button>';
  $("#qcRev").setAttribute("aria-pressed", c.ignoreRev); $("#qcRev").textContent = c.ignoreRev ? "Revision ignored" : "Check revision";
  $$("#qcG button").forEach(b => b.setAttribute("aria-pressed", b.dataset.g === (c.grp || "")));
}
/* ---------- read the folders ---------- */
async function qcRead() {
  const c = QC.cfg; QC.FL = [];
  workStart("Reading " + c.dirs.map(d => d.name).join(", "));
  try {
    for (const d of c.dirs) {
      if (!(await canUse(d, "read"))) throw new Error("Not allowed to read " + d.name);
      const L = await walk(d, { sub: c.subs, skipSup: true });
      for (let i = 0; i < L.length; i++) { const f = L[i]; if (work.stop) break; try { const g = await f.h.getFile(); f.size = g.size; f.mod = g.lastModified; } catch { f.size = 0; } f.root = d; f.rel = (c.dirs.length > 1 ? d.name + (f.dirPath ? "\\" : "") : "") + f.dirPath; if (i % 200 === 0) workStep(i, L.length, i + " of " + L.length + " files"); QC.FL.push(f); }
    }
  } finally { workEnd(); }
  if (work.stop) { toast("Stopped. Nothing checked"); return false; }
  return true;
}
/* a file -> its drawing: exact (name starts with the number), loose (the number is somewhere in it), or not a drawing */
function qcParse(f) {
  const p = parseName(f.name), D = S.P ? S.P.drawings : {};
  Object.assign(f, { key: "", loose: "", num: "", rev: "", mrev: "", copy: COPYRX.test(p.stem) || /^copy of/i.test(p.stem), notReg: false, inMidp: false, ext: p.ext, stem: p.stem });
  if (p.key && D[p.key]) { const d = D[p.key]; f.key = p.key; f.num = d.num || p.key; f.inMidp = d.inMidp !== false; f.mrev = d.rev || ""; f.rev = p.rev; return; }
  for (const w of U(p.clean).split(/[\s_]+/)) { const k = splitNo(w).key; if (k && k !== p.key && D[k]) { f.loose = D[k].num || k; return; } }
  if (p.key) { f.key = p.key; f.num = p.clean.split(/\s+/)[0]; f.rev = p.rev; f.notReg = true; }
}
function qcExpected() {
  const a = QC.cfg.against, E = {}, order = [], D = S.P ? S.P.drawings : {};
  const add = (k, num, rev, title) => { k = U(k); if (!k || E[k]) return; E[k] = { num: num || k, rev: rev || "", title: title || "" }; order.push(k); };
  if (a.kind === "set") { const s = qcSets().find(x => x.id === a.set); (s ? s.keys : []).forEach(k => { const d = D[k]; add(k, d && d.num, d && d.rev, d && d.title); }); }
  else if (a.kind === "list") myList().forEach(k => { const d = D[k]; add(k, d && d.num, d && d.rev, d && d.title); });
  else if (a.kind === "pick") { const d = D[a.key]; if (d) add(a.key, d.num, d.rev, d.title); }
  else if (a.kind === "task") { const t = byId(a.task); (t ? t.subs || [] : []).filter(s => !s.listGone).forEach(s => { const k = subKey(s), d = D[k]; if (k) add(k, d ? d.num : s.dwg, d && d.rev, d ? d.title : s.title); }); }
  else if (a.kind === "midp") drawings().forEach(d => { if ((d.isModel && !a.cat) || (a.cat && d.cat !== a.cat) || (a.tower && d.tower !== a.tower) || (a.typo && d.typo !== a.typo)) return; add(d.key, d.num, d.rev, d.title); });
  else QC.FL.forEach(f => { if (f.key && f.inMidp) { const d = D[f.key]; add(f.key, f.num, d ? d.rev : f.mrev, d ? d.title : ""); } });
  return { E, order };
}
function qcAnalyse() {
  const c = QC.cfg, FL = QC.FL; FL.forEach(qcParse);
  const { E, order } = qcExpected(), T = c.types, want = f => !T.length || T.includes(f.ext), byK = {};
  const o = { ok: [], miss: [], rev: [], notList: [], dup: [], pair: [], empty: [], notDwg: [], loose: [], name: [], types: {}, other: 0, files: FL.length };
  for (const g of FL) {
    if (!g.size) o.empty.push({ f: g });
    if (g.loose) { o.loose.push({ f: g, num: g.loose }); continue; }
    if (!g.key) { o.notDwg.push({ f: g }); continue; }
    (byK[g.key] = byK[g.key] || []).push(g);
    const nm = !g.notReg && goodName(g, g.num); if (nm) g.fixTo = nm; else delete g.fixTo;
    if (nm) o.name.push({ f: g, why: g.copy ? "a copy's name" : !g.rev ? "no revision" : g.stem.toUpperCase() !== g.stem ? "lower case" : "not as the register", to: nm });
  }
  for (const k of order) {
    const fs = (byK[k] || []).filter(want), e = E[k];
    if (!fs.length) { o.miss.push({ k, e }); continue; }
    if (!c.ignoreRev && e.rev) { const bad = fs.filter(f => U(f.rev) !== U(e.rev)); if (bad.length) { o.rev.push({ k, e, fs, revs: [...new Set(bad.map(f => (f.rev || "no rev") + " (" + f.ext.toUpperCase() + ")"))] }); continue; } }
    o.ok.push({ k, e, fs });
  }
  for (const k in byK) if (!E[k]) { const f0 = byK[k][0]; o.notList.push({ k, fs: byK[k], why: f0.notReg ? "not in the MIDP" : !f0.inMidp ? "taken out of the MIDP" : "not on this list" }); }
  let tys = T.slice(); if (!tys.length) tys = [...new Set(FL.filter(f => f.key && f.ext).map(f => f.ext))];
  tys.forEach(t => o.types[t] = { exp: order.length, dw: 0, files: 0, miss: [] });
  for (const k of order) { const have = {}; (byK[k] || []).forEach(f => { const ty = o.types[f.ext]; if (ty) { ty.files++; have[f.ext] = 1; } });
    for (const t in o.types) { if (have[t]) o.types[t].dw++; else o.types[t].miss.push(k); }
    const nh = Object.keys(have).length; if (nh && T.length > 1 && nh < T.length) o.pair.push({ k, e: E[k], fs: byK[k], why: "no " + T.filter(t => !have[t]).map(t => t.toUpperCase()).join(" / ") }); }
  if (T.length) o.other = FL.filter(f => !T.includes(f.ext)).length;
  for (const k in byK) { const g2 = {}; byK[k].forEach(x => (g2[x.ext] = g2[x.ext] || []).push(x));
    for (const ex in g2) if (g2[ex].length > 1) { const G = g2[ex], nr = new Set(G.map(x => x.rev)).size, cps = G.filter(x => x.copy).length, same = G.length - new Set(G.map(x => U(x.name))).size;
      o.dup.push({ k, ext: ex, fs: G, why: [nr > 1 && "different revisions", cps && cps + " copy", same && "same file in 2 folders"].filter(Boolean).join(", ") || "twice" }); } }
  Object.assign(o, { order, E, tys, byK, at: Date.now(), raw: { name: o.name, empty: o.empty, dup: o.dup, pair: o.pair, rev: o.rev, ok: o.ok } });
  QC.M = o; qcApplyAcc();
  if (!qcList(QC.SEL)) QC.SEL = "num";
}
/* ---------- accepted problems: Lew says it is right as it is; it stops counting, and comes back if it changes ---------- */
const qcAccKey = (c, x) => c === "name" || c === "empty" ? c + "|" + U(x.f.stem) : c === "dup" ? "dup|" + x.k + "|" + x.ext : c === "pair" ? "pair|" + x.k + "|" + x.why : "rev|" + x.k + "|" + U(x.e.rev);
const qcAccText = (c, x) => c === "name" ? "name: " + x.why + " (" + x.f.name + ")" : c === "empty" ? "0 KB " + x.f.name : c === "dup" ? "×" + x.fs.length + " " + x.ext.toUpperCase() : c === "pair" ? x.why : "rev ≠ " + x.e.rev;
function qcApplyAcc() { const o = QC.M; if (!o) return; o.accd = []; o.ok = o.raw.ok.slice();
  for (const c of ["name", "empty", "dup", "pair", "rev"]) { o[c] = o.raw[c].filter(x => { const ky = qcAccKey(c, x); if (QC.acc[ky]) { o.accd.push({ key: ky, c, k: c === "name" || c === "empty" ? x.f.key : x.k, t: qcAccText(c, x) }); if (c === "rev") o.ok.push(x); return false; } return true; }); } }
async function qcAccept(keys, why) { keys.forEach(k => QC.acc[k] = { at: today(), why: why || "" }); await kvSet("qcAcc", QC.acc); qcApplyAcc(); qcDraw(); toast(keys.length === 1 ? "Accepted. It no longer counts as a problem" : "Accepted " + keys.length + " problems");
  undoable("accept " + keys.length, async () => { keys.forEach(k => delete QC.acc[k]); await kvSet("qcAcc", QC.acc); qcApplyAcc(); qcDraw(); }); }
async function qcUnaccept(keys) { keys.forEach(k => delete QC.acc[k]); await kvSet("qcAcc", QC.acc); qcApplyAcc(); qcDraw(); }
/* ---------- the four cards ---------- */
const pbar = (d, t, a) => '<span class="pbar"><i style="width:' + (t ? Math.round((d - (a || 0)) / t * 100) : 0) + '%"></i>' + (a ? '<i class="a" style="width:' + Math.round(a / t * 100) + '%"></i>' : "") + "</span>";
const qmark = c => '<i class="dot ' + c + '"></i>';
function qcLine(q, cls, html) { return '<div class="ql' + (QC.SEL === q ? " on" : "") + '" data-q="' + q + '">' + (cls ? qmark(cls) : "") + "<span>" + html + "</span></div>"; }
function qcNdw() { return Object.keys(QC.M ? QC.M.byK : {}).length; }
function qcDraw() {
  qcBar(); const o = QC.M;
  if (!o) { $("#qcCards").innerHTML = '<div class="card qempty"><b>' + (QC.cfg.dirs.length ? "Quick check" : "Add a folder, then Check") + '</b><p class="muted">Add the folder(s), pick what they should hold and the file types, then Check. You get: drawing numbers against the MIDP, how many of each file type, duplicates, and names. Then copy what you need, or fix it.</p></div>'; $("#qcBody").innerHTML = '<tr><td colspan="7" class="empty">' + (QC.cfg.dirs.length ? "Click Check" : "Add a folder, then Check") + "</td></tr>"; $("#qcPg").innerHTML = '<div class="empty">' + (QC.cfg.dirs.length ? "Click Check to see the list here" : "Add a folder, then Check") + "</div>"; $("#qcPgF").textContent = ""; $("#qcRT").textContent = ""; $("#qcN").textContent = ""; $("#nChk").textContent = ""; $("#qcLH").textContent = "In the folder"; qcGrid.reset(); return; }
  const n = o.order.length, ag = QC.cfg.against.kind === "folder" ? "" : QC.cfg.against.kind === "midp" ? " against the MIDP" : " against the list", h = [];
  h.push('<div class="qc"><h4>Drawing numbers' + ag + '</h4><div class="big' + (o.ok.length === n && !o.notList.length ? " ok" : "") + '" data-q="num">' + o.ok.length + ' <span class="muted">of ' + n + " fine</span></div>" + qcLine("all", "", "All " + qcNdw() + " drawings in the folder") +
    (o.miss.length ? qcLine("miss", "bad", o.miss.length + " missing") : "") + (o.notList.length ? qcLine("notlist", "bad", o.notList.length + " not on the list") : "") +
    (QC.cfg.ignoreRev ? '<div class="muted small">Revision ignored</div>' : o.rev.length ? qcLine("rev", "warn", o.rev.length + " with a different revision from the MIDP") : '<div class="small ok-t">Revisions as the MIDP</div>') + "</div>");
  h.push('<div class="qc"><h4>File types, drawings that have each</h4>' + (o.tys.map(t => { const c = o.types[t], xf = c.files - c.dw; return '<div class="ql ty' + (QC.SEL === "t:" + t ? " on" : "") + '" data-q="t:' + esc(t) + '"><b class="mono">' + esc(t.toUpperCase()) + "</b>" + pbar(c.dw, c.exp) + '<span class="num">' + c.dw + "/" + c.exp + '</span><span class="small">' + (c.exp - c.dw ? '<span class="bad-t">' + (c.exp - c.dw) + " without</span>" : '<span class="ok-t">all</span>') + (xf > 0 ? ' · <span class="warn-t">' + xf + " extra</span>" : "") + "</span></div>"; }).join("") || '<div class="muted small">No file types picked</div>') + (o.other ? qcLine("other", "warn", o.other + " other files") : "") + "</div>");
  h.push('<div class="qc"><h4>Duplicates</h4><div class="big' + (o.dup.length ? " bad" : " ok") + '" data-q="dup">' + o.dup.length + '</div><div class="small muted">' + (o.dup.length ? "Drawings with the same file type twice or more. Keep the latest: the old ones go to _Superseded" : "One file per type for every drawing") + "</div></div>");
  const a4 = (o.pair.length ? qcLine("pair", "warn", o.pair.length + " missing one of its types") : "") + (o.empty.length ? qcLine("empty", "bad", o.empty.length + " empty, 0 KB") : "") + (o.loose.length ? qcLine("loose", "warn", o.loose.length + " named differently") : "") + (o.notDwg.length ? qcLine("notdwg", "warn", o.notDwg.length + " not a drawing") : "") + (o.name.length ? qcLine("name", "warn", o.name.length + (o.name.length === 1 ? " name" : " names") + " not as the register") : "");
  h.push('<div class="qc"><h4>Also checked</h4>' + (a4 || '<div class="small ok-t">Nothing else to flag</div>') + "</div>");
  $("#qcCards").innerHTML = h.join("");
  qcDrawList(); qcDrawPg();
  const bad = o.miss.length + o.notList.length + o.dup.length; $("#nChk").textContent = bad || ""; $("#nChk").className = "n" + (bad ? " bad" : "");
}
/* ---------- the files table: one list per card line ---------- */
const fcell = fs => fs.map(f => f.name + (f.rel ? "  (" + f.rel + ")" : "")).join(" · ");
const pTag = (c, t) => '<span class="st ' + c + '">' + esc(t) + "</span>";
function qcList(q) {
  const o = QC.M; if (!o) return null;
  const miss = () => o.miss.map(x => ({ n: x.e.num, p: pTag("bad", "missing"), t: x.e.title, fs: [] }));
  const nl = () => o.notList.map(x => ({ n: x.fs[0].num, p: pTag("bad", x.why), fs: x.fs }));
  const rvL = () => o.rev.map(x => ({ n: x.e.num, p: pTag("warn", x.revs.join(", ") + " ≠ MIDP " + x.e.rev), fs: x.fs, acc: qcAccKey("rev", x) }));
  if (q === "num") return { t: "Drawing numbers, what needs a look", rows: miss().concat(nl(), rvL()) };
  if (q === "all") { const rows = Object.keys(o.byK).sort().map(k => { const fs = o.byK[k], probs = []; o.notList.filter(x => x.k === k).forEach(x => probs.push(pTag("bad", x.why))); o.rev.filter(x => x.k === k).forEach(x => probs.push(pTag("warn", "rev ≠ " + x.e.rev))); o.dup.filter(x => x.k === k).forEach(x => probs.push(pTag("warn", "×" + x.fs.length + " " + x.ext.toUpperCase()))); o.pair.filter(x => x.k === k).forEach(x => probs.push(pTag("warn", x.why)));
    return { n: fs[0].num, p: probs.join(" ") || pTag("ok", "fine"), fs }; }); return { t: "All the drawings in the folder", rows }; }
  if (q === "miss") return { t: "Missing", rows: miss() };
  if (q === "notlist") return { t: "Not on the list", rows: nl() };
  if (q === "rev") return { t: "Revision not as the MIDP", rows: rvL() };
  if (q === "dup") return { t: "Duplicates, the same drawing and type more than once", rows: o.dup.map(x => ({ n: x.fs[0].num, p: pTag("bad", "×" + x.fs.length + " " + x.ext.toUpperCase()) + " " + esc(x.why), fs: x.fs, dup: x, acc: qcAccKey("dup", x) })) };
  if (q === "pair") return { t: "Missing one of its types", rows: o.pair.map(x => ({ n: x.e.num, p: pTag("warn", x.why), fs: x.fs, acc: qcAccKey("pair", x) })) };
  if (q === "empty") return { t: "Empty (0 KB) files", rows: o.empty.map(x => ({ n: x.f.num, p: pTag("bad", "0 KB"), fs: [x.f], acc: qcAccKey("empty", x) })) };
  if (q === "loose") return { t: "Named differently: the number is in the name, but it doesn't start with it", rows: o.loose.map(x => ({ n: x.num, p: pTag("warn", "named differently"), fs: [x.f] })) };
  if (q === "notdwg") return { t: "Not a drawing", rows: o.notDwg.map(x => ({ n: "", p: pTag("warn", "not a drawing"), fs: [x.f] })) };
  if (q === "name") return { t: "Name not as the register", rows: o.name.map(x => ({ n: x.f.num, p: pTag("warn", x.why) + ' <span class="ren"><ins>' + esc(x.to) + "</ins></span>", fs: [x.f], ren: [{ f: x.f, name: x.to }], acc: qcAccKey("name", x) })) };
  if (q === "other") return { t: "Other file types", rows: QC.FL.filter(f => !QC.cfg.types.includes(f.ext)).map(f => ({ n: f.num || "", p: pTag("warn", "not an expected type"), fs: [f] })) };
  if (q.startsWith("t:")) { const ty = q.slice(2), c = o.types[ty]; if (!c) return null; const rr = c.miss.map(k => ({ n: o.E[k].num, p: pTag("bad", "no " + ty.toUpperCase()), t: o.E[k].title, fs: [] }));
    o.dup.filter(x => x.ext === ty && o.E[x.k]).forEach(x => rr.push({ n: x.fs[0].num, p: pTag("warn", "×" + x.fs.length + " files"), fs: x.fs, dup: x })); return { t: ty.toUpperCase() + ": " + c.dw + " of " + c.exp + " drawings, " + c.files + " files", rows: rr }; }
  if (q.startsWith("one:")) { const k = q.slice(4), e = o.E[k], fs = o.byK[k] || []; return { t: (e ? e.num : k) + ", every file", rows: fs.length ? fs.map(f => ({ n: f.num, p: f.fixTo ? pTag("warn", "rename") + ' <span class="ren"><ins>' + esc(f.fixTo) + "</ins></span>" : pTag("ok", "fine"), fs: [f], ren: f.fixTo ? [{ f, name: f.fixTo }] : null })) : [{ n: e ? e.num : k, p: pTag("bad", "missing"), t: e ? e.title : "", fs: [] }] }; }
  return null;
}
function qcDrawList() {
  const L = qcList(QC.SEL) || { t: "", rows: [] }; QC.rows = L.rows;
  $("#qcLH").innerHTML = esc(L.t) + ' <span class="muted">' + L.rows.length + "</span>";
  $("#qcBody").innerHTML = L.rows.slice(0, 3000).map((r, i) => {
    const d = r.n ? S.P && S.P.drawings[splitNo(r.n).key] : null, revs = [...new Set(r.fs.map(f => f.rev).filter(Boolean))].sort(revCmp), top = revs[revs.length - 1];
    const files = r.fs.length ? fcell(r.fs) : r.t || "";
    return '<tr data-i="' + i + '"><td class="mono">' + esc(r.n || "") + "</td><td>" + revs.map(x => rv(x, x === top ? "" : "old")).join(" ") + "</td><td>" + esc(d ? d.tower : "") + "</td><td>" + esc(d ? d.typo : "") + "</td><td>" + esc(d ? modelOf(d) : "") + "</td><td>" + r.p + (r.acc && QC.acc[r.acc] ? " " + pTag("ok", "accepted") : "") + '</td><td class="mono small">' + esc(files) + "</td></tr>";
  }).join("") || '<tr><td colspan="7" class="empty">Nothing here</td></tr>';
  const em = [2, 3, 4].filter(c => ![...$$("#qcBody tr[data-i]")].some(tr => tr.cells[c].textContent.trim())); qcGrid.autoHide(em);
  qcGrid.reset();
}
function qcPickUI() { const p = qcGrid.picked().length; $("#qcN").textContent = p ? p + " picked" : QC.rows.length ? "Nothing picked = every row" : ""; $("#qcUndo").disabled = !(RUN.last.qc && RUN.last.qc.done.length); }
const qcGrid = gridPicker($("#qcTab"), { id: "qcTab", onChange: () => qcPickUI() });
/* ---------- the list it should hold: grouped, green / amber / red, with accept ---------- */
function qcGrpOf(k) { const g = QC.cfg.grp; if (!g) return ""; const d = S.P && S.P.drawings[k]; if (!d) return "(not on the register)"; const v = g === "model" ? modelOf(d) : d[g]; return v && v !== "-" ? v : "(not set)"; }
function qcIssues() { const o = QC.M, I = {}, add = (k, c, t, key) => { if (k) (I[k] = I[k] || []).push({ c, t, key }); };
  o.dup.forEach(x => add(x.k, "dup", "×" + x.fs.length + " " + x.ext.toUpperCase(), qcAccKey("dup", x)));
  o.pair.forEach(x => add(x.k, "pair", x.why, qcAccKey("pair", x)));
  o.name.forEach(x => add(x.f.key, "name", "name: " + x.why, qcAccKey("name", x)));
  o.empty.forEach(x => add(x.f.key, "empty", "0 KB " + x.f.ext.toUpperCase(), qcAccKey("empty", x)));
  o.rev.forEach(x => add(x.k, "rev", x.revs.join(", ") + " ≠ " + x.e.rev, qcAccKey("rev", x)));
  return I; }
function qcDrawPg() {
  const o = QC.M, on = QC.cfg.mode === "checks", I = on ? qcIssues() : {}, act = k => (I[k] || []).filter(x => QC.cfg.chk[x.c]), miss = new Set(o.miss.map(x => x.k));
  $("#qcRT").textContent = qcAgText();
  $("#qcChk").innerHTML = '<div class="seg"><button data-m="count" aria-pressed="' + !on + '">Count only</button><button data-m="checks" aria-pressed="' + on + '">With checks</button></div>' +
    (on ? [["dup", "Duplicates"], ["rev", "Revision"], ["name", "Name"], ["pair", "Missing a type"], ["empty", "Empty file"]].map(([k, l]) => '<button class="tchip" data-ck="' + k + '" aria-pressed="' + !!QC.cfg.chk[k] + '">' + l + "</button>").join("") : "") +
    (o.accd.length ? '<button class="lk" data-unaccall="1">' + o.accd.length + " accepted, count them again</button>" : "") + '<span class="sp"></span><button class="lk" data-fold="0">Fold all</button><button class="lk" data-fold="1">Open all</button>';
  const G = {}, ord = []; let Dn = 0, A = 0; const T = o.order.length;
  for (const k of o.order) { const g = qcGrpOf(k); if (!G[g]) { G[g] = { d: 0, a: 0, t: 0, dn: [], am: [], td: [] }; ord.push(g); } const x = G[g]; x.t++; if (miss.has(k)) x.td.push(k); else { x.d++; Dn++; if (act(k).length) { x.a++; A++; x.am.push(k); } else x.dn.push(k); } }
  ord.sort((p, q) => /^\(/.test(p) ? 1 : /^\(/.test(q) ? -1 : p.localeCompare(q, undefined, { numeric: true }));
  if (!T) { $("#qcPg").innerHTML = '<div class="empty">' + (QC.cfg.against.kind === "folder" ? "No drawings found in the folder" : "Nothing on this list. Is the MIDP loaded?") + "</div>"; $("#qcPgF").textContent = ""; return; }
  const h = ['<div class="pgbig">' + pbar(Dn, T, A) + '<span><b>All</b>' + (A ? ' <span class="warn-t">' + A + " with problems</span>" : "") + '</span><span class="num"><b>' + Dn + "/" + T + "</b> " + Math.round(Dn / T * 100) + "%</span></div>"];
  const line = (k, st) => { const e = o.E[k], fs = o.byK[k] || [], rl = [...new Set(fs.map(f => f.rev).filter(Boolean))].sort(revCmp), P = st === "am" ? act(k) : [];
    let tags = P.map(p => '<span class="tag warn" data-it="' + esc(p.c + "|" + p.t) + '">' + esc(p.t) + '<button class="acc" data-acc="' + esc(p.key) + '" title="Accept this (it is right for a reason). Right-click: accept all like it">&#10003;</button></span>').join("");
    if (st !== "td") tags += o.accd.filter(a => a.k === k).map(a => '<span class="tag acc-d">' + esc(a.t) + '<button class="acc" data-unacc="' + esc(a.key) + '" title="Count it as a problem again">&#8630;</button></span>').join("");
    return '<div class="pl2 ' + st + '" data-k="' + esc(k) + '" title="' + esc(e.title || "") + '">' + qmark(st === "dn" ? "ok" : st === "am" ? "warn" : "bad") + '<span class="mono">' + esc(e.num) + '</span><span class="tgs">' + (st !== "td" ? (rl.length ? rv(rl[rl.length - 1]) : "") + tags : '<span class="muted small">still to come</span>') + "</span></div>"; };
  for (const gn of ord) { const c = G[gn], op = !QC.cfg.grp || (gn in QC.OPEN ? QC.OPEN[gn] : c.d < c.t || c.a > 0);
    if (QC.cfg.grp) h.push('<div class="pgh" data-g="' + esc(gn) + '"><span class="tw">' + (op ? "&#9662;" : "&#9656;") + "</span><b>" + esc(gn) + "</b>" + pbar(c.d, c.t, c.a) + '<span class="num">' + c.d + "/" + c.t + "</span>" + (c.a ? '<span class="warn-t small">' + c.a + "</span>" : "") + "</div>");
    if (!op) continue; c.td.forEach(k => h.push(line(k, "td"))); c.am.forEach(k => h.push(line(k, "am"))); c.dn.forEach(k => h.push(line(k, "dn"))); }
  $("#qcPg").innerHTML = h.join("");
  $("#qcPgF").innerHTML = "<b>" + Dn + "/" + T + "</b> of the list in the folder" + (A ? ", <b>" + A + "</b> with problems" : "") + (T - Dn ? ", <b>" + (T - Dn) + "</b> still to come" : ", all there") + ". Click a line for its files";
}
function qcLike(it) { const I = qcIssues(), r = []; for (const k in I) I[k].forEach(x => { if (x.c + "|" + x.t === it && !r.includes(x.key)) r.push(x.key); }); return r; }
/* ---------- fixes: rename to the register, keep the latest; check first, then Run, Undo ---------- */
async function qcWrite() { for (const d of QC.cfg.dirs) if (!(await canUse(d, "readwrite"))) throw new Error("Not allowed to change " + d.name); }
function qcTargets() { const p = qcGrid.picked(); return p.length ? p.map(i => QC.rows[i]) : QC.rows; }
async function qcFix(a) {
  try {
    if (!QC.M) { toast("Check first"); return; }
    if (a === "copy") { if (!qcGrid.has()) qcGrid.all(); qcGrid.copy(); return; }
    if (a === "accept") { const keys = [...new Set(qcTargets().map(r => r.acc).filter(Boolean))].filter(k => !QC.acc[k]); if (!keys.length) { toast("Nothing here can be accepted. Pick rows with a revision, duplicate, name, missing type or empty file"); return; }
      const why = await askText("Accept " + keys.length + " problem" + (keys.length > 1 ? "s" : ""), "Why is it right as it is? (optional)"); if (why === null) return; await qcAccept(keys, why); return; }
    let steps = [], title = "", note = "";
    if (a === "rename") { const R = QC.SEL === "name" || QC.SEL.startsWith("one:") ? qcTargets() : QC.M.name.map(x => ({ ren: [{ f: x.f, name: x.to }] }));
      R.forEach(r => (r.ren || []).forEach(x => { if (!QC.acc[qcAccKey("name", { f: x.f })]) steps.push({ op: "move", f: x.f, to: x.f.dir, toRel: x.f.rel, toSame: true, name: x.name }); }));
      title = "Rename to the register"; note = "Each file keeps its folder and gets the register's number and its revision."; }
    if (a === "keep") { const L = QC.SEL === "dup" ? qcTargets().map(r => r.dup).filter(Boolean) : QC.M.dup;
      for (const x of L) { const G = x.fs.slice().sort((p, q) => revCmp(q.rev, p.rev) || (p.fixTo ? 1 : 0) - (q.fixTo ? 1 : 0) || (p.copy ? 1 : 0) - (q.copy ? 1 : 0) || (q.mod || 0) - (p.mod || 0) || String(p.rel).localeCompare(q.rel)); /* same revision: the name as the register wins, then the newest */ G.slice(1).forEach(f => steps.push({ op: "move", f, toMake: [f.dir, "_Superseded"], toRel: (f.rel ? f.rel + "\\" : "") + "_Superseded", name: f.name, why: "keeping " + G[0].name })); }
      title = "Keep the latest, old ones to _Superseded"; note = "For each duplicate the latest revision stays; the others move into a _Superseded folder next to them."; }
    if (!steps.length) { toast(a === "rename" ? "No names to fix" : "No duplicates to tidy"); return; }
    await qcWrite(); const done = await runSteps("qc", title, steps, note);
    if (done && done.length) { diary("file", "Quick check: " + title + ", " + done.length + " file" + (done.length > 1 ? "s" : "") + " (" + done.slice(0, 5).map(d => d.name).join(", ") + (done.length > 5 ? ", …" : "") + ")"); toast(done.length + " done. Undo last run puts them back"); await qcRun(); }
  } catch (e) { toast(e.message || String(e)); }
}
/* ---------- run, export, saved checks ---------- */
async function qcRun() {
  try {
    if (!QC.cfg.dirs.length) { await qcAddDir(); if (!QC.cfg.dirs.length) return; }
    if (!(await qcRead())) return; qcAnalyse(); qcDraw();
    const o = QC.M; diary("check", "Quick check of " + QC.cfg.dirs.map(d => d.name).join(", ") + " (" + qcAgText() + "): " + o.ok.length + "/" + o.order.length + " fine, " + o.miss.length + " missing, " + o.dup.length + " duplicates");
  } catch (e) { toast(e.message || String(e)); }
}
async function qcAddDir() { const d = await pickDir("ltout", "read"); if (!d) return; for (const x of QC.cfg.dirs) if (await x.isSameEntry(d)) { toast(d.name + " is already in"); return; } QC.cfg.dirs.push(d); await qcSave(); qcClear(); }
/* the folder list changed: the last results no longer fit, so they go */
function qcClear() { QC.M = null; QC.FL = []; QC.rows = []; QC.SEL = "num"; qcDraw(); }
function qcSummary() { const o = QC.M, n = o.order.length, a = ["Quick check " + niceD(today()) + ", " + QC.cfg.dirs.map(d => d.name).join(", ") + ", " + qcAgText()];
  a.push("Drawings: " + o.ok.length + "/" + n + " fine" + (o.miss.length ? ", " + o.miss.length + " missing" : "") + (o.notList.length ? ", " + o.notList.length + " not on the list" : "") + (!QC.cfg.ignoreRev && o.rev.length ? ", " + o.rev.length + " with a different revision from the MIDP" : "") + (QC.cfg.ignoreRev ? " (revision ignored)" : ""));
  o.tys.forEach(t => { const c = o.types[t]; a.push(t.toUpperCase() + ": " + c.dw + "/" + c.exp + " drawings, " + c.files + " files"); });
  a.push("Duplicates: " + o.dup.length + (o.pair.length ? ", missing a type: " + o.pair.length : "") + (o.empty.length ? ", empty files: " + o.empty.length : "") + (o.notDwg.length ? ", not drawings: " + o.notDwg.length : "")); return a.join("\r\n"); }
function qcCsv() { const Q = [["miss", "Missing"], ["notlist", "Not on the list"], ["rev", "Revision"], ["dup", "Duplicate"], ["pair", "Missing a type"], ["empty", "Empty file"], ["loose", "Named differently"], ["notdwg", "Not a drawing"], ["name", "Name"]], out = [["Check", "Drawing", "What", "Files"]];
  for (const [q, l] of Q) { if (q === "rev" && QC.cfg.ignoreRev) continue; (qcList(q) || { rows: [] }).rows.forEach(r => out.push([l, r.n || "", r.p.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), fcell(r.fs) || r.t || ""])); }
  download("Quick check " + today() + ".csv", out.map(r => r.map(csvCell).join(",")).join("\r\n")); }
$("#qcAdd").onclick = async () => { await qcAddDir(); };
$("#qcFolders").onclick = async e => { const b = e.target.closest("[data-rmf]"); if (!b) return; QC.cfg.dirs.splice(+b.dataset.rmf, 1); await qcSave(); qcClear(); };
$("#qcSubs").onchange = async () => { QC.cfg.subs = $("#qcSubs").checked; await qcSave(); };
$("#qcTypes").onclick = async e => { const b = e.target.closest("[data-ty]"); if (!b) return; let t = b.dataset.ty, T = QC.cfg.types;
  if (t === "+") { t = await askText("Another file type", "Type (like nwd)"); if (!t) return; t = t.replace(/^\./, "").toLowerCase(); if (!T.includes(t)) T.push(t); }
  else { const i = T.indexOf(t); if (i >= 0) T.splice(i, 1); else T.push(t); }
  await qcSave(); qcBar(); if (QC.M) { qcAnalyse(); qcDraw(); } };
$("#qcRev").onclick = async () => { QC.cfg.ignoreRev = !QC.cfg.ignoreRev; await qcSave(); if (QC.M) { qcAnalyse(); qcDraw(); } else qcBar(); };
$("#qcG").onclick = async e => { const b = e.target.closest("button"); if (!b) return; QC.cfg.grp = b.dataset.g; QC.OPEN = {}; await qcSave(); qcBar(); if (QC.M) qcDrawPg(); };
async function qcSetAgainst(a) { QC.cfg.against = a; await qcSave(); qcBar(); if (QC.M) { qcAnalyse(); qcDraw(); } }
$("#qcAg").onclick = e => { const r = e.target.getBoundingClientRect(), m = [], a = QC.cfg.against;
  if (a.kind === "pick") m.push({ label: esc(qcAgText()) + ' <span class="muted">from Memory</span>', on: true, fn: () => { } }, "-");
  m.push({ label: "The whole MIDP", on: a.kind === "midp" && !a.cat && !a.tower && !a.typo, fn: () => qcSetAgainst({ kind: "midp" }) });
  m.push({ label: "Part of the MIDP (section, tower, typology)…", on: a.kind === "midp" && (a.cat || a.tower || a.typo), fn: qcPartDlg });
  if (myList().length) m.push({ label: "My list <span class=\"muted\">" + myList().length + "</span>", on: a.kind === "list", fn: () => qcSetAgainst({ kind: "list" }) });
  const ss = qcSets(); if (ss.length) m.push("-"); ss.forEach(s => m.push({ label: "My set: " + esc(s.name) + ' <span class="muted">' + s.keys.length + "</span>", on: a.kind === "set" && a.set === s.id, fn: () => qcSetAgainst({ kind: "set", set: s.id }) }));
  const ts = tasks().filter(t => t.status !== "Done" && count(t)); if (ts.length) m.push("-"); ts.slice(0, 15).forEach(t => m.push({ label: "Task " + esc(t.code) + ": " + esc(t.title) + ' <span class="muted">' + count(t) + "</span>", on: a.kind === "task" && a.task === t.id, fn: () => qcSetAgainst({ kind: "task", task: t.id }) }));
  m.push("-", { label: "Only what is in the folder <span class=\"muted\">names and revisions, nothing missing</span>", on: a.kind === "folder", fn: () => qcSetAgainst({ kind: "folder" }) });
  popMenu(r.left, r.bottom + 4, m); };
async function qcPartDlg() { const L = drawings(), F = [["cat", "Section"], ["tower", "Tower"], ["typo", "Typology"]], a = QC.cfg.against;
  const ok = await dialog("Part of the MIDP", F.map(([k, l]) => { const v = [...new Set(L.map(d => d[k]).filter(x => x && x !== "-"))].sort(); return '<div class="field"><span>' + l + '</span><select data-pp="' + k + '"><option value="">All</option>' + v.map(x => "<option" + (a[k] === x ? " selected" : "") + ">" + esc(x) + "</option>").join("") + "</select></div>"; }).join(""), "Use", "Cancel");
  if (!ok) return; const o = { kind: "midp" }; $$("#dBody [data-pp]").forEach(s => { if (s.value) o[s.dataset.pp] = s.value; }); qcSetAgainst(o); }
$("#qcCards").onclick = e => { const q = e.target.closest("[data-q]"); if (!q || !QC.M) return; QC.SEL = q.dataset.q; qcDraw(); };
$("#qcChk").onclick = async e => { const t = e.target; if (!QC.M) return;
  if (t.dataset.m) { QC.cfg.mode = t.dataset.m; QC.OPEN = {}; await qcSave(); qcDrawPg(); return; }
  if (t.dataset.ck) { const k = t.dataset.ck; QC.cfg.chk[k] = QC.cfg.chk[k] ? 0 : 1; await qcSave(); qcDrawPg(); return; }
  if (t.dataset.unaccall) { await qcUnaccept(QC.M.accd.map(a => a.key)); toast("All problems count again"); return; }
  if (t.dataset.fold) { $$("#qcPg .pgh").forEach(g => QC.OPEN[g.dataset.g] = t.dataset.fold === "1"); qcDrawPg(); } };
$("#qcPg").onclick = e => { const t = e.target;
  if (t.dataset.acc) { const tg = t.closest("[data-it]"), L = qcLike(tg.dataset.it); if (L.length > 1) popMenu(e.clientX, e.clientY, [{ label: "Accept for this drawing", fn: () => qcAccept([t.dataset.acc]) }, { label: "Accept for all " + L.length + " drawings with “" + esc(tg.dataset.it.replace(/^[a-z]+\|/, "")) + "”", fn: () => qcAccept(L) }]); else qcAccept([t.dataset.acc]); return; }
  if (t.dataset.unacc) { qcUnaccept([t.dataset.unacc]); toast("Counts as a problem again"); return; }
  const g = t.closest(".pgh"); if (g) { const gv = g.dataset.g; QC.OPEN[gv] = !g.querySelector(".tw").textContent.includes("▾"); qcDrawPg(); return; }
  const l = t.closest("[data-k]"); if (l) { QC.SEL = "one:" + l.dataset.k; qcDraw(); } };
$("#qcPg").oncontextmenu = e => { const tg = e.target.closest("[data-it]"); if (!tg) return; e.preventDefault(); const k = tg.querySelector("[data-acc]"); const L = qcLike(tg.dataset.it); popMenu(e.clientX, e.clientY, [{ label: "Accept for this drawing", fn: () => qcAccept([k.dataset.acc]) }].concat(L.length > 1 ? [{ label: "Accept for all " + L.length + " drawings with this", fn: () => qcAccept(L) }] : [])); };
$$("#qcAct [data-q]").forEach(b => b.onclick = () => qcFix(b.dataset.q));
$("#qcUndo").onclick = async () => { if (await undoRun("qc")) { diary("file", "Quick check: undid the last run"); qcRun(); } qcPickUI(); };
$("#qcRun").onclick = qcRun;
$("#qcExp").onclick = e => { if (!QC.M) { toast("Check first"); return; } const r = e.target.getBoundingClientRect(); popMenu(r.left, r.bottom + 4, [{ label: "Copy the summary (for an email)", fn: () => navigator.clipboard.writeText(qcSummary()).then(() => toast("Summary copied")) }, { label: "Save every problem as CSV (Downloads)", fn: qcCsv }, { label: "Copy the table on screen", fn: () => { qcGrid.all(); qcGrid.copy(true, true); } }]); };
$("#qcSaved").onclick = e => { const r = e.target.getBoundingClientRect(), P = QC.cfg.presets, m = P.map(p => ({ label: esc(p.name) + ' <span class="muted">' + esc(p.dirs.map(d => d.name).join(", ")) + "</span>", fn: async () => { Object.assign(QC.cfg, { dirs: p.dirs.slice(), subs: p.subs, against: structuredClone(p.against), types: p.types.slice(), ignoreRev: p.ignoreRev }); await qcSave(); qcRun(); } }));
  if (P.length) m.push("-");
  m.push({ label: "Save this check as…", fn: async () => { const n = await askText("Save this check", "Name (like T1 IFC issue)"); if (!n) return; QC.cfg.presets = P.filter(p => p.name.toLowerCase() !== n.toLowerCase()); QC.cfg.presets.push({ name: n, dirs: QC.cfg.dirs.slice(), subs: QC.cfg.subs, against: structuredClone(QC.cfg.against), types: QC.cfg.types.slice(), ignoreRev: QC.cfg.ignoreRev }); await qcSave(); toast("Saved: " + n); } });
  if (P.length) m.push({ label: "Delete a saved check…", fn: () => popMenu(r.left, r.bottom + 4, P.map((p, i) => ({ label: esc(p.name), fn: async () => { P.splice(i, 1); await qcSave(); toast("Deleted"); } }))) });
  popMenu(r.left, r.bottom + 4, m); };
async function initQuick() { QC.cfg = Object.assign(QDEF(), (await kvGet("qc")) || {}); QC.acc = (await kvGet("qcAcc")) || {}; qcDraw(); }
