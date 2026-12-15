/* ---------- Task: list, board, planner, task map, delegate. All in the toolbox's tracker.json (and delegate.json for hand-outs) ---------- */
const COLS = [["To do", "To do"], ["Doing", "Doing"], ["Waiting", "Waiting"], ["Done", "Done"]];
const PRIOS = ["High", "Normal", "Low"];
const done = t => (t.subs || []).filter(s => s.status === "Done" && !s.listGone).length, count = t => (t.subs || []).filter(s => !s.listGone).length;
const isDone = t => t.status === "Done";
function isLate(t) { return t.status !== "Done" && t.due && t.due < today(); }
const clone = o => JSON.parse(JSON.stringify(o));
const DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], DAY3 = DAYN.map(d => d.slice(0, 3)), MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const addD = (s, n) => { const d = D8(s); d.setDate(d.getDate() + n); return iso(d); };
const wkStart = s => { const d = D8(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
const fmtD = s => { if (!s) return ""; const d = D8(s.slice(0, 10)); return DAY3[d.getDay()] + " " + d.getDate() + " " + MON3[d.getMonth()]; };
/* the toolbox's way of saying a due date: Today, Tomorrow, Friday, 3d late, Mon 5 Jan */
function nice(s) {
  if (!s) return ""; const n = Math.round((D8(s) - D8(today())) / 864e5);
  if (n === 0) return "Today"; if (n === 1) return "Tomorrow"; if (n === -1) return "Yesterday"; if (n < 0) return -n + "d late"; if (n < 7) return DAYN[D8(s).getDay()];
  return fmtD(s) + (s.slice(0, 4) !== today().slice(0, 4) ? " " + s.slice(0, 4) : "");
}
/* tasks this one waits for that are not done yet */
const holdOf = t => (t.after || []).map(byId).filter(p => p && p.status !== "Done");
const CLOSE_T = { tr: "Issued", print: "Printed / handed over", mail: "Shared", check: "Checked internally", cancel: "Not needed" };
/* what the Status column says, as the toolbox's statusText */
function statusText(t) {
  if (t.status === "Done") { const c = t.close; return c && CLOSE_T[c.how] ? "Done · " + CLOSE_T[c.how] + (c.tr ? " " + c.tr : "") : "Done"; }
  const h = holdOf(t); if (h.length) return "On hold (" + h.map(x => x.code).join(", ") + ")";
  if (t.delegated) return "Delegated to " + (t.dwho || t.delegated.to || t.who) + (t.dprog ? " · " + t.dprog : "") + (t.delegated.tr ? " · " + t.delegated.tr : "");
  if (t.who) return "To delegate (" + t.who + ")";
  return t.status === "Waiting" && t.waitingOn ? "Waiting on " + t.waitingOn : t.status;
}
/* quick add, the toolbox's words: today tomorrow fri "next week" 18/12  #Project_name  @waiting_on  &who  ! !! !high !low */
function parseQuick(text) {
  const t = blankTask(), td = D8(today()), words = [], parts = String(text || "").trim().split(/\s+/), days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], add = n => { const d = new Date(td); d.setDate(d.getDate() + n); return iso(d); };
  for (let i = 0; i < parts.length; i++) {
    const w = parts[i], l = w.toLowerCase().replace(/[,.]$/, ""); let m; if (!w) continue;
    if (l === "today" || l === "tod") t.due = today();
    else if (l === "tomorrow" || l === "tmr" || l === "tom") t.due = add(1);
    else if (l === "next" && parts[i + 1] && /^week/i.test(parts[i + 1])) { t.due = addD(wkStart(today()), 7); i++; }
    else if (/^(mon|tue|wed|thu|fri|sat|sun)$|^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tues|weds|thur|thurs)$/.test(l)) { let a = (days.indexOf(l.slice(0, 3)) - td.getDay() + 7) % 7; if (!a) a = 7; t.due = add(a); }
    else if ((m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(l))) { const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : td.getFullYear(); let d = new Date(y, +m[2] - 1, +m[1]); if (!m[3] && d < new Date(td.getFullYear(), td.getMonth(), td.getDate() - 60)) d = new Date(y + 1, +m[2] - 1, +m[1]); t.due = iso(d); }
    else if (w[0] === "#" && w.length > 1) t.project = w.slice(1).replace(/_/g, " ");
    else if (w[0] === "@" && w.length > 1) { t.waitingOn = w.slice(1).replace(/_/g, " "); t.status = "Waiting"; }
    else if (w[0] === "&" && w.length > 1) t.who = w.slice(1).replace(/_/g, " ");
    else if (l === "!" || l === "!!" || l === "!high") t.priority = "High";
    else if (l === "!low") t.priority = "Low";
    else words.push(w);
  }
  t.title = words.join(" "); return t;
}
/* a date typed the short way (fri, tomorrow, 18/12, 2026-12-18) */
function parseDue(s) { s = String(s || "").trim(); if (!s) return ""; if (/^\d{4}-\d\d-\d\d$/.test(s)) return s; const t = parseQuick(s); return t.due && !t.title ? t.due : null; }
/* the next one of a repeating task, as the toolbox's nextRepeat */
function nextRepeat(t) {
  if (!t.repeat) return null; const from = t.due ? D8(t.due) : D8(today()); let n = new Date(from);
  if (t.repeat === "Daily") n.setDate(n.getDate() + 1);
  else if (t.repeat === "Weekdays") { do n.setDate(n.getDate() + 1); while (n.getDay() === 0 || n.getDay() === 6); }
  else if (t.repeat === "Weekly") n.setDate(n.getDate() + 7);
  else if (t.repeat === "Monthly") n = new Date(from.getFullYear(), from.getMonth() + 1, from.getDate());
  else return null;
  if (n < D8(today())) n = D8(today());
  const c = clone(t); c.id = blankTask().id; c.status = "To do"; c.doneOn = ""; c.delegated = null; c.dprog = c.dwho = ""; c.folder = ""; c.fnotes = []; c.events = []; c.log = []; c.timer = 0; c.created = today(); c.due = iso(n); c.close = null;
  (c.subs || []).forEach(s => { s.status = "To do"; delete s.doneOn; delete s.syn; }); return c;
}
/* change a task's status inside an update of tracker.json: done date, waiting since, and the next repeat */
function statusIn(d, t, to, made) {
  if (!to || t.status === to) return; const was = t.status === "Done"; if (to === "Done" && t.timer) stopIn(t); if (to === "Done" && !was) closeAskLater(t.id); t.status = to; taskEvent(t, to === "Done" ? "Done" : "Status: " + to); delete t.released;
  if (to === "Done" && !was) { t.doneOn = today(); const n = nextRepeat(t); if (n) { n.code = nextCode(d); (n.subs || []).forEach((s, i) => s.code = n.code + "." + (i + 1)); taskEvent(n, "Created: repeats " + t.code); d.tasks.push(n); if (made) made.push(n); } }
  if (to !== "Done") { t.doneOn = ""; t.close = null; }
  if (to === "Waiting" && !t.waitSince) t.waitSince = today(); if (to !== "Waiting") delete t.waitSince;
}
/* one save of some tasks, with one undo that puts them back as they were (and takes away tasks it made). back2 = more to put back */
async function tkEdit(label, ids, fn, back2) {
  const before = {}, made = []; let saved = true;
  S.TR = await update("tracker.json", d => { d.tasks = d.tasks || []; const T = {};
    ids.forEach(id => { const t = d.tasks.find(x => x.id === id); if (t) { before[id] = clone(t); T[id] = t; } });
    const r = fn(d, T, made); if (r === false) saved = false; return r; }, { tasks: [] });
  index();
  if (saved) undoable(label, async () => { S.TR = await update("tracker.json", d => { const gone = new Set(made.map(m => m.id)); d.tasks = (d.tasks || []).filter(x => !gone.has(x.id)).map(x => before[x.id] || x); }); index(); if (back2) await back2(); });
  return saved ? made : null;
}
/* people and teams for the "who" boxes: the Delegate tab's groups and people, and the names used on tasks */
const splitNames = s => String(s || "").split(/\s*(?:,|;|&|\/|\band\b)\s*/i).map(x => x.trim()).filter(Boolean);
function peopleAll() {
  const seen = {}, out = [], add = n => { n = String(n || "").trim(); if (n && !seen[n.toLowerCase()]) { seen[n.toLowerCase()] = 1; out.push(n); } };
  (S.DG.groups || []).forEach(g => { add(g.name); add(g.lead); (g.members || []).forEach(add); });
  S.DG.tasks.forEach(d => { splitNames(d.who).forEach(add); (d.subs || []).forEach(s => splitNames(s.who).forEach(add)); });
  tasks().forEach(t => { add(t.who); add(t.waitingOn); }); return out.sort((a, b) => a.localeCompare(b));
}
const people = peopleAll;
function projNames() { const s = new Set(); (S.ix ? S.ix.projects : []).forEach(p => p.name && s.add(p.name)); tasks().forEach(t => t.project && s.add(t.project)); return [...s].sort(); }
const optList = L => L.map(v => '<option value="' + esc(v) + '">').join("");
const tkPill = t => '<span class="tag ' + (t.status === "Done" ? "ok-t" : isLate(t) ? "bad-t" : "") + '">' + (t.status === "Done" ? "Done" : isLate(t) ? "Late" : esc(String(t.status || "To do"))) + "</span>";

/* ---------- list: views with counts, search, group by, picking like My sets, bulk bar, details of the clicked task ---------- */
const TL = { view: "today", find: "", grp: "", shown: [], cur: "", grid: null, ids: [] };
const TL_VIEWS = [["today", "Today"], ["week", "This week"], ["overdue", "Overdue"], ["todel", "To delegate"], ["waiting", "Waiting"], ["hold", "On hold"], ["open", "Open"], ["done", "Done"], ["all", "All"]];
function tlPick(v) {
  const td = today(), wEnd = addD(wkStart(td), 6), words = TL.find.toLowerCase().split(/\s+/).filter(Boolean);
  const out = projTasks().filter(t => { const dn = isDone(t), due = t.due || "";
    if (words.length) { const hay = [t.code, t.title, t.project, t.notes, t.waitingOn, t.who].join(" ").toLowerCase(); if (!words.every(w => hay.includes(w))) return false; }
    if (v === "today") return !dn && (t.status === "Doing" || (due && due <= td)); if (v === "week") return !dn && (t.status === "Doing" || (due && due <= wEnd));
    if (v === "overdue") return isLate(t); if (v === "todel") return !dn && !!t.who && !t.delegated; if (v === "waiting") return !dn && (!!t.delegated || t.status === "Waiting");
    if (v === "hold") return !dn && holdOf(t).length > 0; if (v === "open") return !dn; if (v === "done") return dn; return true; });
  const pr = t => PRIOS.indexOf(t.priority) < 0 ? 1 : PRIOS.indexOf(t.priority);
  if (v === "done") return out.sort((a, b) => String(b.doneOn || "").localeCompare(String(a.doneOn || "")));
  return out.sort((a, b) => (v === "all" && isDone(a) !== isDone(b) ? (isDone(a) ? 1 : -1) : 0) || (a.due || "9999").localeCompare(b.due || "9999") || pr(a) - pr(b) || String(a.title).toLowerCase().localeCompare(String(b.title).toLowerCase()));
}
function tlKey(t, by) {
  if (by === "grp") { const g = (t.groups || []).map(id => (S.TR.groups || []).find(x => x.id === id)).find(Boolean); return g ? "0|" + g.name : "9|No group"; }
  if (by === "who") return t.who || t.waitingOn || "(nobody)"; if (by === "proj") return t.project || "(no project)"; if (by === "st") return STATUSES.indexOf(t.status) + "|" + t.status;
  if (by === "due") { if (!t.due) return "9|No date"; if (isLate(t)) return "0|Overdue"; const we = addD(wkStart(today()), 6); return t.due === today() ? "1|Today" : t.due <= we ? "2|This week" : t.due <= addD(we, 7) ? "3|Next week" : "4|Later"; }
  return "";
}
function tlRow(t, i) {
  const n = count(t), dn = done(t), late = isLate(t), pc = n ? Math.round(dn / n * 100) : 0;
  return '<tr data-i="' + i + '" data-id="' + esc(t.id) + '" class="' + (isDone(t) ? "is-done" : "") + '"><td class="mono">' + esc(t.code) + '</td><td class="tt" title="' + esc(t.title) + '">' + esc(t.title) + (t.repeat ? ' <span class="muted" title="Repeats ' + esc(t.repeat.toLowerCase()) + '">&#8635;</span>' : "") + "</td><td>" + esc(t.project || "") + "</td><td>" + esc(t.who || t.waitingOn || "") +
    '</td><td class="' + (late ? "bad-t" : t.due === today() && !isDone(t) ? "warn-t" : "") + '" title="' + esc(fmtD(t.due)) + '">' + (isDone(t) ? '<span class="muted">done ' + esc(nice(t.doneOn)) + "</span>" : esc(nice(t.due))) + '</td><td class="' + (t.priority === "High" ? "bad-t" : "muted") + '">' + (t.priority === "Normal" ? "" : esc(t.priority || "")) +
    "</td><td>" + (n ? '<span class="its"><span class="num">' + dn + "/" + n + '</span><span class="pbar"><i style="width:' + pc + '%"></i></span></span>' : "") + '</td><td class="num">' + (loggedH(t) ? fmtHM(loggedH(t)) : "") + (t.timer ? ' <i class="dot ok" title="Timer running"></i>' : "") + '</td><td class="' + (t.status === "Doing" ? "ok-t" : t.status === "Waiting" || t.delegated ? "warn-t" : "") + '">' + esc(statusText(t)) + "</td></tr>";
}
function renderList() {
  const cnt = {}; TL_VIEWS.forEach(([k]) => cnt[k] = tlPick(k).length);
  $("#tlViews").innerHTML = TL_VIEWS.map(([k, name]) => '<button data-v="' + k + '" class="' + (TL.view === k ? "on" : "") + '"><span>' + name + '</span><span class="n' + (k === "overdue" && cnt[k] ? " bad-t" : "") + '">' + cnt[k] + "</span></button>").join("");
  $$("#tlGrp button").forEach(b => b.setAttribute("aria-pressed", b.dataset.g === TL.grp));
  let L = tlPick(TL.view); const by = TL.grp, G = {};
  if (by) { L = L.map((t, i) => ({ t, i, k: tlKey(t, by) })).sort((a, b) => a.k.localeCompare(b.k) || a.i - b.i).map(o => o.t); L.forEach(t => { const k = tlKey(t, by), g = G[k] || (G[k] = { n: 0, d: 0, late: 0 }); g.n++; if (isDone(t)) g.d++; else if (isLate(t)) g.late++; }); }
  TL.shown = L; let h = "", last = null;
  L.forEach((t, i) => { if (by) { const k = tlKey(t, by); if (k !== last) { last = k; const g = G[k]; h += '<tr class="sec"><td colspan="9"><span class="tlg"><b>' + esc(k.replace(/^\d\|/, "")) + '</b><span class="muted">' + g.n + " task" + (g.n > 1 ? "s" : "") + (g.late ? ' · <span class="bad-t">' + g.late + " late</span>" : "") + '</span><span class="pbar"><i style="width:' + Math.round(g.d / g.n * 100) + '%"></i></span><span class="num">' + g.d + "/" + g.n + "</span></span></td></tr>"; } } h += tlRow(t, i); });
  $("#tlBody").innerHTML = h || '<tr><td colspan="9" class="empty">' + (TL.view === "today" ? "Nothing due today. Type a task above and press Enter." : TL.find ? "No task has those words." : "Nothing here.") + "</td></tr>";
  $("#tlCount").textContent = L.length + " task" + (L.length === 1 ? "" : "s");
  if (TL.grid) { const want = new Set(TL.ids); TL.grid.reset(); const idx = L.map((t, i) => want.has(t.id) ? i : -1).filter(i => i >= 0); if (idx.length) TL.grid.pickRows(idx); else tlPicked(); }
  tlDet();
}
function tlPicked() { if (!TL.grid) return; TL.ids = TL.grid.picked().map(i => TL.shown[i] && TL.shown[i].id).filter(Boolean); const n = TL.ids.length;
  $("#tlN").textContent = n ? n + " picked" : "Nothing picked"; $$("#tlBar [data-b]").forEach(b => b.disabled = !n); }
/* details of the clicked task */
function tlDet() {
  const t = TL.cur && byId(TL.cur), box = $("#tlDet");
  if (!t) { box.innerHTML = '<div class="empty small">Click a task to see it here.<br>Double-click opens it.<br>Ctrl / Shift + click picks more, then use the bar below the list.</div>'; return; }
  const kv = (k, v) => v ? '<div class="dkv"><span>' + k + "</span><span>" + v + "</span></div>" : "", n = count(t), dn = done(t), H = holdOf(t);
  const left = (t.subs || []).filter(s => s.status !== "Done" && !s.listGone).reduce((a, s) => a + hoursOf(t, s), 0), hpd = t.plan && +t.plan.hpd;
  const items = (t.subs || []).filter(s => !s.listGone).slice(0, 10).map(s => { const late = s.status !== "Done" && (s.plan || s.due) && (s.plan || s.due) < today();
    return '<div class="dit"><span class="tag ' + (s.status === "Done" ? "ok-t" : late ? "bad-t" : "") + '">' + (s.status === "Done" ? "Done" : late ? "Late" : esc(s.status || "To do")) + '</span><span class="t" title="' + esc(s.title || "") + '">' + esc(s.title || "") + "</span></div>"; }).join("");
  const ev = (t.events || []).slice(-4).reverse().map(e => '<div class="dev"><span class="mono muted">' + esc((e.at || "").slice(0, 10)) + "</span> " + esc(e.text || "") + "</div>").join("");
  const par = t.from && byId(t.from), con = t.cont && byId(t.cont);
  box.innerHTML = '<div class="dth"><b class="mono">' + esc(t.code) + "</b>" + tkPill(t) + '<span class="sp"></span><button class="btn sm" data-tk="open">Open</button></div><h2 class="dtt">' + esc(t.title) + "</h2>" +
    kv("Due", t.due ? esc(fmtD(t.due)) + (isLate(t) ? ' <span class="bad-t">' + esc(nice(t.due)) + "</span>" : "") : '<span class="muted">no date</span>') + kv("Status", esc(statusText(t))) + kv("Who", esc(t.who || "")) + kv("Waiting on", t.status === "Waiting" ? esc(t.waitingOn || "") : "") + kv("Project", esc(t.project || "")) + kv("Priority", t.priority !== "Normal" ? esc(t.priority || "") : "") +
    kv("Work left", left ? fmtH(left) + (hpd ? " · at " + fmtH(hpd) + " a day" : "") : "") + kv("Waits for", H.map(x => esc(x.code)).join(", ") + (H.length && t.holdWhy ? '<span class="muted"> · ' + esc(t.holdWhy) + "</span>" : "")) + kv("Came up while doing", par ? esc(par.code + " " + par.title) : "") + kv("Continues", con ? esc(con.code + " " + con.title) : "") + kv("Repeats", esc(t.repeat || "")) + kv("Time", loggedH(t) ? fmtHM(loggedH(t)) + " logged" + (t.timer ? ' <span class="ok-t">timer on</span>' : "") : "") + kv("Closed", t.close ? esc(closeText(t)) : "") +
    (n ? '<div class="dsh">Items ' + dn + "/" + n + '<span class="pbar"><i style="width:' + Math.round(dn / n * 100) + '%"></i></span></div>' + items + (n > 10 ? '<div class="muted small">and ' + (n - 10) + " more</div>" : "") : "") +
    (t.notes ? '<div class="dsh">Notes</div><div class="small dnotes">' + esc(t.notes.length > 300 ? t.notes.slice(0, 299) + "…" : t.notes) + "</div>" : "") + (ev ? '<div class="dsh">Last changes</div>' + ev : "") +
    '<div class="dbtns"><button class="btn sm" data-tk="open">Open</button><button class="btn sm" data-tk="plan"' + (n ? "" : " disabled") + '>Planner</button><button class="btn sm" data-tk="map">Task map</button><button class="btn sm" data-tk="dele"' + (isDone(t) ? " disabled" : "") + '>Delegate</button><button class="btn sm" data-tk="timer"' + (isDone(t) ? " disabled" : "") + ">" + (t.timer ? "Stop timer" : "Start timer") + '</button><button class="btn sm" data-tk="time">Add time</button></div>';
}
$("#tlDet").onclick = e => { const b = e.target.closest("[data-tk]"); if (!b) return; tkGo(b.dataset.tk, TL.cur); };
function tkGo(k, id) { if (!id || !byId(id)) return;
  if (k === "timer") { byId(id).timer ? timerStop(id) : timerStart(id); return; } if (k === "time") { addTime(id); return; }
  if (k === "open") openTask(id); else if (k === "plan") { PL.id = id; tkTab("plan"); } else if (k === "map") { MP.pick = id; tkTab("map"); setTimeout(() => mapShow(id), 30); } else if (k === "dele") { DGL.pick = {}; DGL.pick[id] = 1; DGL.f = byId(id).delegated || byId(id).who ? "all" : DGL.f; tkTab("dele"); } }
