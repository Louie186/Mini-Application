/* Lew's Toolbox - Morning brief + suggestions (2026.12.110). Only reads what the tabs saved on this PC; nothing is sent anywhere.
   LT.brief()                      -> { first, late, today, chase, changed, soon, issue }
   LT.guess("project", { title })  -> { v, n, of } or null       (also "who" { title, project }, "to" { project }, "folder" {})
   LT.suggestUnder(boxId, fn)      -> shows "Usually ..." under a box; a click fills it in, it never fills by itself */
(function (L) {
  function J(n) { return L.readJson(L.dataPath(n), null) || {}; }
  function U(s) { return L.trim("" + (s == null ? "" : s)).toUpperCase(); }
  function days(a, b) { var x = L.parseIso(("" + a).substring(0, 10)), y = L.parseIso(("" + b).substring(0, 10)); return x && y ? Math.round((y - x) / 864e5) : 0; }
  function pl(n, w) { return n + " " + w + (n == 1 ? "" : "s"); }
  L.briefOn = function () { return L.settings().suggest !== false; };

  L.brief = function () { var CH = {};
    var td = L.today(), tr = J("tracker.json"), T = tr.tasks || [], dj = J("delegate.json"), D = dj.tasks || [], i, j, B = { first: [], late: 0, today: 0, soon: [], chase: [], changed: [], nChg: 0, open: 0 };
    var add = function (s, text, why, go, lv) { B.first.push({ s: s, text: text, why: why, go: go, lv: lv || "" }); };
    var open = [];
    for (i = 0; i < T.length; i++) { var t = T[i]; if (t.status == "Done" || t.delegated) continue; open.push(t); B.open++; var s = 0, w = [], lv = "", n = t.due ? days(td, t.due) : null, st = L.stuckDays(t);
      if (n != null && n < 0) { B.late++; s += 70 + Math.min(30, -n * 2); w.push(pl(-n, "day") + " late"); lv = "bad"; } else if (n === 0) { B.today++; s += 65; w.push("due today"); lv = "warn"; } else if (n === 1) { s += 35; w.push("due tomorrow"); } else if (n != null && n <= 5) B.soon.push({ code: t.code, title: t.title, due: t.due });
      if (t.priority == "High") { s += 28; w.push("high priority"); } if (t.released) { s += 40; w.push("it can go on now, " + (t.released.by || "the task before it") + " is done"); } if (t.status == "Doing" && s) { s += 12; w.push("already started"); }
      if (st && t.status != "Waiting") { s += 18; w.push("no change for " + pl(st, "day")); } if (t.status == "Waiting") { s -= 25; if (s > 0) w.push("waiting on " + (t.waitingOn || "someone")); if (st && t.waitingOn) chase(t.waitingOn, t.code, "waiting " + pl(st, "day"), st); }
      if (s >= 28) add(s, (t.code ? t.code + "  " : "") + t.title, w.join(", "), ["tracker", "show-task", t.code], lv); }
    /* who to chase: late work first, then what went out and got no answer */
    function chase(who, what, why, n) { who = L.trim(who || ""); if (!who) return; var k = who.toLowerCase(), c = CH[k]; if (!c) { c = CH[k] = { who: who, items: [], n: 0 }; B.chase.push(c); } c.items.push({ what: what, why: why, days: n }); if (n > c.n) c.n = n; }
    for (i = 0; i < D.length; i++) { var d = D[i], ls = d.subs && d.subs.length ? d.subs : [d], back = 0; for (j = 0; j < ls.length; j++) { var x = ls[j], du = x.due || d.due; if (x.status == "Completed") continue; if (x.outAt || (x.outputs && x.outputs.length)) { back++; continue; } if (du && du < td) chase(x.who || d.who, (x.code || d.code) + " " + x.title, pl(days(du, td), "day") + " late", days(du, td)); }
      if (back) add(58, (d.code ? d.code + "  " : "") + d.title, pl(back, "item") + " came back from " + (d.who || "the team") + ", check it", ["delegate", "show-task", d.code], "ok"); }
    var lg = (J("transmittals.json").log || []), lim = +(L.settings().replyDays || 7);
    for (i = Math.max(0, lg.length - 60); i < lg.length; i++) { var g = lg[i], last = g.replies && g.replies.length ? g.replies[g.replies.length - 1] : null, a = days(g.date, td); if (!last && /comment|review|approval|action/i.test(g.purpose || "") && a >= lim && a <= 60) chase(g.to, g.no, "no reply for " + pl(a, "day"), a); if (last && /^[CD]$/.test(last.code || "") && days(last.date, td) <= 14) add(50, g.no + "  came back " + (last.code == "C" ? "to revise and send again" : "rejected"), (g.to || "") + (last.note ? ": " + last.note : ""), ["transmittal", "view", "hist"], "bad"); }
    B.chase.sort(function (p, q) { return q.n - p.n; });
    /* files that turned up in the folders you watch and that you haven't marked as seen */
    var W = L.watchLoad().folders, seen = 0, M = []; for (i = 0; i < W.length; i++) { var pd = W[i].pending || [], f = { i: i, name: W[i].name, path: W[i].path, add: 0, chg: 0, rem: 0, files: [], gone: !!W[i].missing }; for (j = 0; j < pd.length; j++) { var p = pd[j]; if (p.kind == "new") f.add++; else if (p.kind == "deleted") f.rem++; else f.chg++; B.nChg++; if (f.files.length < 6) f.files.push({ n: p.rel.split("\\").pop(), k: p.kind, p: p.path, t: p.time }); if (p.kind != "deleted" && seen < 200 && L.dwgKey) { seen++; M.push(L.dwgKey(p.rel)); } } if (pd.length || f.gone) B.changed.push(f); }
    /* a changed file whose drawing is in one of your open tasks */
    if (M.length && L.dwgMatcher) { var R = null, H = {}, MM = {}; try { R = L.register(); } catch (e) { } for (j = 0; j < M.length; j++) if (!MM[M[j]] && /\d{3}/.test(M[j])) { MM[M[j]] = 1; var hit = L.dwgMatcher(M[j], R); for (i = 0; i < open.length; i++) { var o = open[i], txt = o.title + "\n" + (o.notes || ""), q; for (q = 0; q < (o.subs || []).length; q++) if (o.subs[q].status != "Done") txt += "\n" + (o.subs[q].title || "") + "\n" + (o.subs[q].dwg || ""); for (q = 0; q < (o.refs || []).length; q++) if (o.refs[q].kind == "drawing") txt += "\n" + o.refs[q].value; if (hit(txt)) (H[o.code] = H[o.code] || []).push(M[j]); } }
      for (i = 0; i < open.length; i++) { var hh = H[open[i].code]; if (hh) add(48, open[i].code + "  " + open[i].title, "new file for " + hh.slice(0, 2).join(", ") + (hh.length > 2 ? " and " + (hh.length - 2) + " more" : ""), ["passport", "open", hh[0]], "ok"); } }
    /* an issue you left half way */
    var is = J("issue.json"), dn = is.done || {}, k2 = 0; for (var k in dn) if (dn.hasOwnProperty(k) && dn[k] && dn[k] != "-") k2++; if (k2 && !is.over && is.from && !dn.tasks) add(45, "Issue Day: " + is.from.split("\\").pop(), "step " + ((is.step || 0) + 1) + " of 6, not finished", ["issue", "", ""], "warn");
    B.first.sort(function (p, q) { return q.s - p.s; }); var one = {}, O = []; for (i = 0; i < B.first.length; i++) { var y = B.first[i]; if (one[y.text]) { one[y.text].why += ", " + y.why; continue; } one[y.text] = y; O.push(y); } B.more = Math.max(0, O.length - 5); B.first = O.slice(0, 5);
    B.soon.sort(function (p, q) { return p.due < q.due ? -1 : 1; }); return B; };
  L.briefText = function (B) { var a = ["My day, " + L.fmtDate(L.today()), "", "Do first:"], i, j; for (i = 0; i < B.first.length; i++) a.push((i + 1) + ". " + B.first[i].text + " (" + B.first[i].why + ")"); if (!B.first.length) a.push("Nothing urgent.");
    if (B.chase.length) { a.push("", "Chase:"); for (i = 0; i < B.chase.length; i++) { var x = []; for (j = 0; j < B.chase[i].items.length; j++) x.push(B.chase[i].items[j].what + " (" + B.chase[i].items[j].why + ")"); a.push("- " + B.chase[i].who + ": " + x.join("; ")); } } return a.join("\r\n"); };

  /* ---------- suggestions: what you picked most times before ---------- */
  function words(s) { var a = ("" + (s || "")).toLowerCase().split(/[^a-z0-9\u00c0-\u024f]+/), o = [], S = " with from this that then the and for new task drawings drawing check update send make issue "; for (var i = 0; i < a.length; i++) if (a[i].length >= 3 && !/^\d+$/.test(a[i]) && S.indexOf(" " + a[i] + " ") < 0) o.push(a[i]); return o; }
  /* rows = [{ v: the answer, t: its text }], newest last. The answer needs 3 earlier cases that look like this one, and at least 70% of them */
  function vote(rows, text) { var W = words(text), n = {}, of = 0, best = null, i, j, k; if (!W.length) return null; for (i = Math.max(0, rows.length - 600); i < rows.length; i++) { if (!rows[i].v) continue; var R = " " + words(rows[i].t).join(" ") + " ", h = 0; for (j = 0; j < W.length; j++) if (R.indexOf(" " + W[j] + " ") >= 0) h++; if (!h || h * 3 < W.length) continue; k = L.trim(rows[i].v); n[k] = (n[k] || 0) + 1; of++; } for (k in n) if (n.hasOwnProperty(k) && (!best || n[k] > n[best])) best = k; return best && n[best] >= 3 && n[best] / of >= .7 ? { v: best, n: n[best], of: of } : null; }
  function most(L0) { var n = {}, b = null, k, i; for (i = 0; i < L0.length; i++) if (L0[i]) n[L0[i]] = (n[L0[i]] || 0) + 1; for (k in n) if (n.hasOwnProperty(k) && (!b || n[k] > n[b])) b = k; return b && n[b] >= 3 && n[b] / L0.length >= .5 ? { v: b, n: n[b], of: L0.length } : null; }
  L.guess = function (what, o) { if (!L.briefOn()) return null; var r = [], i, j; o = o || {};
    try {
      if (what == "project") { var T = J("tracker.json").tasks || [], D = J("delegate.json").tasks || []; for (i = 0; i < T.length; i++) r.push({ v: T[i].project, t: T[i].title }); for (i = 0; i < D.length; i++) r.push({ v: D[i].project, t: D[i].title }); return vote(r, o.title); }
      if (what == "who") { var E = J("delegate.json").tasks || []; for (i = 0; i < E.length; i++) { r.push({ v: E[i].who, t: E[i].title }); for (j = 0; j < (E[i].subs || []).length; j++) r.push({ v: E[i].subs[j].who || E[i].who, t: E[i].subs[j].title }); } return vote(r, o.title); }
      if (what == "to") { var G = J("transmittals.json").log || []; for (i = Math.max(0, G.length - 20); i < G.length; i++) if (!o.project || U(G[i].project) == U(o.project)) r.push(G[i].to); return most(r); }
      if (what == "folder") { var H = L.histLoad().runs; for (i = 0; i < H.length; i++) { if (H[i].undone || !H[i].ops.length || !/^(Issue Day|Sort & copy)$/.test(H[i].tool)) continue; for (j = 0; j < H[i].ops.length; j++) if (H[i].ops[j][0] == "copy") { var p = H[i].ops[j][2]; p = p.substring(0, p.lastIndexOf("\\")).replace(/\\\d{4}-\d\d-\d\d$/, ""); r.push(p); break; } } r = r.slice(-12); return most(r); }
    } catch (e) { } return null; };
  L.suggestUnder = function (id, fn, src) { var b = L.$(id), s = document.createElement("div"), tm = null; s.className = "sugg"; s.style.display = "none"; b.parentNode.appendChild(s);
    var show = function () { var g = L.trim(b.value) ? null : fn(); s.innerHTML = g ? 'Usually <b>' + L.esc(g.v) + "</b>" : ""; s.style.display = g ? "" : "none"; s.title = g ? "You picked this " + g.n + " of " + g.of + " times for something like it. Click = fill it in" : ""; s.__v = g ? g.v : ""; };
    s.onclick = function () { b.value = s.__v; s.style.display = "none"; try { if (b.onchange) b.onchange(); } catch (e) { } };
    var later = function () { window.clearTimeout(tm); tm = window.setTimeout(show, 350); }; for (var i = 0; i < src.length; i++) { var e0 = L.$(src[i]); if (e0 && e0.addEventListener) { e0.addEventListener("keyup", later, false); e0.addEventListener("change", later, false); e0.addEventListener("focus", later, false); } } b.addEventListener("keyup", later, false); return show; };
})(LT);
