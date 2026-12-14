/* ---------- tabs, project, data folder, logs, start ---------- */
const TITLES = { task: ["Task", "Create, plan, link and delegate. The same tasks as the toolbox's Tasks tab."], memory: ["Memory", "Every deliverable in the Drawing Register. Click a group name to list its drawings, a dot for its history."], check: ["Checking", "An output folder against a task or a MIDP section: missing, older revision, more than one revision, no PDF, extra files."], logs: ["Logs", "The project diary, shared with the toolbox, and what is new in the core."] };
function go(v) {
  $$(".tab").forEach(b => b.setAttribute("aria-selected", b.dataset.v === v)); $$(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  $("#vTitle").textContent = TITLES[v][0]; $("#vSub").textContent = TITLES[v][1]; kvSet("view", v);
  if (v === "task") renderTask(); if (v === "check") renderCheck(); if (v === "logs") renderLogs(); if (v === "memory") setTimeout(() => { size(); colours(); }, 30);
}
$$(".tab").forEach(b => b.onclick = () => go(b.dataset.v));
$$(".themes button").forEach(b => b.onclick = () => setTheme(b.dataset.t));
function setTheme(t) { document.documentElement.dataset.theme = t; $$(".themes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === t)); kvSet("theme", t); setTimeout(colours, 50); }
$("#fold").onclick = () => document.body.classList.toggle("fold");
$("#hLoad").onclick = () => loadMidp();
$("#hTask").onclick = () => newTask([], "");
$("#fresh").onclick = () => reread(true);
$("#hData").onclick = async () => { const ok = await dialog("toolbox data folder", '<p>Now: <b class="mono">' + esc(DIR ? DIR.name : "none") + '</b></p><p class="muted small">This is the folder the core and the toolbox share. Pick another only if the toolbox\'s Settings use another data folder.</p>', "pick another", "close"); if (ok) connect(true); };
$("#proj").onclick = async () => {
  const L = S.ix.projects; const ok = await dialog("project", '<div class="field"><span>open</span><select id="pSel">' + L.map(p => '<option value="' + esc(p.id) + '"' + (p.id === S.pid ? " selected" : "") + ">" + esc(p.name) + "</option>").join("") + '<option value="+">+ new project</option></select></div><p class="muted small">The same projects as the toolbox\'s Drawing Register.</p>', "open");
  if (!ok) return; const v = $("#pSel").value; if (v === "+") { await newProject(); return; } S.pid = v; await kvSet("pid", v); hideList(); sel = null; $("#side").innerHTML = '<div class="empty">Pick a drawing on the sphere, or a group name for its list.</div>'; await reread(); };

/* ---------- logs: the shared diary + what's new ---------- */
const WHATS_NEW = [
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
  try { await loadAll(); refreshAll(); $("#fresh").textContent = "read " + new Date().toTimeString().slice(0, 5); if (say) toast("Read the toolbox files again."); }
  catch (e) { toast(e.message); } finally { rereading = false; }
}
function refreshAll() {
  $("#projName").textContent = S.P ? S.P.name : "none yet";
  buildSphere(); renderTask(); renderCheck(); if ($("#v-logs").classList.contains("on")) renderLogs();
}
addEventListener("focus", () => { if (Date.now() - S.read > 4000 && !dragId && !mDrag) reread(); });
addEventListener("keydown", e => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing && !$("#scrim").classList.contains("on")) { e.preventDefault(); undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && !typing) {
    if (openHub && $("#v-memory").classList.contains("on")) { e.preventDefault(); openHub.items.forEach(i => picks[i.key] = 1); pickUI(); }
    else if (!$("#tk-dele").hidden && $("#v-task").classList.contains("on")) { e.preventDefault(); DGL.list.forEach(t => DGL.pick[t.id] = 1); dgPickUI(); }
  }
  if (e.key === "Escape") { if ($("#scrim").classList.contains("on")) closeDlg(false); else { hideList(); DGL.pick = {}; PL.pick = {}; plPickUI(); if (DGL.list.length) dgPickUI(); } }
  if ((e.ctrlKey || e.metaKey) && e.key === "[") document.body.classList.toggle("fold");
});

/* ---------- connect to the data folder ---------- */
async function connect(pickNew) {
  $("#connect").hidden = false; $("#cMsg").textContent = "";
  let h = pickNew ? null : await kvGet("data");
  if (h && !(await allowed(h, false))) { $("#cGo").textContent = "allow " + h.name; $("#cGo").onclick = async () => { if (await allowed(h, true)) start(h); else $("#cMsg").textContent = "Not allowed. Click again, or pick the folder."; }; $("#cMsg").innerHTML = 'Last time: <b>' + esc(h.name) + '</b>. <a href="#" id="cOther">pick another folder</a>'; $("#cOther").onclick = e => { e.preventDefault(); connect(true); }; return; }
  if (h) return start(h);
  $("#cGo").textContent = "open the data folder";
  $("#cGo").onclick = async () => {
    let d; try { d = await showDirectoryPicker({ id: "ltdata", mode: "readwrite" }); } catch { return; }
    const names = []; for await (const [n] of d.entries()) names.push(n.toLowerCase());
    const known = ["register.json", "tracker.json", "delegate.json", "diary.json", "transmittals.json"].filter(n => names.includes(n));
    if (!known.length && !(await dialog("this folder has no toolbox files", "<p><b>" + esc(d.name) + "</b> has no register.json, tracker.json or diary.json.</p><p class=\"muted small\">The toolbox's data folder is usually called LewsToolbox-data, next to LewsToolbox.hta. Use this folder anyway (for a new start)?</p>", "use it", "pick again"))) return;
    await kvSet("data", d); start(d);
  };
}
async function start(h) {
  DIR = h; $("#connect").hidden = true;
  try { await loadAll(); } catch (e) { toast(e.message, 8000); }
  $("#gby").value = (await kvGet("gby")) || "cat"; size(); colours(); refreshAll(); $("#fresh").textContent = "read " + new Date().toTimeString().slice(0, 5);
  const v = await kvGet("view"); go(TITLES[v] ? v : "memory"); const k = await kvGet("tk"); if (k) tkTab(k);
}
(async () => {
  setTheme((await kvGet("theme")) || "slate");
  if (!window.showDirectoryPicker) { $("#connect").hidden = false; $("#cGo").hidden = true; $("#cMsg").textContent = "This browser can't open folders. Open this file in Microsoft Edge or Google Chrome."; return; }
  colours(); requestAnimationFrame(frame); connect(false);
})();
/* for the automatic tests only: read-only look at the state */
window.LTcore = { S, get hubs() { return hubs; }, get items() { return items; }, showList, showHistory };