$("#tlViews").onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; TL.view = b.dataset.v; kvSet("tlView", TL.view); renderList(); };
$("#tlGrp").onclick = e => { const b = e.target.closest("[data-g]"); if (!b) return; TL.grp = b.dataset.g; kvSet("tlGrp", TL.grp); renderList(); };
$("#tlFind").oninput = () => { TL.find = $("#tlFind").value.trim(); renderList(); };
$("#tlBody").addEventListener("mousedown", e => { const tr = e.target.closest("tr[data-id]"); if (!tr || e.button !== 0) return; if (TL.cur !== tr.dataset.id) { TL.cur = tr.dataset.id; tlDet(); } });
$("#tlBody").addEventListener("dblclick", e => { const tr = e.target.closest("tr[data-id]"); if (tr) openTask(tr.dataset.id); });
$("#tlAdd").onclick = () => quickAdd();
$("#tlQuick").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); quickAdd(); } };
$("#tlNew").onclick = () => openTask(null);
async function quickAdd() {
  const s = $("#tlQuick").value.trim(); if (!s) { $("#tlQuick").focus(); return; }
  const t = parseQuick(s); if (!t.title) { toast("Type what the task is, like: Check RFI drawings fri #Tower_1"); return; }
  if (!t.project && !TK_ALL && S.P) t.project = S.P.name; if (!t.due && TL.view === "today") t.due = today();
  const dup = tasks().find(x => !isDone(x) && String(x.title).trim().toLowerCase() === t.title.toLowerCase());
  if (dup && !(await dialog("Maybe the same task", "<p><b>" + esc(dup.code) + "</b> " + esc(dup.title) + " is open already" + (dup.project ? " (" + esc(dup.project) + ")" : "") + ".</p>", "Add it anyway", "Cancel"))) return;
  try { let made; S.TR = await update("tracker.json", d => { d.tasks = d.tasks || []; t.code = nextCode(d); taskEvent(t, "Created"); d.tasks.push(t); made = t; }, { tasks: [] }); index();
    undoable("new task " + made.code, async () => { S.TR = await update("tracker.json", d => { d.tasks = (d.tasks || []).filter(x => x.id !== made.id); }); index(); });
    diary("task", "New task " + made.code + " " + made.title); $("#tlQuick").value = ""; TL.cur = made.id; TL.ids = [made.id]; renderList();
    toast("Added " + made.code + (made.due ? ", due " + nice(made.due).toLowerCase() : "") + (TL.shown.some(x => x.id === made.id) ? "" : ". It is under " + (made.due ? "This week or Open" : "Open")) + ". Ctrl+Z takes it away"); }
  catch (e) { toast(e.message); }
}
/* the bar for picked tasks: each action is one save and one undo */
async function tlBulk(k, x, y) {
  const ids = TL.ids.slice(); if (!ids.length) return; const L = ids.map(byId).filter(Boolean), n = L.length, w = n + " task" + (n > 1 ? "s" : "");
  const run = async (label, fn, msg, back2) => { try { const r = await tkEdit(label, ids, fn, back2); if (r) { renderTask(); toast(msg + ". Ctrl+Z puts it back" + (r.length ? ". " + r.length + " repeat" + (r.length > 1 ? "s" : "") + " made" : "")); } } catch (e) { toast(e.message); } };
  if (k === "done") { const all = L.every(isDone), to = all ? "To do" : "Done"; await run(w + " " + to.toLowerCase(), (d, T, made) => { Object.values(T).forEach(t => statusIn(d, t, to, made)); }, w + (all ? " back to To do" : " done")); if (!all) ids.slice(0, 8).forEach((id, i) => setTimeout(() => stampTask(id, "DONE", "ok"), i * 90)); return; }
  if (k === "status") return popMenu(x, y, STATUSES.map(s => ({ label: esc(s), fn: () => run(w + " to " + s, (d, T, made) => { Object.values(T).forEach(t => statusIn(d, t, s, made)); }, w + ": " + s) })));
  if (k === "prio") return popMenu(x, y, PRIOS.map(p => ({ label: esc(p), fn: () => run(w + " priority " + p, (d, T) => { Object.values(T).forEach(t => { if (t.priority !== p) { t.priority = p; taskEvent(t, "Priority: " + p); } }); }, w + ": priority " + p.toLowerCase()) })));
  if (k === "due") { let v = ""; const ok = await dialog("Due date for " + w, '<div class="grid2"><div class="field"><span>Pick a date</span><input type="date" id="bdD"></div><div class="field"><span>Or type</span><input id="bdT" placeholder="fri, tomorrow, 18/12"></div></div><p class="muted small">Leave both empty for no date.</p>', "Set", "Cancel",
      () => { const a = $("#bdD").value, b = $("#bdT").value.trim(); v = a || (b ? parseDue(b) : ""); return v === null ? "A date like fri, tomorrow or 18/12" : ""; });
    if (!ok) return; return run(w + " due", (d, T) => { Object.values(T).forEach(t => { if ((t.due || "") !== v) { t.due = v; taskEvent(t, "Due: " + (v || "none")); } }); }, w + ": due " + (v ? fmtD(v) : "none")); }
  if (k === "who") { const ok = await dialog("Who does " + (n > 1 ? "these" : "it"), '<div class="field"><span>Who does it (empty = me)</span><input id="bdW" list="bdPpl" value="' + esc(L[0].who || "") + '"><datalist id="bdPpl">' + optList(peopleAll()) + "</datalist></div><p class=\"muted small\">They show as To delegate until you hand them out in Delegate.</p>", "Set", "Cancel"); if (!ok) return; const v = $("#bdW").value.trim();
    return run(w + " who", (d, T) => { Object.values(T).forEach(t => { if (!t.delegated && (t.who || "") !== v) { t.who = v; taskEvent(t, v ? "To delegate: " + v : "No longer to delegate"); } }); }, w + ": " + (v || "me")); }
  if (k === "dele") { const ok = await dialog("Delegate " + w, '<div class="field"><span>To</span><input id="bdW" list="bdPpl" placeholder="Name or team"><datalist id="bdPpl">' + optList(peopleAll()) + '</datalist></div><div class="field"><span>Due back</span><input type="date" id="bdD"></div><p class="muted small">They go to the toolbox\'s Delegate tab too, with their items.</p>', "Delegate", "Cancel", () => $("#bdW").value.trim() ? "" : "Type who it goes to");
    if (!ok) return; await handOut(ids, $("#bdW").value.trim(), $("#bdD").value); return; }
  if (k === "grp") { const G = S.TR.groups || []; const ok = await dialog("Put " + w + " in a group", '<div class="field"><span>Group (a new name makes a new group)</span><input id="bdG" list="bdGL"><datalist id="bdGL">' + optList(G.map(g => g.name)) + "</datalist></div>", "Put in group", "Cancel", () => $("#bdG").value.trim() ? "" : "Type a group name"); if (!ok) return; const nm = $("#bdG").value.trim();
    let madeG = "";
    return run(w + " to group " + nm, (d, T) => { d.groups = d.groups || []; let g = d.groups.find(x => String(x.name).toLowerCase() === nm.toLowerCase()); if (!g) { g = { id: "g" + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), name: nm }; d.groups.push(g); madeG = g.id; }
      Object.values(T).forEach(t => { t.groups = t.groups || []; if (!t.groups.includes(g.id)) { t.groups.push(g.id); taskEvent(t, "Group: " + g.name); } }); }, w + " in " + nm, async () => { if (!madeG) return; S.TR = await update("tracker.json", d => { if (!(d.groups || []).some(x => x.id === madeG) || (d.tasks || []).some(t => (t.groups || []).includes(madeG))) return false; d.groups = d.groups.filter(x => x.id !== madeG); }); index(); }); }
}
$("#tlBar").onclick = e => { const b = e.target.closest("[data-b]"); if (!b) return; const r = b.getBoundingClientRect(); tlBulk(b.dataset.b, r.left, r.top); };
addEventListener("keydown", e => {
  if (e.key !== " " || $("#tk-list").hidden || !$("#v-task").classList.contains("on") || $("#scrim").classList.contains("on") || edOn()) return;
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || !TL.ids.length) return; e.preventDefault(); tlBulk("done");
});

/* ---------- open a task: every field, the items, the links, the history. Save = one undo ---------- */
let ED = null;
const edOn = () => $("#edScrim").classList.contains("on");
function openTask(id, preset) {
  const t0 = id ? byId(id) : null; if (id && !t0) { toast("That task is no longer there"); return; }
  const t = t0 ? clone(t0) : Object.assign(blankTask(), { project: !TK_ALL && S.P ? S.P.name : "" }, preset || {});
  t.subs = t.subs || []; t.after = t.after || []; ED = { id: id || "", t, start: "", t0: clone(t) };
  $("#edPL").innerHTML = optList(projNames()); $("#edPeople").innerHTML = optList(peopleAll());
  $("#edCode").textContent = t.code || "New task"; $("#edState").outerHTML = '<span id="edState">' + (t0 ? tkPill(t0) : "") + "</span>";
  $("#edT").value = t.title || ""; $("#edP").value = t.project || ""; $("#edD").value = t.due || ""; $("#edPr").value = PRIOS.includes(t.priority) ? t.priority : "Normal"; $("#edS").value = STATUSES.includes(t.status) ? t.status : "To do";
  $("#edR").value = ["Daily", "Weekdays", "Weekly", "Monthly"].includes(t.repeat) ? t.repeat : ""; $("#edW").value = t.who || ""; $("#edWo").value = t.waitingOn || ""; $("#edN").value = t.notes || ""; $("#edWhy").value = t.holdWhy || "";
  const others = tasks().filter(x => x.id !== t.id).sort((a, b) => String(a.code).localeCompare(String(b.code))), opt = (x, on) => '<option value="' + esc(x.id) + '"' + (on ? " selected" : "") + ">" + esc(x.code + "  " + x.title) + "</option>";
  $("#edFrom").innerHTML = '<option value="">None</option>' + others.map(x => opt(x, x.id === t.from)).join(""); $("#edCont").innerHTML = '<option value="">None</option>' + others.map(x => opt(x, x.id === t.cont)).join("");
  $("#edAfterAdd").innerHTML = '<option value="">Add a task it waits for…</option>' + others.filter(x => !isDone(x)).map(x => opt(x, false)).join("");
  $("#edDel").hidden = !id; edAfter(); edItems();
  const ev = (t.events || []).slice().reverse().slice(0, 60);
  $("#edEv").innerHTML = ev.map(e => '<li style="--ev:var(' + (/\(core\)$/.test(e.text || "") ? "--accent2" : "--muted") + ')"><span class="when">' + esc(e.at || "") + '</span><span class="what">' + esc(e.text || "") + "</span></li>").join("") || '<li class="muted">Nothing yet.</li>';
  $("#edScrim").classList.add("on"); edRead(); ED.start = JSON.stringify(ED.t); setTimeout(() => $("#edT").focus(), 40);
}
function edAfter() { const t = ED.t; $("#edAfter").innerHTML = t.after.map(a => { const x = byId(a); return '<span class="tag">' + esc(x ? x.code : a) + (x && isDone(x) ? " (done)" : "") + '<button class="acc" data-un="' + esc(a) + '" title="No longer waits for it" style="opacity:1">&#10005;</button></span>'; }).join("") || '<span class="muted small">Nothing</span>'; }
const subInfo = s => { const k = subKey(s), d = k && S.P && S.P.drawings[k]; return d ? [d.tower, d.typo && d.typo !== "-" ? d.typo : ""].filter(Boolean).join(" · ") : ""; };
function edItems() {
  const t = ED.t, L = t.subs, nd = L.filter(s => s.status === "Done" && !s.listGone).length, live = L.filter(s => !s.listGone).length;
  $("#edIN").textContent = "Items " + (live ? nd + "/" + live : "");
  $("#edIBody").innerHTML = L.map((s, r) => '<tr data-r="' + r + '"' + (s.listGone ? ' class="old" title="Left its My set"' : "") + '><td class="mono">' + esc(s.code || "new") + '</td><td title="' + esc(s.title || "") + '"><input class="cin" data-f="title" value="' + esc(s.title || "") + '"></td><td class="muted small">' + esc(subInfo(s)) + '</td><td><input class="cin" data-f="who" list="edPeople" value="' + esc(s.who || "") + '"></td><td><input class="cin' + (s.due ? "" : " nod") + '" type="date" data-f="due" value="' + esc(s.due || "") + '"></td><td><select class="cin" data-f="status">' + ["To do", "Doing", "Done"].map(v => "<option" + ((s.status || "To do") === v ? " selected" : "") + ">" + v + "</option>").join("") + '</select></td><td><button class="x" data-rm="' + r + '" title="Remove this item">&#10005;</button></td></tr>').join("") ||
    '<tr><td colspan="7" class="empty small">No items. Add one, or add drawings from My list, a My set or the MIDP.</td></tr>';
}
/* read the form into the working copy */
function edRead() { const t = ED.t;
  t.title = $("#edT").value.trim(); t.project = $("#edP").value.trim(); t.due = $("#edD").value; t.priority = $("#edPr").value; t.status = $("#edS").value; t.repeat = $("#edR").value; t.who = $("#edW").value.trim(); t.waitingOn = $("#edWo").value.trim(); t.notes = $("#edN").value;
  t.holdWhy = $("#edWhy").value.trim(); t.from = $("#edFrom").value; t.cont = $("#edCont").value;
  $$("#edIBody tr[data-r]").forEach(tr => { const s = t.subs[+tr.dataset.r]; if (!s) return; tr.querySelectorAll("[data-f]").forEach(f => s[f.dataset.f] = f.dataset.f === "title" || f.dataset.f === "who" ? f.value.trim() : f.value); }); }
const subFromDwg = d => ({ code: "", title: d.num + " – " + d.title, who: "", due: "", status: "To do", refs: [{ kind: "drawing", value: d.num }], dwg: d.num });
function edAddDwgs(L, from) { edRead(); const have = new Set(ED.t.subs.map(subKey).filter(Boolean)), add = L.filter(d => !d.isModel && !have.has(d.key));
  add.forEach(d => ED.t.subs.push(subFromDwg(d))); edItems(); toast(add.length ? add.length + " item" + (add.length > 1 ? "s" : "") + " added from " + from + (L.length > add.length ? " (" + (L.length - add.length) + " already in)" : "") : "Nothing new: those drawings are in the task already"); }
$("#ed").addEventListener("click", async e => {
  const un = e.target.closest("[data-un]"); if (un) { ED.t.after = ED.t.after.filter(a => a !== un.dataset.un); edAfter(); return; }
  const rm = e.target.closest("[data-rm]"); if (rm) { edRead(); ED.t.subs.splice(+rm.dataset.rm, 1); edItems(); return; }
});
$("#edAfterAdd").onchange = () => { const a = $("#edAfterAdd").value; $("#edAfterAdd").value = ""; if (!a || ED.t.after.includes(a)) return; if (ED.t.id && wouldLoop(a, ED.t.id)) { toast("That would make a loop: " + byId(a).code + " already waits for this task"); return; } ED.t.after.push(a); edAfter(); };
$("#edAddI").onclick = () => { edRead(); ED.t.subs.push({ code: "", title: "", who: "", due: "", status: "To do", refs: [] }); edItems(); const f = $$("#edIBody input[data-f=title]").pop(); if (f) f.focus(); };
$("#edFromI").onclick = e => { const r = e.currentTarget.getBoundingClientRect(), D = drawings(), byK = {}; D.forEach(d => byK[d.key] = d);
  const my = myList().map(k => byK[k]).filter(Boolean), sets = (S.P && S.P.sets) || [], cats = [...new Set(D.filter(d => !d.isModel).map(d => d.cat))];
  const m = [{ label: "My list" + '<span class="muted">' + my.length + "</span>", fn: () => edAddDwgs(my, "My list") }];
  if (sets.length) { m.push("-", { head: "My sets" }); sets.forEach(s => m.push({ label: esc(s.name) + '<span class="muted">' + (s.keys || []).length + "</span>", fn: () => edAddDwgs((s.keys || []).map(k => byK[k] || byK[splitNo(k).key]).filter(Boolean), s.name) })); }
  m.push("-", { label: "Part of the MIDP…", fn: async () => { if (!cats.length) { toast("Load a MIDP first"); return; } const ok = await dialog("Items from the MIDP", '<div class="field"><span>Section</span><select id="edCat">' + cats.map(c => "<option>" + esc(c) + "</option>").join("") + "</select></div>", "Add them", "Cancel"); if (ok) { const c = $("#edCat").value; edAddDwgs(D.filter(d => d.cat === c), c); } } });
  popMenu(r.left, r.bottom + 4, m); };
async function edClose(ask) { if (!ED) return; if (ask) { edRead(); if (JSON.stringify(ED.t) !== ED.start && !(await dialog("Close without saving?", "<p>The changes to this task are not saved.</p>", "Close without saving", "Keep editing"))) return; } $("#edScrim").classList.remove("on"); ED = null; }
$("#edClose").onclick = () => edClose(true); $("#edCancel").onclick = () => edClose(true);
$("#edScrim").addEventListener("pointerdown", e => { if (e.target.id === "edScrim") edClose(true); });
$("#ed").addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); edSave(); } if (e.key === "Escape" && !$("#scrim").classList.contains("on")) { e.preventDefault(); e.stopPropagation(); edClose(true); } });
$("#edSave").onclick = () => edSave();
const ED_FIELDS = ["title", "project", "due", "priority", "who", "waitingOn", "repeat", "notes", "after", "holdWhy", "from", "cont"];
async function edSave() {
  edRead(); const e = ED.t; if (!e.title) { toast("Give the task a name"); $("#edT").focus(); return; }
  if (!e.after.length) e.holdWhy = "";
  if (e.from && e.from === e.cont) { toast("A task can't both come up while doing and continue the same task"); return; }
  const isNew = !ED.id; let code = "";
  try {
    if (isNew) { let made; S.TR = await update("tracker.json", d => { d.tasks = d.tasks || []; const t = clone(e); t.code = nextCode(d); code = t.code; t.subs.forEach((s, i) => s.code = t.code + "." + (i + 1)); ["holdWhy", "from", "cont"].forEach(f => { if (!t[f]) delete t[f]; }); if (!t.after.length) delete t.after; if (t.status === "Done") t.doneOn = today(); if (t.status === "Waiting") t.waitSince = today(); taskEvent(t, "Created"); d.tasks.push(t); made = t; }, { tasks: [] }); index();
      undoable("new task " + made.code, async () => { S.TR = await update("tracker.json", d => { d.tasks = (d.tasks || []).filter(x => x.id !== made.id); }); index(); }); diary("task", "New task " + made.code + " " + made.title); TL.cur = made.id; }
    else { const r = await tkEdit("changes to " + e.code, [ED.id], (d, T, made) => { const t = T[ED.id]; if (!t) throw new Error("That task is no longer in the toolbox's task list."); const ch = [];
        const o0 = ED.t0 || {}, J = (x, f) => JSON.stringify(x[f] ?? (f === "after" ? [] : ""));
        ED_FIELDS.forEach(f => { if (J(e, f) === J(o0, f) || J(e, f) === J(t, f)) return; ch.push(f === "waitingOn" ? "waiting on" : f === "holdWhy" ? "why it waits" : f === "after" ? "waits for" : f === "from" ? "came up while doing" : f === "cont" ? "continues" : f);
          if (["holdWhy", "from", "cont"].includes(f) && !e[f]) delete t[f]; else if (f === "after" && !e.after.length) delete t.after; else t[f] = clone(e[f]); });
        /* items: merge by code with the file as it is now. Only items the user changed, added or took away here change; items the toolbox added meanwhile stay */
        const IF = ["title", "who", "due", "status"], sk = s => JSON.stringify(IF.map(f => s[f] || "")), was0 = {}; (o0.subs || []).forEach(s => { if (s.code) was0[s.code] = s; });
        const mine = {}; e.subs.forEach(s => { if (s.code) mine[s.code] = s; });
        let mx = 0; (t.subs || []).concat(e.subs).forEach(s => { const n = +String(s.code || "").split(".").pop(); if (n > mx) mx = n; });
        const next = []; (t.subs || []).forEach(fs => { const c = fs.code; if (c && was0[c] && !mine[c]) return; const m = c && mine[c];
          if (m && sk(m) !== sk(was0[c] || {})) { const o = Object.assign({}, fs, { title: m.title, who: m.who, due: m.due, status: m.status }); if (o.status === "Done") { if (!o.doneOn) o.doneOn = today(); } else delete o.doneOn; next.push(o); } else next.push(fs); });
        e.subs.forEach(s => { if (s.code && (t.subs || []).some(x => x.code === s.code)) return; if (s.code && was0[s.code]) return; const o = Object.assign({}, s); o.code = t.code + "." + (++mx); if (o.status === "Done") o.doneOn = o.doneOn || today(); else delete o.doneOn; next.push(o); });
        if (JSON.stringify(next) !== JSON.stringify(t.subs || [])) { ch.push("items"); t.subs = next; }
        if (e.status !== (o0.status || e.status) && t.status !== e.status) { statusIn(d, t, e.status, made); ch.push("status"); }
        if (!ch.length) return false; taskEvent(t, "Edited: " + [...new Set(ch)].join(", ")); code = t.code; });
      if (!r) { edClose(false); toast("Nothing changed"); return; } if (r.length) toast("Repeats: " + r[0].code + " is due " + fmtD(r[0].due)); }
    edClose(false); renderTask(); toast((code || e.code) + (isNew ? " made" : " saved") + ". It is in the toolbox's Tasks too. Ctrl+Z puts it back");
  } catch (er) { toast(er.message); }
}
$("#edDel").onclick = async () => { const id = ED.id, t = byId(id); if (!t) return; if (!(await dialog("Delete " + t.code + "?", "<p>" + esc(t.title) + "</p><p class=\"muted small\">Ctrl+Z puts it back.</p>", "Delete", "Keep it"))) return;
  try { let gone, at; S.TR = await update("tracker.json", d => { at = d.tasks.findIndex(x => x.id === id); if (at < 0) return false; gone = d.tasks.splice(at, 1)[0]; }); index();
    if (gone) undoable("delete " + gone.code, async () => { S.TR = await update("tracker.json", d => { if (!d.tasks.some(x => x.id === gone.id)) d.tasks.splice(Math.min(at, d.tasks.length), 0, gone); }); index(); });
    diary("task", "Deleted " + t.code + " " + t.title); edClose(false); if (TL.cur === id) TL.cur = ""; renderTask(); toast(t.code + " deleted. Ctrl+Z puts it back"); } catch (e) { toast(e.message); } };

