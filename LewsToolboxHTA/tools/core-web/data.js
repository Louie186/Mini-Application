/* ---------- the shared data: register (MIDP), tasks, transmittals, delegate, diary ---------- */
const S = { ix: null, pid: "", P: null, TR: null, TM: null, DG: null, DI: null, read: 0 };
const regPath = id => "register/" + id + ".json";

async function loadAll() {
  S.ix = await readJson("register.json", { projects: [], current: "" }); S.ix.projects = S.ix.projects || [];
  const want = (await kvGet("pid")) || S.ix.current;
  S.pid = S.ix.projects.some(p => p.id === want) ? want : (S.ix.projects[0] || {}).id || "";
  S.P = S.pid ? await readJson(regPath(S.pid), null) : null;
  if (S.P) { S.P.drawings = S.P.drawings || {}; S.P.history = S.P.history || []; S.P.changes = S.P.changes || {}; S.P.models = S.P.models || []; }
  S.TR = await readJson("tracker.json", { tasks: [] }); S.TR.tasks = S.TR.tasks || [];
  S.TM = await readJson("transmittals.json", { log: [] }); S.TM.log = S.TM.log || [];
  S.DG = await readJson("delegate.json", { tasks: [] }); S.DG.tasks = S.DG.tasks || [];
  S.DI = await readJson("diary.json", { events: [] }); S.DI.events = S.DI.events || [];
  S.read = Date.now(); index();
}

/* ---------- drawing numbers, the toolbox's way: a trailing revision (T1, P01, C2) is not part of the number ---------- */
function splitNo(a) { const s = String(a || "").trim().replace(/\s+/g, "").replace(/-+$/, ""), p = s.split("-"); let rev = ""; if (p.length >= 4 && /^[A-Z]{1,2}\d{1,3}$/i.test(p[p.length - 1])) rev = p.pop().toUpperCase(); return { base: p.join("-"), key: p.join("-").toUpperCase(), rev }; }
const isDocNo = s => { s = String(s || "").trim().replace(/\.[A-Za-z0-9]{2,4}$/, ""); return !/\s/.test(s) && /\d/.test(s) && (s.match(/[-_]/g) || []).length >= 3; };
const normT = t => (" " + (t || "") + " ").toUpperCase().replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
const isModel = d => /model/i.test(d.cat || "") || /-(M3|BIM|MOD|RVT)-/i.test(d.num || "");
function revCmp(a, b) { a = String(a || "").toUpperCase(); b = String(b || "").toUpperCase(); const ma = /^([A-Z]*)(\d*)$/.exec(a), mb = /^([A-Z]*)(\d*)$/.exec(b); if (ma && mb) { if (ma[1] !== mb[1]) return ma[1] < mb[1] ? -1 : 1; return (+ma[2] || 0) - (+mb[2] || 0); } return a < b ? -1 : a > b ? 1 : 0; }

/* where each drawing appears: tasks, transmittals, delegate, diary */
const X = { tasks: {}, sent: {}, dele: {}, model: {} };
function subKey(s) { const r = (s.refs || []).find(x => x.kind === "drawing"); const n = s.dwg || (r && r.value) || ((/^(\S+)\s+[–-]/.exec(s.title || "") || [])[1]) || ""; return isDocNo(n) ? splitNo(n).key : ""; }
function index() {
  X.tasks = {}; X.sent = {}; X.dele = {}; X.model = {};
  for (const t of S.TR.tasks) (t.subs || []).forEach((s, i) => { const k = subKey(s); if (k) (X.tasks[k] = X.tasks[k] || []).push({ t, s, i }); });
  for (const tr of S.TM.log) for (const it of tr.items || []) { const k = splitNo(it.number).key; if (k) (X.sent[k] = X.sent[k] || []).push({ tr, it }); }
  /* search text of each delegated task, kept out of JSON (it was counted in again on every read and grew without end) */
  for (const d of S.DG.tasks) { delete d.__j; Object.defineProperty(d, "__j", { value: JSON.stringify(d).toUpperCase(), enumerable: false, writable: true, configurable: true }); }
  if (S.P) for (const m of S.P.models) if (m.model) X.model[(m.tower || "").toUpperCase() + "|" + (m.typo || "").toUpperCase()] = m.model;
}
function modelOf(d) { return d.model || (d.typo && d.typo !== "-" ? X.model[(d.tower || "").toUpperCase() + "|" + (d.typo || "").toUpperCase()] : "") || d.impModel || ""; }
/* status for the sphere: issued / in progress / overdue / not started */
function statusOf(k) {
  const td = today(), ts = X.tasks[k] || [], sent = X.sent[k] || [];
  let open = false, late = false;
  for (const { t, s } of ts) { if (t.status === "Done" || s.status === "Done" || s.listGone) continue; open = true; const due = s.due || t.due; if (due && due < td) late = true; }
  if (late) return "bad"; if (open) return "warn"; if (sent.length) return "ok"; return "todo";
}
function drawings() {
  if (!S.P) return [];
  const D = S.P.drawings, pos = {}; (S.P.order || []).forEach((k, i) => pos[k] = i);
  return Object.keys(D).filter(k => D[k].inMidp !== false).sort((a, b) => (pos[a] ?? 1e9) - (pos[b] ?? 1e9) || (a < b ? -1 : 1)).map(k => {
    const d = D[k], st = statusOf(k);
    return { key: k, num: d.num || k, title: d.title || "", cat: d.cat || "(no section)", tower: d.tower || "", typo: d.typo || "", model: modelOf(d), rev: d.rev || "", isModel: isModel(d), st, fresh: !!S.P.changes[k], d };
  });
}

