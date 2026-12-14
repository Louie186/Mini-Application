/* ---------- Task: board, planner, task map, delegate. All in the toolbox's tracker.json ---------- */
const COLS = [["To do", "To do"], ["Doing", "Ongoing"], ["Waiting", "Waiting on someone"], ["Done", "Done"]];
const done = t => (t.subs || []).filter(s => s.status === "Done" && !s.listGone).length, count = t => (t.subs || []).filter(s => !s.listGone).length;
function isLate(t) { return t.status !== "Done" && t.due && t.due < today(); }
function renderBoard() {
  const L = projTasks(), td = today(), other = tasks().length - projTasks(false).length;
  $$("#tkScope button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.a === "1") === TK_ALL));
  $("#tkScopeN").textContent = !TK_ALL && other ? other + " task" + (other > 1 ? "s" : "") + " in other projects" : "";
  $("#nTask").textContent = L.filter(t => t.status !== "Done").length || "";
  $("#board").innerHTML = COLS.map(([k, name]) => {
    let list = L.filter(t => t.status === k);
    if (k === "Done") list = list.sort((a, b) => String(b.doneOn).localeCompare(String(a.doneOn))).slice(0, 30);
    return '<div class="bcol" data-col="' + k + '"><h2>' + name + '<span class="chip">' + L.filter(t => t.status === k).length + "</span></h2>" + list.map((t, i) => {
      const n = count(t), dn = done(t), kids = L.filter(x => x.from === t.id), par = t.from && byId(t.from), who = t.waitingOn || t.who || "me";
      return '<div class="tcard" draggable="true" data-id="' + esc(t.id) + '" style="animation-delay:' + Math.min(i, 12) * 40 + 'ms"><b><span class="mono muted">' + esc(t.code) + "</span> " + esc(t.title) + '</b><div class="meta"><span class="chip">' + esc(who) + "</span>" +
        (t.due ? '<span class="chip' + (isLate(t) ? " bad" : "") + '">due ' + niceD(t.due).slice(0, 6) + (isLate(t) ? ", late" : "") + "</span>" : "") + (n ? '<span class="chip">' + dn + "/" + n + " items</span>" : "") +
        (par ? '<span class="chip">&#8627; ' + esc(par.code) + "</span>" : "") + (kids.length ? '<span class="chip">' + kids.length + " subtask" + (kids.length > 1 ? "s" : "") + "</span>" : "") + ((t.after || []).length ? '<span class="chip">waits for ' + t.after.length + "</span>" : "") +
        "</div>" + (n ? '<div class="bar"><i style="width:' + Math.round(dn / n * 100) + '%"></i></div>' : "") + "</div>";
    }).join("") + '<div class="drop-hint">Drop here</div></div>';
  }).join("");
}
let dragId = null;
$("#tkScope").onclick = e => { const b = e.target.closest("button"); if (!b) return; TK_ALL = b.dataset.a === "1"; kvSet("tkAll", TK_ALL); renderBoard(); };
$("#board").addEventListener("dragstart", e => { const c = e.target.closest(".tcard"); if (!c) return; dragId = c.dataset.id; c.classList.add("ghost"); e.dataTransfer.setData("text/plain", dragId); e.dataTransfer.effectAllowed = "move"; });
$("#board").addEventListener("dragend", () => { $$(".ghost").forEach(x => x.classList.remove("ghost")); $$(".bcol.over").forEach(x => x.classList.remove("over")); });
$("#board").addEventListener("dragover", e => { const col = e.target.closest(".bcol"); if (!col) return; e.preventDefault(); $$(".bcol").forEach(x => x.classList.toggle("over", x === col)); });
$("#board").addEventListener("drop", async e => { const col = e.target.closest(".bcol"); if (!col || !dragId) return; e.preventDefault(); const id = dragId; dragId = null; await setStatus(id, col.dataset.col); });
$("#board").addEventListener("dblclick", e => { const c = e.target.closest(".tcard"); if (c) { PL.id = c.dataset.id; tkTab("plan"); } });
async function setStatus(id, to, quiet) {
  const t0 = byId(id); if (!t0 || t0.status === to) return; const prev = { status: t0.status, doneOn: t0.doneOn || "" };
  try {
    await changeTask(id, t => { t.status = to; t.doneOn = to === "Done" ? today() : ""; taskEvent(t, "Status: " + to); });
    if (!quiet) undoable(t0.code + " back to " + prev.status, () => changeTask(id, t => { t.status = prev.status; t.doneOn = prev.doneOn; taskEvent(t, "Status: " + prev.status + " (undo)"); }));
    renderBoard(); const c = $('.tcard[data-id="' + id + '"]'); if (c) c.classList.add("landed");
    if (!quiet) { toast(t0.code + " moved to " + COLS.find(c => c[0] === to)[1] + ". Ctrl+Z puts it back."); diary("task", t0.code + " " + t0.title + ": " + to); }
  } catch (e) { toast(e.message); }
}

/* ---------- new task from drawings picked in Memory (or empty) ---------- */
async function newTask(its, name) {
  its = (its || []).filter(i => !i.isModel);
  const ok = await dialog("New task", '<div class="field"><span>Task</span><input id="ntT" value="' + esc(name || "") + '"></div><div class="grid2"><div class="field"><span>Due</span><input type="date" id="ntD"></div><div class="field"><span>Who</span><input id="ntW" placeholder="me"></div></div>' +
    (its.length ? '<p class="muted small">' + its.length + " drawing" + (its.length > 1 ? "s" : "") + " become the task's items: " + esc(its.slice(0, 4).map(i => i.num).join(", ")) + (its.length > 4 ? " and " + (its.length - 4) + " more" : "") + ".</p>" : '<p class="muted small">No drawings: add items later, here or in the toolbox.</p>') +
    '<p class="muted small">Saved in the toolbox\'s Tasks too.</p>', "Make task");
  if (!ok) return; const title = $("#ntT").value.trim() || name || "New task", due = $("#ntD").value, who = $("#ntW").value.trim();
  let made = null;
  try {
    S.TR = await update("tracker.json", d => { d.tasks = d.tasks || []; const t = blankTask(); t.code = nextCode(d); t.title = title; t.due = due; t.who = who; t.project = S.P ? S.P.name : "";
      t.subs = its.map((it, i) => ({ code: t.code + "." + (i + 1), title: it.num + " – " + it.title, who: "", due: "", status: "To do", refs: [{ kind: "drawing", value: it.num }], dwg: it.num }));
      taskEvent(t, "Created"); d.tasks.push(t); made = t; }, { tasks: [] });
    index(); undoable("new task " + made.code, () => update("tracker.json", d => { d.tasks = d.tasks.filter(t => t.id !== made.id); }).then(o => { S.TR = o; index(); }));
    diary("task", "New task " + made.code + " " + title + (its.length ? " (" + its.length + " drawings)" : "")); toast(made.code + " made. It is in the toolbox's Tasks too."); go("task"); tkTab("board"); refreshAll();
  } catch (e) { toast(e.message); }
}

/* ---------- planner: one task, many items, weights by typology ---------- */
const PL = { id: "", pick: {}, anchor: -1 };
function planTasks() { return tasks().filter(t => t.status !== "Done" && count(t)); }
/* typology and weights, the toolbox's way (Tasks > Task manager > Weights): t.plan.wt = { by: "typo", base, w: { typology: weight } }, an item's time = base x weight */
function typoOf(s) { const k = subKey(s), d = k && S.P && S.P.drawings[k]; if (d && d.typo && d.typo !== "-") return d.typo; const t = (s.title || "") + " " + (s.grp || "");
  let m = t.match(/(\d)\s*-?\s*(BR|BED|B\/R|BHK)([A-Z](?![A-Za-z]))?/i); if (m) return m[1] + "BR" + (m[3] ? m[3].toUpperCase() : ""); if (/studio/i.test(t)) return "Studio";
  m = t.match(/\b[Tt][Yy][Pp][Ee]\s+([A-Z]?\d[A-Z0-9]{0,3}|[A-Z])\b/); return m ? "Type " + m[1] : "(no typology)"; }
function sugW(k) { const m = /^(\d)BR/.exec(k); return m ? .5 + .5 * m[1] : /studio/i.test(k) ? .75 : 1; }
const sizeM = () => { const z = S.TR.sizes || {}; return z.M != null ? +z.M : 1; };
function wtOf(t) { const w = (t.plan && t.plan.wt) || {}; return { base: w.base != null ? +w.base : sizeM(), w: Object.assign({}, w.w || {}) }; }
const weightOf = (W, k) => W.w[k] != null ? +W.w[k] : sugW(k);
function hoursOf(t, s) { if (s.hrs != null && !isNaN(+s.hrs)) return +s.hrs; const W = wtOf(t); return t.plan && t.plan.wt ? W.base * weightOf(W, typoOf(s)) : sizeM(); }
const daysOn = t => (t.plan && Array.isArray(t.plan.days) && t.plan.days.length === 7) ? t.plan.days : [0, 1, 1, 1, 1, 1, 0];
function workDays(t, from, n) { const out = [], on = daysOn(t), d = D8(from); let k = 0; while (out.length < n && k++ < 400) { if (on[d.getDay()]) out.push(iso(d)); d.setDate(d.getDate() + 1); } return out; }
const shortNo = n => { const p = splitNo(n).base.split("-"); return p.length > 2 ? p[p.length - 1] : String(n || ""); };
const fmtH = h => (Math.round(h * 4) / 4).toString().replace(/\.25$/, "¼").replace(/\.5$/, "½").replace(/\.75$/, "¾") + "h";
function renderPlan() {
  const L = planTasks(); if (!L.length) { $("#plTask").innerHTML = "<option>No open task with items</option>"; $("#plList").innerHTML = ""; $("#plDays").innerHTML = '<p class="muted">Make a task from drawings in Memory first.</p>'; $("#plFinish").innerHTML = ""; $("#wts").innerHTML = ""; return; }
  if (!L.some(t => t.id === PL.id)) PL.id = (L.find(t => t.plan) || L[0]).id;
  const t = byId(PL.id), subs = t.subs || [], start = (t.plan && t.plan.start) || today(), hpd = (t.plan && +t.plan.hpd) || 6, W = wtOf(t);
  $("#plTask").innerHTML = L.map(x => '<option value="' + esc(x.id) + '"' + (x.id === t.id ? " selected" : "") + ">" + esc(x.code + "  " + x.title) + "</option>").join("");
  $("#plStart").value = start; $("#plHpd").value = hpd; $("#plBase").value = W.base; $("#plDue").value = t.due || "";
  const used = [...new Set(subs.map(typoOf))];
  $("#wts").innerHTML = used.map(k => '<label class="wt"><span>' + k + '</span><input type="number" step="0.25" min="0.25" data-w="' + k + '" value="' + weightOf(W, k) + '"><span class="muted">&times;</span></label>').join("");
  const open = subs.map((s, i) => ({ s, i })).filter(o => !o.s.listGone && o.s.status !== "Done");
  const noDay = open.filter(o => !o.s.plan);
  $("#plNo").textContent = noDay.length + " not on a day, " + (subs.length - open.length) + " done";
  $("#plList").innerHTML = noDay.map(o => '<li class="pit' + (PL.pick[o.i] ? " pick" : "") + '" draggable="true" data-i="' + o.i + '"><span class="mono" title="' + esc(o.s.dwg || "") + '">' + esc(shortNo(o.s.dwg || o.s.code)) + "</span><span>" + esc((o.s.title || "").replace(/^\S+\s+–\s+/, "")) + '</span><span class="chip">' + typoOf(o.s) + "</span><b>" + fmtH(hoursOf(t, o.s)) + "</b></li>").join("") || '<li class="muted small" style="padding:10px">Every open item has a day.</li>';
  const lastPlan = open.reduce((m, o) => o.s.plan && o.s.plan > m ? o.s.plan : m, start), span = Math.max(10, workDays(t, start, 60).indexOf(lastPlan) + 3);
  const days = workDays(t, start, Math.min(span, 40)), due = t.due || "";
  $("#plDays").innerHTML = days.map((k, di) => {
    const its = subs.map((s, i) => ({ s, i })).filter(o => o.s.plan === k && !o.s.listGone), h = its.filter(o => o.s.status !== "Done").reduce((a, o) => a + hoursOf(t, o.s), 0), over = h > hpd;
    return '<div class="pday' + (k === due ? " due" : "") + (due && k > due ? " past-due" : "") + '" data-day="' + k + '" style="animation-delay:' + Math.min(di, 15) * 25 + 'ms"><div class="pd-h"><b>' + niceDs(D8(k)) + "</b>" + (k === due ? '<span class="chip warn">due</span>' : "") + '<span class="' + (over ? "bad" : "muted") + ' small">' + fmtH(h) + " / " + fmtH(hpd) + '</span></div><div class="hb"><i style="width:' + Math.min(100, h / hpd * 100) + "%;background:var(" + (over ? "--bad" : "--accent2") + ')"></i></div>' +
      its.map(o => '<div class="pc' + (PL.pick[o.i] ? " pick" : "") + (o.s.status === "Done" ? " is-done" : "") + '" draggable="' + (o.s.status !== "Done") + '" data-i="' + o.i + '" title="' + esc(o.s.title || "") + '"><span class="mono">' + esc(shortNo(o.s.dwg || o.s.code)) + "</span><span class=\"ty\">" + typoOf(o.s) + "</span><b>" + (o.s.status === "Done" ? "&#10003;" : fmtH(hoursOf(t, o.s))) + "</b></div>").join("") + "</div>";
  }).join("");
  // finish date: the last planned day, or an estimate from the hours left
  const total = open.reduce((a, o) => a + hoursOf(t, o.s), 0), need = Math.max(1, Math.ceil(total / hpd - 1e-9));
  const end = noDay.length ? workDays(t, start, need)[need - 1] : open.reduce((m, o) => o.s.plan > m ? o.s.plan : m, "");
  if (!open.length) { $("#plFinish").innerHTML = '<b class="ok">All items done</b>'; return; }
  const late = due && end > due, wd = due ? workDays(t, start, 400).filter(x => x <= due).length : 0, gap = due ? Math.round((D8(due) - D8(end)) / 864e5) : 0;
  $("#plFinish").innerHTML = '<span class="muted small">' + (noDay.length ? "estimate" : "planned") + ", " + fmtH(total) + ' left</span><b class="' + (late ? "bad" : "ok") + '">finishes ' + niceDs(D8(end)) + '</b><span class="small ' + (late ? "bad" : "muted") + '">' + (!due ? "no due date" : late ? -gap + " day" + (gap < -1 ? "s" : "") + " after the due date" + (wd ? ", needs " + fmtH(total / wd) + " a day" : "") : gap ? gap + " day" + (gap > 1 ? "s" : "") + " before the due date" : "on the due date") + "</span>";
}
/* every planner change: one save of the task, with undo */
async function planSave(label, fn) {
  const t0 = byId(PL.id), before = JSON.stringify({ subs: (t0.subs || []).map(s => [s.plan || "", s.hrs]), plan: t0.plan || null });
  try {
    await changeTask(PL.id, t => { t.plan = t.plan || {}; fn(t); });
    undoable(label, () => changeTask(PL.id, t => { const b = JSON.parse(before); (t.subs || []).forEach((s, i) => { const x = b.subs[i]; if (!x) return; if (x[0]) s.plan = x[0]; else delete s.plan; if (x[1] == null) delete s.hrs; else s.hrs = x[1]; }); if (b.plan) t.plan = b.plan; else delete t.plan; }));
    renderPlan();
  } catch (e) { toast(e.message); }
}
$("#plTask").onchange = () => { PL.id = $("#plTask").value; PL.pick = {}; renderPlan(); };
$("#plDist").onclick = () => planSave("shared by weight", t => {
  const hpd = +$("#plHpd").value || 6, start = $("#plStart").value || today(); t.plan.hpd = hpd; t.plan.start = start; const W = wtOf(t); W.base = +$("#plBase").value || sizeM(); t.plan.wt = { by: "typo", base: W.base, w: W.w };
  (t.subs || []).forEach(s => { if (!s.listGone && s.status !== "Done") s.hrs = W.base * weightOf(W, typoOf(s)); });
  const days = workDays(t, start, 400); let di = 0, used = 0;
  (t.subs || []).forEach(s => { if (s.listGone || s.status === "Done") return; const h = hoursOf(t, s); if (used > 0 && used + h > hpd + .01) { di++; used = 0; } s.plan = days[di]; s.hrs = h; used += h; });
  taskEvent(t, "Planner: items shared over the days by weight, " + hpd + "h a day"); toast("Shared by weight, up to " + fmtH(hpd) + " a day. Ctrl+Z puts them back.");
});
$("#plClear").onclick = () => planSave("days cleared", t => { (t.subs || []).forEach(s => { if (s.status !== "Done") delete s.plan; }); taskEvent(t, "Planner: days cleared"); });
$("#plUndo").onclick = () => undo();
for (const id of ["#plStart", "#plHpd", "#plBase"]) $(id).onchange = () => planSave("planner settings", t => { t.plan.start = $("#plStart").value || today(); t.plan.hpd = +$("#plHpd").value || 6; const W = wtOf(t); t.plan.wt = { by: "typo", base: +$("#plBase").value || sizeM(), w: W.w }; });
$("#plDue").onchange = () => planSave("due date", t => { t.due = $("#plDue").value; taskEvent(t, "Due: " + (t.due || "none")); });
$("#wts").addEventListener("change", e => { const k = e.target.dataset.w; if (!k) return; const v = +e.target.value; if (!(v > 0)) return; planSave("weight " + k, t => { const W = wtOf(t); W.w[k] = v; t.plan.wt = { by: "typo", base: W.base, w: W.w }; (t.subs || []).forEach(s => { if (s.status !== "Done" && typoOf(s) === k) s.hrs = W.base * v; }); }); });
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

/* ---------- task map: subtasks that came up while doing a task, and tasks that must finish first ----------
   t.from = the task it came up from (dashed line)   t.after = tasks that must finish first (solid arrow)   positions: tracker.json nodePos, shared with the toolbox's Links view */
let mapPick = "", mDrag = null;
function mapTasks() { const L = tasks(), on = new Set(); L.forEach(t => { if (t.from && byId(t.from)) { on.add(t.id); on.add(t.from); } (t.after || []).forEach(a => { if (byId(a)) { on.add(t.id); on.add(a); } }); }); if ($("#mapAll").checked) L.filter(t => t.status !== "Done").forEach(t => on.add(t.id)); if (mapPick) on.add(mapPick); return L.filter(t => on.has(t.id)); }
/* a task with no saved place goes one column right of the task it came from or waits for */
let LAY = {};
function layout(L) { const ids = new Set(L.map(t => t.id)), dep = {}, rows = {};
  const depth = (t, seen = new Set()) => { if (dep[t.id] != null) return dep[t.id]; if (seen.has(t.id)) return 0; seen.add(t.id); let d = 0; [t.from, ...(t.after || [])].forEach(q => { if (q && ids.has(q)) d = Math.max(d, depth(byId(q), seen) + 1); }); return dep[t.id] = d; };
  LAY = {}; L.forEach(t => { const d = depth(t); rows[d] = (rows[d] || 0) + 1; LAY[t.id] = { x: 30 + d * 320, y: 30 + (rows[d] - 1) * 130 }; }); }
function posOf(t) { const p = (S.TR.nodePos || {})[t.id]; return p ? { x: p[0], y: p[1] } : LAY[t.id]; }
let NP = {};
function renderMap() {
  const m = $("#map"), L = mapTasks(); NP = {}; m.querySelectorAll(".node").forEach(n => n.remove());
  if (!L.length) { $("#mapSvg").innerHTML = ""; $("#mapEmpty").hidden = false; return; } $("#mapEmpty").hidden = true; layout(L);
  L.forEach(t => { NP[t.id] = posOf(t); const n = count(t), pct = n ? Math.round(done(t) / n * 100) : t.status === "Done" ? 100 : 0, el = document.createElement("div");
    el.className = "node st-" + ({ "To do": "todo", Doing: "doing", Waiting: "doing", Done: "done" }[t.status] || "todo") + (mapPick === t.id ? " pick" : ""); el.dataset.id = t.id; el.style.left = NP[t.id].x + "px"; el.style.top = NP[t.id].y + "px";
    el.innerHTML = '<span class="mono muted">' + esc(t.code) + "</span><b>" + esc(t.title) + '</b><div class="meta"><span>' + esc(t.waitingOn || t.who || "me") + "</span><span>" + esc(t.status) + "</span><span>" + (n ? pct + "%" : "") + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div><span class="handle" title="drag onto another task to connect"></span>';
    m.appendChild(el); });
  drawLinks();
}
function links() { const o = []; for (const id in NP) { const t = byId(id); if (t.from && NP[t.from]) o.push({ a: t.from, b: id, k: "from" }); (t.after || []).forEach(a => { if (NP[a]) o.push({ a, b: id, k: "after" }); }); } return o; }
function anchorOf(id, side) { const el = $('.node[data-id="' + id + '"]'); return { x: NP[id].x + (side === "r" ? el.offsetWidth : 0), y: NP[id].y + el.offsetHeight / 2 }; }
function drawLinks(tmp) {
  let h = '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--accent2)"/></marker></defs>';
  links().forEach(l => { const a = anchorOf(l.a, "r"), b = anchorOf(l.b, "l"), mx = (a.x + b.x) / 2;
    h += '<path class="lk lk-' + l.k + '" data-a="' + esc(l.a) + '" data-b="' + esc(l.b) + '" data-k="' + l.k + '" d="M' + a.x + " " + a.y + " C" + mx + " " + a.y + " " + mx + " " + b.y + " " + b.x + " " + b.y + '" marker-end="url(#ar)"/><text x="' + mx + '" y="' + ((a.y + b.y) / 2 - 6) + '" class="lk-t">' + (l.k === "from" ? "came up while doing" : "finish first") + "</text>"; });
  if (tmp) h += '<path class="lk lk-tmp" d="M' + tmp.x1 + " " + tmp.y1 + " L" + tmp.x2 + " " + tmp.y2 + '"/>';
  $("#mapSvg").innerHTML = h;
}
$("#map").addEventListener("pointerdown", e => { const n = e.target.closest(".node"); if (!n) return; const id = n.dataset.id, r = $("#map").getBoundingClientRect();
  if (e.target.classList.contains("handle")) { const c = anchorOf(id, "r"); mDrag = { link: id, x1: c.x, y1: c.y }; }
  else { mDrag = { id, dx: e.clientX - r.left - NP[id].x, dy: e.clientY - r.top - NP[id].y, moved: false }; mapPick = id; $$(".node").forEach(x => x.classList.toggle("pick", x.dataset.id === id)); }
  $("#map").setPointerCapture(e.pointerId); });
$("#map").addEventListener("pointermove", e => { if (!mDrag) return; const r = $("#map").getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (mDrag.link) drawLinks({ x1: mDrag.x1, y1: mDrag.y1, x2: x, y2: y });
  else { mDrag.moved = true; NP[mDrag.id] = { x: Math.max(0, x - mDrag.dx), y: Math.max(0, y - mDrag.dy) }; const el = $('.node[data-id="' + mDrag.id + '"]'); el.style.left = NP[mDrag.id].x + "px"; el.style.top = NP[mDrag.id].y + "px"; drawLinks(); } });
$("#map").addEventListener("pointerup", async e => { const m = mDrag; mDrag = null; if (!m) return;
  if (m.link) { const t = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest(".node")).find(Boolean); drawLinks();
    if (t && t.dataset.id !== m.link) await linkTasks(m.link, t.dataset.id); return; }
  if (m.moved) { const p = NP[m.id]; try { S.TR = await update("tracker.json", d => { d.nodePos = d.nodePos || {}; d.nodePos[m.id] = [Math.round(p.x), Math.round(p.y)]; }); index(); } catch (er) { toast(er.message); } } });