/* ---------- board ---------- */
function renderBoard() {
  const L = projTasks(), B = $("#board"), snap = flipSnap(B, ".tcard", "data-id"), was = {};
  B.querySelectorAll(".bcol").forEach(c => { const ch = c.querySelector("h2 .chip"); if (ch) was[c.dataset.col] = ch._to || ch.textContent; });
  B.innerHTML = COLS.map(([k, name]) => {
    let list = L.filter(t => t.status === k);
    if (k === "Done") list = list.sort((a, b) => String(b.doneOn).localeCompare(String(a.doneOn))).slice(0, 30);
    return '<div class="bcol" data-col="' + k + '"><h2>' + name + '<span class="chip">' + L.filter(t => t.status === k).length + "</span></h2>" + list.map((t, i) => {
      const n = count(t), dn = done(t), kids = L.filter(x => x.from === t.id), par = t.from && byId(t.from), who = t.waitingOn || t.who || "me";
      const bits = [esc(who), t.due ? '<span class="' + (isLate(t) ? "bad-t" : "") + '">due ' + esc(fmtD(t.due).replace(/^\S+ /, "")) + (isLate(t) ? ", late" : "") + "</span>" : "", n ? '<span class="num">' + dn + "/" + n + "</span>" : "", par ? "&#8627; " + esc(par.code) : "", kids.length ? kids.length + " came up" : "", (t.after || []).length ? "waits for " + t.after.length : "", t.timer ? '<span class="ok-t">timer on</span>' : ""].filter(Boolean);
      return '<div class="tcard" draggable="true" data-id="' + esc(t.id) + '"><b><span class="mono muted">' + esc(t.code) + "</span> " + esc(t.title) + '</b><div class="meta">' + bits.join(" · ") + "</div>" + (n ? '<div class="bar"><i style="width:' + Math.round(dn / n * 100) + '%"></i></div>' : "") + "</div>";
    }).join("") + '<div class="drop-hint">Drop here</div></div>';
  }).join("");
  /* a real change: cards glide to their new column, counts roll, bars fill from where they were */
  flipPlay(B, ".tcard", "data-id", snap);
  B.querySelectorAll(".bcol").forEach(c => { const ch = c.querySelector("h2 .chip"), w = was[c.dataset.col]; if (ch && w != null && w !== ch.textContent) { const to = ch.textContent; ch.textContent = w; fxRoll(ch, to); } });
  fxFill(B, ".tcard .bar i", el => "bd" + el.closest(".tcard").dataset.id);
}
/* the stamp on a task wherever it shows now: board card, list row, delegate row or map box */
function stampTask(id, word, tone) { const q = '[data-id="' + CSS.escape(id) + '"]'; const el = [".tcard" + q, "#tlBody tr" + q, "#dgBody tr" + q, "#mapIn .node" + q].map(x => $(x)).find(fxSeen); if (el) fxStamp(el, word, tone); }
/* cards tilt a little under the mouse (Full only, at most 3 degrees); only the card's own transform changes */
$("#board").addEventListener("pointermove", e => { if (!fxFull() || dragId) return; const c = e.target.closest(".tcard"); if (!c) return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
  c.style.transform = "perspective(600px) rotateX(" + (-y * 6).toFixed(2) + "deg) rotateY(" + (x * 6).toFixed(2) + "deg)"; });
$("#board").addEventListener("pointerout", e => { const c = e.target.closest(".tcard"); if (c && !c.contains(e.relatedTarget)) c.style.transform = ""; });
let dragId = null;
$("#tkScope").onclick = e => { const b = e.target.closest("button"); if (!b) return; TK_ALL = b.dataset.a === "1"; kvSet("tkAll", TK_ALL); renderTask(); };
$("#board").addEventListener("dragstart", e => { const c = e.target.closest(".tcard"); if (!c) return; dragId = c.dataset.id; c.classList.add("ghost"); e.dataTransfer.setData("text/plain", dragId); e.dataTransfer.effectAllowed = "move"; });
$("#board").addEventListener("dragend", () => { $$(".ghost").forEach(x => x.classList.remove("ghost")); $$(".bcol.over").forEach(x => x.classList.remove("over")); });
$("#board").addEventListener("dragover", e => { const col = e.target.closest(".bcol"); if (!col) return; e.preventDefault(); $$(".bcol").forEach(x => x.classList.toggle("over", x === col)); });
$("#board").addEventListener("drop", async e => { const col = e.target.closest(".bcol"); if (!col || !dragId) return; e.preventDefault(); const id = dragId; dragId = null; await setStatus(id, col.dataset.col); });
$("#board").addEventListener("dblclick", e => { const c = e.target.closest(".tcard"); if (c) openTask(c.dataset.id); });
async function setStatus(id, to) {
  const t0 = byId(id); if (!t0 || t0.status === to) return;
  try { const r = await tkEdit(t0.code + " to " + to, [id], (d, T, made) => statusIn(d, T[id], to, made)); renderTask(); const c = $('.tcard[data-id="' + id + '"]'); if (c) c.classList.add("landed"); if (to === "Done") stampTask(id, "DONE", "ok");
    toast(t0.code + " moved to " + COLS.find(c => c[0] === to)[1] + ". Ctrl+Z puts it back." + (r && r.length ? " It repeats: " + r[0].code + " is due " + fmtD(r[0].due) + "." : "")); diary("task", t0.code + " " + t0.title + ": " + to); } catch (e) { toast(e.message); }
}

/* ---------- new task from drawings picked in Memory (or empty) ---------- */
async function newTask(its, name) {
  its = (its || []).filter(i => !i.isModel);
  const ok = await dialog("New task", '<div class="field"><span>Task</span><input id="ntT" value="' + esc(name || "") + '"></div><div class="grid2"><div class="field"><span>Due</span><input type="date" id="ntD"></div><div class="field"><span>Who</span><input id="ntW" placeholder="me" list="ntPpl"><datalist id="ntPpl">' + optList(peopleAll()) + "</datalist></div></div>" +
    (its.length ? '<p class="muted small">' + its.length + " drawing" + (its.length > 1 ? "s" : "") + " become the task's items: " + esc(its.slice(0, 4).map(i => i.num).join(", ")) + (its.length > 4 ? " and " + (its.length - 4) + " more" : "") + ".</p>" : '<p class="muted small">No drawings: add items later, here or in the toolbox.</p>') +
    '<p class="muted small">Saved in the toolbox\'s Tasks too.</p>', "Make task");
  if (!ok) return; const title = $("#ntT").value.trim() || name || "New task", due = $("#ntD").value, who = $("#ntW").value.trim();
  let made = null;
  try {
    S.TR = await update("tracker.json", d => { d.tasks = d.tasks || []; const t = blankTask(); t.code = nextCode(d); t.title = title; t.due = due; t.who = who; t.project = S.P ? S.P.name : "";
      t.subs = its.map((it, i) => Object.assign(subFromDwg({ num: it.num, title: it.title }), { code: t.code + "." + (i + 1) }));
      taskEvent(t, "Created"); d.tasks.push(t); made = t; }, { tasks: [] });
    index(); undoable("new task " + made.code, () => update("tracker.json", d => { d.tasks = d.tasks.filter(t => t.id !== made.id); }).then(o => { S.TR = o; index(); }));
    diary("task", "New task " + made.code + " " + title + (its.length ? " (" + its.length + " drawings)" : "")); toast(made.code + " made. It is in the toolbox's Tasks too."); TL.cur = made.id; go("task"); tkTab("list"); refreshAll();
  } catch (e) { toast(e.message); }
}

/* ---------- planner: one task, many items, weights by typology, working days, a week grid of equal day cards ---------- */
const PL = { id: "", pick: {}, anchor: -1 };
function planTasks() { return projTasks().filter(t => t.status !== "Done" && count(t)); }
/* typology and weights, the toolbox's way (Tasks > Task manager > Weights): t.plan.wt = { by: "typo", base, w: { typology: weight } }, an item's time = base x weight */
function typoOf(s) { const k = subKey(s), d = k && S.P && S.P.drawings[k]; if (d && d.typo && d.typo !== "-") return d.typo; const t = (s.title || "") + " " + (s.grp || "");
  let m = t.match(/(\d)\s*-?\s*(BR|BED|B\/R|BHK)([A-Z](?![A-Za-z]))?/i); if (m) return m[1] + "BR" + (m[3] ? m[3].toUpperCase() : ""); if (/studio/i.test(t)) return "Studio";
  m = t.match(/\b[Tt][Yy][Pp][Ee]\s+([A-Z]?\d[A-Z0-9]{0,3}|[A-Z])\b/); return m ? "Type " + m[1] : "(no typology)"; }
function sugW(k) { const m = /^(\d)BR/.exec(k); return m ? .5 + .5 * m[1] : /studio/i.test(k) ? .75 : 1; }
const sizeM = () => { const z = S.TR.sizes || {}; return z.M != null ? +z.M : 1; };
function wtOf(t) { const w = (t.plan && t.plan.wt) || {}; return { base: w.base != null ? +w.base : sizeM(), w: Object.assign({}, w.w || {}) }; }
const weightOf = (W, k) => W.w[k] != null ? +W.w[k] : sugW(k);
function hoursOf(t, s) { if (s.hrs != null && !isNaN(+s.hrs)) return +s.hrs; const W = wtOf(t); return t.plan && t.plan.wt ? W.base * weightOf(W, typoOf(s)) : sizeM(); }
/* working days: 7 slots, Sunday = 0, as the toolbox (t.plan.days may be a list or {0: true, …}); default = tracker.json planDays, else Mon–Fri */
const normDays = v => { if (!v || typeof v !== "object") return null; const a = [0, 1, 2, 3, 4, 5, 6].map(i => v[i] ? 1 : 0); return a.some(Boolean) ? a : null; };
const defDays = () => normDays(S.TR.planDays) || [0, 1, 1, 1, 1, 1, 0];
const daysOn = t => normDays(t && t.plan && t.plan.days) || defDays();
function workDays(t, from, n) { const out = [], on = daysOn(t), d = D8(from); let k = 0; while (out.length < n && k++ < 800) { if (on[d.getDay()]) out.push(iso(d)); d.setDate(d.getDate() + 1); } return out; }
/* the week starts at the first working day after the days off (Sun–Thu starts on Sunday, Mon–Fri on Monday) */
function weekOrder(on) { let k = null, best = -1; [1, 2, 3, 4, 5, 6, 0].forEach(i => { if (!on[i] || on[(i + 6) % 7]) return; let g = 0; while (g < 7 && !on[(i + 6 - g + 7) % 7]) g++; if (g > best) { best = g; k = i; } }); if (k == null) k = 1; const o = []; for (let j = 0; j < 7; j++) { const i = (k + j) % 7; if (on[i]) o.push(i); } return { k, o }; }
const isoWeek = s => { const d = D8(s); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); };
const shortNo = n => { const p = splitNo(n).base.split("-"); return p.length > 2 ? p[p.length - 1] : String(n || ""); };
const fmtH = h => (Math.round(h * 4) / 4).toString().replace(/\.25$/, "¼").replace(/\.5$/, "½").replace(/\.75$/, "¾") + "h";
const daysStr = a => a.join("");
function renderPlan() {
  const L = planTasks(); if (!L.length) { $("#plTask").innerHTML = "<option>No open task with items</option>"; $("#plList").innerHTML = ""; $("#plDays").innerHTML = '<p class="muted">Make a task from drawings in Memory first, or add items to a task.</p>'; $("#plFinish").innerHTML = ""; $("#wts").innerHTML = ""; plWdUI(null); return; }
  if (!L.some(t => t.id === PL.id)) PL.id = (L.find(t => t.plan) || L[0]).id;
  const t = byId(PL.id), subs = t.subs || [], start = (t.plan && t.plan.start) || today(), hpd = (t.plan && +t.plan.hpd) || 6, W = wtOf(t), on = daysOn(t);
  /* items slide to their new day after Share out, a drag or a move (same task only) */
  const psnap = PL.fid === t.id ? flipSnap($("#tk-plan"), ".pit[data-i],.pc[data-i]", "data-i") : null; PL.fid = t.id;
  $("#plTask").innerHTML = L.map(x => '<option value="' + esc(x.id) + '"' + (x.id === t.id ? " selected" : "") + ">" + esc(x.code + "  " + x.title) + "</option>").join("");
  $("#plStart").value = start; $("#plHpd").value = hpd; $("#plBase").value = W.base; $("#plDue").value = t.due || ""; plWdUI(t);
  const used = [...new Set(subs.map(typoOf))];
  $("#wts").innerHTML = used.map(k => '<label class="wt"><span>' + esc(k === "(no typology)" ? "No typology" : k) + '</span><input type="number" step="0.25" min="0.25" data-w="' + esc(k) + '" value="' + weightOf(W, k) + '"><span class="muted">&times;</span></label>').join("");
  const open = subs.map((s, i) => ({ s, i })).filter(o => !o.s.listGone && o.s.status !== "Done");
  const noDay = open.filter(o => !o.s.plan);
  $("#plNo").textContent = noDay.length + " not on a day, " + (subs.length - open.length) + " done";
  $("#plList").innerHTML = noDay.map(o => '<li class="pit' + (PL.pick[o.i] ? " pick" : "") + '" draggable="true" data-i="' + o.i + '"><span class="mono" title="' + esc(o.s.dwg || "") + '">' + esc(shortNo(o.s.dwg || o.s.code)) + "</span><span>" + esc((o.s.title || "").replace(/^\S+\s+–\s+/, "")) + '</span>' + (typoOf(o.s) === "(no typology)" ? "<span></span>" : '<span class="chip">' + typoOf(o.s) + "</span>") + "<b>" + fmtH(hoursOf(t, o.s)) + "</b></li>").join("") || '<li class="muted small" style="padding:10px">Every open item has a day.</li>';
  // finish date: the last planned day, or an estimate from the hours left (working days only)
  const total = open.reduce((a, o) => a + hoursOf(t, o.s), 0), need = Math.max(1, Math.ceil(total / hpd - 1e-9));
  const lastOpen = open.reduce((m, o) => o.s.plan && o.s.plan > m ? o.s.plan : m, ""), noH = noDay.reduce((a, o) => a + hoursOf(t, o.s), 0),
    // R12: the free hours on the last planned day are used first, then the working days after it
    lastFree = lastOpen && lastOpen >= start ? Math.max(0, hpd - open.filter(o => o.s.plan === lastOpen).reduce((a, o) => a + hoursOf(t, o.s), 0)) : 0, rest = noH - lastFree, needN = Math.max(1, Math.ceil(rest / hpd - 1e-9)),
    shareOut = !noDay.length ? "" : lastOpen && lastOpen >= start && rest <= 1e-9 ? lastOpen : workDays(t, lastOpen && lastOpen >= start ? addD(lastOpen, 1) : start, needN)[needN - 1];
  const end = !open.length ? start : [lastOpen, shareOut].reduce((m, x) => x > m ? x : m, "") || workDays(t, start, need)[need - 1];
  // the week grid: a row per week, a column per working day, every card the same size
  const { k, o } = weekOrder(on), due = t.due || "", d0 = D8(start); d0.setDate(d0.getDate() - (d0.getDay() - k + 7) % 7); const first = iso(d0);
  const lastPlan = subs.reduce((m, s) => s.plan && !s.listGone && s.plan > m ? s.plan : m, start), until = [lastPlan, end, due && due < addD(start, 180) ? due : ""].reduce((m, x) => x > m ? x : m, start);
  const weeks = Math.min(26, Math.max(2, Math.floor((D8(until) - D8(first)) / (7 * 864e5)) + 2));
  let h = '<div class="pwh"></div>' + o.map(i => '<div class="pwh">' + DAYN[i] + "</div>").join("");
  for (let w = 0; w < weeks; w++) { const ws = addD(first, w * 7), dd = D8(ws);
    h += '<div class="pwl"><b>W' + isoWeek(ws) + "</b><span>" + dd.getDate() + " " + MON3[dd.getMonth()] + "</span></div>";
    o.forEach(i => { const day = addD(ws, (i - k + 7) % 7), its = subs.map((s, j) => ({ s, i: j })).filter(x => x.s.plan === day && !x.s.listGone), hh = its.filter(x => x.s.status !== "Done").reduce((a, x) => a + hoursOf(t, x.s), 0), over = hh > hpd, dt = D8(day);
      h += '<div class="pday' + (day < start ? " before" : "") + (day === due ? " due" : "") + (due && day > due ? " past-due" : "") + (day === today() ? " today" : "") + '" data-day="' + day + '"><div class="pd-h"><b>' + dt.getDate() + " " + MON3[dt.getMonth()] + "</b>" + (day === due ? '<span class="chip warn">due</span>' : "") + '<span class="' + (over ? "bad" : "muted") + ' small">' + (hh ? fmtH(hh) + " / " + fmtH(hpd) : "") + "</span></div>" +
        '<div class="hb"><i style="width:' + Math.min(100, hh / hpd * 100) + "%;background:var(" + (over ? "--bad" : "--accent2") + ')"></i></div><div class="its">' +
        its.map(x => '<div class="pc' + (PL.pick[x.i] ? " pick" : "") + (x.s.status === "Done" ? " is-done" : "") + '" draggable="' + (x.s.status !== "Done") + '" data-i="' + x.i + '" title="' + esc(x.s.title || "") + '"><span class="mono">' + esc(shortNo(x.s.dwg || x.s.code)) + '</span>' + (typoOf(x.s) === "(no typology)" ? "" : '<span class="ty">' + typoOf(x.s) + "</span>") + "<b>" + (x.s.status === "Done" ? "&#10003;" : fmtH(hoursOf(t, x.s))) + "</b></div>").join("") + "</div></div>"; }); }
  $("#plDays").innerHTML = '<div class="pweek" style="--n:' + o.length + '">' + h + "</div>";
  flipPlay($("#tk-plan"), ".pit[data-i],.pc[data-i]", "data-i", psnap, 480); fxFill($("#plDays"), ".hb i", el => "hb" + t.id + el.closest(".pday").dataset.day);
  if (!open.length) { $("#plFinish").innerHTML = '<b class="ok">All items done</b>'; return; }
  const late = due && end > due, gap = due ? Math.round((D8(due) - D8(end)) / 864e5) : 0;
  $("#plFinish").innerHTML = '<span class="muted small">' + (noDay.length ? "Estimate" : "Planned") + " · " + fmtH(total) + ' left</span><b class="' + (late ? "bad" : "ok") + '">Finishes ' + niceDs(D8(end)) + '</b><span class="small ' + (late ? "bad" : "muted") + '">' + (!due ? "no due date" : late ? -gap + " day" + (gap < -1 ? "s" : "") + " after the due date" : gap ? gap + " day" + (gap > 1 ? "s" : "") + " before the due date" : "on the due date") + "</span>";
}
/* the working-day picker shows this task's days */
function plWdUI(t) { const on = t ? daysOn(t) : defDays(), s = daysStr(on), own = !!(t && normDays(t.plan && t.plan.days));
  $$("#plPre button").forEach(b => b.setAttribute("aria-pressed", b.dataset.p === s)); $$("#plWd button").forEach(b => b.setAttribute("aria-pressed", !!on[+b.dataset.d]));
  $("#plDefN").textContent = !t ? "" : own ? (s === daysStr(defDays()) ? "same as my default" : "Own days for this task") : "my default"; }
