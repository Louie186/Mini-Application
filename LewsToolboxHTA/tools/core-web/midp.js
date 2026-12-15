/* ---------- Load new MIDP: the toolbox's Drawing Register rules ----------
   A drawing is its number (without the revision), not its row. When rows are added above it, it is the same drawing:
   the core records "row moved" in its history. New / removed / title changed / back are worked out like the toolbox does. */
function midpList(rows) {
  const per = {}; let nc = 0, best = 0;
  rows.slice(0, 3000).forEach(r => r.forEach((v, c) => { if (isDocNo(v)) { per[c] = (per[c] || 0) + 1; if (per[c] > best) { best = per[c]; nc = c; } } }));
  const out = [], seen = {}, dup = []; let cat = "";
  rows.forEach((row, ri) => {
    const a = String(row[nc] ?? "").trim(); if (!a) return;
    if (isDocNo(a)) {
      const s = splitNo(a); if (seen[s.key]) { dup.push(s.base); return; } seen[s.key] = 1;
      out.push({ num: s.base, key: s.key, rev: s.rev, title: String(row[nc + 1] ?? "").trim().replace(/\s+/g, " "), cat, row: ri + 1 });
    } else if (/[A-Za-z]/.test(a) && row.filter((v, c) => c !== nc && String(v ?? "").trim()).length <= 1) cat = a.replace(/\s+/g, " ");
  });
  return { list: out, dup, numCol: nc };
}
function midpDiff(P, list) {
  const D = P.drawings, first = !P.last, o = { nw: [], back: [], chg: [], same: 0, gone: [], known: 0, moved: {} }, inNew = {};
  const useRows = P.rows && P.last && P.rowsAt === P.last.date, oldRow = {};
  if (useRows) Object.assign(oldRow, P.rows); else (P.order || []).forEach((k, i) => oldRow[k] = i + 1);
  o.rowsKind = useRows ? "row" : "place";
  list.forEach((x, i) => { if (!useRows) x.row2 = i + 1; });
  for (const x of list) {
    const d = D[x.key]; inNew[x.key] = 1;
    if (!d) o.nw.push(x);
    else if (first) o.known++;
    else if (d.inMidp === false) o.back.push(x);
    else if (normT(d.title) !== normT(x.title)) o.chg.push({ x, old: d.title });
    else o.same++;
    const now = o.rowsKind === "row" ? x.row : x.row2; if (d && oldRow[x.key] && oldRow[x.key] !== now && Object.keys(o.moved).length < 3000) o.moved[x.key] = [oldRow[x.key], now];
  }
  if (!first) for (const k in D) if (D[k].inMidp !== false && !inNew[k]) o.gone.push(k);
  return o;
}
function midpApply(P, list, file) {
  const d = midpDiff(P, list), D = P.drawings, ch = {}, only = {}, titles = {};
  for (const x of list) {
    let o = D[x.key];
    if (!o) { o = D[x.key] = { num: x.num, title: x.title, cat: x.cat, rev: x.rev, tower: "", typo: "", model: "", how: "", ok: false, first: today() }; if (P.last || d.known) ch[x.key] = "new"; }
    else {
      if (P.last && o.inMidp === false) ch[x.key] = "back";
      else if (P.last && normT(o.title) !== normT(x.title)) { ch[x.key] = "changed"; o.oldTitle = o.title; titles[x.key] = o.title + " → " + x.title; }
      o.title = x.title; o.cat = x.cat; o.rev = x.rev; o.num = x.num;
    }
    o.inMidp = true; only[x.key] = 1;
  }
  for (const k of d.gone) { D[k].inMidp = false; ch[k] = "removed"; }
  if (!P.last) for (const q in D) if (!only[q] && D[q].inMidp !== true) D[q].inMidp = false;
  P.order = list.map(x => x.key); P.rows = {}; list.forEach(x => P.rows[x.key] = x.row);
  P.changes = ch;
  const keysOf = v => Object.keys(ch).filter(k => ch[k] === v);
  P.history = P.history || [];
  P.history.unshift({ date: stamp(), file, count: list.length, nw: d.nw.length, gone: d.gone.length, chg: d.chg.length, back: d.back.length,
    newList: keysOf("new"), goneList: d.gone.slice(), chgList: keysOf("changed"), renList: [], backList: keysOf("back"), moved: d.moved, movedKind: d.rowsKind, titles, by: "core" });
  if (P.history.length > 60) P.history.length = 60;
  P.last = { file, path: "", date: stamp(), count: list.length }; P.rowsAt = P.last.date;
  return d;
}
function blankProject(name) { return { name, setup: { sheet: "", num: "", title: "", prefix: "", towerPart: 0 }, rules: [{ find: "Unit Type {n} BR - Type {x} {y}", typo: "{n}BR{x}{y}" }, { find: "Unit Type {n} BR - Type {x}", typo: "{n}BR{x}" }], models: [], drawings: {}, history: [], last: null, changes: {} }; }