/* would linking b to a make a loop? */
function wouldLoop(a, b) { const seen = new Set(), st = [a]; while (st.length) { const x = st.pop(); if (x === b) return true; if (seen.has(x)) continue; seen.add(x); const t = byId(x); if (!t) continue; if (t.from) st.push(t.from); (t.after || []).forEach(y => st.push(y)); } return false; }
async function linkTasks(a, b) {
  const A = byId(a), B = byId(b); if (wouldLoop(a, b)) { toast("That would make a loop: " + B.code + " already leads to " + A.code + "."); return; }
  const kind = B.from ? "after" : "from";
  try { await changeTask(b, t => { if (kind === "from") t.from = a; else { t.after = t.after || []; if (!t.after.includes(a)) t.after.push(a); } taskEvent(t, kind === "from" ? "Came up while doing " + A.code : "Waits for " + A.code); });
    undoable("link " + A.code + " to " + B.code, () => changeTask(b, t => { if (kind === "from") t.from = ""; else t.after = (t.after || []).filter(x => x !== a); }));
    renderMap(); toast(B.code + (kind === "from" ? " came up while doing " : " waits for ") + A.code + ". Click the line to change or remove it."); } catch (e) { toast(e.message); }
}
$("#mapSvg").addEventListener("click", async e => { const p = e.target.closest("[data-k]"); if (!p) return; const a = p.dataset.a, b = p.dataset.b, k = p.dataset.k, A = byId(a), B = byId(b);
  const ok = await dialog(B.code + " and " + A.code, '<div class="field"><span>How they are linked</span><select id="lkK"><option value="from"' + (k === "from" ? " selected" : "") + ">" + esc(B.code) + " came up while doing " + esc(A.code) + '</option><option value="after"' + (k === "after" ? " selected" : "") + ">" + esc(A.code) + " must finish first</option><option value=\"none\">No link</option></select></div>", "Save");
  if (!ok) return; const v = $("#lkK").value; if (v === k) return; const before = { from: B.from || "", after: (B.after || []).slice() };
  try { await changeTask(b, t => { if (k === "from") t.from = ""; else t.after = (t.after || []).filter(x => x !== a); if (v === "from") t.from = a; if (v === "after") { t.after = t.after || []; t.after.push(a); } taskEvent(t, v === "none" ? "Link to " + A.code + " removed" : "Link to " + A.code + ": " + (v === "from" ? "came up while doing" : "finish first")); });
    undoable("link change", () => changeTask(b, t => { t.from = before.from; t.after = before.after; })); renderMap(); } catch (er) { toast(er.message); } });