/* every planner change: one save of the task, with undo */
async function planSave(label, fn) {
  const t0 = byId(PL.id); if (!t0) return;
  try { await tkEdit(label, [PL.id], (d, T) => { const t = T[PL.id]; if (!t) throw new Error("That task is no longer in the toolbox's task list."); t.plan = t.plan || {}; return fn(t); }); renderPlan(); } catch (e) { toast(e.message); }
}
$("#plTask").onchange = () => { PL.id = $("#plTask").value; PL.pick = {}; renderPlan(); };
$("#plDist").onclick = () => planSave("shared by weight", t => {
  const hpd = +$("#plHpd").value || 6, start = $("#plStart").value || today(); t.plan.hpd = hpd; t.plan.start = start; const W = wtOf(t); W.base = +$("#plBase").value || sizeM(); t.plan.wt = { by: "typo", base: W.base, w: W.w };
  (t.subs || []).forEach(s => { if (!s.listGone && s.status !== "Done") s.hrs = W.base * weightOf(W, typoOf(s)); });
  const days = workDays(t, start, 400); let di = 0, used = 0;
  (t.subs || []).forEach(s => { if (s.listGone || s.status === "Done") return; const h = hoursOf(t, s); if (used > 0 && used + h > hpd + .01) { di++; used = 0; } s.plan = days[di]; s.hrs = h; used += h; });
  taskEvent(t, "Planner: items shared over the working days by weight, " + hpd + "h a day"); toast("Shared by weight over the working days, up to " + fmtH(hpd) + " a day. Ctrl+Z puts them back.");
});
$("#plClear").onclick = () => planSave("days cleared", t => { (t.subs || []).forEach(s => { if (s.status !== "Done") delete s.plan; }); taskEvent(t, "Planner: days cleared"); });
$("#plUndo").onclick = () => undo();
for (const id of ["#plStart", "#plHpd", "#plBase"]) $(id).onchange = () => planSave("planner settings", t => { t.plan.start = $("#plStart").value || today(); t.plan.hpd = +$("#plHpd").value || 6; const W = wtOf(t); t.plan.wt = { by: "typo", base: +$("#plBase").value || sizeM(), w: W.w }; });
$("#plDue").onchange = () => planSave("due date", t => { t.due = $("#plDue").value; taskEvent(t, "Due: " + (t.due || "none")); });
$("#wts").addEventListener("change", e => { const k = e.target.dataset.w; if (!k) return; const v = +e.target.value; if (!(v > 0)) return; planSave("weight " + k, t => { const W = wtOf(t); W.w[k] = v; t.plan.wt = { by: "typo", base: W.base, w: W.w }; (t.subs || []).forEach(s => { if (s.status !== "Done" && typoOf(s) === k) s.hrs = W.base * v; }); }); });
const PRE_N = { "1111100": "Sun–Thu", "0111110": "Mon–Fri", "1111111": "Sun–Sat", "0111111": "Mon–Sat" };
const daysName = a => PRE_N[daysStr(a)] || a.map((v, i) => v ? DAY3[i] : "").filter(Boolean).join(" ");
function plSetDays(a) { if (!a.some(Boolean)) { toast("Keep at least one working day"); return; } planSave("working days", t => { t.plan.days = a; taskEvent(t, "Working days: " + daysName(a)); }); }
$("#plPre").onclick = e => { const b = e.target.closest("[data-p]"); if (b && byId(PL.id)) plSetDays(b.dataset.p.split("").map(Number)); };
$("#plWd").onclick = e => { const b = e.target.closest("[data-d]"); if (!b || !byId(PL.id)) return; const a = daysOn(byId(PL.id)).slice(); a[+b.dataset.d] = a[+b.dataset.d] ? 0 : 1; plSetDays(a); };
$("#plDef").onclick = async () => { const t = byId(PL.id), a = t ? daysOn(t) : defDays(), prev = S.TR.planDays;
  try { S.TR = await update("tracker.json", d => { d.planDays = a; }); index(); undoable("default working days", async () => { S.TR = await update("tracker.json", d => { if (prev) d.planDays = prev; else delete d.planDays; }); index(); renderPlan(); });
    renderPlan(); toast(daysName(a) + " is now the default for tasks with no working days of their own. The toolbox's planner uses it too. Ctrl+Z puts it back"); } catch (e) { toast(e.message); } };
let plDrag = null;
$("#tk-plan").addEventListener("click", e => { const it = e.target.closest("[data-i]"); if (!it || e.target.closest("input,select")) return; const i = +it.dataset.i;
  if (e.shiftKey && PL.anchor >= 0) { const L = $$("#tk-plan [data-i]").map(x => +x.dataset.i), a = L.indexOf(PL.anchor), b = L.indexOf(i); for (let k = Math.min(a, b); k <= Math.max(a, b); k++) PL.pick[L[k]] = 1; }
  else if (e.ctrlKey || e.metaKey) { PL.pick[i] ? delete PL.pick[i] : PL.pick[i] = 1; PL.anchor = i; }
  else { const only = PL.pick[i] && Object.keys(PL.pick).length === 1; PL.pick = {}; if (!only) PL.pick[i] = 1; PL.anchor = i; }
  plPickUI(); });
function plPickUI() { $$("#tk-plan [data-i]").forEach(el => el.classList.toggle("pick", !!PL.pick[+el.dataset.i])); }
$("#tk-plan").addEventListener("dragstart", e => { const it = e.target.closest("[data-i]"); if (!it) return; const i = +it.dataset.i; if (!PL.pick[i]) { PL.pick = {}; PL.pick[i] = 1; } plDrag = Object.keys(PL.pick).map(Number); e.dataTransfer.setData("text/plain", plDrag.join(",")); it.classList.add("ghost"); });
$("#tk-plan").addEventListener("dragover", e => { const d = e.target.closest(".pday,.pl-items"); if (!d) return; e.preventDefault(); $$(".pday,.pl-items").forEach(x => x.classList.toggle("over", x === d)); });
$("#tk-plan").addEventListener("drop", e => { const d = e.target.closest(".pday,.pl-items"); if (!d || !plDrag) return; e.preventDefault(); const day = d.dataset.day || "", L = plDrag; plDrag = null; PL.pick = {};
  planSave(L.length + " item(s) " + (day ? "to " + day : "off their day"), t => { L.forEach(i => { const s = t.subs[i]; if (!s || s.status === "Done") return; if (day) s.plan = day; else delete s.plan; }); }).then(() => { $$(day ? '.pday[data-day="' + day + '"] .pc' : ".pit").forEach(c => c.classList.add("landed")); toast(L.length + " item" + (L.length > 1 ? "s" : "") + (day ? " on " + niceDs(D8(day)) : " taken off their day") + ". Ctrl+Z puts it back."); }); });
$("#tk-plan").addEventListener("dragend", () => { $$(".over").forEach(x => x.classList.remove("over")); $$(".ghost").forEach(x => x.classList.remove("ghost")); });

/* ---------- task map: each task has a receive dot (left) and a send dot (right). Drag send -> another task to link.
   Links, as the toolbox: t.after = waits for (finish first, solid, + t.holdWhy), t.from = came up while doing (dashed), t.cont = continues (dotted).
   Positions: tracker.json nodePos (the core's own; the toolbox keeps its own flPos). Zoom in the browser only (kv mapZoom) ---------- */
const MP = { pick: "", z: 1, drag: null, pan: null };
const NW = 220, NH = 96;
let NP = {};
const linkedIds = L => { const on = new Set(), ids = new Set(L.map(t => t.id)); L.forEach(t => { [t.from, t.cont, ...(t.after || [])].forEach(q => { if (q && ids.has(q)) { on.add(t.id); on.add(q); } }); }); return on; };
function mapTasks() { const L = projTasks(), on = linkedIds(L), pos = S.TR.nodePos || {}; L.forEach(t => { if (pos[t.id]) on.add(t.id); }); if ($("#mapAll").checked) L.filter(t => !isDone(t)).forEach(t => on.add(t.id)); if (MP.pick) on.add(MP.pick); return L.filter(t => on.has(t.id)); }
/* a task with no saved place goes one column right of the task it came from or waits for, clear of the others */
function layout(L) { const ids = new Set(L.map(t => t.id)), dep = {}, pos = S.TR.nodePos || {}, P = {}, taken = [];
  const depth = (t, seen = new Set()) => { if (dep[t.id] != null) return dep[t.id]; if (seen.has(t.id)) return 0; seen.add(t.id); let d = 0; [t.from, t.cont, ...(t.after || [])].forEach(q => { if (q && ids.has(q)) d = Math.max(d, depth(byId(q), seen) + 1); }); return dep[t.id] = d; };
  L.forEach(t => { const p = pos[t.id]; if (p) { P[t.id] = { x: +p[0] || 0, y: +p[1] || 0 }; taken.push(P[t.id]); } });
  L.forEach(t => { if (P[t.id]) return; const x = 40 + depth(t) * 300; let y = 40; while (taken.some(q => Math.abs(q.x - x) < NW + 20 && Math.abs(q.y - y) < NH + 20)) y += NH + 28; P[t.id] = { x, y }; taken.push(P[t.id]); });
  return P; }
function renderMap() {
  const L = mapTasks(), inn = $("#mapIn"); inn.querySelectorAll(".node").forEach(n => n.remove()); NP = layout(L);
  $("#mapEmpty").hidden = L.length > 0;
  L.forEach(t => { const n = count(t), hl = health(t), el = document.createElement("div"), late = isLate(t);
    el.className = "node st-" + ({ "To do": "todo", Doing: "doing", Waiting: "doing", Done: "done" }[t.status] || "todo") + (MP.pick === t.id ? " pick" : "") + (late ? " late" : ""); el.dataset.id = t.id; el.style.left = NP[t.id].x + "px"; el.style.top = NP[t.id].y + "px";
    el.innerHTML = '<span class="port in" data-l="receive" title="Receive: drop a link here"></span><span class="port out" data-l="send" title="Send: drag from here onto another task"></span><span class="mono muted">' + esc(t.code) + '</span><b title="' + esc(t.title) + '">' + esc(t.title) + '</b><div class="meta"><span>' + esc(t.who || t.waitingOn || "me") + "</span><span>" + esc(statusText(t)) + '</span></div><div class="hl h-' + hl.c + '">' + (n ? '<span class="mono">' + done(t) + "/" + n + "</span> · " : "") + (hl.label && hl.label !== "Late" ? '<span class="hk">' + hl.label + "</span> · " : "") + esc(hl.txt) + "</div>" + (n ? ring(done(t), n, hl.c === "none" ? "ok" : hl.c) : "");
    inn.appendChild(el); });
  mapSize(); drawLinks(); mapTray(); mapSide(); fxFill(inn, ".node .ring .rf", el => "mr" + el.closest(".node").dataset.id);
  if (!MP.zSet && !MP.fitted && L.length) { MP.fitted = true; const m = $("#map"); let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (const id in NP) { x0 = Math.min(x0, NP[id].x); y0 = Math.min(y0, NP[id].y); x1 = Math.max(x1, NP[id].x + NW); y1 = Math.max(y1, NP[id].y + NH); } x1 += msW();
    if (m.clientWidth && x1 + 40 > m.clientWidth) { MP.z = Math.max(.85, Math.min(1, Math.floor(Math.min((m.clientWidth - 40) / (x1 - x0), (m.clientHeight - 40) / (y1 - y0)) * 100) / 100)); mapSize(); drawLinks(); m.scrollLeft = x0 * MP.z - 20; m.scrollTop = y0 * MP.z - 20; } }
}
function mapSize() { let w = 600, h = 400; for (const id in NP) { w = Math.max(w, NP[id].x + NW + 240); h = Math.max(h, NP[id].y + NH + 200); } const m = $("#map"); w = Math.max(w, m.clientWidth / MP.z); h = Math.max(h, m.clientHeight / MP.z);
  const inn = $("#mapIn"); inn.style.width = w + "px"; inn.style.height = h + "px"; inn.style.transform = "scale(" + MP.z + ")"; $("#mapSz").style.width = w * MP.z + "px"; $("#mapSz").style.height = h * MP.z + "px"; $("#mapSvg").setAttribute("width", w); $("#mapSvg").setAttribute("height", h); $("#mapZv").textContent = Math.round(MP.z * 100) + "%"; }
function links() { const o = []; for (const id in NP) { const t = byId(id); if (!t) continue; if (t.from && NP[t.from]) o.push({ a: t.from, b: id, k: "from" }); if (t.cont && NP[t.cont]) o.push({ a: t.cont, b: id, k: "cont" }); (t.after || []).forEach(a => { if (NP[a]) o.push({ a, b: id, k: "after" }); }); } return o; }
const LK_T = { after: "waits for", from: "came up while doing", cont: "continues" };
const outPt = id => ({ x: NP[id].x + NW, y: NP[id].y + NH / 2 }), inPt = id => ({ x: NP[id].x, y: NP[id].y + NH / 2 });
const curve = (a, b) => { const dx = Math.max(40, Math.abs(b.x - a.x) / 2); return "M" + a.x + " " + a.y + " C" + (a.x + dx) + " " + a.y + " " + (b.x - dx) + " " + b.y + " " + b.x + " " + b.y; };
function drawLinks() {
  let h = '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--accent2)"/></marker></defs>';
  links().forEach(l => { const a = outPt(l.a), b = inPt(l.b), d = route(a, { x: b.x - 7, y: b.y }, l.a, l.b), on = MP.pick && (l.a === MP.pick || l.b === MP.pick);
    const wait = l.k === "after" && !isDone(byId(l.b)) && !isDone(byId(l.a));
    h += '<g class="lkg' + (on ? " on" : "") + '"><path class="lk lk-' + l.k + '" data-lk="' + esc(l.a + "|" + l.b + "|" + l.k) + '" d="' + d + '" marker-end="url(#ar)"/>' + (wait ? '<path class="lkp" pathLength="100" d="' + d + '"/>' : "") + '<path class="lk-hit" data-a="' + esc(l.a) + '" data-b="' + esc(l.b) + '" data-k="' + l.k + '" d="' + d + '"><title>' + esc(byId(l.b).code + " " + LK_T[l.k] + " " + byId(l.a).code) + "</title></path></g>"; });
  h += msLay(); h += '<path id="mapTmp" class="lk lk-tmp" d=""/>'; $("#mapSvg").innerHTML = h;
  if (MP.newLk) { const p = $('#mapSvg [data-lk="' + CSS.escape(MP.newLk) + '"]'); MP.newLk = ""; if (p) lkDraw(p, false); }
}
/* a link line drawing itself from the send dot to the receive dot (back = it retracts) */
function lkDraw(p, back) { const n = p.getTotalLength ? p.getTotalLength() : 0; if (!n) return null; const da = n.toFixed(1) + " " + n.toFixed(1);
  return fxAnim(p, [{ strokeDasharray: da, strokeDashoffset: back ? 0 : n }, { strokeDasharray: da, strokeDashoffset: back ? n : 0 }], { duration: back ? 320 : 620, fill: back ? "forwards" : "none" }, true); }
/* where the pointer is on the map, in map units (works when scrolled and zoomed) */
function mapXY(e) { const r = $("#mapIn").getBoundingClientRect(); return { x: (e.clientX - r.left) / MP.z, y: (e.clientY - r.top) / MP.z }; }
function mapPickUI() { $(".mapw").classList.toggle("picked", !!MP.pick); $$("#mapIn .node").forEach(x => x.classList.toggle("pick", x.dataset.id === MP.pick)); $$("#mapSvg .lk-hit").forEach(p => p.parentNode.classList.toggle("on", !!MP.pick && (p.dataset.a === MP.pick || p.dataset.b === MP.pick))); mapSide(); }
function mapShow(id) { const p = NP[id], m = $("#map"); if (!p) return; m.scrollLeft = Math.max(0, p.x * MP.z - m.clientWidth / 2 + NW * MP.z / 2); m.scrollTop = Math.max(0, p.y * MP.z - m.clientHeight / 2 + NH * MP.z / 2); }
$("#map").addEventListener("pointerdown", e => {
  if (e.button !== 0) return; const n = e.target.closest(".node"), m = $("#map"); const ms = e.target.closest(".msnode"); if (ms) { msEdit(ms.dataset.ms); return; }
  if (n && e.target.classList.contains("out")) { MP.drag = { link: n.dataset.id }; m.classList.add("linking"); }
  else if (n) { const p = mapXY(e), id = n.dataset.id; MP.drag = { id, dx: p.x - NP[id].x, dy: p.y - NP[id].y, moved: false, from: { x: NP[id].x, y: NP[id].y } }; if (MP.pick !== id) { MP.pick = id; mapPickUI(); } }
  else if (e.target.closest(".lk-hit")) return;
  else { MP.pan = { x: e.clientX, y: e.clientY, l: m.scrollLeft, t: m.scrollTop }; m.classList.add("panning"); }
  m.setPointerCapture(e.pointerId); e.preventDefault(); });
$("#map").addEventListener("pointermove", e => { const m = $("#map");
  if (MP.pan) { m.scrollLeft = MP.pan.l - (e.clientX - MP.pan.x); m.scrollTop = MP.pan.t - (e.clientY - MP.pan.y); return; }
  const g = MP.drag; if (!g) return; if (e.buttons === 0) { mapEnd(); return; } const p = mapXY(e);
  if (g.link) { const a = outPt(g.link); $("#mapTmp").setAttribute("d", curve(a, p)); const t = mapNodeAt(e); $$("#mapIn .node.hot").forEach(x => x !== t && x.classList.remove("hot")); if (t && t.dataset.id !== g.link) t.classList.add("hot"); }
  else { if (!g.moved && Math.abs(p.x - g.dx - NP[g.id].x) + Math.abs(p.y - g.dy - NP[g.id].y) < 3) return; g.moved = true; NP[g.id] = { x: Math.max(0, Math.round(p.x - g.dx)), y: Math.max(0, Math.round(p.y - g.dy)) }; const el = $('#mapIn .node[data-id="' + g.id + '"]'); el.style.left = NP[g.id].x + "px"; el.style.top = NP[g.id].y + "px"; drawLinks(); } });
const mapNodeAt = e => document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest("#mapIn .node")).find(Boolean);
function mapEnd() { MP.drag = null; MP.pan = null; $("#map").classList.remove("linking", "panning"); $$("#mapIn .node.hot").forEach(x => x.classList.remove("hot")); const t = $("#mapTmp"); if (t) t.setAttribute("d", ""); }
$("#map").addEventListener("pointerup", async e => { const g = MP.drag; if (MP.pan) { const still = Math.abs(e.clientX - MP.pan.x) + Math.abs(e.clientY - MP.pan.y) < 4; mapEnd(); if (still && MP.pick) { MP.pick = ""; mapPickUI(); } return; } if (!g) return; const tgt = mapNodeAt(e); mapEnd();
  if (g.link) { if (tgt && tgt.dataset.id !== g.link) linkMenu(g.link, tgt.dataset.id, e.clientX, e.clientY); return; }
  if (!g.moved) { const now = Date.now(); if (MP.last && MP.last.id === g.id && now - MP.last.t < 450) { MP.last = null; openTask(g.id); } else MP.last = { id: g.id, t: now }; return; }
  { const p = NP[g.id], was = (S.TR.nodePos || {})[g.id];
    try { S.TR = await update("tracker.json", d => { d.nodePos = d.nodePos || {}; d.nodePos[g.id] = [p.x, p.y]; }); index(); mapSize();
      undoable("moved " + (byId(g.id) || {}).code, async () => { S.TR = await update("tracker.json", d => { d.nodePos = d.nodePos || {}; if (was) d.nodePos[g.id] = was; else delete d.nodePos[g.id]; }); index(); }); } catch (er) { toast(er.message); } } });
$("#map").addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); mapZoom(MP.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e); }, { passive: false });
function mapZoom(z, e) { MP.zSet = true; const m = $("#map"), r = m.getBoundingClientRect(), cx = e ? e.clientX - r.left : m.clientWidth / 2, cy = e ? e.clientY - r.top : m.clientHeight / 2, px = (m.scrollLeft + cx) / MP.z, py = (m.scrollTop + cy) / MP.z;
  MP.z = Math.max(.4, Math.min(2, Math.round(z * 100) / 100)); kvSet("mapZoom", MP.z); mapSize(); m.scrollLeft = px * MP.z - cx; m.scrollTop = py * MP.z - cy; }
function mapFit() { MP.zSet = true; const ids = Object.keys(NP); if (!ids.length) return; const m = $("#map"); let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; ids.forEach(id => { x0 = Math.min(x0, NP[id].x); y0 = Math.min(y0, NP[id].y); x1 = Math.max(x1, NP[id].x + NW); y1 = Math.max(y1, NP[id].y + NH); }); x1 += msW();
  MP.z = Math.max(.4, Math.min(1.5, Math.floor(Math.min((m.clientWidth - 40) / (x1 - x0), (m.clientHeight - 40) / (y1 - y0)) * 100) / 100)); kvSet("mapZoom", MP.z); mapSize(); m.scrollLeft = x0 * MP.z - 20; m.scrollTop = y0 * MP.z - 20; }
$("#mapZoom").onclick = e => { const b = e.target.closest("[data-z]"); if (!b) return; const k = b.dataset.z; if (k === "fit") mapFit(); else mapZoom(k === "1" ? 1 : MP.z * (k === "+" ? 1.15 : 1 / 1.15)); };
/* would linking b to a make a loop? (does a already lead back to b) */
function wouldLoop(a, b) { const seen = new Set(), st = [a]; while (st.length) { const x = st.pop(); if (x === b) return true; if (seen.has(x)) continue; seen.add(x); const t = byId(x); if (!t) continue; [t.from, t.cont, ...(t.after || [])].forEach(y => y && st.push(y)); } return false; }
/* the drop: ask how they are linked, as the toolbox's flConnect */
function linkMenu(a, b, x, y) { const A = byId(a), B = byId(b); if (!A || !B) return; const c = s => "<b>" + esc(s) + "</b>";
  popMenu(x, y, [{ head: "Link " + A.code + " → " + B.code }, { label: c(B.code) + " waits for " + c(A.code) + '<span class="muted">' + esc(A.code) + " finishes first</span>", attr: 'data-lk="after"', fn: () => askWhy(a, b) },
    { label: c(B.code) + " came up while doing " + c(A.code), attr: 'data-lk="from"', fn: () => linkTasks(a, b, "from") }, { label: c(B.code) + " continues " + c(A.code) + '<span class="muted">handed again</span>', attr: 'data-lk="cont"', fn: () => linkTasks(a, b, "cont") }, "-", { label: "Cancel", attr: 'data-lk="no"', fn: () => { } }]); }
