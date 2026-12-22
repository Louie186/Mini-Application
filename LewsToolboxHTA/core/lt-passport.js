/* Lew's Toolbox - everything the Toolbox knows about ONE drawing (2026.12.108). Only reads.
   LT.passport("KEO-10100")  -> { no, reg, revs, files, tasks, team, meets, trs, diary, moves, line, holder }
   LT.dwgMatcher("KEO-10100") -> function (text): is this drawing meant here? (the whole number, or its last part when no other drawing has it)
   LT.readTree(folders, { tick, done, stop, skip }) -> reads folders a little at a time, so the window keeps working */
(function (L) {
  var fso = L.fso;
  function U(s) { return L.trim("" + (s == null ? "" : s)).toUpperCase(); }
  function reEsc(s) { return s.replace(/[\\^$.*+?()[\]{}|\/]/g, "\\$&"); }
  function J(n) { return L.readJson(L.dataPath(n), null) || {}; }
  function nameOf(p) { p = "" + p; return p.substring(p.lastIndexOf("\\") + 1); }
  function stemOf(n) { var i = n.lastIndexOf("."); return i > 0 && n.length - i <= 6 ? n.substring(0, i) : n; }
  L.dwgKey = function (s) { s = stemOf(nameOf(L.trim(s))); return U(L.trSplit(s).base); };
  L.dwgMatcher = function (no, R) {
    var k = U(no), re = new RegExp("(^|[^A-Z0-9])" + reEsc(k).replace(/[-_ ]+/g, "[-_ ]") + "(?![0-9A-Z])"), seg = k.split(/[-_ .]+/), last = "", sre = null, i;
    for (i = seg.length - 1; i >= 0 && !last; i--) if (/^\d{4,}$/.test(seg[i])) last = seg[i];
    /* the short number counts only when the register says it belongs to this drawing alone; 4 digits could be a year or a time */
    if (last.length >= 5 && last != k) { try { R = R || L.register(); var h = R && R.find(last); if (h && U(h.number) == k) sre = new RegExp("(^|[^-A-Z0-9_/.])" + last + "(?![-0-9A-Z_/])"); } catch (e) { } }
    return function (t) { t = U(t); return !!t && (re.test(t) || !!(sre && sre.test(t))); };
  };
  L.readTree = function (roots, o) {
    var q = [], out = [], st = { files: 0, dirs: 0, bad: [], stopped: false }, i; for (i = 0; i < roots.length; i++) q.push(roots[i]);
    var cur = null;
    (function step() { var t = L.now();
      while (L.now() - t < 120) {
        if (!cur) { if (!q.length) break; var p = q.shift(), fo = null; try { fo = fso.GetFolder(p); } catch (e) { st.bad.push(p); continue; } st.dirs++; cur = { p: p, fo: fo, en: null }; try { cur.en = new Enumerator(fo.Files); } catch (e1) { } }
        var more = false, c = 0;
        if (cur.en) try { while (!cur.en.atEnd()) { var f = cur.en.item(), n = "" + f.Name; if (!(f.Attributes & 6) && !/^~\$|^thumbs\.db$|^desktop\.ini$|\.tmp$/i.test(n)) { var tm = 0; try { tm = +new Date(f.DateLastModified) || 0; } catch (e2) { } out.push({ p: "" + f.Path, n: n, t: tm, sz: +f.Size || 0 }); st.files++; } cur.en.moveNext(); if (++c % 60 == 0 && L.now() - t > 120) { more = !cur.en.atEnd(); break; } } } catch (e3) { more = false; }
        if (more) break;
        try { for (var s = new Enumerator(cur.fo.SubFolders); !s.atEnd(); s.moveNext()) { var d = s.item(); if (d.Attributes & 2) continue; if (o.skip && L.skipDir("" + d.Path)) continue; q.push("" + d.Path); } } catch (e4) { }
        cur = null;
      }
      if ((cur || q.length) && !(o.stop && o.stop())) { if (o.tick) o.tick(st, cur ? cur.p : q[0]); window.setTimeout(step, 1); return; }
      st.stopped = !!(cur || q.length); o.done(out, st);
    })();
  };
  /* folders read for passports: kept while the Toolbox is open */
  L.passFiles = function (v) { var t; try { t = top; if (v) t.__ltPassFiles = v; return t.__ltPassFiles || null; } catch (e) { if (v) window.__ltPassFiles = v; return window.__ltPassFiles || null; } };
  L.passRoots = function () { var o = [], add = function (p) { if (!p) return; for (var i = 0; i < o.length; i++) { var a = o[i].toLowerCase(), b = p.toLowerCase(); if (b == a || b.indexOf(a + "\\") == 0) return; } o.push(p); }, i, f = J("find.json").roots || [], c = J("passport.json").roots || []; for (i = 0; i < c.length; i++) add(c[i]); for (i = 0; i < f.length; i++) add(f[i]); return o; };

  L.passport = function (q) {
    var R = null, h = null, i, j, k; try { R = L.register(); h = R ? R.find(q) : null; } catch (e) { }
    var no = h ? h.number : L.dwgKey(q), key = U(no), hit = L.dwgMatcher(no, R), info = h ? L.dwgInfo(no) : null;
    var P = { no: no, reg: h && h.inMidp !== undefined ? { title: h.title, rev: h.rev, tower: h.tower, typo: h.typo, model: h.model, cat: h.cat, link: h.link || (info && info.link) || "", inMidp: h.inMidp } : null, sets: [], revs: [], files: [], tasks: [], team: [], meets: [], trs: [], moves: [], line: [], holder: null };
    var RV = {}, rv = function (r) { r = U(r); if (!RV[r]) { RV[r] = { rev: r, midp: false, files: [], sent: [], reply: "" }; P.revs.push(RV[r]); } return RV[r]; };
    var ev = function (at, kind, text, go) { if (at) P.line.push({ at: ("" + at).substring(0, 16), kind: kind, text: text, go: go || null }); };
    if (h && h.rev) rv(h.rev).midp = true;
    var setIds = {}; try { var S = R ? R.sets() : []; for (i = 0; i < S.length; i++) for (j = 0; j < (S[i].keys || []).length; j++) if (U(S[i].keys[j]) == key || (h && S[i].keys[j] == h.key)) { P.sets.push({ id: S[i].id, name: S[i].name }); setIds[S[i].id] = S[i].name; break; } } catch (e2) { }
    var refHit = function (rs) { for (var x = 0; x < (rs || []).length; x++) if (rs[x].kind == "drawing" ? L.dwgKey(rs[x].value || "") == key : hit(rs[x].value) || hit(rs[x].label)) return true; return false; };
    /* your tasks */
    var tr = J("tracker.json"), T = tr.tasks || [];
    for (i = 0; i < T.length; i++) { var t = T[i], how = "", items = []; if (refHit(t.refs)) how = "linked"; else if (hit(t.title) || hit(t.notes)) how = "named";
      for (j = 0; j < (t.subs || []).length; j++) { var s = t.subs[j]; if ((s.dwg && L.dwgKey(s.dwg) == key) || hit(s.title) || refHit(s.refs)) items.push({ title: s.title || s.dwg, done: s.status == "Done" }); }
      if (!how && items.length) how = "in its checklist"; if (!how && t.midp && setIds[t.midp.set]) how = "follows My set " + setIds[t.midp.set]; if (!how) continue;
      P.tasks.push({ id: t.id, code: t.code || "", title: t.title, status: t.status, due: t.due || "", who: t.who || "", wait: t.waitingOn || "", how: how, items: items, direct: how == "linked" || how == "named" || items.length > 0 });
      for (j = 0; j < (t.events || []).length; j++) ev(t.events[j].at, "task", (t.code ? t.code + " " : "") + t.title + ": " + t.events[j].text, ["tracker", "show-task", t.code]); }
    /* the team's */
    var D = J("delegate.json").tasks || [];
    for (i = 0; i < D.length; i++) { var d = D[i], whole = refHit(d.refs) || hit(d.title), list = d.subs && d.subs.length ? d.subs : [d];
      for (j = 0; j < list.length; j++) { var x2 = list[j]; if (!(whole || hit(x2.title) || refHit(x2.refs) || (x2.dwg && L.dwgKey(x2.dwg) == key))) continue;
        P.team.push({ code: x2.code || d.code, task: d.code, title: x2 === d ? d.title : d.title + " \u2013 " + x2.title, who: x2.who || d.who || "", due: x2.due || d.due || "", status: x2.status || d.status || "", out: x2.outAt || "" }); if (x2.outAt) ev(x2.outAt, "people", (x2.who || d.who || "The team") + " sent it back (" + (x2.code || d.code) + ")", ["delegate", "show-task", d.code]); } }
    /* meetings: every line that names it */
    var M = tr.meets || [];
    for (i = 0; i < M.length; i++) { if (M[i].demo) continue; var ls = ("" + (M[i].text || "")).split(/\r?\n/), its = M[i].items || {};
      for (j = 0; j < ls.length; j++) { var lk = L.trim(ls[j].toLowerCase().replace(/\s+/g, " ")), nb = its[lk]; if (!lk) continue; if (!hit(ls[j]) && !(nb && hit(nb.note || nb.notes || ""))) continue;
        P.meets.push({ id: M[i].id, title: M[i].title || "Meeting", date: M[i].date || "", text: L.trim(ls[j]) }); ev(M[i].date, "meet", (M[i].title || "Meeting") + ": " + L.trim(ls[j]), ["tracker", "view", "mt"]); } }
    /* what went out */
    var lg = L.trLoad().log;
    for (i = 0; i < lg.length; i++) { var g = lg[i], one = {}; for (j = 0; j < (g.items || []).length; j++) { var it = g.items[j]; if (L.dwgKey(it.number || "") != key) continue; var r1 = U(it.rev || L.trSplit(stemOf(it.number || "")).rev); if (one[r1]) continue; one[r1] = 1;
        var rp = g.replies && g.replies.length ? g.replies[g.replies.length - 1] : null; P.trs.push({ no: g.no, date: g.date, to: g.to || "", purpose: g.purpose || "", rev: r1, reply: rp ? (rp.code ? rp.code + (rp.note ? " \u2013 " + rp.note : "") : rp.note || "replied") : "", replyAt: rp ? rp.date : "" });
        var v1 = rv(r1); v1.sent.push(g.no); if (rp) v1.reply = rp.code || "replied"; ev(g.date, "tr", "Rev " + (r1 || "-") + " sent to " + (g.to || "?") + " (" + g.no + ")", ["transmittal", "view", "hist"]);
        for (k = 0; k < (g.replies || []).length; k++) ev(g.replies[k].date, "tr", "Reply from " + (g.to || "?") + " on " + g.no + (g.replies[k].code ? ": " + g.replies[k].code : "") + (g.replies[k].note ? " \u2013 " + g.replies[k].note : ""), ["transmittal", "view", "hist"]); } }
    /* files: the folders read for passports, and the folders you watch (known without reading them again) */
    var seen = {}, addF = function (p, tm) { var lp = p.toLowerCase(); if (seen[lp]) return; seen[lp] = 1; var n = nameOf(p), sp = L.trSplit(stemOf(n)); if (U(sp.base) != key && !(hit(sp.base) && L.dwgKey(n).indexOf(key) >= 0)) return; var e = n.lastIndexOf("."), old = /\\_?superseded\\|\\_replaced\\|\\_deleted\\/i.test(p); var fl = { p: p, n: n, dir: p.substring(0, p.lastIndexOf("\\")), ext: e > 0 ? n.substring(e + 1).toLowerCase() : "", rev: U(sp.rev), t: tm || 0, old: old }; P.files.push(fl); rv(fl.rev).files.push(fl); };
    var PF = L.passFiles(), W = L.watchLoad().folders; if (PF) for (i = 0; i < PF.files.length; i++) addF(PF.files[i].p, PF.files[i].t);
    for (i = 0; i < W.length; i++) for (k in W[i].seen || {}) if (W[i].seen.hasOwnProperty(k)) addF(W[i].path + "\\" + k, W[i].seen[k]);
    P.files.sort(function (a, b) { return a.old != b.old ? (a.old ? 1 : -1) : L.revCmp(b.rev, a.rev) || b.t - a.t; });
    /* what the Toolbox did with its files */
    var H = L.histLoad().runs; for (i = 0; i < H.length; i++) if (!H[i].undone) for (j = 0; j < H[i].ops.length; j++) { var o = H[i].ops[j]; if (o[0] == "folder") continue; if (L.dwgKey(o[2]) != key && L.dwgKey(o[1]) != key) continue; var a1 = nameOf(o[1]), b1 = nameOf(o[2]); ev(H[i].at, "file", (o[0] == "copy" ? "Copied " : a1 != b1 ? "Renamed " : "Moved ") + a1 + (a1 != b1 ? " to " + b1 : "") + " (" + H[i].tool + ")", ["history", "search", b1]); }
    var dy = J("diary.json").events || []; for (i = 0; i < dy.length; i++) { var fs = dy[i].files || [], got = hit(dy[i].text); for (j = 0; j < fs.length && !got; j++) got = L.dwgKey(fs[j]) == key; if (got) ev(dy[i].at, dy[i].kind == "note" ? "note" : "file", dy[i].text, ["diary", "search", no]); }
    P.revs.sort(function (a, b) { return L.revCmp(b.rev, a.rev); });
    P.trs.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    P.line.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
    P.tasks.sort(function (a, b) { return (a.status == "Done" ? 1 : 0) - (b.status == "Done" ? 1 : 0); });
    /* who has it now: the team first, then your own task, then whoever got it last and hasn't answered */
    for (i = 0; i < P.team.length && !P.holder; i++) if (P.team[i].status != "Completed" && P.team[i].who) P.holder = { who: P.team[i].who, why: P.team[i].code + (P.team[i].due ? ", due " + L.fmtDate(P.team[i].due) : ""), late: P.team[i].due && P.team[i].due < L.today() };
    for (i = 0; i < P.tasks.length && !P.holder; i++) { var y = P.tasks[i]; if (y.status == "Done" || !y.direct) continue; P.holder = { who: y.status == "Waiting" && y.wait ? y.wait : "You", why: y.code + (y.due ? ", due " + L.fmtDate(y.due) : ""), late: y.due && y.due < L.today() }; }
    if (!P.holder && P.trs.length && !P.trs[0].reply) P.holder = { who: P.trs[0].to || "The receiver", why: "got " + (P.trs[0].rev || "it") + " on " + L.fmtDate(P.trs[0].date) + ", no reply yet" };
    /* anything that doesn't add up */
    P.warn = []; var top0 = P.revs.length ? P.revs[0].rev : "", live = null; for (i = 0; i < P.files.length && !live; i++) if (!P.files[i].old) live = P.files[i];
    if (h && !h.inMidp) P.warn.push("It is in the register but not in the last MIDP."); if (!h) P.warn.push("It is not in the Drawing Register.");
    if (h && h.rev && live && live.rev && L.revCmp(live.rev, h.rev) < 0) P.warn.push("The MIDP says " + h.rev + ", the newest file is " + live.rev + ".");
    if (h && h.rev && live && live.rev && L.revCmp(live.rev, h.rev) > 0) P.warn.push("There is a newer file (" + live.rev + ") than the MIDP says (" + h.rev + ").");
    if (live && live.rev && P.trs.length && L.revCmp(live.rev, P.trs[0].rev) > 0) P.warn.push(live.rev + " has not been sent yet. The last one sent is " + (P.trs[0].rev || "without a revision") + ".");
    P.latest = live && live.rev && L.revCmp(live.rev, top0) >= 0 ? live.rev : top0;
    P.any = !!(h || P.files.length || P.tasks.length || P.team.length || P.meets.length || P.trs.length || P.line.length);
    return P;
  };
  /* the passport as plain text (for an email or Teams) */
  L.passText = function (P) { var a = [P.no + (P.reg && P.reg.title ? " \u2013 " + P.reg.title : "")], i;
    if (P.reg) a.push([P.reg.tower, P.reg.typo, P.reg.model].join("  ")); if (P.latest) a.push("Latest revision: " + P.latest); if (P.holder) a.push("With: " + P.holder.who + " (" + P.holder.why + ")");
    if (P.trs.length) { a.push("", "Sent:"); for (i = 0; i < P.trs.length; i++) a.push("  " + L.fmtDate(P.trs[i].date) + "  " + (P.trs[i].rev || "-") + "  to " + P.trs[i].to + " (" + P.trs[i].no + ")" + (P.trs[i].reply ? ", reply " + P.trs[i].reply : "")); }
    if (P.warn.length) { a.push("", "To look at:"); for (i = 0; i < P.warn.length; i++) a.push("  " + P.warn[i]); }
    return a.join("\r\n"); };
})(LT);