$("#mapAdd").onclick = async () => {
  const P0 = mapPick && byId(mapPick); if (!P0) { toast("Click a task in the map first, then add its subtask."); return; }
  const ok = await dialog("Subtask of " + P0.code, '<div class="field"><span>What came up</span><input id="sbT"></div><div class="field"><span>Due</span><input type="date" id="sbD"></div>', "Add subtask"); if (!ok) return;
  const title = $("#sbT").value.trim(); if (!title) return; let made;
  try { S.TR = await update("tracker.json", d => { const t = blankTask(); t.code = nextCode(d); t.title = title; t.due = $("#sbD").value; t.from = P0.id; t.project = P0.project || ""; taskEvent(t, "Created: came up while doing " + P0.code); d.tasks.push(t); made = t;
      const p = (d.nodePos || {})[P0.id] || [NP[P0.id].x, NP[P0.id].y]; let y = p[1]; const taken = Object.values(NP); while (taken.some(q => Math.abs(q.x - (p[0] + 320)) < 230 && Math.abs(q.y - y) < 110)) y += 115; d.nodePos = d.nodePos || {}; d.nodePos[t.id] = [p[0] + 320, y]; });
    index(); undoable("subtask " + made.code, () => update("tracker.json", d => { d.tasks = d.tasks.filter(t => t.id !== made.id); }).then(o => { S.TR = o; index(); }));
    diary("task", "Subtask " + made.code + " " + title + " came up while doing " + P0.code); renderMap(); const el = $('.node[data-id="' + made.id + '"]'); if (el) el.classList.add("landed"); toast(made.code + " added under " + P0.code + ". It is on the board and in the toolbox too."); } catch (e) { toast(e.message); }
};
$("#mapAll").onchange = renderMap;