async function askWhy(a, b) { const A = byId(a), B = byId(b); const ok = await dialog(B.code + " waits for " + A.code, '<div class="field"><span>Why does ' + esc(B.code) + " wait? (optional, shows in the list)</span><input id=\"lkWhy\"></div>", "Link them", "Cancel"); if (ok) linkTasks(a, b, "after", $("#lkWhy").value.trim()); }
async function linkTasks(a, b, k, why) {
  const A = byId(a), B = byId(b); if (!A || !B || a === b) return; if (wouldLoop(a, b)) { toast("That would make a loop: " + A.code + " already leads back to " + B.code); return; }
  if (k === "after" && (B.after || []).includes(a)) { toast(B.code + " already waits for " + A.code); return; }
  try { await tkEdit(B.code + " " + LK_T[k] + " " + A.code, [a, b], (d, T) => { const t = T[b], f = T[a]; if (!t) throw new Error("That task is no longer in the toolbox's task list.");
      if (k === "after") { t.after = t.after || []; t.after.push(a); if (why) t.holdWhy = why; delete t.released; taskEvent(t, "On hold until " + A.code + " is done" + (why ? " - " + why : "")); if (f) taskEvent(f, B.code + " waits for this"); }
      else if (k === "from") { t.from = a; taskEvent(t, "Came up while doing " + A.code); } else { t.cont = a; taskEvent(t, "Continues " + A.code); } });
    diary("task", B.code + " " + LK_T[k] + " " + A.code); MP.pick = b; MP.newLk = a + "|" + b + "|" + k; renderMap(); toast(B.code + " " + (k === "after" ? "waits for" : LK_T[k]) + " " + A.code + ". Click the line to change or remove it. Ctrl+Z undoes"); } catch (e) { toast(e.message); }
}
/* take a link away (or change its kind): one save, one undo */
async function unlink(a, b, k, to) {
  const A = byId(a), B = byId(b); if (!A || !B) return;
  if (!to) { const p = $('#mapSvg [data-lk="' + CSS.escape(a + "|" + b + "|" + k) + '"]'), an = p && lkDraw(p, true); if (an) await an.finished.catch(() => { }); }
  try { await tkEdit((to ? "changed" : "removed") + " link " + B.code + " / " + A.code, [b], (d, T) => { const t = T[b]; if (!t) return false;
      if (k === "after") { t.after = (t.after || []).filter(x => x !== a); if (!t.after.length) { delete t.after; delete t.holdWhy; } } else if (k === "from") delete t.from; else delete t.cont;
      if (to === "after") { t.after = t.after || []; if (!t.after.includes(a)) t.after.push(a); } else if (to === "from") t.from = a; else if (to === "cont") t.cont = a;
      taskEvent(t, to ? "Link to " + A.code + ": " + LK_T[to] : "No longer linked to " + A.code + " (" + LK_T[k] + ")"); });
    if (to) MP.newLk = a + "|" + b + "|" + to; renderMap(); toast(to ? B.code + " " + LK_T[to] + " " + A.code : B.code + " and " + A.code + " are no longer linked. Ctrl+Z puts it back"); } catch (e) { toast(e.message); }
}
$("#mapSvg").addEventListener("click", e => { const p = e.target.closest(".lk-hit"); if (!p) return; const a = p.dataset.a, b = p.dataset.b, k = p.dataset.k, A = byId(a), B = byId(b); if (!A || !B) return; const c = s => "<b>" + esc(s) + "</b>";
  if (wouldLoop(a, b)) { /* already linked: the loop check sees this link itself */ }
  popMenu(e.clientX, e.clientY, [{ head: B.code + " " + LK_T[k] + " " + A.code }].concat(["after", "from", "cont"].filter(x => x !== k).map(x => ({ label: "Change to: " + c(B.code) + " " + (x === "after" ? "waits for" : LK_T[x]) + " " + c(A.code), attr: 'data-lk="' + x + '"', fn: () => unlink(a, b, k, x) })), ["-", { label: "Remove the link", attr: 'data-lk="rm"', fn: () => unlink(a, b, k) }, { label: "Cancel", fn: () => { } }])); });
/* not connected yet: open tasks with no link and no place on the map. Drag one onto the map */
function mapTray() { const on = new Set(Object.keys(NP)), L = projTasks().filter(t => !isDone(t) && !on.has(t.id));
  $("#mapTrayN").textContent = L.length || ""; $("#mapTrayBN").textContent = L.length || ""; $("#mapTray").innerHTML = L.map(t => '<li data-id="' + esc(t.id) + '" title="' + esc(t.title) + '"><span class="mono muted">' + esc(t.code) + "</span><span>" + esc(t.title) + "</span></li>").join("") || '<li class="muted small empty">Every open task is on the map.</li>'; }
let TRD = null;
$("#mapTray").addEventListener("pointerdown", e => { const li = e.target.closest("li[data-id]"); if (!li || e.button !== 0) return; TRD = { id: li.dataset.id, x: e.clientX, y: e.clientY, g: null }; li.setPointerCapture(e.pointerId); e.preventDefault(); });
$("#mapTray").addEventListener("pointermove", e => { if (!TRD) return; if (!TRD.g) { if (Math.abs(e.clientX - TRD.x) + Math.abs(e.clientY - TRD.y) < 4) return; TRD.g = document.createElement("div"); TRD.g.className = "dghost"; TRD.g.textContent = (byId(TRD.id) || {}).code || ""; document.body.appendChild(TRD.g); }
  TRD.g.style.left = e.clientX + 8 + "px"; TRD.g.style.top = e.clientY + 8 + "px"; const t = mapNodeAt(e); $$("#mapIn .node.hot").forEach(x => x !== t && x.classList.remove("hot")); if (t) t.classList.add("hot"); });
$("#mapTray").addEventListener("pointerup", async e => { const d = TRD; TRD = null; if (!d) return; if (d.g) d.g.remove(); $$("#mapIn .node.hot").forEach(x => x.classList.remove("hot"));
  if (!d.g) { MP.pick = d.id; mapSide(); return; }
  const over = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.id === "map" || (x.closest && x.closest("#map"))); if (!over) return;
  const tn = mapNodeAt(e), p = mapXY(e), at = tn ? { x: NP[tn.dataset.id].x + NW + 80, y: NP[tn.dataset.id].y } : { x: Math.max(0, Math.round(p.x - NW / 2)), y: Math.max(0, Math.round(p.y - NH / 2)) };
  try { S.TR = await update("tracker.json", o => { o.nodePos = o.nodePos || {}; o.nodePos[d.id] = [Math.round(at.x), Math.round(at.y)]; }); index();
    undoable("placed " + (byId(d.id) || {}).code, async () => { S.TR = await update("tracker.json", o => { if (o.nodePos) delete o.nodePos[d.id]; }); index(); });
    MP.pick = d.id; renderMap(); if (tn) linkMenu(tn.dataset.id, d.id, e.clientX, e.clientY); else toast((byId(d.id) || {}).code + " is on the map. Drag from its right dot to link it"); } catch (er) { toast(er.message); } });
/* the picked task: details and its links, each with Disconnect */
function mapSide() { const t = MP.pick && byId(MP.pick), box = $("#mapSide"); $(".mapw").classList.toggle("picked", !!t);
  if (!t) { box.innerHTML = '<div class="empty small">Click a task on the map to see its links here.</div>'; return; }
  const L = []; if (t.from && byId(t.from)) L.push({ a: t.from, b: t.id, k: "from", txt: "Came up while doing " + byId(t.from).code }); if (t.cont && byId(t.cont)) L.push({ a: t.cont, b: t.id, k: "cont", txt: "Continues " + byId(t.cont).code });
  (t.after || []).forEach(a => byId(a) && L.push({ a, b: t.id, k: "after", txt: "Waits for " + byId(a).code + (isDone(byId(a)) ? " (done)" : "") }));
  tasks().forEach(x => { if (x.from === t.id) L.push({ a: t.id, b: x.id, k: "from", txt: x.code + " came up while doing this" }); if (x.cont === t.id) L.push({ a: t.id, b: x.id, k: "cont", txt: x.code + " continues this" }); if ((x.after || []).includes(t.id)) L.push({ a: t.id, b: x.id, k: "after", txt: x.code + " waits for this" }); });
  const n = count(t), dn = done(t);
  box.innerHTML = '<div class="dth"><b class="mono">' + esc(t.code) + "</b>" + tkPill(t) + '</div><h2 class="dtt">' + esc(t.title) + '</h2><div class="dkv"><span>Status</span><span>' + esc(statusText(t)) + '</span></div><div class="dkv"><span>Due</span><span>' + (t.due ? esc(fmtD(t.due)) : '<span class="muted">no date</span>') + "</span></div>" +
    (t.who ? '<div class="dkv"><span>Who</span><span>' + esc(t.who) + "</span></div>" : "") + (n ? '<div class="dsh">Items ' + dn + "/" + n + '<span class="pbar"><i style="width:' + Math.round(dn / n * 100) + '%"></i></span></div>' : "") + (t.holdWhy && (t.after || []).length ? '<p class="muted small">' + esc(t.holdWhy) + "</p>" : "") +
    '<div class="dsh">Links</div>' + (L.map(l => '<div class="mlk"><i class="ln ln-' + l.k + '"></i><span>' + esc(l.txt).replace(/\b([A-Z]{1,5}-\d{2,}(?:\.\d+)?)\b/g, '<span class="mono">$1</span>') + '</span><button class="btn sm ghost" data-dis="' + esc(l.a + "|" + l.b + "|" + l.k) + '">Disconnect</button></div>').join("") || '<p class="muted small">Not linked. Drag from its right dot onto another task.</p>') +
    '<div class="dbtns"><button class="btn sm" data-tk="open">Open</button><button class="btn sm" data-tk="plan"' + (n ? "" : " disabled") + '>Planner</button><button class="btn sm" data-tk="list">In the list</button></div>'; }
$("#mapSide").onclick = e => { const d = e.target.closest("[data-dis]"); if (d) { const [a, b, k] = d.dataset.dis.split("|"); unlink(a, b, k); return; } const b = e.target.closest("[data-tk]"); if (!b) return; if (b.dataset.tk === "list") { TL.cur = MP.pick; TL.ids = [MP.pick]; TL.view = isDone(byId(MP.pick)) ? "all" : "open"; tkTab("list"); } else tkGo(b.dataset.tk, MP.pick); };
$("#mapTidy").onclick = async () => { const ids = Object.keys(NP), pos = S.TR.nodePos || {}, was = {}; ids.forEach(id => { if (pos[id]) was[id] = pos[id]; }); if (!Object.keys(was).length) { toast("Already tidy"); return; }
  try { S.TR = await update("tracker.json", d => { d.nodePos = d.nodePos || {}; ids.forEach(id => { if (d.nodePos[id] && linkedIds(projTasks()).has(id)) delete d.nodePos[id]; }); }); index();
    undoable("tidy up", async () => { S.TR = await update("tracker.json", d => { d.nodePos = Object.assign(d.nodePos || {}, was); }); index(); }); renderMap(); toast("Tidied up: linked tasks are in rows by their links. Ctrl+Z puts them back"); } catch (e) { toast(e.message); } };
$("#mapAdd").onclick = async () => {
  const P0 = MP.pick && byId(MP.pick); if (!P0) { toast("Click a task in the map first"); return; }
  const ok = await dialog("Came up while doing " + P0.code, '<div class="field"><span>What came up</span><input id="sbT"></div><div class="field"><span>Due</span><input type="date" id="sbD"></div>', "Add task"); if (!ok) return;
  const title = $("#sbT").value.trim(); if (!title) return; let made;
  try { S.TR = await update("tracker.json", d => { const t = blankTask(); t.code = nextCode(d); t.title = title; t.due = $("#sbD").value; t.from = P0.id; t.project = P0.project || ""; taskEvent(t, "Created: came up while doing " + P0.code); d.tasks.push(t); made = t;
      const p = NP[P0.id] || { x: 40, y: 40 }; let y = p.y; const taken = Object.values(NP); while (taken.some(q => Math.abs(q.x - (p.x + 300)) < NW && Math.abs(q.y - y) < NH + 10)) y += NH + 28; d.nodePos = d.nodePos || {}; d.nodePos[t.id] = [p.x + 300, y]; });
    index(); undoable("subtask " + made.code, () => update("tracker.json", d => { d.tasks = d.tasks.filter(t => t.id !== made.id); if (d.nodePos) delete d.nodePos[made.id]; }).then(o => { S.TR = o; index(); }));
    diary("task", "New task " + made.code + " " + title + " came up while doing " + P0.code); MP.pick = made.id; renderMap(); toast(made.code + " added after " + P0.code + ". It is in the list and in the toolbox too."); } catch (e) { toast(e.message); }
};
$("#mapAll").onchange = renderMap;

/* ---------- delegate: hand out whole tasks in your order, edit them in the row. Writes the toolbox's Delegate records ---------- */
const DGL = { pick: {}, anchor: -1, list: [], f: "free" };
const withSomeone = t => !!(t.delegated || t.who || (t.status === "Waiting" && t.waitingOn));
const dgGroup = n => (S.DG.groups || []).find(g => String(g.name || "").trim().toLowerCase() === String(n || "").trim().toLowerCase());
const whoLabel = n => { const g = dgGroup(n); return g ? g.lead + " (" + g.name + " lead)" : n; };
const withWho = t => t.delegated ? (t.dwho || t.delegated.to || t.who) : t.who || (t.status === "Waiting" ? t.waitingOn : "") || "";
function dgOrder(L) { const ord = S.TR.dgOrder || [], pos = id => { const i = ord.indexOf(id); return i < 0 ? 1e6 : i; }; return L.slice().sort((a, b) => pos(a.id) - pos(b.id) || String(a.code).localeCompare(String(b.code))); }
function renderDele() {
  const all = projTasks().filter(t => !isDone(t)); DGL.list = dgOrder(all.filter(t => DGL.f === "all" || (DGL.f === "with") === withSomeone(t)));
  $$("#dgF button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === DGL.f));
  const sel = (f, v, L) => '<select class="cin" data-e="' + f + '">' + L.map(x => "<option" + (x === v ? " selected" : "") + ">" + x + "</option>").join("") + "</select>";
  $("#dgBody").innerHTML = DGL.list.map((t, i) => { const hrs = (t.subs || []).filter(s => s.status !== "Done" && !s.listGone).reduce((a, s) => a + hoursOf(t, s), 0);
    return '<tr data-i="' + i + '" data-id="' + esc(t.id) + '" class="' + (DGL.pick[t.id] ? "pick" : "") + '"><td class="hd" title="Drag to set the order">&#8942;&#8942;</td><td class="tt"><span class="mono muted">' + esc(t.code) + "</span> " + esc(t.title) + (t.from && byId(t.from) ? ' <span class="chip">&#8627; ' + esc(byId(t.from).code) + "</span>" : "") +
      '</td><td class="r">' + (count(t) || "") + '</td><td class="r">' + (hrs ? fmtH(hrs) : "") + '</td><td><input class="cin' + (t.due ? "" : " nod") + '" type="date" data-e="due" value="' + esc(t.due || "") + '"></td><td><input class="cin" data-e="who" list="dgPeople" placeholder="me" value="' + esc(t.who || "") + '"></td><td>' + sel("priority", PRIOS.includes(t.priority) ? t.priority : "Normal", PRIOS) + "</td><td>" + sel("status", t.status, STATUSES) +
      '</td><td class="small">' + (t.delegated ? '<span class="mono">' + esc(t.delegated.code || "") + "</span> " + esc(withWho(t)) + (t.dprog ? ' <span class="muted">' + esc(t.dprog) + "</span>" : "") : withWho(t) ? '<span class="muted">' + esc(withWho(t)) + "</span>" : "") + "</td></tr>"; }).join("") ||
    '<tr><td colspan="9" class="empty">' + (DGL.f === "free" ? "Every open task is with someone." : DGL.f === "with" ? "No open task is with anyone yet." : "No open tasks.") + "</td></tr>";
  dgPickUI(); $("#dgPeople").innerHTML = optList(peopleAll());
  const load = {}; projTasks().filter(t => !isDone(t) && withWho(t)).forEach(t => { const w = withWho(t); load[w] = (load[w] || 0) + (t.subs || []).filter(s => s.status !== "Done" && !s.listGone).reduce((a, s) => a + hoursOf(t, s), 0); });
  const P = Object.keys(load).sort(); $("#team").innerHTML = P.length ? "<h3>With each person now</h3>" + P.map(p => { const h = load[p], c = h > 30 ? "--bad" : h > 24 ? "--warn" : "--ok"; return '<div class="tm"><span title="' + esc(p) + '">' + esc(p) + '</span><div class="hb"><i style="width:' + Math.min(100, h / 30 * 100) + "%;background:var(" + c + ')"></i></div><span class="small muted">' + fmtH(h) + "</span></div>"; }).join("") : "";
}
function dgPickUI() { $$("#dgBody tr[data-i]").forEach(tr => tr.classList.toggle("pick", !!DGL.pick[tr.dataset.id])); const ids = dgPicked(), n = ids.length;
  $("#dgN").textContent = n ? n + " task" + (n > 1 ? "s" : "") + " to hand out" : "Pick tasks on the left"; $("#dgPN").textContent = n ? n + " picked" : "Nothing picked"; $("#dgBack").disabled = $("#dgDone").disabled = !n; }
const dgPicked = () => DGL.list.filter(t => DGL.pick[t.id]).map(t => t.id);
$("#dgF").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; DGL.f = b.dataset.f; kvSet("dgF", DGL.f); renderDele(); };
$("#dgBody").addEventListener("click", e => { if (e.target.closest("input,select,.hd")) return; const tr = e.target.closest("tr[data-i]"); if (!tr) return; const i = +tr.dataset.i, id = DGL.list[i].id;
  if (e.shiftKey && DGL.anchor >= 0) { for (let k = Math.min(DGL.anchor, i); k <= Math.max(DGL.anchor, i); k++) if (DGL.list[k]) DGL.pick[DGL.list[k].id] = 1; } else if (e.ctrlKey || e.metaKey) { DGL.pick[id] ? delete DGL.pick[id] : DGL.pick[id] = 1; DGL.anchor = i; } else { const only = DGL.pick[id] && dgPicked().length === 1; DGL.pick = {}; if (!only) DGL.pick[id] = 1; DGL.anchor = i; } dgPickUI(); });
$("#dgBody").addEventListener("dblclick", e => { if (e.target.closest("input,select,.hd")) return; const tr = e.target.closest("tr[data-id]"); if (tr) openTask(tr.dataset.id); });
/* edit straight from the row: saved on change, one undo each */
$("#dgBody").addEventListener("change", async e => { const f = e.target.dataset.e, tr = e.target.closest("tr[data-id]"); if (!f || !tr) return; const id = tr.dataset.id, t0 = byId(id); if (!t0) return; const v = f === "who" ? e.target.value.trim() : e.target.value;
  let recWas = null;
  try { const r = await tkEdit(t0.code + " " + (f === "priority" ? "priority" : f), [id], (d, T, made) => { const t = T[id]; if (!t) return false;
      if (f === "status") statusIn(d, t, v, made); else if ((t[f] || "") === v) return false; else { t[f] = v; taskEvent(t, (f === "due" ? "Due: " : f === "who" ? "Who: " : "Priority: ") + (v || (f === "who" ? "me" : "none"))); } },
      f === "who" && t0.delegated ? async () => { if (recWas) { S.DG = await update("delegate.json", d => { const i = (d.tasks || []).findIndex(x => x.log === t0.code); if (i < 0) return false; d.tasks[i] = recWas; }, { tasks: [] }); index(); await writeFeed(); } } : null);
    if (!r) return; if (f === "who" && t0.delegated) recWas = await dgRecWho(t0.code, v);
    toast(t0.code + ": " + (f === "who" ? "who " + (v || "me") : f === "due" ? "due " + (v ? fmtD(v) : "none") : f + " " + v.toLowerCase()) + ". Ctrl+Z puts it back" + (r.length ? ". It repeats: " + r[0].code : ""));
    if (f === "status" || f === "who") renderDele(); else dgPickUI(); } catch (er) { toast(er.message); } });
