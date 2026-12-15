/* ---------- tabs, project, data folder, logs, start ---------- */
const TITLES = { task: ["Task", "Plan, link and hand out work. The same tasks as the toolbox"], memory: ["Memory", "Every deliverable in the Drawing Register, with its history"], check: ["Folder Check", "Quick check output folders against the MIDP, a list or a task, then fix them"], find: ["Find", "Drawings across many folders at once. Read only"], inbox: ["Smart Inbox", "Loose files into the right folder, with the right name"], logs: ["Logs", "The project diary, shared with the toolbox, and what is new"] };
function go(v) {
  const was = ($(".view.on") || {}).id;
  $$(".tab").forEach(b => b.setAttribute("aria-selected", b.dataset.v === v)); $$(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  $("#vTitle").textContent = TITLES[v][0]; $("#vSub").textContent = TITLES[v][1]; kvSet("view", v);
  if (v === "task") renderTask(); if (v === "check") renderCheck(); if (v === "find") renderFind(); if (v === "inbox") ibRender(); if (v === "logs") renderLogs(); if (v === "memory") { setTimeout(() => { size(); colours(); }, 30); mlRender(); }
  if (was && was !== "v-" + v) fxEnter($("#v-" + v));
}
$$(".tab").forEach(b => b.onclick = () => go(b.dataset.v));
/* themes: one menu, grouped Dark / Light. A saved theme that is gone (Carbon) falls back to Slate */
const THEME_INFO = { slate: ["Slate", "#181b1f", "#6aa6c6", "Blue-grey"], graphite: ["Graphite", "#0b0b0c", "#f0f0f0", "Black and white"], blueprint: ["Blueprint", "#0f2238", "#5cc8e8", "Deep navy, cyan line-work"],
  paper: ["Paper", "#fcfbf8", "#1f4e79", "Warm white, ink blue"], drafting: ["Drafting", "#fbf8f2", "#1f5f5b", "Drafting film, green"], studio: ["Studio", "#f7f8f9", "#0f6cbd", "Light grey, blue"] };
const THEMES = Object.keys(THEME_INFO), THEME_GROUPS = [["Dark", ["slate", "graphite", "blueprint"]], ["Light", ["paper", "drafting", "studio"]]];
const swatch = t => '<i class="sw" style="--sa:' + THEME_INFO[t][1] + ";--sb:" + THEME_INFO[t][2] + '"></i>';
function setTheme(t) { if (!THEMES.includes(t)) t = "slate"; document.documentElement.dataset.theme = t; $("#themeName").textContent = THEME_INFO[t][0]; $("#themeSw").style.cssText = "--sa:" + THEME_INFO[t][1] + ";--sb:" + THEME_INFO[t][2]; kvSet("theme", t); setTimeout(colours, 50); }
$("#themeBtn").onclick = e => { const r = e.currentTarget.getBoundingClientRect(), cur = document.documentElement.dataset.theme, m = [];
  THEME_GROUPS.forEach(([g, L], i) => { if (i) m.push("-"); m.push({ head: g }); L.forEach(t => m.push({ label: swatch(t) + THEME_INFO[t][0] + '<span class="muted">' + THEME_INFO[t][3] + "</span>", on: t === cur, attr: 'data-t="' + t + '"', fn: () => setTheme(t) })); });
  popMenu(r.left, r.top, m, true); };
/* motion: Full (every effect), Calm (only the short glides) or Still (nothing moves on its own). One switch for the whole app.
   "Reduce motion" in Windows counts as Still. Saved as kv "motion": "on" (Full), "calm" or "still" */
function setMotion(v, save) {
  if (v === true) v = "still"; else if (v === false || !["on", "calm", "still"].includes(v)) v = "on";
  MOTION = v; motionClass(); setStill(v === "still" || RMQ.matches);
  if (v !== "on") fxStopAll(v === "still");
  $$("#motion button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === v)); if (save) kvSet("motion", v);
}
RMQ.addEventListener("change", () => setMotion(MOTION, false));
$("#motion").onclick = e => { const b = e.target.closest("button"); if (b) setMotion(b.dataset.m, true); };
function setFold(on) { document.body.classList.toggle("fold", on); $("#fold").innerHTML = on ? "&#8250;" : "&#8249;"; $("#fold").title = on ? "Open the menu (Ctrl+[)" : "Fold the menu (Ctrl+[)"; }
$("#fold").onclick = () => setFold(!document.body.classList.contains("fold"));
$("#hLoad").onclick = () => loadMidp();
$("#hTask").onclick = () => openTask(null);
$("#fresh").onclick = () => reread(true);
$("#hData").onclick = async () => { const ok = await dialog("Toolbox data folder", '<p>Now: <b class="mono">' + esc(DIR ? DIR.name : "none") + '</b></p><p class="muted small">This is the folder the core and the toolbox share. Pick another only if the toolbox\'s Settings use another data folder.</p>', "Pick another", "Close"); if (ok) connect(true); };
/* ---------- projects: every project with its drawings and open tasks; click one to switch ---------- */
async function openProject(id) {
  if (id === S.pid) return; await implode(); S.pid = id; await kvSet("pid", id); hideList(); sel = null; if (fxFull()) bangDue = true;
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
  ["2026.12.9", "Motion has three settings at the bottom of the side menu: Full (every effect, the default), Calm (only short glides) and Still (nothing moves). Still, or reduce motion in Windows, turns every effect off."],
  ["2026.12.9", "Memory sphere: the drawings burst out of the centre when it opens and settle into their groups. Back dots are smaller and softer, picked, late and overdue dots glow, and small dots travel along the connections (faster where late work waits)."],
  ["2026.12.9", "Memory sphere: a faint blueprint grid moves a little as you turn it, the dots near the mouse light up, a new grouping glides every dot to its new place, and clicking a drawing glides to it before its connections draw in. Switching project folds the old sphere away first."],
  ["2026.12.9", "Task: board cards glide to their new column. Done gets a rubber DONE stamp, a hand-out gets DELEGATED and an issued task gets ISSUED. Counts roll, bars and rings fill, planner items slide to their new days, and cards tilt a little under the mouse."],
  ["2026.12.9", "Task map: a new link draws itself from the send dot to the receive dot, a removed one pulls back, a pulse runs along finish-first lines into a waiting task, and milestones at risk ping slowly."],
  ["2026.12.9", "File jobs: the run shows the check list live. Rows tick green one by one with an N of M bar and a scan line, new names grow out of the old ones with the changed letters lit, old revisions fold into a Superseded or _Replaced stack, and Smart Inbox files fly to their folder. Undo plays it backwards."],
  ["2026.12.9", "Load new MIDP: the new, changed and removed rows print in, each with a line drawn under it. Views cross-fade, messages spring in, and the button you ran a job from shines once when it is done."],
  ["2026.12.15", "Folder Check, Superseded follows the toolbox's own settings: keep by MIDP, your Keep choices and the folder name you set (or one central folder)."],
  ["2026.12.15", "Folder Check, Review lists the same lines as the toolbox, and Replace's Undo still works after you close and reopen the page."],
  ["2026.12.15", "Undo of a deleted template or milestone puts back only that one, so anything the toolbox added meanwhile stays."],
  ["2026.12.15", "Task map at 1366: the map gets the width. Not connected tasks sit behind a button, the side panel shows only while a task is picked."],
  ["2026.12.15", "Calendar weeks start on your first working day and shade your days off. Undo of Done takes the How was it closed strip away."],
  ["2026.12.15", "Compare waits for both folders. Contents says which type each drawing lacks, PDF and DWG alike. Planner fills the last planned day before the next."],
  ["2026.12.8", "Folder Check, Review: mark each drawing To check, Checked, Comments or Not OK with a note (Space, C, X, N). Saved in the toolbox's review.json, so the toolbox shows the same marks. New and gone files are flagged. Copy or save the review as text, CSV or a page."],
  ["2026.12.8", "Folder Check, Replace by file type: puts the clean file (like .nwc) in place of the old one (like .nwd). The old one goes to _Replaced with the date. Check first, then Run, Ctrl+Z puts both back."],
  ["2026.12.8", "Folder Check, Every folder: runs Quick check on each subfolder, one row per folder. Click a row to open it in Quick check. Contents can say which types each drawing needs; Superseded uses the toolbox's revision order."],
  ["2026.12.8", "Tasks: a timer (one at a time, To do becomes Doing), Add time (1.5 or 0:45), hours in the list and details. When a task is done, it asks how it was closed: Issued with the TR number, Printed, Shared, Checked or Not needed."],
  ["2026.12.8", "Tasks: templates (save a task as one, start a new task from it), a Calendar (drag to move the due day, Ctrl + drag for a copy), a Checklist of every item, group by Group, Copy as email and a week summary to copy."],
  ["2026.12.8", "Tasks: right-click any task for the toolbox's menu: due today, tomorrow or next Monday, timer, add time, new task that came up or continues, milestone, template, duplicate, delete. The map shows milestones and a ring with days left on each card."],
  ["2026.12.8", "Task opens on a List: views with counts (Today, This week, Overdue, To delegate, Waiting, On hold, Open, Done, All), search, this project or all, group by due, person, project or status. Pick like My sets; Space marks the picked done; a bar for done, status, due, who, priority, delegate and group, each with one undo."],
  ["2026.12.8", "Quick add above the list, the toolbox's words: fri, tomorrow, 18/12, #Project_name, @waiting on, &who, ! for high. New tasks go in the project you are in."],
  ["2026.12.8", "Open a task (double-click, or New task): every field, repeat, links, history, and its items with who, due and status. Add items from My list, a My set or part of the MIDP. Done on a repeating task makes the next one."],
  ["2026.12.8", "Task map: each task has a receive dot (left) and a send dot (right). Drag send onto another task and say how they are linked: waits for, came up while doing, or continues. Lines show the kind; click one to change or remove it. Pan, zoom, fit, tidy up, and a tray of tasks not connected yet."],
  ["2026.12.8", "Planner: pick the working days (Sun–Thu, Mon–Fri, Sun–Sat, Mon–Sat or any days) per task, or save them as your default (the toolbox's planner uses it too). Days show as a week grid of equal cards sized to the window."],
  ["2026.12.8", "Delegate: drag the order you hand tasks out in, change due, who, priority and status in the row, filter can be given / with someone. Handing out now writes the toolbox's Delegate record, so the task shows there with its items. Take back undoes a hand-out."],
  ["2026.12.8", "Memory is first in the menu, and has a list view: every item in a table. Drag over cells, click a heading for a column, Ctrl+C copies for Excel. Double-click a row for its history."],
  ["2026.12.8", "My list: collect drawings from the sphere, the list or a history, then send them to a task, Quick check them, or save them as a My set the toolbox shows too. Undo for add, take out and clear."],
  ["2026.12.8", "Sphere: Still stops the turning and the pulses (dragging still turns it). Connections draws lines between drawings that share a task or a transmittal; pick or point at a dot to see its own."],
  ["2026.12.8", "Folder Check: the toolbox's Quick check moved over. Several folders, against the MIDP, part of it, My list, a My set, a task or one drawing. Four cards, the files table, the list it should hold with groups and accept, rename to the register, keep the latest, Undo."],
  ["2026.12.8", "Tables in Folder Check, Find and Smart Inbox copy like Quick check: cells, rows or whole columns. Right-click a heading to hide columns; drag its edge for the width."],
  ["2026.12.8", "Projects: click the project in the menu for every project with its drawings and open tasks; switch with one click or make a new one. The task board shows this project's tasks, or all."],
  ["2026.12.8", "Six themes in one menu (Theme, bottom of the side menu): dark Slate, Graphite and Blueprint; light Paper, Drafting and Studio. Graphite and Drafting no longer use the error colour as their accent."],
  ["2026.12.8", "Motion: On or Still, at the bottom of the side menu. Still turns off every animation in the app and stops the sphere turning. The sphere's travelling dot and wobbling ring are gone."],
  ["2026.12.8", "Fits a laptop: the side menu scrolls on its own, so the page no longer slides up. Under 1440px wide the Folder Check tools are one row of tabs and the four Quick check cards sit in one row."],
  ["2026.12.8", "Sphere: bigger dots, group names no longer sit on top of each other. Memory list: fixed column widths that scroll sideways; a green dot after the number means it is in My list. On a laptop My list takes the history panel's place."],
  ["2026.12.8", "Tables: a click picks the row (no box round one cell); the cell box shows only when you drag over cells or click a heading. Copying scattered blocks keeps the rows lined up, with blanks where a cell was not picked."],
  ["2026.12.8", "Quick check: clearer wording, the table keeps its columns with “…” for long names, empty Tower / Typology / Model columns are hidden, results clear when you change the folders. Keep the latest with the same revision keeps the file named as the register, then the newest."],
  ["2026.12.8", "New project refuses an empty name or one that is already there. Menus stay inside the window."],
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
  mine.innerHTML = ev.map((e, i) => '<li style="--ev:var(' + (/\(core\)$/.test(e.text || "") ? "--accent2" : "--muted") + ')"><span class="when">' + esc(e.at) + "</span><b>" + esc(e.kind || "") + '</b><span class="what">' + esc(e.text) + "</span></li>").join("") || '<li class="muted">Nothing in the diary yet.</li>';
  $("#logUpd").innerHTML = WHATS_NEW.map((w, i) => '<li style="--ev:var(--ok)"><span class="when">' + w[0] + '</span><span class="what">' + esc(w[1]) + "</span></li>").join("");
}

/* ---------- read everything again (also when you come back to this window) ---------- */
let rereading = false;
async function reread(say) {
  if (!DIR || rereading) return; rereading = true;
  try { await loadAll(); refreshAll(); $("#freshAt").textContent = "last read " + new Date().toTimeString().slice(0, 5); if (say) toast("Read the toolbox files again"); }
  catch (e) { toast(e.message); } finally { rereading = false; }
}
function refreshAll() {
  $("#projName").textContent = S.P ? S.P.name : "None yet";
  buildSphere(); renderTask(); renderCheck(); if ($("#v-logs").classList.contains("on")) renderLogs();
}
addEventListener("focus", () => { if (Date.now() - S.read > 4000 && !dragId && !MP.drag && !edOn()) reread(); });
const gridShown = g => !!(g && g.table && g.table.offsetParent !== null);
const GRIDS = () => [qcGrid, fcP, rvGrid, fdP, ibP, mlP, TL.grid];
addEventListener("keydown", e => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName), ctrl = e.ctrlKey || e.metaKey, dlg = $("#scrim").classList.contains("on"), k = e.key.toLowerCase();
  if (ctrl && k === "z" && !typing && !dlg && !edOn()) { e.preventDefault(); undo(); }
  if (ctrl && k === "c" && !typing && !dlg && !String(getSelection())) { const g = gridShown(GRID_ON) ? GRID_ON : GRIDS().find(x => gridShown(x) && x.has()); if (g && g.has()) { e.preventDefault(); g.copy(); } }
  if (ctrl && k === "a" && !typing && !dlg && !edOn()) {
    const mem = $("#v-memory").classList.contains("on");
    if (mem && myOpen && myFocus) { e.preventDefault(); MY.forEach(x => myPick[x] = 1); myPickUI(); }
    else if (mem && openHub && mView === "sphere") { e.preventDefault(); openHub.items.forEach(i => picks[i.key] = 1); pickUI(); }
    else if (!$("#tk-dele").hidden && $("#v-task").classList.contains("on")) { e.preventDefault(); DGL.list.forEach(t => DGL.pick[t.id] = 1); dgPickUI(); }
    else { const g = gridShown(GRID_ON) ? GRID_ON : GRIDS().find(gridShown); if (g) { e.preventDefault(); g.all(); } }
  }
  if (e.key === "Escape") { if (dlg) closeDlg(false); else if (edOn()) edClose(true); else { $("#pmenu") && ($("#pmenu").hidden = true); hideList(); myPick = {}; myPickUI(); DGL.pick = {}; PL.pick = {}; plPickUI(); if (DGL.list.length) dgPickUI(); GRIDS().forEach(g => { if (g.has()) g.none(); }); } }
  if (ctrl && e.key === "[") setFold(!document.body.classList.contains("fold"));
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
  TK_ALL = !!(await kvGet("tkAll")); await initMemory(); size(); colours(); await initCheck(); await initQuick(); await initTasks(); await initFind(); await initInbox(); refreshAll(); $("#freshAt").textContent = "last read " + new Date().toTimeString().slice(0, 5);
  const v = await kvGet("view"); go(TITLES[v] ? v : "memory"); const k = await kvGet("tk"); if (k) tkTab(k);
}
(async () => {
  setTheme((await kvGet("theme")) || "slate");
  const mo = await kvGet("motion"); setMotion(mo || (calm ? "still" : "on"), false);
  if (!window.showDirectoryPicker) { $("#connect").hidden = false; $("#cGo").hidden = true; $("#cMsg").textContent = "This browser can't open folders. Open this file in Microsoft Edge or Google Chrome."; return; }
  colours(); redraw(); connect(false);
})();
/* for the automatic tests only: read-only look at the state */
window.LTcore = { S, CK, RV, SW, TL, MP, DGL, get NP() { return NP; }, openTask, msEdit, tlPick, update, index, renderTask, weekly, emailText, parseQuick, daysOn, weekOrder, FD, IB, RUN, QC, THEMES, setTheme, get hubs() { return hubs; }, get items() { return items; }, get links() { return LINKS.length; }, get still() { return still; }, get dirty() { return dirty; }, get raf() { return raf; }, get motion() { return MOTION; }, get fx() { return FXS.kind; }, stampTask, bang() { bangDue = true; redraw(); }, myList, showList, showHistory };