/* ---------- delegate: whole tasks only ---------- */
const DGL = { pick: {}, anchor: -1, list: [] };
function people() { const s = new Set(); tasks().forEach(t => { if (t.waitingOn) s.add(t.waitingOn); }); S.DG.tasks.forEach(d => { if (d.who) s.add(d.who); }); return [...s].sort(); }
function renderDele() {
  DGL.list = tasks().filter(t => t.status !== "Done");
  $("#dgBody").innerHTML = DGL.list.map((t, i) => { const hrs = (t.subs || []).filter(s => s.status !== "Done" && !s.listGone).reduce((a, s) => a + hoursOf(t, s), 0);
    return '<tr data-i="' + i + '" class="' + (DGL.pick[t.id] ? "pick" : "") + '"><td><span class="mono muted">' + esc(t.code) + "</span> " + esc(t.title) + (t.from && byId(t.from) ? ' <span class="chip">&#8627; ' + esc(byId(t.from).code) + "</span>" : "") + "</td><td>" + count(t) + "</td><td>" + (hrs ? fmtH(hrs) : "") + "</td><td>" + (t.due ? niceD(t.due).slice(0, 6) : "") + "</td><td>" + (t.waitingOn ? esc(t.waitingOn) : '<span class="muted">me</span>') + "</td></tr>"; }).join("") || '<tr><td colspan="5" class="muted">No open tasks.</td></tr>';
  const n = Object.keys(DGL.pick).length; $("#dgN").textContent = n ? n + " task" + (n > 1 ? "s" : "") + " to hand out" : "pick tasks on the left";
  $("#dgPeople").innerHTML = people().map(p => '<option value="' + esc(p) + '">').join("");
  const load = {}; tasks().filter(t => t.status !== "Done" && t.waitingOn).forEach(t => { load[t.waitingOn] = (load[t.waitingOn] || 0) + (t.subs || []).filter(s => s.status !== "Done").reduce((a, s) => a + hoursOf(t, s), 0); });
  const P = Object.keys(load).sort(); $("#team").innerHTML = P.length ? "<h3>With each person now</h3>" + P.map(p => { const h = load[p], c = h > 30 ? "--bad" : h > 24 ? "--warn" : "--ok"; return '<div class="tm"><span>' + esc(p) + '</span><div class="hb"><i style="width:' + Math.min(100, h / 30 * 100) + "%;background:var(" + c + ')"></i></div><span class="small muted">' + fmtH(h) + "</span></div>"; }).join("") : "";
}
$("#dgBody").onclick = e => { const tr = e.target.closest("tr[data-i]"); if (!tr) return; const i = +tr.dataset.i, id = DGL.list[i].id;
  if (e.shiftKey && DGL.anchor >= 0) { for (let k = Math.min(DGL.anchor, i); k <= Math.max(DGL.anchor, i); k++) DGL.pick[DGL.list[k].id] = 1; } else if (e.ctrlKey || e.metaKey) { DGL.pick[id] ? delete DGL.pick[id] : DGL.pick[id] = 1; DGL.anchor = i; } else { DGL.pick = {}; DGL.pick[id] = 1; DGL.anchor = i; } dgPickUI(); };