/* a delegated task's person changes: the Delegate record follows */
async function dgRecWho(code, who) { let was = null; try { S.DG = await update("delegate.json", d => { const x = (d.tasks || []).find(r => r.log === code); if (!x || x.who === who) return false; was = clone(x); const g = (d.groups || []).find(gg => String(gg.name).toLowerCase() === who.toLowerCase()); x.who = who; x.group = g ? g.name : ""; x.updated = dgStamp(); (x.history = x.history || []).push(x.updated + "  Assigned to " + who + " (core)"); }, { tasks: [] }); index(); await writeFeed(); } catch (e) { toast(e.message); } return was; }
/* drag the ⋮⋮ handle to set the hand-out order (picked rows move together). Saved in tracker.json dgOrder */
let DGD = null;
$("#dgBody").addEventListener("pointerdown", e => { const h = e.target.closest(".hd"); if (!h || e.button !== 0) return; const tr = h.closest("tr[data-id]"), id = tr.dataset.id; DGD = { ids: DGL.pick[id] ? dgPicked() : [id], over: null, below: false }; DGD.ids.forEach(x => { const r = $('#dgBody tr[data-id="' + x + '"]'); if (r) r.classList.add("moving"); }); h.setPointerCapture(e.pointerId); e.preventDefault(); });
$("#dgBody").addEventListener("pointermove", e => { if (!DGD) return; const tr = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest("#dgBody tr[data-id]")).find(Boolean); $$("#dgBody .drop-a,#dgBody .drop-b").forEach(x => x.classList.remove("drop-a", "drop-b"));
  if (!tr || DGD.ids.includes(tr.dataset.id)) { DGD.over = null; return; } const r = tr.getBoundingClientRect(); DGD.over = tr.dataset.id; DGD.below = e.clientY > r.top + r.height / 2; tr.classList.add(DGD.below ? "drop-b" : "drop-a"); });
$("#dgBody").addEventListener("pointerup", async () => { const g = DGD; DGD = null; $$("#dgBody .moving,#dgBody .drop-a,#dgBody .drop-b").forEach(x => x.classList.remove("moving", "drop-a", "drop-b")); if (!g || !g.over) return;
  const shown = DGL.list.map(t => t.id).filter(id => !g.ids.includes(id)); let at = shown.indexOf(g.over) + (g.below ? 1 : 0); shown.splice(at, 0, ...g.ids.filter(id => DGL.list.some(t => t.id === id)));
  const prev = S.TR.dgOrder ? S.TR.dgOrder.slice() : null, rest = dgOrder(projTasks()).map(t => t.id).filter(id => !shown.includes(id)), next = [...new Set(shown.concat(prev || [], rest))];
  try { S.TR = await update("tracker.json", d => { d.dgOrder = next.filter(id => (d.tasks || []).some(t => t.id === id)); }); index(); undoable("hand-out order", async () => { S.TR = await update("tracker.json", d => { if (prev) { const ids = new Set((d.tasks || []).map(t => t.id)); d.dgOrder = [...new Set(prev.filter(id => ids.has(id)).concat((d.dgOrder || []).filter(id => !prev.includes(id))))]; } else delete d.dgOrder; }); index(); });
    renderDele(); toast("Order saved. Ctrl+Z puts it back"); } catch (e) { toast(e.message); } });
$("#dgGo").onclick = async () => { const ids = dgPicked(), who = $("#dgWho").value.trim(), due = $("#dgDue").value; if (!ids.length) { toast("Pick one or more tasks first."); return; } if (!who) { toast("Type who it goes to."); $("#dgWho").focus(); return; } await handOut(ids, who, due); };
$("#dgDone").onclick = async () => { const ids = dgPicked(); if (!ids.length) return; try { const r = await tkEdit(ids.length + " done", ids, (d, T, made) => { Object.values(T).forEach(t => statusIn(d, t, "Done", made)); }); DGL.pick = {}; renderTask(); toast(ids.length + " task" + (ids.length > 1 ? "s" : "") + " done. Ctrl+Z puts it back" + (r && r.length ? ". " + r.length + " repeat" + (r.length > 1 ? "s" : "") + " made" : "")); } catch (e) { toast(e.message); } };
$("#dgBack").onclick = () => takeBack(dgPicked());
/* the toolbox's Delegate: a record per task in delegate.json (log = the Tasks code, items with the same codes) + delegate-feed.json for Tasks */
const dgStamp = () => { const d = new Date(); return d.getDate() + " " + MON3[d.getMonth()] + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + " · me"; };
const ST_T2D = { Done: "Completed", Doing: "In progress" };
function dgNextCode(d) { let n = Math.max(+d.seq || 0, +S.TR.seq || 0), c; const used = c => (d.tasks || []).some(x => String(x.code || "").toLowerCase() === c.toLowerCase()) || tasks().some(x => String(x.code || "").toLowerCase() === c.toLowerCase());
  do { n++; c = "TL-" + String(n).padStart(3, "0"); } while (used(c)); d.seq = n; return c; }
function dgStatusOf(t) { const L = (t.subs || []).filter(s => !s.listGone); if (!(t.subs || []).length) return t.status; if (!L.length) return "Completed"; const dn = L.filter(s => s.status === "Completed").length, ns = L.filter(s => s.status === "Not started").length; return dn === L.length ? "Completed" : ns === L.length ? "Not started" : "In progress"; }
/* delegate-feed.json, made the toolbox's way (Delegate's writeFeed) from delegate.json as it is now */
async function writeFeed() {
  const D = S.DG, G = n => (D.groups || []).find(g => String(g.name || "").trim().toLowerCase() === String(n || "").trim().toLowerCase()), wl = t => { const g = G(t.who); return g ? g.lead + " (" + g.name + " lead)" : t.who; }, feed = [];
  for (const t of D.tasks || []) { t.subs = t.subs || []; const st = dgStatusOf(t); if (st === "Completed" && !t.log) continue; let who = [], dues = []; const seen = {};
    if (!t.subs.length || G(t.who)) { who = G(t.who) ? [G(t.who).lead] : splitNames(t.who); if (t.due) dues.push(t.due); }
    else t.subs.forEach(s => { if (s.status === "Completed") return; who = who.concat(splitNames(s.who || t.who)); if (s.due || s.plan || t.due) dues.push(s.due || s.plan || t.due); });
    const w2 = who.filter(w => !seen[w.toLowerCase()] && (seen[w.toLowerCase()] = 1)); if (!w2.length && !t.log) continue; dues.sort(); const dn = t.subs.filter(s => s.status === "Completed").length;
    feed.push({ id: t.id, code: t.code, log: t.log || "", to: wl(t), tr: t.tr || "", progress: t.subs.length ? dn + "/" + t.subs.length + " done" : "", title: t.code + " " + t.title + (t.subs.length ? "  (" + dn + "/" + t.subs.length + " done)" : ""), who: G(t.who) ? wl(t) : w2.join(", "), due: dues[0] || t.due || "", status: st, project: t.project || "" }); }
  const bylog = {}; (D.tasks || []).forEach(t => (t.subs || []).forEach(x => { if (!x.log) return; const e = bylog[x.log] || (bylog[x.log] = { t, n: 0, done: 0, who: [], due: "" }); e.n++; if (x.status === "Completed") e.done++; else { if (x.who) e.who.push(x.who); if (x.due && (!e.due || x.due < e.due)) e.due = x.due; } }));
  for (const lg in bylog) { const E = bylog[lg]; feed.push({ id: E.t.id + ":" + lg, code: E.t.code, log: lg, to: wl(E.t), tr: E.t.tr || "", progress: E.done + "/" + E.n + " done", title: E.t.code + " " + E.t.title, who: E.who.join(", ") || wl(E.t), due: E.due || E.t.due || "", status: E.done === E.n ? "Completed" : E.done ? "In progress" : "Not started", project: E.t.project || "" }); }
  await update("delegate-feed.json", a => { if (!Array.isArray(a)) throw new Error("delegate-feed.json is not a list, so it was left as it is."); a.length = 0; feed.forEach(x => a.push(x)); }, []);
}
/* hand out: the task gets who + delegated (as the toolbox does after Delegate takes it), Delegate gets its record. One undo takes both back */
async function handOut(ids, who, due) {
  const L = ids.map(byId).filter(t => t && !isDone(t)), skip = L.filter(t => t.delegated), go = L.filter(t => !t.delegated); if (!go.length) { toast(skip.length ? "Already handed out: " + skip.map(t => t.code).join(", ") + ". Take them back first to give them to someone else." : "Nothing to hand out"); return; }
  const recs = [], st = dgStamp();
  try {
    S.DG = await update("delegate.json", d => { d.tasks = d.tasks || []; d.groups = d.groups || []; d.seq = d.seq || 0; const g = (d.groups || []).find(x => String(x.name || "").trim().toLowerCase() === who.toLowerCase());
      go.forEach(t => { const old = d.tasks.find(x => x.log === t.code); if (old) { recs.push({ log: t.code, code: old.code, to: g ? g.lead + " (" + g.name + " lead)" : who, old: true }); return; }
        const used = d.tasks.some(x => String(x.code || "").toLowerCase() === String(t.code).toLowerCase()), code = used ? dgNextCode(d) : t.code;
        const rec = { id: "t" + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), code, outline: t.outline || "", hideNums: !!t.hideNums, setId: t.midp && t.midp.set ? t.midp.set : "", log: t.code, title: t.title, group: g ? g.name : "", project: t.project || d.project || "", who, due: due || t.due || "", status: "Not started", notes: t.notes || "",
          refs: clone(t.refs || []), created: today(), updated: st, history: [st + "  From Tasks " + t.code + (g ? "  (group " + g.name + ", lead " + g.lead + ")" : "") + " (core)"], subs: [] };
        (t.subs || []).forEach((x, i) => { const s = { id: "s" + Date.now().toString(36) + i + Math.floor(Math.random() * 1e5).toString(36), code: !used && x.code ? x.code : code + "." + (i + 1), title: x.title || "", who: x.who || "", due: x.due || "", status: ST_T2D[x.status] || "Not started", notes: "", refs: clone(x.refs || []), updated: "", dwg: x.dwg || "" }; if (x.listGone) s.listGone = x.listGone; if (x.plan) s.plan = x.plan; rec.subs.push(s); });
        if (!rec.subs.length) rec.status = t.status === "Done" ? "Completed" : "Not started";
        d.tasks.push(rec); recs.push({ log: t.code, code, id: rec.id, to: g ? g.lead + " (" + g.name + " lead)" : who }); });
    }, { tasks: [], groups: [], seq: 0 });
    index(); await writeFeed();
    const madeIds = recs.filter(r => r.id).map(r => r.id);
    await tkEdit("handed out " + go.length + " to " + who, go.map(t => t.id), (d, T) => { go.forEach(t0 => { const t = T[t0.id], r = recs.find(x => x.log === t0.code); if (!t || !r) return; t.who = who; if (due) t.due = due; t.delegated = { code: r.code, to: r.to, on: today(), tr: "" }; taskEvent(t, "Delegated to " + r.to + " as " + r.code); if (t.status === "To do") t.status = "Waiting"; }); },
      async () => { S.DG = await update("delegate.json", d => { d.tasks = (d.tasks || []).filter(x => !madeIds.includes(x.id)); }, { tasks: [] }); index(); await writeFeed(); });
    diary("delegate", go.map(t => t.code).join(", ") + " delegated to " + who); DGL.pick = {}; renderTask(); go.slice(0, 8).forEach((t, i) => setTimeout(() => stampTask(t.id, "DELEGATED", "acc"), i * 90));
    toast(go.length + " task" + (go.length > 1 ? "s" : "") + " with " + who + " now, in the toolbox's Delegate too" + (skip.length ? ". Already out: " + skip.map(t => t.code).join(", ") : "") + ". Ctrl+Z puts it back");
  } catch (e) { toast(e.message); }
}
/* take back: To do, nobody, and out of the toolbox's Delegate (asked first). One undo puts it all back */
async function takeBack(ids) {
  const L = ids.map(byId).filter(Boolean); if (!L.length) return;
  if (!(await dialog("Take back " + L.length + " task" + (L.length > 1 ? "s" : "") + "?", "<p>" + L.map(t => "<b>" + esc(t.code) + "</b> " + esc(t.title) + (withWho(t) ? ' <span class="muted">from ' + esc(withWho(t)) + "</span>" : "")).join("<br>") + '</p><p class="muted small">They go back to To do with nobody on them, and leave the toolbox\'s Delegate list. Ctrl+Z puts them back.</p>', "Take back", "Cancel"))) return;
  const codes = L.map(t => t.code); let removed = [];
  try {
    S.DG = await update("delegate.json", d => { removed = (d.tasks || []).map((x, i) => ({ x, i })).filter(o => o.x.log && codes.includes(o.x.log)); if (!removed.length) return false; d.tasks = d.tasks.filter(x => !removed.some(o => o.x === x)); }, { tasks: [] }); index(); if (removed.length) await writeFeed();
    await tkEdit("took back " + codes.join(", "), L.map(t => t.id), (d, T, made) => { Object.values(T).forEach(t => { if (t.status !== "To do") statusIn(d, t, "To do", made); t.who = ""; t.waitingOn = ""; delete t.delegated; delete t.dprog; delete t.dwho; delete t.dstatus; taskEvent(t, "Taken back, not delegated any more"); }); },
      removed.length ? async () => { S.DG = await update("delegate.json", d => { d.tasks = d.tasks || []; removed.forEach(o => { if (!d.tasks.some(x => x.id === o.x.id)) d.tasks.splice(Math.min(o.i, d.tasks.length), 0, o.x); }); }, { tasks: [] }); index(); await writeFeed(); } : null);
    diary("delegate", codes.join(", ") + " taken back"); DGL.pick = {}; renderTask(); toast(codes.join(", ") + " back with you" + (removed.length ? ", and out of the toolbox's Delegate" : "") + ". Ctrl+Z puts it back");
  } catch (e) { toast(e.message); }
}