async function newProject() {
  const have = ((S.ix && S.ix.projects) || []).map(p => String(p.name || "").trim().toLowerCase());
  const why = () => { const n = $("#npName") ? $("#npName").value.trim() : ""; return !n ? "Type a name for the project" : have.includes(n.toLowerCase()) ? "There is already a project called " + n + ". Pick it in the project list, or use another name" : ""; };
  const ok = await dialog("New project", '<div class="field"><span>Project name (number and name)</span><input id="npName"></div><p class="muted small">It is added to the toolbox\'s Drawing Register too.</p>', "Make project", "cancel", why);
  const name = ok && $("#npName") ? $("#npName").value.trim() : ""; if (!name) return false;
  const id = "p" + Date.now().toString(36);
  let dupe = false;   // checked again on the fresh file, in case the toolbox added it meanwhile
  S.ix = await update("register.json", x => { x.projects = x.projects || []; if (x.projects.some(p => String(p.name || "").trim().toLowerCase() === name.toLowerCase())) { dupe = true; return false; } x.projects.push({ id, name }); }, { projects: [], current: "" });
  if (dupe) { toast("There is already a project called " + name); return false; }
  await update(regPath(id), p => { Object.assign(p, blankProject(name)); }, {});
  S.pid = id; await kvSet("pid", id); await loadAll(); diary("register", "New project: " + name); refreshAll(); return true;
}