/* ---------- the history of one drawing: no folders, only the record ---------- */
function historyOf(k) {
  const P = S.P, d = P.drawings[k], ev = [];
  if (d.first) ev.push({ at: d.first, c: "--muted", t: "First seen in the register", w: (d.num || k) + (d.rev ? " rev " + d.rev : "") });
  for (const h of P.history || []) {
    const f = esc(h.file || "MIDP");
    if ((h.newList || []).includes(k)) ev.push({ at: h.date, c: "--accent2", t: "Added in the MIDP", w: f });
    if ((h.chgList || []).includes(k)) ev.push({ at: h.date, c: "--warn", t: "MIDP: title changed", w: (h.titles && h.titles[k] ? esc(h.titles[k]) + " &rarr; " : "") + f });
    if ((h.renList || []).includes(k)) ev.push({ at: h.date, c: "--warn", t: "MIDP: renumbered", w: f });
    if ((h.goneList || []).includes(k)) ev.push({ at: h.date, c: "--bad", t: "Removed from the MIDP", w: f });
    if ((h.backList || []).includes(k)) ev.push({ at: h.date, c: "--accent2", t: "Back in the MIDP", w: f });
    if (h.moved && h.moved[k]) ev.push({ at: h.date, c: "--muted", t: "MIDP: row moved, same drawing", w: (h.movedKind === "place" ? "Place in the list " : "Row ") + h.moved[k][0] + " to " + h.moved[k][1] + ". Same number" + ((h.chgList || []).includes(k) ? "" : " and title") + ", so it is kept as the same drawing." });
  }
  if (d.oldTitle && !(P.history || []).some(h => h.titles && h.titles[k])) ev.push({ at: "", c: "--warn", t: "Title before the last change", w: esc(d.oldTitle) });
  for (const { tr, it } of X.sent[k] || []) ev.push({ at: tr.date, c: "--ok", t: "Submitted" + (it.rev ? " rev " + esc(it.rev) : "") + " in " + esc(tr.no), w: ["to " + esc(tr.to || "-"), tr.purpose && esc(tr.purpose), it.types && esc(it.types)].filter(Boolean).join(" &middot; ") });
  for (const { t, s } of X.tasks[k] || []) {
    ev.push({ at: t.created || "", c: "--accent2", t: "In task " + esc(t.code) + ": " + esc(t.title), w: "Item " + esc(s.code || "") + (s.plan ? ", planned for " + niceD(s.plan) : "") + (t.waitingOn ? ", with " + esc(t.waitingOn) : "") });
    if (s.doneOn) ev.push({ at: s.doneOn, c: "--ok", t: "Done in " + esc(t.code), w: esc(s.who || t.who || "") });
  }
  const num = (d.num || k).toUpperCase();
  for (const g of S.DG.tasks) if (g.__j && g.__j.includes(num)) ev.push({ at: g.created || g.date || g.sent || "", c: "--accent2", t: "Delegated" + (g.code ? " in " + esc(g.code) : ""), w: esc([g.title, g.who || g.to].filter(Boolean).join(", ")) });
  for (const e of S.DI.events) if (e.text && String(e.text).toUpperCase().includes(num)) ev.push({ at: e.at, c: "--muted", t: "Diary", w: esc(e.text) });
  return ev.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/* ---------- tasks: the toolbox's tracker.json ---------- */
const STATUSES = ["To do", "Doing", "Waiting", "Done"];
function taskEvent(t, text) { (t.events = t.events || []).push({ at: stamp(), text: text + " (core)" }); }
function nextCode(data) {
  const used = new Set([...data.tasks.map(t => t.code), ...S.DG.tasks.map(t => t.code)].filter(Boolean).map(c => c.toLowerCase()));
  data.seq = data.seq || 0; let c; do { data.seq++; c = "TL-" + String(data.seq).padStart(3, "0"); } while (used.has(c.toLowerCase())); return c;
}
function blankTask() { return { id: "t" + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), code: "", title: "", project: "", due: "", priority: "Normal", status: "To do", waitingOn: "", who: "", notes: "", repeat: "", created: today(), doneOn: "", log: [], timer: 0, subs: [], refs: [], folder: "", fnotes: [] }; }
const tasks = () => S.TR.tasks.filter(t => !t.fromDelegate);
const byId = id => S.TR.tasks.find(t => t.id === id);
/* tasks of the project you are in (or with no project set); all = every project. TK_ALL = the "All projects" switch (kv "tkAll") */
let TK_ALL = false;
const inProj = (t, P = S.P) => !P || !t.project || t.project === P.name;
function projTasks(all = TK_ALL) { return all ? tasks() : tasks().filter(t => inProj(t)); }
/* change one task in tracker.json, fresh from disk */
async function changeTask(id, fn) { const o = await update("tracker.json", d => { const t = (d.tasks || []).find(x => x.id === id); if (!t) throw new Error("That task is no longer in the toolbox's task list."); return fn(t, d); }, { tasks: [] }); S.TR = o; index(); return o; }

/* ---------- diary: one record both apps read ---------- */
async function diary(kind, text) { try { S.DI = await update("diary.json", d => { d.events = d.events || []; d.events.push({ at: stamp(), kind, text: text + " (core)" }); if (d.events.length > 4000) d.events = d.events.slice(-4000); }, { events: [] }); } catch { } }

/* ---------- undo: each step knows how to put itself back ---------- */
const undoStack = [];
function undoable(label, back) { undoStack.push({ label, back }); if (undoStack.length > 50) undoStack.shift(); }
async function undo() {
  const u = undoStack.pop(); if (!u) { toast("Nothing to undo."); return; }
  try { await u.back(); toast("Put back: " + u.label); diary("undo", "Undo: " + u.label); refreshAll(); } catch (e) { toast(e.message); }
}