/* ---------- sub-tabs ---------- */
const TK_TABS = ["list", "board", "cal", "ck", "plan", "map", "dele"];
function tkTab(k) { if (!TK_TABS.includes(k)) k = "list"; kvSet("tk", k); $$("#tkTabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === k)); const was = TK_TABS.find(x => !$("#tk-" + x).hidden); TK_TABS.forEach(x => { $("#tk-" + x).hidden = x !== k; }); renderTask(); if (was && was !== k) fxEnter($("#tk-" + k)); }
function renderTask() {
  coSync();
  const k = ($$("#tkTabs button").find(b => b.getAttribute("aria-pressed") === "true") || {}).dataset?.k || "list", other = tasks().length - projTasks(false).length;
  $$("#tkScope button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.a === "1") === TK_ALL)); $$(".tlm").forEach(x => x.classList.toggle("one", !TK_ALL)); $("#tkScopeN").textContent = !TK_ALL && other ? other + " in other projects" : "";
  fxRoll($("#nTask"), projTasks().filter(t => t.status !== "Done").length || "");
  timerUI(); if (k === "list") renderList(); if (k === "board") renderBoard(); if (k === "cal") renderCal(); if (k === "ck") renderCk(); if (k === "plan") renderPlan(); if (k === "map") renderMap(); if (k === "dele") renderDele();
}
$("#tkTabs").onclick = e => { const b = e.target.closest("button"); if (b) tkTab(b.dataset.k); };
/* called once at start (after grid.js is ready) */
async function initTasks() {
  TL.grid = gridPicker($("#tlTab"), { id: "tlTab", onChange: tlPicked, menu: () => TL.ids.length === 1 ? ["-"].concat(taskMenu(TL.ids[0])) : ["-", { label: "Done <span class=\"kc\">Space</span>", fn: () => tlBulk("done") }, { label: "Delegate…", fn: () => tlBulk("dele") }, { label: "Due…", fn: () => tlBulk("due") }] });
  const v = await kvGet("tlView"); if (TL_VIEWS.some(x => x[0] === v)) TL.view = v; TL.grp = (await kvGet("tlGrp")) || ""; const z = +(await kvGet("mapZoom")); if (z >= .4 && z <= 2) { MP.z = z; MP.zSet = true; } const f = await kvGet("dgF"); if (["free", "with", "all"].includes(f)) DGL.f = f;
}

/* ---------- time, as the toolbox: one timer at a time (t.timer = when it started), hours in t.log = [{ date, hours }] ---------- */
const parseHrs = a => { a = String(a || "").trim().toLowerCase().replace("h", ""); const m = /^(\d+):(\d{1,2})$/.exec(a); if (m) return +m[1] + +m[2] / 60; const n = parseFloat(a.replace(",", ".")); return n > 0 ? n : 0; };
const loggedH = t => (t.log || []).reduce((a, l) => a + (+l.hours || 0), 0) + (t.timer ? Math.max(0, Date.now() - t.timer) / 36e5 : 0);
const fmtHM = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ":" + pad(m % 60); };
function stopIn(t) { if (!t.timer) return 0; const h = (Date.now() - t.timer) / 36e5; t.timer = 0; if (h >= 1 / 60) { (t.log = t.log || []).push({ date: today(), hours: Math.round(h * 100) / 100 }); return h; } return 0; }
async function timerStart(id) { const t0 = byId(id); if (!t0) return; const run = tasks().filter(x => x.timer && x.id !== id).map(x => x.id);
  try { await tkEdit("timer on " + t0.code, [id, ...run], (d, T) => { Object.values(T).forEach(x => { if (x.id !== id) { const h = stopIn(x); taskEvent(x, "Timer stopped: " + fmtHM(h)); } }); const t = T[id]; t.timer = Date.now(); if (t.status === "To do") statusIn(d, t, "Doing"); taskEvent(t, "Timer started"); });
    renderTask(); toast("Timer on " + t0.code + (run.length ? ". The other timer stopped and its time is logged" : "") + ". Ctrl+Z takes it back"); } catch (e) { toast(e.message); } }
async function timerStop(id) { const t0 = byId(id); if (!t0 || !t0.timer) return; let h = 0;
  try { await tkEdit("timer of " + t0.code, [id], (d, T) => { h = stopIn(T[id]); taskEvent(T[id], "Timer stopped: " + fmtHM(h)); }); renderTask(); toast(t0.code + ": " + fmtHM(h) + " logged. Ctrl+Z takes it back"); } catch (e) { toast(e.message); } }
async function addTime(id) { const t0 = byId(id); if (!t0) return; let h = 0;
  const ok = await dialog("Add time to " + t0.code, '<div class="field"><span>Hours spent today, like 1.5 or 0:45</span><input id="atH"></div>', "Add", "Cancel", () => { h = parseHrs($("#atH").value); return h > 0 ? "" : "Type the hours, like 1.5 or 0:45"; }); if (!ok) return;
  try { await tkEdit("time on " + t0.code, [id], (d, T) => { (T[id].log = T[id].log || []).push({ date: today(), hours: Math.round(h * 100) / 100 }); taskEvent(T[id], "Time added: " + fmtHM(h)); }); renderTask(); toast(fmtHM(h) + " added to " + t0.code + ". Ctrl+Z takes it back"); } catch (e) { toast(e.message); } }
/* the running timer, top of Task. Built once; only its clock text changes each second */
let TMR_ID = "";
function timerUI() { const t = tasks().find(x => x.timer), el = $("#tkTimer"); if (!t) { el.hidden = true; TMR_ID = ""; return; } TMR_ID = t.id; el.hidden = false;
  el.innerHTML = '<i class="dot ok"></i><span class="mono">' + esc(t.code) + '</span><span class="tt" title="' + esc(t.title) + '">' + esc(t.title) + '</span><span class="num" id="tkClock"></span><button class="btn sm" data-stop="' + esc(t.id) + '">Stop</button>'; timerTick(); }
function timerTick() { const t = TMR_ID && byId(TMR_ID), c = $("#tkClock"); if (!t || !t.timer || !c) return; const s = Math.max(0, Math.floor((Date.now() - t.timer) / 1000)); c.textContent = Math.floor(s / 3600) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60); }
setInterval(timerTick, 1000);
$("#tkTimer").onclick = e => { const b = e.target.closest("[data-stop]"); if (b) timerStop(b.dataset.stop); };

/* ---------- how was it closed? Asked when a task becomes Done (tracker.json closeAsk: always / dwg / never), t.close = { how, at, tr, note } ---------- */
const CLOSE_B = [["done", "Done"], ["tr", "Issued"], ["print", "Printed"], ["mail", "Shared"], ["check", "Checked"], ["cancel", "Not needed"]];
const closeText = t => { const c = t.close; if (!c || !CLOSE_T[c.how]) return ""; return CLOSE_T[c.how] + (c.tr ? " " + c.tr : "") + (c.note ? " · " + c.note : ""); };
const hasDwg = t => (t.subs || []).some(s => subKey(s)) || (t.refs || []).some(r => r.kind === "drawing");
const CO = { pend: new Set(), ids: [], t: null, w: null };
/* R16: after an undo (or any change) the strip only keeps tasks that are still Done; none left = it goes */
function coSync() { const b = $("#coBox"); if (!b || b.hidden) return; CO.ids = CO.ids.filter(id => { const t = byId(id); return t && isDone(t); }); if (!CO.ids.length) { b.hidden = true; clearTimeout(CO.t); } }
function closeAskLater(id) { CO.pend.add(id); clearTimeout(CO.w); CO.w = setTimeout(closeAskShow, 250); }
async function closeAskShow() { await lock; const a = S.TR.closeAsk || "always", ids = [...CO.pend].filter(id => byId(id)); CO.pend.clear(); if (a === "never") return;
  const L = ids.filter(id => a === "always" || hasDwg(byId(id))); if (L.length) coDraw(L); }
function coDraw(ids) { CO.ids = ids; const a = S.TR.closeAsk || "always", n = ids.length, t = byId(ids[0]);
  $("#coBox").innerHTML = '<span class="coh"><b>' + (n === 1 ? '<span class="mono">' + esc(t.code) + "</span> done" : n + " tasks done") + "</b>. How " + (n === 1 ? "was it" : "were they") + " closed?</span>" + CLOSE_B.map(([k, l]) => '<button class="btn sm" data-co="' + k + '">' + l + "</button>").join("") +
    '<span class="sp"></span><select class="ctl sm" id="coAsk" title="When to ask this">' + [["always", "Ask every time"], ["dwg", "Ask for tasks with drawings"], ["never", "Never ask"]].map(([k, l]) => '<option value="' + k + '"' + (a === k ? " selected" : "") + ">" + l + "</option>").join("") + '</select><button class="x" data-co="x" title="Skip">&times;</button>';
  $("#coBox").hidden = false; clearTimeout(CO.t); CO.t = setTimeout(() => { $("#coBox").hidden = true; }, 20000); }
$("#coBox").onchange = async e => { if (e.target.id !== "coAsk") return; const v = e.target.value; clearTimeout(CO.t); try { S.TR = await update("tracker.json", d => { d.closeAsk = v; }, { tasks: [] }); index(); toast(v === "never" ? "It won't ask again. Right-click a done task, How was it closed, to set it" : v === "dwg" ? "It asks only for tasks with drawings" : "It asks every time"); } catch (er) { toast(er.message); } };
$("#coBox").onclick = async e => {
  const b = e.target.closest("[data-co]"); if (!b) return; $("#coBox").hidden = true; if (b.dataset.co !== "x") setClose(CO.ids, b.dataset.co); };
async function setClose(ids, how) { let tr = "", note = ""; const t0 = byId(ids[0]); if (!t0) return;
  if (how === "tr") { if (!(await dialog("Issued", '<div class="field"><span>Transmittal number, like TR-014</span><input id="coTr" value="' + esc((t0.close && t0.close.tr) || (t0.delegated && t0.delegated.tr) || "") + '"></div>', "Save", "Cancel"))) return; tr = $("#coTr").value.trim(); }
  else if (how !== "done") { if (!(await dialog(CLOSE_T[how], '<div class="field"><span>' + (how === "print" ? "To whom, how many sets? (optional)" : how === "mail" ? "Shared with whom? (optional)" : how === "cancel" ? "Why is it not needed? (optional)" : "A note (optional)") + '</span><input id="coN"></div>', "Save", "Cancel"))) return; note = $("#coN").value.trim(); }
  try { await tkEdit("how " + (ids.length === 1 ? t0.code : ids.length + " tasks") + " closed", ids, (d, T) => { Object.values(T).forEach(t => { const c = { how, at: today() }; if (tr) c.tr = tr; if (note) c.note = note; t.close = how === "done" ? null : c; if (how !== "done") taskEvent(t, how === "cancel" ? "Closed: not needed" + (note ? " - " + note : "") : "Closed: " + closeText(t)); }); });
    renderTask(); if (how === "tr") ids.slice(0, 8).forEach((id, i) => setTimeout(() => stampTask(id, "ISSUED", "bad"), i * 90)); toast((ids.length === 1 ? t0.code : ids.length + " tasks") + ": " + (how === "done" ? "done" : CLOSE_T[how].toLowerCase() + (tr ? " " + tr : "")) + ". Ctrl+Z puts it back"); } catch (e) { toast(e.message); } }

/* ---------- templates: tracker.json templates = [{ name, title, project, priority, who, notes, repeat, refs, subs, midp, route, days }], as the toolbox ---------- */
async function saveTpl(id) { const t = byId(id); if (!t) return; let n = "";
  if (!(await dialog("Save as template", '<div class="field"><span>Template name, like Coordination round</span><input id="tpN" value="' + esc(t.title) + '"></div><p class="muted small">Keeps the title, priority, who, notes, repeat, references and the items (not their dates or status).</p>', "Save", "Cancel", () => { n = $("#tpN").value.trim(); return n ? "" : "Type a name"; }))) return;
  if ((S.TR.templates || []).some(x => String(x.name).toLowerCase() === n.toLowerCase()) && !(await dialog("Replace the template?", "<p>There is a template called <b>" + esc(n) + "</b> already.</p>", "Replace", "Cancel"))) return;
  const tp = { name: n, title: t.title, project: t.project || "", priority: t.priority || "Normal", who: t.who || "", notes: t.notes || "", repeat: t.repeat || "", refs: clone(t.refs || []), subs: (t.subs || []).filter(s => !s.listGone).map(s => ({ title: s.title, who: s.who || "", refs: clone(s.refs || []), dwg: s.dwg || "" })), midp: t.midp ? clone(t.midp) : null, route: clone(t.route || []), days: t.due && t.created ? Math.max(0, Math.round((D8(t.due) - D8(String(t.created).slice(0, 10))) / 864e5)) : 0 };
  let was = null; try { S.TR = await update("tracker.json", d => { d.templates = d.templates || []; const i = d.templates.findIndex(x => String(x.name).toLowerCase() === n.toLowerCase()); was = i >= 0 ? clone(d.templates[i]) : null; if (i >= 0) d.templates[i] = tp; else d.templates.push(tp); d.templates.sort((a, b) => String(a.name).toLowerCase() < String(b.name).toLowerCase() ? -1 : 1); }, { tasks: [] }); index();
    undoable("template " + n, async () => { S.TR = await update("tracker.json", d => { d.templates = d.templates || []; const i = d.templates.findIndex(x => String(x.name).toLowerCase() === n.toLowerCase()); if (was) { if (i >= 0) d.templates[i] = was; else d.templates.push(was); } else if (i >= 0) d.templates.splice(i, 1); }); index(); }); toast("Template saved: " + n + ". New tasks can start from it (From template)"); } catch (e) { toast(e.message); } }
function fromTpl(tp) { const t = { title: tp.title || "", priority: tp.priority || "Normal", who: tp.who || "", notes: tp.notes || "", repeat: tp.repeat || "", refs: clone(tp.refs || []), fromTpl: tp.name,
    subs: (tp.subs || []).map(s => ({ code: "", title: s.title || "", who: s.who || "", due: "", status: "To do", refs: clone(s.refs || []), dwg: s.dwg || "" })) };
  if (tp.project) t.project = tp.project; if (tp.days) t.due = addD(today(), +tp.days); if (tp.midp) t.midp = clone(tp.midp); if (tp.route && tp.route.length) t.route = tp.route.slice(); openTask(null, t); }
$("#tlTpl").onclick = e => { const r = e.currentTarget.getBoundingClientRect(), T = S.TR.templates || [];
  const m = T.map(tp => ({ label: "<b>" + esc(tp.name) + '</b> <span class="muted">' + ((tp.subs || []).length ? plural(tp.subs.length, "item") : "") + (tp.days ? " · " + tp.days + " days" : "") + "</span>", fn: () => fromTpl(tp) }));
  if (!m.length) m.push({ label: '<span class="muted">No templates yet. Right-click a task, Save as template</span>', fn: () => { } });
  else { m.push("-"); T.forEach(tp => m.push({ label: "Delete " + esc(tp.name), fn: async () => { if (!(await dialog("Delete the template?", "<p>" + esc(tp.name) + "</p>", "Delete", "Keep it"))) return; let gone = null, at = 0;
    try { S.TR = await update("tracker.json", d => { const L = d.templates || []; at = L.findIndex(x => x.name === tp.name); if (at < 0) return false; gone = L.splice(at, 1)[0]; }); index(); } catch (er) { toast(er.message); return; } if (!gone) return;
    undoable("delete template " + gone.name, async () => { S.TR = await update("tracker.json", d => { d.templates = d.templates || []; if (d.templates.some(x => x.name === gone.name)) return false; d.templates.splice(Math.min(at, d.templates.length), 0, gone); }); index(); }); toast("Template deleted. Ctrl+Z puts it back"); } })); }
  popMenu(r.left, r.bottom + 4, m); };

/* ---------- copy as email, this week's summary ---------- */
function emailText(t) { const who = t.who || t.waitingOn || "", L = ["Hi" + (who ? " " + who : "") + ",", "", (t.code ? t.code + " - " : "") + t.title], f = [];
  if (t.project) f.push("Project: " + t.project); if (t.due) f.push("Due: " + niceD(t.due)); if (t.priority === "High") f.push("Priority: HIGH"); if (f.length) L.push(f.join("   |   ")); if (t.notes) L.push("", t.notes);
  const I = (t.subs || []).filter(s => !s.listGone); if (I.length) { L.push("", "Checklist:"); I.forEach(x => L.push("  [" + (x.status === "Done" ? "x" : " ") + "] " + (x.code ? x.code + " " : "") + x.title + (x.who ? " (" + x.who + ")" : "") + (x.due ? " - due " + niceD(x.due) : ""))); }
  const R = (t.refs || []).map(r => r.value || r.path || r.text || "").filter(Boolean); if (R.length) { L.push("", "References:"); R.forEach(r => L.push("  - " + r)); }
  L.push("", "Thanks,", (typeof RV !== "undefined" && RV.me) || ""); return { subject: (t.code ? t.code + " " : "") + t.title + (t.due ? " (due " + niceD(t.due) + ")" : ""), body: L.join("\r\n") }; }
function weekly() { const ws = wkStart(today()), we = addD(ws, 6), all = tasks(), dn = all.filter(t => isDone(t) && t.doneOn && t.doneOn >= ws && t.doneOn <= we), op = all.filter(t => !isDone(t) && t.due && t.due <= we), hp = {};
  all.forEach(t => (t.log || []).forEach(l => { if (l.date >= ws && l.date <= we) { const p = t.project || "(no project)"; hp[p] = (hp[p] || 0) + (+l.hours || 0); } }));
  const D = s => { const d = D8(s); return d.getDate() + " " + MON3[d.getMonth()]; }; let s = "Week " + D(ws) + " – " + D(we) + " " + we.slice(0, 4) + (RV.me ? "  (" + RV.me + ")" : "") + "\r\n\r\n";
  s += "DONE (" + dn.length + ")\r\n" + dn.map(t => "  • " + t.title + (t.project ? "  [" + t.project + "]" : "") + "\r\n").join("");
  s += "\r\nSTILL OPEN – due this week or late (" + op.length + ")\r\n" + op.map(t => "  • " + t.title + "  – " + nice(t.due) + (t.project ? "  [" + t.project + "]" : "") + "\r\n").join("");
  const ho = all.filter(t => !isDone(t) && holdOf(t).length); if (ho.length) s += "\r\nON HOLD (" + ho.length + ")\r\n" + ho.map(t => "  • " + t.title + " – waits for " + holdOf(t).map(x => x.code + " " + x.title).join(", ") + (t.holdWhy ? " (" + t.holdWhy + ")" : "") + "\r\n").join("");
  const wt = all.filter(t => !isDone(t) && t.status === "Waiting"); if (wt.length) s += "\r\nWAITING ON OTHERS (" + wt.length + ")\r\n" + wt.map(t => "  • " + t.title + " – " + (t.waitingOn || "?") + (t.due ? ", due " + nice(t.due) : "") + "\r\n").join("");
  const tot = Object.values(hp).reduce((a, b) => a + b, 0); if (tot) s += "\r\nTIME (" + Math.round(tot * 10) / 10 + " h)\r\n" + Object.keys(hp).map(p => "  • " + p + ": " + Math.round(hp[p] * 10) / 10 + " h\r\n").join("");
  return s; }
const copyText = (t, msg) => navigator.clipboard.writeText(t).then(() => toast(msg), () => toast("Couldn't copy"));
$("#tlWeek").onclick = () => copyText(weekly(), "This week's summary is copied. Paste it into an email or Teams");

/* ---------- the right-click task menu (list, board, calendar, map), the toolbox's useful entries ---------- */
async function tkDue(id, v) { const t0 = byId(id); try { await tkEdit(t0.code + " due", [id], (d, T) => { if ((T[id].due || "") === v) return false; T[id].due = v; taskEvent(T[id], "Due: " + (v ? v : "none")); }); renderTask(); toast(t0.code + ": due " + (v ? fmtD(v) : "none") + ". Ctrl+Z puts it back"); } catch (e) { toast(e.message); } }
function taskMenu(id) { const t = byId(id); if (!t) return [];
  const m = [{ head: t.code + "  " + (t.title.length > 40 ? t.title.slice(0, 39) + "…" : t.title) }, { label: "<b>Open</b>", fn: () => openTask(id) },
    t.delegated ? { label: "Delegated to " + esc(t.dwho || t.delegated.to || t.who) + ", show in Delegate", fn: () => tkGo("dele", id) } : { label: "Delegate…", fn: () => { TL.ids = [id]; tlBulk("dele"); } },
    { label: "Planner", fn: () => tkGo("plan", id) }, { label: "Task map", fn: () => tkGo("map", id) }, "-"];
  STATUSES.forEach(s => m.push({ label: esc(s), on: t.status === s, fn: () => setStatus(id, s) }));
  m.push("-", { label: "Due today", fn: () => tkDue(id, today()) }, { label: "Due tomorrow", fn: () => tkDue(id, addD(today(), 1)) }, { label: "Due next Monday", fn: () => tkDue(id, addD(wkStart(today()), 7)) }, { label: "No due date", fn: () => tkDue(id, "") }, "-",
    t.timer ? { label: "Stop timer", fn: () => timerStop(id) } : { label: "Start timer", fn: () => timerStart(id) }, { label: "Add time…", fn: () => addTime(id) }, "-",
    { label: "New task that came up…", fn: () => followUp(id, "from") }, { label: "New task that continues this one…", fn: () => followUp(id, "cont") },
    { label: "Feeds a milestone…" + (t.ms && msById(t.ms) ? ' <span class="muted">' + esc(msById(t.ms).name) + "</span>" : ""), fn: () => { const r = $("#pmenu").getBoundingClientRect(); msMenu(id, r.left, r.top); }, keep: false }, "-",
    { label: "Save as template…", fn: () => saveTpl(id) });
  if (isDone(t)) m.push({ label: "How was it closed?" + (t.close ? ' <span class="muted">' + esc(closeText(t)) + "</span>" : ""), fn: () => coDraw([id]) });
  m.push({ label: "Copy as email", fn: () => { const x = emailText(t); copyText(x.subject + "\r\n\r\n" + x.body, "Copied. Paste it into an email or Teams"); } }, "-", { label: "Duplicate", fn: () => dupTask(id) }, { label: "Delete…", fn: () => delTask(id) });
  return m; }
async function followUp(id, kind) { const t = byId(id); if (!t) return; let title = "";
  const ok = await dialog(kind === "from" ? "Came up while doing " + t.code : "New task that continues " + t.code, '<div class="field"><span>' + (kind === "from" ? "What is the new task?" : "Its title") + '</span><input id="fuT" value="' + (kind === "cont" ? esc(t.title + " (continued)") : "") + '"></div>' + (kind === "from" && !isDone(t) ? '<label class="small"><input type="checkbox" id="fuW"> ' + esc(t.code) + " waits for it (on hold until it is done)</label>" : ""), "Add task", "Cancel", () => { title = $("#fuT").value.trim(); return title ? "" : "Type what the task is"; });
  if (!ok) return; const wait = !!($("#fuW") && $("#fuW").checked); let made, before;
  try { S.TR = await update("tracker.json", d => { const x = blankTask(); x.code = nextCode(d); x.title = title; x.project = t.project || ""; x.refs = clone(t.refs || []); x.groups = (t.groups || []).slice(); x[kind] = t.id; if (kind === "cont") x.who = t.who || "";
      taskEvent(x, (kind === "from" ? "Came up while doing " : "Continues ") + t.code + " (" + t.title + ")"); d.tasks.push(x); made = x; const p = d.tasks.find(y => y.id === t.id); if (p) { before = clone(p); if (kind === "from") taskEvent(p, "Follow-up: " + x.code + " " + x.title); if (wait) { p.after = p.after || []; p.after.push(x.id); p.holdWhy = title; } } }, { tasks: [] }); index();
    undoable("new task " + made.code, async () => { S.TR = await update("tracker.json", d => { d.tasks = d.tasks.filter(y => y.id !== made.id).map(y => before && y.id === before.id ? before : y); }); index(); });
    diary("task", "New task " + made.code + " " + title + (kind === "from" ? " came up while doing " : " continues ") + t.code); TL.cur = made.id; renderTask(); toast(made.code + (kind === "from" ? " came up while doing " : " continues ") + t.code + ". Ctrl+Z takes it away"); openTask(made.id); } catch (e) { toast(e.message); } }
async function dupTask(id) { let made; try { S.TR = await update("tracker.json", d => { const t = d.tasks.find(x => x.id === id); if (!t) return false; const c = clone(t); Object.assign(c, { id: blankTask().id, code: nextCode(d), status: "To do", doneOn: "", log: [], timer: 0, created: today(), delegated: null, dprog: "", dwho: "", folder: "", fnotes: [], events: [], close: null });
      (c.subs || []).forEach((s, i) => { s.code = c.code + "." + (i + 1); s.status = "To do"; delete s.doneOn; }); taskEvent(c, "Copy of " + t.code); d.tasks.push(c); made = c; }, { tasks: [] }); index(); if (!made) return;
    undoable("copy " + made.code, async () => { S.TR = await update("tracker.json", d => { d.tasks = d.tasks.filter(x => x.id !== made.id); }); index(); }); TL.cur = made.id; renderTask(); toast("Copied as " + made.code + ". Ctrl+Z takes it away"); } catch (e) { toast(e.message); } }
async function delTask(id) { const t = byId(id); if (!t) return; if (!(await dialog("Delete " + t.code + "?", "<p>" + esc(t.title) + "</p><p class=\"muted small\">Ctrl+Z puts it back.</p>", "Delete", "Keep it"))) return;
  try { let gone, at; S.TR = await update("tracker.json", d => { at = d.tasks.findIndex(x => x.id === id); if (at < 0) return false; gone = d.tasks.splice(at, 1)[0]; }); index();
    if (gone) undoable("delete " + gone.code, async () => { S.TR = await update("tracker.json", d => { if (!d.tasks.some(x => x.id === gone.id)) d.tasks.splice(Math.min(at, d.tasks.length), 0, gone); }); index(); });
    diary("task", "Deleted " + t.code + " " + t.title); if (TL.cur === id) TL.cur = ""; renderTask(); toast(t.code + " deleted. Ctrl+Z puts it back"); } catch (e) { toast(e.message); } }
const ctxTask = (e, id) => { e.preventDefault(); popMenu(e.clientX, e.clientY, taskMenu(id)); };
$("#board").addEventListener("contextmenu", e => { const c = e.target.closest(".tcard"); if (c) ctxTask(e, c.dataset.id); });
$("#mapIn").addEventListener("contextmenu", e => { const c = e.target.closest(".node"); if (c) { MP.pick = c.dataset.id; mapPickUI(); ctxTask(e, c.dataset.id); } });

/* ---------- milestones: tracker.json miles = [{ id, name, date }], a task feeds one: t.ms (as the toolbox) ---------- */
const msById = id => (S.TR.miles || []).find(m => m.id === id);
const msTasks = m => tasks().filter(t => t.ms === m.id);
function health(t) { const n = count(t), pct = n ? done(t) / n * 100 : 0, left = t.due ? Math.round((D8(t.due) - D8(today())) / 864e5) : null;
  if (isDone(t)) return { c: "ok", txt: "Done" + (t.doneOn ? " " + fmtD(t.doneOn) : "") };
  const txt = left == null ? "No due date" : left > 1 ? left + " days left" : left === 1 ? "1 day left" : left === 0 ? "Due today" : -left + " day" + (left === -1 ? "" : "s") + " late";
  if (left != null && left < 0) return { c: "bad", txt, label: "Late" }; if (holdOf(t).length) return { c: "warn", txt, label: "On hold" };
  if (left != null && left <= 3 && n && pct < 75) return { c: "warn", txt, label: "At risk" }; return { c: left == null ? "none" : "ok", txt }; }
function msRisk(m) { const ts = msTasks(m), md = m.date || "", left = md ? Math.round((D8(md) - D8(today())) / 864e5) : null; let open = 0, bad = 0, risk = 0;
  ts.forEach(t => { if (isDone(t)) return; open++; const h = health(t); if (h.c === "bad") bad++; else if (h.c === "warn") risk++; if (md && t.due && t.due > md) bad++; holdOf(t).forEach(w => { if (isLate(w)) risk++; }); });
  const cd = left == null ? "no date" : left > 1 ? left + " days" : left === 1 ? "tomorrow" : left === 0 ? "today" : -left + " days ago";
  if (!open && ts.length) return { c: "ok", txt: "Ready · " + cd }; if (left != null && left < 0) return { c: "bad", txt: "Passed · " + open + " open" };
  if (bad) return { c: "bad", txt: cd + " · at risk" }; if (risk) return { c: "warn", txt: cd + " · at risk" }; return { c: "ok", txt: cd + " · on track" }; }
function msMenu(id, x, y) { const t = id && byId(id), M = S.TR.miles || [], m = [];
  if (t) m.push({ head: t.code + " feeds which milestone?" });
  M.forEach(ms => m.push({ label: "<b>" + esc(ms.name) + '</b> <span class="muted">' + esc(ms.date ? fmtD(ms.date) : "no date") + " · " + msTasks(ms).length + " tasks</span>", on: !!t && t.ms === ms.id, fn: () => t ? setMs(id, ms.id) : msEdit(ms.id) }));
  if (M.length) m.push("-"); m.push({ label: "New milestone…", fn: () => msNew(id) }); if (t && t.ms) m.push({ label: "Feeds no milestone", fn: () => setMs(id, "") }); popMenu(x, y, m); }
async function setMs(id, ms) { const t0 = byId(id), M = msById(ms); try { await tkEdit(t0.code + " milestone", [id], (d, T) => { if ((T[id].ms || "") === ms) return false; T[id].ms = ms; taskEvent(T[id], ms ? "Feeds milestone " + M.name : "Feeds no milestone"); }); renderTask(); toast(t0.code + (ms ? " feeds " + M.name : " feeds no milestone") + ". Ctrl+Z puts it back"); } catch (e) { toast(e.message); } }
async function msNew(id) { let n = "", dt = "";
  if (!(await dialog("New milestone", '<div class="field"><span>Name, like IFC submission</span><input id="msN"></div><div class="field"><span>Date</span><input type="date" id="msD"></div>', "Add", "Cancel", () => { n = $("#msN").value.trim(); dt = $("#msD").value; return n ? "" : "Type a name"; }))) return;
  const ms = { id: "m" + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), name: n, date: dt };
  try { await tkEdit("milestone " + n, id ? [id] : [], (d, T) => { d.miles = d.miles || []; d.miles.push(ms); if (id && T[id]) { T[id].ms = ms.id; taskEvent(T[id], "Feeds milestone " + n); } }, async () => { S.TR = await update("tracker.json", d => { d.miles = (d.miles || []).filter(x => x.id !== ms.id); }); index(); });
    renderTask(); toast("Milestone " + n + (id ? " fed by " + byId(id).code : "") + ". Ctrl+Z takes it away"); } catch (e) { toast(e.message); } }