async function loadMidp() {
  if (!S.P && !(await newProject())) return;
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".xlsx,.csv,.txt";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      let rows;
      if (/\.xlsx$/i.test(f.name)) {
        const x = await readXlsx(await f.arrayBuffer()); let sh = x.sheets[0];
        if (x.sheets.length > 1) {
          const ok = await dialog("Which sheet?", '<div class="field"><span>Sheet</span><select id="mSheet">' + x.sheets.map((s, i) => '<option value="' + i + '"' + (S.P.setup && S.P.setup.sheet === s.name ? " selected" : "") + ">" + esc(s.name) + "</option>").join("") + "</select></div>", "Read it");
          if (!ok) return; sh = x.sheets[+$("#mSheet").value];
        }
        rows = await x.rows(sh);
      } else rows = readCsv(await f.text());
      const R = midpList(rows);
      if (!R.list.length) { toast("No drawing numbers found in that sheet."); return; }
      showMidp(R, f.name);
    } catch (e) { toast(e.message || String(e)); }
  };
  inp.click();
}
async function showMidp(R, file) {
  const d = midpDiff(S.P, R.list), P = S.P, mv = Object.keys(d.moved).length;
  const li = (a, f, max = 10) => a.slice(0, max).map(x => "<li>" + f(x) + "</li>").join("") + (a.length > max ? '<li class="muted">and ' + (a.length - max) + " more</li>" : "");
  const sec = (ic, t, n, body) => '<details class="md"' + (n && n < 40 ? " open" : "") + '><summary><span class="ic">' + ic + "</span>" + t + ' <span class="chip">' + n + "</span></summary><ul>" + body + "</ul></details>";
  let h = '<p class="small"><b>' + esc(file) + "</b>: " + R.list.length + " drawings (numbers in column " + String.fromCharCode(65 + R.numCol) + ", titles next to them).</p>";
  h += P.last ? '<p class="muted small">Compared with ' + esc(P.last.file) + " (" + esc(P.last.date) + ").</p>" : '<p class="muted small">First MIDP in this project' + (d.known ? ": " + d.known + " drawings are already known" : "") + ".</p>";
  h += sec("+", "new", d.nw.length, li(d.nw, x => "<b class=mono>" + esc(x.num) + "</b> " + esc(x.title)));
  if (P.last) {
    h += sec("&minus;", "removed from the MIDP", d.gone.length, li(d.gone, k => "<b class=mono>" + esc(P.drawings[k].num) + "</b> " + esc(P.drawings[k].title)));
    h += sec("&#9998;", "title changed", d.chg.length, li(d.chg, c => "<b class=mono>" + esc(c.x.num) + '</b> <span class="muted">' + esc(c.old) + "</span> &rarr; " + esc(c.x.title)));
    if (d.back.length) h += sec("&#8617;", "back in the MIDP", d.back.length, li(d.back, x => "<b class=mono>" + esc(x.num) + "</b> " + esc(x.title)));
    h += sec("&#8597;", "row moved, same drawing", mv, li(Object.keys(d.moved), k => "<b class=mono>" + esc(P.drawings[k].num) + "</b> " + (d.rowsKind === "row" ? "row " : "place ") + d.moved[k][0] + " &rarr; " + d.moved[k][1]));
    h += '<p class="small">&#10003; same: ' + d.same + "</p>";
  }
  if (R.dup.length) h += '<p class="warn small">' + R.dup.length + " number(s) are in the MIDP twice; the first is used: " + esc(R.dup.slice(0, 5).join(", ")) + "</p>";
  h += '<p class="muted small">Saved in the toolbox\'s Drawing Register, so both see it. New drawings need a Tower / Typology there, as usual. Undo puts the register back.</p>';
  const ask = dialog("Load new MIDP", h, "update the register"); fxPrint($$("#dBody details[open] li"));   // Full: new, changed and removed rows print in
  if (!(await ask)) return;
  let before = null, chK = [], chD = [];
  try {
    S.P = await update(regPath(S.pid), p => { before = structuredClone(p); delete before._core; for (const k of ["drawings", "history", "changes", "models"]) p[k] = p[k] || (k === "drawings" || k === "changes" ? {} : []); midpApply(p, R.list, file);
      // remember only what the load changed, so Undo leaves alone what the toolbox changes meanwhile (a tower, a My set)
      const J = x => JSON.stringify(x); chK = [...new Set(Object.keys(p).concat(Object.keys(before)))].filter(k => k !== "drawings" && k !== "_core" && J(p[k]) !== J(before[k]));
      const bd = before.drawings || {}; chD = [...new Set(Object.keys(p.drawings).concat(Object.keys(bd)))].filter(k => J(p.drawings[k]) !== J(bd[k])); }, blankProject(S.P.name));
    undoable("MIDP " + file, async () => { S.P = await update(regPath(S.pid), p => { for (const k of chK) { if (k in before) p[k] = before[k]; else delete p[k]; } p.drawings = p.drawings || {}; const bd = before.drawings || {}; for (const k of chD) { if (k in bd) p.drawings[k] = bd[k]; else delete p.drawings[k]; } }); index(); });
    index(); diary("register", "MIDP loaded: " + file + " (" + R.list.length + " drawings, " + d.nw.length + " new, " + d.gone.length + " removed, " + d.chg.length + " title changes, " + mv + " moved rows)");
    toast("Register updated. Ctrl+Z puts it back."); refreshAll();
  } catch (e) { toast(e.message); }
}
