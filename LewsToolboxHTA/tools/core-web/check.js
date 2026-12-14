/* ---------- Checking: an output folder against a task, a MIDP section or a picked drawing (read only) ---------- */
const CK = { dir: null, against: "", rows: [], tab: "all" };
function ckOptions() {
  const o = [], L = tasks().filter(t => count(t)), secs = [...new Set(drawings().filter(d => !d.isModel).map(d => d.cat))];
  L.forEach(t => o.push(["task:" + t.id, "Task " + t.code + ": " + t.title + " (" + count(t) + ")"]));
  secs.forEach(s => o.push(["cat:" + s, "MIDP: " + s]));
  if (CK.against.startsWith("pick:")) { const d = S.P && S.P.drawings[CK.against.slice(5)]; if (d) o.unshift([CK.against, "Drawing " + (d.num || "")]); }
  if (!o.some(x => x[0] === CK.against)) CK.against = (o[0] || [""])[0];
  $("#ckAgainst").innerHTML = o.map(x => '<option value="' + esc(x[0]) + '"' + (x[0] === CK.against ? " selected" : "") + ">" + esc(x[1]) + "</option>").join("") || "<option>nothing to check against yet</option>";
}
function needList() {
  const a = CK.against, D = S.P ? S.P.drawings : {};
  if (a.startsWith("task:")) { const t = byId(a.slice(5)); return t ? (t.subs || []).filter(s => !s.listGone).map(s => { const k = subKey(s), d = D[k]; return { key: k || (s.dwg || s.title), num: (d && d.num) || s.dwg || s.title, title: d ? d.title : s.title, rev: d ? d.rev : "" }; }) : []; }
  if (a.startsWith("cat:")) return drawings().filter(d => !d.isModel && d.cat === a.slice(4)).map(d => ({ key: d.key, num: d.num, title: d.title, rev: d.rev }));
  if (a.startsWith("pick:")) { const d = D[a.slice(5)]; return d ? [{ key: a.slice(5), num: d.num, title: d.title, rev: d.rev }] : []; }
  return [];
}
$("#ckPick").onclick = async () => { try { CK.dir = await showDirectoryPicker({ id: "ltout", mode: "read" }); $("#ckPath").textContent = CK.dir.name; } catch { } };
$("#ckAgainst").onchange = () => { CK.against = $("#ckAgainst").value; };
async function listFiles(dir, sub, path = "", out = []) {
  for await (const [name, h] of dir.entries()) {
    if (work.stop) break;
    if (h.kind === "file") { if (!/^~\$|\.tmp$|\.bak$|\.\d{4}\.rvt$/i.test(name)) out.push({ name, path: path + name }); if (out.length % 200 === 0) workStep(0, 0, out.length + " files read"); }
    else if (sub && !/^(_superseded|superseded|_replaced|backups?)$/i.test(name)) await listFiles(h, sub, path + name + "\\", out);
  }
  return out;
}
$("#ckRun").onclick = async () => {
  if (!CK.dir) { toast("Pick the output folder first."); return; }
  if (!(await CK.dir.queryPermission({ mode: "read" }) === "granted" || await CK.dir.requestPermission({ mode: "read" }) === "granted")) return;
  const need = needList(); if (!need.length) { toast("Nothing to check against: pick a task or a MIDP section."); return; }
  workStart("Reading the output folder"); let files;
  try { files = await listFiles(CK.dir, $("#ckSub").checked); } finally { workEnd(); }
  const byKey = {}, used = new Set();
  for (const f of files) { const base = f.name.replace(/\.[^.]+$/, ""), s = splitNo(base.replace(/_/g, "-").split(/\s/)[0]); (byKey[s.key] = byKey[s.key] || []).push({ f, rev: s.rev, ext: (/\.([^.]+)$/.exec(f.name) || [, ""])[1].toUpperCase() }); }
  CK.rows = need.map(n => {
    const k = String(n.key).toUpperCase(), hits = byKey[k] || []; hits.forEach(h => used.add(h.f.path));
    const revs = [...new Set(hits.map(h => h.rev).filter(Boolean))].sort(revCmp), top = revs[revs.length - 1] || "", types = [...new Set(hits.map(h => h.ext))].sort();
    let res = "found", cls = "ok";
    if (!hits.length) { res = "missing"; cls = "bad"; }
    else if (n.rev && top && revCmp(top, n.rev) < 0) { res = "older rev than the register (" + n.rev + ")"; cls = "bad"; }
    else if (n.rev && !top) { res = "no rev in the file name"; cls = "warn"; }
    else if (revs.length > 1) { res = "more than one rev here: " + revs.join(", "); cls = "warn"; }
    else if (!types.includes("PDF")) { res = "no PDF"; cls = "warn"; }
    return { num: n.num, title: n.title, need: n.rev, found: hits.length, rev: top, types: types.join(" "), res, cls };
  });
  CK.extra = files.filter(f => !used.has(f.path));
  const c = { ok: CK.rows.filter(r => r.cls === "ok").length, warn: CK.rows.filter(r => r.cls === "warn").length, bad: CK.rows.filter(r => r.cls === "bad").length };
  $("#sum").innerHTML = [["needed", need.length], ["found", c.ok, "ok"], ["to look at", c.warn, "warn"], ["missing or old", c.bad, "bad"], ["not on the list", CK.extra.length], ["files read", files.length]].map(x => '<div><b class="' + (x[2] || "") + '">' + x[1] + "</b><span>" + x[0] + "</span></div>").join("");
  $("#nChk").textContent = c.bad || ""; $("#nChk").className = "n" + (c.bad ? " bad" : "");
  renderCheck(); diary("check", "Output check of " + CK.dir.name + " against " + $("#ckAgainst").selectedOptions[0].text + ": " + c.ok + " found, " + c.warn + " to look at, " + c.bad + " missing or old, " + CK.extra.length + " extra");
};
function renderCheck() {
  ckOptions(); if (!CK.rows.length) return;
  const rows = CK.tab === "extra" ? null : CK.rows.filter(r => CK.tab === "all" || r.cls !== "ok");
  $("#ckBody").innerHTML = rows ? rows.map((r, i) => '<tr style="animation:slidein .3s ' + Math.min(i, 20) * 20 + 'ms backwards"><td class="mono">' + esc(r.num) + "</td><td>" + esc(r.title) + "</td><td>" + esc(r.need) + "</td><td>" + (r.found ? r.found + " file" + (r.found > 1 ? "s" : "") + (r.rev ? ", rev " + esc(r.rev) : "") : "") + "</td><td>" + esc(r.types) + '</td><td class="' + r.cls + '">' + esc(r.res) + "</td></tr>").join("") || '<tr><td colspan="6" class="muted">No problems.</td></tr>'
    : CK.extra.slice(0, 500).map(f => '<tr><td colspan="5" class="mono">' + esc(f.path) + '</td><td class="warn">not on the list</td></tr>').join("") || '<tr><td colspan="6" class="muted">Every file is on the list.</td></tr>';
}
$("#ckTabs").onclick = e => { const b = e.target.closest("button"); if (!b) return; CK.tab = b.dataset.k; $$("#ckTabs button").forEach(x => x.setAttribute("aria-pressed", x === b)); renderCheck(); };