async function msEdit(msid) { const M = msById(msid); if (!M) return; const ts = msTasks(M), r = msRisk(M);
  const ok = await dialog("Milestone", '<div class="field"><span>Name</span><input id="msN" value="' + esc(M.name) + '"></div><div class="field"><span>Date</span><input type="date" id="msD" value="' + esc(M.date || "") + '"></div><p class="small ' + (r.c === "ok" ? "ok-t" : r.c === "warn" ? "warn-t" : "bad-t") + '">' + esc(r.txt) + '</p><p class="muted small">' + (ts.length ? "Fed by " + ts.map(t => esc(t.code)).join(", ") : "No task feeds it yet. Right-click a task, Feeds a milestone") + '</p><label class="small"><input type="checkbox" id="msX"> Delete this milestone</label>', "Save", "Cancel"); if (!ok) return;
  const del = $("#msX").checked, n = $("#msN").value.trim() || M.name, dt = $("#msD").value; let was;
  try { await tkEdit((del ? "delete " : "change ") + "milestone " + M.name, ts.map(t => t.id), (d, T) => { const at = (d.miles || []).findIndex(y => y.id === msid), x = d.miles && d.miles[at]; if (!x) return false; was = { m: clone(x), at }; if (del) { d.miles = d.miles.filter(y => y.id !== msid); Object.values(T).forEach(t => { t.ms = ""; taskEvent(t, "Milestone " + M.name + " deleted"); }); } else { x.name = n; x.date = dt; } },
      async () => { S.TR = await update("tracker.json", d => { d.miles = d.miles || []; const i = d.miles.findIndex(y => y.id === was.m.id); if (i >= 0) d.miles[i] = was.m; else d.miles.splice(Math.min(was.at, d.miles.length), 0, was.m); }); index(); }); renderTask(); toast("Milestone " + (del ? "deleted" : "saved") + ". Ctrl+Z puts it back"); } catch (e) { toast(e.message); } }
$("#mapMs").onclick = e => { const r = e.currentTarget.getBoundingClientRect(); msMenu(MP.pick || "", r.left, r.bottom + 4); };

/* progress ring for a map card */
function ring(d, n, c) { const C = 2 * Math.PI * 6, v = n ? d / n : 0; return '<svg class="ring" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" class="rb"/><circle cx="8" cy="8" r="6" class="rf h-' + c + '" data-v="' + v.toFixed(3) + '" data-c="' + C.toFixed(2) + '" stroke-dasharray="' + C.toFixed(2) + " " + C.toFixed(2) + '" stroke-dashoffset="' + (C * (1 - v)).toFixed(2) + '" transform="rotate(-90 8 8)"/></svg>'; }

/* ---------- calendar: tasks on their due day. Drag = move (undo), Ctrl + drag = a copy on that day ---------- */
const CAL = { m: null, open: "", drag: null };
function renderCal() { const L = projTasks(); if (!CAL.m) { const d = new Date(); CAL.m = new Date(d.getFullYear(), d.getMonth(), 1); }
  const y = CAL.m.getFullYear(), mo = CAL.m.getMonth(), first = new Date(y, mo, 1), on = defDays(), wk = weekOrder(on).k, start = new Date(y, mo, 1 - (first.getDay() - wk + 7) % 7), td = today(), days = {};
  L.forEach(t => { if (t.due) (days[t.due] = days[t.due] || []).push(t); });
  $("#calT").textContent = first.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const ev = (t, short) => '<span class="ev' + (isDone(t) ? " done" : isLate(t) ? " late" : t.status === "Doing" ? " doing" : "") + '" data-id="' + esc(t.id) + '" title="' + esc(t.code + " " + t.title + " · " + statusText(t)) + '"><span class="mono">' + esc(t.code) + "</span>" + (short ? "" : " " + esc(t.title)) + "</span>";
  const nd = L.filter(t => !t.due && !isDone(t)); $("#calNd").innerHTML = nd.length ? '<span class="muted small">No due date. Drag onto a day</span>' + nd.slice(0, 40).map(t => ev(t)).join("") : "";
  let h = '<div class="calg">' + [0, 1, 2, 3, 4, 5, 6].map(j => '<div class="calh' + (on[(wk + j) % 7] ? "" : " we") + '">' + DAY3[(wk + j) % 7] + "</div>").join("");
  for (let i = 0; i < 42; i++) { const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), s = iso(d), its = (days[s] || []).sort((a, b) => isDone(a) - isDone(b) || String(a.code).localeCompare(String(b.code))), open = CAL.open === s, busy = its.length > 3 && !open;
    h += '<div class="cday' + (d.getMonth() !== mo ? " oth" : "") + (s === td ? " tdy" : "") + (on[d.getDay()] ? "" : " we") + '" data-day="' + s + '"><div class="cn"><span class="num">' + d.getDate() + "</span>" + (s === td ? '<span class="small">Today</span>' : "") + '<span class="sp"></span>' + (its.length > 3 ? '<button class="lk" data-open="' + s + '">' + (open ? "Less" : "All " + its.length) + "</button>" : "") + '</div><div class="cevs' + (busy ? " busy" : "") + '">' + its.map(t => ev(t, busy)).join("") + "</div></div>"; }
  $("#cal").innerHTML = h + "</div>"; }
$("#tk-cal").addEventListener("click", e => { const b = e.target.closest("[data-mon]"); if (b) { const k = +b.dataset.mon, d = new Date(); CAL.m = k ? new Date(CAL.m.getFullYear(), CAL.m.getMonth() + k, 1) : new Date(d.getFullYear(), d.getMonth(), 1); renderCal(); return; } const o = e.target.closest("[data-open]"); if (o) { CAL.open = CAL.open === o.dataset.open ? "" : o.dataset.open; renderCal(); } });
$("#tk-cal").addEventListener("dblclick", e => { const v = e.target.closest(".ev"); if (v) openTask(v.dataset.id); });
$("#tk-cal").addEventListener("contextmenu", e => { const v = e.target.closest(".ev"); if (v) ctxTask(e, v.dataset.id); });
$("#tk-cal").addEventListener("pointerdown", e => { const v = e.target.closest(".ev"); if (!v || e.button !== 0) return; CAL.drag = { id: v.dataset.id, x: e.clientX, y: e.clientY, g: null, el: v }; });
addEventListener("pointermove", e => { const g = CAL.drag; if (!g) return; if (e.buttons === 0) { calEnd(); return; }
  if (!g.g) { if (Math.abs(e.clientX - g.x) + Math.abs(e.clientY - g.y) < 5) return; g.g = g.el.cloneNode(true); g.g.className += " calghost"; document.body.appendChild(g.g); g.el.classList.add("ghost"); }
  // near the top or bottom edge the page scrolls, so a day below the fold can be reached while dragging
  { const dy = e.clientY > innerHeight - 40 ? 24 : e.clientY < 64 ? -24 : 0; if (dy) { let sc = $("#cal").parentElement; while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; (sc && sc !== document.body ? sc : document.scrollingElement).scrollBy(0, dy); } }
  g.g.style.left = e.clientX + 8 + "px"; g.g.style.top = e.clientY + 8 + "px"; const day = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest(".cday")).find(Boolean);
  $$("#cal .cday.over").forEach(x => { if (x !== day) x.classList.remove("over"); }); if (day) day.classList.add("over"); g.g.classList.toggle("copy", e.ctrlKey); });
function calEnd() { const g = CAL.drag; CAL.drag = null; if (!g) return null; if (g.g) g.g.remove(); g.el.classList.remove("ghost"); $$("#cal .cday.over").forEach(x => x.classList.remove("over")); return g; }
addEventListener("pointerup", e => { const g = calEnd(); if (!g || !g.g) return; const day = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest(".cday")).find(Boolean); if (day) calDrop(g.id, day.dataset.day, e.ctrlKey); });
addEventListener("keydown", e => { if (e.key === "Escape" && CAL.drag) calEnd(); });
async function calDrop(id, day, copy) { const t0 = byId(id); if (!t0 || !day) return;
  if (!copy) { if (t0.due === day) return; try { await tkEdit(t0.code + " moved", [id], (d, T) => { const was = T[id].due; T[id].due = day; taskEvent(T[id], "Due moved: " + (was ? fmtD(was) : "no date") + " to " + fmtD(day) + " (calendar)"); }); renderTask(); toast(t0.code + " moved to " + fmtD(day) + ". Ctrl+Z puts it back"); } catch (er) { toast(er.message); } return; }
  let made; try { S.TR = await update("tracker.json", d => { const t = d.tasks.find(x => x.id === id); if (!t) return false; const c = clone(t); Object.assign(c, { id: blankTask().id, code: nextCode(d), status: "To do", doneOn: "", log: [], timer: 0, created: today(), delegated: null, dprog: "", dwho: "", folder: "", fnotes: [], events: [], close: null, due: day });
      (c.subs || []).forEach((s, i) => { s.code = c.code + "." + (i + 1); s.status = "To do"; s.due = ""; delete s.doneOn; delete s.plan; }); taskEvent(c, "Copied from " + t.code + " (Ctrl + drag on the calendar)"); d.tasks.push(c); made = c; }, { tasks: [] }); index(); if (!made) return;
    undoable("copy " + made.code, async () => { S.TR = await update("tracker.json", d => { d.tasks = d.tasks.filter(x => x.id !== made.id); }); index(); }); renderTask(); toast("Copied: " + made.code + " due " + fmtD(day) + ". Ctrl+Z takes it away"); } catch (er) { toast(er.message); } }

/* ---------- checklist: every item of every open task as a row you can change; filters ---------- */
const CKV = { task: "", s: "todo", who: "", plan: "", q: "", rows: [] };
function renderCk() { const T = projTasks().filter(t => !isDone(t) && count(t)).sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true })), td = today(), ws = wkStart(td), we = addD(ws, 6);
  if (CKV.task && !T.some(t => t.id === CKV.task)) CKV.task = "";
  $("#ckT").innerHTML = '<option value="">All open tasks with items</option>' + T.map(t => '<option value="' + esc(t.id) + '"' + (t.id === CKV.task ? " selected" : "") + ">" + esc(t.code + " " + (t.title.length > 46 ? t.title.slice(0, 45) + "…" : t.title)) + " · " + done(t) + "/" + count(t) + "</option>").join("");
  const ppl = new Set(); T.forEach(t => (t.subs || []).forEach(s => { if (s.who) ppl.add(s.who.trim()); }));
  $("#ckW").innerHTML = '<option value="">Everyone</option><option value="(nobody)"' + (CKV.who === "(nobody)" ? " selected" : "") + ">Nobody yet</option>" + [...ppl].sort().map(p => "<option" + (p === CKV.who ? " selected" : "") + ">" + esc(p) + "</option>").join("");
  $("#ckPpl").innerHTML = optList([...new Set([...peopleAll(), ...ppl])]); $("#ckP").value = CKV.plan; $$("#ckS button").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === CKV.s));
  const ws2 = CKV.q.toLowerCase().split(/\s+/).filter(Boolean), pass = (t, s) => { if (s.listGone) return false; const dn = s.status === "Done";
    if (CKV.s === "todo" && dn) return false; if (CKV.s === "done" && !dn) return false; if (CKV.who === "(nobody)" ? (s.who || "").trim() : CKV.who && (s.who || "").trim() !== CKV.who) return false;
    if (CKV.plan === "today" && s.plan !== td) return false; if (CKV.plan === "week" && !(s.plan && s.plan >= ws && s.plan <= we)) return false; if (CKV.plan === "late" && !(s.plan && s.plan < td && !dn)) return false; if (CKV.plan === "none" && s.plan) return false;
    if (ws2.length) { const h = [s.code, s.title, s.who, subInfo(s), t.code].join(" ").toLowerCase(); if (!ws2.every(w => h.includes(w))) return false; } return true; };
  CKV.rows = []; let h = "";
  for (const t of CKV.task ? T.filter(t => t.id === CKV.task) : T) { const R = (t.subs || []).map((s, i) => ({ s, i })).filter(o => pass(t, o.s)); if (!R.length) continue; const n = count(t), dn = done(t);
    h += '<tr class="sec"><td colspan="8"><span class="tlg"><b>' + esc(t.code) + " " + esc(t.title) + '</b><span class="pbar"><i style="width:' + Math.round(dn / n * 100) + '%"></i></span><span class="num">' + dn + "/" + n + "</span>" + (t.due ? '<span class="muted">due ' + esc(fmtD(t.due)) + "</span>" : "") + "</span></td></tr>";
    for (const { s, i } of R) { const k = CKV.rows.length; CKV.rows.push({ id: t.id, i }); const late = s.status !== "Done" && (s.plan || s.due) && (s.plan || s.due) < td;
      h += '<tr data-k="' + k + '" class="' + (s.status === "Done" ? "is-done" : "") + '"><td class="mono muted">' + esc(t.code) + '</td><td class="mono">' + esc(s.code || "") + '</td><td title="' + esc(s.title || "") + '"><input class="cin" data-f="title" value="' + esc(s.title || "") + '"></td><td class="muted small">' + esc(subInfo(s)) + '</td><td><input class="cin" data-f="who" list="ckPpl" placeholder="who" value="' + esc(s.who || "") + '"></td><td><input class="cin' + (s.due ? "" : " nod") + '" type="date" data-f="due" value="' + esc(s.due || "") + '"></td><td class="' + (late ? "bad-t" : "muted") + '">' + esc(s.plan ? fmtD(s.plan) : "") + '</td><td><select class="cin" data-f="status">' + ["To do", "Doing", "Done"].map(v => "<option" + ((s.status || "To do") === v ? " selected" : "") + ">" + v + "</option>").join("") + "</select></td></tr>"; } }
  $("#ckBody").innerHTML = h || '<tr><td colspan="8" class="empty">' + (T.length ? "No item fits these filters" : "No open task has items yet. Add items in a task") + "</td></tr>";
  $("#ckN").textContent = CKV.rows.length + " item" + (CKV.rows.length === 1 ? "" : "s"); }
$("#ckT").onchange = () => { CKV.task = $("#ckT").value; renderCk(); }; $("#ckW").onchange = () => { CKV.who = $("#ckW").value; renderCk(); }; $("#ckP").onchange = () => { CKV.plan = $("#ckP").value; renderCk(); };
$("#ckQ").oninput = () => { CKV.q = $("#ckQ").value.trim(); renderCk(); }; $("#ckS").onclick = e => { const b = e.target.closest("[data-s]"); if (b) { CKV.s = b.dataset.s; renderCk(); } };
/* a change in a row saves that item only (one undo); the row stays where it is */
$("#ckBody").addEventListener("change", async e => { const f = e.target.dataset.f, tr = e.target.closest("tr[data-k]"); if (!f || !tr) return; const r = CKV.rows[+tr.dataset.k], t0 = byId(r.id), v = f === "title" || f === "who" ? e.target.value.trim() : e.target.value; let code = "";
  try { await tkEdit("item of " + t0.code, [r.id], (d, T) => { const s = (T[r.id].subs || [])[r.i]; if (!s) throw new Error("That item is no longer there"); if ((s[f] || (f === "status" ? "To do" : "")) === v) return false; code = s.code || "";
      s[f] = v; if (f === "status") { if (v === "Done") s.doneOn = s.doneOn || today(); else delete s.doneOn; } taskEvent(T[r.id], "Item " + code + ": " + (f === "status" ? v : f === "who" ? "who " + (v || "nobody") : f === "due" ? "due " + (v || "none") : "renamed")); });
    tr.classList.toggle("is-done", f === "status" && v === "Done"); index(); toast((code || "Item") + " saved. Ctrl+Z puts it back", 2000); } catch (er) { toast(er.message); renderCk(); } });

/* milestone nodes on the map: right of the tasks that feed it, dashed lines into it, coloured by risk. Placed again whenever the lines are drawn */
function msLay() { const inn = $("#mapIn"), seen = new Set(), ids = Object.keys(NP); let h = "", used = [];
  const x = ids.length ? Math.max(...ids.map(id => NP[id].x)) + NW + 64 : 0;
  (S.TR.miles || []).slice().sort((a, b) => String(a.date || "9").localeCompare(String(b.date || "9"))).forEach(m => { const ts = msTasks(m).filter(t => NP[t.id]); if (!ts.length) return; seen.add(m.id);
    let y = Math.max(0, Math.round(ts.reduce((a, t) => a + NP[t.id].y, 0) / ts.length) + NH / 2 - 24); while (used.some(u => Math.abs(u - y) < 60)) y += 60; used.push(y); const r = msRisk(m);
    let el = inn.querySelector('.msnode[data-ms="' + m.id + '"]'); if (!el) { el = document.createElement("div"); el.className = "msnode"; el.dataset.ms = m.id; inn.appendChild(el); }
    el.className = "msnode r-" + r.c; el.style.left = x + "px"; el.style.top = y + "px"; el.title = m.name + (m.date ? ", " + fmtD(m.date) : "") + ": " + r.txt + ". Click to change";
    const html = (r.c === "warn" || r.c === "bad" ? '<i class="ping"></i>' : "") + '<i class="dia"></i><span><b>' + esc(m.name) + '</b><span class="small">' + esc(r.txt) + "</span></span>"; if (el.innerHTML !== html) el.innerHTML = html;
    ts.forEach(t => { const a = outPt(t.id), b = { x, y: y + 24 }; h += '<path class="lk lk-ms r-' + r.c + '" d="' + route(a, b, t.id, "") + '"/>'; }); });
  inn.querySelectorAll(".msnode").forEach(el => { if (!seen.has(el.dataset.ms)) el.remove(); }); return h; }

/* a link line: a curve from the out-port to the in-port; if it would run under another card it bends round it (above, or below when the target is lower) */
function route(a, b, ia, ib) { const dx = Math.max(40, Math.abs(b.x - a.x) / 2), P = t => { const u = 1 - t; return { x: u * u * u * a.x + 3 * u * u * t * (a.x + dx) + 3 * u * t * t * (b.x - dx) + t * t * t * b.x, y: u * u * u * a.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * b.y }; };
  let hit = null; for (const id in NP) { if (id === ia || id === ib) continue; const n = NP[id]; for (let i = 1; i < 20; i++) { const q = P(i / 20); if (q.x > n.x - 4 && q.x < n.x + NW + 4 && q.y > n.y - 4 && q.y < n.y + NH + 4) { hit = n; break; } } if (hit) break; }
  if (!hit) return "M" + a.x + " " + a.y + " C" + (a.x + dx) + " " + a.y + " " + (b.x - dx) + " " + b.y + " " + b.x + " " + b.y;
  const y = b.y > a.y ? hit.y + NH + 24 : hit.y - 24;
  return "M" + a.x + " " + a.y + " C" + (a.x + dx) + " " + y + " " + (b.x - dx) + " " + y + " " + b.x + " " + b.y; }
const msW = () => (S.TR.miles || []).some(m => msTasks(m).some(t => NP[t.id])) ? 232 : 0;

$("#mapTrayB").onclick = () => { const on = !$(".mapw").classList.contains("tray-on"); $(".mapw").classList.toggle("tray-on", on); $("#mapTrayB").setAttribute("aria-pressed", on); };

/* R17: an empty date box shows nothing (not mm/dd/yyyy) until it is clicked */
document.addEventListener("input", e => { const x = e.target; if (x && x.type === "date" && x.classList.contains("cin")) x.classList.toggle("nod", !x.value); }, true);
