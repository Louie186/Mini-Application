/* ---------- tabs, project, data folder, logs, start ---------- */
const TITLES = { task: ["Task", "Plan, link and hand out work. The same tasks as the toolbox"], memory: ["Memory", "Every deliverable in the Drawing Register, with its history"], check: ["Folder Check", "Quick check output folders against the MIDP, a list or a task, then fix them"], find: ["Find", "Drawings across many folders at once. Read only"], inbox: ["Smart Inbox", "Loose files into the right folder, with the right name"], logs: ["Logs", "The project diary, shared with the toolbox, and what is new"] };
function go(v) {
  $$(".tab").forEach(b => b.setAttribute("aria-selected", b.dataset.v === v)); $$(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  $("#vTitle").textContent = TITLES[v][0]; $("#vSub").textContent = TITLES[v][1]; kvSet("view", v);
  if (v === "task") renderTask(); if (v === "check") renderCheck(); if (v === "find") renderFind(); if (v === "inbox") ibRender(); if (v === "logs") renderLogs(); if (v === "memory") { setTimeout(() => { size(); colours(); }, 30); mlRender(); }
}
$$(".tab").forEach(b => b.onclick = () => go(b.dataset.v));
const THEMES = ["slate", "graphite", "paper", "blueprint", "drafting", "carbon", "studio"];
$$(".themes button").forEach(b => b.onclick = () => setTheme(b.dataset.t));
function setTheme(t) { if (!THEMES.includes(t)) t = "slate"; document.documentElement.dataset.theme = t; $$(".themes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === t)); kvSet("theme", t); setTimeout(colours, 50); }
$("#fold").onclick = () => document.body.classList.toggle("fold");
$("#hLoad").onclick = () => loadMidp();
$("#hTask").onclick = () => newTask([], "");
$("#fresh").onclick = () => reread(true);
$("#hData").onclick = async () => { const ok = await dialog("Toolbox data folder", '<p>Now: <b class="mono">' + esc(DIR ? DIR.name : "none") + '</b></p><p class="muted small">This is the folder the core and the toolbox share. Pick another only if the toolbox\'s Settings use another data folder.</p>', "Pick another", "Close"); if (ok) connect(true); };
/* ---------- projects: every project with its drawings and open tasks; click one to switch ---------- */
async function openProject(id) {
  if (id === S.pid) return; S.pid = id; await kvSet("pid", id); hideList(); sel = null;
  $("#side").innerHTML = '<div class="empty">Pick a drawing on the sphere, or a group name for its list.</div>'; await reread(); toast("Project: " + (S.P ? S.P.name : ""));
}
async function projPicker() {
  const L = S.ix ? S.ix.projects : [];
  const nDw = await Promise.all(L.map(async p => { try { const o = p.id === S.pid && S.P ? S.P : await readJson(regPath(p.id), null); return o ? Object.values(o.drawings || {}).filter(d => d.inMidp !== false).length : 0; } catch { return "?"; } }));
  const nOpen = p => tasks().filter(t => t.status !== "Done" && t.project === p.name).length, loose = tasks().filter(t => t.status !== "Done" && !t.project).length;
  let pick = null;
  const pr = dialog("Projects", (L.length ? '<div class="pjl">' + L.map((p, i) => '<button class="pjrow' + (p.id === S.pid ? " on" : "") + '" data-pj="' + esc(p.id) + '"><b>' + esc(p.name) + "</b>" + (p.id === S.pid ? '<span class="chip">open now</span>' : "") + '<span class="sp"></span><span class="num">' + nDw[i] + ' drawings</span><span class="num">' + nOpen(p) + " open tasks</span></button>").join("") + "</div>" : '<p class="muted">No projects yet. Make one, or load a MIDP.</p>') +
    '<p class="muted small">The same projects as the toolbox\'s Drawing Register.' + (loose ? " " + loose + " open task" + (loose > 1 ? "s have" : " has") + " no project and show in every project." : "") + "</p>", "New project", "Close");
  const box = $("#dBody .pjl"); if (box) box.onclick = e => { const b = e.target.closest("[data-pj]"); if (b) { pick = b.dataset.pj; closeDlg(false); } };
  const ok = await pr;
  if (pick) { await openProject(pick); return; }
  if (ok) await newProject();
}
$("#proj").onclick = projPicker;

/* ---------- logs: the shared diary + what's new ---------- */
const WHATS_NEW = [
  ["2026.12.8", "Memory is first in the menu, and has a list view: every item in a table. Drag over cells, click a heading for a column, Ctrl+C copies for Excel. Double-click a row for its history."],
  ["2026.12.8", "My list: collect drawings from the sphere, the list or a history, then send them to a task, Quick check them, or save them as a My set the toolbox shows too. Undo for add, take out and clear."],
  ["2026.12.8", "Sphere: Still stops the turning and the pulses (dragging still turns it). Connections draws lines between drawings that share a task or a transmittal; pick or point at a dot to see its own."],
  ["2026.12.8", "Folder Check: the toolbox's Quick check moved over. Several folders, against the MIDP, part of it, My list, a My set, a task or one drawing. Four cards, the files table, the list it should hold with groups and accept, rename to the register, keep the latest, Undo."],
  ["2026.12.8", "Tables in Folder Check, Find and Smart Inbox copy like Quick check: cells, rows or whole columns. Right-click a heading to hide columns; drag its edge for the width."],
  ["2026.12.8", "Projects: click the project in the menu for every project with its drawings and open tasks; switch with one click or make a new one. The task board shows this project's tasks, or all."],
  ["2026.12.8", "Seven themes: Slate, Graphite, Paper, Blueprint, Drafting, Carbon and Studio."],
  ["2026.12.7", "New look: calm grey surfaces, one accent, revisions shown as title-block boxes. The menu is grouped into Work, Files and Record."],
  ["2026.12.7", "Folder Check: against a list, contents, compare two folders, names, superseded, sort & copy, review. Fixes show a check list first, never overwrite, and Undo puts the last run back."],
  ["2026.12.7", "Find: drawings across many folders, revision ignored, short numbers allowed, latest marked. Read only: copy paths, copy folders, copy list, save as CSV, open a PDF."],
  ["2026.12.7", "Smart Inbox: files go next to their older revision, else by your rules (shared with the toolbox). Names fixed to the register, old revisions to Superseded, copy or move, Undo."],
  ["2026.12.6", "Still view: picking items in the planner or delegate only highlights them; nothing redraws or replays an animation."],
  ["2026.12.5", "One set of files with the HTA toolbox: Drawing Register, Tasks, Transmittals, Delegate and the Diary. A change in either shows in the other."],
  ["2026.12.5", "No folder per deliverable any more: each drawing keeps a history only (MIDP changes, row moves, tasks, transmittals, diary)."],
  ["2026.12.5", "Load new MIDP: matched by drawing number, not by row. Rows that moved because something was added above are kept as the same drawing."],
  ["2026.12.5", "Task: board (drag to change status), planner (drag items to days, share by weight, finish date), task map (subtasks and finish-first links), delegate (whole tasks only)."],
  ["2026.12.5", "Checking: an output folder against a task or a MIDP section (read only)."],
  ["2026.12.5", "Three themes: Slate, Graphite, Paper."]
];
function renderLogs() {
  const ev = S.DI.events.slice(-300).reverse(), mine = $("#logMine");
  mine.innerHTML = ev.map((e, i) => '<li style="--ev:var(' + (/\(core\)$/.test(e.text || "") ? "--accent2" : "--muted") + ");animation-delay:" + Math.min(i, 20) * 30 + 'ms"><span class="when">' + esc(e.at) + "</span><b>" + esc(e.kind || "") + '</b><span class="what">' + esc(e.text) + "</span></li>").join("") || '<li class="muted">Nothing in the diary yet.</li>';
  $("#logUpd").innerHTML = WHATS_NEW.map((w, i) => '<li style="--ev:var(--ok);animation-delay:' + i * 40 + 'ms"><span class="when">' + w[0] + '</span><span class="what">' + esc(w[1]) + "</span></li>").join("");
}

/* ---------- read everything again (also when you come back to this window) ---------- */
let rereading = false;
async function reread(say) {
  if (!DIR || rereading) return; rereading = true;
  try { await loadAll(); refreshAll(); $("#fresh").textContent = "Read " + new Date().toTimeString().slice(0, 5); if (say) toast("Read the toolbox files again"); }
  catch (e) { toast(e.message); } finally { rereading = false; }
}
function refreshAll() {
  $("#projName").textContent = S.P ? S.P.name : "None yet";
  buildSphere(); renderTask(); renderCheck(); if ($("#v-logs").classList.contains("on")) renderLogs();
}
addEventListener("focus", () => { if (Date.now() - S.read > 4000 && !dragId && !mDrag) reread(); });
const gridShown = g => !!(g && g.table && g.table.offsetParent !== null);
const GRIDS = () => [qcGrid, fcP, fdP, ibP, mlP];
addEventListener("keydown", e => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName), ctrl = e.ctrlKey || e.metaKey, dlg = $("#scrim").classList.contains("on"), k = e.key.toLowerCase();
  if (ctrl && k === "z" && !typing && !dlg) { e.preventDefault(); undo(); }
  if (ctrl && k === "c" && !typing && !dlg && !String(getSelection())) { const g = gridShown(GRID_ON) ? GRID_ON : GRIDS().find(x => gridShown(x) && x.has()); if (g && g.has()) { e.preventDefault(); g.copy(); } }
  if (ctrl && k === "a" && !typing && !dlg) {
    const mem = $("#v-memory").classList.contains("on");
    if (mem && myOpen && myFocus) { e.preventDefault(); MY.forEach(x => myPick[x] = 1); myPickUI(); }
    else if (mem && openHub && mView === "sphere") { e.preventDefault(); openHub.items.forEach(i => picks[i.key] = 1); pickUI(); }
    else if (!$("#tk-dele").hidden && $("#v-task").classList.contains("on")) { e.preventDefault(); DGL.list.forEach(t => DGL.pick[t.id] = 1); dgPickUI(); }
    else { const g = gridShown(GRID_ON) ? GRID_ON : GRIDS().find(gridShown); if (g) { e.preventDefault(); g.all(); } }
  }
  if (e.key === "Escape") { if (dlg) closeDlg(false); else { $("#pmenu") && ($("#pmenu").hidden = true); hideList(); myPick = {}; myPickUI(); DGL.pick = {}; PL.pick = {}; plPickUI(); if (DGL.list.length) dgPickUI(); GRIDS().forEach(g => { if (g.has()) g.none(); }); } }
  if (ctrl && e.key === "[") document.body.classList.toggle("fold");
});

/* ---------- connect to the data folder ---------- */
async function connect(pickNew) {
  $("#connect").hidden = false; $("#cMsg").textContent = "";
  let h = pickNew ? null : await kvGet("data");
  if (h && !(await allowed(h, false))) { $("#cGo").textContent = "Allow " + h.name; $("#cGo").onclick = async () => { if (await allowed(h, true)) start(h); else $("#cMsg").textContent = "Not allowed. Click again, or pick the folder."; }; $("#cMsg").innerHTML = 'Last time: <b>' + esc(h.name) + '</b>. <a href="#" id="cOther">Pick another folder</a>'; $("#cOther").onclick = e => { e.preventDefault(); connect(true); }; return; }
  if (h) return start(h);
  $("#cGo").textContent = "Open the data folder";
  $("#cGo").onclick = async () => {
    let d; try { d = await showDirectoryPicker({ id: "ltdata", mode: "readwrite" }); } catch { return; }
    const names = []; for await (const [n] of d.entries()) names.push(n.toLowerCase());
    const known = ["register.json", "tracker.json", "delegate.json", "diary.json", "transmittals.json"].filter(n => names.includes(n));
    if (!known.length && !(await dialog("This folder has no toolbox files", "<p><b>" + esc(d.name) + "</b> has no register.json, tracker.json or diary.json.</p><p class=\"muted small\">The toolbox's data folder is usually called LewsToolbox-data, next to LewsToolbox.hta. Use this folder anyway (for a new start)?</p>", "Use it", "Pick again"))) return;
    await kvSet("data", d); start(d);
  };
}
async function start(h) {
  DIR = h; $("#connect").hidden = true;
  try { await loadAll(); } catch (e) { toast(e.message, 8000); }
  TK_ALL = !!(await kvGet("tkAll")); await initMemory(); size(); colours(); await initCheck(); await initQuick(); await initFind(); await initInbox(); refreshAll(); $("#fresh").textContent = "Read " + new Date().toTimeString().slice(0, 5);
  const v = await kvGet("view"); go(TITLES[v] ? v : "memory"); const k = await kvGet("tk"); if (k) tkTab(k);
}
(async () => {
  setTheme((await kvGet("theme")) || "slate");
  if (!window.showDirectoryPicker) { $("#connect").hidden = false; $("#cGo").hidden = true; $("#cMsg").textContent = "This browser can't open folders. Open this file in Microsoft Edge or Google Chrome."; return; }
  colours(); requestAnimationFrame(frame); connect(false);
})();
/* for the automatic tests only: read-only look at the state */
window.LTcore = { S, CK, FD, IB, RUN, QC, THEMES, get hubs() { return hubs; }, get items() { return items; }, get links() { return LINKS.length; }, get still() { return still; }, get dirty() { return dirty; }, myList, showList, showHistory };
