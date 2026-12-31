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
  /* the text of a file outside the data folder, handed to fn(text) or fn(null, why). At once here; the Edge version has to fetch it first */
  L.readTextCb = function (p, fn) { var t = null, w = ""; try { t = L.readText(p); } catch (e) { w = e.message || "" + e; } fn(t, w); };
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
    building: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3M16.5 13h.01M16.5 17h.01",
    home: "M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10", launch: "M5 19l3-3M9 15l-3-1 2-4 4-1M14 9l1 4-4 2M14 9c2-4 5-5 7-5 0 2-1 5-5 7M15 13c0 2-1 3-1 3", tasks: "M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h11",
    taskcheck: "M4 12l3 3 6-6M14 7h6M14 12h6M14 17h6", coord: "M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 100-8 4 4 0 000 8z", delegate: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M16 3.5a4 4 0 010 7.5M18 15a5 5 0 014 5v1", transmittal: "M3 11l18-8-8 18-2-8-8-2zM11 13l10-10",
    register: "M5 4h11l3 3v13H5zM9 9h7M9 13h7M9 17h4", check: "M3 7h6l2 2h10v10H3zM9 14l2 2 4-4", files: "M7 3h7l5 5v13H7zM14 3v5h5M4 7v14h11", folders: "M3 5h6l2 2h10v4H3zM3 11h18v8H3zM7 15h4",
    settings: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2l-1-2-3 1 .2 2L6 8.3 4 8l-1 3 2 1v0l-2 1 1 3 2-.2 1.3 1.3L7 19l3 1 1-2h2l1 2 3-1-.2-2 1.3-1.3 2 .2 1-3z",
    search: "M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5", bell: "M6 9a6 6 0 0112 0c0 6 3 7 3 7H3s3-1 3-7M10 20a2 2 0 004 0", project: "M4 21V5l8-3 8 3v16M9 21v-5h6v5M8 8h2M14 8h2M8 12h2M14 12h2",
    passport: "M6 3h12v18H6zM12 13a3 3 0 100-6 3 3 0 000 6zM9 17h6",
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
    ".sugg{display:inline-block;margin-top:4px;padding:2px 10px;font-size:.88em;cursor:pointer;background:{accSoft};color:{accent};border-radius:{rc}px}.sugg:hover{background:{chip}}",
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
      list: function () { var o = []; for (var k4 in D) if (D.hasOwnProperty(k4)) { var d4 = D[k4]; o.push({ key: k4, number: d4.num || k4, title: d4.title || "", link: d4.link || "", cat: d4.cat || "", tower: d4.tower || "", typo: d4.typo || "", inMidp: d4.inMidp !== false, rev: d4.rev || "", scope: d4.scope || "", model: d4.model || (d4.typo && d4.typo != "-" ? mm[up(d4.tower || "") + "|" + up(d4.typo)] || d4.impModel || "" : "") }); } return o; },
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
  L.VERSION = "2026.12.121";
  /* is version a older than b? number by number, so .100 comes after .99 */
  L.verOlder = function (a, b) {
    var x = String(a || "").split("."), y = String(b || "").split(".");
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var m = parseInt(x[i], 10) || 0, n = parseInt(y[i], 10) || 0; if (m != n) return m < n; }
    return false;
  };
  /* the What's new list lives in core\lt-news.js - only the main window loads it (2026.12.107) */
  L.WHATS_NEW = L.WHATS_NEW || [];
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
    if (sup.subName && names.indexOf(sup.subName) < 0) names.push(sup.subName); if (sup.central) paths.push(sup.central); var cl = (L.readJson(L.dataPath("latest.json"), null) || {}).central; if (cl && cl != sup.central) paths.push(cl);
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
  L.histUndo = function (id) { var R = L.histGet(id), i, c = { copy: 0, move: 0, folder: 0 }, n = 0, sk = [], P = [], say = [], back = {};
    if (!R || R.undone) { alert("That run is already undone, or no longer in the history."); return false; }
    for (i = 0; i < R.ops.length; i++) { c[R.ops[i][0]]++; if (R.ops[i][0] == "move") back[("" + R.ops[i][1]).toLowerCase()] = 1; P.push(R.ops[i][2]); if (R.ops[i][1]) P.push(R.ops[i][1]); }
    if (c.move) say.push(c.move + " file(s) go back to their old place or name"); if (c.copy) say.push(c.copy + " COPIES go to " + (L.web ? "a _Deleted folder next to them (Edge has no Recycle Bin)" : "the Recycle Bin") + "; your originals stay"); if (c.folder) say.push(c.folder + " folder(s) made by this run are removed, but only the empty ones");
    if (!L.accGuard(P, "UNDO: " + R.what + (c.copy ? " (the copies are DELETED)" : ""), R.ops.length)) return false;
    if (!confirm("Undo this?\n\n" + L.runLabel(R) + "\n\n\u2022 " + say.join("\n\u2022 ") + "\n\nEach file is checked first. Anything changed since then is left alone and listed.")) return false;
    for (i = R.ops.length - 1; i >= 0; i--) { var o = R.ops[i], nm = fso.GetFileName(o[2]);
      try {
        if (o[0] == "folder") { if (fso.FolderExists(o[2])) { var fo = fso.GetFolder(o[2]); if (!fo.Files.Count && !fo.SubFolders.Count) { fso.DeleteFolder(o[2], true); n++; } else sk.push(nm + ": has files in it - kept"); } continue; }
        if (!fso.FileExists(o[2])) { sk.push(nm + ": not there any more"); continue; }
        if (o[3] >= 0 && !L.fileSame(o[2], { sz: o[3], tm: o[4] })) { sk.push(nm + ": changed since then - kept"); continue; }
        if (o[0] == "copy") { if (back[o[2].toLowerCase()]) { /* an older file goes back to this very name: free the name first, the Recycle Bin can take a moment */ var dt = o[2].lastIndexOf("."), tn = o[2].substring(0, dt) + " (undone " + L.now() + ")" + o[2].substring(dt); fso.MoveFile(o[2], tn); if (L.toBin(tn)) n++; else { fso.MoveFile(tn, o[2]); sk.push(nm + ": couldn't go to the Recycle Bin - kept"); } continue; }
          if (L.toBin(o[2])) n++; else sk.push(nm + ": couldn't go to the Recycle Bin - kept"); continue; }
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
  /* the fixed columns may take at most 3/4 of the box: only as many as fit stay in place (on a small window), the others scroll along. All of them would hide the rest and push the table wider and wider. Gives how many (counted in columns) */
  function fzFits(box) { var T = box.getElementsByTagName("table"), i, q, w, c, n = 99, k; for (i = 0; i < T.length; i++) if (hasCls(T[i], "grid") && T[i].rows.length) { c = T[i].rows[0].cells; w = k = 0; for (q = 0; q < c.length && hasCls(c[q], "fz"); q++) { w += c[q].offsetWidth; if (w > box.clientWidth * 0.75) { n = Math.min(n, k); break; } k += c[q].colSpan || 1; } } return n; }
  function fzRules() {
    if (!gridCss) { gridCss = document.createElement("style"); document.getElementsByTagName("head")[0].appendChild(gridCss); }
    var sc = document.querySelectorAll ? document.querySelectorAll("[data-fzc]") : [], r = [], changed = false;
    for (var i = 0; i < sc.length; i++) {
      var box = sc[i], id = box.getAttribute("data-fzc");
      if (box.className == "fhc") continue;
      if (box.__sl !== box.scrollLeft) { box.__sl = box.scrollLeft; changed = true; }
      var fit = fzFits(box), me = '[data-fzc="' + id + '"] '; r.push(me + ".fz{left:" + (fit == 99 ? box.scrollLeft : 0) + "px}");
      if (fit < 99) for (var fk = 0; fk < fit; fk++) r.push(me + "td.z" + fk + "{left:" + box.scrollLeft + "px;z-index:2}" + me + "th.z" + fk + "{left:" + box.scrollLeft + "px;z-index:6}");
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
      for (var q = 0; q < cells.length && pos < nf; q++) { var span = cells[q].colSpan || 1; if (pos + span <= nf) cells[q].className += (pos + span == nf ? " fz fzl" : " fz") + " z" + (pos + span - 1); pos += span; }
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
