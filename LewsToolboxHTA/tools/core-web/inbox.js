/* ---------- Smart Inbox: file loose drawings in the right place, with the right name ----------
   Where a file goes: 1) next to its older revision already filed, 2) your rules (inbox.json, shared with
   the toolbox), 3) you choose. Names are fixed to the register's number. Old revisions go to a
   Superseded folder (the toolbox's name for it). Check first, then Run; nothing is overwritten; Undo. */
const IB = { inDir: null, root: null, store: null, items: [], index: null, skip: new Set(), pickTo: {} };
const IB_RULES = "pdf -> Drawings\\PDF\r\ndwg, dxf -> Drawings\\DWG\r\nrvt, rfa, ifc, nwc, nwd, nwf -> Models\r\nxlsx, xls, csv -> Schedules\r\ndocx, doc -> Documents";
async function ibLoad() {
  const s = await readJson("inbox.json", {}) || {};
  if (s.rules == null) s.rules = IB_RULES; s.mode = s.mode === "move" ? "move" : "copy"; if (s.sup == null) s.sup = true; if (s.fix == null) s.fix = true;
  IB.store = s; $("#iSup").checked = !!s.sup; $("#iFix").checked = !!s.fix; $$("#iMode button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === s.mode)); ibRules();
}
/* save only the shared choices; every other field the toolbox keeps is left as it is */
async function ibSave(ch) { Object.assign(IB.store, ch); await update("inbox.json", d => { Object.assign(d, ch); }, {}); }
function ibRuleList() {
  const out = [];
  for (const line of String(IB.store.rules || "").split(/\r?\n/)) { const m = /^\s*(.+?)\s*-+>\s*(.+?)\s*$/.exec(line); if (!m) continue; const t = /^(contains|starts)\s*:\s*(.+)$/i.exec(m[1]);
    out.push(t ? { type: t[1].toLowerCase(), val: t[2].trim().toLowerCase(), folder: m[2], text: m[1] } : { type: "ext", val: "," + m[1].toLowerCase().replace(/[\s.]+/g, "").replace(/;/g, ",") + ",", folder: m[2], text: m[1] }); }
  return out;
}
function ibRules() { $("#iRuleList").innerHTML = ibRuleList().map(r => '<li style="grid-template-columns:1fr 16px 1.3fr"><span class="mono">' + esc(r.text) + '</span><span class="muted">&rarr;</span><span class="mono">' + esc(r.folder) + "</span></li>").join("") || '<li class="muted small" style="display:block">No rules yet</li>'; }
$("#iRules").onclick = async () => {
  if (!(await dialog("Smart Inbox rules", '<p class="muted small">One rule a line, first match wins. By file type: <span class="mono">pdf, dwf -&gt; Drawings\\PDF</span>. By name: <span class="mono">contains: clash -&gt; Coordination</span> or <span class="mono">starts: RFI -&gt; RFI\\{REV}</span>. Folders are inside the filing folder. You can use {EXT}, {REV}, {TOWER} and {TYPO}.</p><div class="field"><textarea id="iRT" class="in rules">' + esc(IB.store.rules) + "</textarea></div>", "Save", "Cancel"))) return;
  await ibSave({ rules: $("#iRT").value }); ibRules(); ibAnalyse(); toast(ibRuleList().length + " rules saved, shared with the toolbox");
};
$("#iSup").onchange = async () => { await ibSave({ sup: $("#iSup").checked }); ibAnalyse(); };
$("#iFix").onchange = async () => { await ibSave({ fix: $("#iFix").checked }); ibAnalyse(); };
$("#iMode").onclick = async e => { const b = e.target.closest("button"); if (!b) return; await ibSave({ mode: b.dataset.m }); $$("#iMode button").forEach(x => x.setAttribute("aria-pressed", x === b)); ibRender(); };
$("#iIn").onclick = async () => { const d = await pickDir("ltinbox", "readwrite"); if (!d) return; IB.inDir = d; kvSet("iIn", d); $("#iInP").textContent = d.name; IB.skip.clear(); IB.pickTo = {}; await ibRead(false); };
$("#iRoot").onclick = async () => { const d = await pickDir("ltfiling", "readwrite"); if (!d) return; IB.root = d; kvSet("iRoot", d); $("#iRootP").textContent = d.name; IB.index = null; IB.pickTo = {}; await ibRead(true); };
$("#iRead").onclick = () => ibRead(true);
/* read the incoming files and (once) what's already filed */
async function ibRead(fresh) {
  try {
    if (IB.inDir) { if (!(await canUse(IB.inDir, "read"))) return; workStart("Reading " + IB.inDir.name); try { IB.items = (await walk(IB.inDir, { sub: true, max: 1500 })).filter(f => f.depth <= 2); } finally { workEnd(); } }
    if (IB.root && (fresh || !IB.index)) {
      if (!(await canUse(IB.root, "read"))) return; IB.index = {};
      workStart("Reading the filing folder " + IB.root.name);
      try { for (const f of await walk(IB.root, { sub: true, skipSup: false, max: 60000 })) { const p = parseName(f.name); if (p.key) (IB.index[p.key + "|" + p.ext] = IB.index[p.key + "|" + p.ext] || []).push({ dir: f.dir, dirPath: f.dirPath, rev: p.rev, name: f.name, sup: f.sup || /(^|\\)(superseded|ss|archive|old)(\\|$)/i.test(f.dirPath) }); } } finally { workEnd(); }
    }
    ibAnalyse();
  } catch (e) { toast(e.message || String(e)); }
}
function ibAnalyse() {
  const rl = ibRuleList(), out = [];
  for (const f of IB.items) {
    if (IB.skip.has(f.path)) continue;
    const p = parseName(f.name), d = p.key ? reg(p.key) : null, it = { f, p, d, newName: f.name, dest: null, toMake: null, rel: "", why: "", block: "", old: [] };
    if (IB.store.fix && d) { const g = goodName(f, d.num); if (g) it.newName = g; }
    const rev = parseName(it.newName).rev, have = (IB.index && p.key ? IB.index[p.key + "|" + p.ext] || [] : []).filter(x => !x.sup);
    let best = null; for (const x of have) if (!best || revCmp(x.rev, best.rev) > 0) best = x;
    const chosen = IB.pickTo[f.path];
    if (!IB.root) it.block = "Pick the filing folder";
    else if (chosen) { it.dest = chosen.dir; it.rel = chosen.rel; it.why = "You chose"; }
    else if (best) { it.dest = best.dir; it.rel = best.dirPath; it.why = "Next to " + (best.rev ? "revision " + best.rev : "the one filed"); }
    else {
      const low = f.name.toLowerCase();
      for (const q of rl) {
        if (!((q.type === "ext" && q.val.includes("," + p.ext + ",")) || (q.type === "contains" && low.includes(q.val)) || (q.type === "starts" && low.startsWith(q.val)))) continue;
        const folder = q.folder.replace(/\{EXT\}/gi, p.ext.toUpperCase()).replace(/\{REV\}/gi, rev || "No rev").replace(/\{TOWER\}/gi, d && d.tower ? d.tower : "No tower").replace(/\{TYPO\}/gi, d && d.typo ? d.typo : "No typology");
        if (/^([a-z]:|\\\\)/i.test(folder)) { it.block = "The rule points outside the filing folder"; break; }
        it.rel = folder.replace(/^[\\/]+|[\\/]+$/g, "").replace(/\//g, "\\"); it.toMake = [IB.root, it.rel]; it.why = "Rule: " + q.text + (d && /\{(TOWER|TYPO)\}/i.test(q.folder) ? ", register" : ""); break;
      }
      if (!it.toMake && !it.block) it.block = "No rule fits: choose a place";
    }
    if (!it.block && (it.dest || it.toMake) && rev) {
      const here = have.filter(x => x.dirPath.toLowerCase() === it.rel.toLowerCase() && x.rev);
      for (const x of here) { const c = revCmp(x.rev, rev); if (c > 0) it.block = "Older than " + x.rev + " already filed"; else if (c < 0 && IB.store.sup) it.old.push(x); }
    }
    out.push(it);
  }
  IB.list = out; ibRender();
}
function ibRender() {
  const L = IB.list || [], placed = L.filter(i => !i.block).length, ren = L.filter(i => i.newName !== i.f.name).length, red = L.filter(i => i.block).length, old = L.reduce((a, i) => a + (i.block ? 0 : i.old.length), 0);
  $("#iSum").innerHTML = [["Waiting to file", L.length], ["Place found", placed, "ok"], ["Name to fix", ren, ren ? "warn" : ""], ["No place yet", red, red ? "bad" : ""], ["Old revisions to retire", old]].map(x => '<div class="' + (x[2] || "") + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>").join("");
  $("#nInb").textContent = L.length || "";
  $("#iBody").innerHTML = L.map((it, i) => '<tr data-i="' + i + '"><td class="mono">' + esc(it.f.path) + "</td><td>" + (it.d ? '<span class="mono">' + esc(it.d.num.split("-").pop()) + "</span> " + rv(parseName(it.newName).rev) : '<span class="muted">' + (it.p.key ? "Not on the register" : "—") + "</span>") +
    '</td><td><span class="dest' + (it.block ? " none" : "") + '">' + esc(it.block && !it.rel ? it.block : (IB.root ? IB.root.name : "") + (it.rel ? "\\" + it.rel : "")) + '</span><span class="why">' + esc(it.block && it.rel ? it.block : it.why) + "</span></td><td>" +
    (it.newName !== it.f.name ? '<div class="ren" title="' + esc(it.newName) + '"><del>' + esc(it.f.name) + "</del><br><ins>" + esc(it.newName) + "</ins></div>" : '<span class="muted">Fine</span>') + '</td><td class="muted small">' + (it.old.length ? it.old.map(x => rv(x.rev, "old")).join(" ") + " to Superseded" : "") + "</td></tr>").join("") ||
    '<tr><td colspan="5" class="empty">' + (IB.inDir ? "Nothing waiting in " + esc(IB.inDir.name) : "Pick the Incoming folder with the loose files, and the filing folder they are sorted into") + "</td></tr>";
  ibP.reset();
}
function ibPickUI() { const n = ibP.picked().length; $("#iN").textContent = n ? n + " picked" : "None picked = every file"; $("#iUndo").disabled = !(RUN.last.inbox && RUN.last.inbox.done.length); $("#iGo").textContent = "Check, then " + (IB.store && IB.store.mode === "move" ? "move" : "copy"); }
const ibP = gridPicker($("#iTab"), { id: "iTab", onChange: () => ibPickUI() });
$("#iSkip").onclick = () => { const p = ibP.picked(); if (!p.length) { toast("Pick the files to leave out"); return; } p.forEach(i => IB.skip.add(IB.list[i].f.path)); ibAnalyse(); toast(p.length + " left out until you look again"); };
$("#iSet").onclick = async () => {
  const p = ibP.picked(); if (!p.length) { toast("Pick the files first"); return; } if (!IB.root) { toast("Pick the filing folder first"); return; }
  const d = await pickDir("ltfiling", "readwrite"); if (!d) return;
  const path = await IB.root.resolve(d); if (!path) { toast("Choose a folder inside " + IB.root.name); return; }
  p.forEach(i => IB.pickTo[IB.list[i].f.path] = { dir: d, rel: path.join("\\") }); ibAnalyse();
};
$("#iGo").onclick = async () => {
  try {
    if (!IB.inDir || !IB.root) { toast("Pick the Incoming folder and the filing folder"); return; }
    if (!(await canUse(IB.root, "readwrite")) || (IB.store.mode === "move" && !(await canUse(IB.inDir, "readwrite")))) return;
    const p = ibP.picked(), L = (p.length ? p.map(i => IB.list[i]) : IB.list).filter(i => !i.block), steps = [];
    if (!L.length) { toast("Nothing can be filed yet: the red ones need a place"); return; }
    for (const it of L) {
      for (const x of it.old) steps.push({ op: "move", f: { h: await x.dir.getFileHandle(x.name), dir: x.dir, name: x.name, path: (x.dirPath ? x.dirPath + "\\" : "") + x.name }, toMake: [x.dir, "Superseded"], toRel: (x.dirPath ? x.dirPath + "\\" : "") + "Superseded", name: x.name });
      steps.push({ op: IB.store.mode, f: it.f, to: it.dest, toMake: it.dest ? null : it.toMake, toRel: it.rel, name: it.newName, it });
    }
    const done = await runSteps("inbox", (IB.store.mode === "move" ? "Move " : "Copy ") + L.length + " file" + (L.length > 1 ? "s" : "") + " into " + IB.root.name, steps, IB.store.mode === "move" ? "The files leave " + IB.inDir.name + "." : "The originals stay in " + IB.inDir.name + ".");
    if (!done || !done.length) return;
    const filed = done.filter(d => d.s.it), names = filed.map(d => d.name);
    await diary("file", "Smart Inbox: " + filed.length + " file" + (filed.length === 1 ? "" : "s") + " filed into " + IB.root.name + ": " + names.join(", "));
    /* tasks that hold these drawings get a line in their log */
    const keys = new Set(filed.map(d => d.s.it.p.key).filter(Boolean)), ids = new Set(); keys.forEach(k => (X.tasks[k] || []).forEach(x => ids.add(x.t.id)));
    if (ids.size) { S.TR = await update("tracker.json", o => { for (const t of o.tasks || []) if (ids.has(t.id)) taskEvent(t, "Filed by Smart Inbox: " + names.filter(n => (t.subs || []).some(s => subKey(s) && n.toUpperCase().startsWith(subKey(s)))).join(", ")); }, { tasks: [] }); index(); }
    toast(filed.length + " filed. Undo last run puts them back"); IB.index = null; await ibRead(true);
  } catch (e) { toast(e.message || String(e)); }
};
$("#iUndo").onclick = async () => { if (await undoRun("inbox")) { diary("file", "Smart Inbox: undid the last run"); IB.index = null; await ibRead(true); } ibPickUI(); };
async function initInbox() { try { await ibLoad(); } catch (e) { toast(e.message); } const a = await kvGet("iIn"), b = await kvGet("iRoot"); if (a) { IB.inDir = a; $("#iInP").textContent = a.name; } if (b) { IB.root = b; $("#iRootP").textContent = b.name; } ibRender(); }
