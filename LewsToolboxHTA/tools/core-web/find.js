/* ---------- Find: drawings in many folders at once. READ ONLY ----------
   The folders are opened for reading only. Nothing here can rename, move, copy into or delete
   anything in them. The only outputs are the clipboard, a CSV in Downloads, and a PDF preview tab. */
const FD = { folders: [], idx: null, readAt: "", rows: [], f: "all", type: "" };
async function fdSave() { await kvSet("fFolders", FD.folders.map(x => ({ h: x.h, base: x.base }))); }
function fdFolders() {
  $("#fFolders").innerHTML = FD.folders.map((x, i) => '<li><span class="mono" title="' + esc(x.h.name) + '">' + esc(x.h.name) + '</span><span class="muted mono">' + (x.n != null ? x.n.toLocaleString("en-GB") + " files" : "") + '</span><button class="x" data-x="' + i + '" title="Take out of the list">&times;</button><input data-b="' + i + '" value="' + esc(x.base) + '" placeholder="Full path, e.g. D:\\ACC\\Project\\' + esc(x.h.name) + '"></li>').join("") || '<li class="muted small" style="display:block;padding:8px 0">No folders yet</li>';
}
$("#fFolders").addEventListener("click", async e => { const b = e.target.closest("[data-x]"); if (!b) return; FD.folders.splice(+b.dataset.x, 1); FD.idx = null; await fdSave(); fdFolders(); fdStatus(); });
$("#fFolders").addEventListener("change", async e => { const i = e.target.dataset.b; if (i == null) return; FD.folders[+i].base = e.target.value.trim().replace(/[\\/]+$/, ""); await fdSave(); renderFind(); });
$("#fAdd").onclick = async () => { const d = await pickDir("ltfind", "read"); if (!d) return; for (const x of FD.folders) if (await x.h.isSameEntry(d)) { toast("Already in the list"); return; } FD.folders.push({ h: d, base: "" }); FD.idx = null; await fdSave(); fdFolders(); fdStatus(); };
function fdStatus() { $("#fRead").textContent = FD.idx ? "Read " + FD.readAt + ": " + FD.folders.reduce((n, x) => n + (x.n || 0), 0).toLocaleString("en-GB") + " files, " + FD.idx.length.toLocaleString("en-GB") + " with a drawing number" : FD.folders.length ? "Not read yet" : "Add a folder first"; $("#nFind").textContent = ""; }
async function fdRead() {
  if (!FD.folders.length) { toast("Add a folder to look in"); return false; }
  const all = []; workStart("Reading the folders");
  try {
    for (const x of FD.folders) {
      if (work.stop) break;
      if (!(await canUse(x.h, "read"))) { toast("Not allowed to read " + x.h.name); continue; }
      $("#workText").textContent = "Reading " + x.h.name;
      const L = await walk(x.h, { sub: true, skipSup: false, max: 80000 }); x.n = L.length;
      for (const f of L) { const p = parseName(f.name); if (p.key) all.push({ key: p.key, rev: p.rev, ext: p.ext, name: f.name, path: f.path, dirPath: f.dirPath, h: f.h, src: x, sup: f.sup }); }
    }
  } finally { workEnd(); }
  FD.idx = all; FD.readAt = stamp().slice(11) + " " + niceD(today()); fdFolders(); fdStatus(); return true;
}
$("#fReadGo").onclick = async () => { if (await fdRead() && $("#fIn").value.trim()) fdFind(); };
/* what to look for: full numbers (revision ignored) or short numbers like 10102 */
function fdQueries() {
  const out = [], seen = new Set();
  for (let t of $("#fIn").value.split(/[\r\n,;\t]+/)) {
    t = t.trim().split(/\s+/)[0] || ""; if (!t) continue;
    const full = isDocNo(t.replace(/_/g, "-")), q = full ? splitNo(t.replace(/_/g, "-")).key : t.toUpperCase();
    if (seen.has(q)) continue; seen.add(q); out.push({ q, full, label: full ? (reg(q) ? reg(q).num : q) : t });
  }
  return out;
}
async function fdFind() {
  if (!FD.idx && !(await fdRead())) return;
  const Q = fdQueries(); if (!Q.length) { toast("Paste drawing numbers first"); return; }
  FD.rows = [];
  for (const q of Q) {
    const hits = FD.idx.filter(e => q.full ? e.key === q.q : e.key.endsWith("-" + q.q) || e.key === q.q);
    const keys = [...new Set(hits.map(e => e.key))];
    if (!keys.length) { FD.rows.push({ q, key: q.q, miss: true }); continue; }
    for (const k of keys) {
      const L = hits.filter(e => e.key === k), top = revsOf(L.filter(e => !e.sup)).pop() || revsOf(L).pop() || "";
      FD.rows.push({ q, key: k, files: L.sort((a, b) => revCmp(b.rev, a.rev) || a.ext.localeCompare(b.ext)).map(e => Object.assign(e, { latest: e.rev === top && !e.sup })) });
    }
  }
  /* dates only for the files found, so reading stays quick */
  for (const r of FD.rows) for (const e of r.files || []) if (e.mod == null) { try { const f = await e.h.getFile(); e.mod = f.lastModified; e.size = f.size; } catch { e.mod = 0; } }
  const types = [...new Set(FD.rows.flatMap(r => (r.files || []).map(e => e.ext.toUpperCase())))].sort();
  $("#fType").innerHTML = '<option value="">All types</option>' + types.map(t => '<option' + (t === FD.type ? " selected" : "") + ">" + t + "</option>").join("");
  renderFind(); kvSet("fIn", $("#fIn").value);
}
$("#fGo").onclick = fdFind;
const fdPath = e => (e.src.base ? e.src.base : e.src.h.name) + "\\" + e.path;
const fdDir = e => (e.src.base ? e.src.base : e.src.h.name) + (e.dirPath ? "\\" + e.dirPath : "");
let fdShown = [];
function renderFind() {
  const want = FD.f, ty = FD.type; fdShown = []; let h = "";
  const found = FD.rows.filter(r => !r.miss), miss = FD.rows.filter(r => r.miss);
  const nq = new Set(FD.rows.map(r => r.q.q)).size, nfound = new Set(found.map(r => r.q.q)).size;
  $("#fSum").innerHTML = FD.rows.length ? [["Looked for", nq], ["Found", nfound, "ok"], ["Not found", miss.length, miss.length ? "bad" : ""], ["Files", found.reduce((a, r) => a + r.files.length, 0)]].map(x => '<div class="' + (x[2] || "") + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>").join("") : "";
  for (const r of FD.rows) {
    if (want === "missing" && !r.miss) continue; if (want !== "missing" && r.miss && want === "latest") continue;
    const d = reg(r.key);
    h += '<tr class="sec"><td colspan="6">' + esc(d ? d.num : r.miss ? r.q.label : r.key) + (d && d.title ? ' <span class="muted">' + esc(d.title) + "</span>" : "") + "</td></tr>";
    if (r.miss) { h += '<tr><td colspan="6"><span class="st bad">Not found in ' + FD.folders.length + " folder" + (FD.folders.length === 1 ? "" : "s") + "</span></td></tr>"; continue; }
    for (const e of r.files) {
      if (want === "latest" && !e.latest) continue; if (ty && e.ext.toUpperCase() !== ty) continue;
      const i = fdShown.push(e) - 1, old = !e.latest;
      h += '<tr data-i="' + i + '"' + (old ? ' class="old"' : "") + '><td class="mono">' + esc(e.name) + "</td><td>" + rv(e.rev, old ? "old" : "") + '</td><td><span class="chip">' + esc(e.ext.toUpperCase()) + '</span></td><td class="mono">' + esc(fdDir(e)) + '</td><td class="muted small">' + (e.mod ? fmtMod(e.mod) : "") + "</td><td>" + (e.latest ? '<span class="latest">Latest</span>' : e.sup ? '<span class="muted small">Superseded</span>' : "") + "</td></tr>";
    }
  }
  $("#fBody").innerHTML = h || '<tr><td colspan="6" class="empty">' + (FD.rows.length ? "Nothing in this filter" : "Add the folders to look in, read them once, then paste drawing numbers and click Find") + "</td></tr>";
  fdP.reset();
}
function fdPickUI() { const n = fdP.picked().length; $("#fN").textContent = n ? n + " picked" : "None picked = every row"; }
const fdP = gridPicker($("#fTab"), { id: "fTab", onChange: () => fdPickUI() });
$("#fBody").addEventListener("dblclick", async e => { const tr = e.target.closest("tr[data-i]"); if (!tr) return; const f = fdShown[+tr.dataset.i]; if (!/^pdf$/i.test(f.ext)) { toast("Only PDFs open here. Copy the path to open it in Explorer"); return; } const blob = await f.h.getFile(); window.open(URL.createObjectURL(blob), "_blank"); });
$("#fF").onclick = e => { const b = e.target.closest("button"); if (!b) return; FD.f = b.dataset.f; $$("#fF button").forEach(x => x.setAttribute("aria-pressed", x === b)); renderFind(); };
$("#fType").onchange = () => { FD.type = $("#fType").value; renderFind(); };
$$("#v-find [data-c]").forEach(b => b.onclick = async () => {
  const p = fdP.picked(), L = p.length ? p.map(i => fdShown[i]) : fdShown, c = b.dataset.c;
  if (c === "csv") { const miss = FD.rows.filter(r => r.miss); download("Find " + today() + ".csv", ["Drawing,Revision,Type,Folder,Modified,Latest"].concat(L.map(e => [reg(e.key) ? reg(e.key).num : e.key, e.rev, e.ext.toUpperCase(), fdDir(e), e.mod ? fmtMod(e.mod) : "", e.latest ? "yes" : ""].map(csvCell).join(",")), miss.map(r => csvCell(r.q.label) + ",,,not found,,")).join("\r\n")); toast("Saved to your Downloads folder"); return; }
  if (!L.length) { toast("Nothing to copy"); return; }
  const text = c === "paths" ? L.map(fdPath) : c === "folders" ? [...new Set(L.map(fdDir))] : [...new Set(L.map(e => (reg(e.key) ? reg(e.key).num : e.key) + (e.rev ? " " + e.rev : "")))];
  await navigator.clipboard.writeText(text.join("\r\n")); toast("Copied " + text.length + " " + (c === "paths" ? "path" : c === "folders" ? "folder" : "line") + (text.length === 1 ? "" : "s"));
});
$("#fFrom").onchange = async () => {
  const v = $("#fFrom").value; $("#fFrom").value = ""; if (!v) return; let L = [];
  if (v === "reg") L = drawings().filter(d => !d.isModel).map(d => d.num);
  else {
    const opts = v === "task" ? tasks().filter(t => count(t)).map(t => [t.id, t.code + ": " + t.title]) : [...new Set(drawings().filter(d => !d.isModel).map(d => d.cat))].map(c => [c, c]);
    if (!opts.length) { toast("Nothing there yet"); return; }
    if (!(await dialog(v === "task" ? "Fill from a task" : "Fill from a MIDP section", '<div class="field"><span>' + (v === "task" ? "Task" : "Section") + '</span><select id="fSel">' + opts.map(o => '<option value="' + esc(o[0]) + '">' + esc(o[1]) + "</option>").join("") + "</select></div>", "Fill", "Cancel"))) return;
    const s = $("#fSel").value;
    L = v === "task" ? (byId(s).subs || []).filter(x => !x.listGone).map(x => { const k = subKey(x); return k && reg(k) ? reg(k).num : x.dwg || ""; }).filter(Boolean) : drawings().filter(d => !d.isModel && d.cat === s).map(d => d.num);
  }
  $("#fIn").value = L.join("\n"); toast(L.length + " drawing numbers");
};
async function initFind() { FD.folders = ((await kvGet("fFolders")) || []).map(x => ({ h: x.h, base: x.base || "" })); $("#fIn").value = (await kvGet("fIn")) || ""; fdFolders(); fdStatus(); }
