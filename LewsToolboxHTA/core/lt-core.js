/* ================================================================
   Lew's Toolbox (HTA) - shared core, loaded by the main window and by every tab page.
   Plain JavaScript (ES5) so it runs in Windows' built-in HTA engine, like QuickLaunch.
   Gives:  LT.fso / LT.wsh, safe text + JSON saving, settings, data folder, themes, small helpers.
   ================================================================ */
var LT = (function () {
  var L = {};
  var fso = new ActiveXObject("Scripting.FileSystemObject");
  var wsh = new ActiveXObject("WScript.Shell");
  L.fso = fso; L.wsh = wsh;
  L.shell = function () { return new ActiveXObject("Shell.Application"); };
  var J = window.JSON;

  /* ---------- where things are ---------- */
  function pathFromUrl(href) {
    var h = decodeURIComponent(href.replace(/[?#].*$/, "").replace(/^file:/i, ""));
    if (/^\/\/\//.test(h)) h = h.substring(3); else if (/^\/\//.test(h)) h = "\\\\" + h.substring(2);
    return h.replace(/\//g, "\\");
  }
  L.pathFromUrl = pathFromUrl;
  /* the folder that holds LewsToolbox.hta (tab pages live in its "tabs" subfolder) */
  L.appDir = function () {
    var p = pathFromUrl(location.href), d = p.substring(0, p.lastIndexOf("\\"));
    if (/\\tabs\\parts$/i.test(d)) d = d.substring(0, d.lastIndexOf("\\"));   // a page inside a tab (tabs\\parts)
    if (/\\(tabs|core)$/i.test(d)) d = d.substring(0, d.lastIndexOf("\\"));
    return d;
  };
  L.env = function (s) { return wsh.ExpandEnvironmentStrings(s); };
  /* Safe Edition: the Toolbox runs no command-line tools, no scripts and no hidden programs. Zips are made by you (Explorer: Send to > Compressed folder) */
  L.settingsFile = function () { return L.env("%APPDATA%") + "\\LewsToolbox\\settings-hta.json"; };

  /* ---------- files ---------- */
  L.mkdirs = function (p) {
    if (!p || fso.FolderExists(p)) return;
    var parent = fso.GetParentFolderName(p);
    if (parent && !fso.FolderExists(parent)) L.mkdirs(parent);
    fso.CreateFolder(p);
  };
  /* Unicode text through the File System Object - works on every Windows PC
     (some work PCs block "ADODB.Stream", as QuickLaunch found out) */
  L.writeText = function (p, t) { L.mkdirs(fso.GetParentFolderName(p)); var f = fso.CreateTextFile(p, true, true); f.Write(t); f.Close(); };
  function looksText(t) { var n = Math.min(t.length, 400), ok = 0; for (var i = 0; i < n; i++) { var c = t.charCodeAt(i); if (c == 9 || c == 10 || c == 13 || (c >= 32 && c < 0x3000)) ok++; } return !n || ok >= n * 0.9; }
  L.readText = function (p) {
    var f = fso.OpenTextFile(p, 1, false, -1), t = f.AtEndOfStream ? "" : f.ReadAll(); f.Close();
    if (looksText(t)) return t.replace(/^﻿/, "");
    try { var s = new ActiveXObject("ADODB.Stream"); s.Type = 2; s.Charset = "utf-8"; s.Open(); s.LoadFromFile(p); var u = s.ReadText(); s.Close(); return u.replace(/^﻿/, ""); } catch (e) { }
    f = fso.OpenTextFile(p, 1, false, 0); t = f.AtEndOfStream ? "" : f.ReadAll(); f.Close();
    return utf8Decode(t.replace(/^ï»¿/, ""));
  };
  /* text read as ANSI that is really UTF-8 (e.g. a file from the web app) */
  function utf8Decode(s) { try { return /[Â-ô][\u0080-¿]/.test(s) ? decodeURIComponent(escape(s)) : s; } catch (e) { return s; } }
  /* UTF-8 text (for HTML files and CSV for Excel) - ADODB if allowed, otherwise ANSI */
  L.writeUtf8 = function (p, t, bom) {
    L.mkdirs(fso.GetParentFolderName(p));
    try {
      var s = new ActiveXObject("ADODB.Stream"); s.Type = 2; s.Charset = "utf-8"; s.Open(); s.WriteText(t);
      if (!bom) { s.Position = 3; var b = new ActiveXObject("ADODB.Stream"); b.Type = 1; b.Open(); s.CopyTo(b); b.SaveToFile(p, 2); b.Close(); s.Close(); }
      else { s.SaveToFile(p, 2); s.Close(); }
      return true;
    } catch (e) { }
    var f = fso.CreateTextFile(p, true, true); f.Write(t); f.Close();     // Unicode still keeps every letter
    return false;
  };
  /* every object read from a file remembers the text it came from (hidden, never saved): L.saveJson compares it with the disk */
  function setBase(o, p, t) { try { if (o && typeof o == "object") Object.defineProperty(o, "__lt", { value: { p: ("" + p).toLowerCase(), t: t }, enumerable: false, configurable: true, writable: true }); } catch (e) { } return o; }
  function baseOf(o, p) { var b = o && typeof o == "object" ? o.__lt : null; return b && b.p == ("" + p).toLowerCase() ? b.t : null; }
  /* for a list that starts empty because its file isn't there (or couldn't be read): never saved over what turns up on the disk */
  L.track = function (o, p) { if (baseOf(o, p) == null) setBase(o, p, ""); return o; };
  function sigOf(p) { try { var f = fso.GetFile(p); return (+new Date(f.DateLastModified)) + "|" + f.Size; } catch (e) { return ""; } }
  function memo() { try { return top.__ltBad = top.__ltBad || {}; } catch (e) { return L._bad = L._bad || {}; } }
  function stampT() { var d = new Date(); return L.today() + " " + L.pad(d.getHours()) + L.pad(d.getMinutes()) + L.pad(d.getSeconds()); }
  function parses(p) { try { var t = L.readText(p), o = J.parse(t); return o && typeof o == "object" ? t : null; } catch (e) { return null; } }
  /* a damaged file is copied to one side (once), so nothing is lost for good */
  function setAside(p) { var k = p.toLowerCase(), m = memo(), sg = sigOf(p); if (m[k] && m[k].sg == sg) return m[k].to;
    var to = p + ".damaged-" + stampT(); try { fso.CopyFile(p, to, true); } catch (e) { to = ""; } m[k] = { sg: sg, to: to }; return to; }
  /* the newest good copy of a data file: the last save, the earlier saves, then the daily backups */
  function goodCopy(p) {
    var c = [], i, a, nm = fso.GetFileName(p), dd = p.toLowerCase() == L.settingsFile().toLowerCase() ? "" : L.dataDir(), rel = dd && p.toLowerCase().indexOf(dd.toLowerCase() + "\\") == 0 ? p.substring(dd.length + 1) : "";
    c.push(p + ".backup"); if (rel) { a = L.saves(nm.replace(/\.json$/i, "")); for (i = 0; i < a.length; i++) c.push(a[i].path); a = L.backups(); for (i = 0; i < a.length; i++) c.push(a[i].path + "\\" + rel); }
    for (i = 0; i < c.length; i++) if (fso.FileExists(c[i])) { var t = parses(c[i]); if (t != null) { var d = null; try { d = new Date(+new Date(fso.GetFile(c[i]).DateLastModified)); } catch (e) { } return { path: c[i], text: t, when: d ? L.fmtDate(L.iso(d)) + " " + L.pad(d.getHours()) + ":" + L.pad(d.getMinutes()) : "" }; } }
    return null; }
  L.readJson = function (p, dflt) {
    var t, i, bad = false; try { if (!fso.FileExists(p)) return dflt; } catch (e) { return dflt; }
    for (i = 0; i < 3; i++) { bad = false; try { t = L.readText(p); } catch (e1) { if (!L.web && !memo()["r|" + p.toLowerCase()]) { memo()["r|" + p.toLowerCase()] = 1; alert("This file can't be read just now (is it open somewhere else?):\n" + p + "\n\nIts list may look empty. Nothing in it is lost - close and open this tab to try again."); } return dflt; }
      try { return setBase(J.parse(t), p, t); } catch (e2) { bad = true; } }   /* read again: the other window may be saving it this very moment */
    if (bad) { var k = p.toLowerCase(), was = memo()[k], sg = sigOf(p); if (was && was.sg == sg) return dflt;
      var to = setAside(p), g = null; try { g = goodCopy(p); } catch (e3) { }
      if (!g) { alert("This saved file is damaged and there is no good copy of it:\n" + p + "\n\nIts list starts empty." + (to ? " The damaged file is kept here:\n" + to : "")); return dflt; }
      if (confirm("This saved file is damaged:\n" + p + "\n\nThe newest good copy is from " + g.when + ":\n" + g.path + "\n\nOK = use that copy\nCancel = start with an empty list" + (to ? "\n\nEither way the damaged file is kept:\n" + to : ""))) {
        try { L.writeText(p, g.text); } catch (e4) { } return setBase(J.parse(g.text), p, g.text); } }
    return dflt;
  };

  /* ---------- two windows, one data folder (2026.12.96) ----------
     Edge and the HTA (or two tabs) can hold the same list. L.merge(base, disk, mine): what the other window changed since this one last read the file
     goes into "mine" (in place, so open forms keep pointing at the same task). Only a part changed in BOTH windows is asked about.
     Items in a list are matched by id, then code, then title / name / path. */
  var LISTS = /\\(tracker|delegate)\.json$/i, SHARED = /^(tasks|meets|templates|groups|miles|planDays|issued|imports|project|noReplyDays|seq|_core)$/;   /* the rest at the top of these two files is how this window looks (open view, widths...) */
  var NEWER = /^(updated|at|seq|n|seen|inSeen|doneOn|timer)$/;   /* time stamps and counters: the later one, no question */
  var WORDS = { due: "Due date", who: "Who", title: "Title", status: "Status", notes: "Notes", priority: "Priority", project: "Project", plan: "Planned day", waitingOn: "Waiting on", text: "Text", name: "Name" };
  function isArr(x) { return Object.prototype.toString.call(x) == "[object Array]"; }
  function isObj(x) { return !!x && typeof x == "object" && !isArr(x); }
  /* a blank filled in when a page opens (who: "", refs: [], timer: 0) is not a change */
  function nil(x) { var k; if (x == null || x === "" || x === 0 || x === false) return true; if (typeof x != "object") return false; if (isArr(x)) return !x.length; for (k in x) if (x.hasOwnProperty(k) && !nil(x[k])) return false; return true; }
  function same(a, b) { var k; if (a === b) return true; if (nil(a) || nil(b)) return nil(a) && nil(b); if (!a || !b || typeof a != "object" || typeof b != "object") return false;
    if (isArr(a) != isArr(b)) return false; if (isArr(a)) { if (a.length != b.length) return false; for (k = 0; k < a.length; k++) if (!same(a[k], b[k])) return false; return true; }
    for (k in a) if (a.hasOwnProperty(k) && !same(a[k], b[k])) return false; for (k in b) if (b.hasOwnProperty(k) && !a.hasOwnProperty(k) && !nil(b[k])) return false; return true; }
  function keysOf(a) { var o = { list: [], at: {} }, i, x, k, n; for (i = 0; i < a.length; i++) { x = a[i];
    k = isObj(x) ? (x.id ? "i:" + x.id : x.code ? "c:" + x.code : x.title || x.name || x.path ? "t:" + (x.title || x.name || x.path) : "v:" + J.stringify(x)) : "v:" + J.stringify(x);
    n = 1; while (o.at.hasOwnProperty(k + (n > 1 ? "#" + n : ""))) n++; if (n > 1) k += "#" + n; o.at[k] = i; o.list.push(k); } return o; }
  function nameOf(x, up) { var s = isObj(x) ? L.trim((x.code || "") + " " + (x.title || x.name || x.text || "")) : L.trim("" + x); if (s.length > 90) s = s.substring(0, 90) + "..."; return up ? up + " > " + s : s; }
  function mObj(b, d, m, cf, lab, list) { var ks = {}, k; b = b || {};
    for (k in d) if (d.hasOwnProperty(k)) ks[k] = 1; for (k in b) if (b.hasOwnProperty(k)) ks[k] = 1;
    for (k in ks) { var bv = b[k], dv = d[k], mv = m[k];
      if (list && !SHARED.test(k)) { if (mv === undefined && dv !== undefined) m[k] = dv; continue; }
      if (same(bv, dv) || same(dv, mv)) continue;
      if (NEWER.test(k) && (mv == null || typeof mv != "object") && (dv == null || typeof dv != "object")) { if (same(bv, mv)) m[k] = dv; else if (mv && dv && dv > mv) m[k] = dv; continue; }
      if (k == "syn" && isObj(mv) && isObj(dv)) { if ((dv.n || 0) >= (mv.n || 0)) m[k] = dv; continue; }
      if (isArr(dv) && isArr(mv)) { mArr(isArr(bv) ? bv : [], dv, mv, cf, lab); continue; }
      if (isObj(dv) && isObj(mv)) { mObj(isObj(bv) ? bv : {}, dv, mv, cf, lab); continue; }
      if (same(bv, mv)) { if (dv === undefined) delete m[k]; else m[k] = dv; continue; }
      if (lab) (function (m, k, dv, mv) { cf.push({ lab: lab, k: k, mine: mv, other: dv, take: function () { if (dv === undefined) delete m[k]; else m[k] = dv; } }); })(m, k, dv, mv); } }
  function mArr(b, d, m, cf, lab) { var B = keysOf(b), Dk = keysOf(d), M = keysOf(m), i, k, val = {}, out = [], asIs = M.list.join("\n") == B.list.join("\n");
    for (i = 0; i < M.list.length; i++) { k = M.list[i]; var mv = m[i], inB = B.at.hasOwnProperty(k), bv = inB ? b[B.at[k]] : undefined;
      if (Dk.at.hasOwnProperty(k)) { var dv = d[Dk.at[k]]; if (isObj(mv) && isObj(dv)) mObj(isObj(bv) ? bv : {}, dv, mv, cf, nameOf(mv, lab)); val[k] = mv; }
      else if (inB) { if (same(bv, mv)) continue; val[k] = mv;   /* deleted there, changed here */
        (function (x) { cf.push({ lab: nameOf(x, lab), gone: "other", take: function () { for (var q = 0; q < m.length; q++) if (m[q] === x) { m.splice(q, 1); return; } } }); })(mv); }
      else val[k] = mv; }
    for (i = 0; i < Dk.list.length; i++) { k = Dk.list[i]; if (M.at.hasOwnProperty(k)) continue; var x = d[i];
      if (B.at.hasOwnProperty(k)) { if (!same(b[B.at[k]], x)) (function (x) { cf.push({ lab: nameOf(x, lab), gone: "here", take: function () { m.push(x); } }); })(x); continue; }   /* deleted here (and changed there: ask) */
      val[k] = x; }
    /* the order: the other window's if this one didn't touch it; an item only one side has goes after the one it followed */
    var P = asIs ? Dk : M, S = asIs ? M : Dk, seen = {};
    for (i = 0; i < P.list.length; i++) if (val.hasOwnProperty(P.list[i])) { out.push(P.list[i]); seen[P.list[i]] = 1; }
    var prev = null; for (i = 0; i < S.list.length; i++) { k = S.list[i]; if (!val.hasOwnProperty(k)) continue; if (!seen[k]) { var at = 0; if (prev != null) for (var q = 0; q < out.length; q++) if (out[q] == prev) { at = q + 1; break; } out.splice(at, 0, k); seen[k] = 1; } prev = k; }
    m.length = 0; for (i = 0; i < out.length; i++) m.push(val[out[i]]); }
  /* two new tasks made in two windows can't share one TL- number: the one made here gets the next free one */
  function ownCodes(b, d, m) { if (!isArr(m.tasks) || !isArr(d.tasks)) return; var hb = keysOf(b.tasks || []).at, hd = keysOf(d.tasks).at, used = {}, i, j, n = +m.seq || 0, t, c;
    for (i = 0; i < m.tasks.length; i++) { t = m.tasks[i]; if (t.id && hd.hasOwnProperty("i:" + t.id) && t.code) used[t.code.toLowerCase()] = 1; }
    for (i = 0; i < m.tasks.length; i++) { t = m.tasks[i]; if (!t.id || !t.code || hd.hasOwnProperty("i:" + t.id) || hb.hasOwnProperty("i:" + t.id)) continue;
      if (used[t.code.toLowerCase()]) { var was = t.code; do { n++; c = "TL-" + (n < 10 ? "00" : n < 100 ? "0" : "") + n; } while (used[c.toLowerCase()] || L.codeUsed(c, "")); t.code = c; m.seq = n;
        for (j = 0; j < (t.subs || []).length; j++) if (t.subs[j].code) t.subs[j].code = ("" + t.subs[j].code).indexOf(was + ".") == 0 ? c + t.subs[j].code.substring(was.length) : t.subs[j].code; }
      used[t.code.toLowerCase()] = 1; } }
  function say(k, v) { if (v == null || v === "") return "(empty)"; var s = typeof v == "object" ? J.stringify(v) : "" + v; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s = L.fmtDate(s); return '"' + (s.length > 160 ? s.substring(0, 160) + "..." : s) + '"'; }
  function askAll(cf) { var by = {}, order = [], i, j; for (i = 0; i < cf.length; i++) { if (!by.hasOwnProperty(cf[i].lab)) { by[cf[i].lab] = []; order.push(cf[i].lab); } by[cf[i].lab].push(cf[i]); }
    for (i = 0; i < order.length; i++) { var g = by[order[i]], h = [], keep = "keep what THIS window has", take = "take what the OTHER window has";
      for (j = 0; j < g.length; j++) { var c = g[j]; if (c.gone == "other") { h.push("Deleted in the other window, but changed here."); keep = "keep it"; take = "delete it"; } else if (c.gone == "here") { h.push("Deleted here, but changed in the other window."); keep = "leave it deleted"; take = "bring it back"; }
        else h.push((WORDS[c.k] || c.k) + "\n    this window:  " + say(c.k, c.mine) + "\n    other window:  " + say(c.k, c.other)); }
      if (!confirm("Changed in both windows:\n" + (order[i] || "this list") + "\n\n" + h.join("\n") + "\n\nOK = " + keep + "\nCancel = " + take)) for (j = 0; j < g.length; j++) g[j].take(); } }
  /* what a page fills in by itself when it opens a list (a number, "Normal", empty lists) isn't a change by anybody: put into both older versions first. o = the list right after opening */
  function fill(b, o, d) { var i, k; if (isArr(b) && isArr(o)) { if (b.length != o.length) return; var kb = keysOf(b), kd = isArr(d) ? keysOf(d) : null; for (i = 0; i < b.length; i++) fill(b[i], o[i], kd && kd.at.hasOwnProperty(kb.list[i]) ? d[kd.at[kb.list[i]]] : null); }
    else if (isObj(b) && isObj(o)) for (k in o) if (o.hasOwnProperty(k)) { if (b[k] === undefined) { b[k] = o[k]; if (isObj(d) && d[k] === undefined) d[k] = o[k]; } else fill(b[k], o[k], isObj(d) ? d[k] : null); } }
  L.opened = function (o) { try { if (o.__lt) o.__lt.o = J.stringify(o); } catch (e) { } };
  L.merge = function (b, d, m, p) { var cf = [], list = LISTS.test(p || ""), op = m && m.__lt && m.__lt.o ? unj(m.__lt.o) : null; if (op && b) fill(b, op, d); if (isArr(m) && isArr(d)) mArr(isArr(b) ? b : [], d, m, cf, ""); else if (isObj(m) && isObj(d)) { mObj(isObj(b) ? b : {}, d, m, cf, "", list); if (list) ownCodes(isObj(b) ? b : {}, d, m); } else return m;
    if (cf.length) askAll(cf); return m; };
  function unj(t) { try { return t ? J.parse(t) : null; } catch (e) { return null; } }
  /* the same on text: Edge saves in the background and looks at the real file once more just before it writes */
  L.mergeText = function (base, disk, mine, p) { return J.stringify(L.merge(unj(base), J.parse(disk), J.parse(mine), p)); };
  /* earlier saves of Tasks and Delegate: how the list was before the changes of that minute. Kept: the newest 5, and one an hour for the 8 hours before that */
  L.savesDir = function () { return L.dataDir() + "\\Saves"; };
  L.saves = function (name) { var o = [], dir = L.savesDir(); if (!fso.FolderExists(dir)) return o; var e = new Enumerator(fso.GetFolder(dir).Files);
    for (; !e.atEnd(); e.moveNext()) { var m = /^(.+) (\d{4}-\d{2}-\d{2} \d{4})\.json$/i.exec("" + e.item().Name); if (m && (!name || m[1].toLowerCase() == name.toLowerCase())) o.push({ name: m[1], at: m[2], path: "" + e.item().Path }); }
    o.sort(function (x, y) { return x.at < y.at ? 1 : x.at > y.at ? -1 : 0; }); return o; };
  function keepSave(p) { if (!LISTS.test(p) || p.toLowerCase().indexOf(L.dataDir().toLowerCase() + "\\") != 0 || !fso.FileExists(p)) return; var nm = fso.GetFileName(p).replace(/\.json$/i, ""), to = L.savesDir() + "\\" + nm + " " + stampT().substring(0, 15) + ".json";
    if (fso.FileExists(to)) return; L.mkdirs(L.savesDir()); fso.CopyFile(p, to, true);
    var a = L.saves(nm), hrs = {}, n = 0; for (var i = 5; i < a.length; i++) { var h = a[i].at.substring(0, 13); if (!hrs[h] && n < 8) { hrs[h] = 1; n++; } else try { fso.DeleteFile(a[i].path, true); } catch (e) { } } }
  /* Tasks and Delegate together, back to how they were at that minute (they share checklists, so never one without the other) */
  L.restoreSave = function (at) { var n = 0, nm = ["tracker", "delegate"], todo = [], i, j; 
    for (i = 0; i < nm.length; i++) { var a = L.saves(nm[i]), hit = null; for (j = 0; j < a.length; j++) if (a[j].at >= at) hit = a[j]; if (!hit) continue; var t = parses(hit.path); if (t == null) throw new Error("That earlier save can't be read:\n" + hit.path); todo.push([L.dataPath(nm[i] + ".json"), t]); }
    var before = L.backupNow("before restore"); for (i = 0; i < todo.length; i++) { L.writeText(todo[i][0], todo[i][1]); n++; } if (n) L.writeYardFeed(); return { files: n, before: before }; };
  /* a page with a list open: every 2 seconds, did the file change on disk? Then its changes come in by themselves (never while you type or have a form open).
     get() = the list, after() = draw it again, skip = ids of boxes that may keep the cursor (search, quick add) */
  L.live = function (p, get, after, skip) { var last = sigOf(p()), next = "";
    window.setInterval(function () { var f = p(), sg = sigOf(f), o = get(), b, t, d; if (!sg || sg == last || !o) { next = ""; return; } if (sg != next) { next = sg; return; }   /* the same twice = the other window has finished saving */
      b = baseOf(o, f); if (b == null) return; try { t = L.readText(f); d = J.parse(t); } catch (e) { return; }
      if (t === b) { last = sg; return; } if (L.busyTyping(skip)) return;
      L.merge(unj(b), d, o, f); setBase(o, f, t); last = sg; after(); L.toast("Updated: changes from your other window are in"); }, 2000); };
  L.busyTyping = function (skip) { var a = document.activeElement, i, x; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(button|checkbox|radio|submit)$/i.test(a.type || "") && (" " + (skip || "") + " ").indexOf(" " + a.id + " ") < 0) return true; if (a && a.isContentEditable) return true;
    x = document.querySelectorAll(".ov"); for (i = 0; i < x.length; i++) if (x[i].offsetWidth || x[i].offsetHeight) return true; return false; };

  /* the web core (LewsToolbox-Core.html) shares these files and stamps what it saves with _core.at.
     If the file on disk has a newer core stamp than this tab loaded, ask before saving over it (nothing is lost silently). */
  function coreOk(p, o) {
    var t, disk, a, b;
    try { if (!o || typeof o != "object" || !fso.FileExists(p)) return true; t = L.readText(p); if (t.indexOf('"_core"') < 0) return true; disk = J.parse(t); } catch (e) { return true; }
    a = disk && disk._core ? disk._core.at || "" : ""; b = o._core ? o._core.at || "" : "";
    if (!a || a == b) return true;
    if (confirm("The web core changed this file after this tab opened it:\n" + p + "\n\nOK = save this tab's version anyway (the core's change is kept in the .backup copy)\nCancel = don't save now; close and reopen this tab to see the core's change")) { o._core = disk._core; return true; }
    return false;
  }
  /* looks at the disk first (another window may have saved): its changes come in, then a temp file is written and the previous version kept as ".backup" */
  L.saveJson = function (p, o) {
    var b = baseOf(o, p), disk = null, was = null, i, t;
    if (b == null) { if (!coreOk(p, o)) throw new Error("Not saved: the web core changed this file. Reopen this tab to load it."); }
    else if (fso.FileExists(p)) {
      for (i = 0; i < 3 && !was; i++) { disk = L.readText(p); if (disk === b) break; try { was = J.parse(disk); } catch (e) { was = null; } }
      if (disk !== b) { if (was) L.merge(unj(b), was, o, p); else setAside(p); } }
    t = J.stringify(o);
    if (t !== disk) try { keepSave(p); } catch (e1) { }
    if (!(L.web && top.__ltBridge && top.__ltBridge.safeSave && top.__ltBridge.safeSave(p, t, b == null ? null : disk === null ? b : disk, L.mergeText))) {
      var tmp = p + ".tmp";
      L.writeText(tmp, t);
      if (fso.FileExists(p) && (disk === null || disk === b || was)) fso.CopyFile(p, p + ".backup", true);   /* a damaged file never replaces the good spare */
      fso.CopyFile(tmp, p, true);
      fso.DeleteFile(tmp);
    }
    setBase(o, p, t);
    if (/\\(tracker|delegate-feed)\.json$/i.test(p)) L.writeYardFeed();
  };

  /* ---------- settings (per PC) + data folder ---------- */
  var DEF = { dataFolder: "", theme: "light", size: "normal", userName: "", trackerFolder: "", launcherHome: "", lastTab: "home", win: null, tips: true };
  L.settings = function () {
    var s = L.readJson(L.settingsFile(), {}) || {};
    for (var k in DEF) if (DEF.hasOwnProperty(k) && s[k] === undefined) s[k] = DEF[k];
    if (!s.userName) { try { s.userName = L.env("%USERNAME%"); } catch (e) { } }
    return s;
  };
  var yardTheme = null;
  L.saveSettings = function (s) { try { L.saveJson(L.settingsFile(), s); } catch (e) { } if (s && s.theme !== yardTheme) { yardTheme = s.theme; L.writeYardFeed(); } };
  L.dataDir = function () { var s = L.settings(); return s.dataFolder || (L.appDir() + "\\LewsToolbox-data"); };
  /* ---------- backups of the data folder: <data>\Backups\<date> (daily) / "<date> <time> (manual)" ---------- */
  L.backupDir = function () { return L.dataDir() + "\\Backups"; };
  /* copies a folder, file by file (Backups and exports are left out at the top: no backups of backups) */
  /* lean: leave out the spare copies (*.backup = the version before the last save, *.tmp, Office ~$ files) - a backup doesn't need them */
  var SPARE = /(\.backup|\.tmp)$|\.damaged-[\d\- ]+$|^~\$|^yard-feed\.js$/i;   /* spares + the Live yard feed (rebuilt from tracker.json) are never backed up */
  function copyTree(src, dst, top, lean) {
    L.mkdirs(dst); var fo = fso.GetFolder(src), n = 0, e = new Enumerator(fo.Files);
    for (; !e.atEnd(); e.moveNext()) { var f = e.item(); if (lean && SPARE.test("" + f.Name)) continue; try { fso.CopyFile("" + f.Path, dst + "\\" + f.Name, true); n++; } catch (x) { } }
    var s = new Enumerator(fo.SubFolders);
    for (; !s.atEnd(); s.moveNext()) { var d = s.item(), nm = "" + d.Name; if (top && /^(backups|exports|engine|saves)$/i.test(nm)) continue; n += copyTree("" + d.Path, dst + "\\" + nm, false, lean); }
    return n;
  }
  L.copyTree = copyTree;
  L.backups = function () {
    var out = [], b = L.backupDir(); if (!fso.FolderExists(b)) return out;
    var e = new Enumerator(fso.GetFolder(b).SubFolders); for (; !e.atEnd(); e.moveNext()) out.push({ name: "" + e.item().Name, path: "" + e.item().Path });
    out.sort(function (x, y) { return x.name < y.name ? 1 : -1; }); return out;
  };
  /* what is kept: daily backups of the last N days (Settings, 7 by default) + one a week for 3 weeks before that;
     the newest 5 manual / before-restore backups; the newest 3 program versions (Settings > Safe update) */
  L.pruneBackups = function () {
    var all = L.backups(), keepDays = +(L.settings().bkDays || 7), today = L.parseIso(L.today()), weeks = {}, other = 0, prog = 0, gone = 0;
    for (var i = 0; i < all.length; i++) { var nm = all[i].name, keep = true;
      if (/^\d{4}-\d{2}-\d{2}$/.test(nm)) { var age = Math.round((today - L.parseIso(nm)) / 864e5);
        if (age >= keepDays) { var wk = Math.floor((age - keepDays) / 7); keep = wk < 3 && !weeks[wk]; if (keep) weeks[wk] = 1; } }   /* newest first: the first one of each older week stays */
      else if (/^Program /.test(nm)) keep = ++prog <= 3;
      else keep = ++other <= 5;
      if (!keep) { try { fso.DeleteFolder(all[i].path, true); gone++; } catch (e) { } } }
    return gone;
  };
  /* the spare copies taken out of backups made before backups were lean; returns how many files went */
  L.leanBackups = function () { var n = 0, all = L.backups();
    var walk = function (dir) { var fo = fso.GetFolder(dir), e = new Enumerator(fo.Files); for (; !e.atEnd(); e.moveNext()) { var f = e.item(); if (SPARE.test("" + f.Name)) { try { fso.DeleteFile("" + f.Path, true); n++; } catch (x) { } } }
      var s = new Enumerator(fo.SubFolders); for (; !s.atEnd(); s.moveNext()) walk("" + s.item().Path); };
    for (var i = 0; i < all.length; i++) if (!/^Program /.test(all[i].name)) { try { walk(all[i].path); } catch (e) { } } return n; };
  L.backupSize = function () { try { return fso.FolderExists(L.backupDir()) ? +fso.GetFolder(L.backupDir()).Size || 0 : 0; } catch (e) { return -1; } };
  /* kind: "daily" (once a day, silent) | "manual" | "before restore". Returns { name, path, files } or null */
  L.backupNow = function (kind) {
    var src = L.dataDir(); if (!fso.FolderExists(src)) return null;
    var d = new Date(), name = L.today() + (kind == "daily" ? "" : " " + L.pad(d.getHours()) + L.pad(d.getMinutes()) + " (" + kind + ")"), dst = L.backupDir() + "\\" + name;
    if (kind == "daily" && fso.FolderExists(dst)) return null;
    var n = 0, k = 2; while (kind != "daily" && fso.FolderExists(dst)) dst = L.backupDir() + "\\" + name + " " + (k++);
    n = copyTree(src, dst, true, true);
    if (!n) { try { fso.DeleteFolder(dst, true); } catch (e) { } return null; }   // nothing saved yet: no empty backup
    L.pruneBackups(); return { name: fso.GetFileName(dst), path: dst, files: n };
  };
  /* the first time the Toolbox opens each day */
  L.dailyBackup = function () {
    var s = L.settings(); if (s.lastBackup == L.today()) return null;
    var r = null; try { r = L.backupNow("daily"); } catch (e) { }
    s = L.settings(); s.lastBackup = L.today(); L.saveSettings(s); return r;
  };
  /* puts a backup back: today's data is backed up first ("before restore"), then the backup's files are copied over it */
  L.restoreBackup = function (path) {
    if (!fso.FolderExists(path)) throw new Error("That backup isn't there any more.");
    var before = L.backupNow("before restore");
    var n = copyTree(path, L.dataDir(), true);
    return { files: n, before: before };
  };
  L.dataPath = function (name) { return L.dataDir() + "\\" + name; };
  /* ---------- incoming watch: folders you want to know about (watch.json) ----------
     { folders: [{ path, name, seen: { "rel\\name": time }, pending: [{ rel, path, time, kind: "new" | "changed" }], at }] }
     The first look at a folder only remembers what's there; after that, new and changed files wait in "pending" until you've seen them. */
  /* ---------- Project diary: one running record of what happened (diary.json = { events: [{ at: "2026-11-15 09:30", kind, text, ... }] }) ----------
     kind: "file" (arrived / filed), "plan" (week plan), "note" (typed by you). Tasks, people and transmittals are read from their own files by the Diary tab. */
  L.diaryFile = function () { return L.dataPath("diary.json"); };
  L.diaryAdd = function (kind, text, more) {
    try { var d = L.readJson(L.diaryFile(), null) || {}; d.events = d.events || []; var n = new Date(), e = { at: L.iso(n) + " " + L.pad(n.getHours()) + ":" + L.pad(n.getMinutes()), kind: kind, text: text };
      if (more) for (var k in more) if (more.hasOwnProperty(k)) e[k] = more[k];
      d.events.push(e); if (d.events.length > 4000) d.events = d.events.slice(-4000); L.saveJson(L.diaryFile(), d); return e; } catch (x) { return null; }
  };
  L.watchLoad = function () { var w = L.readJson(L.dataPath("watch.json"), null) || {}; w.folders = w.folders || []; return w; };
  L.watchSave = function (w) { try { L.saveJson(L.dataPath("watch.json"), w); } catch (e) { } };
  L.watchAdd = function (path, name) { var w = L.watchLoad(); for (var i = 0; i < w.folders.length; i++) if (w.folders[i].path.toLowerCase() == path.toLowerCase()) return false;
    w.folders.push({ path: path, name: name || fso.GetFileName(path), seen: null, pending: [] }); L.watchSave(w); L.watchScan(); return true; };
  L.watchScan = function (only) {   // only = one folder's index (the main window goes folder by folder so the window stays responsive)
    var w = L.watchLoad(), total = 0;
    for (var i = 0; i < w.folders.length; i++) { if (only != null && i != only) { total += (w.folders[i].pending || []).length; continue; } var F = w.folders[i], now = {}, n = 0; F.pending = F.pending || [];
      if (!fso.FolderExists(F.path)) { F.missing = true; continue; } F.missing = false;
      var walk = function (dir, rel, depth) { var fo; try { fo = fso.GetFolder(dir); } catch (e) { return; }
        var e = new Enumerator(fo.Files); for (; !e.atEnd() && n < 2000; e.moveNext()) { var f = e.item(), nm = "" + f.Name; if (f.Attributes & 6 || /^~\$|^thumbs\.db$|^desktop\.ini$|\.tmp$/i.test(nm)) continue; var t = 0; try { t = +new Date(f.DateLastModified); } catch (x) { } now[rel + nm] = t; n++; }
        if (depth < 3) { var sf = new Enumerator(fo.SubFolders); for (; !sf.atEnd(); sf.moveNext()) if (!(sf.item().Attributes & 6)) walk("" + sf.item().Path, rel + sf.item().Name + "\\", depth + 1); } };
      walk(F.path, "", 0);
      if (F.seen) { var pend = {}, was = {}; for (var p = 0; p < F.pending.length; p++) { pend[F.pending[p].rel] = F.pending[p]; was[F.pending[p].rel] = F.pending[p].kind + F.pending[p].time; }
        for (var k in now) if (now.hasOwnProperty(k)) { var old = F.seen[k]; if (old === undefined || old != now[k]) { var it = pend[k] || (pend[k] = { rel: k, path: F.path + "\\" + k, kind: old === undefined ? "new" : "changed" }); it.time = now[k]; } }
        for (var g in F.seen) if (F.seen.hasOwnProperty(g) && now[g] === undefined && !(pend[g] && pend[g].kind == "new")) { var dd = pend[g] || (pend[g] = { rel: g, path: F.path + "\\" + g }); dd.kind = "deleted"; dd.time = +new Date(); }
        F.pending = []; for (var q in pend) if (pend.hasOwnProperty(q) && (now[q] !== undefined || pend[q].kind == "deleted")) { if (now[q] !== undefined && pend[q].kind == "deleted") pend[q].kind = "changed"; F.pending.push(pend[q]); }
        F.pending.sort(function (a, b) { return b.time - a.time; });
        var fresh = [], cnt = { "new": 0, changed: 0, deleted: 0 }; for (var fi = 0; fi < F.pending.length; fi++) { var fp = F.pending[fi]; if (was[fp.rel] != fp.kind + fp.time) { fresh.push(fp.rel.split("\\").pop()); cnt[fp.kind]++; } }   // the diary notes what turned up in this check
        if (fresh.length) { var bits = []; if (cnt["new"]) bits.push(cnt["new"] + " new"); if (cnt.changed) bits.push(cnt.changed + " changed"); if (cnt.deleted) bits.push(cnt.deleted + " deleted");
          L.diaryAdd("file", (F.name || fso.GetFileName(F.path)) + ": " + bits.join(", ") + " \u2013 " + fresh.slice(0, 6).join(", ") + (fresh.length > 6 ? " +" + (fresh.length - 6) + " more" : ""), { files: fresh.slice(0, 60), folder: F.path }); } }
      F.seen = now; F.at = +new Date(); total += F.pending.length; }
    w.at = +new Date(); L.watchSave(w); return total;
  };
  /* new files in watched folders whose drawing number is on an open delegated item: they go into that item's Output by themselves.
     Returns [{ code, file }] of what was matched (each file once). */
  L.watchMatch = function () {
    var w = L.watchLoad(), dj = L.readJson(L.dataPath("delegate.json"), null), out = [], changed = false; if (!dj || !dj.tasks) return out;
    var nums = function (x) { var o = [], r = x.refs || []; for (var i = 0; i < r.length; i++) if (r[i].kind == "drawing" && r[i].value) o.push(L.trim(r[i].value).toUpperCase());
      var ws = ("" + (x.title || "")).split(/[\s,;()]+/); for (var j = 0; j < ws.length; j++) { var t = ws[j].replace(/\.[a-z0-9]{2,4}$/i, "").toUpperCase(); if (/\d/.test(t) && /[A-Z]/.test(t) && /-/.test(t) && t.length >= 5) o.push(L.trSplit ? L.trSplit(t).base.toUpperCase() : t); } return o; };
    var items = []; for (var a = 0; a < dj.tasks.length; a++) { var T = dj.tasks[a], subs = T.subs && T.subs.length ? T.subs : [T]; for (var b = 0; b < subs.length; b++) if (subs[b].status != "Completed") { var ns = nums(subs[b]); if (ns.length) items.push({ t: T, x: subs[b], ns: ns }); } }
    if (!items.length) return out;
    for (var f = 0; f < w.folders.length; f++) { var pd = w.folders[f].pending || [];
      for (var p = 0; p < pd.length; p++) { var it = pd[p]; if (it.kind == "deleted" || it.m) continue; it.m = 1; changed = true;
        var nm = it.rel.split("\\").pop(), k = nm.lastIndexOf("."), stem = (k > 0 ? nm.substring(0, k) : nm).toUpperCase(), base = L.trSplit ? L.trSplit(stem).base.toUpperCase() : stem;
        for (var q = 0; q < items.length; q++) { var I = items[q], hit = false; for (var z = 0; z < I.ns.length; z++) { var n = I.ns[z]; if (base == n || stem == n || (n.length >= 5 && (base.slice(-n.length - 1) == "-" + n || base.slice(-n.length - 1) == "_" + n))) hit = true; }
          if (!hit) continue; var x = I.x; x.outputs = x.outputs || []; var dup = false; for (var y = 0; y < x.outputs.length; y++) if (x.outputs[y].path.toLowerCase() == it.path.toLowerCase()) dup = true;
          if (!dup) { x.outputs.push({ kind: "file", path: it.path, at: L.today(), auto: true }); x.outAt = L.today(); (I.t.history = I.t.history || []).push(L.fmtDate(L.today()) + "  " + (x.code || I.t.code) + ": output received - " + nm + " (watched folder)"); out.push({ code: x.code || I.t.code, file: nm }); it.code = x.code || I.t.code; } } } }
    if (out.length) L.saveJson(L.dataPath("delegate.json"), dj); if (changed) L.watchSave(w); return out;
  };
  L.watchPending = function () { var w = L.watchLoad(), n = 0; for (var i = 0; i < w.folders.length; i++) n += (w.folders[i].pending || []).length; return n; };
  /* i = a folder's index (or all when left out): its new files have been seen */
  L.watchSeen = function (i) { var w = L.watchLoad(); for (var k = 0; k < w.folders.length; k++) if (i == null || i == k) w.folders[k].pending = []; L.watchSave(w); };
  L.exportsDir = function () { return L.dataDir() + "\\exports"; };

  /* ---------- Windows actions ---------- */
  L.open = function (p) {
    if (/^www\./i.test(p)) p = "https://" + p;
    if (/^(https?:|mailto:)/i.test(p)) { L.shell().ShellExecute(p, "", "", "open", 1); return; }
    L.shell().ShellExecute(p, "", fso.GetParentFolderName(p), "open", 1);
  };
  /* rows picked by click / Ctrl / Shift: stop the browser painting text blue. sel = CSS selector of the list boxes; typing boxes still select text */
  L.noSelect = function (sel) {
    function inList(t) { var el = t && t.nodeType == 3 ? t.parentNode : t; while (el && el.nodeType == 1) { var n = el.tagName; if (n == "INPUT" || n == "TEXTAREA" || n == "SELECT" || el.isContentEditable) return false; if (el.msMatchesSelector ? el.msMatchesSelector(sel) : (el.matches && el.matches(sel))) return true; el = el.parentNode; } return false; }
    function clr() { try { if (document.selection && document.selection.empty) document.selection.empty(); else if (window.getSelection) window.getSelection().removeAllRanges(); } catch (x) { } }
    function ss(e) { e = e || window.event; if (inList(e.target || e.srcElement)) { if (e.preventDefault) e.preventDefault(); e.returnValue = false; return false; } }
    function md(e) { e = e || window.event; if ((e.shiftKey || e.ctrlKey) && inList(e.target || e.srcElement)) { clr(); if (e.preventDefault) e.preventDefault(); e.returnValue = false; } }
    function mu(e) { e = e || window.event; if (inList(e.target || e.srcElement)) window.setTimeout(function () { var a = document.activeElement; if (!a || (a.tagName != "INPUT" && a.tagName != "TEXTAREA")) clr(); }, 0); }
    if (document.addEventListener) { document.addEventListener("selectstart", ss, true); document.addEventListener("mousedown", md, true); document.addEventListener("mouseup", mu, true); }
    else { document.attachEvent("onselectstart", ss); document.attachEvent("onmousedown", md); document.attachEvent("onmouseup", mu); }
  };
  L.showInFolder = function (p) {
    if (fso.FolderExists(p)) L.shell().Explore(p);
    else L.shell().ShellExecute("explorer.exe", '/select,"' + p + '"', "", "open", 1);
  };
  /* an email ready to send: an Outlook draft (opens, you check it and press Send); false if there's no Outlook */
  L.mail = function (to, subject, body) {
    try { var o = new ActiveXObject("Outlook.Application"), m = o.CreateItem(0); m.To = to || ""; m.Subject = subject || ""; m.Body = body || ""; m.Display(); return true; } catch (e) { return false; }
  };
  L.copyText = function (t) { try { window.clipboardData.setData("Text", t); return true; } catch (e) { return false; } };
  /* noNew: no "Make New Folder" button (Windows' rename box in that dialog loses what you type when the tree refreshes) */
  L.pickFolder = function (title, noNew) { try { var f = L.shell().BrowseForFolder(0, title || "Pick a folder", 0x51 | (noNew ? 0x200 : 0)); return f ? f.Self.Path : null; } catch (e) { return null; } };
  /* the same, with the answer handed to fn(path or null). In the HTA it asks at once and calls fn straight away (so nothing changes here);
     the Edge version of the toolbox waits for its folder picker instead. start = a folder to open the picker at (Edge only) */
  L.pickFolderCb = function (title, fn, start, noNew) { var f = L.pickFolder(title, noNew); fn(f || null); };
  /* file picker: the HTA engine gives the full path from a file input */
  /* a view inside Folder Check picked a folder: the other views use it too */
  L.folderPicked = function (f) { try { if (f && window.parent !== window && window.parent.ltFolderPicked) window.parent.ltFolderPicked(f); } catch (e) { } };
  L.pickFile = function (cb) {
    var inp = document.createElement("input"); inp.type = "file"; inp.style.display = "none"; document.body.appendChild(inp);
    inp.onchange = function () { var v = inp.value; try { document.body.removeChild(inp); } catch (e) { } if (v) cb(v); };
    inp.click();
  };

  /* ---------- a picture (base64, e.g. from a pasted screenshot) -> a file. Work PCs differ in what they allow, so three ways are tried in turn:
     1. ADODB.Stream (+ MSXML to read the base64)   2. WIA (Windows' own image tool)   3. plain FileSystemObject text, byte for byte
     (Windows' Western code page maps every byte to one character and back; the file is checked after writing, and removed if it isn't exact).
     Returns the way that worked ("adodb" | "wia" | "text"); throws if none did. No helper programs. */
  L.b64Bytes = function (b64) { var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", m = {}, o = [], i; for (i = 0; i < 64; i++) m[A.charAt(i)] = i;
    b64 = ("" + b64).replace(/^data:[^,]*,/, "").replace(/[^A-Za-z0-9+\/]/g, "");
    for (i = 0; i + 1 < b64.length; i += 4) { var a = m[b64.charAt(i)], b = m[b64.charAt(i + 1)], c = m[b64.charAt(i + 2)], d = m[b64.charAt(i + 3)];
      o.push((a << 2) | (b >> 4)); if (c != null) o.push(((b & 15) << 4) | (c >> 2)); if (d != null) o.push(((c & 3) << 6) | d); } return o; };
  var CP1252 = { 128: 8364, 130: 8218, 131: 402, 132: 8222, 133: 8230, 134: 8224, 135: 8225, 136: 710, 137: 8240, 138: 352, 139: 8249, 140: 338, 142: 381, 145: 8216, 146: 8217, 147: 8220, 148: 8221, 149: 8226, 150: 8211, 151: 8212, 152: 732, 153: 8482, 154: 353, 155: 8250, 156: 339, 158: 382, 159: 376 };
  L.lastBinErr = [];
  L.writeBinary = function (path, b64) { b64 = ("" + b64).replace(/^data:[^,]*,/, ""); L.mkdirs(fso.GetParentFolderName(path)); var tv = null, why = L.lastBinErr = [], m = function (e) { return (e && (e.message || e.description)) || "" + e; };
    try { var x = new ActiveXObject("Microsoft.XMLDOM"), el = x.createElement("b"); el.dataType = "bin.base64"; el.text = b64; tv = el.nodeTypedValue; } catch (e0) { why.push("MSXML: " + m(e0)); }
    if (tv) try { var s = new ActiveXObject("ADODB.Stream"); s.Type = 1; s.Open(); s.Write(tv); s.SaveToFile(path, 2); s.Close(); return "adodb"; } catch (e1) { why.push("ADODB: " + m(e1)); }
    var bytes = null;
    try { var v = new ActiveXObject("WIA.Vector"); if (tv) v.BinaryData = tv; else { bytes = L.b64Bytes(b64); for (var i = 0; i < bytes.length; i++) v.Add(bytes[i]); }
      var img = v.ImageFile; if (fso.FileExists(path)) fso.DeleteFile(path, true); img.SaveFile(path); return "wia"; } catch (e2) { why.push("WIA: " + m(e2)); }
    bytes = bytes || L.b64Bytes(b64); var ch = [];
    for (var j = 0; j < bytes.length; j++) { var b = bytes[j]; ch.push(String.fromCharCode(b >= 128 && b < 160 && CP1252[b] ? CP1252[b] : b)); }
    var str = ch.join(""), ok = false;
    try { var f = fso.CreateTextFile(path, true, false); f.Write(str); f.Close();
      var sz = fso.GetFile(path).Size; ok = sz == bytes.length; if (!ok) why.push("text: " + sz + " of " + bytes.length + " bytes"); if (ok) { var r = fso.OpenTextFile(path, 1, false, 0), back = r.ReadAll(); r.Close(); ok = back == str; if (!ok) why.push("text: not the same when read back (code page)"); } } catch (e3) { ok = false; why.push("text: " + m(e3)); }
    if (ok) return "text";
    try { if (fso.FileExists(path)) fso.DeleteFile(path, true); } catch (e4) { }
    throw new Error("This PC doesn't let the Toolbox save the picture as a file."); };

  /* ---------- small helpers ---------- */
  L.$ = function (id) { return document.getElementById(id); };
  L.esc = function (s) { return ("" + (s == null ? "" : s)).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  L.trim = function (s) { return ("" + (s == null ? "" : s)).replace(/^\s+|\s+$/g, ""); };
  L.pad = function (n) { return n < 10 ? "0" + n : "" + n; };
  L.now = function () { return (new Date()).getTime(); };
  L.iso = function (d) { d = d || new Date(); return d.getFullYear() + "-" + L.pad(d.getMonth() + 1) + "-" + L.pad(d.getDate()); };
  L.today = function () { return L.iso(new Date()); };
  L.stamp = function () { var d = new Date(); return L.iso(d) + "_" + L.pad(d.getHours()) + L.pad(d.getMinutes()); };
  L.MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  L.DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  L.parseIso = function (s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  L.fmtDate = function (iso) { var d = L.parseIso(iso); return d ? L.DAYS[d.getDay()] + " " + d.getDate() + " " + L.MON[d.getMonth()] : (iso || ""); };
  L.uid = function (p) { return (p || "x") + L.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36); };
  /* a path Excel can save to: Excel refuses [ ] in a file name and paths over 218 characters ("The file could not be accessed").
     base = the path without the extension; room = characters kept free for the extension (e.g. "_simple.xlsx") */
  L.xlBase = function (base, room) { base = "" + base; room = room || 12; var i = base.lastIndexOf("\\"), dir = base.substring(0, i + 1), nm = base.substring(i + 1).replace(/\[/g, "(").replace(/\]/g, ")");
    var max = 210 - room - dir.length; if (nm.length > max) nm = L.trim(nm.substring(0, Math.max(20, max))); return dir + nm; };
  L.safeName = function (s) { return L.trim(("" + s).replace(/[\\\/:*?"<>|\u0000-\u001f]/g, "_")); };
  L.up = function (el, attr) { while (el && el.getAttribute) { if (el.getAttribute(attr) != null) return el; el = el.parentNode; } return null; };
  /* L.toast("Moved", function () { ...put it back... }) shows an Undo button for 6 seconds */
  L.toast = function (msg, undo) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.innerHTML = L.esc(msg) + (undo ? '<span class="undo" id="toastUndo">Undo</span>' : ""); t.style.display = "block";
    if (undo) document.getElementById("toastUndo").onclick = function () { t.style.display = "none"; if (L._tt) window.clearTimeout(L._tt); undo(); };
    if (L._tt) window.clearTimeout(L._tt);
    L._tt = window.setTimeout(function () { t.style.display = "none"; }, undo ? 6000 : 2600);
  };

  /* ---------- CSV ---------- */
  L.csvCell = function (v) { v = (v == null) ? "" : ("" + v); return /[",;\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  L.writeCsv = function (p, rows) {
    var out = [];
    for (var i = 0; i < rows.length; i++) { var r = []; for (var j = 0; j < rows[i].length; j++) r.push(L.csvCell(rows[i][j])); out.push(r.join(",")); }
    L.writeUtf8(p, "﻿" + out.join("\r\n") + "\r\n", false);
  };
  L.parseCsv = function (t) {
    t = t.replace(/^﻿/, "");
    var first = t.split("\n")[0], sep = ",";
    var c = (first.match(/,/g) || []).length, s = (first.match(/;/g) || []).length, tb = (first.match(/\t/g) || []).length;
    if (s > c && s >= tb) sep = ";"; else if (tb > c && tb > s) sep = "\t";
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t.charAt(i);
      if (q) { if (ch == '"') { if (t.charAt(i + 1) == '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch == '"') q = true;
      else if (ch == sep) { row.push(cell); cell = ""; }
      else if (ch == "\r") { }
      else if (ch == "\n") { row.push(cell); cell = ""; rows.push(row); row = []; }
      else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  };

  /* ---------- Excel through Excel itself (no extra software) ---------- */
  function cellText(x) {
    if (x == null) return "";
    if (typeof x == "date") { var d = new Date(x); return L.iso(d); }
    return "" + x;
  }
  /* reads a sheet (by name, or the first) into rows of text. Gives back null if the sheet isn't there. */
  function sheetRows(ws) {
    var out = [], ur = ws.UsedRange, nr = ur.Rows.Count, nc = ur.Columns.Count, r0 = ur.Row, c0 = ur.Column, v = ur.Value;
    for (var a = 1; a < r0; a++) out.push([]);
    if (nr == 1 && nc == 1) { var one = []; for (var b = 1; b < c0; b++) one.push(""); one.push(cellText(v)); out.push(one); }
    else {
      var arr = new VBArray(v).toArray();
      for (var r = 0; r < nr; r++) { var row = []; for (var k = 1; k < c0; k++) row.push(""); for (var c = 0; c < nc; c++) row.push(cellText(arr[c * nr + r])); out.push(row); }
    }
    return out;
  }
  L.sheetRows = sheetRows;
  L.readExcel = function (p, sheetName) {
    var xl = null, wb = null;
    try {
      xl = new ActiveXObject("Excel.Application"); xl.Visible = false; xl.DisplayAlerts = false;
      wb = xl.Workbooks.Open(p, 0, true);
      var ws = null;
      if (sheetName) { for (var i = 1; i <= wb.Worksheets.Count; i++) if (("" + wb.Worksheets(i).Name).toLowerCase() == sheetName.toLowerCase()) ws = wb.Worksheets(i); if (!ws) return null; }
      else ws = wb.Worksheets(1);
      return sheetRows(ws);
    } finally { try { if (wb) wb.Close(false); } catch (e) { } try { if (xl) xl.Quit(); } catch (e) { } }
  };
  /* every visible sheet in one go: { names: [...], rows: { name: [[...]] } } */
  L.readExcelAll = function (p) {
    var xl = null, wb = null, out = { names: [], rows: {}, links: {} };
    try {
      xl = new ActiveXObject("Excel.Application"); xl.Visible = false; xl.DisplayAlerts = false;
      wb = xl.Workbooks.Open(p, 0, true);
      for (var i = 1; i <= wb.Worksheets.Count; i++) { var ws = wb.Worksheets(i); if (ws.Visible != -1 && ws.Visible !== true) continue; var n = "" + ws.Name; out.names.push(n); out.rows[n] = sheetRows(ws);
        /* cells that are hyperlinks: links["row,col"] (0-based, same as rows) = the address behind the text */
        var lk = out.links[n] = {}; try { var hs = ws.Hyperlinks; for (var h = 1; h <= hs.Count; h++) { var hl = hs.Item(h), ad = "" + (hl.Address || ""); if (hl.SubAddress && !ad) continue; if (ad) lk[(hl.Range.Row - 1) + "," + (hl.Range.Column - 1)] = ad; } } catch (x) { } }
    } finally { try { if (wb) wb.Close(false); } catch (e) { } try { if (xl) xl.Quit(); } catch (e) { } }
    return out;
  };
  L.readTable = function (p) {
    return /\.(xlsx|xlsm|xls)$/i.test(p) ? L.readExcel(p) : L.parseCsv(L.readText(p));
  };

  /* ---------- drawing lists (registers, transmittals, checklists) ---------- */
  /* looks like a drawing / document number: 3+ separators, no spaces, has a digit (5013-KEO-T1-ZZ-PLN-INT-10100-T1) */
  L.isDocNo = function (s) { s = L.trim(s).replace(/\.[A-Za-z0-9]{2,4}$/, ""); return !/\s/.test(s) && /\d/.test(s) && (s.match(/[-_]/g) || []).length >= 3; };
  /* a category title inside the list, like "Residential" or "Enlarged drawings": no digits, or words with spaces, and nothing else on the row */
  L.isCategory = function (s, restOfRow) { s = L.trim(s); if (!s || L.isDocNo(s)) return false; if (restOfRow) return false; return !/\d/.test(s) || (/\s/.test(s) && !/[-_].*\d/.test(s)); };
  var NAME_WORDS = ["file name", "filename", "drawing number", "drawing numbers", "drawing no", "drawing no.", "dwg no", "dwg number", "document number", "document no", "doc no", "doc number", "number", "name", "file", "deliverable"];
  function docCount(rows) { var best = { col: -1, n: 0 }, per = {}; for (var r = 0; r < Math.min(rows.length, 2000); r++) for (var c = 0; c < rows[r].length; c++) if (L.isDocNo(rows[r][c])) { per[c] = (per[c] || 0) + 1; if (per[c] > best.n) best = { col: c, n: per[c] }; } return best; }
  /* reads a list from Excel (picks the sheet with the drawing numbers, or the one named) or CSV.
     Works with or without a heading row. Gives back { sheets, sheet, table, headRow (-1 = no heading), head, numCol } */
  L.readList = function (p, sheetName) {
    var res = { sheets: [], sheet: "", table: [], headRow: -1, head: [], numCol: -1 };
    if (/\.(xlsx|xlsm|xls)$/i.test(p)) {
      var all = L.readExcelAll(p), pick = null, bestN = -1;
      res.sheets = all.names;
      if (sheetName && all.rows[sheetName]) pick = sheetName;
      // the sheet with drawing numbers in Column A wins (a plain list), then the one with the most numbers
      else for (var i = 0; i < all.names.length; i++) { var dc = docCount(all.rows[all.names[i]]), n = dc.n ? dc.n + (dc.col == 0 ? 1e6 : 0) : 0; if (n > bestN) { bestN = n; pick = all.names[i]; } }
      res.sheet = pick || ""; res.table = pick ? all.rows[pick] : [];
    } else { res.table = L.parseCsv(L.readText(p)); res.sheets = ["(CSV)"]; res.sheet = "(CSV)"; }
    var t = res.table;
    for (var r = 0; r < Math.min(30, t.length) && res.headRow < 0; r++) for (var c = 0; c < t[r].length; c++) if (NAME_WORDS.indexOf(L.trim(t[r][c]).toLowerCase()) >= 0) { res.headRow = r; break; }
    // also "Drawing Number (without revision)" and the like
    for (var r2 = 0; r2 < Math.min(30, t.length) && res.headRow < 0; r2++) for (var c2 = 0; c2 < t[r2].length; c2++) if (NAME_WORDS.indexOf(L.trim(("" + t[r2][c2]).replace(/\([^)]*\)/g, "")).toLowerCase()) >= 0) { res.headRow = r2; break; }
    var width = 0; for (var w = 0; w < Math.min(t.length, 300); w++) width = Math.max(width, t[w].length);
    var letters = function (i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
    for (var h = 0; h < width; h++) { var name = res.headRow >= 0 ? L.trim((t[res.headRow] || [])[h]) : ""; res.head.push(name || "Column " + letters(h)); }
    res.numCol = docCount(t.slice(res.headRow + 1)).col;
    return res;
  };
  /* which column is which in a list read by readList. saved = earlier choices { name, title, rev, fmt, folder, tower, typo, model },
     guess = true to work it out again. Headings decide when there are any; without a heading row the cells do
     (number column, the text column next to it, Tower 1 / T1, 1BRA, 21000). */
  L.listColumns = function (list, saved, guess) {
    saved = saved || {};
    var head = list.head, t = list.table, hr = list.headRow, used = {}, out = {};
    var find = function (key, words) {
      var got = "";
      if (!guess && saved[key] && head.indexOf(saved[key]) >= 0) got = saved[key];
      else if (hr >= 0) {
        for (var w = 0; w < words.length && !got; w++) for (var h = 0; h < head.length; h++) if (!used[head[h]] && head[h].toLowerCase() == words[w]) { got = head[h]; break; }
        for (var w2 = 0; w2 < words.length && !got; w2++) for (var h2 = 0; h2 < head.length; h2++) if (!used[head[h2]] && head[h2].toLowerCase().indexOf(words[w2]) >= 0) { got = head[h2]; break; }
      }
      if (got) used[got] = 1;
      out[key] = got;
    };
    find("name", NAME_WORDS); if (!out.name) { out.name = list.numCol >= 0 ? head[list.numCol] : (head[0] || ""); used[out.name] = 1; }
    find("tower", ["tower", "building", "block", "bldg"]);
    find("typo", ["typology", "unit type", "apartment type", "unit"]);
    find("model", ["model", "model no", "model number", "model ref"]);
    find("rev", ["revision", "rev", "rev.", "current revision", "issue rev"]);
    find("fmt", ["file types", "file type", "format", "formats", "type", "file format"]);
    find("folder", ["folder", "subfolder", "location", "path"]);
    find("title", ["title", "description", "drawing title", "document title"]);
    if (hr < 0) {
      if (!out.title) { var nc = head.indexOf(out.name) + 1, n = 0; for (var r = 0; r < Math.min(t.length, 200); r++) if (L.cell(t[r], nc)) n++; if (n) out.title = head[nc]; }
      if (guess || (!out.tower && !out.typo && !out.model)) {
        var taken = {}; taken[out.name] = 1; taken[out.title] = 1;
        var best = function (re) { var top = "", topN = 0; for (var c = 0; c < head.length; c++) { if (taken[head[c]]) continue; var hit = 0, all = 0;
            for (var r2 = 0; r2 < Math.min(t.length, 300); r2++) { var v = L.cell(t[r2], c); if (!v || /^(0|-+|#?n\/a)$/i.test(v)) continue; all++; if (re.test(v)) hit++; }
            if (all && hit / all >= 0.6 && hit > topN) { top = head[c]; topN = hit; } } if (top) taken[top] = 1; return top; };
        out.tower = best(/^(tower|twr|t|building|bldg|block|blk)\s*[-_.]?\s*\d+[a-z]?$|^podium$/i);
        out.typo = best(/^(\d+\s*-?\s*b(ed)?r?(oom)?s?\s*[a-z]?\d*|studio\s*[a-z]?\d*|ph\s*[a-z]?\d*|penthouse.*|duplex.*|\d[a-z]{2,4}\d*)$/i);
        out.model = best(/^(\d{3,6}|[a-z0-9]+([-_][a-z0-9]*){3,}-?)$/i);
      }
    }
    return out;
  };
  /* a value that is only a formula leftover (0, -, #N/A...) */
  L.isBlankish = function (v) { return !v || /^(0|-+|#?n\/a|#ref!|#value!|#name\?)$/i.test(L.trim(v)); };
  L.col = function (head, names) {
    for (var i = 0; i < head.length; i++) { var h = L.trim(head[i]).toLowerCase(); for (var j = 0; j < names.length; j++) if (h == names[j].toLowerCase()) return i; }
    return -1;
  };
  L.cell = function (row, i) { return i >= 0 && i < row.length ? L.trim(row[i]) : ""; };

  /* ---------- icons: simple line icons (24 x 24, drawn with the text colour) ----------
     L.icon("tasks") -> '<svg ...>'.  Same look on every PC (emoji differ between Windows versions). */
  L.ICONS = {
    home: "M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10", launch: "M5 19l3-3M9 15l-3-1 2-4 4-1M14 9l1 4-4 2M14 9c2-4 5-5 7-5 0 2-1 5-5 7M15 13c0 2-1 3-1 3", tasks: "M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h11",
    taskcheck: "M4 12l3 3 6-6M14 7h6M14 12h6M14 17h6", coord: "M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 100-8 4 4 0 000 8z", delegate: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M16 3.5a4 4 0 010 7.5M18 15a5 5 0 014 5v1", transmittal: "M3 11l18-8-8 18-2-8-8-2zM11 13l10-10",
    register: "M5 4h11l3 3v13H5zM9 9h7M9 13h7M9 17h4", check: "M3 7h6l2 2h10v10H3zM9 14l2 2 4-4", files: "M7 3h7l5 5v13H7zM14 3v5h5M4 7v14h11", folders: "M3 5h6l2 2h10v4H3zM3 11h18v8H3zM7 15h4",
    settings: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2l-1-2-3 1 .2 2L6 8.3 4 8l-1 3 2 1v0l-2 1 1 3 2-.2 1.3 1.3L7 19l3 1 1-2h2l1 2 3-1-.2-2 1.3-1.3 2 .2 1-3z",
    search: "M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5", bell: "M6 9a6 6 0 0112 0c0 6 3 7 3 7H3s3-1 3-7M10 20a2 2 0 004 0", project: "M4 21V5l8-3 8 3v16M9 21v-5h6v5M8 8h2M14 8h2M8 12h2M14 12h2",
    history: "M4 5v5h5M4.5 10a8 8 0 111 6M12 8v5l3 2", report: "M4 20V10M10 20V4M16 20v-7M22 20H2", find: "M10 17a7 7 0 100-14 7 7 0 000 14zM20 20l-5-5M7 10h6", superseded: "M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3",
    sun: "M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4", moon: "M21 13A9 9 0 1111 3a7 7 0 0010 10z",
    plus: "M12 5v14M5 12h14", chev: "M6 9l6 6 6-6", right: "M9 6l6 6-6 6", x: "M6 6l12 12M18 6L6 18", ok: "M5 12l5 5 9-10", warn: "M12 3l10 18H2zM12 10v4M12 17v.5", clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
    calendar: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4", users: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M17 11a3 3 0 100-6M18 15a5 5 0 013 5v1", zip: "M6 3h9l4 4v14H6zM11 3v2M11 7v2M11 11v2M10 15h2v3h-2z",
    model: "M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7", link: "M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1", inbox: "M3 13h5l1 3h6l1-3h5M5 5h14l2 8v6H3v-6z",
    tag: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01", compare: "M4 7h13l-3-3M20 17H7l3 3", note: "M5 3h10l4 4v14H5zM9 10h6M9 14h6M9 18h3", play: "M7 5l12 7-12 7z", globe: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4", refresh: "M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5", mail: "M3 6h18v12H3zM3 7l9 6 9-6", clip: "M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4",
    upload: "M12 16V4M7 9l5-5 5 5M4 20h16", download: "M12 4v12M7 11l5 5 5-5M4 20h16", timer: "M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4M9 2h6",
    pin: "M12 21s-7-6-7-12a7 7 0 0114 0c0 6-7 12-7 12zM12 11a2 2 0 100-4 2 2 0 000 4z", menu: "M4 6h16M4 12h16M4 18h16", star: "M12 3l2.8 5.8 6.2.9-4.5 4.3 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.7l6.2-.9z"
  };
  /* buttons written with an emoji at the front get the line icon instead (same look on every PC) */
  var EMO = { "\ud83d\udcc2": "folders", "\ud83d\udcc1": "folders", "\ud83d\udcd1": "files", "\ud83d\udccb": "clip", "\ud83d\udce8": "transmittal", "\ud83d\udce4": "upload", "\ud83d\udce5": "inbox", "\u2b06": "upload", "\ud83d\udd14": "bell",
    "\u2709": "mail", "\u2705": "check", "\ud83d\udd0e": "search", "\ud83d\udd0d": "search", "\ud83c\udff7": "tag", "\ud83d\udd04": "compare", "\ud83d\udcdd": "note", "\ud83d\udea6": "check", "\ud83d\udcd8": "register", "\ud83d\uddd1": "superseded",
    "\ud83d\udd17": "link", "\u2699": "settings", "\u25b6": "play", "\ud83d\udcc5": "calendar", "\ud83d\udc65": "users", "\ud83d\udcca": "report", "\ud83d\udce6": "zip", "\ud83d\udccc": "pin", "\u2606": "star", "\ud83d\udd58": "clock",
    "\ud83c\udf10": "globe", "\u270e": "edit", "\u21bb": "refresh", "\u23f1": "timer", "\ud83d\udcc4": "files", "\ud83d\udcd0": "register", "\ud83d\udce9": "mail", "\u2b07": "download", "\ud83d\udd8a": "edit", "\u25a6": "tasks", "\u2630": "tasks" };
  L.iconize = function (root) {
    if (!L.themeVars || !L.themeVars().studio) return;
    var bs = (root || document).getElementsByTagName("button");
    for (var i = 0; i < bs.length; i++) { var b = bs[i]; if (b.__ic || b.className.indexOf("btn") < 0) continue; b.__ic = 1;
      var t = b.firstChild; if (!t || t.nodeType != 3) continue; var v = t.nodeValue, k = v.charCodeAt(0) >= 0xd800 && v.charCodeAt(0) < 0xdc00 ? v.substring(0, 2) : v.charAt(0), n = EMO[k];
      if (!n) continue; var rest = v.substring(k.length).replace(/^\ufe0f/, "").replace(/^\s+/, ""); t.nodeValue = rest; var sp = document.createElement("span"); sp.innerHTML = L.icon(n, 16); b.insertBefore(sp.firstChild, t); }
  };
  (function () { var go = function () { try { L.iconize(); } catch (e) { } }, tm = null;
    if (window.MutationObserver) { try { new MutationObserver(function () { if (tm) return; tm = window.setTimeout(function () { tm = null; go(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { } }
    if (document.readyState == "complete") window.setTimeout(go, 0); else if (window.attachEvent) window.attachEvent("onload", go); else window.addEventListener("load", go, false); })();
  L.icon = function (n, size, cls) { var d = L.ICONS[n]; if (!d) return ""; size = size || 18;
    return '<svg class="ic' + (cls ? " " + cls : "") + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true"><path d="' + d + '"/></svg>'; };

  /* ---------- looks (same themes as QuickLaunch) ---------- */
  L.THEMES = {
    /* Ember: near-black, floating rounded panels, amber accent, pill buttons; the item you're on is a white pill that slides */
    ember: { name: "Ember", bg: "#0c0c0d", panel: "#18181b", hover: "#222226", text: "#f4f4f5", muted: "#8d8d95", line: "#27272b", accent: "#f59e0b", accent2: "#f97316", accText: "#111111", chip: "#232327", font: "'Segoe UI Variable Text','Segoe UI',Tahoma,sans-serif", r: 12, bw: 1, shadow: "none", big: "0 24px 60px rgba(0,0,0,.6)", studio: 1, ember: 1, ok: "#4ade80", warn: "#fbbf24", bad: "#f87171", side: "#161618", sideText: "#a1a1aa", sideMuted: "#5f5f66", sideHover: "#222226", pill: "#f4f4f5", pillText: "#111111", grad: "linear-gradient(135deg,#fbbf24 0%,#f59e0b 45%,#ea7a12 100%)", outer: "#0c0c0d" },
    emberlight: { name: "Ember Light", bg: "#f1f0ed", panel: "#ffffff", hover: "#f4f3f0", text: "#18181b", muted: "#71717a", line: "#e7e5e1", accent: "#ea8a0c", accent2: "#f97316", accText: "#ffffff", chip: "#f1f0ed", font: "'Segoe UI Variable Text','Segoe UI',Tahoma,sans-serif", r: 12, bw: 1, shadow: "0 1px 2px rgba(24,24,27,.05)", big: "0 24px 60px rgba(24,24,27,.18)", studio: 1, ember: 1, ok: "#15803d", warn: "#b45309", bad: "#dc2626", side: "#ffffff", sideText: "#52525b", sideMuted: "#a1a1aa", sideHover: "#f4f3f0", pill: "#18181b", pillText: "#ffffff", grad: "linear-gradient(135deg,#fbbf24 0%,#f59e0b 45%,#ea7a12 100%)", outer: "#e9e7e3" },
    glass: { name: "Glass", bg: "#0d0a09", panel: "rgba(255,255,255,.06)", hover: "rgba(255,255,255,.10)", text: "#f6f1ee", muted: "rgba(246,241,238,.6)", line: "rgba(255,255,255,.13)", accent: "#ff6a2b", accent2: "#ff4d2e", accText: "#ffffff", chip: "rgba(255,255,255,.09)", font: "'Segoe UI Variable Text','Segoe UI',Tahoma,sans-serif", r: 12, bw: 1, shadow: "inset 0 1px 0 rgba(255,255,255,.16),0 10px 28px rgba(0,0,0,.38)", big: "0 24px 60px rgba(0,0,0,.65)", studio: 1, ember: 1, glass: 1, ok: "#4ade80", warn: "#fbbf24", bad: "#ff6b6b", side: "rgba(255,255,255,.06)", sideText: "rgba(246,241,238,.74)", sideMuted: "rgba(246,241,238,.42)", sideHover: "rgba(255,255,255,.09)", pill: "rgba(255,255,255,.2)", pillText: "#ffffff", grad: "linear-gradient(135deg,#ff8a3d 0%,#ff5a1f 55%,#f0431c 100%)", outer: "#0d0a09", solid: "#1b1411", hi: "rgba(255,255,255,.16)", barBg: "rgba(255,255,255,.04)", inputBg: "rgba(0,0,0,.28)", rim: "0 0 34px rgba(255,106,43,.13)", cardImg: "linear-gradient(145deg,rgba(255,255,255,.10),rgba(255,255,255,.03))", glassBg: "radial-gradient(ellipse 70% 55% at 12% -5%,rgba(255,106,43,.30),transparent 60%),radial-gradient(ellipse 60% 50% at 100% 105%,rgba(255,150,60,.16),transparent 60%),linear-gradient(165deg,#1c1310 0%,#0d0a09 55%,#0a0807 100%)" },
    glasslight: { name: "Glass Light", bg: "#f1ebe6", panel: "rgba(255,255,255,.58)", hover: "rgba(255,255,255,.82)", text: "#2a1d16", muted: "rgba(42,29,22,.62)", line: "rgba(120,80,50,.17)", accent: "#f2561d", accent2: "#ff7a30", accText: "#ffffff", chip: "rgba(120,80,50,.09)", font: "'Segoe UI Variable Text','Segoe UI',Tahoma,sans-serif", r: 12, bw: 1, shadow: "inset 0 1px 0 rgba(255,255,255,.95),0 8px 26px rgba(150,90,40,.14)", big: "0 24px 60px rgba(120,70,30,.22)", studio: 1, ember: 1, glass: 1, ok: "#15803d", warn: "#b45309", bad: "#dc2626", side: "rgba(255,255,255,.55)", sideText: "#5a4538", sideMuted: "#9b8678", sideHover: "rgba(255,255,255,.75)", pill: "#2a1d16", pillText: "#ffffff", grad: "linear-gradient(135deg,#ff8a3d 0%,#ff5a1f 55%,#f0431c 100%)", outer: "#f1ebe6", solid: "#fffaf6", hi: "rgba(255,255,255,.9)", barBg: "rgba(255,255,255,.45)", inputBg: "rgba(255,255,255,.6)", rim: "0 0 30px rgba(255,138,61,.16)", cardImg: "linear-gradient(145deg,rgba(255,255,255,.88),rgba(255,255,255,.46))", glassBg: "radial-gradient(ellipse 70% 55% at 10% -5%,rgba(255,138,61,.38),transparent 60%),radial-gradient(ellipse 60% 50% at 100% 105%,rgba(255,190,120,.38),transparent 60%),linear-gradient(165deg,#fbf3ec,#efe5dd)" },
    studio: { name: "Studio", bg: "#f3f5f8", panel: "#ffffff", hover: "#eef3fb", text: "#16202e", muted: "#667385", line: "#e2e7ee", accent: "#2563eb", accent2: "#2563eb", accText: "#ffffff", chip: "#eef1f6", font: "'Segoe UI Variable Text','Segoe UI',Tahoma,sans-serif", r: 8, bw: 1, shadow: "0 1px 2px rgba(16,24,40,.06)", big: "0 18px 44px rgba(16,24,40,.18)", studio: 1, ok: "#15803d", warn: "#b45309", bad: "#dc2626", side: "#0f172a", sideText: "#cbd5e1", sideMuted: "#64748b", sideHover: "#1e293b" },
    studiodark: { name: "Studio Dark", bg: "#0b0f17", panel: "#121826", hover: "#1a2233", text: "#e5e9f0", muted: "#8a96a8", line: "#222b3b", accent: "#60a5fa", accent2: "#60a5fa", accText: "#0b1220", chip: "#1a2232", font: "'Segoe UI Variable Text','Segoe UI',Tahoma,sans-serif", r: 8, bw: 1, shadow: "none", big: "0 18px 44px rgba(0,0,0,.55)", studio: 1, ok: "#4ade80", warn: "#fbbf24", bad: "#f87171", side: "#070a10", sideText: "#cbd5e1", sideMuted: "#5b6678", sideHover: "#141b28" },
    light: { name: "Light", bg: "#f4f5f8", panel: "#ffffff", hover: "#eaf0fb", text: "#1d2330", muted: "#6b7385", line: "#dde2ea", accent: "#2f6fed", accText: "#ffffff", chip: "#e9ecf2", font: "'Segoe UI',Tahoma,sans-serif", r: 8, bw: 1, shadow: "0 1px 2px rgba(20,30,50,.07)", big: "0 16px 40px rgba(20,30,50,.25)", ok: "#1f8a4c", warn: "#a86500", bad: "#c0392b" },
    dark: { name: "Dark", bg: "#16181d", panel: "#1f2229", hover: "#2a2f3a", text: "#e8eaef", muted: "#9097a6", line: "#30343e", accent: "#5b9dff", accText: "#0b1220", chip: "#282c35", font: "'Segoe UI',Tahoma,sans-serif", r: 8, bw: 1, shadow: "none", big: "0 16px 40px rgba(0,0,0,.5)", ok: "#5fd38d", warn: "#ffcd75", bad: "#ff7b72" },
    blueprint: { name: "Blueprint", bg: "#0d2a4c", panel: "#12365f", hover: "#1a4679", text: "#e6f0ff", muted: "#9fb9dd", line: "#2b5a8f", accent: "#ffd166", accText: "#0d2a4c", chip: "#173f6d", font: "'Segoe UI',Tahoma,sans-serif", r: 4, bw: 1, shadow: "none", big: "0 16px 40px rgba(0,0,0,.45)", ok: "#5fd38d", warn: "#ffd166", bad: "#ff8a80" },
    retro: { name: "Retro 8-bit", bg: "#1a1c2c", panel: "#29366f", hover: "#3b5dc9", text: "#f4f4f4", muted: "#94b0c2", line: "#0b0c16", accent: "#ffcd75", accText: "#1a1c2c", chip: "#333c57", font: "'Lucida Console',Consolas,monospace", r: 0, bw: 2, shadow: "3px 3px 0 #0b0c16", big: "6px 6px 0 #0b0c16", retro: 1, ok: "#a7f070", warn: "#ffcd75", bad: "#ff6b6b" },
    gameboy: { name: "Retro Grey", bg: "#d6d2c8", panel: "#e8e5de", hover: "#f6f4ef", text: "#23233a", muted: "#6b6b7d", line: "#4a4a5e", accent: "#8b1c62", accText: "#ffffff", chip: "#cbc6ba", font: "'Lucida Console',Consolas,monospace", r: 0, bw: 2, shadow: "3px 3px 0 #4a4a5e", big: "6px 6px 0 #4a4a5e", retro: 1, ok: "#2e7d32", warn: "#9a5b00", bad: "#b13e53" },
    slate: { name: "Slate", bg: "#080b0f", panel: "#0f141a", hover: "#18202a", text: "#e7edf3", muted: "#7d8b99", line: "#1d2630", accent: "#3f86a8", accent2: "#5fa8c9", accText: "#ffffff", chip: "#141b23", font: "'Segoe UI',Tahoma,sans-serif", r: 10, bw: 1, shadow: "none", big: "0 16px 40px rgba(0,0,0,.55)", slate: 1, ok: "#4cc38a", warn: "#e5a94b", bad: "#e5645b" },
    slatelight: { name: "Slate Light", bg: "#eef2f5", panel: "#ffffff", hover: "#e6eef4", text: "#12202c", muted: "#5f6e7b", line: "#dde4ea", accent: "#2f7aa0", accent2: "#2f7aa0", accText: "#ffffff", chip: "#eaf0f4", font: "'Segoe UI',Tahoma,sans-serif", r: 10, bw: 1, shadow: "none", big: "0 16px 40px rgba(20,40,60,.18)", slate: 1, ok: "#22915c", warn: "#a86b00", bad: "#d0453b" },
    console: { name: "Retro Console", bg: "#dfe7f2", panel: "#c9d6ea", hover: "#f0f5fc", text: "#141b33", muted: "#5a6a90", line: "#1b2a6b", accent: "#1b2a6b", accText: "#f0f5fc", chip: "#d3deef", font: "'Lucida Console',Consolas,monospace", r: 0, bw: 2, shadow: "3px 3px 0 #1b2a6b", big: "6px 6px 0 #1b2a6b", retro: 1, ok: "#1f7a3a", warn: "#9a5b00", bad: "#b13e53" }
  };
  L.SIZES = { compact: { name: "Compact", fs: 12, row: 30 }, normal: { name: "Normal", fs: 13, row: 36 }, large: { name: "Large", fs: 15, row: 44 } };

  /* the shared look every tab page gets; a tab adds its own rules with {tokens} */
  L.BASE_CSS = [
    "*{box-sizing:border-box;margin:0;padding:0}",
    "html,body{height:100%;overflow:hidden}",
    "body{background:{bg};color:{text};font-family:{font};font-size:{fs}px;cursor:default}",
    "input,select,textarea{font:inherit;color:{text};background:{bg};border:{bw}px solid {line};border-radius:{r}px;outline:none}",
    "input,select{height:30px;padding:0 8px}textarea{padding:6px 8px}",
    "input:focus,select:focus,textarea:focus{border-color:{accent}}",
    "select option{background:{panel};color:{text}}",
    ".btn{height:30px;padding:0 12px;margin:0 6px 6px 0;font:inherit;font-weight:bold;cursor:pointer;white-space:nowrap;outline:none;overflow:visible;background:{panel};color:{text};border:{bw}px solid {line};border-radius:{r}px}",
    ".btn:hover{background:{hover}}",
    ".btn.primary{background:{accent};color:{accText};border-color:{accent}}",
    ".btn.on{background:{hover};border-color:{accent}}",
    ".btn.small{height:26px;padding:0 9px;font-size:.92em}",
    ".btn[disabled]{opacity:.45;cursor:default}",
    ".bar{padding:8px 12px 2px;background:{panel};border-bottom:{bw}px solid {line}}",
    ".bar2{padding:8px 12px 2px}",
    ".muted{color:{muted}}.ok{color:{ok}}.warn{color:{warn}}.bad{color:{bad}}",
    ".chip{display:inline-block;padding:4px 11px;margin:0 6px 6px 0;font-weight:bold;cursor:pointer;font-size:.92em;background:{chip};color:{muted};border-radius:{rc}px}",
    ".chip:hover{color:{text}}.chip.on{background:{accent};color:{accText}}",
    "table.grid{border-collapse:collapse;width:100%}",
    "table.grid th{position:relative;text-align:left;padding:6px 8px;font-size:.8em;text-transform:uppercase;letter-spacing:.4px;color:{muted};border-bottom:{bw}px solid {line};white-space:nowrap;background:{panel}}",
    "table.grid td{padding:5px 8px;border-bottom:1px solid {lineSoft};vertical-align:top}",
    "table.grid tr:hover td{background:{hover}}",
    "table.grid tr.sel td{background:{hover}}",
    ".h{font-weight:bold;margin:14px 0 6px}",
    "h2{font-size:1.3em;margin:0 0 8px}",
    ".ov{display:none;position:fixed;left:0;top:0;right:0;bottom:0;z-index:20;background:rgba(0,0,0,.45)}",
    ".card{width:560px;max-width:94%;margin:5vh auto 0;padding:16px 18px;max-height:88vh;overflow-y:auto;background:{panel};border:{bw}px solid {line};border-radius:{r2}px;box-shadow:{big}}",
    ".card h3{font-size:1.15em;margin-bottom:12px}",
    ".fld{margin-bottom:9px}.fld label{display:block;font-size:.78em;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px;color:{muted}}",
    ".fld input,.fld select,.fld textarea{width:100%}",
    ".row2{display:flex}.row2 .fld{flex:1 1 0px;min-width:0}.row2 .fld+.fld{margin-left:10px}",
    ".acts{display:flex;margin-top:12px}.sp{flex:1 1 0px}",
    "#menu{display:none;position:fixed;z-index:30;min-width:200px;padding:4px;background:{panel};border:{bw}px solid {line};border-radius:{r}px;box-shadow:{big}}",
    "#menu .mi{padding:7px 12px;cursor:pointer;white-space:nowrap;border-radius:{r}px}#menu .mi:hover{background:{accent};color:{accText}}",
    "#menu .sep{height:1px;margin:4px 6px;background:{line}}#menu .mi.on:before{content:'\\2713  '}",
    "#toast{position:fixed;right:18px;bottom:18px;z-index:40;padding:8px 16px;font-weight:bold;white-space:nowrap;display:none;background:{accent};color:{accText};border-radius:{r}px;box-shadow:0 6px 20px rgba(0,0,0,.3)}",
    "table.grid.fitm{table-layout:auto!important}table.grid.fitm td,table.grid.fitm th{white-space:nowrap!important}",
    "table.grid.fit td{white-space:normal;word-wrap:break-word;overflow:hidden;line-height:1.4}table.grid.fit td.fz{white-space:nowrap}",
    "table.grid td.code,table.grid td.code input{font-family:{mono};font-size:1.04em;letter-spacing:0}table.grid td.code b{font-weight:bold}",
    "table.grid .fz{position:relative;z-index:1;white-space:nowrap}table.grid td.fz{background-color:{bg}}table.grid th.fz{z-index:2}",
    "table.grid .fzl{border-right:2px solid {line}}",
    "table.grid tr.fhr th{position:relative;z-index:4;border-bottom:{bw}px solid {line};background-color:{panel}}table.grid tr.fhr th.fz{z-index:5}",
    ".fhc{position:fixed;z-index:8;display:none;overflow:hidden;box-shadow:0 3px 6px rgba(0,0,0,.18)}.fhc table.grid{margin-top:0;margin-bottom:0}",
    "table.grid .rn{text-align:right;color:{muted};font-weight:normal;padding-right:8px}table.grid td.rn{font-size:.9em}",
    "td.ti{font-size:.82em;padding-left:4px;padding-right:4px;color:{text}}th.ti{font-size:.75em}td.ti.mo{max-width:150px;overflow:hidden;text-overflow:ellipsis}.mlk{cursor:pointer;text-decoration:underline;color:{accent}}.mlk:hover{color:{text}}",
    "table.grid th .rz{position:absolute;right:-3px;top:0;bottom:0;width:8px;cursor:col-resize;z-index:3}table.grid th .rz:hover{background:{accent}}",
    "#toast .undo{display:inline-block;margin-left:14px;padding:1px 10px;cursor:pointer;text-decoration:underline}",
    ".scroll{overflow:auto}",
    "#datePop{display:none;position:fixed;z-index:35;width:268px;padding:8px;background:{panel};border:{bw}px solid {line};border-radius:{r}px;box-shadow:{big}}",
    ".dpH{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}.dpB{cursor:pointer;padding:3px 8px;border-radius:{r}px;font-weight:bold}.dpB:hover{background:{hover}}",
    ".dpT{width:100%;border-collapse:collapse}.dpT th{font-size:.75em;color:{muted};padding:2px 0;text-align:center}.dpT td{text-align:center;padding:4px 0;cursor:pointer;border-radius:{r}px}",
    ".dpT td.dpD:hover{background:{hover}}.dpT td.dpN{color:{accent};font-weight:bold}.dpT td.dpS{background:{accent};color:{accText};font-weight:bold}",
    ".dpF{display:flex;justify-content:space-between;margin-top:6px;border-top:1px solid {line};padding-top:5px;font-size:.85em;white-space:nowrap}.dpF .dpB{padding:3px 5px}",
    "a{color:{accent}}"
  ];
  /* Smooth mode (Settings, on by default): no animations, lighter shadows, nothing that repaints the whole window - the old HTA engine draws in software */
  L.smooth = function () { return L.settings().smooth !== false; };
  L.themeVars = function () {
    var s = L.settings(), t = L.THEMES[s.theme] || L.THEMES.ember, z = L.SIZES[s.size] || L.SIZES.normal, v = {};
    for (var a in t) v[a] = t[a]; for (var b in z) v[b] = z[b];
    v.rc = t.r ? 99 : 0; v.r2 = t.r ? t.r + 2 : 0; v.lineSoft = t.retro ? "rgba(0,0,0,.25)" : t.line;
    // soft see-through versions of the status colours, for highlighted cells (follow every look)
    var soft = function (hex, a) { var h = ("" + hex).replace("#", ""); if (h.length == 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2); return "rgba(" + parseInt(h.substring(0, 2), 16) + "," + parseInt(h.substring(2, 4), 16) + "," + parseInt(h.substring(4, 6), 16) + "," + a + ")"; };
    v.ok = v.ok || "#1f8a4c"; v.warn = v.warn || "#a86500"; v.bad = v.bad || "#c0392b"; v.accent2 = v.accent2 || v.accent;
    // fixed-width font for codes (drawing numbers, revisions, IDs, file names): Consolas is on every Windows PC
    v.mono = t.retro ? t.font : "Consolas,'Cascadia Mono','Lucida Console',monospace";
    v.okSoft = soft(v.ok, .18); v.warnSoft = soft(v.warn, .2); v.badSoft = soft(v.bad, .2); v.accSoft = soft(v.accent, .12);
    v.rowAlt = t.glass ? (t.bg == "#0d0a09" ? "rgba(255,255,255,.035)" : "rgba(255,255,255,.35)") : t.ember ? (t.bg == "#0c0c0d" ? "#1b1b1e" : "#fbfaf8") : t.studio ? (t.bg == "#0b0f17" ? "#0f1420" : "#fafbfd") : "transparent";
    v.side = v.side || v.panel; v.sideText = v.sideText || v.text; v.sideMuted = v.sideMuted || v.muted; v.sideHover = v.sideHover || v.hover; v.sideHi = t.ember ? v.text : t.side ? "#ffffff" : v.text; v.pill = t.pill || v.accent; v.pillText = t.pillText || v.accText; v.grad = t.grad || v.accent; v.outer = t.outer || v.side; v.sideLine = t.side ? t.side : v.line;
    if (L.smooth()) { v.smooth = 1; if (t.glass) { v.shadow = "inset 0 1px 0 " + v.hi; v.rim = "0 0 0 0 transparent"; } }
    return v;
  };
  function setCss(el, css) { if (el.styleSheet && typeof el.styleSheet.cssText == "string") el.styleSheet.cssText = css; else el.textContent = css; }
  /* puts the theme's colours into the page; call again after a theme change */
  L.applyLook = function (extraRules) {
    if (extraRules) L._extra = extraRules;
    var v = L.themeVars(), rules = L.BASE_CSS.slice(0), extra = L._extra || [];
    if (v.retro) rules.push(".btn,.chip.on{box-shadow:{shadow}}.btn:active{box-shadow:none}");
    /* Slate: pill buttons, quieter table headings, softer cards (the "project dashboard" look) */
    if (v.slate) rules.push(".btn{border-radius:99px}.btn.on{background:{chip};border-color:{accent2};color:{text}}",
      "table.grid th{text-transform:none;letter-spacing:0;font-size:.85em}",
      ".card{border-radius:16px}#toast{border-radius:12px}");
    /* Studio: the new look - quiet surfaces, clear buttons, soft cards, readable tables */
    if (v.studio) rules.push(
      "body{-webkit-font-smoothing:antialiased}svg.ic{vertical-align:-4px;flex:none}.btn svg.ic{margin:0 5px 0 -2px;vertical-align:-4px}",
      ".btn{height:32px;padding:0 13px;border-radius:8px;font-weight:600;box-shadow:{shadow};transition:background .12s,border-color .12s}.btn:hover{border-color:#c9d3e0}",
      ".btn.primary{box-shadow:0 1px 2px rgba(37,99,235,.35)}.btn.primary:hover{filter:brightness(1.07)}.btn.on{background:{accSoft};border-color:{accent};color:{accent}}",
      ".btn.small{height:28px;padding:0 10px}",
      ".bar{padding:10px 16px 4px;border-bottom:1px solid {line};background:{panel}}.bar2{padding:10px 16px 4px}",
      "input,select{height:32px;border-radius:8px}input:focus,select:focus,textarea:focus{border-color:{accent};box-shadow:0 0 0 3px {accSoft}}",
      ".chip{border-radius:99px;padding:4px 12px;font-weight:600}.chip.on{background:{accent};color:{accText}}",
      "table.grid th{text-transform:none;letter-spacing:0;font-size:.82em;font-weight:600;padding:8px 10px;background:{bg}}",
      "table.grid td{padding:7px 10px;border-bottom:1px solid {line}}table.grid tr:nth-child(even){background:{rowAlt}}table.grid td.fz{background-color:{panel}}",
      ".card{border-radius:14px;padding:20px 22px}.card h3{font-size:1.2em;font-weight:600}",
      ".fld label{text-transform:none;letter-spacing:0;font-size:.85em;font-weight:600}",
      "#menu{border-radius:10px;padding:6px}#menu .mi{border-radius:6px}#menu .mi:hover{background:{accSoft};color:{text}}",
      "#toast{border-radius:10px;background:{side};color:#fff}h2{font-weight:600;font-size:1.35em}",
      /* a row of views (Folder Check, Transmittal...): a slim tab strip */
      ".vtabs{padding:0 12px!important;white-space:nowrap;overflow-x:auto;overflow-y:hidden;background:{panel};border-bottom:1px solid {line}}.vtabs .btn{height:44px;margin:0;padding:0 9px;border:0;border-radius:0;background:transparent;box-shadow:none;color:{muted};border-bottom:2px solid transparent}.vtabs .btn:hover{color:{text};background:transparent}.vtabs .btn.on{color:{accent};border-bottom-color:{accent};background:transparent}");
    /* Ember: pill buttons, the amber gradient for the main button, rounder cards and fields */
    if (v.ember) rules.push(
      ".btn{border-radius:99px;padding:0 15px;font-weight:600}.btn.small{padding:0 11px}.btn:hover{border-color:{accent}}",
      ".btn.primary{background:{grad};border:0;color:#16120a;box-shadow:0 4px 14px rgba(245,158,11,.28)}.btn.primary:hover{filter:brightness(1.06)}",
      ".btn.on{background:{pill};color:{pillText};border-color:{pill}}",
      "input,select{border-radius:99px;padding:0 12px}textarea{border-radius:12px}.card{border-radius:20px}",
      ".chip{background:{chip};color:{muted}}.chip.on{background:{pill};color:{pillText}}",
      ".bar{background:{bg};border-bottom:1px solid {line}}",
      ".vtabs{background:{bg}}.vtabs .btn{border-radius:0}.vtabs .btn.on{color:{text};border-bottom-color:{accent}}",
      "table.grid th{background:{panel};color:{muted}}#toast{background:{pill};color:{pillText};border-radius:99px;padding:9px 18px}",
      "#menu{border-radius:14px}");
    /* Glass: translucent panels with a lit edge over a soft glow (the old IE engine can't blur what is behind, so the "frost" is painted) */
    if (v.glass) rules.push(
      "html,body{background-color:{outer}}body{background-image:{glassBg}}",
      "input,select,textarea{background:{inputBg}}select option{background:{solid};color:{text}}",
      ".btn{background:linear-gradient(180deg,{hi},rgba(255,255,255,.03));box-shadow:inset 0 1px 0 {hi}}.btn.primary{background:{grad};color:#fff;box-shadow:0 6px 18px rgba(255,90,31,.35),inset 0 1px 0 rgba(255,255,255,.35)}.btn.on{background:{pill}}",
      ".card,.box,.kpi,.cd,.wc,.mc,.pk,.og,.dc{background-image:{cardImg}!important;border:1px solid {line};box-shadow:{shadow}}",
      ".board .col{background-image:{cardImg}!important;border:1px solid {line}}",
      ".kpi,.cd,.mc,.pk,.dc,.wc{transition:transform .2s,border-color .2s}.kpi:hover,.cd:hover,.mc:hover,.pk:hover,.dc:hover{transform:translateY(-3px)}",
      ".bar,.vtabs{background:{barBg}}",
      "table.grid th,table.grid td.fz,.fhc th{background:{solid}}",
      "#menu,.ov .card,#nd{background-color:{solid}!important;border:1px solid {line}}#toast{background:{solid};color:{text};border:1px solid {line}}",
      ".chip.on{background:{pill}}");
    /* Smooth: instant (no transitions / animations / hover lift); glass lists sit on a solid layer so scrolling doesn't re-blend a gradient */
    if (v.smooth) rules.push("*:not(#pill){-ms-transition:none!important;transition:none!important;animation:none!important}",
      ".kpi:hover,.cd:hover,.mc:hover,.pk:hover,.dc:hover,.wc:hover,#heroP:hover{transform:none!important}");
    if (v.smooth && v.glass) rules.push("#res,#main,#docs,#hRes,.pl,.ml,#tfDrop{background-color:{solid}!important}");
    rules = rules.concat(extra);   // the tab's own rules last: they win
    var el = document.getElementById("ltTheme");
    if (!el) { el = document.createElement("style"); el.id = "ltTheme"; document.getElementsByTagName("head")[0].appendChild(el); }
    setCss(el, rules.join("\n").replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined ? v[k] : m; }));
    return v;
  };

  /* ---------- pop-up menu ---------- */
  var acts = [];
  L.menu = function (x, y, items) {
    var m = document.getElementById("menu");
    if (!m) {
      m = document.createElement("div"); m.id = "menu"; document.body.appendChild(m);
      m.onclick = function (e) { var it = L.up(e.target || e.srcElement, "data-mi"); if (!it) return; var fn = acts[+it.getAttribute("data-mi")]; L.hideMenu(); if (fn) fn(); };
      document.attachEvent ? document.attachEvent("onmousedown", outside) : document.addEventListener("mousedown", outside, false);
    }
    acts = []; var h = "";
    for (var i = 0; i < items.length; i++) {
      if (items[i] == "-") { h += '<div class="sep"></div>'; continue; }
      acts.push(items[i].fn);
      h += '<div class="mi' + (items[i].on ? " on" : "") + '" data-mi="' + (acts.length - 1) + '">' + items[i].label + "</div>";
    }
    m.innerHTML = h; m.style.display = "block";
    var w = m.offsetWidth, hh = m.offsetHeight, W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
    m.style.left = Math.max(4, Math.min(x, W - w - 4)) + "px"; m.style.top = Math.max(4, Math.min(y, H - hh - 4)) + "px";
  };
  function outside(e) { var m = document.getElementById("menu"), t = e.target || e.srcElement; while (t) { if (t == m) return; t = t.parentNode; } L.hideMenu(); }
  L.hideMenu = function () { var m = document.getElementById("menu"); if (m) m.style.display = "none"; };

  /* ---------- pop-up calendar for date boxes (dd/mm/yyyy) ----------
     L.datePicker(test): a click in any text box where test(input) is true opens a small calendar under it.
     Typing still works. Works for rows added later too (one handler on the page). */
  var dp = null, dpIn = null, dpM = null;
  /* reads 25/12/2026, 25/12, 2026-12-25, 25 Dec 2026, Fri 25 Dec (2026.12.94) */
  var DPMON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  function dpParse(s) { s = ("" + (s || "")).replace(/^\s+|\s+$/g, ""); var m, y, d, now = new Date();
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) d = new Date(+m[1], +m[2] - 1, +m[3]);
    else if ((m = /^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?$/.exec(s))) { y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000; d = new Date(y, +m[2] - 1, +m[1]); }
    else if ((m = /^(?:[a-z]{3,9},?\s+)?(\d{1,2})\s+([a-z]{3})[a-z]*\.?(?:\s+(\d{4}))?$/i.exec(s)) && DPMON[m[2].toLowerCase()] != null) d = new Date(m[3] ? +m[3] : now.getFullYear(), DPMON[m[2].toLowerCase()], +m[1]);
    return d && !isNaN(d.getTime()) ? d : null; }
  function dpDraw() {
    var sel = dpParse(dpIn.value), t = new Date(), y = dpM.getFullYear(), mo = dpM.getMonth(), first = new Date(y, mo, 1), start = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
    var h = '<div class="dpH"><span class="dpB" data-dp="-12" title="A year back">&laquo;</span><span class="dpB" data-dp="-1" title="Month back">&#9664;</span><b>' + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][mo] + " " + y + '</b><span class="dpB" data-dp="1" title="Next month">&#9654;</span><span class="dpB" data-dp="12" title="A year on">&raquo;</span></div><table class="dpT"><tr>';
    var wd = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]; for (var w = 0; w < 7; w++) h += "<th>" + wd[w] + "</th>"; h += "</tr><tr>";
    for (var b = 0; b < start; b++) h += "<td></td>";
    for (var d = 1; d <= days; d++) {
      var c = "dpD"; if (sel && sel.getFullYear() == y && sel.getMonth() == mo && sel.getDate() == d) c += " dpS"; else if (t.getFullYear() == y && t.getMonth() == mo && t.getDate() == d) c += " dpN";
      h += '<td class="' + c + '" data-day="' + d + '">' + d + "</td>"; if ((start + d) % 7 == 0 && d < days) h += "</tr><tr>";
    }
    h += '</tr></table><div class="dpF"><span class="dpB" data-dp="today">Today</span><span class="dpB" data-dp="tmw">Tomorrow</span><span class="dpB" data-dp="fri">Friday</span><span class="dpB" data-dp="week">+1 week</span><span class="dpB" data-dp="clear">Clear</span></div>';
    dp.innerHTML = h;
  }
  /* writes the date the way the box expects it (YYYY-MM-DD boxes stay ISO), then tells the page like typing + leaving the box would */
  function dpSet(d) { var inp = dpIn, iso = /yyyy-mm-dd/i.test(inp.getAttribute("placeholder") || "") || /^\d{4}-\d\d-\d\d$/.test(inp.value);
    inp.value = d ? (iso ? d.getFullYear() + "-" + L.pad(d.getMonth() + 1) + "-" + L.pad(d.getDate()) : L.pad(d.getDate()) + "/" + L.pad(d.getMonth() + 1) + "/" + d.getFullYear()) : ""; L.hideDate();
    try { if (inp.onchange) inp.onchange(); else if (document.createEvent) { var ev = document.createEvent("HTMLEvents"); ev.initEvent("change", true, true); inp.dispatchEvent(ev); } else if (inp.fireEvent) inp.fireEvent("onchange"); } catch (e) { }
    try { if (document.createEvent) { var ev2 = document.createEvent("HTMLEvents"); ev2.initEvent("input", true, true); inp.dispatchEvent(ev2); } } catch (e2) { } }
  L.hideDate = function () { if (dp) dp.style.display = "none"; dpIn = null; };
  L.showDate = function (inp) {
    if (!dp) {
      dp = document.createElement("div"); dp.id = "datePop"; document.body.appendChild(dp);
      dp.onmousedown = function (e) { e = e || window.event; if (e.preventDefault) e.preventDefault(); e.returnValue = false; e.cancelBubble = true; if (e.stopPropagation) e.stopPropagation(); return false; };
      dp.onclick = function (e) {
        var ev = e || window.event; ev.cancelBubble = true; if (ev.stopPropagation) ev.stopPropagation();
        var el = (e || window.event).target || (e || window.event).srcElement, b = L.up(el, "data-dp"), dd = L.up(el, "data-day");
        if (dd) dpSet(new Date(dpM.getFullYear(), dpM.getMonth(), +dd.getAttribute("data-day")));
        else if (b) { var a = b.getAttribute("data-dp"), n = new Date(); n = new Date(n.getFullYear(), n.getMonth(), n.getDate());
          if (a == "today") dpSet(n); else if (a == "tmw") dpSet(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1)); else if (a == "fri") dpSet(new Date(n.getFullYear(), n.getMonth(), n.getDate() + ((12 - n.getDay()) % 7 || 7)));
          else if (a == "week") dpSet(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 7)); else if (a == "clear") dpSet(null);
          else { dpM = new Date(dpM.getFullYear(), dpM.getMonth() + (+a), 1); dpDraw(); } }
      };
    }
    dpIn = inp; var s = dpParse(inp.value) || new Date(); dpM = new Date(s.getFullYear(), s.getMonth(), 1); dpDraw(); dp.style.display = "block";
    var r = inp.getBoundingClientRect(), W = document.documentElement.clientWidth, H = document.documentElement.clientHeight, w = dp.offsetWidth, h = dp.offsetHeight;
    dp.style.left = Math.max(4, Math.min(r.left, W - w - 4)) + "px"; dp.style.top = (r.bottom + h + 4 > H && r.top - h - 2 > 0 ? r.top - h - 2 : r.bottom + 2) + "px";
  };
  /* one set of listeners per page; each call adds its own test (the core one covers every date box) */
  var DPT = [];
  function dpIs(t) { if (!t || t.tagName != "INPUT") return false; for (var i = 0; i < DPT.length; i++) { try { if (DPT[i](t)) return true; } catch (e) { } } return false; }
  L.datePicker = function (test) {
    DPT.push(test); if (DPT.length > 1) return;
    var h = function (e) {
      e = e || window.event; var t = e.target || e.srcElement;
      if (dpIs(t)) { if (dpIn != t) L.showDate(t); return; }
      if (dp && dp.style.display == "block") { var x = t; while (x) { if (x == dp) return; x = x.parentNode; } L.hideDate(); }
    };
    var k = function (e) { e = e || window.event; if (dpIn && (e.keyCode == 27 || e.keyCode == 9)) L.hideDate(); };
    var f = function (e) { e = e || window.event; var t = e.target || e.srcElement; if (dpIs(t) && dpIn != t) L.showDate(t); };   /* Tab into a date box opens it too */
    if (document.attachEvent) { document.attachEvent("onclick", h); document.attachEvent("onkeydown", k); document.attachEvent("onfocusin", f); } else { document.addEventListener("click", h, false); document.addEventListener("keydown", k, false); document.addEventListener("focusin", f, false); }
  };
  /* every date box in every tab gets the calendar (2026.12.94, Lew): a box is a date box when it says so (data-date),
     its hint is dd/mm/yyyy or YYYY-MM-DD, or its name ends in Date / Due / Start / End (or the known short names). data-nodate = never */
  L.parseAnyDate = dpParse;
  L.isDateBox = function (i) { if (!i || i.tagName != "INPUT" || i.readOnly || i.disabled) return false; var ty = (i.getAttribute("type") || "text").toLowerCase(); if (ty != "text" && ty != "date" && ty != "search") return false;
    if (i.getAttribute("data-nodate") != null) return false; if (ty == "date") return false; if (i.getAttribute("data-date") != null) return true;
    if (/dd\/mm|yyyy/i.test(i.getAttribute("placeholder") || "") || i.getAttribute("data-ckf") == "due") return true;
    return /[a-z](Date|Due|Start|End)$/.test(i.id || "") || /^(dFrom|dTo|scS|scF|mD)$/.test(i.id || "") || /(^| )(sD|iD|dt)( |$)/.test(i.className || ""); };
  L.datePicker(L.isDateBox);

  /* ---------- Drawing Register (made in the Drawing Register tab), for other tabs to look drawings up ----------
     L.register() gives null, or { name, find(numberOrFileName) -> { number, title, cat, tower, typo, model } or null } */
  /* the taskbar icon: Windows only finds the window icon by a full path, and the Toolbox folder can move.
     So LewsToolbox.hta always points at one fixed place (below), and each time the Toolbox opens it copies its
     icon there (one plain .ico file; nothing else is written there). Returns "ok", "copied" or "failed". */
  L.ICON_DIR = "C:\\Users\\Public\\Documents\\LewsToolbox"; L.ICON_FILE = L.ICON_DIR + "\\LewsToolbox.ico";
  L.iconSetup = function () {
    try {
      var src = L.appDir() + "\\LewsToolbox.ico"; if (!fso.FileExists(src)) return "failed";
      if (fso.FileExists(L.ICON_FILE) && fso.GetFile(L.ICON_FILE).Size == fso.GetFile(src).Size) return "ok";
      L.mkdirs(L.ICON_DIR); fso.CopyFile(src, L.ICON_FILE, true); return "copied";
    } catch (e) { return "failed"; }
  };
  L.registerIndex = function () { return L.readJson(L.dataPath("register.json"), null) || { projects: [], current: "" }; };
  L.registerFile = function (id) { return L.dataPath("register\\" + id + ".json"); };
  L.register = function (id) {
    var ix = L.registerIndex(); id = id || ix.current; if (!id) return null;
    var name = ""; for (var i = 0; i < ix.projects.length; i++) if (ix.projects[i].id == id) name = ix.projects[i].name;
    var P = L.readJson(L.registerFile(id), null); if (!P || !P.drawings) return null;
    var D = P.drawings, seq = {}, cnt = {}, mm = {}, up = function (x) { return L.trim(x).toUpperCase().replace(/\s*-\s*/g, " - ").replace(/\s+/g, " "); };
    for (var m = 0; m < (P.models || []).length; m++) { var mk = up(P.models[m].tower) + "|" + up(P.models[m].typo); if (!mm[mk]) mm[mk] = P.models[m].model; }
    for (var k in D) if (D.hasOwnProperty(k)) { var ns = k.split(/[-_ .]+/); for (var j = 0; j < ns.length; j++) if (/^\d{3,}$/.test(ns[j])) { seq[ns[j]] = k; cnt[ns[j]] = (cnt[ns[j]] || 0) + 1; } }
    return { name: name, id: id,
      list: function () { var o = []; for (var k4 in D) if (D.hasOwnProperty(k4)) { var d4 = D[k4]; o.push({ key: k4, number: d4.num || k4, title: d4.title || "", link: d4.link || "", cat: d4.cat || "", tower: d4.tower || "", typo: d4.typo || "", inMidp: d4.inMidp !== false, rev: d4.rev || "", scope: d4.scope || "" }); } return o; },
      /* your own drawing sets (Drawing Register > My sets): [{ id, name, keys: [drawing keys] }] */
      sets: function () { return P.sets || []; },
      /* where a model opens: its link in the models table, or from an imported drawing list (Path column), or a file named like it
         in the models folder; ACC folder paths are found under "ACC on this PC". "" = no link */
      modelLink: function (model) {
        var U = function (x) { return L.trim(x || "").toUpperCase(); };
        model = U(model); if (!model) return ""; var S = P.setup || {}, raw = [];
        for (var i = 0; i < (P.models || []).length; i++) if (P.models[i].link && U(P.models[i].model) == model) raw.push(P.models[i].link);
        if ((P.modelLinks || {})[model]) raw.push(P.modelLinks[model]);
        for (var j = 0; j < raw.length; j++) { var l = L.trim(raw[j]);
          if (/^https?:\/\//i.test(l) || /^[a-z]:[\\\/]|^\\\\/i.test(l)) return l;
          if (/^(acc|bim360|www)\./i.test(l)) return "https://" + l;
          if (S.accRoot && fso.FolderExists(S.accRoot)) { var ps = l.replace(/^[\\\/]+/, "").split(/[\\\/]+/); for (var k = 0; k < ps.length - 1; k++) { var p = S.accRoot + "\\" + ps.slice(k).join("\\"); if (fso.FileExists(p) || fso.FolderExists(p)) return p; } } }
        if (S.modelsDir && fso.FolderExists(S.modelsDir)) {
          if (!this._mf) { var mf = this._mf = [], walk = function (d, depth) { var fo; try { fo = fso.GetFolder(d); } catch (e) { return; } var e2 = new Enumerator(fo.Files); for (; !e2.atEnd(); e2.moveNext()) { var n = "" + e2.item().Name; if (/\.(rvt|nwd|nwc|ifc)$/i.test(n) && !/\.\d{4}\.rvt$/i.test(n)) mf.push({ n: up(n), p: "" + e2.item().Path }); }
              if (depth < 4) { var s2 = new Enumerator(fo.SubFolders); for (; !s2.atEnd(); s2.moveNext()) walk("" + s2.item().Path, depth + 1); } }; walk(S.modelsDir, 0); }
          var best = null; for (var q = 0; q < this._mf.length; q++) if (this._mf[q].n.indexOf(model) >= 0 && (!best || /\.RVT$/.test(this._mf[q].n) && !/\.RVT$/.test(best.n))) best = this._mf[q];
          if (best) return best.p; }
        return "";
      },
      count: function () { var n = 0; for (var k2 in D) if (D.hasOwnProperty(k2)) n++; return n; },
      find: function (s) {
        s = L.trim(s).toUpperCase().replace(/\.[A-Z0-9]{2,4}$/, "").replace(/-+$/, "");
        var hit = function (k3) { var d = D[k3]; return d ? { key: k3, number: d.num || k3, title: d.title || "", rev: d.rev || "", inMidp: d.inMidp !== false, cat: d.cat || "", tower: d.tower || "", typo: d.typo || "", ok: !!d.ok, link: d.link || "", model: d.model || (d.typo && d.typo != "-" ? mm[up(d.tower) + "|" + up(d.typo)] || d.impModel || "" : ""), scope: d.scope || "", rec: d } : null; };
        var FX = P.fix || {};
        if (D[s]) return hit(s); if (FX[s] && D[FX[s]]) return hit(FX[s]);
        var p = s.split(/[-_]/); while (p.length > 2) { p.pop(); var b = p.join("-"); if (D[b]) return hit(b); if (FX[b] && D[FX[b]]) return hit(FX[b]); }
        var ns2 = s.split(/[-_ .]+/); for (var q = ns2.length - 1; q >= 0; q--) if (/^\d{3,}$/.test(ns2[q]) && cnt[ns2[q]] == 1) return hit(seq[ns2[q]]);
        return null;
      } };
  };

  /* ---------- work outline: what to adjust, as a numbered list (1. / a. / i.) ----------
     Typed one point per line; Tab (or 2 spaces) = one level in. Numbers typed in front (1. a. i. - *) are tidied away - the outline numbers itself.
     L.outline(text) -> [{ lv, label, text }] · L.outlineHtml(text) -> the list for the Toolbox */
  var ROM = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv", "xvi", "xvii", "xviii", "xix", "xx"];
  L.outline = function (text) {
    var ls = ("" + (text || "")).replace(/\r/g, "").split("\n"), o = [], cnt = [0, 0, 0, 0, 0], prev = -1;
    for (var i = 0; i < ls.length; i++) { var raw = ls[i]; if (!L.trim(raw)) continue;
      var lead = /^[\t ]*/.exec(raw)[0], lv = 0; for (var k = 0; k < lead.length; k++) lv += lead.charAt(k) == "\t" ? 2 : 1; lv = Math.floor(lv / 2);
      var t = L.trim(raw), m = /^(\d+[.)]|[a-z][.)]|[ivx]+[.)]|[-\u2022*\u2013])\s+/i.exec(t);
      if (m) { var mk = m[1].replace(/[.)]$/, "").toLowerCase(); t = t.substring(m[0].length);
        if (!lead.length) { if (/^\d+$/.test(mk)) lv = 0; else if (/^[ivx]+$/.test(mk) && (mk.length > 1 || prev >= 1)) lv = 2; else if (/^[a-z]$/.test(mk)) lv = 1; else if (prev >= 0) lv = Math.min(prev + 1, 3); } }
      if (lv > prev + 1) lv = prev + 1; if (lv > 4) lv = 4;
      cnt[lv]++; for (var z = lv + 1; z < cnt.length; z++) cnt[z] = 0; prev = lv;
      var n = cnt[lv], label = lv == 0 ? n + "." : lv == 1 ? String.fromCharCode(96 + ((n - 1) % 26) + 1) + "." : lv == 2 ? (ROM[n - 1] || n) + "." : "\u2013";
      o.push({ lv: lv, label: label, text: t }); }
    return o;
  };
  L.outlineHtml = function (text) { var a = L.outline(text); if (!a.length) return "";
    var h = '<div class="oline">'; for (var i = 0; i < a.length; i++) h += '<div style="padding-left:' + (a[i].lv * 22) + 'px"><span class="olb">' + a[i].label + "</span> " + L.esc(a[i].text) + "</div>"; return h + "</div>"; };
  /* Tab in an outline box: one level in; Shift+Tab: one level out (the lines the cursor or selection is on) */
  L.outlineKeys = function (ta, after) {
    ta.onkeydown = function (e) { e = e || window.event; if (e.keyCode != 9) return; var v = ta.value, s0 = ta.selectionStart, s1 = ta.selectionEnd;
      if (s0 == null) return; var a = v.lastIndexOf("\n", s0 - 1) + 1, b = v.indexOf("\n", s1 > s0 ? s1 - 1 : s1); if (b < 0) b = v.length;
      var block = v.substring(a, b), out = block.split("\n").map(function (l) { return e.shiftKey ? l.replace(/^(\t| {1,2})/, "") : "\t" + l; }).join("\n");
      ta.value = v.substring(0, a) + out + v.substring(b); ta.selectionStart = a; ta.selectionEnd = a + out.length; if (e.preventDefault) e.preventDefault(); e.returnValue = false; if (after) after(); return false; };
  };

  /* ---------- live lists: a task (Tasks or Delegate) linked to one of My sets follows the set ----------
     L.listSync(task, setId, make) - drawings added to the set become new items (x.listNew = date), items whose drawing left the set
     are flagged (x.listGone = date, never deleted), and come back if it returns. make(d) builds a new item from { number, title }.
     Returns null (no register / no set) or { name, added, gone }. L.listShow() = Settings / "Show list changes" (on by default). */
  /* ---------- Tasks <-> Delegate: a delegated task keeps ONE checklist ----------
     T = Tasks data (tracker.json), D = Delegate data (delegate.json); changed in place. A Delegate task made from a Tasks task (d.log = its code) takes the same code
     (the old one stays in d.aka so replies still find it); its items take the Tasks item codes. Each linked pair of items keeps .syn (the last agreed Item, Who, Due, Status + a counter):
     what changed on one side since then goes to the other; new items go across; an item deleted on one side (it had been linked) goes on the other too.
     -> { t: Tasks changed, d: Delegate changed } */
  L.ST_T2D = { "Done": "Completed", "Doing": "In progress" };
  L.ST_D2T = { "Completed": "Done", "In progress": "Doing" };
  L.linkSync = function (T, D) {
    var r = { t: false, d: false }, i, j, k; if (!T || !D || !T.tasks || !D.tasks) return r;
    var byC = {}; for (i = 0; i < T.tasks.length; i++) if (T.tasks[i].code) byC[T.tasks[i].code.toLowerCase()] = T.tasks[i];
    var dC = {}; for (i = 0; i < D.tasks.length; i++) dC[(D.tasks[i].code || "").toLowerCase()] = D.tasks[i];
    var lo = function (s) { return L.trim("" + (s || "")).toLowerCase(); };
    var fT = function (s) { return { title: s.title || "", who: L.trim(s.who || ""), due: s.due || "", st: s.status == "Done" || s.status == "Doing" ? s.status : "To do" }; };
    var fD = function (s) { return { title: s.title || "", who: L.trim(s.who || ""), due: s.due || "", st: L.ST_D2T[s.status] || "To do" }; };
    var putT = function (s, v) { s.title = v.title; s.who = v.who; s.due = v.due; s.status = v.st; };
    var putD = function (s, v) { var ns = L.ST_T2D[v.st] || "Not started"; s.title = v.title; s.who = v.who; s.due = v.due; if (s.status != ns) { s.status = ns; s.doneOn = ns == "Completed" ? L.today() : ""; } };
    var eq = function (a, b) { return a.title == b.title && a.who == b.who && a.due == b.due && a.st == b.st; };
    var rank = { "To do": 0, "Doing": 1, "Done": 2 };
    for (i = 0; i < D.tasks.length; i++) { var d = D.tasks[i], tt = d.log ? byC[lo(d.log)] : null; if (!tt) continue;
      tt.subs = tt.subs || []; d.subs = d.subs || [];
      /* the same code as in Tasks (if no other Delegate task has it) */
      if (d.code != tt.code && !(dC[tt.code.toLowerCase()] && dC[tt.code.toLowerCase()] !== d)) { d.aka = (d.aka || []).concat([d.code]); delete dC[(d.code || "").toLowerCase()]; d.code = tt.code; dC[tt.code.toLowerCase()] = d; r.d = true; }
      /* pair the items: same code (or an old one), then the same drawing / text */
      var pair = [], usedT = {}, usedD = {}, tBy = {};
      for (j = 0; j < tt.subs.length; j++) if (tt.subs[j].code) tBy[tt.subs[j].code.toLowerCase()] = j;
      for (k = 0; k < d.subs.length; k++) { var ds = d.subs[k], cs = [ds.code].concat(ds.aka || []), hit = -1; for (var c = 0; c < cs.length && hit < 0; c++) if (cs[c] && tBy.hasOwnProperty(cs[c].toLowerCase()) && !usedT[tBy[cs[c].toLowerCase()]]) hit = tBy[cs[c].toLowerCase()];
        if (hit >= 0 && (ds.syn || lo(ds.title) == lo(tt.subs[hit].title) || ds.dwg && ds.dwg == tt.subs[hit].dwg || ds.code == tt.subs[hit].code)) { pair.push([hit, k]); usedT[hit] = 1; usedD[k] = 1; } }
      for (k = 0; k < d.subs.length; k++) { if (usedD[k]) continue; var d2 = d.subs[k];
        for (j = 0; j < tt.subs.length; j++) { if (usedT[j]) continue; var t2 = tt.subs[j]; if (d2.dwg && d2.dwg == t2.dwg || lo(d2.title) && lo(d2.title) == lo(t2.title)) { pair.push([j, k]); usedT[j] = 1; usedD[k] = 1; break; } } }
      var delT = [], delD = [], dLen = d.subs.length, tLen = tt.subs.length;   /* only the items there before (not the ones added across just now) */
      for (var p = 0; p < pair.length; p++) { var ts = tt.subs[pair[p][0]], ds2 = d.subs[pair[p][1]];
        if (ts.code && ds2.code != ts.code) { ds2.aka = (ds2.aka || []).concat(ds2.code ? [ds2.code] : []); ds2.code = ts.code; r.d = true; }
        var tv = fT(ts), dv = fD(ds2), tb = ts.syn, db = ds2.syn, v;
        if (!tb && !db) { v = { title: tv.title || dv.title, who: tv.who || dv.who, due: tv.due || dv.due, st: rank[tv.st] >= rank[dv.st] ? tv.st : dv.st }; }   /* first time: Tasks' text, the furthest status */
        else { var tc = !tb || !eq(tv, tb), dc = !db || !eq(dv, db);
          if (tc && !dc) v = tv; else if (dc && !tc) v = dv;
          else if (tc && dc) { v = { title: tv.title, who: tv.who, due: tv.due, st: dv.st != (db || {}).st ? dv.st : tv.st }; }   /* both changed: Tasks' text, the status from where it changed */
          else v = eq(tv, dv) ? tv : ((tb.n || 0) >= (db.n || 0) ? tv : dv); }
        if ((ts.plan || "") != (ds2.plan || "")) { if (ts.plan) ds2.plan = ts.plan; else delete ds2.plan; r.d = true; }   /* the plan day (Tasks > Plan by day / Planner) shows in Delegate too */
        if (!eq(tv, v)) { putT(ts, v); r.t = true; } if (!eq(dv, v)) { putD(ds2, v); ds2.updated = ds2.updated || ""; r.d = true; }
        var n = Math.max((tb || {}).n || 0, (db || {}).n || 0) + (eq(tv, v) && eq(dv, v) && tb && db ? 0 : 1), syn = { title: v.title, who: v.who, due: v.due, st: v.st, n: n };
        if (!tb || !eq(tb, syn) || tb.n != n) { ts.syn = syn; r.t = true; } if (!db || !eq(db, syn) || db.n != n) { ds2.syn = { title: v.title, who: v.who, due: v.due, st: v.st, n: n }; r.d = true; } }
      /* items only on one side: new -> across; linked before (has .syn) -> it was deleted on the other side */
      for (j = 0; j < tLen; j++) { if (usedT[j]) continue; var x = tt.subs[j]; if (x.syn) { delT.push(j); continue; }
        var nv = fT(x), ns = { id: L.uid ? L.uid("s") : "s" + new Date().getTime() + j, code: x.code || "", title: nv.title, who: nv.who, due: nv.due, status: L.ST_T2D[nv.st] || "Not started", notes: "", refs: JSON.parse(JSON.stringify(x.refs || [])), updated: "", dwg: x.dwg || "" };
        if (x.listGone) ns.listGone = x.listGone; if (x.listNew) ns.listNew = x.listNew; if (x.plan) ns.plan = x.plan; var sy = { title: nv.title, who: nv.who, due: nv.due, st: nv.st, n: 1 }; ns.syn = sy; x.syn = { title: nv.title, who: nv.who, due: nv.due, st: nv.st, n: 1 }; d.subs.push(ns); r.d = true; r.t = true; }
      for (k = 0; k < dLen; k++) { if (usedD[k]) continue; var y = d.subs[k]; if (y.syn) { delD.push(k); continue; } if (y.log && y.log != tt.code) continue;
        var yv = fD(y), mx = 0; for (var q = 0; q < tt.subs.length; q++) { var nn = +(("" + (tt.subs[q].code || "")).split(".").pop()); if (nn > mx) mx = nn; }
        var code = y.code && y.code.toLowerCase().indexOf(tt.code.toLowerCase() + ".") == 0 && !tBy.hasOwnProperty(y.code.toLowerCase()) ? y.code : tt.code + "." + (mx + 1);
        if (y.code != code) { y.aka = (y.aka || []).concat(y.code ? [y.code] : []); y.code = code; } tBy[code.toLowerCase()] = tt.subs.length;
        tt.subs.push({ code: code, title: yv.title, who: yv.who, due: yv.due, status: yv.st, refs: JSON.parse(JSON.stringify(y.refs || [])), dwg: y.dwg || "", listNew: y.listNew || undefined, listGone: y.listGone || undefined, syn: { title: yv.title, who: yv.who, due: yv.due, st: yv.st, n: 1 } });
        y.syn = { title: yv.title, who: yv.who, due: yv.due, st: yv.st, n: 1 }; r.t = true; r.d = true; }
      for (j = delT.length - 1; j >= 0; j--) { tt.subs.splice(delT[j], 1); r.t = true; }
      for (k = delD.length - 1; k >= 0; k--) { d.subs.splice(delD[k], 1); r.d = true; } }
    return r; };
  /* one numbering for both tabs: is this code used by a task in Tasks or Delegate? (skip = the task it belongs to) */
  L.codeUsed = function (code, where) { var c = ("" + code).toLowerCase(), f, i, a;
    if (where != "tracker") { f = L.readJson(L.dataPath("tracker.json"), null); a = f && f.tasks || []; for (i = 0; i < a.length; i++) if ((a[i].code || "").toLowerCase() == c) return "Tasks"; }
    if (where != "delegate") { f = L.readJson(L.dataPath("delegate.json"), null); a = f && f.tasks || []; for (i = 0; i < a.length; i++) if ((a[i].code || "").toLowerCase() == c && !a[i].log) return "Delegate"; }
    return ""; };
  /* ---------- People & skills + Auto-assign: who gets which checklist item ----------
     people-skills.json: { people: [{ name, sk: { PLN: 0-5, SEC.., ELE.., DET.., OTH.. }, max: open items at most }] }
     0 = never give them this kind; empty = 3 (average). */
  L.SKILL_TYPES = [["PLN", "Plans"], ["SEC", "Sections"], ["ELE", "Elevations"], ["DET", "Details"], ["OTH", "Other"]];
  L.skills = function () { var o = L.readJson(L.dataPath("people-skills.json"), null) || {}; o.people = o.people || []; return o; };
  L.saveSkills = function (o) { L.saveJson(L.dataPath("people-skills.json"), o); };
  /* the kind of drawing from its number: 5013-KEO-T1-ZZ-SEC-INT-30110 -> SEC (anything else -> OTH) */
  L.dwgType = function (no) { var p = ("" + (no || "")).toUpperCase().split(/[-_. ]+/), k = { PLN: 1, SEC: 1, ELE: 1, DET: 1 }, i;
    for (i = 0; i < p.length; i++) if (k[p[i]]) return p[i]; if (/PLAN|LAYOUT/.test(no)) return "PLN"; return "OTH"; };
  /* items: [{ no, tower, typo }]; ctx: { people: [names], load: { name: open items }, has: { name: { "T1|1BRA": 1, "T1": 1 } }, ontime: { name: 0..1 } }
     -> [{ who, score, why }] one per item (who "" = nobody fits). Greedy: items of the same tower / typology go next to each other. */
  L.autoAssign = function (items, ctx) {
    var S = L.skills(), byName = {}, i, j, out = [], ord = [], ppl = [], TN = {};
    for (i = 0; i < L.SKILL_TYPES.length; i++) TN[L.SKILL_TYPES[i][0]] = L.SKILL_TYPES[i][1];
    for (i = 0; i < S.people.length; i++) byName[S.people[i].name.toLowerCase()] = S.people[i];
    var names = S.people.length ? S.people.map(function (p) { return p.name; }) : (ctx.people || []);
    for (i = 0; i < names.length; i++) if (L.trim(names[i])) ppl.push(names[i]);
    var load = {}, has = {}; for (i = 0; i < ppl.length; i++) { var nm = ppl[i]; load[nm] = (ctx.load || {})[nm] || 0; has[nm] = {}; var h0 = (ctx.has || {})[nm] || {}; for (var k in h0) if (h0.hasOwnProperty(k)) has[nm][k] = 1; }
    for (i = 0; i < items.length; i++) ord.push(i);
    ord.sort(function (a, b) { var x = items[a], y = items[b], ka = (x.tower || "~") + "|" + (x.typo || "~"), kb = (y.tower || "~") + "|" + (y.typo || "~"); return ka < kb ? -1 : ka > kb ? 1 : a - b; });
    for (j = 0; j < ord.length; j++) { var it = items[ord[j]], ty = L.dwgType(it.no), best = null, area = (it.tower || "") + "|" + (it.typo || "");
      for (i = 0; i < ppl.length; i++) { var n = ppl[i], P = byName[n.toLowerCase()] || {}, sk = P.sk && P.sk[ty] !== "" && P.sk[ty] != null ? +P.sk[ty] : 3, mx = +P.max || 0;
        if (!sk || (mx && load[n] >= mx)) continue;
        var sc = sk * 10, why = [TN[ty] + " " + sk + "★"];
        if (it.typo && has[n][area]) { sc += 6; why.push("has " + (it.tower ? it.tower + " " : "") + it.typo); } else if (it.tower && has[n][it.tower]) { sc += 3; why.push("has " + it.tower); }
        sc -= load[n] * 1.5; why.push(load[n] + " open");
        var ot = (ctx.ontime || {})[n]; if (ot != null) { sc += (ot - 0.5) * 10; why.push("on time " + Math.round(ot * 100) + "%"); }
        if (!best || sc > best.score) best = { who: n, score: Math.round(sc * 10) / 10, why: why.join(" · ") }; }
      if (best) { load[best.who]++; if (it.typo) has[best.who][area] = 1; if (it.tower) has[best.who][it.tower] = 1; }
      out[ord[j]] = best || { who: "", score: 0, why: ppl.length ? "nobody free with this skill" : "no people yet - set them up in People & skills" }; }
    return out; };
  L.listShow = function () { return L.settings().showListChanges !== false; };
  L.listSet = function (setId) { try { var R = L.register(); if (!R || !setId) return null; var a = R.sets(); for (var i = 0; i < a.length; i++) if (a[i].id == setId) return { R: R, S: a[i] }; } catch (e) { } return null; };
  L.listSync = function (t, setId, make) {
    var x = L.listSet(setId); if (!x) return null; t.subs = t.subs || [];
    var U = function (v) { return L.trim(v || "").toUpperCase(); }, have = {}, inSet = {}, order = {}, added = 0, gone = 0, i;
    for (i = 0; i < t.subs.length; i++) if (t.subs[i].dwg) have[U(t.subs[i].dwg)] = t.subs[i];
    for (i = 0; i < x.S.keys.length; i++) { var d = x.R.find(x.S.keys[i]), no = d ? d.number : x.S.keys[i]; inSet[U(no)] = 1; order[U(no)] = i;
      if (!have[U(no)]) { var it = make({ number: no, title: d ? d.title : "" }); it.dwg = no; it.listNew = L.today(); t.subs.push(it); have[U(no)] = it; added++; } }
    for (i = 0; i < t.subs.length; i++) { var s0 = t.subs[i]; if (!s0.dwg) continue;
      if (!inSet[U(s0.dwg)] && !s0.listGone) { s0.listGone = L.today(); gone++; } else if (inSet[U(s0.dwg)] && s0.listGone) delete s0.listGone; }
    if (added) { var pos = function (s1) { return s1.dwg && order.hasOwnProperty(U(s1.dwg)) ? order[U(s1.dwg)] : 1e9; };   // the set's order; items not from the set keep theirs, after
      var idx = []; for (i = 0; i < t.subs.length; i++) idx.push(i); var subs = t.subs; idx.sort(function (a, b) { return pos(subs[a]) - pos(subs[b]) || a - b; }); t.subs = idx.map(function (k) { return subs[k]; }); }
    return { name: x.S.name, added: added, gone: gone };
  };
  /* where a set is used: [{ where: "Tasks" | "Delegate" | "Folder Check", code, title }] */
  L.listUses = function (setId) { var o = [], i, j;
    var tr = L.readJson(L.dataPath("tracker.json"), null) || {}; for (i = 0; i < (tr.tasks || []).length; i++) if (tr.tasks[i].midp && tr.tasks[i].midp.set == setId) o.push({ where: "Tasks", code: tr.tasks[i].code, title: tr.tasks[i].title });
    var dg = L.readJson(L.dataPath("delegate.json"), null) || {}; for (j = 0; j < (dg.tasks || []).length; j++) if (dg.tasks[j].setId == setId) o.push({ where: "Delegate", code: dg.tasks[j].code, title: dg.tasks[j].title });
    var ck = L.readJson(L.dataPath("check.json"), null) || {}; if (ck.list == "set:" + setId) o.push({ where: "Folder Check", code: "", title: "Submission check" });
    var cn = L.readJson(L.dataPath("contents.json"), null) || {}; if (cn.refKind == "set" && cn.ref == setId) o.push({ where: "Folder Check", code: "", title: "Contents" });
    var rv = L.readJson(L.dataPath("revisions.json"), null) || {}; if (rv.only == setId) o.push({ where: "Folder Check", code: "", title: "Revisions" });
    var ca = L.readJson(L.dataPath("checkall.json"), null) || {}; if (JSON.stringify(ca).indexOf('"' + setId + '"') >= 0) o.push({ where: "Folder Check", code: "", title: "Check all" });
    return o; };

  /* ---------- version + "What's new" (shown once after an update; newest first) ---------- */
  L.VERSION = "2026.12.106";
  /* is version a older than b? number by number, so .100 comes after .99 */
  L.verOlder = function (a, b) {
    var x = String(a || "").split("."), y = String(b || "").split(".");
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var m = parseInt(x[i], 10) || 0, n = parseInt(y[i], 10) || 0; if (m != n) return m < n; }
    return false;
  };
  L.WHATS_NEW = [
    { v: "2026.12.106", items: [
      "File History (new, in the Files group): every file the Toolbox copied, moved or renamed, from every tool, with Undo for each run",
      "Undo added to Check (fix names, Collect, move old revisions) and Project Folders",
      "Folder Groups now warns you before it copies or moves files in an ACC folder"
    ] },
    { v: "2026.12.105", items: [
      "Live yard > Projects: each project is a tower. Every finished task builds it higher, and the sign shows the % done and what is late. Click a tower to see its tasks",
      "Live yard > Inside: the roof lifts off and there is a shelf for each person you are waiting on, with a box for each task. Click a shelf to see them",
      "Live yard: the Deadline train passes with a wagon for each task due in the next 7 days (red = late, orange = today). Click a wagon to open its checklist",
      "Live yard: Focus timer - 25 minutes on one task, from its checklist or the Extras menu",
      "Live yard: the crew gives tips (late, due today, stuck). Switch them off in Extras",
      "Live yard: Fly the drone (Games menu), and the yard is lighter to draw"
    ] },
    { v: "2026.12.104", items: [
      "Live yard: drag a truck to To do, Waiting, Doing or Done to change its status (Edge version)",
      "Live yard: a screen over each dock shows the task, its checklist count and the days left. The boxes next to a truck are what is still to do on its checklist. A board on the office shows your week, and late trucks get a red beacon",
      "Live yard: Morning round shows you what is late, due today or stuck, one truck at a time. My week (W key) lights up the trucks of a day. Replay my week plays the last 7 days",
      "Live yard: day, sunset, night or the real time on your PC. Sun, rain, snow, fog, or weather that follows your late tasks. Winter lights, concrete floor with tyre marks, working truck lights, sound (off until you switch it on), save a photo",
      "Live yard: walk around at eye level, ride behind a truck, or play Forklift rush and Park the truck (G key). Games never change your tasks",
      "Live yard: on a slow PC the picture gets simpler by itself, so it keeps moving"] },
    { v: "2026.12.103", items: [
      "Live yard: add a task right there (Add button or the N key). Its truck comes out of the tunnel and drives in",
      "Live yard: a full solar roof, a big side opening with a conveyor, a robot arm that stacks boxes on the forklift, and a site engineer watching over it",
      "Live yard: a loading crane on the other side, a stop light with a zebra crossing, traffic enforcers, a flyover and an interchange",
      "Live yard: new people that really walk, and more of them. The office door and the tunnel hills are clear of bushes and trees",
      "Live yard: coffee break? Play Stack it! (game button or the G key). Your best score is kept"] },
    { v: "2026.12.102", items: ["Live yard: new words on the small poster."] },
    { v: "2026.12.101", items: ["Live yard: a small poster hangs on the warehouse wall, right of Dock 4. Zoom in to see it."] },
    { v: "2026.12.100", items: [
      "Live yard: both roads now end in tunnels. Cars, buses and people go in and come out, nobody walks on the grass past the end.",
      "Live yard: the warehouse has its own entry off the main road, with an IN and an OUT lane, a guard house and two barriers.",
      "Live yard: a new task's truck comes out of the tunnel, drives with the traffic, waits for the barrier and parks. When History is full, the oldest truck leaves through OUT and into the tunnel."
    ] },
    { v: "2026.12.99", items: [
      "Live yard: trucks now always drive to their new place when you come back, also on a PC with the Windows animation effects switched off (before, they jumped there). The Pause button still stops them.",
      "Live yard: every change gets its turn, not only the ones that drive. The camera goes to the truck and a blue label shows what changed, for example To do to Waiting.",
      "Live yard: the trucks keep their normal speed on a slower PC.",
      "Copying in Edge: fixed the red Couldn't save bar (Name is not allowed) that held up a whole Sort & copy run. A file name Edge refuses is now left out and named, and the rest is saved. Skip this one is a new button on the bar."
    ] },
    { v: "2026.12.98", items: [
      "Tasks > Now: a new first page. The task you're on with its checklist, this week at a glance, and three lanes (Next up, Doing, Waiting on others). Drag cards between lanes or onto a day.",
      "Meetings, new layout: type a note, press Enter, and it becomes a row with its time. Snips, photos and links sit on the row, and it offers tidier wording. Show me an example has made-up notes to try.",
      "Meetings > Sort after the meeting: drag the notes into tasks, decisions or notes, pick who, then make all the tasks in one click.",
      "Delegate > People: one row per person with how full their week is. Drag a card onto a person, remind the late ones, check replies, and send all the new packs together.",
      "Cards slide in, bars fill up and late cards glow when you open a page. Picking and typing stay still. All the older views are still there, one click away.",
      "Side menu: the dark highlight no longer stretches over other items when the window changes size."
    ] },
    { v: "2026.12.97", items: [
      "Live yard: change a task right there. Click a truck for To do / Doing / Waiting / Done, tick its checklist lines, or use the button on its row in the list. Edit opens the task.",
      "Live yard: changed tasks in another tab? When you come back, the yard plays the changes one truck at a time, with a list of what changed. Skip any time.",
      "Live yard: done trucks no longer drive on the road. The latest 15 park in the new History lot beside the warehouse, each with a small paper tag.",
      "Folder Check: Reset button, and a bar that names a folder that is gone with one click to take it out. A view that didn't open is put back by itself (Edge).",
      "Folder Check > Contents > Dates: every file with the day and time it was changed (and made, in the HTA), newest first, in day groups.",
      "Delegate: cards fit the window. Long names show in full; what has no room for a column goes to a small line under the name."
    ] },
    { v: "2026.12.96", items: [
      "Your data is safe with two windows open: Edge and the HTA can now both change Tasks and Delegate. Before each save the toolbox looks at the file again and keeps both windows' changes.",
      "The same part of the same task changed in both windows? It asks which one to keep, showing both. A task deleted in one and changed in the other is asked about too.",
      "What you change in one window shows in the other by itself after a few seconds (not while you type or have a form open).",
      "A damaged file no longer looks like an empty list: you get a clear message and the newest good copy, with its date. The damaged file is kept to one side.",
      "Settings > Backups > Go back to an earlier save: Tasks and Delegate as they were earlier today (the newest 5 saves, plus one an hour before that)."
    ] },
    { v: "2026.12.95", items: [
      "\ud83d\ude9a Live yard: click any truck - parked, driving or backing into a dock - and a blue frame locks onto it and its card opens, with what it is doing right now and its live speed.",
      "Every trailer now carries its task: the code and name are painted on the side.",
      "Loading docks board (bottom left): what is at Dock 1 to 4, backing up or loading - click one to pick its truck. Follow rides along; Open in Tasks (Edge version) jumps to the task. Esc closes the card.",
      "\ud83d\udccb The card is a clipboard: the task's checklist on paper - ticks, who and date per item, small drawing details (number, tower, typology, model) only for items on the Drawing Register. \u2922 = full screen sheet.",
      "\ud83c\udfed The warehouse is now dark orange with a charcoal roof: LEW\u2019S WAREHOUSE.",
      "\u2b50 One random truck each time is the hero truck: Lew\u2019s Legend - deep red, gold stripes, roof light bar, tall chrome stacks."] },
    { v: "2026.12.94", items: [
      "\ud83d\uddd2 Meeting notebook: click \u270e on any meeting line to jot a note, paste a snip (Win+Shift+S then Ctrl+V) or a link / file path. Enter adds it.",
      "Mark a line \u23f3 Review \u2192 task or Keep as note. The \ud83d\uddd2 Notebook button gathers every kept line from all meetings: To review, Not decided, Kept as notes, Made tasks, with a find box.",
      "Make task from a line takes its notes, links and snips with it; Attach adds them to a task you already have.",
      "\ud83d\udcc5 Every date box in every tab now pops a calendar: click or Tab into it. Quick picks Today, Tomorrow, Friday, +1 week; \u00ab \u00bb jump a year. Typing still works."] },
    { v: "2026.12.93", items: [
      "\u2728 The Map now lives inside Tasks: the \u2728 Map button at the top of Tasks swaps the list for the star map (click again or Esc to go back). It's no longer in the side menu. It reads your tasks straight from Tasks, so a change shows on the Map at once.",
      "\ud83d\ude9a Live yard upgrade: fills the window (\u2922 = the yard only), a bigger warehouse with an office, more detailed trucks with turning wheels, cars, vans and buses on the roads, forklifts and people around the yard (each keeps its own lane, nothing bumps), containers, a crane, trees, a town and wind turbines. Windows and lamps light up in the dark theme.",
      "\ud83c\udfa5 Live yard camera views: Overview, Docks (the warehouse up close), Gate, Highway, Follow (rides along with the task you pick) and Tour.",
      "\ud83d\udd12 The Live yard page no longer asks the internet for a font (it used Google Fonts) - it now uses the PC's own fonts. Nothing in the yard reaches the internet."
    ] },
    { v: "2026.12.92", items: [
      "\ud83d\udd37 New, cleaner Toolbox icon - a BIM cube on a navy tile, sharp at every size from the taskbar (16 px) to the desktop. Used by the HTA, your shortcuts and the Edge version. If Windows still shows the old one: Unpin, pin again, or sign out and in."
    ] },
    { v: "2026.12.91", items: [
      "\ud83d\uddbc The Edge version now has the Toolbox icon built in - pinned as Own window, the taskbar button and window show the Toolbox icon instead of Edge's. Unpin the old button and pin it again once.",
      "\ud83d\udccc Settings > Pin, part C says which choice shows the icon (Own window) and what to do if Windows still shows the old one."
    ] },
    { v: "2026.12.90", items: [
      "\ud83d\udccc Settings > Pin to the taskbar / Start: now also C. Pin the Edge version - your own paths filled in, Own window (looks like a program) or Edge tab, with Copy buttons. Edge's own Pin to taskbar is greyed out for a page on your PC, so this shortcut is the way.",
      "\ud83d\udccb The shortcut names (Lew's Toolbox / Lew's Toolbox (Edge)) have Copy buttons too."
    ] },
    { v: "2026.12.89", items: [
      "\u2699 HTA engine: use LewsToolbox-Web.html in Edge as your screen and keep the HTA open in the background - Edge hands it the jobs a browser can't do: open a drawing / document, show a file or folder in Explorer, make an Outlook draft.",
      "\ud83d\udd12 Switch it on in the HTA: Settings > HTA engine. Ask me first is on: the HTA flashes in the taskbar with OK / Cancel for each job. Only files that exist and only document types - never programs, scripts, shortcuts or web links. Every job is logged in exports\\engine-log.csv.",
      "\ud83d\udfe2 Edge shows \u2699 HTA engine on / off in the bottom-left corner. Off = Edge copies the path, as before."
    ] },
    { v: "2026.12.88", items: [
      "\u2728 New tab Map: you in the middle, each project (and Personal) a glowing planet, each task a star. Light travels along the beams, late tasks pulse red. Click a planet to zoom in with cards (Open / Doing / Late / Done / Checklist); click a star to see the task and set To do / Doing / Done.",
      "\ud83c\udfe0 Work + personal on one map: give a task the project Personal (or tick Personal on a meeting) and it goes on your Personal planet. All / Work / Personal buttons at the top.",
      "\ud83d\udcdd Meetings (Tasks > Meetings): Attendees and Notes by (paste minutes someone else took), plain lines can be picked too - any line can become a task, and \ud83d\udcce Attach to a task adds picked lines (or the whole notes) to an existing task as a note, with Undo.",
      "\u23f3 Stuck tasks: a task with no change for 5+ days shows an hourglass on the Map and in the Live yard.",
      "\ud83c\udf0c The Map has its own night-sky look (button at the top to follow your theme instead) and its own motion switch for slow PCs."
    ] },
    { v: "2026.12.87", items: [
      "\ud83d\ude9a New tab Live yard: every Tracker task is a truck in a 3D yard - parked = To do / Waiting, at a dock = Doing, on the road = Done. Late tasks get a red ring; delegated tasks park as Waiting on <name>.",
      "\ud83c\udf10 In the Edge version the yard shows right inside the tab and moves within a few seconds of a Tracker change. In the HTA it opens in your browser (Open the Live yard / Copy link).",
      "\ud83d\udd12 Safe Edition: the yard's 3D library has its download parts switched off, and the tab never starts a browser by name."
    ] },
    { v: "2026.12.86", items: [
      "\ud83c\udf10 Toolbox in Edge - the rest: Coordination and Present show their pictures from your folders, Present opens references, Task folders and close-out packs, Delegate task packs (a folder - no zip) and Transmittal all work on disk in Edge.",
      "\ud83d\udccb Transmittal Excel sheet: the first column is wider, so Attention, Purpose of issue and Issued by are no longer cut off (HTA and Edge).",
      "\ud83d\udccc Settings > Pin to taskbar: in Edge it says how to pin Edge's window (... menu > More tools > Pin to taskbar)."
    ] },
    { v: "2026.12.85", items: [
      "\ud83c\udf10 Toolbox in Edge: Excel works with no Excel needed - reading the MIDP (hidden sheets skipped, links kept), models, Delegate replies, Coordination replies (with their pictures) and the Launcher import.",
      "\ud83d\udcca In Edge, every Excel export comes out formatted like the HTA's: Register lists, Transmittal, Delegate task plan, Coordination (plain + Consultant layout), Check and Submission reports.",
      "\u26a0 Old .xls / .xlsb or password-protected files: Edge says how to fix it (Save As .xlsx) instead of failing."
    ] },
    { v: "2026.12.84", items: [
      "\ud83c\udf10 Toolbox in Edge (preview): LewsToolbox-Web.html runs this same toolbox in Microsoft Edge - same tabs and buttons. Pick your data folder once; later opens need one click to allow it again.",
      "\ud83d\udcc1 In Edge, every Files tool works on disk with the same check first \u2192 Run \u2192 Undo: Folder Check (all views), Find (read only), Bulk Files, Smart Inbox, Project Folders.",
      "\ud83d\udd12 What Edge can't do is swapped safely: Outlook = text copied + mail opens, dwg/rvt/Office/Explorer = path copied, PDF/pictures open in a tab, delete = moved to a _Deleted folder (Undo).",
      "\ud83d\udcc1 Folder Check never reads _Deleted folders (same as _Superseded)."
    ] },
    { v: "2026.12.83", items: [
      "\u21c4 Sort & copy: \u2605 Saved now remembers the list in \u201cProgress against\u201d too - using a saved sorting puts the list back (older saved ones keep the list you have).",
      "\ud83d\udcc1 Folder Check \u203a Quick check and Check: new button \u201cMissing \u2192 My set\u201d - the drawings still missing become one of My sets in the Drawing Register (you name it; Undo in the message removes it).",
      "\ud83d\udce8 Sort & copy: after a copy or move, \u201cAdd them to a transmittal\u201d in the done message (and a small \ud83d\udce8 Transmittal button next to Undo) opens the Transmittal with those files, where they are now.",
      "\u21b6 Undo more than the last run: Sort & copy, Superseded, Names and Replace keep the last 5 runs. The \u25be next to Undo lists them (date, time, what, how many). An older run is checked first - anything changed since is left as it is and listed, nothing is overwritten."
    ] },
    { v: "2026.12.82", items: [
      "\u21c4 Sort & copy: new button \u201cOnly my list\u201d under Check, then copy - copies only the file types you typed in step 1 (e.g. pdf) whose drawing is in your list in \u201cProgress against\u201d (a My set or a pasted list). Same check list first, Undo as before."
    ] },
    { v: "2026.12.81", items: [
      "\ud83c\udf10 Web core 2026.12.9 (LewsToolbox-Core.html): showpiece effects - the Memory sphere bursts open with depth, glow and moving links; DONE / DELEGATED / ISSUED stamps on task cards; links draw themselves on the Task map; file jobs tick row by row with a scan line, names morph and Smart Inbox files fly to their folder. New Motion switch: Full, Calm or Still (Still turns every effect off)."
    ] },
    { v: "2026.12.80", items: [
      "\ud83c\udf10 Web core 2026.12.8 (LewsToolbox-Core.html): Memory comes first with a sphere and a list, My list, a Still switch and link lines; Folder Check gets the toolbox's Quick check (rename, superseded, copy cells, rows and columns), Review, Replace by file type and Every folder; Task gets a list and open task, a map with in and out dots, a planner with your own working days, a calendar, a checklist, a timer, templates and a Delegate that writes the toolbox's records; 6 themes and a project picker.",
      "\ud83d\udcc5 Tasks planner: when this PC has no working days saved, it uses the days saved by the web core."
    ] },
    { v: "2026.12.79", items: [
      "\ud83c\udf10 Web core 2026.12.7 (LewsToolbox-Core.html): a calmer new look, and three new tabs - Folder Check (against a list, contents, compare, names, superseded, sort & copy, review), Find (many folders at once, read only) and Smart Inbox (uses the same rules as the toolbox's Smart Inbox). Every file fix shows a check list first, never overwrites, and has Undo."
    ] },
    { v: "2026.12.78", items: [
      "\ud83d\udd17 Works with the web core (LewsToolbox-Core.html): both use this data folder - the Drawing Register, Tasks, Transmittals and the Diary. If the core changed a file after a tab opened it, the toolbox asks before saving over it."
    ] },
    { v: "2026.12.77", items: [
      "\ud83e\udded Task manager card 1 is more compact: one toolbar line - \u23f1 Time \u25be (S / M / L / hours / Together), \u2714 Done, \ud83d\udcc5 Move \u25be (Next day, To a date, No day, Move what's left, Undo) and smaller rows.",
      "Double-click an item = next status (To do \u2192 In progress \u2192 Done \u2192 To do). Works in the list and on the day cards; with several picked, all of them change.",
      "Double-click a group heading = every item in that group goes to the next status."
    ] },
    { v: "2026.12.76", items: [
      "\ud83e\udded Task manager - new layout: 1 All items top left, 2 Overview under it, 3 Plan the days on the right at full height (drag the line between them).",
      "Click a day in the Overview = only that day's cards on the right. Ctrl+click adds a day, Shift+click picks a range. Show 3 days / Today go back.",
      "Status for each item: click its status chip (list or card) = To do / In progress / Done - for all picked items when that one is picked.",
      "\u2696 Distribute\u2026 (Plan the days): share the picked or all open items evenly over the days shown, or from Start to Finish. Checked first, Undo.",
      "\u2696 Weights view (All items \u203a Weights): one weight per typology / model / tower / group (e.g. 2BR 1.5, 5BR 3) \u2192 Apply sets each item's time = 1x hours \u00d7 weight. Suggest from the name; Undo.",
      "Group headings show Tower \u00b7 Typology \u00b7 Model tags (from the MIDP, or read from names like UNIT TYPE 5 BR)."
    ] },
    { v: "2026.12.75", items: [
      "\ud83e\udded Task manager - 3 panels: 1 All items on top (drag its bottom edge to make it taller; never less than 10 rows), 2 Overview bottom left, 3 Plan the days bottom right.",
      "Changing a column's width no longer moves the other columns - the list scrolls sideways when it gets wide. New Status column, colour-coded (Done / In progress / To do / Late).",
      "Overview: Start and Finish by are typed here; Work days M T W T F S S (click to switch Saturday / Sunday on); weekends are striped and say Weekend; \u25b6 Start and \u2691 Finish markers; a colour bar per day.",
      "Plan the days: 1, 3 or 5 big day cards with the full item names and hours vs your hours a day. Drag items from the list (or between days) onto a card. Back / Today / Next; click a day in the Overview to show it."
    ] },
    { v: "2026.12.74", items: [
      "\ud83e\udded Task manager - new layout: a slim 'When will it finish?' strip on top, then two panes side by side - 1 Time for each item | 2 Move items to a day.",
      "Drag the line between the panes to make either one wider; drag a column heading's edge to change its width (double-click = back to normal). Both are remembered.",
      "Planner is now inside the Task manager: the days show as a calendar (weeks x Mon-Fri), + Week shows more. An old Planner link opens the Task manager.",
      "Fewer buttons: Show All / Open / No day / Late + Search; Group, Add items and Sizes are in the \u22ef menu; Report \u25be holds copy / Excel / print.",
      "\ud83c\udfa4 Present: \u2605 Samples \u25be - a basic (Design review, 3 points) and a complex (Coordination #12, 6 points, files, snips, a newer revision and a missing file to see Check pack) sample pack to try."
    ] },
    { v: "2026.12.73", items: [
      "\ud83c\udfa4 New tab: Present - for meetings you lead. A pack per meeting: agenda points with minutes, the files to open (one click), your snips and talking points.",
      "\u2714 Check pack: every file still there? a newer revision in the folder? (red tile, one click to swap).",
      "\u25b6 Present: one point at a time, big snip, keys 1-9 open the files, N hides your notes, \u2190 \u2192 points, a timer per point, quick ACTION / DECISION notes, Discussed / Next time.",
      "\ud83d\udccb After: Send to Meetings (Tasks) - you check the lines there and Create tasks; Next pack carries the points left for next time. Copy as next = the same pack for next week.",
      "+ Actions from last meeting: a point listing the tasks made at the last meeting (late first)."
    ] },
    { v: "2026.12.72", items: [
      "Picking rows (click, Shift+click, Ctrl+click or dragging over them) no longer paints the text blue - Task manager, task list, Delegate, Transmittal and Find.",
      "Typing boxes (Time, notes) still select text as normal."
    ] },
    { v: "2026.12.71", items: [
      "\u2211 Task manager: Together\u2026 - pick several small items and give them ONE time to share (e.g. 3 sections in 1h = 20m each).",
      "Times under an hour show in minutes (20m, 45m).",
      "Squeeze to a finish date now spreads the work evenly - big items no longer pile up on the last day.",
      "Dragging items: the day list scrolls when you drag near its top or bottom edge.",
      "Tested with a real-size simulation: 108 drawings, long names, 4 groups - plan, estimate, squeeze and moves all checked."
    ] },
    { v: "2026.12.70", items: [
      "\ud83e\udded Task manager made simple - three cards: 1 Time for each item \u00b7 2 When will it finish? \u00b7 3 Move items to a day.",
      "1 Time: type the hours straight into each item's Time box (Enter = next item), or pick rows and click S / M / L / Hours\u2026",
      "2 Finish: Estimate from my hours (start + hours a day \u2192 \"Done Tue 15 Dec\", then Plan the days like this) or Squeeze to a finish date (\u2192 \"Needs 4.4h a day\", then Spread the items to fit).",
      "3 Move: pick items (in the list or on a day), then click a day - or drag them onto a day. Also \u2192 Next work day, To a date\u2026, No day, Move what's left, Undo.",
      "Links (waits for\u2026) are one click away (Links\u2026 at the top) instead of always on screen."
    ] },
    { v: "2026.12.69", items: [
      "\ud83d\udc64 Delegate - new layout: steps on the left (1 Hand over \u00b7 2 Send \u00b7 3 Replies \u00b7 4 Chase up \u00b7 5 Show \u00b7 6 More), chips on top (with the team / no reply / late / replies on team boards / done this week) and the Tasks \u203a Delegate \u203a Transmittal \u203a Diary strip.",
      "New: \"no reply after N days\" (you set N, default 3) - a task sent N days ago with nothing back (no status change, no output) is flagged in the chips, in Chase up and on the task.",
      "Right side: Workload this week per person (late / open / done) and the clicked task or item - its trail, due, reply, output, history, Edit, Output, Chase up, Transmittal, Back to Tasks.",
      "\ud83d\udce4 Transmittal - new layout: 1 What goes out \u00b7 2 To whom \u00b7 3 Checks \u00b7 4 Send on the left; the documents in the middle (red = revision problem, amber = same rev sent before or no title); Preview + Recent transmittals on the right.",
      "Checks in one place: revision problems, already sent with the same revision (leave them out in one click), titles missing, new / revised counts.",
      "Recent transmittals show \u2714 replied, or \"no reply N d\" for ones sent for comment / review / approval / action."
    ] },
    { v: "2026.12.68", items: [
      "\ud83d\udccb Tasks - new layout: steps on the left (1 Add \u00b7 2 Show \u00b7 3 Groups \u00b7 4 Tools), summary chips on top (open / overdue / due this week / waiting / done this week - click = that list) and a strip to Meetings, Delegate, Transmittal and Diary.",
      "Group by None / Group / Due / Person / Project: each group is a bar with done/total and how many are late.",
      "Pick tasks like My sets (click, Ctrl+click, Shift+click, Ctrl+A, Esc). Two or more picked = a bar at the bottom: Done (Space), Delegate \u2192, Move to a day, Group\u2026, Transmittal \u2192.",
      "The clicked task shows on the right: its trail (Meeting \u203a Task \u203a Delegate \u203a TR \u203a Closed), due and real finish, who, work left, what it waits for, items, notes, history, Edit and Task manager.",
      "Task manager, Planner, Workflow, Checklist and Meetings keep the full width."
    ] },
    { v: "2026.12.67", items: [
      "\ud83d\udcdd Tasks \u203a Meetings (new view): type or paste your notes and mark the lines ACTION: / DECISION: / INFO:. The toolbox reads them with fixed rules - no AI, nothing leaves your PC.",
      "What it read: who (@Sam or 'Sam to\u2026'), when (by Fri / by 12/12 / by 12 Dec), waits for (after: TL-003). Amber = check it (a name not in your team list, 'next week', no date) - fix the line, it reads again as you type.",
      "Nothing is made until you click Create N tasks (nothing picked = the actions with nothing to check). Each task remembers its meeting + line. Decisions \u2192 Project Diary. \ud83d\udccb Actions from the last meeting: done / open / late, to copy or add to the notes."
    ] },
    { v: "2026.12.66", items: [
      "\ud83d\udd17 Task manager \u203a 3 Links: Waits for\u2026 - link a task to a whole task, or only to some of its items (pick them like My sets). It's on hold until those items are done, then 'Can continue' + the bell.",
      "Real finish dates: each task's finish (your hours a day or its planned days) moves later when what it waits for is ready later; the top shows 'Really done Tue 22 Dec \u26a0 \u2013 waits for TL-001'.",
      "The chain: every task before and after this one with its real finish date (red = after its due date). \u00d7 = unlink. Loops can't be made."
    ] },
    { v: "2026.12.65", items: [
      "\ud83e\udded Tasks \u203a Task manager (new view): one task in detail - steps on the left (1 the task: must finish by, my hours a day \u00b7 2 items & time \u00b7 3 links \u00b7 4 plan), the items in levels with green/red bars (2/3 \u00b7 67%, hours, late), the next work days with hours / my hours.",
      "Levels: Group (e.g. a model) \u203a Person / Model / Tower / Typology. Pick rows like My sets (click, Ctrl, Shift, Ctrl+A, Esc), then S / M / L / h\u2026, Group\u2026, Done (Space), or click a day = they go there (Undo).",
      "+ Items\u2026: paste lines 'group ; item ; hours' (tabs from Excel work too), e.g. ARC-T1 ; W07 Curtain wall ; 3."
    ] },
    { v: "2026.12.64", items: [
      "\u23f1 Tasks \u203a Planner: time per item - pick items, then S / M / L (30m / 1h / 3h - 'sizes' to change them) or h\u2026 to type the hours. Items without a time count as M.",
      "My hours a day (per task): the bar shows the work left, 'Need 1.4h/day to finish by <due>' and 'At 2h/day \u2192 done <date>'; each day shows hours / my hours, red when it's too much.",
      "\u23f1 Fill days by my hours: every open item from today, up to your hours a day - checked first, then Move; Undo puts them back."
    ] },
    { v: "2026.12.63", items: [
      "\u21bb Tasks \u203a Planner: Move what's left - open items still on a day that has gone go to the next work days, from today. At most N a day (counting what is already planned) or all onto today; checked first, then Move; Undo puts them back (Due dates too).",
      "Step 1 of the Task manager - time per item, levels with bars, links and Meetings come next."
    ] },
    { v: "2026.12.62", items: [
      "\ud83d\udcf8 Coordination: Export and send has a Layout choice - Ours, or Consultant (like the trackers other teams send): project | title on top, Location \u00b7 Comment \u00b7 Image \u00b7 Response \u00b7 Image, grey level rows (from your Level column), tall rows with the picture in its cell. You set the two headings (e.g. ID Comment / STR Response).",
      "\ud83d\udce5 Read their replies: pick their filled-in Excel - each response (and their picture, when this PC allows) comes back into the right item, in a Response column. Their file is only read, never changed. Rows it can't match are listed, not guessed.",
      "Sort & copy: pressing on a file to drag it no longer changes the Into folders under the mouse."
    ] },
    { v: "2026.12.61", items: [
      "\u21c4 Sort & copy: pick some files in From (click, Ctrl, Shift, or a drawing line) and Into shows only where those go - e.g. only the 1BRA folder; the bars count only them and the big button copies only them. Nothing picked = the whole folder, as before. 'show all folders' / Esc to go back.",
      "Picking files inside the Into folders doesn't change what's shown; the check before Run and the ACC safety steps are the same."
    ] },
    { v: "2026.12.60", items: [
      "\u2601 ACC folders (Autodesk Desktop Connector): before anything changes in an ACC folder the Toolbox asks first - it happens in ACC for the whole team (Sort & copy, Find, Quick check, Check, Superseded, Names, Replace, Bulk Files, Smart Inbox).",
      "Sort & copy into ACC: a same name is never \"keep both\" (\u2026 (2)) or \"replace\" - you choose skip or a NEW VERSION (copied over it, so ACC keeps its history). ACC dates can't be trusted, so you decide. Paths over 240 characters and files ACC won't take (.bak, ~$ lock files\u2026) are skipped. Files go in batches with a pause so Desktop Connector can keep up. Undo says the copies are deleted from ACC.",
      "Find into ACC: no \"(2)\" copies. Replace by file type in ACC: the clean file is copied over = a new version (no _Replaced, nothing deleted).",
      "Settings \u203A ACC folders: batch size + pause, your own ACC folders, \"Is this folder ACC?\". The health check warns if the Toolbox's own data, program or a Team Board sits in ACC."
    ] },
    { v: "2026.12.59", items: [
      "Quick check, left list: drag a column heading's edge to change its width (double-click the edge = reset); \u2630 Columns (or right-click a heading) hides the columns you don't need. Saved.",
      "Quick check: drag the line between the two cards to make either one wider (double-click it = half and half).",
      "Quick check, right list: smaller group chips. Every problem tag has a \u2714 Accept button - e.g. a new file with no revision yet. Accept for this drawing or for all with the same problem; accepted ones stop counting everywhere (cards, lists, bars), show as a grey tag with \u21b6 undo, and are remembered."
    ] },
    { v: "2026.12.58", items: [
      "Quick check, right list: Count only | With checks switch. With checks, a drawing that is in the folder but has a problem shows amber with short tags (e.g. \u00d73 PDF, T0 is \u2260 MIDP T1, no DWG, name, 0 KB) and the bars say how many have problems. Pick which checks count.",
      "Quick check: every group folds and opens (click its bar) + Fold all / Open all. Groups at 100% start folded.",
      "Quick check, top cards: file types in plain words - e.g. PDF 122/347 \u00b7 225 without \u00b7 +2 extra, with a small bar.",
      "Quick check, left list: proper columns (Drawing number | Rev | Tower | Typology | Model | Problem | Files). Drag over cells in any direction (or click a column heading) and Ctrl+C - like Excel.",
      "Double-click a line in either list = open its folder with the file selected (PDF first)."
    ] },
    { v: "2026.12.57", items: [
      "Folder Check never reads put-away folders: Superseded, _Superseded, _Replaced and the central folder you set in Superseded - so old revisions there no longer count as duplicates or wrong revisions (Quick check, Check, Contents, Review, Names, Compare, Superseded, Replace, Sort & copy).",
      "Step 1 of each view says what is not read (\u2298 Not read: ...). Click change to add your own folders - a name (e.g. Archive) skips every folder with that name, a full path skips just that folder."] },
    { v: "2026.12.56", items: [
      "Superseded: choose which revision stays. Click \u2605 Keep on any row (or pick it and press K) when the right one is not the latest (e.g. keep T0 not T1, D2 not T0) - the others move, and your choice is remembered next time (forget them in step 2).",
      "Superseded: new option in step 2 - keep the revision in the MIDP (else the latest). Each drawing says why it is kept (your choice / as the MIDP / MIDP revision not here); a newer revision that will move is flagged."] },
    { v: "2026.12.55", items: [
      "Folder Check: group the bars by more than one thing - click Tower, Typology and/or Model together (e.g. Tower T1 \u00b7 Typology 1BRA \u00b7 Model INT-21000), so the same typology in different towers / models is never mixed up. Click one again to take it off; None = no groups. In Quick check, Check, Contents, Review, Names, Superseded and Compare.",
      "Quick check: every drawing in the left card (In the folder, Missing, Revision not as the MIDP...) now shows small Tower / Typology / Model tags; Check and Superseded too."] },
    { v: "2026.12.54", items: [
      "Fix: Coordination said \"Excel isn't available\" when exporting a tracker with a type (e.g. [MEP]) - Excel can't save a file name with [ ]. Excel files are now named with ( ) instead, very long names are shortened, and the message says what really went wrong (Excel couldn't start / couldn't save). Same safety for every Excel export (Register, Check, Delegate, Transmittal)"] },
    { v: "2026.12.53", items: [
      "Compare - new layout, now under Tools: steps on the left (1 before · 2 now · 3 compare · 4 share). Change chips on top, Before \u2192 Now card, right card: Unchanged bars - green = unchanged, red = new / revised (P01 \u2192 P02) / removed, 5/8 by Tower | Typology | Model",
      "Folder Check drop-down tidied: Groups, Submission check and Revisions are retired (Check, Contents and the bars do their jobs; an old link opens Contents or Check). No more \"Classic views\" - Contents sits with Quick check / Check / Review"] },
    { v: "2026.12.52", items: [
      "Superseded - new layout, now under Tools in Folder Check: steps on the left (1 folder · 2 find · 3 move). One card: each drawing's latest (stays) with its old revisions under it. No tick boxes - pick rows like My sets (click a \u2714 line = all its old ones); nothing picked = every old revision moves. Right card: Tidy bars - green = only the latest left, red = has old revisions, 5/8 by Tower | Typology | Model"] },
    { v: "2026.12.51", items: [
      "Find - double-checked it is read-only: searching only reads the folders; the only file action is Copy the files to a folder of yours. Extra safety net: a copy that would land inside a searched folder is skipped"] },
    { v: "2026.12.50", items: [
      "Replace by file type - new layout: steps on the left (1 folder · 2 file types · 3 replace). One card: Clean .nwd \u2192 becomes the .nwc. No tick boxes - pick rows like My sets (click · Ctrl+click · Shift+click · Ctrl+A · Esc); nothing picked = every ready row; a \u26a0 row only when you pick it. Right card: Ready bar 3/5 with the counts. Every Folder Check view now has the new layout"] },
    { v: "2026.12.49", items: [
      "Names - new layout: steps on the left (1 rule · 2 folder · 3 check · 4 rename). One card: Names now \u2192 New name (green). No tick boxes - pick rows like My sets (click · Ctrl+click · Shift+click · Ctrl+A · Esc); nothing picked = Rename does every suggested name. Right card: Names right bars - green = follows the rule, red = to fix, 5/8 by Tower | Typology | Model; click a red line to jump to it"] },
    { v: "2026.12.48", items: [
      "Review: no more buttons on every row - pick lines like My sets (click, Ctrl+click, Shift+click, Ctrl+A, Esc) and mark every picked line at once: Space = Checked, C = Comments, X = Not OK, N = note",
      "Review: new layout like Sort & copy - steps 1 to 3 on the left; the right card shows the picked drawing (its files to open, Tower / Typology, the note) and green / red \"reviewed\" bars with 5/8 by Tower | Typology | Model",
      "Folder Check: narrower windows get a slimmer side panel and right card"] },
    { v: "2026.12.47", items: [
      "Contents: new layout like Sort & copy - steps 1 to 3 on the left (the folder, checklist, show), the folder list in the middle",
      "Contents: right card \"Checklist\" - green / red bars with 5/8 and % by Tower | Typology | Model | None; red = still to come, a missing file type is tagged on the green line (no dwg), the done ones fold away"] },
    { v: "2026.12.46", items: [
      "Check: new layout like Sort & copy - steps 1 to 4 on the left (folders, checklist, options + Check, fix & report), the checklist card in the middle",
      "Check: right card \"In the folder\" - green / red bars with 5/8 and % by Tower | Typology | Model | None; red = still to come, wrong revision / missing type flagged on the green lines, the OK ones fold away; files not on the checklist listed below",
      "Check: step 4 has the fix buttons (Fix names, Collect from Folder 1, old revisions to _Superseded) + Copy the result / Excel report; the table lost its Tower · Typology · Model column (the bars show it) so Result and Notes fit"] },
    { v: "2026.12.45", items: [
      "Quick check: new layout like Sort & copy - steps 1 to 4 on the left (folders, check against, what to check, tidy up), two cards on the right",
      "Quick check: right card = the MIDP / My set with green / red bars and 5/8 + % - switch Tower | Typology | Model | None; red = still to come, the done ones fold away (click to show)",
      "Quick check: left card - \"all the drawings in the folder\", one line each: file types (a missing type crossed out in red), how many revisions, files, what's wrong"] },
    { v: "2026.12.44", items: [
      "Sort & copy: From card \"Files | Drawings\" - one line per drawing: its file types (DWG NWC PDF), how many revisions (\"3 revs T0 · T1 · T2\", the latest in green) and how many files; click a drawing = all its files",
      "Sort & copy: progress bars - green = the drawing is already in the Into folder, red = still to come; every folder (Tower / Typology / Model...) shows 5/8 and the %",
      "Sort & copy: step 3 \"Progress against\": the drawings in From, a My set, a pasted list (or no bars); lists you sort by count too. Chips at the top (1BRA 7/8 · All 12/19)"] },
    { v: "2026.12.43", items: [
      "Find: pick the files to copy like My sets - click a file, Ctrl+click to add, Shift+click for a range, click a drawing for all its files; Ctrl+A all, Esc none",
      "Find: the button copies the picked files (\"Copy the 5 picked files\"); nothing picked = all the files shown"] },
    { v: "2026.12.42", items: [
      "Find is its own tab again - in FILES, next to Smart Inbox and Bulk Files (no longer inside Folder Check)",
      "Find is read-only for the folders it searches (company library, history): it never changes, moves, renames or deletes anything there - a note at the top says so",
      "Find: \ud83d\udce5 Copy the files to a folder... - copies the files shown (e.g. the latest revision only) into ONE folder of yours. A folder inside the searched folders is refused. The same file already there is skipped; a different one with the same name is kept as '... (2)'. 'Still working' box with Stop; a CSV log in Exports",
      "Find: after copying, 'Sort them now?' opens Folder Check \u203a Sort & copy with that folder as From"] },
    { v: "2026.12.41", items: [
      "Sort & copy: fixed on the Toolbox window - long file names or a big folder no longer push the Into card and the checked list off the screen (\u25b6 Check, then copy now shows the list at the bottom with \u25b6 Run)",
      "Sort & copy: 'the latest revision only' (and the file types box) moved up to step 1 - Which files - so it's easy to find",
      "Sort & copy: a long check or copy / move shows the 'still working' box (like Find) - how many of how many, done / skipped, the time, the file it is on and its size - with Stop (stops after that file; Undo takes back what went)"] },
    { v: "2026.12.40", items: [
      "Folder Check: Sort into folders and Two folders are now one tool - \u21c4 Sort & copy. The 3 steps stay on the left (From \u00b7 Sort by \u00b7 Into); on the right two cards side by side: From (your files) and Into, with Copy \u2192 / Move \u2192 in the middle - or drag files across",
      "Sort & copy: under each file the MIDP knows, a small line shows Tower \u00b7 Typology \u00b7 Model (e.g. XX \u00b7 2BRA \u00b7 INT-21002); 'not in the MIDP' for drawings it doesn't know",
      "Sort & copy: nothing ticked in Sort by = straight into the folder (the Into card shows that folder as it is, \u2190 Copy / \u2190 Move work too). Tick Tower, Typology... = the Into card shows the folders to be made - drag files onto a folder",
      "Sort & copy: every run is checked first (from Two folders) - \u2714 new \u00b7 \u21bb newer revision (the old one goes to _Superseded) \u00b7 = already there (skipped) \u00b7 open in another program (skipped); then \u25b6 Run. Each file shows its tag before you start. Undo and the CSV log as before",
      "Sort by: the tick boxes now sit in the middle of their buttons"] },
    { v: "2026.12.39", items: [
      "Delegate: the days you set in Tasks (Planner / Plan by day) show as each item's Due - \ud83d\udcc5 Today, \ud83d\udcc5 Thu 10 Dec, a passed day in red 'late'. Move a drawing in the Planner and Delegate follows. A Due typed for the item in Delegate wins. Reminders, Chase up, Workload and exports use it too",
      "Delegate: change the column widths - drag the right edge of a column title (in any task card); every card follows and it is remembered. Double-click the edge = back to normal"] },
    { v: "2026.12.38", items: [
      "Folder Check > Sort into folders: \ud83d\udccb From lists - each folder = a list of drawings: paste the numbers (a column from Excel) or pick a My set from the Drawing Register (it follows the set). With 'the latest revision only' you get the latest of each",
      "Sort into folders: drag files onto a folder yourself (Ctrl / Shift for many) - for your own judgement, e.g. what a drawing is used for. \u271a New folder makes your own folders; the next revision of a dragged drawing goes to the same folder by itself",
      "Sort into folders has a new layout: the 3 steps in a panel on the left (Folder \u00b7 Sort by \u00b7 Where), the folders on the right. Ways to sort are grouped (MIDP / the file / yours); extra buttons are in drop-downs (\u271a Add, Into, View)",
      "Sort into folders: 'Into \u25be > Here, in the same folder' makes the folders inside the folder you sort. \u2605 Saved keeps the lists, your folders and what you dragged - next time is one click"] },
    { v: "2026.12.37", items: [
      "Folder Check > \u21c6 Replace by file type (under Tools): for Navisworks - the clean .nwd you saved becomes the .nwc, for the whole folder in one go. The old .nwc goes to a dated _Replaced folder first (or delete it), then the .nwd is renamed to .nwc",
      "Checked first: a model open in Navisworks is skipped; an .nwc newer than the clean file (exported again?) waits for your tick. Subfolders, Recent folders, keep the .nwd too, a CSV log, and Undo last run"] },
    { v: "2026.12.36", items: [
      "Tasks > Planner: every day in the calendar stays the same size - a day with many drawings scrolls inside (and keeps its place after a drop)",
      "Planner: fixed a small \u21f5 box that could stay on screen after dropping drawings. Esc cancels a drag"] },
    { v: "2026.12.35", items: [
      "Tasks > Plan by day: click \u25b8 on a day (or \u25b8 in the header for all) to see its drawings - number, description and Tower \u00b7 Typology \u00b7 Model in small text. Click to pick (Ctrl / Shift for many) and drag them onto another day",
      "Tasks: new \ud83d\udcc5 Planner view - the drawings on the left, a calendar on the right. Drag one or many onto a day; drag back to the left = not planned. \u26a1 Spread automatically fills it for you; double-click a drawing = Done",
      "Planner reports: Copy report (target per day, for an email / Teams), Excel (CSV) and a Report page (print to PDF) - what's done, what's left, the target each day, ahead / behind"] },
    { v: "2026.12.34", items: [
      "Tasks > Checklist view: a \"Plan day\" column on a planned task (from Plan by day) - Today in colour, a day that passed and isn't done in red \u26a0. Filter it like Excel (tick the days you want) or sort by it",
      "Checklist view: a quick pick next to Everyone - Plan: today \u00b7 next work day \u00b7 this week \u00b7 late \u00b7 not planned"] },
    { v: "2026.12.33", items: [
      "Tasks: snips - keep a screenshot with a task, no task folder needed. Win+Shift+S, then Ctrl+V: in the task window, on a clicked task, or with nothing clicked = a new task from the snip (a message from Teams or an email). \ud83d\udcf7 on the task - click to see it big, add a note, previous / next",
      "Tasks: \ud83d\udcc5 Plan by day (task window, or right-click a task) - how many items a day (or finish by a date), which items each day, when the last one is done, a day per person, your work days. Keep the plan: the list shows \ud83d\udcc5 4 behind / 2 ahead. Copy as text for an email",
      "Delegate: opening a long task no longer squashes the selection bar, and the columns stay put when a task is opened or folded"] },
    { v: "2026.12.32", items: [
      "Folder Check > Two folders: the plan is a short summary for any number of files - one line per group (\u2714 new here \u00b7 \u21bb newer revision \u00b7 \u21e7 yours is newer \u00b7 = already there \u00b7 \u26a0 need a look \u00b7 \u2716 can't go). Click a line to see its files; one choice changes the whole group",
      "Two folders: a newer revision coming in now moves ALL the older ones there to _Superseded by itself (T0 and the one with no revision in its name) - \"T1 replaces T0 + no rev\". Keep both / skip are still there",
      "Two folders: after the run, older revisions still next to the new ones are offered to _Superseded. Undo puts everything back; the CSV log lists the old revisions moved and what was skipped"] },
    { v: "2026.12.31", items: [
      "Tasks and Delegate share ONE checklist: tick, re-assign, re-date, add or delete an item in either tab and the other shows it straight away - the same progress in both",
      "One code for both: a delegated task keeps its Tasks code (TL-028, items TL-028.1...). Older delegated tasks take their Tasks code too - replies to older packs (T004...) still find them. A code used by a different task in the other tab is flagged (\u26a0)",
      "Delegate: one card per task (its items under it), or \u2630 One table. No tick boxes - click rows like My Sets (Ctrl / Shift, Ctrl+A, Esc)",
      "Drawing Register > Model list: no tick boxes - click the space at the left of a row to pick it"] },
    { v: "2026.12.30", items: [
      "Auto-assign: ⚡ Auto-assign... in the task window (and Checklist view > With the n selected) gives each item to the best person - skill for the kind of drawing (Plans / Sections / Elevations / Details, 1-5 ★), who already has that tower / typology, how busy they are and how often they finish on time. You see the plan first and can change any name",
      "People & skills: rate your team once (0 = never give them this kind, 1-5, max open items)",
      "Task window checklist: no tick boxes - pick rows like My Sets (click, Ctrl, Shift, Ctrl+A, Esc)"] },
    { v: "2026.12.29", items: [
      "Task window: the \"Show list changes\" tick sits on the same line as \"Follows My set\" again (it was centred on its own line, in capitals)",
      "Checked with a big project (3,000 drawings, 60 tasks, a 400-item checklist): every tab opens without errors at laptop and large screen sizes, light and dark"] },
    { v: "2026.12.28", items: [
      "Checklist view: the list scrolls again (the panel was growing as tall as the list on some computers)",
      "Checklist view: a filter ▾ on every column title, like Excel - tick the values to show (each with how many), (Blanks), search, Sort A-Z / Z-A. Above each checklist: \"Showing 12 of 60 · 3 done · 9 to do\"; Clear all filters",
      "Checklist view: no tick boxes - pick rows like My Sets (click, Ctrl+click, Shift+click, Ctrl+A, Esc); drag the edge of a column title to make it wider / narrower (kept)"] },
    { v: "2026.12.27", items: [
      "Coordination: No. and Issue snap keep a fixed width (the table no longer stretches them to fill the window) and the picture sits in the middle of its cell; only Description, Location and your own columns change width"] },
    { v: "2026.12.26", items: [
      "Coordination: click a picture - scroll the mouse wheel to zoom in / out right where the mouse is (up to 10x its real size), drag to move around, double-click to fit. The bar on top: - / zoom % / + / Fit / 100% / close; keys + - 0 and Esc"] },
    { v: "2026.12.25", items: [
      "Two folders: the preview pane is gone. Double-click a file to open it, or right-click it: Open, Show in its folder, Copy / Move to the other side"] },
    { v: "2026.12.24", items: [
      "Two folders > preview: clicking a file never opens it or asks 'open or save' any more. Pictures (with their size in pixels) and text files show in the pane; a PDF shows only when Adobe Reader is on the PC, otherwise its details. Open opens a file only when you click it"] },
    { v: "2026.12.23", items: [
      "Folder Check > \u21c4 Two folders: two folders side by side like Explorer. Pick files (click, Ctrl, Shift, Ctrl+A), then Copy / Move with the middle buttons or drag them across (it asks Copy or Move). Every file is checked first - ready / already there (newer or the same) / the same drawing with another revision / the same file under another name (spaces, dots, dashes) / open in another program / path too long / no space - and you pick replace, keep both, skip or move the old one to _Superseded. \u25b6 Run: what can't go is skipped, the rest goes. Undo, a CSV log, compare the two sides, a preview pane (pictures, PDF, text) and \u2605 folder pairs"] },
    { v: "2026.12.22", items: [
      "Smaller backups: the spare copies (*.backup, *.tmp) are left out - about half the size. Kept: every day for the days you choose (3 / 7 / 14, 7 by default), then one a week for 3 weeks; the newest 5 manual / before-restore backups; the newest 3 program versions. Settings > Backups shows the space they use and has \ud83e\uddf9 Clean up now (applies the rules and takes the spares out of the backups you already have)"] },
    { v: "2026.12.21", items: [
      "Coordination > Excel: fixed some pictures missing - every picture is now loaded before it's copied into Excel, and each one is tried up to 3 times"] },
    { v: "2026.12.20", items: [
      "Coordination: a tracker per type - New MEP / ARC / STR / ID / Civil / Landscape / Facade tracker (or your own type). Each type remembers its columns: a new MEP tracker starts with your MEP columns, an ARC one with your ARC columns. The drop-down groups them (MEP coordination, ARC coordination...)",
      "Coordination: pick what to send - click rows (Ctrl / Shift for more, Ctrl+A all, Esc none) - then \ud83d\udce4 Export and send: which items (the selected / not sent yet / all), To and Purpose (both needed before it exports), an optional note, Excel or HTML. The file is named and headed with who it's to and why, and it's logged straight away",
      "Coordination: drag the right edge of a column title to make it wider or narrower (not No. or Issue snap); the Excel export uses your widths"] },
    { v: "2026.12.19", items: [
      "Coordination > Export > Excel: on a PC that doesn't let the Toolbox save pictures as files, each picture now goes into Excel through the clipboard instead (copied and pasted into its cell, then fitted and centred) - no file needed. If a picture still can't go in, the message says what the PC refused"] },
    { v: "2026.12.18", items: [
      "Coordination: pasted pictures are now saved as files on PCs that block the usual way - the Toolbox tries Windows' own image tool, then a plain byte-for-byte file (checked after saving) - so they go into the Excel. Pictures kept inside the Toolbox before are saved as files when you open the tab or export",
      "Coordination: a cleaner table - every row the same height, no boxes around the text (type straight in the cell), light lines between rows and columns, long text wraps inside its column"] },
    { v: "2026.12.17", items: [
      "Coordination > Export > Excel: each picture now fits inside its cell (keeping its shape) and sits in the middle of it; it moves and resizes with the cell"] },
    { v: "2026.12.16", items: [
      "New tab: \ud83d\udcf8 Coordination - coordination trackers. Snip an issue (Win+Shift+S), Ctrl+V in the tab: a new row with the picture (click a row first to put it there). Type the Description and Location; + Column adds more (Responsible, Discipline, Status, Due date, Response... or your own) - move, rename, delete them. Export \u25be Excel (pictures in the cells, ready for their response) or an HTML page (any PC, print to PDF), then Log as sent: the items are marked as coordinated (to whom, when), in the Sent log and the Transmittal history. One tracker per round / package"] },
    { v: "2026.12.15", items: [
      "Drawing Register: no tick boxes any more - click rows to select them (Ctrl / Shift for more, Ctrl+A = all shown). The bar with Set Tower / Typology..., Set scope \u25be, Select all shown and Clear selection now sits in the line above the list, so it never covers a row"] },
    { v: "2026.12.14", items: [
      "Tasks > Checklist view: click a column title (No., Drawing, Description, Tower, Typology, Model, Who, Due, Status) to sort A-Z \u25b2, again Z-A \u25bc, a third time back to the checklist's own order. Empty ones go last; the sort is remembered; the items keep their numbers"] },
    { v: "2026.12.13", items: [
      "Drawing Register: select rows like in My sets - click a row = just that one, Ctrl+click = add / take off, Shift+click = every row in between, Ctrl+A = all shown, Esc = none. Then Set scope \u25be, Set Tower / Typology..., Status, or right-click for all of them at once",
      "Drawing Register: after you change a row (scope, status, Tower / Typology...) the list stays where you were - up / down and sideways"] },
    { v: "2026.12.12", items: [
      "Folder Check > \u26a1 Quick check (opens first): one line - folder(s), against the MIDP (whole, or by Section / Tower / Typology / Scope, a My set, or only what's in the folder), expected file types, ignore revision on / off - then \u25b6 Check. Four cards: 1. drawing numbers vs the MIDP (missing, not on the list, revision not as the MIDP), 2. quantity per file type (expected / drawings / files), 3. duplicates (the same drawing + type twice - different revisions or a copy) with Keep the latest, 4. the rest: missing one of its types, empty files, named differently, not a drawing, name not as the rule. Click a card for the list; Copy the summary for an email; \u2605 Saved checks"] },
    { v: "2026.12.11", items: [
      "Folder Check > \ud83d\udcc2 Sort into folders: sort a folder's files into new folders. Tick one or more ways - Tower, Typology, Model, Section, Scope, File type (PDF / DWG / IFC / DWF...), Series (10000, 20000... from the drawing sequence), Revision, a part of the number, In the MIDP or not, Month changed - and put them in any order (\u25c0 \u25b6). See every folder first and rename any of them; then Copy (safe) or Move. Nothing is overwritten; Undo puts it back. \u2605 Saved keeps your favourite sortings",
      "Sort into folders accepts new groupings without an update: \u271a My grouping (your own rules - e.g. Markups = names with MARKUP) and any extra column of the Drawing Register show as groupings to tick",
      "Drawing Register: a Scope column (e.g. Interiors, Facade, Landscape) - tick drawings > Set scope \u25be, or right-click > Scope. In the Excel export too"] },
    { v: "2026.12.10", items: [
      "Drawing Register: \ud83d\udd01 renumbered drawings. When a new MIDP loads, a drawing that left it and a new one that is clearly the same drawing (same sequence, same title, same place, only a code changed - e.g. PLN \u2192 SEC) show as a pair. Sure pairs are ticked for you, Likely ones aren't, and two possible matches ask Which one?. A ticked pair keeps My sets, Tower / Typology, status, link and notes on the new number; the old number stays as a note. For a MIDP already loaded: Removed from the MIDP > Find renumbered drawings...",
      "Tasks: in the task window, checklist items that are drawings show the drawing number and the description in their own columns",
      "Tasks > Checklist view: drawing items show Tower, Typology and Model (from the Drawing Register) in their own columns - the model opens with a click",
      "Fixed: a script error when clicking \u270e to rename a reference"] },
    { v: "2026.12.09", items: [
      "Folder Check > Find and Check: a big or network folder no longer looks stuck - a box shows it's still working: files and folders read so far, folders to go, the folder it's in, the time so far, and Stop. A folder with thousands of files is read a little at a time, so the window keeps answering",
      "Journey: Transmittal (sent for the task or carrying its drawings, and the replies - Status C shows red), the Drawing Register (a newer MIDP that changed or removed its drawings) and Folder Check (a check of the My set the task follows) now show on a task's journey",
      "Journey: \u270e Plan the route - tick the stops a task should pass; the ones not reached yet show grey. A template keeps the route (or the route the task actually took). The close-out pack gets a Journey page"] },
    { v: "2026.12.08", items: [
      "Tasks: \ud83d\ude86 Journey - see what a task went through, like a train line: Created \u2192 Checklist (Register) \u2192 Task folder \u2192 Delegate \u2192 Transmittal \u2192 Sent back / work came back \u2192 Folder Check \u2192 Milestone \u2192 Finish. Blue = done, red = a problem, filled = where it is now, grey = still to come. Click a stop for its history; click again (or Open in...) to go to that tab. Side branches show follow-ups and what it waits for. Open it from the task window, the right-click menu or the Workflow side panel"] },
    { v: "2026.12.07", items: [
      "Tasks > From the MIDP: nothing is ticked by itself any more - only what you tick. Ticks stay while you search again, so you can pick from several searches. Click anywhere on a row to tick it; shift-click ticks every row in between. Update from the MIDP then follows only the drawings you picked"] },
    { v: "2026.12.06", items: [
      "Drawing Register > List lookup > Export \u25be > Choose columns: tick the columns you want (e.g. Rev, Rev (MIDP), Drawing number + revision like ...-50000-T0, Section, Model path), put them in order, and choose which columns stay in view when scrolling sideways in Excel (e.g. up to Description). Used by Excel, the HTML page and Copy as text"] },
    { v: "2026.12.05", items: [
      "Task folder: the Windows folder picker no longer shows Make New Folder (its name box loses what you type when the folder tree refreshes). Pick the place, type the folder name in the Toolbox; new folders typed at the end of Where (e.g. ...\\Tasks\\2026) are made for you"] },
    { v: "2026.12.04", items: [
      "Tasks: \u2611 Checklist view - every checklist item as a row you edit in place: for drawings the number and the description in separate columns; the item, who (with names to pick), due (dd/mm), status (click: To do \u2192 Doing \u2192 Done). Add items at the bottom of a task (paste several lines = several items). Tick rows (shift-click = a range) and With the ticked \u25be: mark done, who, due date, move to another task, delete. Filter by task, what to show, who, or words",
      "Workflow: cleaner cards - plain lines between them (no arrowheads, no words on the lines; the legend at the top says what each line style means, and pointing at a line tells you too); the \u25cf dots show only when you point at a card"] },
    { v: "2026.12.03", items: [
      "Drawing Register > List lookup: tick rows (click a row, shift-click = a range, the box at the top = all) and \u270e Edit ticked - one model / Tower / Typology for all of them at once"] },
    { v: "2026.12.02", items: [
      "Workflow: a card you moved now follows when the pills are hidden or shown (the cards close up), and a card can never sit on another one or on its pills - it is pushed clear. Cards you moved before this version go back to their place once",
      "Workflow: \u25eb hides / shows the details pane on the right; zoom in and out freely - the \u2212 / + / Fit control at the bottom right, or Ctrl + mouse wheel (click the % for 100%)"] },
    { v: "2026.12.01", items: [
      "Folder Check > Check now also does Revisions and Compare: Checklist \u25be > The MIDP's revisions (or a LOD list) checks only the drawings in the folder - same / older / newer than the MIDP / not in the MIDP",
      "Options \u25be > Compare with an earlier submission: new since then, revised (T0 \u2192 T1), same revision but the file changed (re-issued without a new revision?), gone since then. Options \u25be > Only the drawings in the folder hides the missing ones for any list",
      "View \u25be is shorter: Check \u00b7 Find \u00b7 Review \u00b7 Names; Revisions and Compare are under Classic views"] },
    { v: "2026.11.78", items: [
      "Folder Check: a new, minimal layout - one View drop-down instead of a row of buttons (Check, Revisions, Find, Review; Tools: Names, Compare; Classic views: Contents, Groups, Submission check, Superseded). It opens on Check",
      "Check: one slim bar (Folders \u25be \u00b7 Checklist \u25be \u00b7 Options \u25be \u00b7 Check \u00b7 \u2605 Saved \u25be); after a check: the counts in one line, and three drop-downs - Show, Group, Actions (fix names, collect, move old revisions out, copy into folders by group, copy / Excel / CSV report, log to Transmittal, save the check)",
      "Check now does what Contents, Groups, Submission check and Superseded did: the older revisions in the folder show next to the one found; Actions > Excel report (from Submission check); Group; Move old revisions out"] },
    { v: "2026.11.77", items: [
      "Workflow: \ud83c\udfc1 Milestones (e.g. IFC Submission \u00b7 15 Dec) - a pill under the tasks that feed it, with a countdown; amber / red when a task before it is at risk, late or due after it. Make one with \ud83c\udfc1 Milestones \u25be; drag a task's \u25cf onto it (or right-click > Feeds a milestone); click it for its tasks, rename, change the date",
      "Workflow: pills on the right of a card - \ud83d\udcd0 My set (34/89 \u2714), \ud83d\udcc1 Incoming (pulses with new files since you last looked; click to open), \u2753 waiting on someone outside (MEP consultant \u00b7 6 days). \ud83d\udcce hides them"] },
    { v: "2026.11.76", items: [
      "Workflow cards: a progress ring, a coloured edge (green on track, amber at risk, red late), days left / late, initials (3 + \"+n\"), an icon row (drawings, folder, waiting on, how it was closed)",
      "Workflow: a people pill next to a task with 2+ people (a Delegate group shows as one pill: North Egypt \u00b7 6 people) - click it for who and how many items each; \ud83d\udc64 hides the pills",
      "Tasks: when a task is ticked Done, a small panel asks how it was closed - Just done, Transmittal, Printed / handed over, Email / Teams, Checked internally, Not needed (a TR is never required). Ask always / only for tasks with drawings / never"] },
    { v: "2026.11.75", items: [
      "Workflow: fixed a script error when the mouse moved right after dragging a card",
      "Workflow: disconnect tasks - in the details on the right, \u2715 next to each link; \u2702 Disconnect from all (also on right-click) takes a task out of its group, back to Not connected yet"] },
    { v: "2026.11.74", items: [
      "Tasks: one compact bar - buttons for All tasks (open and done), Board, Calendar, Workflow; the lists (Today, This week, Overdue, To delegate, Waiting, On hold, All open, Done) in one List drop-down. Rows are one line each",
      "Workflow: every card the same size, with a connector at the top and the bottom; drag a card to place it where you want (kept; Tidy up puts them back); the tasks not connected yet show on the left by default - connect one to any card of a group and it joins that group"] },
    { v: "2026.11.73", items: [
      "Workflow > Present: the details panel is no longer cut off (the boxes don't grow over it any more); the button turns into \u25a0 End"] },
    { v: "2026.11.72", items: [
      "Tasks: Links and Workflow are now one view - \ud83d\uddfa Workflow (top to bottom). Separate connected groups sit side by side, each in a frame; the Show drop-down lists every group",
      "Workflow: every box has a connecting point \u25cf - drag it onto another box: waits for / found while doing / continues / merge. The \ud83d\udd17 button shows the open tasks not connected yet - drag from their \u25cf to connect them",
      "Workflow keeps what Links had: the longest waiting chain glows, duplicates outlined red, date clashes dashed, task groups on the boxes, right-click = the task menu"] },
    { v: "2026.11.71", items: [
      "Tasks > \ud83d\uddfa Workflow: how the work grows, as boxes and arrows from top to bottom. Each box: progress (done / total), the people, and Delegate (T004 \u2192 Ana, or not handed out yet). Click a box = everything about it on the right: remaining items, people, Delegate, what it waits for, references (click to open)",
      "Right-click a task: \u21b3 Found while doing this - new task (e.g. the lighting link while updating the ceiling; it can hold the main task until done) \u00b7 New task that continues this one / Continues an earlier task (work handed to you again)",
      "Workflow: \u25b6 Present (full screen for a meeting, \u2190 \u2192 from box to box, Esc to end) \u00b7 Export: an HTML page (the picture + every task) or text for email / Teams"] },
    { v: "2026.11.70", items: [
      "Folder Check > Check (was Checklist): three drop-downs only - 1. Folder(s) to check (one or more), 2. Checklist (or None - just the folder), 3. Other (file types, near matches, names, Folder 1). The fix buttons appear only when there is something to fix",
      "Incorrect names: a file like 40440.pdf (sheet number only), Revit's own export name (Sheet - 40440 - ...), one wrong code (SEC for PLN) or spaces instead of dashes is matched to its drawing - it counts in the quantity, but it is flagged. Fix the names renames them to the drawing number. The revision is left out (its own check)",
      "Without a checklist, short names are matched through the Drawing Register"] },
    { v: "2026.11.69", items: [
      "The Toolbox icon on the taskbar is now automatic, wherever the Toolbox folder is: the program points at one fixed place (C:\\Users\\Public\\Documents\\LewsToolbox) and copies its icon there when it opens. No Notepad. Close and open the Toolbox once after this update"] },
    { v: "2026.11.68", items: [
      "Settings > Pin to the taskbar: part A - the Toolbox icon on the taskbar button. A one-time Notepad find / replace with your full icon path ready to copy; Settings shows when it is done"] },
    { v: "2026.11.67", items: [
      "Drawing Register: a new \u2637 Filter columns button - a neat panel with a box per column (Drawing, Rev, Title, Section, Tower, Typology, Model, Note) that never moves while you scroll. The headings are clean again: a dot shows a filtered column; click a column name to filter it. Fixes typing in the filter boxes after scrolling down"] },
    { v: "2026.11.66", items: [
      "Pin to the taskbar / Start with the Toolbox icon: Settings has the steps, with your own paths ready to copy (the shortcut location, Start in, the icon). You make the shortcut once by hand - the Toolbox makes nothing itself"] },
    { v: "2026.11.65", items: [
      "Drawing Register: correct a wrong drawing number (right-click a drawing > Correct the drawing number, or \u270e in its Set window). It keeps its Tower / Typology / status / sets; the old number and why stay as a note (shown under the title, in History, in the Excel export). A MIDP that still has the old number is read as the corrected one"] },
    { v: "2026.11.64", items: [
      "Find: column widths can be changed - drag the edge of a column heading; the widths are kept. Double-click an edge to go back to the normal widths"] },
    { v: "2026.11.63", items: [
      "Folder Check > Find finds what Explorer finds: folders with very long paths are read (through their short name), folders with their own icon / OneDrive folders aren't skipped, and a name that just contains the number counts (\"contains\"). A folder that can't be read is reported",
      "Find: a new, cleaner result - for each drawing its files with the LATEST ON TOP: Rev \u00b7 Type \u00b7 File name \u00b7 Folder \u00b7 Modified (date and time) \u00b7 size, with the drawing and its Tower \u00b7 Typology \u00b7 Model beside them and a thin line between drawings",
      "Find: the drawings box uses the full width (scrolls for long lists, counts them); Find / Clear and one \"Add drawings from \u25be\" menu (Excel / CSV list, Drawing Register, My sets)"] },
    { v: "2026.11.62", items: [
      "Folder Check > Find: \"latest revision only\" no longer hides files silently - it says how many more are hidden (and how many have no revision in their name, e.g. ...-10100.pdf), with \"show all revisions\". Files without a revision show \"no rev in name\""] },
    { v: "2026.11.61", items: [
      "SAFE EDITION: no command-line tools, no scripts, no hidden programs (no hidden browser or Word), no registry changes, no shortcuts, no internet, nothing scrambled. FOR-IT.html (in the folder) tells IT exactly what the Toolbox does - use it at work only with IT's OK",
      "PDFs: the page opens - Ctrl+P > Microsoft Print to PDF. Zips: close-out packs and transmittals to send are folders (right-click > Send to > Compressed folder)",
      "Paste files: in Explorer Shift + right-click > Copy as path, then paste. Screenshots: save the snip as a file, then + Add files",
      "Task packs are plain, readable HTML. The Launcher runs no scripts and loads no website icons"] },
    { v: "2026.11.60", items: [
      "Folder Check > Contents and Checklist: Group: Tower \u203a Typology \u203a Model (or Tower, Typology, Model...) - one line per group with how many are finished / missing and a bar; click a group (or Open all) to see its drawings. The grouping is kept",
      "Folder Check > Contents and Checklist: a \ud83d\udcc1 My set \u25be button - use one of your My sets as the checklist straight away"] },
    { v: "2026.11.59", items: [
      "Folder Check > Groups: Copy into folders - makes Tower / Typology / Model folders (as you group them) and copies or moves the drawings into them. Rename any folder first (kept for next time), the latest revision only if you like, drawings not in the MIDP into Others. Never overwrites; Undo",
      "Bulk Files: a link \"Sort into Tower / Typology / Model folders\" opens it with the same folder"] },
    { v: "2026.11.58", items: [
      "Delegate: a task that is on hold in Tasks (it waits for another task) is tagged in the Delegate list, and the next files you send say so - the task pack shows ON HOLD with what it waits for and why; the Excel sheet has an ON HOLD section on its Guide sheet. When the other task is done, the next files don't"] },
    { v: "2026.11.57", items: [
      "Tasks: a Groups panel (right) - a building, an area, a package. Drag tasks onto a group; a task can be in more than one; click a group = only its tasks; right-click = rename, fill from a tower, delete",
      "Tasks: drag a task onto another = link them (one must finish first). The waiting task shows On hold (and why), \u26a0 when the other one is due later; when the first is done it can continue (tag + bell). On hold view; weekly summary lists them",
      "Tasks: possible duplicates (the same drawings, My set or title) are flagged before a task is added or given to someone - Merge, Keep both or Cancel. Delegate asks too when the drawings are already given out. Duplicates view",
      "Tasks: Links view - every task a node, arrows = must finish first, boxes = groups, the longest waiting chain glows. Drag nodes (kept), drag from a node's dot to another to link, click = open"] },
    { v: "2026.11.56", items: [
      "Drawing Register: importing a generated drawing list checks every Tower / Typology / Model against the model list. What doesn't match opens in a window (why, and the fix): Use the model list, Keep the file's values, or Export them. Kept ones show \u26a0 NOT AS MODEL LIST until fixed"] },
    { v: "2026.11.55", items: [
      "Drawing Register: the model list is the main reference - a drawing with a model takes that model's Tower + Typology from the list (when you save, when the list changes or is imported, and when the project opens). A model with several typologies keeps the drawing's own if it's one of them; anything that doesn't match the list shows \u26a0 CONFLICT"] },
    { v: "2026.11.54", items: [
      "Drawing Register edit window: \u2922 (top right) makes it big, or drag the bottom-right corner - the size is remembered. The model list shows the full model number and the description wraps instead of being cut"] },
    { v: "2026.11.53", items: [
      "Folder Check > Names: the revision stays as you type it (T1 stays T1 - no more T01). The automatic fix follows your rule's revision example: T1 = one digit, P01 = two"] },
    { v: "2026.11.52", items: [
      "Drawing Register: Model list window (Models view, or Setup > Models) - your model list in its own columns, exactly as in your Excel (Sheet location, Scope, Classification, Model type, path...). Edit a cell, + Add row, Delete, Export to Excel in the same format with your new rows in it",
      "Importing the model list keeps every column and the sheet name; the path column is the link (not Sheet location); general models (Tower -) keep their description. Rows you added here stay when you import the file again",
      "A new model typed in the edit window joins the model list too"] },
    { v: "2026.11.51", items: [
      "Drawing Register edit window: a \"From the model list\" tab (opens first) - every model with its Tower \u00b7 Typology, searchable. One click sets all three; a model on two typologies shows as two rows; rows that clash with the list are marked \u26a0 and can't be picked",
      "List lookup: an \u270e Edit button (or double-click) on each drawing - changes the register and the lookup row together"] },
    { v: "2026.11.50", items: [
      "Drawing Register edit window: pick the Model first - its Tower and Typology fill in by themselves. A model with several typologies asks which one",
      "One model may hold several typologies now; only a Tower + Typology with two different models is a conflict"] },
    { v: "2026.11.49", items: [
      "Drawing Register: the edit window (double-click any drawing, or \"+ set\") now has drop-downs - Typology shows the ones of the chosen Tower, Model only the one that goes with that Tower + Typology. New... lets you type a new one",
      "A choice that doesn't line up with the list (a model that belongs to another typology, or a second model for a Tower + Typology) is flagged and can't be saved; drawings that already clash show \u26a0 CONFLICT"] },
    { v: "2026.11.48", items: [
      "Drawing Register: an empty Tower, Typology or Model cell has \"+ set\" - pick from the models table (the ones for that tower first), or type a new one. A model brings its Tower and Typology; a Typology brings its model. Tick rows first to set them all at once",
      "Drawing Register: typing in Search or a column filter no longer redraws the list - rows just hide / show"] },
    { v: "2026.11.47", items: [
      "Folder Check > Groups: what a folder holds, grouped Tower \u203a Typology \u203a Model (from the MIDP) with counts. Click the arrow to open a group and see its drawings (revisions, file types). Group by Model or Tower too; Open all / Close all; search"] },
    { v: "2026.11.46", items: [
      "Fixed: \"couldn't load lt-transmittal.js - Permission denied\". Antivirus was most likely blocking it: zips are now made with Windows' own .NET zip (no execution-policy switch, no hidden-window switch), and the message tells you where to allow the file if it's still blocked"] },
    { v: "2026.11.45", items: [
      "Folder Check > Names: one line per file - the Rename to boxes, MIDP / set / list tag and revision link sit on one line; What's wrong shows in full when you point at it; \u26a0 (point at it) = the new name still breaks the rule"] },
    { v: "2026.11.44", items: [
      "Folder Check > Names: Correct names from \u25be the MIDP, one of My sets, or an Excel / CSV list - a wrong name gets the right number from there",
      "Names: edit the number and the revision on each row (single), or Set / Revision +1 / Use MIDP revision for all ticked rows (bulk); Shift+click ticks a range"] },
    { v: "2026.11.43", items: [
      "Fixed: the \"trIssued\" script error in the Drawing Register. If the revision helper file doesn't load, the Toolbox now reads it by itself (or tells you which file is missing)"] },
    { v: "2026.11.42", items: [
      "<b>Folding a task is smooth</b> (Delegate): its items fold away in place, in a few quick steps &ndash; the list isn't drawn again and doesn't jump" ] },
    { v: "2026.11.41", items: [
      "<b>Work outline</b>: in the task window (Delegate and Tasks) write what they need to adjust &ndash; one point per line, <b>Tab</b> = one level in &ndash; it numbers itself (1. a. i.) and goes in the <b>task pack</b>, the <b>Excel task sheet</b> (Guide sheet) and the <b>Team Board</b>",
      "<b>Collapse one task</b>: the &#9662; button in front of a task (Delegate) folds only that task &ndash; or right-click it: Collapse this task. In the <b>task pack</b>, &#9662; on a task folds just that one too. Collapse all / Expand all stay in the filter bar" ] },
    { v: "2026.11.39", items: [
      "<b>Folder Check, simpler</b>: five views &ndash; <b>Contents</b>, <b>Checklist</b>, <b>Revisions</b> (new), <b>Find</b>, <b>Review</b> &ndash; and <b>Tools &#9662;</b> for Submission check, Names, Compare and Superseded",
      "<b>Revisions</b> (new): a folder or a list against the <b>MIDP</b> or a <b>LOD list</b> &ndash; same / older / newer, with Tower &middot; Typology &middot; Model; only one set if you like; Export CSV",
      "<b>My sets everywhere</b>: Contents and Find take one of My sets too (Contents follows the set when it changes)",
      "<b>Tower &middot; Typology &middot; Model</b> is one compact column in every list" ] },
    { v: "2026.11.38", items: [
      "<b>Live lists</b>: a task made from one of <b>My sets</b> (Task checklist, or From the MIDP &gt; My set) now <b>follows the set</b> &ndash; in Tasks and in Delegate. Add a drawing to the set: a <b>NEW</b> item appears. Take one out: its item is <b>flagged removed</b> (never deleted; it doesn't hold the task open and isn't sent). <b>Accept the changes</b> clears the marks; <b>Show list changes</b> hides them; <b>Stop following</b> keeps the items as they are",
      "<b>My sets</b> shows where each set is used (Tasks, Delegate, Folder Check)",
      "<b>Task packs: Sort</b> by drawing number, model or tower (nothing is hidden)" ] },
    { v: "2026.11.37", items: [
      "<b>Delegate: selecting stays still</b> &ndash; like My sets: click a row = it's highlighted (Ctrl + click = one more, Shift + click = a range); the list isn't drawn again and doesn't move. Then click an <b>Assigned to</b> cell, or use the bar (always there) &ndash; the list keeps its place after the change too" ] },
    { v: "2026.11.36", items: [
      "<b>Task packs show the full name</b> of every item &ndash; never cut, all the same size; a long name wraps onto a second line",
      "<b>Send to people &rarr; Which tasks</b>: tick only the tasks to send (tasks you ticked in the list come in ticked); the people follow",
      "<b>Delegate</b>: Ctrl + click / Shift + click rows to select, then <b>click an Assigned to cell</b> &ndash; one person for all of them",
      "<b>Task packs</b>: nothing extra next to each drawing any more. Want the model there? Tick <b>show each drawing&#39;s model</b> in <b>Send to people</b> (only the model; remembered for next time, the Team Board follows it)" ] },
    { v: "2026.11.35", items: [
      "<b>Assign many at once</b> (Delegate): tick items (or a task = all its items) &ndash; the bar on top: <b>Assign to</b> a person of your groups, Status, Due, for all of them",
      "<b>One line per item</b> in Delegate, with a <b>Tower &middot; Typology &middot; Model</b> column for drawings &middot; <b>hide the item numbers</b> of a task (the <b>#</b> next to its ID, or right-click)",
      "<b>Task packs</b>: the drawing isn't repeated under each item any more &ndash; Tower &middot; Typology &middot; Model instead, one line per item, a wider page. A group's lead <b>ticks several items and assigns them together</b>",
      "<b>Tasks checklist</b>: tick items (Shift = a range) and set Who / Due / Status for all of them &middot; Tower &middot; Typology &middot; Model in its own column &middot; <b>Hide item numbers</b> &middot; a wider task window" ] },
    { v: "2026.11.34", items: [
      "<b>Watched folders on the Core</b> (Home): each folder with its new / changed / removed files, <b>&#8635; Refresh</b> and <b>+ Watch a folder</b> &ndash; click a folder for the Incoming list (as on the Dashboard)",
      "<b>Folder Check &rarr; Submission: &#128193; My set</b> as the list &ndash; found / missing / not on the list for a set's drawings (any revision counts, the one found is noted)",
      "<b>My sets follow the MIDP's order</b> by themselves, however you add drawings &middot; <b>Only the ones not in the set yet</b> shows what's still missing &middot; <b>Order: mine</b> if you want your own order" ] },
    { v: "2026.11.33", items: [
      "<b>List lookup &rarr; &#9745; Task checklist</b>: a new task whose checklist is the list, in its order &middot; in Tasks &rarr; &#128216; From the MIDP, the <b>List lookup</b> is a choice next to My sets (both keep their own order)",
      "<b>Checklist items show Tower &middot; Typology &middot; Model</b> under them when they are drawings of the MIDP &ndash; the model opens with a click" ] },
    { v: "2026.11.32", items: [
      "<b>List lookup from My sets</b>: <b>&#128193; From My set</b> fills the list with a set's drawings (in its order) and fills in Tower / Typology / Model at once &middot; My sets &rarr; <b>&#128203; List lookup</b> does the same in one click",
      "<b>Saved filters &rarr; your lists</b>: pick one of My sets, or My list (Typology &rarr; model), and the Drawing Register shows only those drawings, in every view, until you clear it" ] },
    { v: "2026.11.31", items: [
      "<b>My list</b> (Drawing Register &rarr; Models &rarr; Typology &rarr; model): drag results to the right &ndash; they line up <b>in the order you drop them</b> (drop on one to go before it, drag to reorder, drag back to take out). Then <b>&#9745; Task checklist</b> (a new task, checklist in that order), <b>Save as a set</b> or Copy",
      "<b>My sets keep your order</b>: drawings stay in the order you drop them (drop on a drawing = before it, drag inside the set = reorder) &middot; <b>&#9745; Task checklist</b> makes a task from the set" ] },
    { v: "2026.11.30", items: [
      "<b>Typology &rarr; model</b> (Drawing Register &rarr; Models): type a typology, or paste a list, and see its model in each tower (pick one tower if you like), with the link to open it and how many drawings use it. Case, spaces and dashes don't matter; part of a name gives the close matches. <b>Copy (for Excel)</b> &middot; <b>Ctrl+K</b> finds a model by its typology too" ] },
    { v: "2026.11.29", items: [
      "<b>The Core moves</b>: it turns slowly, the glow breathes and the dots flow along the lines &ndash; only while Home shows the Core, never while you drag. <b>In Smooth mode it stays still</b>, unless you tick <b>Settings &rarr; Speed &rarr; Keep the Core moving</b> (the other tabs stay smooth)" ] },
    { v: "2026.11.28", items: [
      "<b>&#9673; Core</b> (Home): your tabs as nodes around a glowing core, with live counts. <b>Drag a node</b> to arrange the page (it's kept), drag it to the shelf to put it away. <b>Click a node</b> for its items; <b>drag an item onto another node</b> to do a job (a file onto Tasks = a review task, a task onto Delegate = hand it out...) or <b>onto the core</b> for what the Toolbox knows about it. <b>Dashboard</b> (top right) brings the cards back" ] },
    { v: "2026.11.27", items: [
      "<b>&#128198; Week plan</b> (Delegate): one row per person, one column per day. Drag a task to a day or to another person, mark leave, see who has too much and who is free &middot; <b>Spread fairly</b> lays each person's week out for you",
      "<b>&#128229; Smart Inbox</b> (new tab): drop a pile of files &ndash; each one shows where it goes (next to its older revision, or by your rules), wrong names are fixed, old revisions move to Superseded. Preview first, then one button &middot; Undo",
      "<b>&#128214; Project Diary</b> (new tab): one record of everything &ndash; files, tasks, hand-outs, transmittals, replies. Search in plain words (rev C, last week, a name) &middot; add your own notes &middot; export any period as a PDF" ] },
    { v: "2026.11.26", items: [
      "<b>Fun</b>: a real basketball, tidy lettering, no name by default &middot; <b>one ball per file</b>: aim once and all the balls follow the same path, one after another" ] },
    { v: "2026.11.25", items: [
      "<b>Fun</b>: aiming works with the plain mouse &ndash; pull the file back for the force and let go &middot; a missed file now bounces and rolls around the floor" ] },
    { v: "2026.11.24", items: [
      "<b>&#127936; Fun</b> (new tab): a little break &ndash; pull the file back and shoot it into the hoop. Your own files can wait in the queue; optionally the files you score are copied into a folder" ] },
    { v: "2026.11.23", items: [
      "<b>&#128200; S-curve</b> (Drawing Register): drawings issued over time against a planned S &ndash; ahead / behind plan, your pace and the finish date at that pace. Type the start and finish once; the actual line comes from your Transmittal log" ] },
    { v: "2026.11.22", items: [
      "<b>Incoming is compact</b>: the Home card shows only the counts per folder (added &middot; changed &middot; removed &middot; existing). <b>Click it</b> for the full file list in a bigger view (Added / Changed / Removed / All files, with search)" ] },
    { v: "2026.11.21", items: [
      "<b>Smoother on every look</b>: <b>Smooth mode</b> (Settings &rsaquo; Speed, on by default) &ndash; no animations or heavy effects; the menu and Home do less work; the folder check waits while you're clicking. Optional <b>graphics acceleration</b> for the window" ] },
    { v: "2026.11.20", items: [
      "<b>New look: Glass</b> (Settings &rsaquo; Look): frosted-glass panels over a soft orange glow &ndash; <b>Glass</b> (dark) and <b>Glass Light</b>. The &#9728; / &#9790; switch moves between them" ] },
    { v: "2026.11.19", items: [
      "<b>Output links from the team</b>: in the HTML task pack (&#128279; on each line) and the Excel sheet (<b>Output link</b> column) they paste the ACC / WeTransfer link or the file path &ndash; it comes back with their reply into Delegate &rsaquo; Output, ready to click" ] },
    { v: "2026.11.18", items: [
      "<b>Tasks</b>: Priority and Status always show (dragging to Done changes only the status) &middot; a floating <b>Needs details</b> tray for tasks without a date or project",
      "<b>Delegate &rsaquo; Output</b>: the link or files the team sent back (files stay where they are, listed per folder), names checked, <b>Send back for changes</b> &ndash; and outputs found by themselves in watched folders and reply notes",
      "<b>Transmittal replies</b> (optional): Sent / Replied with A&ndash;D codes and the reply log; Delegate tasks' status on their transmittal",
      "<b>List lookup</b>: a Rev &middot; MIDP column, model names understood, <b>Make a set</b> &middot; <b>My sets</b> keep the list in place &middot; <b>Incoming</b>: Refresh, deleted files, by day" ] },
    { v: "2026.11.17", items: [
      "<b>&#128229; Incoming</b> (Home): watch the folders where drawings arrive &ndash; new and changed files show on Home and the bell (every 10 minutes)",
      "<b>Weekly report by itself</b> (Settings): made every week on your day, ready to open or copy into an email",
      "<b>&#129521; Models</b> (Drawing Register): every model with its drawings &ndash; % issued, the link to open it, make a set from it",
      "<b>&#129658; Health check</b> and <b>safe update</b> (Settings): what needs attention in one list; update from a folder with the old version kept &ndash; go back any time" ] },
    { v: "2026.11.16", items: [
      "<b>&#128640; Issue wizard</b> (Transmittal, or + New &rsaquo; Issue drawings): what goes out &rsaquo; to whom &rsaquo; checks &rsaquo; send &ndash; step by step",
      "<b>What's new since the last issue</b>: new, revised, already sent and lower &ndash; per recipient. Leave the already-sent ones out in one click",
      "<b>Rename to the rule</b> (Folder Check &rsaquo; Names): the right name worked out for you, ticked &ndash; rename in one click, with Undo",
      "<b>Saved checks</b> (Folder Check &rsaquo; Check all): save a check with its list and folders, run it again with one click" ] },
    { v: "2026.11.15", items: [
      "<b>A new look &ndash; Ember</b>: floating rounded panels, a <b>pill that slides</b> to the tab you open, amber buttons. <b>Ember Light</b> and dark with the &#9728; / &#9790; toggle at the top",
      "<b>Home</b>: <b>Where the work stands</b> (pill bars for tasks, delegated work and drawings) and an amber <b>project card</b> &ndash; with cards rising in and numbers counting up",
      "<b>+ New</b> at the top: a task, a task from a template, a transmittal, a folder check or a project in one click",
      "Small counts next to <b>Tasks</b> and <b>Delegate</b> in the menu" ] },
    { v: "2026.11.14", items: [
      "<b>A new look &ndash; Studio</b>: a dark side menu with line icons, a clean work area, clearer buttons and tables. <b>Studio Dark</b> with the &#9790; button at the top",
      "<b>Top bar</b> on every tab: the <b>project</b> you're working on (switch in one click), <b>search</b> (Ctrl+K), the <b>&#128276; bell</b> with what needs you today",
      "<b>Home is now a dashboard</b>: my day, my team, the project's drawings (% issued), what went out, team load &ndash; and the <b>Weekly report</b> inside it",
      "<b>Fewer tabs</b>: Find drawings and Superseded are now views in <b>Folder Check</b>" ] },
    { v: "2026.11.13", items: [
      "<b>&#128678; Check all</b> (Folder Check): your checklist + the folder that goes out + where the drawings come from &ndash; quantity, missing, wrong revision, missing pdf / dwg, names, extra files, old revisions, newer in the source, copied wrong &ndash; as cards. <b>Collect</b> fills the gaps from the source folder",
      "<b>Log to Transmittal</b>: after an export it asks (you choose) &ndash; tick what goes out, then <b>log only</b>, <b>one zip</b> (each file once, nothing doubled) or a <b>folder</b>. Transmittal &gt; <b>&#128220; History</b> shows everything that went out &ndash; search a drawing number to see where it went",
      "Tower / Typology / Model (clickable) in every drawing list",
      "Drawing Register: a <b>filter box under every heading</b> (e.g. Section <i>residential</i> + Title <i>enlarged</i>), <b>&#9734; Saved filters</b>, and column widths you can drag also while scrolled down" ] },
    { v: "2026.11.12e", items: [
      "<b>List lookup</b> (Drawing Register &gt; &#128203; List lookup): paste or load a list of drawing numbers (descriptions optional) &ndash; Tower, Typology and Model are filled in, the <b>model is clickable</b>; export it to Excel or HTML for someone to check",
      "Models can have a <b>link</b> (Setup &gt; Models table: Tower | Typology | Model | link) or come from a <b>models folder</b> &ndash; then the Model is clickable everywhere in the register",
      "Models list from Excel: the <b>Path</b> column (ACC) is read too &ndash; web links open ACC; ACC folder paths open through the Desktop Connector (Setup &gt; ACC on this PC). The List lookup updates its links by itself" ] },
    { v: "2026.11.12d", items: [
      "<b>My sets</b> (Drawing Register &gt; &#128193; My sets): your own groups of drawings, e.g. <i>Serviced units</i> when the MIDP doesn't say &ndash; drag drawings from the MIDP into the set once, then pull it into any task (From the MIDP &gt; My set)",
      "<b>Calendar</b> in Tasks: drag a task to another day to move it, hold <b>Ctrl</b> to make a copy on that day" ] },
    { v: "2026.11.12c", items: [
      "<b>Checklist from the MIDP</b> (Tasks &gt; a task &gt; &#128216; From the MIDP): type <i>serviced apartment</i> or <i>1BRA</i>, or pick a section / tower / typology &ndash; the drawings become the checklist. <b>Update from the MIDP</b> after a new MIDP, <b>Check a folder</b> ticks the ones it finds",
      "<b>Review</b> (Folder Check &gt; &#128221; Review): drawings sent to you to check? Pick their folder &ndash; every drawing becomes a line you mark <b>Checked</b>, <b>Comments</b> or <b>Not OK</b>, with a note. Remembered, NEW files flagged, and a report to send back" ] },
    { v: "2026.11.12", items: [
      "<b>Team Board</b> (Delegate &gt; Team &amp; groups): give a group a shared folder &ndash; the Toolbox files every task there neatly and keeps a board page the team opens. Add a task later and it shows as NEW",
      "<b>Drawing status</b> (Drawing Register &gt; Status): not started / in progress / checked / issued (with the TR number), for every sheet",
      "<b>Revision check</b> in Transmittal: a warning if a revision is lower than one already issued, or a newer one is in the folder",
      "<b>Task templates</b>: right-click a task &gt; Save as template; start new ones with <b>From template</b>",
      "<b>Timeline</b> in the task folder window (and in the summary): created, delegated, progress, chased, done",
      "<b>Close-out pack</b>: right-click a task &gt; zip its Output folder with the summary, ready to archive",
      "<b>Online links for drawings</b> (Drawing Register: double-click a drawing): references, packs and summaries link to it",
      "Earlier this week: <b>Ctrl+V</b> into a task, <b>Ctrl+K</b> search, the morning reminder, Copy as email, Chase up" ] }
  ];
  /* ---------- a drawing's Tower / Typology / Model (Drawing Register), for any list of drawings ----------
     L.dwgInfo(name) -> { tower, typo, model, short, link, title } or null (name can carry a revision / file type).
     L.dwgHead() + L.dwgCells(name) = three compact columns (Twr · Typo · Model); the model opens with a click when it has a link. */
  var DWG = null;
  /* ---------- a list shown in groups (Tower > Typology > Model): a row per group with what's done / missing, arrows open a group in place ----------
     L.grpRender(box, items, { by: "tower,typo,model", info: fn(item) -> { tower, typo, model, none }, st: fn(item) -> "ok" | "warn" | "bad",
       row: fn(item, i) -> "<tr...>...</tr>", head: "<tr><th>...</tr>", cols: n, open: {} (kept by the page), empty: "html" }) */
  var GRP_LV = { tower: "Tower", typo: "Typology", model: "Model" };
  L.grpRender = function (box, items, o) {
    var lv = (o.by || "tower,typo,model").split(","), root = { kids: {}, order: [], items: [] }, OPEN = o.open || (o.open = {});
    var nat = function (a, b) { var ea = a.charAt(0) == "\u0001", eb = b.charAt(0) == "\u0001"; if (ea != eb) return ea ? 1 : -1; var x = a.replace(/\d+/g, function (n) { return ("0000000000" + n).slice(-10); }), y = b.replace(/\d+/g, function (n) { return ("0000000000" + n).slice(-10); }); return x < y ? -1 : x > y ? 1 : 0; };
    for (var i = 0; i < items.length; i++) { var f = o.info(items[i]) || {}, node = root;
      if (f.none) { var nk = "\u0002"; if (!root.kids[nk]) root.kids[nk] = { label: o.noneLabel || "Not in the MIDP", kind: "", kids: {}, order: [], items: [], miss: 1 }; root.kids[nk].items.push(i); continue; }
      for (var l = 0; l < lv.length; l++) { var v = L.trim(f[lv[l]] || ""), k = v || "\u0001" + lv[l]; if (!node.kids[k]) { node.kids[k] = { label: v || "(no " + GRP_LV[lv[l]].toLowerCase() + ")", kind: GRP_LV[lv[l]], kids: {}, order: [], items: [] }; node.order.push(k); } node = node.kids[k]; }
      node.items.push(i); }
    var srt = function (n) { n.order.sort(nat); for (var j = 0; j < n.order.length; j++) srt(n.kids[n.order[j]]); }; srt(root); if (root.kids["\u0002"]) root.order.push("\u0002");
    var cnt = function (n) { var c = { n: 0, ok: 0, warn: 0, bad: 0 }, add = function (m) { for (var a = 0; a < m.items.length; a++) { c.n++; c[o.st(items[m.items[a]])]++; } for (var b = 0; b < m.order.length; b++) add(m.kids[m.order[b]]); }; add(n); return c; };
    var h = [o.head], gid = 0, ON = {}, allOpen = function (ids) { for (var a = 0; a < ids.length; a++) if (!ON[ids[a]]) return false; return true; };
    var walk = function (node, depth, ids, lp) {
      for (var q = 0; q < node.order.length; q++) { var k = node.order[q], g = node.kids[k], id = "gg" + (++gid), key = o.by + ":" + lp.concat([k]).join("/"), c = cnt(g); ON[id] = !!OPEN[key];
        var pc = c.n ? Math.round(c.ok / c.n * 100) : 0;
        h.push('<tr class="grow lv' + depth + (g.miss ? " gmiss" : "") + (c.bad ? " gbad" : c.warn ? " gwarn" : " gok") + '" data-gg="' + id + '" data-gk="' + L.esc(key) + '"' + (ids.length ? ' data-ga="' + ids.join(" ") + '"' : "") + (allOpen(ids) ? "" : ' style="display:none"') + '><td colspan="' + o.cols + '" style="padding-left:' + (8 + depth * 22) + 'px"><span class="gar">' + (ON[id] ? "&#9660;" : "&#9654;") + "</span> " +
          (g.kind ? '<span class="gkd">' + g.kind + "</span> " : "") + "<b>" + L.esc(g.label) + '</b> <span class="gct">' + c.n + " drawing" + (c.n == 1 ? "" : "s") + "</span> " +
          '<span class="gbar2"><i style="width:' + pc + '%"></i></span> <span class="gok2">&#10004; ' + c.ok + "</span>" + (c.warn ? ' <span class="gw2">&#9888; ' + c.warn + "</span>" : "") + (c.bad ? ' <span class="gb2">&#10006; ' + c.bad + "</span>" : "") + "</td></tr>");
        var path = ids.concat([id]); walk(g, depth + 1, path, lp.concat([k]));
        for (var r = 0; r < g.items.length; r++) { var rh = o.row(items[g.items[r]], g.items[r]); if (!rh) continue; h.push(rh.replace(/^<tr/, '<tr data-ga="' + path.join(" ") + '"' + (allOpen(path) ? "" : ' style="display:none"'))); } } };
    walk(root, 0, [], []);
    box.innerHTML = items.length ? h.join("") + "</table>" : (o.empty || "");
    if (!box.__grp) { box.__grp = 1; var tog = function (e) { e = e || window.event; var t = e.target || e.srcElement; while (t && t !== box && !(t.getAttribute && t.getAttribute("data-gg"))) t = t.parentNode; if (!t || t === box) return;
        var st = box.__grpO || {}, k2 = t.getAttribute("data-gk"); st[k2] = !st[k2]; L.grpShow(box); };
      if (box.addEventListener) box.addEventListener("click", tog, false); else box.attachEvent("onclick", tog); }
    box.__grpO = OPEN;
  };
  /* rows show when every group above them is open */
  L.grpShow = function (box) { var O = box.__grpO || {}, rows = box.getElementsByTagName("tr"), on = {}, i;
    for (i = 0; i < rows.length; i++) { var g = rows[i].getAttribute("data-gg"); if (g) { on[g] = !!O[rows[i].getAttribute("data-gk")]; var a = rows[i].getElementsByTagName("span")[0]; if (a && a.className == "gar") a.innerHTML = on[g] ? "&#9660;" : "&#9654;"; } }
    for (i = 0; i < rows.length; i++) { var ga = rows[i].getAttribute("data-ga"), vis = true; if (ga) { var ids = ga.split(" "); for (var k = 0; k < ids.length; k++) if (!on[ids[k]]) { vis = false; break; } } rows[i].style.display = vis ? "" : "none"; } };
  L.grpAll = function (box, open) { var O = box.__grpO || (box.__grpO = {}), rows = box.getElementsByTagName("tr"); for (var i = 0; i < rows.length; i++) { var k = rows[i].getAttribute("data-gk"); if (k) O[k] = !!open; } L.grpShow(box); };
  L.GRP_CSS = ["tr.grow td{cursor:pointer;background:{panel}}tr.grow.lv0 td{background:{accSoft}}tr.grow:hover td{color:{accent}}tr.grow.gmiss td{background:{warnSoft}}.gar{display:inline-block;width:16px;color:{accent};font-size:11px}.gkd{font-size:11px;color:{muted}}.gct{font-size:12px;color:{muted};margin:0 6px}",
    ".gbar2{display:inline-block;width:90px;height:7px;border-radius:4px;background:{chip};vertical-align:middle;overflow:hidden;margin-right:6px}.gbar2 i{display:block;height:100%;background:{ok}}.gok2{color:{ok};font-weight:bold;font-size:12px}.gw2{color:{warn};font-weight:bold;font-size:12px}.gb2{color:{bad};font-weight:bold;font-size:12px}"];
  /* the Folder Check layout (core/lt-view.css): side panel + cards + green/red bars with 5/8 */
  L.VIEW_LOOK = [".vw .sc,.vw .card2{background:{panel};border:1px solid {line};border-radius:{r2}px}.vw .num{background:{accent};color:{accText};border-radius:{rc}px}.vw .ch{background:{bg};border-bottom:1px solid {line}}.vw .cf{border-top:1px solid {line};color:{muted}}.vw .sl{color:{muted}}",
    ".vw .dl{border-bottom:1px solid {line}}.vw .dl.sel{background:{accSoft}}.vw .dl .l2{color:{muted}}.vw .tag{border-radius:{rc}px}.vw .t-ok{background:{okSoft};color:{ok}}.vw .t-warn{background:{warnSoft};color:{warn}}.vw .t-bad{background:{badSoft};color:{bad}}.vw .t-mu{background:{chip};color:{muted}}.vw .dwt{border-radius:{r}px;background:{chip};color:{muted}}.vw .dwt.no{background:{badSoft};color:{bad}}",
    ".vw .pbg{background:{panel}}.vw .pbg b{background:{bad};opacity:.16}.vw .pbg i{background:{ok};opacity:.26}.vw .pgh{border:1px solid {line};border-radius:{r}px}.vw .pgh .ct{color:{muted}}.vw .pgn.full{color:{ok}}.vw .pbig,.vw .pch{border:1px solid {line};border-radius:{r}px}.vw .pch.all{border-color:{text};font-weight:bold}",
    ".vw .pbg u{background:{warn};opacity:.3}.vw .pgh .pa{color:{warn};font-size:.8em;margin-left:8px;font-weight:bold}.vw .pl2.am,.vw .pl2.am .n{color:{warn}}.vw .pl2.dn,.vw .pl2.dn .n{color:{ok}}.vw .pl2.td,.vw .pl2.td .n{color:{bad}}.vw .pl2 .why{color:{muted}}.vw .pmore{color:{ok}}.vw .pmore:hover{text-decoration:underline}.vw .vseg{border:1px solid {line};border-radius:{r}px}.vw .vseg span.on{background:{accent};color:{accText};font-weight:bold}", ".vw .gtg{border-radius:{r}px;background:{chip};color:{muted}}.vw .gtg.g-tower{background:{accSoft};color:{text}}.vw .gtg.g-typo{background:{okSoft};color:{text}}"];
  /* the bar behind a row: d of t done -> green d/t, red the rest */
  /* green / (amber) / red bar: d done of t, a = how many of the done ones have a problem (amber) */
  L.pbar = function (d, t, a) { var p = t ? Math.round(d * 100 / t) : 0, g = t && a ? Math.round((d - a) * 100 / t) : p; return '<span class="pbg"><b style="left:' + p + '%"></b><i style="width:' + g + '%"></i>' + (a ? '<u style="left:' + g + "%;width:" + (p - g) + '%"></u>' : "") + "</span>"; };
  L.pct = function (d, t) { return t ? Math.round(d * 100 / t) : 0; };
  /* a heading row with its bar: name, "8 drawings", 5/8 and % */
  L.pgHead = function (name, d, t, attrs, a) { return '<div class="pgh"' + (attrs || "") + ">" + L.pbar(d, t, a) + '<span class="nm">' + name + '</span><span class="ct">' + t + " drawing" + (t == 1 ? "" : "s") + "</span>" + (a ? '<span class="pa" title="In the folder, but with a problem">&#9888; ' + a + " with problems</span>" : "") + '<span class="pgn' + (t && d == t ? " full" : "") + '">' + d + "/" + t + '</span><span class="pgp">' + L.pct(d, t) + "%</span></div>"; };
  /* grouping by more than one thing (Folder Check bars): cfg.grp = "tower,typo,model" - always in that order; "" = none */
  L.grpList = function (g) { if (!g) return []; var a = ("" + g).split(","), ord = ["tower", "typo", "model"], o = []; for (var i = 0; i < ord.length; i++) for (var j = 0; j < a.length; j++) if (a[j] == ord[i]) { o.push(ord[i]); break; } return o; };
  L.grpToggle = function (g, v) { if (!v) return ""; var a = L.grpList(g), i = a.indexOf(v); if (i < 0) a.push(v); else a.splice(i, 1); return L.grpList(a.join(",")).join(","); };
  L.grpSeg = function (el, g) { var a = L.grpList(g), sp = el.getElementsByTagName("span"); for (var i = 0; i < sp.length; i++) { var v = sp[i].getAttribute("data-v"); sp[i].className = (v ? a.indexOf(v) >= 0 : !a.length) ? "on" : ""; }
    el.title = "Group by - click Tower, Typology and/or Model (more than one = grouped by all of them together, e.g. T1 \u00b7 1BRA \u00b7 INT-21000); None = no groups"; };
  /* the group a drawing belongs to: d = LT.dwgInfo(...), alt(level) may give a value first */
  L.grpKey = function (g, d, alt) { var ls = L.grpList(g), o = []; for (var i = 0; i < ls.length; i++) { var v = alt ? alt(ls[i]) : ""; if (!v && d) v = d[ls[i] == "model" ? "short" : ls[i]]; o.push(v || "(not set)"); } return o.join(" \u00b7 "); };
  L.grpTitle = function (g, key) { var ls = L.grpList(g), ps = ("" + key).split(" \u00b7 "), N = { tower: "Tower ", typo: "Typology ", model: "Model " }, o = [];
    if (!ls.length || ps.length != ls.length) return "" + key; for (var i = 0; i < ls.length; i++) o.push(/^\(/.test(ps[i]) ? N[ls[i]] + ps[i] : N[ls[i]] + ps[i]); return o.join(" \u00b7 "); };
  /* small Tower / Typology / Model tags after a drawing number */
  L.gTags = function (num) { var f = null; try { f = L.dwgInfo(num); } catch (e) { } if (!f) return ""; var h = "", v = [["tower", f.tower, "Tower"], ["typo", f.typo, "Typology"], ["model", f.short, "Model"]];
    for (var i = 0; i < v.length; i++) if (v[i][1]) h += '<span class="gtg g-' + v[i][0] + '" title="' + v[i][2] + " " + L.esc(v[i][0] == "model" ? f.model : v[i][1]) + '">' + L.esc(v[i][1]) + "</span>";
    return h ? '<span class="gtgs">' + h + "</span>" : ""; };
  /* ---------- folders never read by Folder Check (old revisions put away): _Superseded, Superseded, _Replaced, the Superseded tool's
     folder name + central folder, and Lew's own list (skipfolders.json: a name = every folder with that name, a full path = just that folder) ---------- */
  var SKIP = null;
  var skipV = function () { try { return top.__ltSkipV || 0; } catch (e) { return 0; } };
  L.skipInfo = function () { var now = L.now(), v = skipV(); if (SKIP && SKIP.v == v && now - SKIP.at < 3000) return SKIP; var fresh = SKIP && SKIP.v != v;
    var own = (L.readJson(L.dataPath("skipfolders.json"), null) || {}).list || [], sup = L.readJson(L.dataPath("superseded.json"), null) || {}, names = ["_Superseded", "Superseded", "_Replaced", "_Deleted"], paths = [], i;
    if (sup.subName && names.indexOf(sup.subName) < 0) names.push(sup.subName); if (sup.central) paths.push(sup.central);
    for (i = 0; i < own.length; i++) { var o = L.trim("" + own[i]).replace(/\\+$/, ""); if (!o) continue; if (o.indexOf("\\") >= 0) paths.push(o); else names.push(o); }
    SKIP = { at: now, v: v, names: names, paths: paths, own: own }; if (fresh) L.skipRefresh(true); return SKIP; };
  L.skipDir = function (path) { path = "" + path; var I = L.skipInfo(), nm = path.substring(path.lastIndexOf("\\") + 1).toLowerCase(), lp = path.toLowerCase(), i;
    for (i = 0; i < I.names.length; i++) if (I.names[i].toLowerCase() == nm) return true;
    for (i = 0; i < I.paths.length; i++) { var p = I.paths[i].toLowerCase(); if (lp == p || lp.indexOf(p + "\\") == 0) return true; }
    return false; };
  L.skipPaint = function (el) { if (!el) return; var I = L.skipInfo(), t = [], i; for (i = 0; i < I.names.length; i++) t.push(L.esc(I.names[i]));
    for (i = 0; i < I.paths.length; i++) t.push('<span title="' + L.esc(I.paths[i]) + '">' + L.esc(I.paths[i].substring(I.paths[i].lastIndexOf("\\") + 1)) + " (folder)</span>");
    el.innerHTML = '&#8856; Not read: ' + t.join(", ") + ' &middot; <a href="#" onclick="return LT.skipEdit()" title="Add or remove folders that are never read (e.g. your central Superseded folder, an Archive)">change</a>'; };
  L.skipRefresh = function (keep) { if (!keep) SKIP = null; var els = document.getElementsByTagName("div"); for (var j = 0; j < els.length; j++) if (/\bskl\b/.test(els[j].className)) L.skipPaint(els[j]); };
  L.skipEdit = function () { var I = L.skipInfo();
    var v = prompt("Folders NOT to read in Folder Check (separate with commas).\n\n- A name (e.g. Archive) skips every folder with that name.\n- A full path (e.g. C:\\BIM\\Old revisions) skips just that folder and what's inside it.\n\nAlways skipped: _Superseded, Superseded, _Replaced, _Deleted and the central folder set in Superseded.", I.own.join(", "));
    if (v === null) return false; var l = v.split(/\s*[,;\n]\s*/), o = []; for (var i = 0; i < l.length; i++) if (L.trim(l[i])) o.push(L.trim(l[i]));
    L.saveJson(L.dataPath("skipfolders.json"), { list: o }); try { top.__ltSkipV = (top.__ltSkipV || 0) + 1; } catch (e0) { }
    var each = function (w) { try { if (w.LT && w.LT.skipRefresh) w.LT.skipRefresh(); } catch (e) { } try { for (var f = 0; f < w.frames.length; f++) each(w.frames[f]); } catch (e2) { } }; each(top); L.skipRefresh();
    try { L.toast("Saved - run the check again to leave those folders out"); } catch (e) { } return false; };
  L.dwgInfo = function (name) {
    var now = L.now(); if (!DWG || now - DWG.at > 4000) { var R = null; try { R = L.register(); } catch (e) { } DWG = { R: R, at: now, c: {} }; }
    if (!DWG.R || !name) return null; var k = ("" + name).toUpperCase(); if (DWG.c.hasOwnProperty(k)) return DWG.c[k];
    var d = null; try { d = DWG.R.find(name); } catch (e) { }
    var o = null; if (d) { var m = d.model || "", ps = m.split("-"); o = { tower: d.tower || "", typo: d.typo || "", model: m, short: ps.length > 3 ? ps.slice(-2).join("-") : m, title: d.title || "", link: m ? DWG.R.modelLink(m) : "", cat: d.cat || "", scope: d.scope || "", number: d.number || "", rev: d.rev || "", inMidp: d.inMidp, rec: d.rec || null }; }
    return (DWG.c[k] = o);
  };
  L.dwgOn = function () { L.dwgInfo("-"); return !!(DWG && DWG.R); };   // no Drawing Register yet: no columns
  /* one compact column everywhere: "T1 · 1BRA · 🔗 INT-21000" (the model opens with a click; the full model name on hover) */
  L.dwgBlank = function () { return L.dwgOn() ? '<td class="ti"></td>' : ""; };
  L.dwgHead = function () { if (!L.dwgOn()) return ""; return '<th class="ti" title="Tower · Typology · Model (Drawing Register) - the model opens with a click">Tower &middot; Typology &middot; Model</th>'; };
  L.dwgCells = function (name) {
    if (!L.dwgOn()) return "";
    var f = L.dwgInfo(name);
    if (!f) return '<td class="ti muted" title="Not in the Drawing Register">' + (name && DWG && DWG.R ? "&ndash;" : "") + "</td>";
    return L.dwgCell(name);
  };
  /* the compact cell */
  L.dwgCell = function (name) { var f = L.dwgInfo(name); if (!f) return L.dwgOn() ? '<td class="ti muted"></td>' : "";
    return '<td class="ti" style="white-space:nowrap" title="' + L.esc(f.title + " - " + f.model) + '">' + L.esc([f.tower, f.typo].join(" \u00b7 ")) + (f.model ? " \u00b7 " + (f.link ? '<span class="mlk" data-ml="' + L.esc(f.link) + '">&#128279; ' + L.esc(f.short) + "</span>" : L.esc(f.short)) : "") + "</td>"; };
  /* a model name as a link (when the register knows where it opens) */
  L.modelHtml = function (model) { if (!model) return ""; L.dwgInfo("-"); var lk = ""; try { lk = DWG && DWG.R ? DWG.R.modelLink(model) : ""; } catch (e) { }
    return lk ? '<span class="mlk" data-ml="' + L.esc(lk) + '" title="' + L.esc(model) + ' - click to open">&#128279; ' + L.esc(model) + "</span>" : L.esc(model); };
  L.dwgText = function (name) { var f = L.dwgInfo(name); return f ? L.trim([f.tower, f.typo, f.model].join(" ")) : ""; };
  /* ---------- ACC folders (Autodesk Desktop Connector): anything done in them happens in ACC for the whole team ----------
     acc.json = { list: [folders that are ACC], not: [folders that are NOT], batch: 100, pause: 20, block: [file types ACC won't take] }
     Found by the usual Desktop Connector folder names (...\ACCDocs\..., ...\BIM 360\..., ...\Autodesk Docs\...) or Lew's own list. */
  L.ACC_PATH = 240;   /* Desktop Connector stops at 244 characters - keep a little room */
  L.ACC_BLOCK = ["tmp", "bak", "dwl", "dwl2", "sv$", "ac$", "lck", "lnk", "url", "db"];
  var ACCC = null, ACCV = -1;
  L.accCfg = function () { var v = 0; try { v = top.__ltAccV || 0; } catch (e) { } if (ACCC && ACCV == v) return ACCC; var c = L.readJson(L.dataPath("acc.json"), null) || {};
    c.list = c.list || []; c.not = c.not || []; c.batch = +c.batch > 0 ? +c.batch : 100; c.pause = c.pause == null || isNaN(+c.pause) ? 20 : Math.max(0, +c.pause); c.block = c.block || L.ACC_BLOCK.slice(0); ACCC = c; ACCV = v; return c; };
  L.accSave = function (c) { L.saveJson(L.dataPath("acc.json"), c); ACCC = null; try { top.__ltAccV = (top.__ltAccV || 0) + 1; } catch (e) { } };
  var under = function (p, d) { d = ("" + d).replace(/[\\\/]+$/, "").toLowerCase(); return !!d && (p == d || p.indexOf(d + "\\") == 0); };
  L.isAcc = function (path) { if (!path) return false; var p = ("" + path).replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase(), c = L.accCfg(), i;
    for (i = 0; i < c.not.length; i++) if (under(p, c.not[i])) return false;
    for (i = 0; i < c.list.length; i++) if (under(p, c.list[i])) return true;
    return /\\(accdocs|bim 360|autodesk docs|autodesk drive)(\\|$)/.test(p); };
  /* why ACC won't take this file ("" = fine): temporary / lock files and the types in acc.json block */
  L.accBlocked = function (name) { var n = ("" + name).toLowerCase(), i = n.lastIndexOf("."), x = i > 0 ? n.substring(i + 1) : "", c = L.accCfg();
    if (/^~/.test(n)) return "a temporary / lock file - ACC won't take it";
    if (n == "desktop.ini" || n == "thumbs.db" || n == ".ds_store") return "a Windows system file - ACC won't take it";
    for (var k = 0; k < c.block.length; k++) if (x && x == ("" + c.block[k]).toLowerCase().replace(/^\./, "")) return "." + x + " files don't upload to ACC";
    return ""; };
  L.accLong = function (full) { var n = ("" + full).length; return n > L.ACC_PATH ? "path too long for ACC (" + n + " characters - Desktop Connector stops at 244)" : ""; };
  /* ask before anything changes files in ACC; true = go on */
  L.accGuard = function (paths, what, n, extra) { var hit = ""; paths = paths || []; for (var i = 0; i < paths.length && !hit; i++) if (paths[i] && L.isAcc(paths[i])) hit = paths[i]; if (!hit) return true; var c = L.accCfg();
    return confirm("☁ This is an ACC folder (Autodesk Desktop Connector):\n" + hit + "\n\nWhat you're about to do - " + what + (n ? " (" + n + " file(s))" : "") + " - happens in ACC for the whole team, not only on your PC." + (extra ? "\n\n" + extra : "") +
      "\n\nBefore you go:\n  ✔ Desktop Connector shows green ticks (nothing still uploading)\n  ✔ Not more than about " + c.batch + " files at a time\n  ✔ Don't move or rename these files until the upload has finished" + (n > 500 ? "\n\n⚠ " + n + " files: for this many, Autodesk's advice is to upload through the ACC website instead (Docs › Upload)." : "") + "\n\nGo ahead?"); };
  /* Lew's own list of ACC folders + batch size + pause (Settings) */
  L.accEdit = function () { var c = L.accCfg(), t = prompt("ACC folders (Desktop Connector) that the Toolbox can't spot by itself - separate with ;\n(Folders under ...\\ACCDocs\\, ...\\BIM 360\\ and ...\\Autodesk Docs\\ are found anyway.)", c.list.join("; ")); if (t == null) return false;
    c.list = []; var a = t.split(/[;\r\n]+/); for (var i = 0; i < a.length; i++) { var v = L.trim(a[i]); if (v) c.list.push(v); } L.accSave(c); return true; };

  /* ---------- Undo more than the last run (Lew, .83): Sort & copy, Superseded, Names, Replace keep their last 5 runs ----------
     run = { id, at: "yyyy-mm-dd hh:mm", what, n, ...the tool's own data }, newest last; an undone run is dropped at the next run.
     Undoing any run first checks each file is still where that run left it - anything changed since is skipped and listed, never overwritten. */
  L.RUNS_MAX = 5;
  /* ---------- File History (2026.12.106): every file a tool copied, moved or renamed, in one record (file-history.json), each run with its Undo.
     ops = [kind, from, to, size, time]; kind = copy | move | folder (made). own = [tab, what, value]: a run only its own tool can undo (it replaced files).
     A run undone here is also closed in the tool that made it (runsOpen), and the other way round (histDone) ---------- */
  L.HIST_RUNS = 80; L.HIST_OPS = 8000;
  L.histFile = function () { return L.dataPath("file-history.json"); };
  L.histLoad = function () { var h = L.readJson(L.histFile(), null) || {}; h.runs = h.runs || []; return L.track(h, L.histFile()); };
  function undoneIds() { var t; try { t = top; } catch (e) { t = window; } try { if (!t.__ltUndone) { var m = {}, r = L.histLoad().runs; for (var i = 0; i < r.length; i++) if (r[i].undone) m[r[i].id] = 1; t.__ltUndone = m; } return t.__ltUndone; } catch (e2) { return {}; } }
  L.histOp = function (kind, from, to) { var s = kind == "folder" ? null : L.fileStamp(to); return [kind, from || "", to, s ? s.sz : -1, s ? s.tm : 0]; };
  L.histAdd = function (tool, what, ops, more) { if (!ops || !ops.length) return "";
    var id = (more && more.id) || L.uid("run");
    try { var h = L.histLoad(), n = 0, i; h.runs.push({ id: id, at: L.runNow(), tool: tool, what: what, n: ops.length, ops: ops, own: (more && more.own) || null });
      for (i = h.runs.length - 1; i >= 0; i--) { n += h.runs[i].ops.length; if (i < h.runs.length - 1 && (h.runs.length - i > L.HIST_RUNS || n > L.HIST_OPS)) { h.runs.splice(0, i + 1); break; } }
      L.saveJson(L.histFile(), h); } catch (e) { }
    return id; };
  L.histDone = function (id, n) { if (!id) return; try { var h = L.histLoad(); for (var i = 0; i < h.runs.length; i++) if (h.runs[i].id == id) { undoneIds()[id] = 1; h.runs[i].undone = L.runNow(); if (n != null) h.runs[i].back = n; L.saveJson(L.histFile(), h); return; } } catch (e) { } };
  L.histGet = function (id) { var r = L.histLoad().runs; for (var i = 0; i < r.length; i++) if (r[i].id == id) return r[i]; return null; };
  /* the Recycle Bin, so a copy that Undo takes away can still be got back */
  L.toBin = function (p) { try { var bin = L.shell().NameSpace(10); if (bin) { bin.MoveHere(p, 0x14); return true; } } catch (e) { } return false; };
  /* puts one run back: newest step first, each file checked (still there, unchanged, the old place still free); nothing is overwritten */
  L.histUndo = function (id) { var R = L.histGet(id), i, c = { copy: 0, move: 0, folder: 0 }, n = 0, sk = [], P = [], say = [];
    if (!R || R.undone) { alert("That run is already undone, or no longer in the history."); return false; }
    for (i = 0; i < R.ops.length; i++) { c[R.ops[i][0]]++; P.push(R.ops[i][2]); if (R.ops[i][1]) P.push(R.ops[i][1]); }
    if (c.move) say.push(c.move + " file(s) go back to their old place or name"); if (c.copy) say.push(c.copy + " COPIES go to the Recycle Bin (your originals stay)"); if (c.folder) say.push(c.folder + " folder(s) made by this run are removed, but only the empty ones");
    if (!L.accGuard(P, "UNDO: " + R.what + (c.copy ? " (the copies are DELETED)" : ""), R.ops.length)) return false;
    if (!confirm("Undo this?\n\n" + L.runLabel(R) + "\n\n\u2022 " + say.join("\n\u2022 ") + "\n\nEach file is checked first. Anything changed since then is left alone and listed.")) return false;
    for (i = R.ops.length - 1; i >= 0; i--) { var o = R.ops[i], nm = fso.GetFileName(o[2]);
      try {
        if (o[0] == "folder") { if (fso.FolderExists(o[2])) { var fo = fso.GetFolder(o[2]); if (!fo.Files.Count && !fo.SubFolders.Count) { fso.DeleteFolder(o[2], true); n++; } else sk.push(nm + ": has files in it - kept"); } continue; }
        if (!fso.FileExists(o[2])) { sk.push(nm + ": not there any more"); continue; }
        if (o[3] >= 0 && !L.fileSame(o[2], { sz: o[3], tm: o[4] })) { sk.push(nm + ": changed since then - kept"); continue; }
        if (o[0] == "copy") { if (L.toBin(o[2])) n++; else sk.push(nm + ": couldn't go to the Recycle Bin - kept"); continue; }
        if (fso.FileExists(o[1]) && o[1].toLowerCase() != o[2].toLowerCase()) { sk.push(nm + ": " + fso.GetFileName(o[1]) + " is there again - kept"); continue; }
        L.mkdirs(fso.GetParentFolderName(o[1]));
        if (o[1].toLowerCase() == o[2].toLowerCase()) { fso.MoveFile(o[2], o[2] + ".ltren"); fso.MoveFile(o[2] + ".ltren", o[1]); } else fso.MoveFile(o[2], o[1]);
        n++;
      } catch (e) { sk.push(nm + ": " + (e.message || "open in another program?")); } }
    L.histDone(id, n); L.toast("Undone: " + n + (sk.length ? ", " + sk.length + " left as they are" : "")); L.undoReport(n, sk); return true; };
  /* makes a folder and notes every level that is new, so Undo can take them away again */
  L.mkdirsLog = function (p, ops) { var nw = [], d = p; while (d && !fso.FolderExists(d)) { nw.unshift(d); d = fso.GetParentFolderName(d); } L.mkdirs(p); for (var i = 0; i < nw.length; i++) ops.push(["folder", "", nw[i], -1, 0]); };
  L.runNow = function () { var d = new Date(); return L.today() + " " + L.pad(d.getHours()) + ":" + L.pad(d.getMinutes()); };
  L.runsOpen = function (runs) { var o = [], U = undoneIds(); runs = runs || []; for (var i = 0; i < runs.length; i++) if (runs[i] && !runs[i].undone && !U[runs[i].id]) o.push(runs[i]); return o; };
  L.runsAdd = function (runs, run, tool, own) { var o = L.runsOpen(runs); if (!run.id) run.id = L.uid("run"); if (!run.at) run.at = L.runNow(); o.push(run); while (o.length > L.RUNS_MAX) o.shift();
    /* the same run in File History; a run that replaced files is undone by its own tool */
    if (tool) { var A = run.ops || run.items || [], P = [], hard = false, i, x; for (i = 0; i < (run.made || []).length; i++) P.push(["folder", "", run.made[i], -1, 0]); for (i = 0; i < A.length; i++) { x = A[i]; if (x.op == "none") continue;
        if (x.push || x[0]) P.push(L.histOp("move", x[1], x[0])); else if (x.dst) { hard = true; P.push(L.histOp(x.copied ? "copy" : "move", x.src, x.dst)); } else { if (x.old || x.ver) hard = true; P.push(L.histOp(x.op == "copy" ? "copy" : "move", x.from, x.to)); } }
      L.histAdd(tool, run.what || "files moved", P, { id: run.id, own: hard ? ["check", "view", own] : null }); }
    return o; };
  L.runLabel = function (r) { var at = "" + (r.at || r.when || ""), d = at.substring(0, 10), t = /^(\d\d):?(\d\d)/.test(at.substring(11)) ? at.substring(11).replace(/^(\d\d):?(\d\d).*$/, "$1:$2") : "";
    return (/^\d{4}-\d\d-\d\d$/.test(d) ? L.fmtDate(d) + (t ? " " + t : "") : "an earlier run") + " · " + (r.what || "run") + " · " + (r.n != null ? r.n : (r.ops || r.items || []).length) + " file(s)"; };
  /* size + date of a file just made by a run, so an older Undo can tell it wasn't changed since */
  L.fileStamp = function (p) { try { var f = fso.GetFile(p); return { sz: +f.Size, tm: +new Date(f.DateLastModified) }; } catch (e) { return null; } };
  L.fileSame = function (p, st) { if (!fso.FileExists(p)) return false; if (!st) return true; var s = L.fileStamp(p); return !!s && s.sz == st.sz && Math.abs(s.tm - st.tm) < 3000; };
  /* the ▾ next to Undo: Undo last run + the earlier runs (date, time, what, count). fn(run, older) */
  L.undoMenu = function (btn, runs, fn) { var o = L.runsOpen(runs), r = btn.getBoundingClientRect(), m = [], i;
    if (!o.length) m.push({ label: '<span class="muted">Nothing to undo</span>', fn: function () { } });
    else { m.push({ label: "&#8630; Undo last run &nbsp;<span class=\"muted\">" + L.esc(L.runLabel(o[o.length - 1])) + "</span>", fn: function () { fn(o[o.length - 1], false); } });
      if (o.length > 1) { m.push("-"); for (i = o.length - 2; i >= 0; i--) (function (R) { m.push({ label: "&#8630; " + L.esc(L.runLabel(R)), fn: function () { fn(R, true); } }); })(o[i]); } }
    L.menu(r.left, r.bottom + 2, m); };
  /* after an Undo: what was skipped because it changed since that run */
  L.undoReport = function (n, skipped) { if (skipped && skipped.length) alert("Put back: " + n + "\n\nLeft as they are - changed since that run (" + skipped.length + "):\n" + skipped.slice(0, 15).join("\n") + (skipped.length > 15 ? "\n..." : "")); };

  /* ---------- a new My set (Drawing Register > My sets) from drawing numbers - e.g. Folder Check's "Missing → My set" ----------
     returns { id, name, n } or null; keys = the register's drawing keys (numbers it doesn't know are kept as typed, upper case) */
  L.setMake = function (name, nums) { var ix = L.registerIndex(), id = ix.current; if (!id) return null; var f = L.registerFile(id), P = L.readJson(f, null); if (!P || !P.drawings) return null;
    var R = L.register(id), keys = [], seen = {}; for (var i = 0; i < nums.length; i++) { var h = R ? R.find(nums[i]) : null, k = h && h.key ? h.key : L.trim(nums[i]).toUpperCase(); if (k && !seen[k]) { seen[k] = 1; keys.push(k); } }
    if (!keys.length) return null; var S = { id: L.uid("s"), name: L.trim(name), keys: keys, made: L.today() }; P.sets = P.sets || []; P.sets.push(S); L.saveJson(f, P); return { id: S.id, name: S.name, n: keys.length, project: id }; };
  L.setRemove = function (project, setId) { var f = L.registerFile(project), P = L.readJson(f, null); if (!P || !P.sets) return false;
    for (var i = P.sets.length - 1; i >= 0; i--) if (P.sets[i].id == setId) { P.sets.splice(i, 1); L.saveJson(f, P); return true; } return false; };

  /* Folder Check (Quick check, Check): "Missing \u2192 My set" - the drawings still missing become one of My sets; the toast's Undo removes it */
  L.missingSet = function (nums, folders) { var i, nm = [];
    if (!nums || !nums.length) { alert("Nothing is missing - no set to make."); return null; }
    if (!L.registerIndex().current) { alert("There's no Drawing Register yet - load the MIDP in the Drawing Register tab first (My sets live there)."); return null; }
    for (i = 0; i < (folders || []).length; i++) if (folders[i]) nm.push(fso.GetFileName(folders[i]) || folders[i]);
    var n = prompt("Name of the new My set (" + nums.length + " missing drawing(s)):", "Missing " + (nm.length ? nm.join(" + ") + " " : "") + L.today()); if (n == null || !L.trim(n)) return null;
    var r = null; try { r = L.setMake(n, nums); } catch (e) { } if (!r) { alert("Couldn't make the set - is the Drawing Register open in another window?"); return null; }
    try { var m = L.main(); if (m && m.post) m.post("register", "reload"); } catch (e2) { }
    L.toast('My set "' + r.name + '" made - ' + r.n + " missing drawing(s)", function () { if (L.setRemove(r.project, r.id)) { L.toast('Set "' + r.name + '" removed'); try { var m2 = L.main(); if (m2 && m2.post) m2.post("register", "reload"); } catch (e3) { } } });
    return r; };

  /* ---------- naming rule (Folder Check > Names): the rule in use, and the problems of one name ---------- */
  L.nameRule = function () { var s = L.readJson(L.dataPath("naming.json"), null); if (!s || !s.rules || !s.rules.length) return null; return s.rules[Math.min(s.last || 0, s.rules.length - 1)]; };
  var NREV = /^([A-Z]{1,2}\d{1,3}|\d{2,3})$/;
  /* a name that follows the rule, made from a wrong one - or null when it can't be guessed safely.
     Fixes: the wrong separator (_ . space), lower case, numbers too short (101 -> 0101), revisions like P1 -> P01, spaces. */
  L.nameFix = function (stem, r) {
    if (!r || !r.parts || !r.parts.length) return null;
    var bits = L.trim(stem).split(/[\s\-_.]+/), parts = r.parts, n = parts.length, out = [];
    for (var z = bits.length - 1; z >= 0; z--) if (!bits[z]) bits.splice(z, 1);
    if (bits.length == n - 1 && parts[n - 1].kind == "rev" && r.revOptional) { parts = parts.slice(0, n - 1); n--; }
    if (bits.length != n) return null;
    for (var i = 0; i < n; i++) { var p = parts[i], b = bits[i];
      if (p.kind == "any") { out.push(b == b.toLowerCase() ? b.toUpperCase() : b); continue; }   // t1 -> T1, but "Unit Model" stays
      b = b.toUpperCase();
      if (p.kind == "digits" && /^\d+$/.test(b) && b.length < +p.val) while (b.length < +p.val) b = "0" + b;
      if (p.kind == "rev") { var m = /^([A-Z]{1,2})(\d{1,3})$/.exec(b), ex = /^[A-Z]{1,2}(\d+)$/i.exec(L.trim(p.val || "").split(",")[0]), nd = ex ? ex[1].length : 2;   // as many digits as the rule's example (T1 -> 1, P01 -> 2; none given = 2)
        if (m) { var dg = m[2]; while (dg.length < nd) dg = "0" + dg; b = m[1] + dg; } }
      out.push(b); }
    var fixed = out.join(r.sep);
    return fixed != stem && !L.nameCheck(fixed, r).length ? fixed : null;
  };
  L.nameCheck = function (stem, r) {
    var bits = stem.split(r.sep), parts = r.parts, probs = [], n = parts.length;
    var hasRev = parts.length && parts[n - 1].kind == "rev";
    if (bits.length == n - 1 && hasRev && r.revOptional) { parts = parts.slice(0, n - 1); n--; }
    if (bits.length != n) return ["Has " + bits.length + " parts, the rule has " + parts.length + (hasRev && r.revOptional ? " (or " + (parts.length - 1) + " without revision)" : "") + ' - separator "' + r.sep + '"'];
    for (var i = 0; i < n; i++) { var p = parts[i], b = bits[i];
      if (!b) { probs.push(p.name + " is empty"); continue; }
      if (b != b.toUpperCase() && p.kind != "any") probs.push(p.name + ' "' + b + '" should be UPPER CASE');
      var B = b.toUpperCase();
      if (p.kind == "letters" && !new RegExp("^[A-Z]{" + p.val + "}$").test(B)) probs.push(p.name + ' "' + b + '" must be ' + p.val + " letters");
      else if (p.kind == "digits" && !new RegExp("^\\d{" + p.val + "}$").test(B)) probs.push(p.name + ' "' + b + '" must be ' + p.val + " digits");
      else if (p.kind == "list" && ("," + p.val + ",").indexOf("," + B + ",") < 0) probs.push(p.name + ' "' + b + '" is not an allowed code' + (p.val.length < 60 ? " (" + p.val.replace(/,/g, ", ") + ")" : ""));
      else if (p.kind == "rev" && !NREV.test(B)) probs.push(p.name + ' "' + b + '" doesn\'t look like a revision (P01, C02...)');
      else if (p.kind == "any" && /\s/.test(b)) probs.push(p.name + ' "' + b + '" has a space'); }
    return probs;
  };

  /* ---------- after an export: offer to log it to Transmittal (you choose; Settings can switch the question off) ----------
     L.logOut({ source: "Drawing Register list", file: "<the exported file>", items: [{ number, title, rev, types, files: [paths] }] }) */
  L.logOut = function (o) {
    try { var s = L.settings(); if (s.askLog === false || (s.askLogOff || {})[o.source]) return false;
      var m = L.main(); if (m && m.logOut) { m.logOut(JSON.stringify(o)); return true; } } catch (e) { }
    return false;
  };
  /* any page: a click on a model link opens it */
  (function () { var h = function (e) { e = e || window.event; var t = e.target || e.srcElement; while (t && t.getAttribute) { var u = t.getAttribute("data-ml"); if (u) { try { L.open(u); } catch (x) { alert("Couldn't open:\n" + u); } if (e.stopPropagation) e.stopPropagation(); e.cancelBubble = true; return false; } t = t.parentNode; } };
    try { if (document.attachEvent) document.attachEvent("onclick", h); else document.addEventListener("click", h, true); } catch (x) { } })();

  /* the online link (ACC / SharePoint...) of a drawing, set in the Drawing Register; "" if none */
  L.drawingLink = function (no) { try { var R = L.register(), d = R && R.find(no); return d && d.link ? d.link : ""; } catch (e) { return ""; } };

  /* the project you're working on (picked in the top bar = the Drawing Register's current project): { id, name } or null */
  L.project = function () { try { var ix = L.registerIndex(); for (var i = 0; i < (ix.projects || []).length; i++) if (ix.projects[i].id == ix.current) return ix.projects[i]; } catch (e) { } return null; };

  /* ---------- inside the main window ---------- */
  /* a note for a task's timeline from another tab: kept in a small file until the Tasks tab takes it in (also when Tasks isn't open) */
  L.taskNote = function (id, text) { var f = L.dataPath("task-notes.json"), q = L.readJson(f, null) || { notes: [] }, d = new Date();
    q.notes.push({ id: id, at: L.iso(d) + " " + L.pad(d.getHours()) + ":" + L.pad(d.getMinutes()), text: text }); L.saveJson(f, q);
    try { var m = L.main && L.main(); if (m && m.post) m.post("tracker", "task-notes", ""); } catch (e) { } };
  L.main = function () { try { return window.top && window.top.LTMain ? window.top.LTMain : null; } catch (e) { return null; } };
  /* tab pages: Ctrl+1..9 switches tabs even while a tab has the keyboard */
  /* ---------- result tables: frozen first column, drag-to-resize columns, wrapped text ----------
     Every <table class="grid"> a tab shows gets this by itself (no change needed in the tab):
     - The first column (drawing / document number) stays in place when you scroll sideways.
       Narrow tick-box columns in front of it stay with it. Its text never wraps.
     - Every other column can be made wider / narrower: drag the right edge of its heading.
       Double-click the edge = back to normal. Widths are remembered per tab on this PC.
     - Long text in the other columns wraps onto more lines instead of being cut off.
     The HTA's Internet Explorer engine has no "sticky" columns, so the frozen column is moved
     along with the scroll by one small style rule per scroll area.
     A table can opt out with class "nofit"; dialog tables (inside .ov) are left alone. */
  var gridSeq = 0, gridDrag = null, gridCache = {}, gridCss = null;
  function css(el, k) { try { return el.currentStyle ? el.currentStyle[k] : window.getComputedStyle(el, null)[k]; } catch (e) { return ""; } }
  function scroller(el) { el = el.parentNode; while (el && el.nodeType == 1 && el.tagName != "BODY") { var o = css(el, "overflowX") || css(el, "overflow"); if (o == "auto" || o == "scroll") return el; el = el.parentNode; } return null; }
  function hasCls(el, c) { return (" " + el.className + " ").indexOf(" " + c + " ") >= 0; }
  function pageKey() { var p = ("" + location.pathname).replace(/\\/g, "/"); return p.substring(p.lastIndexOf("/") + 1).replace(/\.\w+$/, "").toLowerCase(); }
  function headText(th) { return L.trim((th.textContent || th.innerText || "").replace(/\s+/g, " ")) || "#"; }
  function savedW() { var s = L.settings(); return s.gridCols || {}; }
  /* Scrolling. Two things follow the scroll, done so they don't lag:
     - frozen columns: one style rule per scroll area, rewritten ONLY when you scroll sideways
     - column titles: a copy of the heading row sits OUTSIDE the scroll area, on top of it, so scrolling
       down never moves it (nothing to catch up). Sideways it slides with the columns. Ticking, clicking
       and dragging a column edge on it act on the real heading. */
  function fzRules() {
    if (!gridCss) { gridCss = document.createElement("style"); document.getElementsByTagName("head")[0].appendChild(gridCss); }
    var sc = document.querySelectorAll ? document.querySelectorAll("[data-fzc]") : [], r = [], changed = false;
    for (var i = 0; i < sc.length; i++) {
      var box = sc[i], id = box.getAttribute("data-fzc");
      if (box.className == "fhc") continue;
      if (box.__sl !== box.scrollLeft) { box.__sl = box.scrollLeft; changed = true; }
      r.push('[data-fzc="' + id + '"] .fz{left:' + box.scrollLeft + "px}");
      var bg = css(box, "backgroundColor"); if (bg && bg != "transparent" && !/rgba\([^)]*,\s*0\)/.test(bg)) r.push('[data-fzc="' + id + '"] td.fz{background-color:' + bg + "}");
    }
    var txt = r.join("\n"); if (changed || gridCss.__t !== txt) { gridCss.__t = txt; setCss(gridCss, txt); }
    for (var j = 0; j < sc.length; j++) if (sc[j].className != "fhc") headBar(sc[j]);
  }
  function onScroll(e) {
    var box = (e && (e.currentTarget || e.target)) || (window.event && window.event.srcElement); if (!box || !box.getAttribute) return;
    if (box.__sl !== box.scrollLeft) fzRules(); else headBar(box);   // down only: just the titles, no restyling
  }
  function headBar(box) {
    var ov = box.__ov;
    if (!ov) {
      ov = box.__ov = document.createElement("div"); ov.className = "fhc"; ov.setAttribute("data-fzc", box.getAttribute("data-fzc")); ov.__box = box;
      document.body.appendChild(ov);
      ov.onclick = function (e) { e = e || window.event; var t = e.target || e.srcElement; if (t.getAttribute && (t.getAttribute("data-grz") != null || t.getAttribute("data-rz") != null)) return;
        var th = t; while (th && th.tagName != "TH") th = th.parentNode; if (!th || !this.__src) return;
        var real = this.__src.rows[0].cells[th.cellIndex]; if (!real) return;
        var target = real; if (t.tagName == "INPUT") { var ins = real.getElementsByTagName("input"); if (ins.length) target = ins[0]; }
        /* a button inside the title (a sort / filter mark): click the same one in the real title */
        for (var nd = t; nd && nd !== th && !(target !== real); nd = nd.parentNode) { var at = nd.attributes || []; for (var ai = 0; ai < at.length; ai++) { var an = at[ai].name; if (an.indexOf("data-") || an == "data-grz" || an == "data-rz") continue; var all0 = real.getElementsByTagName("*"); for (var q0 = 0; q0 < all0.length; q0++) if (all0[q0].getAttribute(an) == at[ai].value) { target = all0[q0]; break; } if (target !== real) break; } }
        if (e.preventDefault) e.preventDefault(); e.returnValue = false;
        var o = this; window.setTimeout(function () { target.click(); o.__w = -1; headBar(o.__box); }, 0); };
    }
    // the table whose rows are at the top of the view right now
    var bt = box.getBoundingClientRect(), ts = box.getElementsByTagName("table"), tb = null, y = 0;
    for (var i = 0; i < ts.length; i++) { var t = ts[i]; if (!t.getAttribute("data-fzt") || !t.rows.length) continue;
      var tr = t.getBoundingClientRect(), hh = t.rows[0].offsetHeight;
      if (tr.top < bt.top && tr.bottom > bt.top + hh) { tb = t; y = tr.bottom - bt.top - hh; break; } }
    if (!tb || !box.offsetHeight) { ov.style.display = "none"; return; }
    if (ov.__src !== tb || ov.__w != tb.offsetWidth || ov.__n != tb.rows[0].cells.length) {
      ov.innerHTML = ""; ov.__src = tb; ov.__w = tb.offsetWidth; ov.__n = tb.rows[0].cells.length;
      var t2 = document.createElement("table"); t2.className = tb.className + " fhcopy nofit"; t2.style.tableLayout = "fixed"; t2.style.width = tb.offsetWidth + "px"; t2.__src = tb;
      var cgs = tb.getElementsByTagName("colgroup"); if (cgs.length) t2.appendChild(cgs[0].cloneNode(true));
      var tbd = document.createElement("tbody"); tbd.appendChild(tb.rows[0].cloneNode(true)); t2.appendChild(tbd);
      var all = t2.getElementsByTagName("*"); for (var a = 0; a < all.length; a++) if (all[a].id) all[a].removeAttribute("id");
      ov.appendChild(t2); ov.__t2 = t2;
    }
    // sits exactly over the top of the scroll area (scrollbar left clear), slides up as the table ends
    var cw = box.clientWidth, hgt = tb.rows[0].offsetHeight;
    ov.style.left = Math.round(bt.left + (box.clientLeft || 0)) + "px";
    ov.style.top = Math.round(bt.top + (box.clientTop || 0) + Math.min(0, y)) + "px";
    ov.style.width = cw + "px"; ov.style.height = hgt + "px";
    ov.__t2.style.marginLeft = Math.round(tb.getBoundingClientRect().left - bt.left - (box.clientLeft || 0)) + "px";
    ov.style.display = "block";
  }
  function fitGrid(tb) {
    if (tb.getAttribute("data-fit") || hasCls(tb, "nofit") || L.up(tb, "data-nofit")) return;
    var ov = tb.parentNode; while (ov && ov.nodeType == 1) { if (hasCls(ov, "ov")) return; ov = ov.parentNode; }
    var head = tb.rows && tb.rows[0]; if (!head) return;
    var ths = head.cells; if (!ths.length || ths[0].tagName != "TH") return;
    tb.setAttribute("data-fit", "1"); tb.setAttribute("data-fzt", "" + (++gridSeq));
    // row numbers (No.) in front of every row, so you always know which row you're on
    var own0 = tb.getElementsByTagName("colgroup").length > 0, nRows = 0;
    if (!hasCls(tb, "nonum") && !(tb.id == "heat" || tb.id == "tabList")) {
      var hc = document.createElement("th"); hc.className = "rn"; hc.innerHTML = "No."; head.insertBefore(hc, ths[0]);
      for (var rr = 1; rr < tb.rows.length; rr++) {
        var row = tb.rows[rr], cl = row.cells, plain = cl.length > 1;
        for (var z = 0; z < cl.length && plain; z++) if ((cl[z].colSpan || 1) > 1) plain = false;
        if (plain) { var nc = row.insertCell(0); nc.className = "rn"; nc.innerHTML = "" + (++nRows); }
        else if (cl.length) cl[0].colSpan = (cl[0].colSpan || 1) + 1;
      }
      if (own0) {   // the tab sizes its own columns: add one for No. in front
        var w0 = Math.max(38, ("" + nRows).length * 9 + 22), cg0 = tb.getElementsByTagName("colgroup")[0], c0 = document.createElement("col");
        c0.style.width = w0 + "px"; cg0.insertBefore(c0, cg0.firstChild);
        if (tb.style.width) tb.style.width = (parseInt(tb.style.width, 10) + w0) + "px";
      }
    }
    head.className += " fhr";
    // code columns (drawing numbers, revisions, IDs, file names, folders) get the fixed-width font
    var CODE = /^(drawing|drawing \/ document number|id|rev|revision|before|now|model|file|file name|current name|new name.*|folder|location.*|on the list|found in folder)$/i, cc = {};
    for (var ci = 0; ci < ths.length; ci++) if (CODE.test(headText(ths[ci]))) cc[ci] = 1;
    for (var cr = 1; cr < tb.rows.length; cr++) { var cl2 = tb.rows[cr].cells; if (cl2.length != ths.length) continue; for (var cj in cc) if (cc.hasOwnProperty(cj) && cl2[cj]) cl2[cj].className += " code"; }
    // frozen: No., tick boxes + the first column with a real heading (drawing / document number)
    var nf = 0; for (var i = 0; i < ths.length; i++) { nf = i + 1; if (!hasCls(ths[i], "rn") && headText(ths[i]) != "#" && ths[i].offsetWidth > 48) break; }
    // ...or up to the drawing / document number column, when it's one of the first few (e.g. Row | Category | On the list)
    for (var cf = nf; cf < Math.min(ths.length - 1, 4); cf++) if (cc[cf]) { nf = cf + 1; break; }
    if (nf >= ths.length) nf = Math.max(0, ths.length - 1);
    var own = tb.getElementsByTagName("colgroup").length > 0;   // the tab already sizes its columns (Drawing Register)
    var key = pageKey(), sw = savedW(), cg = null, tot = 0, nat = [];
    if (!own) {
      // measure each column at its natural width (one line, not squeezed), then put the table back
      var oldW = tb.style.width; tb.className += " fitm"; tb.style.width = "auto";
      for (var m = 0; m < ths.length; m++) nat.push(ths[m].offsetWidth + 6);
      tb.className = tb.className.replace(/\s*fitm/, ""); tb.style.width = oldW;
      cg = document.createElement("colgroup");
      for (var c = 0; c < ths.length; c++) {
        // a column marked data-wide (long titles kept on one line) may grow to 760px, the others to 320px
        var k = key + "|" + headText(ths[c]), w = c < nf ? 0 : sw[k] || gridCache[k];
        if (!sw[k] && c >= nf) { var nw = Math.max(60, Math.min(nat[c], ths[c].getAttribute("data-wide") ? 760 : 320)); if (!w || nw > w) w = nw; gridCache[k] = w; }   // grows when new content needs more room, never shrinks by itself
        else if (!w) { w = nat[c]; gridCache[k] = 0; }
        if (c < nf) w = nat[c] + 2;
        var col = document.createElement("col"); col.style.width = w + "px"; col.setAttribute("data-gk", k); cg.appendChild(col); tot += w;
        if (c >= nf && headText(ths[c]) != "#") { var g = document.createElement("span"); g.className = "rz"; g.setAttribute("data-grz", "" + c); g.title = "Drag to change the width (double-click = back to normal)"; ths[c].appendChild(g); }
      }
      // spare room in the window goes to the widest column that wraps (usually Title), not saved
      var sc0 = scroller(tb), avail = sc0 ? sc0.clientWidth - 2 : 0, cols = cg.getElementsByTagName("col");
      if (avail > tot && nf < cols.length) { var big = nf; for (var b = nf; b < cols.length; b++) if (parseInt(cols[b].style.width, 10) > parseInt(cols[big].style.width, 10)) big = b; cols[big].style.width = (parseInt(cols[big].style.width, 10) + avail - tot) + "px"; tot = avail; }
      tb.insertBefore(cg, tb.firstChild);
      tb.style.tableLayout = "fixed"; tb.style.width = tot + "px"; tb.className += " fit";
    }
    // mark the frozen cells (only plain cells - full-width group rows keep scrolling)
    for (var r = 0; r < tb.rows.length; r++) {
      var cells = tb.rows[r].cells, pos = 0;
      for (var q = 0; q < cells.length && pos < nf; q++) { var span = cells[q].colSpan || 1; if (pos + span <= nf) cells[q].className += (pos + span == nf ? " fz fzl" : " fz"); pos += span; }
    }
    var sc = scroller(tb);
    if (sc && !sc.getAttribute("data-fzc")) {
      sc.setAttribute("data-fzc", "" + (++gridSeq));
      if (sc.attachEvent) sc.attachEvent("onscroll", function () { onScroll({ currentTarget: sc }); }); else sc.addEventListener("scroll", onScroll, false);
    }
    fzRules();
  }
  L.gridRefresh = function () { fzRules(); };
  L.fitGrids = function (root) {
    var ts = (root || document).getElementsByTagName("table");
    for (var i = 0; i < ts.length; i++) if (hasCls(ts[i], "grid")) try { fitGrid(ts[i]); } catch (e) { }
  };
  function gridDown(e) {
    e = e || window.event; var t = e.target || e.srcElement; if (!t.getAttribute || t.getAttribute("data-grz") == null) return;
    var ct = srcOf(t), tb = ct ? ct.__src : L.up(t, "data-fit"), i = +t.getAttribute("data-grz"), col = tb.getElementsByTagName("col")[i];
    gridDrag = { tb: tb, col: col, x: e.clientX, w: col.offsetWidth || parseInt(col.style.width, 10), tw: tb.offsetWidth, ct: ct, col2: ct ? ct.getElementsByTagName("col")[i] : null };
    if (e.preventDefault) e.preventDefault(); e.returnValue = false; return false;
  }
  function gridMove(e) {
    if (!gridDrag) return; e = e || window.event;
    var w = Math.max(40, gridDrag.w + e.clientX - gridDrag.x); gridDrag.col.style.width = w + "px"; gridDrag.tb.style.width = (gridDrag.tw + w - gridDrag.w) + "px"; gridDrag.now = w;
    if (gridDrag.ct) { gridDrag.col2.style.width = w + "px"; gridDrag.ct.style.width = gridDrag.tb.style.width; }
    if (e.preventDefault) e.preventDefault(); e.returnValue = false;
  }
  function gridUp() {
    if (!gridDrag) return; var d = gridDrag; gridDrag = null; if (!d.now) return; window.setTimeout(fzRules, 0);
    var s = L.settings(), k = d.col.getAttribute("data-gk"); s.gridCols = s.gridCols || {}; s.gridCols[k] = d.now; gridCache[k] = d.now; L.saveSettings(s);
  }
  function gridDbl(e) {
    e = e || window.event; var t = e.target || e.srcElement; if (!t.getAttribute || t.getAttribute("data-grz") == null) return;
    var ct = srcOf(t), tb = ct ? ct.__src : L.up(t, "data-fit"), col = tb.getElementsByTagName("col")[+t.getAttribute("data-grz")], k = col.getAttribute("data-gk");
    var s = L.settings(); if (s.gridCols) { delete s.gridCols[k]; L.saveSettings(s); } delete gridCache[k];
    var old = parseInt(col.style.width, 10), w = 150; col.style.width = w + "px"; tb.style.width = (tb.offsetWidth + w - old) + "px"; gridCache[k] = w;
    if (e.stopPropagation) e.stopPropagation(); e.cancelBubble = true; window.setTimeout(fzRules, 0);
  }
  function srcOf(t) { while (t && t.tagName != "TABLE") t = t.parentNode; return t && t.__src ? t : null; }
  (function () {
    var on = function (n, f, cap) { if (document.addEventListener) document.addEventListener(n, f, !!cap); else document.attachEvent("on" + n, f); };
    on("mousedown", gridDown, true); on("mousemove", gridMove); on("mouseup", gridUp); on("dblclick", gridDbl, true);
    var start = function () {
      L.fitGrids();
      if (window.MutationObserver) {
        var busy = false;
        new MutationObserver(function () { if (busy) return; busy = true; window.setTimeout(function () { busy = false; L.fitGrids(); }, 0); }).observe(document.body, { childList: true, subtree: true });
      } else window.setInterval(function () { L.fitGrids(); }, 400);
    };
    if (window.addEventListener) window.addEventListener("load", start, false); else window.attachEvent("onload", start);
    var rs = function () { fzRules(); }; if (window.addEventListener) window.addEventListener("resize", rs, false); else window.attachEvent("onresize", rs);
  })();

  /* the user is working: stamp it on the main window, so folder checks etc. wait for a quiet moment */
  (function () { var last = 0, mark = function () { var n = new Date().getTime(); if (n - last < 400) return; last = n; try { top.__act = n; } catch (e) { } };
    var on = function (ev) { if (document.addEventListener) document.addEventListener(ev, mark, true); else if (document.attachEvent) document.attachEvent("on" + ev, mark); };
    on("mousemove"); on("keydown"); on("mousedown"); on("mousewheel"); on("wheel"); })();
  L.tabKeys = function () {
    var h = function (e) {
      e = e || window.event;
      if (e.ctrlKey && e.keyCode >= 49 && e.keyCode <= 57 && L.main()) { L.main().showIndex(e.keyCode - 49); if (e.preventDefault) e.preventDefault(); e.returnValue = false; return false; }
      if (e.ctrlKey && e.keyCode == 75 && L.main() && L.main().search) { L.main().search(); if (e.preventDefault) e.preventDefault(); e.returnValue = false; return false; }   // Ctrl+K: search everything
      if (e.ctrlKey && e.keyCode == 219 && L.main() && L.main().toggleRail) { L.main().toggleRail(); if (e.preventDefault) e.preventDefault(); e.returnValue = false; return false; }
    };
    if (document.attachEvent) document.attachEvent("onkeydown", h); else document.addEventListener("keydown", h, false);
  };
  /* the revision / transmittal helpers live in core\lt-transmittal.js: if a page's <script> for it didn't load, say so clearly
     (Safe Edition: nothing is loaded or run from a file by itself) */
  var TRN = ["trFile", "trLoad", "trSave", "trNo", "trDir", "revCmp", "trSplit", "trIssued", "revCheck", "sinceLast", "trMake"], trSaid = false;
  for (var ti = 0; ti < TRN.length; ti++) (function (nm) {
    L[nm] = function () { if (!trSaid) { trSaid = true; try { alert("Lew's Toolbox couldn't load core\\lt-transmittal.js.\n\nPlease replace the whole LewsToolboxHTA folder from the latest zip (not single files). If the file is there, your antivirus or IT may be blocking it - ask IT."); } catch (x) { } } throw new Error("core\\lt-transmittal.js didn't load (" + nm + ")"); };
  })(TRN[ti]);
  /* ---------- Live yard (yard\\yard.html): Tracker tasks as trucks in a 3D yard ----------
     HTA: the yard opens in Edge / Chrome and reads "yard-feed.js" (data folder), written on every Tracker / Delegate save and theme change;
     "yard\\yard-where.js" says where that file is. Edge version (LT.web): the Live yard tab shows the yard itself and hands it the feed (no files).
     st: "idle" = To do / Waiting (parked), "loading" = Doing (at a dock), "deliver" = Done (on the road). */
  L.yardStatus = function (s) { return s == "Doing" ? "loading" : s == "Done" ? "deliver" : "idle"; };
  L.fileUrl = function (p) {
    p = ("" + p).replace(/\\/g, "/");
    return (/^\/\//.test(p) ? "file:" : "file:///") + encodeURI(p).replace(/#/g, "%23").replace(/\?/g, "%3F");
  };
  /* when a task changed place, from its own history: [["2026-12-20","loading"], ...] - for "Replay my week" in the Live yard (2026.12.104) */
  L.yardLog = function (t) {
    var E = t.events || [], o = [], i, m, x, s;
    for (i = 0; i < E.length; i++) { x = "" + (E[i].text || ""); m = /^Status: (.+)$/.exec(x); s = m ? L.yardStatus(L.trim(m[1])) : /^(Done$|Completed by )/.test(x) ? "deliver" : ""; if (s) o.push([("" + (E[i].at || "")).substring(0, 10), s]); }
    return o.slice(-12);
  };
  L.yardTasks = function () {
    var tr = L.readJson(L.dataPath("tracker.json"), null) || {}, a = tr.tasks || [], out = [], done = [], today = L.today(), me = L.settings().userName || "";
    for (var i = 0; i < a.length; i++) {
      var t = a[i], st = L.yardStatus(t.status), o = { id: "" + t.id, name: t.title || "(no title)", who: t.status == "Waiting" && t.waitingOn ? t.waitingOn : me,
        waitOn: t.status == "Waiting" ? (t.waitingOn || "someone") : "", project: t.project || "", due: t.due || "", st: st,
        late: st != "deliver" && !!t.due && t.due < today, high: t.priority == "High", doneOn: t.doneOn || "", stuck: L.stuckDays(t), code: t.code || "", status: t.status || "", started: t.created || "", log: L.yardLog(t), subs: L.yardSubs(t) };
      (st == "deliver" ? done : out).push(o);
    }
    done.sort(function (x, y) { return x.doneOn < y.doneOn ? 1 : x.doneOn > y.doneOn ? -1 : 0; });
    L._yardDone = done.length; out = out.concat(done.slice(0, 20));
    var fd = L.readJson(L.dataPath("delegate-feed.json"), []) || [];
    for (var j = 0; j < fd.length; j++) {
      var f = fd[j], fs = f.status || f.Status || ""; if (fs == "Done" || fs == "Completed") continue;
      var who = f.who || f.Who || "", due = f.due || f.Due || "";
      out.push({ id: "feed:" + (f.id || f.Id || j), name: f.title || f.Title || "", who: who, waitOn: who || "someone", project: f.project || f.Project || "", due: due, st: "idle", late: !!due && due < today, high: false, doneOn: "", delegated: true });
    }
    return out;
  };
  /* days since a task last changed (status, notes, checklist...), only for To do / Doing / Waiting; 0 = fine. Limit: Settings stuckDays (default 5) */
  L.stuckDays = function (t, lim) {
    if (!t || t.status == "Done") return 0; lim = lim || +(L.settings().stuckDays || 5);
    var last = t.created || "", ev = t.events || [], i; for (i = 0; i < ev.length; i++) if ((ev[i].at || "") > last) last = ev[i].at.substring(0, 10);
    if (t.updated && t.updated > last) last = ("" + t.updated).substring(0, 10);
    var d = L.parseIso(last); if (!d) return 0; var n = Math.floor((L.parseIso(L.today()) - d) / 864e5); return n >= lim ? n : 0;
  };
  /* dark look = a dark page background (works for every theme, old and new) */
  L.yardDark = function (th) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec((th && th.bg) || ""); if (!m) return false;
    return (0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16)) < 110; };
  /* the truck's clipboard (2026.12.95): its checklist; drawing details only when the item is on the Drawing Register (MIDP / deliverables) */
  L.yardSubs = function (t) {
    var S = t.subs || [], o = [];
    for (var i = 0; i < S.length && o.length < 60; i++) { var x = S[i], f = null; if (x.dwg) try { f = L.dwgInfo(x.dwg); } catch (e) { }
      o.push({ t: x.title || x.dwg || "", d: x.status == "Done" ? 1 : 0, who: x.who || "", due: x.due || "", no: f ? x.dwg : "", tw: f ? f.tower : "", ty: f ? f.typo : "", md: f ? f.model : "" }); }
    return o;
  };
  /* every project with its open / done / late tasks - the towers on the Live yard's building site (2026.12.105) */
  L.yardProjects = function () {
    var a = (L.readJson(L.dataPath("tracker.json"), null) || {}).tasks || [], m = {}, o = [], today = L.today(), i, t, n, p;
    for (i = 0; i < a.length; i++) { t = a[i]; n = L.trim(t.project || ""); if (!n) continue; p = m["p:" + n]; if (!p) { p = m["p:" + n] = { n: n, open: 0, done: 0, late: 0 }; o.push(p); }
      if (t.status == "Done") p.done++; else { p.open++; if (t.due && t.due < today) p.late++; } }
    return o;
  };
  L.yardFeedObj = function () {
    var s = L.settings(), th = L.THEMES[s.theme] || L.THEMES.ember;
    return { v: 1, updated: (new Date()).getTime(), theme: L.yardDark(th) ? "dark" : "light", accent: th.accent, user: s.userName || "", tasks: L.yardTasks(), projects: L.yardProjects(), doneTotal: L._yardDone || 0 };
  };
  L.writeYardFeed = function () {
    try {
      if (L.web) return null;   /* Edge: the Live yard tab hands the feed to the yard itself */
      var dir = L.appDir() + "\\yard"; if (!fso.FolderExists(dir)) return null;
      var feed = L.yardFeedObj(), p = L.dataPath("yard-feed.js");
      L.writeUtf8(p, "/* Written by Lew's Toolbox for the Live yard - changes here are overwritten */\nyardFeed(" + J.stringify(feed) + ");\n");
      var where = 'window.YARD_FEED = "' + L.fileUrl(p).replace(/"/g, "%22") + '";\n', wp = dir + "\\yard-where.js", old = "";
      try { if (fso.FileExists(wp)) old = L.readText(wp); } catch (e) { }
      if (old != where) L.writeUtf8(wp, where);
      return feed;
    } catch (e) { return null; }
  };

  /* ---------- HTA engine for the Edge version (Lew, 21 Dec, .89) ----------
     The Edge toolbox can't open drawings, show a folder in Explorer or make an Outlook draft. When Settings > HTA engine is on,
     the HTA (open in the background) does those three jobs for it:
       Edge writes a "job ticket" engine\requests\<id>.json in the shared data folder -> the HTA reads it, deletes it, checks it,
       asks Lew (unless "Ask first" is off), does it with the same calls it uses itself, writes engine\done\<id>.json + a log line.
     Never: programs, scripts, shortcuts, web links, command lines. Only files / folders that exist, only document types (ENGINE_OK).
     engine\alive.json = "the engine is on" (written every few seconds while it runs; Edge shows the engine as on when it's fresh). */
  L.ENGINE_KINDS = { open: 1, explore: 1, mail: 1 };
  L.ENGINE_OK = /\.(pdf|dwg|dxf|dwf|dwfx|dgn|rvt|rfa|rte|rft|nwd|nwc|nwf|ifc|skp|3dm|xlsx|xlsm|xls|xlsb|csv|docx|doc|pptx|ppt|txt|msg|eml|png|jpe?g|gif|bmp|tiff?|zip)$/i;
  L.engineDir = function (sub) { return L.dataDir() + "\\engine" + (sub ? "\\" + sub : ""); };
  L.engineOn = function () { return L.settings().engine === true; };
  /* checks one ticket: returns { ok, why, job } - nothing is done here */
  L.engineCheck = function (j, nowMs) {
    var bad = function (w) { return { ok: false, why: w, job: j }; };
    if (!j || typeof j != "object") return bad("not a job ticket");
    if (!/^[a-z0-9]{6,40}$/.test("" + j.id)) return bad("bad ticket id");
    if (!L.ENGINE_KINDS[j.kind]) return bad("this job isn't allowed: " + j.kind);
    if (!(+j.at > 0) || Math.abs((nowMs || new Date().getTime()) - +j.at) > 120000) return bad("too old (more than 2 minutes)");
    if (j.kind == "mail") { if (("" + (j.to || "")).length > 500 || ("" + (j.subject || "")).length > 300 || ("" + (j.body || "")).length > 20000) return bad("email too long"); return { ok: true, job: j }; }
    var p = "" + (j.path || "");
    if (!p || p.length > 400) return bad("no path");
    if (/^[a-z][a-z0-9+.-]*:(?![\\\/])/i.test(p) || /^(https?|ftp|file|mailto|www\.)/i.test(p)) return bad("web links don't open from Edge");
    if (!/^([a-z]:\\|\\\\[^\\]+\\)/i.test(p)) return bad("not a full Windows path");
    if (/[<>"|?*]/.test(p.replace(/^\\\\\?\\/, ""))) return bad("odd characters in the path");
    if (fso.FolderExists(p)) return { ok: true, job: j, folder: true };
    if (!fso.FileExists(p)) return bad("not found: " + p);
    if (j.kind == "open" && !L.ENGINE_OK.test(p)) return bad("this type of file isn't opened for Edge (programs and scripts never are)");
    return { ok: true, job: j };
  };
  L.engineSay = function (j) { return j.kind == "mail" ? "make an Outlook draft to " + (j.to || "(nobody)") + (j.subject ? ' - "' + j.subject + '"' : "") : (j.kind == "explore" ? "show in Explorer: " : "open: ") + j.path; };
  L.engineDo = function (c) { var j = c.job; if (j.kind == "mail") return L.mail(j.to, j.subject, j.body) ? "draft open in Outlook" : "Outlook isn't available";
    if (j.kind == "explore") { L.showInFolder(j.path); return "shown in Explorer"; }
    if (c.folder) { L.shell().Explore(j.path); return "folder opened"; } L.open(j.path); return "opened"; };
  /* one tick (the shell calls it every 2 s while the engine is on); ask(text) -> true/false. Returns the number of tickets handled */
  L.engineTick = function (ask) {
    if (!L.engineOn() || L.web) return 0;
    var now = new Date().getTime(), rq = L.engineDir("requests"), dn = L.engineDir("done"), n = 0;
    try { if (!L._engAlive || now - L._engAlive > 4000) { L.writeUtf8(L.engineDir("alive.json"), J.stringify({ at: now, v: L.VERSION, ask: L.settings().engineAsk !== false })); L._engAlive = now; } } catch (e) { }
    if (!fso.FolderExists(rq)) return 0;
    var list = [], e = new Enumerator(fso.GetFolder(rq).Files); for (; !e.atEnd(); e.moveNext()) list.push("" + e.item().Path);
    for (var i = 0; i < list.length && i < 10; i++) {
      var p = list[i], j = null; if (!/\.json$/i.test(p)) { try { fso.DeleteFile(p, true); } catch (x0) { } continue; }
      try { j = J.parse(L.readText(p)); } catch (x1) { } try { fso.DeleteFile(p, true); } catch (x2) { continue; }
      var c = L.engineCheck(j, now), res = { id: j && j.id, ok: false, msg: "" };
      if (!c.ok) res.msg = "Not done - " + c.why;
      else if (L.settings().engineAsk !== false && !ask("The Edge toolbox asks the HTA to\n\n" + L.engineSay(c.job) + "\n\nOK = do it   Cancel = no")) res.msg = "You said no in the HTA";
      else { try { res.msg = L.engineDo(c); res.ok = true; } catch (x3) { res.msg = "Windows said no: " + (x3.message || x3); } }
      n++;
      try { if (res.id && /^[a-z0-9]{6,40}$/.test("" + res.id)) L.writeUtf8(dn + "\\" + res.id + ".json", J.stringify(res)); } catch (x4) { }
      try { var lg = L.exportsDir() + "\\engine-log.csv", line = [L.runNow(), j ? j.kind : "?", j ? (j.path || j.to || "") : "", res.ok ? "done" : "not done", res.msg].map(L.csvCell).join(",") + "\r\n";
        L.writeText(lg, (fso.FileExists(lg) ? L.readText(lg) : "When,Job,What,Result,Note\r\n") + line); } catch (x5) { }
    }
    /* old answers Edge didn't pick up: cleared after 10 minutes */
    try { if (fso.FolderExists(dn)) { var e2 = new Enumerator(fso.GetFolder(dn).Files); for (; !e2.atEnd(); e2.moveNext()) { var f2 = e2.item(); if (now - new Date(f2.DateLastModified).getTime() > 600000) try { f2.Delete(true); } catch (x6) { } } } } catch (x7) { }
    return n;
  };
  L.engineStop = function () { try { var a = L.engineDir("alive.json"); if (fso.FileExists(a)) fso.DeleteFile(a, true); } catch (e) { } L._engAlive = 0; };
  return L;
})();