function dgPickUI() { $$("#dgBody tr[data-i]").forEach(tr => tr.classList.toggle("pick", !!DGL.pick[DGL.list[+tr.dataset.i].id])); const n = Object.keys(DGL.pick).length; $("#dgN").textContent = n ? n + " task" + (n > 1 ? "s" : "") + " to hand out" : "pick tasks on the left"; }
$("#dgGo").onclick = async () => { const ids = Object.keys(DGL.pick), who = $("#dgWho").value.trim(), due = $("#dgDue").value; if (!ids.length) { toast("Pick one or more tasks first."); return; } if (!who) { toast("Type who it goes to."); $("#dgWho").focus(); return; }
  const before = ids.map(id => { const t = byId(id); return { id, status: t.status, waitingOn: t.waitingOn || "", due: t.due || "" }; });
  try { S.TR = await update("tracker.json", d => { ids.forEach(id => { const t = d.tasks.find(x => x.id === id); if (!t) return; t.waitingOn = who; t.status = "Waiting"; if (due) t.due = due; taskEvent(t, "Delegated to " + who + (due ? ", due back " + due : "")); }); }); index();
    undoable("delegated " + ids.length, () => update("tracker.json", d => { before.forEach(b => { const t = d.tasks.find(x => x.id === b.id); if (t) { t.status = b.status; t.waitingOn = b.waitingOn; t.due = b.due; } }); }).then(o => { S.TR = o; index(); }));
    diary("delegate", before.map(b => byId(b.id).code).join(", ") + " delegated to " + who); DGL.pick = {}; renderDele(); renderBoard(); toast(ids.length + " task" + (ids.length > 1 ? "s" : "") + " with " + who + " now. Ctrl+Z puts it back."); } catch (e) { toast(e.message); } };

/* ---------- sub-tabs ---------- */
function tkTab(k) { kvSet("tk", k); $$("#tkTabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === k)); ["board", "plan", "map", "dele"].forEach(x => { const el = $("#tk-" + x); el.hidden = x !== k; if (x === k) { el.classList.remove("in"); void el.offsetWidth; el.classList.add("in"); } }); renderTask(); }
function renderTask() { const k = ($$("#tkTabs button").find(b => b.getAttribute("aria-pressed") === "true") || {}).dataset?.k || "board"; if (k === "board") renderBoard(); if (k === "plan") renderPlan(); if (k === "map") renderMap(); if (k === "dele") renderDele(); }
$("#tkTabs").onclick = e => { const b = e.target.closest("button"); if (b) tkTab(b.dataset.k); };
