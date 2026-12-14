/* ---------- tabs, project, data folder, logs, start ---------- */
const TITLES = { task: ["Task", "Plan, link and hand out work. The same tasks as the toolbox"], memory: ["Memory", "Every deliverable in the Drawing Register, with its history"], check: ["Folder Check", "Check an output folder against a task or a MIDP section, then fix it"], find: ["Find", "Drawings across many folders at once. Read only"], inbox: ["Smart Inbox", "Loose files into the right folder, with the right name"], logs: ["Logs", "The project diary, shared with the toolbox, and what is new"] };
function go(v) {
  $$(".tab").forEach(b => b.setAttribute("aria-selected", b.dataset.v === v)); $$(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  $("#vTitle").textContent = TITLES[v][0]; $("#vSub").textContent = TITLES[v][1]; kvSet("view", v);
  if (v === "task") renderTask(); if (v === "check") renderCheck(); if (v === "find") renderFind(); if (v === "inbox") ibRender(); if (v === "logs") renderLogs(); if (v === "memory") setTimeout(() => { size(); colours(); }, 30);
}
$$(".tab").forEach(b => b.onclick = () => go(b.dataset.v));
$$(".themes button").forEach(b => b.onclick = () => setTheme(b.dataset.t));
function setTheme(t) { document.documentElement.dataset.theme = t; $$(".themes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === t)); kvSet("theme", t); setTimeout(colours, 50); }
$("#fold").onclick = () => document.body.classList.toggle("fold");
$("#hLoad").onclick = () => loadMidp();
$("#hTask").onclick = () => newTask([], "");
$("#fresh").onclick = () => reread(true);
$("#hData").onclick = async () => { const ok = await dialog("Toolbox data folder", '<p>Now: <b class="mono">' + esc(DIR ? DIR.name : "none") + '</b></p><p class="muted small">This is the folder the core and the toolbox share. Pick another only if the toolbox\'s Settings use another data folder.</p>', "Pick another", "Close"); if (ok) connect(true); };
$("#proj").onclick = async () => {
  const L = S.ix.projects; const ok = await dialog("Project", '<div class="field"><span>Open</span><select id="pSel">' + L.map(p => '<option value="' + esc(p.id) + '"' + (p.id === S.pid ? " selected" : "") + ">" + esc(p.name) + "</option>").join("") + '<option value="+">New project</option></select></div><p class="muted small">The same projects as the toolbox\'s Drawing Register.</p>', "Open");
  if (!ok) return; const v = $("#pSel").value; if (v === "+") { await newProject(); return; } S.pid = v; await kvSet("pid", v); hideList(); sel = null; $("#side").innerHTML = '<div class="empty">Pick a drawing on the sphere, or a group name for its list.</div>'; await reread(); };

/* ---------- logs: the shared diary + what's new ---------- */
const WHATS_NEW = [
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
addEventListener("keydown", e => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing && !$("#scrim").classList.contains("on")) { e.preventDefault(); undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && !typing) {
    if (openHub && $("#v-memory").classList.contains("on")) { e.preventDefault(); openHub.items.forEach(i => picks[i.key] = 1); pickUI(); }
    else if (!$("#tk-dele").hidden && $("#v-task").classList.contains("on")) { e.preventDefault(); DGL.list.forEach(t => DGL.pick[t.id] = 1); dgPickUI(); }
    else if ($("#v-check").classList.contains("on")) { e.preventDefault(); fcP.all(); }
    else if ($("#v-find").classList.contains("on")) { e.preventDefault(); fdP.all(); }
    else if ($("#v-inbox").classList.contains("on")) { e.preventDefault(); ibP.all(); }
  }
  if (e.key === "Escape") { if ($("#scrim").classList.contains("on")) closeDlg(false); else { hideList(); DGL.pick = {}; PL.pick = {}; plPickUI(); if (DGL.list.length) dgPickUI(); fcP.none(); fdP.none(); ibP.none(); } }
  if ((e.ctrlKey || e.metaKey) && e.key === "[") document.body.classList.toggle("fold");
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
  $("#gby").value = (await kvGet("gby")) || "cat"; size(); colours(); await initCheck(); await initFind(); await initInbox(); refreshAll(); $("#fresh").textContent = "Read " + new Date().toTimeString().slice(0, 5);
  const v = await kvGet("view"); go(TITLES[v] ? v : "memory"); const k = await kvGet("tk"); if (k) tkTab(k);
}
(async () => {
  setTheme((await kvGet("theme")) || "slate");
  if (!window.showDirectoryPicker) { $("#connect").hidden = false; $("#cGo").hidden = true; $("#cMsg").textContent = "This browser can't open folders. Open this file in Microsoft Edge or Google Chrome."; return; }
  colours(); requestAnimationFrame(frame); connect(false);
})();
/* for the automatic tests only: read-only look at the state */
window.LTcore = { S, CK, FD, IB, RUN, get hubs() { return hubs; }, get items() { return items; }, showList, showHistory };
