/* ================================================================
   Lew's Toolbox in Edge - the Excel stand-in (xl.js, used by bridge.js)
   The HTA drives Excel through ActiveX ("Excel.Application"). Edge has no Excel to drive, so this is a small Excel of
   its own: the same objects and calls the HTA pages use - Workbooks, Worksheets, Cells, Range, Font, Interior, Borders,
   Merge, AutoFilter, column widths, row heights, hidden columns, row groups, Shapes.AddPicture, Hyperlinks, Validation,
   FormatConditions, PageSetup, FreezePanes - kept in memory and saved as a real, styled .xlsx.
   .xlsx files are read into the same objects: every sheet (hidden ones too), values, dates, styles, column widths,
   row heights, merged cells, hyperlinks and pictures (with where they sit).
   Built only on what Edge has: DecompressionStream (unzip), DOMParser (XML), createImageBitmap (pictures).
   No internet, no programs started, no code built from text.
   Can't: old .xls / .xlsb files (the message says to save them as .xlsx); formulas are saved for Excel to work out
   when the file opens (only =DATE(..) is worked out here); pictures pasted from the clipboard.
   ================================================================ */
(function () {
  "use strict";
  const W = window;
  if (W !== W.top || W.__ltXl) return;

  const MAXR = 1048576, MAXC = 16384, EMU = 12700, NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const MISSING = new Set();   // anything the HTA asked for that this stand-in doesn't have (tests check it stays empty)
  const xlErr = (msg, num) => { const e = new Error(msg); e.number = num || -2146827284; e.description = msg; return e; };
  const OLD_MSG = "Edge can't read old Excel files (.xls / .xlsb). Open the file in Excel, File > Save As > Excel Workbook (.xlsx), then pick the .xlsx.";
  const LOCKED_MSG = "Edge can't open this Excel file: it has a password, or it is really an old .xls with a new name. Open it in Excel, take the password off (File > Info > Protect Workbook) or File > Save As > Excel Workbook (.xlsx), then pick it again.";

  /* ---------------- small helpers ---------------- */
  const colName = c => { let s = ""; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  const colNum = s => { let n = 0; for (const ch of ("" + s).toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
  const A1 = (r, c) => colName(c) + r;
  const areaRef = a => a[0] === 1 && a[2] === MAXR ? colName(a[1]) + ":" + colName(a[3]) : a[1] === 1 && a[3] === MAXC ? a[0] + ":" + a[2] : a[0] === a[2] && a[1] === a[3] ? A1(a[0], a[1]) : A1(a[0], a[1]) + ":" + A1(a[2], a[3]);
  const absRef = a => areaRef(a).replace(/([A-Z]+)/g, "$$$1").replace(/(^|[^0-9])(\d+)/g, "$1$$$2");
  function parseArea(s) {
    s = ("" + s).replace(/\$/g, "").trim().replace(/^.*!/, ""); let m;
    if ((m = /^([A-Z]{1,3})(\d+)(?::([A-Z]{1,3})(\d+))?$/i.exec(s))) { const r1 = +m[2], c1 = colNum(m[1]), r2 = m[3] ? +m[4] : r1, c2 = m[3] ? colNum(m[3]) : c1; return [Math.min(r1, r2), Math.min(c1, c2), Math.max(r1, r2), Math.max(c1, c2)]; }
    if ((m = /^([A-Z]{1,3}):([A-Z]{1,3})$/i.exec(s))) { const a = colNum(m[1]), b = colNum(m[2]); return [1, Math.min(a, b), MAXR, Math.max(a, b)]; }
    if ((m = /^(\d+):(\d+)$/.exec(s))) return [Math.min(+m[1], +m[2]), 1, Math.max(+m[1], +m[2]), MAXC];
    throw xlErr("Method 'Range' of object '_Worksheet' failed (" + s + ")");
  }
  const parseAreas = s => ("" + s).split(/[, ]+/).filter(Boolean).map(parseArea);
  const X = s => ("" + s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f￾￿]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const hex2 = x => ("0" + x.toString(16).toUpperCase()).slice(-2);
  /* Excel colours are numbers B*65536 + G*256 + R; the file keeps "FFRRGGBB" */
  const toArgb = n => { n = +n || 0; return "FF" + hex2(n & 255) + hex2((n >> 8) & 255) + hex2((n >> 16) & 255); };
  const fromHex = s => { s = ("" + (s || "")).replace(/^#/, ""); if (s.length === 8) s = s.slice(2); if (!/^[0-9a-f]{6}$/i.test(s)) return null; const v = parseInt(s, 16); return ((v >> 16) & 255) | (((v >> 8) & 255) << 8) | ((v & 255) << 16); };
  const PALETTE = ("000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF " +
    "000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333").split(" ");
  const serial = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5;
  const dateOf = v => new Date(Date.UTC(1899, 11, 30) + Math.floor(v + 1e-9) * 864e5);
  const isoOf = v => { const d = dateOf(v); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); };
  /* a number format that shows a date (d, m, y, h or s outside quotes and [colour] parts) */
  const isDateFmt = nf => { if (!nf || nf === "General" || nf === "@") return false; const s = nf.replace(/"[^"]*"/g, "").replace(/\\./g, "").replace(/\[(?!h\]|m\]|s\])[^\]]*\]/gi, ""); return /[dmyhs]/i.test(s) && !/^[#0.,%E+\- ]*$/.test(s); };
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function display(v, nf) {
    if (v == null) return ""; if (typeof v === "boolean") return v ? "TRUE" : "FALSE"; if (typeof v !== "number") return "" + v;
    if (isDateFmt(nf)) { const d = dateOf(v), y = d.getUTCFullYear(), mo = d.getUTCMonth(), da = d.getUTCDate();
      return nf.replace(/"([^"]*)"/g, "$1").replace(/yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d/gi, t => { t = t.toLowerCase(); return t === "yyyy" ? "" + y : t === "yy" ? ("" + y).slice(-2) : t === "mmmm" ? MON[mo] : t === "mmm" ? MON[mo].slice(0, 3) : t === "mm" ? ("0" + (mo + 1)).slice(-2) : t === "m" ? "" + (mo + 1) : t === "dddd" ? DAY[d.getUTCDay()] : t === "ddd" ? DAY[d.getUTCDay()].slice(0, 3) : t === "dd" ? ("0" + da).slice(-2) : "" + da; }); }
    if (/%/.test(nf || "")) { const dp = ((/0\.(0+)%/.exec(nf) || [])[1] || "").length; return (v * 100).toFixed(dp) + "%"; }
    const m = /^0\.(0+)$/.exec(nf || ""); if (m) return v.toFixed(m[1].length);
    return "" + v;
  }
  /* picture size in pixels, read from the file's header (png, jpeg, gif, bmp) */
  function imgSize(b) {
    const u16 = i => (b[i] << 8) | b[i + 1], u32 = i => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    if (b[0] === 0x89 && b[1] === 0x50) return { w: u32(16), h: u32(20), ext: "png" };
    if (b[0] === 0x47 && b[1] === 0x49) return { w: b[6] | (b[7] << 8), h: b[8] | (b[9] << 8), ext: "gif" };
    if (b[0] === 0x42 && b[1] === 0x4d) return { w: b[18] | (b[19] << 8), h: Math.abs((b[22] | (b[23] << 8) | (b[24] << 16) | (b[25] << 24)) >> 0), ext: "bmp" };
    if (b[0] === 0xff && b[1] === 0xd8) { let i = 2; while (i + 9 < b.length) { if (b[i] !== 0xff) { i++; continue; } const mk = b[i + 1]; if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) return { w: u16(i + 7), h: u16(i + 5), ext: "jpeg" }; i += 2 + u16(i + 2); } return { w: 100, h: 100, ext: "jpeg" }; }
    return { w: 100, h: 100, ext: "png" };
  }
  const MIME = { png: "image/png", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", emf: "image/x-emf", wmf: "image/x-wmf", tiff: "image/tiff" };

  /* anything not stood in for: noted, and answered with a harmless "does nothing" object */
  function sink() { const fn = function () { return sink(); }; return new Proxy(fn, { get: (t, k) => k === Symbol.toPrimitive ? () => "" : k === "Count" ? 0 : sink(), set: () => true, apply: () => sink() }); }
  function wrap(o, kind) {
    return new Proxy(o, {
      get(t, k) { if (typeof k === "symbol" || k in t) return Reflect.get(t, k); if (k === "then" || k === "toJSON") return undefined; MISSING.add(kind + "." + k); return sink(); },
      set(t, k, v) { if (typeof k !== "symbol" && !(k in t)) MISSING.add(kind + "." + k + " ="); return Reflect.set(t, k, v); }
    });
  }
  function props(o, map) { for (const k in map) { const d = map[k]; Object.defineProperty(o, k, typeof d === "function" ? { get: d, configurable: true, enumerable: false } : Object.assign({ configurable: true, enumerable: false }, d)); } return o; }
  /* a callable collection (ws.Rows(2), ws.Rows.Count, wb.Worksheets.Add()) */
  function coll(fn, map, kind) { const f = function () { return fn.apply(null, arguments); }; props(f, map); return wrap(f, kind); }

  /* ================= the workbook model ================= */
  const DEF_FONT = "Aptos Narrow";
  function newSheet(book, name) {
    return { book, name, vis: -1, cells: new Map(), maxR: 0, maxC: 0, cols: new Map(), rows: new Map(), merges: [], filter: null, links: [], pics: [], dv: [], cf: [],
      freeze: null, split: { r: 0, c: 0 }, sel: { r: 1, c: 1 }, grid: true, tab: null, page: {}, sumBelow: true, sumRight: true, defW: 8.43, defH: 15, dead: false };
  }
  const key = (r, c) => r * 32768 + c;   /* row and column in one number (columns go up to 16384) */
  function cellAt(sh, r, c, make) {
    const k = key(r, c); let x = sh.cells.get(k);
    if (!x && make) { x = { v: null, f: null, s: null }; sh.cells.set(k, x); if (r > sh.maxR) sh.maxR = r; if (c > sh.maxC) sh.maxC = c; }
    return x || null;
  }
  const colW = (sh, c) => { const o = sh.cols.get(c); return o && o.w != null ? o.w : sh.defW; };
  const colPts = (sh, c) => { const o = sh.cols.get(c); return o && o.hidden ? 0 : (Math.round(colW(sh, c) * 7) + 5) * 0.75; };
  const rowPts = (sh, r) => { const o = sh.rows.get(r); return o && o.hidden ? 0 : o && o.h != null ? o.h : sh.defH; };
  function leftOf(sh, c) { let x = 0; for (let i = 1; i < c; i++) x += colPts(sh, i); return x; }
  function topOf(sh, r) { let y = 0; for (let i = 1; i < r; i++) y += rowPts(sh, i); return y; }
  /* the cell under a point (points from the top left): { i (1-based), off (points into it) } */
  function at(sh, pts, row) { let i = 1, acc = 0; for (; i < (row ? MAXR : MAXC); i++) { const w = row ? rowPts(sh, i) : colPts(sh, i); if (acc + w > pts + 1e-6) break; acc += w; if (i > 200000) break; } return { i, off: Math.max(0, pts - acc) }; }
  const nfOf = x => (x && x.s && x.s.nf) || "General";
  /* what .Value gives back: dates as yyyy-mm-dd (the HTA turns Excel's dates into the same text), numbers, text, true / false */
  function outVal(sh, x) { if (!x || x.v == null) return undefined; if (typeof x.v === "number" && isDateFmt(nfOf(x))) return isoOf(x.v + (sh.book.d1904 ? 1462 : 0)); return x.v; }
  function evalF(f) { const m = /^DATE\(\s*(\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\)$/i.exec(f); return m ? serial(+m[1], +m[2], +m[3]) : null; }
  /* a value put into a cell, as Excel takes it */
  function putVal(x, v, raw) {
    x.f = null; if (x.s && x.s.qp) { x.s = Object.assign({}, x.s); delete x.s.qp; }
    if (v == null || v === "") { x.v = null; return; }
    if (typeof v === "boolean") { x.v = v; return; }
    if (v instanceof Date) { x.v = serial(v.getFullYear(), v.getMonth() + 1, v.getDate()); if (nfOf(x) === "General") x.s = Object.assign({}, x.s, { nf: "dd/mm/yyyy" }); return; }
    const text = nfOf(x) === "@";
    if (typeof v === "number") { x.v = text ? "" + v : v; return; }
    v = "" + v;
    if (text || raw) { x.v = v; return; }
    if (v.charAt(0) === "=" && v.length > 1) { x.f = v.substring(1); x.v = evalF(x.f); return; }
    if (v.charAt(0) === "'") { x.v = v.substring(1); x.s = Object.assign({}, x.s, { qp: 1 }); return; }
    if (/^-?(0|[1-9]\d{0,14})(\.\d{1,15})?$/.test(v)) { x.v = +v; return; }   /* "12" becomes the number 12, like typing it (leading zeros stay text) */
    x.v = v;
  }

  /* ================= Range ================= */
  const H_IN = { "-4108": "center", "-4131": "left", "-4152": "right", "1": "general", "5": "fill", "-4130": "justify", "7": "centerContinuous", "-4117": "distributed" };
  const V_IN = { "-4160": "top", "-4108": "center", "-4107": "bottom", "-4130": "justify", "-4117": "distributed" };
  const inv = o => { const r = {}; for (const k in o) r[o[k]] = +k; return r; };
  const H_OUT = inv(H_IN), V_OUT = inv(V_IN);
  /* border: { ls (line style), wt (weight), c (colour or null = automatic) } */
  const BSTYLE = (b) => { if (!b || b.ls === -4142) return null; const med = b.wt === -4138, thick = b.wt === 4;
    switch (b.ls) { case -4115: return med || thick ? "mediumDashed" : "dashed"; case -4118: return "dotted"; case -4119: return "double"; case 4: return med || thick ? "mediumDashDot" : "dashDot"; case 5: return med || thick ? "mediumDashDotDot" : "dashDotDot"; case 13: return "slantDashDot"; default: return b.wt === 1 ? "hair" : med ? "medium" : thick ? "thick" : "thin"; } };
  const BREAD = { thin: [1, 2], hair: [1, 1], medium: [1, -4138], thick: [1, 4], dashed: [-4115, 2], mediumDashed: [-4115, -4138], dotted: [-4118, 2], double: [-4119, 4], dashDot: [4, 2], mediumDashDot: [4, -4138], dashDotDot: [5, 2], mediumDashDotDot: [5, -4138], slantDashDot: [13, -4138] };
  const SIDES = { 7: "bl", 8: "bt", 9: "bb", 10: "br" };

  function Range(sh, areas) { this._sh = sh; this._a = areas; }
  const RP = Range.prototype;
  const R = (sh, areas) => wrap(new Range(sh, areas), "Range");
  RP._each = function (fn) { const sh = this._sh; for (const a of this._a) { const r2 = a[2] === MAXR ? Math.max(sh.maxR, a[0]) : a[2], c2 = a[3] === MAXC ? Math.max(sh.maxC, a[1]) : a[3]; for (let r = a[0]; r <= r2; r++) for (let c = a[1]; c <= c2; c++) fn(r, c, a); } };
  RP._first = function () { return cellAt(this._sh, this._a[0][0], this._a[0][1]); };
  RP._set = function (k, v) { this._each((r, c) => { const x = cellAt(this._sh, r, c, true); x.s = Object.assign({}, x.s); if (v == null) delete x.s[k]; else x.s[k] = v; }); };
  RP._get = function (k, d) { const x = this._first(); return x && x.s && x.s[k] != null ? x.s[k] : d; };
  RP._side = function (side, f) { this._each((r, c) => { const x = cellAt(this._sh, r, c, true); x.s = Object.assign({}, x.s); x.s[side] = f(x.s[side] || null); }); };
  RP._edges = function (idx) { /* the cells and sides one Borders(idx) stands for */
    const out = []; this._each((r, c, a) => { const r2 = a[2] === MAXR ? Math.max(this._sh.maxR, a[0]) : a[2], c2 = a[3] === MAXC ? Math.max(this._sh.maxC, a[1]) : a[3];
      if (idx == null) out.push([r, c, "bl"], [r, c, "br"], [r, c, "bt"], [r, c, "bb"]);
      else if (idx === 7 && c === a[1]) out.push([r, c, "bl"]); else if (idx === 10 && c === c2) out.push([r, c, "br"]);
      else if (idx === 8 && r === a[0]) out.push([r, c, "bt"]); else if (idx === 9 && r === r2) out.push([r, c, "bb"]);
      else if (idx === 11) { if (c < c2) out.push([r, c, "br"]); if (c > a[1]) out.push([r, c, "bl"]); }
      else if (idx === 12) { if (r < r2) out.push([r, c, "bb"]); if (r > a[0]) out.push([r, c, "bt"]); } }); return out; };
  function borders(rg, idx) {
    const edit = f => { for (const [r, c, s] of rg._edges(idx)) { const x = cellAt(rg._sh, r, c, true); x.s = Object.assign({}, x.s); const b = f(x.s[s] ? Object.assign({}, x.s[s]) : null); if (b) x.s[s] = b; else delete x.s[s]; } };
    const first = () => { const e = rg._edges(idx)[0]; const x = e && cellAt(rg._sh, e[0], e[1]); return x && x.s && x.s[e[2]] || null; };
    const o = props({}, {
      LineStyle: { get: () => { const b = first(); return b ? b.ls : -4142; }, set: v => edit(b => +v === -4142 ? null : Object.assign(b || { wt: 2, c: null }, { ls: +v })) },
      Weight: { get: () => { const b = first(); return b ? b.wt : 2; }, set: v => edit(b => Object.assign(b || { ls: 1, c: null }, { wt: +v })) },
      Color: { get: () => { const b = first(); return b && b.c != null ? b.c : 0; }, set: v => edit(b => Object.assign(b || { ls: 1, wt: 2 }, { c: +v })) },
      ColorIndex: { get: () => -4105, set: v => edit(b => +v === -4142 ? null : Object.assign(b || { ls: 1, wt: 2 }, { c: +v > 0 ? fromHex(PALETTE[+v - 1] || "000000") : null })) },
      TintAndShade: { get: () => 0, set: () => { } } });
    return o;
  }
  function fontOf(rg) {
    return wrap(props({}, {
      Bold: { get: () => !!rg._get("b"), set: v => rg._set("b", v && v !== 0 ? 1 : null) },
      Italic: { get: () => !!rg._get("i"), set: v => rg._set("i", v && v !== 0 ? 1 : null) },
      Strikethrough: { get: () => !!rg._get("st"), set: v => rg._set("st", v && v !== 0 ? 1 : null) },
      Underline: { get: () => rg._get("u") === 2 ? -4119 : rg._get("u") ? 2 : -4142, set: v => rg._set("u", v === true || +v === 2 || +v === 4 ? 1 : +v === -4119 || +v === 5 ? 2 : null) },
      Size: { get: () => rg._get("sz", 11), set: v => rg._set("sz", +v) },
      Name: { get: () => rg._get("fn", rg._sh.book.font), set: v => rg._set("fn", "" + v) },
      Color: { get: () => rg._get("fc", 0), set: v => rg._set("fc", +v) },
      ColorIndex: { get: () => -4105, set: v => rg._set("fc", +v > 0 ? fromHex(PALETTE[+v - 1] || "000000") : null) },
      FontStyle: { get: () => (rg._get("b") ? "Bold" : "Regular"), set: v => { rg._set("b", /bold/i.test(v) ? 1 : null); rg._set("i", /italic/i.test(v) ? 1 : null); } },
      TintAndShade: { get: () => 0, set: () => { } } }), "Font");
  }
  function interiorOf(rg) {
    return wrap(props({}, {
      Color: { get: () => rg._get("fill", 16777215), set: v => rg._set("fill", +v) },
      ColorIndex: { get: () => (rg._get("fill") == null ? -4142 : 1), set: v => rg._set("fill", +v === -4142 || +v === 0 ? null : fromHex(PALETTE[+v - 1] || "FFFFFF")) },
      Pattern: { get: () => (rg._get("fill") == null ? -4142 : 1), set: v => { if (+v === -4142) rg._set("fill", null); } },
      PatternColorIndex: { get: () => -4105, set: () => { } }, TintAndShade: { get: () => 0, set: () => { } } }), "Interior");
  }
  /* the data validation of a range (Validation.Add(3, 1, 1, "a,b,c") = a drop-down list) */
  function validationOf(rg) {
    const sh = rg._sh, k = rg._a.map(areaRef).join(" "), a0 = rg._a[0], inside = d => d.sq.split(" ").some(q => { const z = parseArea(q); return a0[0] >= z[0] && a0[0] <= z[2] && a0[1] >= z[1] && a0[1] <= z[3]; });
    const find = () => sh.dv.find(d => d.sq === k) || sh.dv.find(inside);   /* the list set on this range, or on a range this cell is in */
    const prop = (n, d) => ({ get: () => { const x = find(); return x && x[n] != null ? x[n] : d; }, set: v => { const x = find(); if (!x) throw xlErr("Application-defined or object-defined error"); x[n] = v; } });
    return wrap(props({ Delete() { sh.dv = sh.dv.filter(d => d.sq !== k); }, Add(type, alert, op, f1, f2) { sh.dv = sh.dv.filter(d => d.sq !== k); sh.dv.push({ sq: k, type: +type, alert: alert == null ? 1 : +alert, op: op == null ? 1 : +op, f1: f1 == null ? "" : "" + f1, f2: f2 == null ? "" : "" + f2, IgnoreBlank: true, InCellDropdown: true, ShowError: true, ShowInput: true }); },
      Modify(type, alert, op, f1, f2) { this.Add(type, alert, op, f1, f2); } }, {
      ErrorTitle: prop("ErrorTitle", ""), ErrorMessage: prop("ErrorMessage", ""), InputTitle: prop("InputTitle", ""), InputMessage: prop("InputMessage", ""),
      IgnoreBlank: prop("IgnoreBlank", true), InCellDropdown: prop("InCellDropdown", true), ShowError: prop("ShowError", true), ShowInput: prop("ShowInput", true),
      Type: { get: () => { const x = find(); return x ? x.type : 0; } }, Formula1: { get: () => { const x = find(); return x ? x.f1 : ""; } } }), "Validation");
  }
  function condsOf(rg) {
    const sh = rg._sh, sq = rg._a.map(areaRef).join(" ");
    const ruleObj = x => wrap(props({ Delete() { sh.cf = sh.cf.filter(y => y !== x); }, SetFirstPriority() { sh.cf = [x].concat(sh.cf.filter(y => y !== x)); } }, {
      Font: () => wrap(props({}, { Color: { get: () => x.font.c || 0, set: v => { x.font.c = +v; } }, Bold: { get: () => !!x.font.b, set: v => { x.font.b = !!v; } }, Italic: { get: () => !!x.font.i, set: v => { x.font.i = !!v; } },
        Strikethrough: { get: () => !!x.font.st, set: v => { x.font.st = !!v; } } }), "Font"),
      Interior: () => wrap(props({}, { Color: { get: () => x.fill == null ? 16777215 : x.fill, set: v => { x.fill = +v; } } }), "Interior"),
      StopIfTrue: { get: () => !!x.stop, set: v => { x.stop = !!v; } }, Type: () => x.type, Formula1: () => "=" + x.f1 }), "FormatCondition");
    const mine = () => sh.cf.filter(x => x.sq === sq);
    return coll(i => ruleObj(mine()[i - 1]), {
      Count: () => mine().length,
      Add: { value: (type, op, f1, f2) => { const x = { sq, type: +type, op: op == null ? 0 : +op, f1: ("" + (f1 == null ? "" : f1)).replace(/^=/, ""), f2: ("" + (f2 == null ? "" : f2)).replace(/^=/, ""), font: {}, fill: null }; sh.cf.push(x); return ruleObj(x); } },
      Delete: { value: () => { sh.cf = sh.cf.filter(x => x.sq !== sq); } },
      Item: { value: i => ruleObj(mine()[i - 1]) } }, "FormatConditions");
  }
  /* entire rows / columns of a range (Rows(2), Columns.Count) */
  function lines(rg, row) {
    const a = rg._a[0];
    return coll(i => { if (i == null) return rg; if (typeof i === "string" && /:|^[A-Z]+$/i.test(i)) { const p = parseArea(/^[A-Z]+$/i.test(i) ? i + ":" + i : i); return R(rg._sh, [p]); } const n = +i; return R(rg._sh, [row ? [a[0] + n - 1, a[1], a[0] + n - 1, a[3]] : [a[0], a[1] + n - 1, a[2], a[1] + n - 1]]); },
      { Count: () => row ? a[2] - a[0] + 1 : a[3] - a[1] + 1, AutoFit: { value: () => row ? rg.AutoFit() : autoFit(rg._sh, a[1], a[3] === MAXC ? Math.max(rg._sh.maxC, a[1]) : a[3]) } }, row ? "Rows" : "Columns");
  }
  function autoFit(sh, c1, c2) {
    for (let c = c1; c <= c2; c++) { let w = 0, any = false;
      for (const [k, x] of sh.cells) { if (k % 32768 !== c || x.v == null) continue; any = true; const t = display(x.v, nfOf(x)), sz = (x.s && x.s.sz || 11) / 11 * (x.s && x.s.b ? 1.1 : 1); for (const ln of t.split(/\r?\n/)) w = Math.max(w, ln.length * sz); }
      if (any) { const o = sh.cols.get(c) || {}; o.w = Math.min(255, Math.max(2, Math.round((w + 1.5) * 100) / 100)); sh.cols.set(c, o); } }
  }
  props(RP, {
    Value: { get() { const a = this._a[0];
        if (a[0] === a[2] && a[1] === a[3]) return outVal(this._sh, this._first());
        const r2 = a[2] === MAXR ? Math.max(this._sh.maxR, a[0]) : a[2], c2 = a[3] === MAXC ? Math.max(this._sh.maxC, a[1]) : a[3], nr = r2 - a[0] + 1, nc = c2 - a[1] + 1, out = new Array(nr * nc);
        for (let c = 0; c < nc; c++) for (let r = 0; r < nr; r++) out[c * nr + r] = outVal(this._sh, cellAt(this._sh, a[0] + r, a[1] + c));   /* column after column, as VBArray(..).toArray() gives it in the HTA */
        out.__dims = [nr, nc]; return out; },
      set(v) { if (Array.isArray(v) && Array.isArray(v[0])) { const a = this._a[0]; v.forEach((row, i) => row.forEach((x, j) => putVal(cellAt(this._sh, a[0] + i, a[1] + j, true), x))); return; } this._each((r, c) => putVal(cellAt(this._sh, r, c, true), v)); } },
    Value2: { get() { const x = this._first(); return x && x.v != null ? x.v : undefined; }, set(v) { this._each((r, c) => putVal(cellAt(this._sh, r, c, true), v)); } },
    Formula: { get() { const x = this._first(); return !x ? "" : x.f ? "=" + x.f : x.v == null ? "" : "" + x.v; }, set(v) { this._each((r, c) => putVal(cellAt(this._sh, r, c, true), v)); } },
    Text: { get() { const x = this._first(); return x ? display(x.v, nfOf(x)) : ""; } },
    HasFormula: { get() { const x = this._first(); return !!(x && x.f); } },
    NumberFormat: { get() { return this._get("nf", "General"); }, set(v) { this._set("nf", v == null || v === "General" ? null : "" + v); } },
    HorizontalAlignment: { get() { return H_OUT[this._get("h", "general")] || 1; }, set(v) { this._set("h", H_IN[+v] || null); } },
    VerticalAlignment: { get() { return V_OUT[this._get("va", "bottom")] || -4107; }, set(v) { this._set("va", V_IN[+v] || null); } },
    WrapText: { get() { return !!this._get("wrap"); }, set(v) { this._set("wrap", v && v !== 0 ? 1 : null); } },
    IndentLevel: { get() { return this._get("ind", 0); }, set(v) { this._set("ind", +v || null); } },
    ShrinkToFit: { get() { return !!this._get("shr"); }, set(v) { this._set("shr", v ? 1 : null); } },
    Orientation: { get() { return this._get("rot", -4128); }, set(v) { this._set("rot", +v === -4128 ? null : +v === -4171 ? 90 : +v === -4170 ? 180 : +v); } },
    Font: { get() { return fontOf(this); } },
    Interior: { get() { return interiorOf(this); } },
    Borders: { get() { const me = this; return coll(i => wrap(borders(me, +i), "Border"), Object.getOwnPropertyDescriptors(borders(me, null)), "Borders"); } },
    Row: { get() { return this._a[0][0]; } }, Column: { get() { return this._a[0][1]; } },
    Rows: { get() { return lines(this, true); } }, Columns: { get() { return lines(this, false); } },
    Count: { get() { return this._a.reduce((n, a) => n + (a[2] - a[0] + 1) * (a[3] - a[1] + 1), 0); } },
    Address: { get() { return this._a.map(absRef).join(","); } },
    Worksheet: { get() { return this._sh.api; } }, Parent: { get() { return this._sh.api; } },
    Left: { get() { return leftOf(this._sh, this._a[0][1]); } }, Top: { get() { return topOf(this._sh, this._a[0][0]); } },
    Width: { get() { let w = 0; const a = this._a[0]; for (let c = a[1]; c <= Math.min(a[3], 1024); c++) w += colPts(this._sh, c); return w; } },
    Height: { get() { let h = 0; const a = this._a[0]; for (let r = a[0]; r <= Math.min(a[2], 100000); r++) h += rowPts(this._sh, r); return h; } },
    ColumnWidth: { get() { return colW(this._sh, this._a[0][1]); }, set(v) { for (const a of this._a) for (let c = a[1]; c <= (a[3] === MAXC ? Math.max(this._sh.maxC, a[1]) : a[3]); c++) { const o = this._sh.cols.get(c) || {}; o.w = Math.max(0, Math.min(255, +v)); this._sh.cols.set(c, o); } } },
    RowHeight: { get() { return rowPts(this._sh, this._a[0][0]); }, set(v) { for (const a of this._a) for (let r = a[0]; r <= (a[2] === MAXR ? Math.max(this._sh.maxR, a[0]) : a[2]); r++) { const o = this._sh.rows.get(r) || {}; o.h = Math.max(0, Math.min(409, +v)); this._sh.rows.set(r, o); } } },
    Hidden: { get() { const a = this._a[0]; const o = a[0] === 1 && a[2] === MAXR ? this._sh.cols.get(a[1]) : this._sh.rows.get(a[0]); return !!(o && o.hidden); },
      set(v) { for (const a of this._a) { if (a[0] === 1 && a[2] === MAXR) for (let c = a[1]; c <= a[3]; c++) { const o = this._sh.cols.get(c) || {}; o.hidden = !!v; this._sh.cols.set(c, o); }
          else if (a[1] === 1 && a[3] === MAXC) for (let r = a[0]; r <= a[2]; r++) { const o = this._sh.rows.get(r) || {}; o.hidden = !!v; this._sh.rows.set(r, o); }
          else throw xlErr("Unable to set the Hidden property of the Range class"); } } },
    EntireRow: { get() { return R(this._sh, this._a.map(a => [a[0], 1, a[2], MAXC])); } },
    EntireColumn: { get() { return R(this._sh, this._a.map(a => [1, a[1], MAXR, a[3]])); } },
    MergeCells: { get() { const a = this._a[0]; return this._sh.merges.some(m => a[0] >= m[0] && a[0] <= m[2] && a[1] >= m[1] && a[1] <= m[3]); } },
    MergeArea: { get() { const a = this._a[0], m = this._sh.merges.find(m => a[0] >= m[0] && a[0] <= m[2] && a[1] >= m[1] && a[1] <= m[3]); return m ? R(this._sh, [m.slice()]) : R(this._sh, [[a[0], a[1], a[0], a[1]]]); } },
    Validation: { get() { return validationOf(this); } },
    FormatConditions: { get() { return condsOf(this); } },
    Hyperlinks: { get() { const a = this._a[0], sh = this._sh; return links(sh, l => l.r >= a[0] && l.r <= a[2] && l.c >= a[1] && l.c <= a[3]); } },
    Areas: { get() { const sh = this._sh, A = this._a; return coll(i => R(sh, [A[i - 1].slice()]), { Count: () => A.length }, "Areas"); } }
  });
  Object.assign(RP, {
    Cells(r, c) { const a = this._a[0]; if (c == null) { const nc = a[3] - a[1] + 1; r = +r - 1; return R(this._sh, [[a[0] + Math.floor(r / nc), a[1] + r % nc, a[0] + Math.floor(r / nc), a[1] + r % nc]]); } c = typeof c === "string" ? colNum(c) : +c; return R(this._sh, [[a[0] + r - 1, a[1] + c - 1, a[0] + r - 1, a[1] + c - 1]]); },
    Item(r, c) { return this.Cells(r, c); },
    Offset(r, c) { r = +r || 0; c = +c || 0; return R(this._sh, this._a.map(a => [a[0] + r, a[1] + c, a[2] + r, a[3] + c])); },
    Resize(nr, nc) { const a = this._a[0]; return R(this._sh, [[a[0], a[1], nr ? a[0] + nr - 1 : a[2], nc ? a[1] + nc - 1 : a[3]]]); },
    Merge(across) { const sh = this._sh; for (const a of this._a) { const rows = across ? Array.from({ length: a[2] - a[0] + 1 }, (_, i) => [a[0] + i, a[1], a[0] + i, a[3]]) : [a.slice()];
        for (const m of rows) { if (m[0] === m[2] && m[1] === m[3]) continue; sh.merges = sh.merges.filter(x => x[2] < m[0] || x[0] > m[2] || x[3] < m[1] || x[1] > m[3]);
          let keep = null; for (let r = m[0]; r <= m[2] && !keep; r++) for (let c = m[1]; c <= m[3] && !keep; c++) { const x = cellAt(sh, r, c); if (x && x.v != null) keep = { v: x.v, f: x.f }; }
          for (let r = m[0]; r <= m[2]; r++) for (let c = m[1]; c <= m[3]; c++) { const x = cellAt(sh, r, c); if (x) { x.v = null; x.f = null; } }
          if (keep) Object.assign(cellAt(sh, m[0], m[1], true), keep); sh.merges.push(m); } } },
    UnMerge() { const sh = this._sh; for (const a of this._a) sh.merges = sh.merges.filter(x => x[2] < a[0] || x[0] > a[2] || x[3] < a[1] || x[1] > a[3]); },
    AutoFilter() { const sh = this._sh; if (sh.filter && !arguments.length) { sh.filter = null; return true; } if (!sh.filter) sh.filter = this._a[0].slice(); return true; },
    Select() { const sh = this._sh; sh.sel = { r: this._a[0][0], c: this._a[0][1] }; sh.book.active = sh; return true; },
    Activate() { return this.Select(); },
    Group() { const a = this._a[0], sh = this._sh; if (a[1] === 1 && a[3] === MAXC) { for (let r = a[0]; r <= a[2]; r++) { const o = sh.rows.get(r) || {}; o.lvl = Math.min(7, (o.lvl || 0) + 1); sh.rows.set(r, o); } }
      else if (a[0] === 1 && a[2] === MAXR) { for (let c = a[1]; c <= a[3]; c++) { const o = sh.cols.get(c) || {}; o.lvl = Math.min(7, (o.lvl || 0) + 1); sh.cols.set(c, o); } } else throw xlErr("Group method of Range class failed"); return true; },
    Ungroup() { const a = this._a[0], sh = this._sh, m = a[1] === 1 && a[3] === MAXC ? sh.rows : sh.cols, lo = m === sh.rows ? a[0] : a[1], hi = m === sh.rows ? a[2] : a[3]; for (let i = lo; i <= hi; i++) { const o = m.get(i); if (o && o.lvl) o.lvl--; } return true; },
    AutoFit() { const a = this._a[0]; if (a[0] === 1 && a[2] === MAXR) autoFit(this._sh, a[1], a[3]); else if (a[1] === 1 && a[3] === MAXC) for (let r = a[0]; r <= a[2]; r++) { const o = this._sh.rows.get(r); if (o) delete o.h; } return true; },
    ClearContents() { this._each((r, c) => { const x = cellAt(this._sh, r, c); if (x) { x.v = null; x.f = null; } }); return true; },
    Clear() { this._each((r, c) => this._sh.cells.delete(key(r, c))); return true; },
    ClearFormats() { this._each((r, c) => { const x = cellAt(this._sh, r, c); if (x) x.s = null; }); return true; }
  });

  /* hyperlinks of a sheet (all, or the ones in a range) */
  function links(sh, only) {
    const list = () => sh.links.filter(l => !only || only(l));
    const one = l => wrap(props({ Delete() { sh.links = sh.links.filter(x => x !== l); } }, {
      Address: { get: () => l.addr || "", set: v => { l.addr = "" + v; } }, SubAddress: { get: () => l.sub || "", set: v => { l.sub = "" + v; } },
      ScreenTip: { get: () => l.tip || "", set: v => { l.tip = "" + v; } }, TextToDisplay: { get: () => { const x = cellAt(sh, l.r, l.c); return x && x.v != null ? "" + x.v : ""; } },
      Range: () => R(sh, [[l.r, l.c, l.r, l.c]]), Name: () => l.addr || l.sub || "" }), "Hyperlink");
    return coll(i => one(list()[i - 1]), {
      Count: () => list().length, Item: { value: i => one(list()[i - 1]) },
      Add: { value: (anchor, addr, sub, tip, text) => { const r = anchor._a ? anchor._a[0] : [anchor.Row, anchor.Column]; const l = { r: r[0], c: r[1], addr: addr == null ? "" : "" + addr, sub: sub == null ? "" : "" + sub, tip: tip == null ? "" : "" + tip };
          sh.links = sh.links.filter(x => !(x.r === l.r && x.c === l.c)); sh.links.push(l);
          const x = cellAt(sh, l.r, l.c, true); if (text != null && text !== "") putVal(x, "" + text, true); else if (x.v == null) putVal(x, l.addr || l.sub, true);
          x.s = Object.assign({}, x.s, { fc: 0xC16305, u: 1 }); return one(l); } },
      Delete: { value: () => { const L = list(); sh.links = sh.links.filter(x => L.indexOf(x) < 0); } } }, "Hyperlinks");
  }

  /* ================= pictures (Shapes) ================= */
  function shapeObj(sh, p) {
    return wrap(props({ Delete() { sh.pics = sh.pics.filter(x => x !== p); }, CopyPicture() { W.__ltXlClip = p; return true; }, Select() { return true; }, IncrementLeft(d) { p.left += +d; }, IncrementTop(d) { p.top += +d; } }, {
      Name: { get: () => p.name, set: v => { p.name = "" + v; } }, Type: () => 13,
      Left: { get: () => p.left, set: v => { p.left = +v; } }, Top: { get: () => p.top, set: v => { p.top = +v; } },
      Width: { get: () => p.w, set: v => { v = +v; if (p.lock && p.w) p.h = p.h * v / p.w; p.w = v; } },
      Height: { get: () => p.h, set: v => { v = +v; if (p.lock && p.h) p.w = p.w * v / p.h; p.h = v; } },
      LockAspectRatio: { get: () => (p.lock ? -1 : 0), set: v => { p.lock = !!(v && v !== 0); } },
      Placement: { get: () => p.place, set: v => { p.place = +v; } },
      Visible: { get: () => -1, set: () => { } },
      TopLeftCell: () => { const c = at(sh, p.left, false), r = at(sh, p.top, true); return R(sh, [[r.i, c.i, r.i, c.i]]); },
      BottomRightCell: () => { const c = at(sh, p.left + p.w, false), r = at(sh, p.top + p.h, true); return R(sh, [[r.i, c.i, r.i, c.i]]); } }), "Shape");
  }
  function shapes(sh, hooks) {
    return coll(i => { const p = typeof i === "string" ? sh.pics.find(x => x.name === i) : sh.pics[+i - 1]; if (!p) throw xlErr("The item with the specified name wasn't found."); return shapeObj(sh, p); }, {
      Count: () => sh.pics.length,
      Item: { value: i => shapes(sh, hooks)(i) },
      AddPicture: { value: (file, link, save, left, top, w, h) => { const bytes = hooks.bytes(file), d = imgSize(bytes), wp = d.w * 0.75, hp = d.h * 0.75;
          const p = { bytes, ext: d.ext, left: +left || 0, top: +top || 0, w: +w > 0 ? +w : wp, h: +h > 0 ? +h : hp, lock: false, place: 2, name: "Picture " + (sh.pics.length + 1) }; sh.pics.push(p); return shapeObj(sh, p); } } }, "Shapes");
  }

  /* ================= Worksheet / Workbook / Application ================= */
  function sheetApi(sh, hooks) {
    const o = {
      Cells(r, c) { if (r == null) return R(sh, [[1, 1, MAXR, MAXC]]); c = typeof c === "string" ? colNum(c) : +c; return R(sh, [[+r, c, +r, c]]); },
      Range(a, b) { if (a && a._a) { if (!b) return R(sh, a._a.map(x => x.slice())); const p = a._a[0], q = b._a[0]; return R(sh, [[Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]]); }
        if (b != null) { const p = parseArea(a), q = b._a ? b._a[0] : parseArea(b); return R(sh, [[Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]]); } return R(sh, parseAreas(a)); },
      Activate() { sh.book.active = sh; return true; }, Select() { sh.book.active = sh; return true; },
      Delete() { if (sh.book.sheets.filter(s => !s.dead && s.vis === -1).length <= 1 && sh.vis === -1) throw xlErr("A workbook must contain at least one visible worksheet."); sh.dead = true; if (sh.book.active === sh) sh.book.active = sh.book.sheets.find(s => !s.dead) || null; return true; },
      Paste() { throw xlErr("Edge can't paste a picture into the Excel file from the clipboard (save the picture as a file first)"); },
      ChartObjects() {
        return coll(() => { throw xlErr("No charts here"); }, { Count: () => 0, Add: { value: () => { const co = { pic: null };
          return wrap(props({ Delete() { co.pic = null; return true; } }, { Chart: () => wrap({ Paste() { co.pic = W.__ltXlClip || null; return true; }, Export(f) { if (!co.pic) return false; hooks.save(f, co.pic.png || co.pic.bytes); return true; } }, "Chart") }), "ChartObject"); } } }, "ChartObjects"); },
      Protect() { return true; }, Unprotect() { return true; }, Calculate() { return true; }
    };
    props(o, {
      Name: { get: () => sh.name, set: v => { v = "" + v; if (!v || v.length > 31 || /[\\\/\?\*\[\]:]/.test(v) || sh.book.sheets.some(s => s !== sh && !s.dead && s.name.toLowerCase() === v.toLowerCase())) throw xlErr("You typed an invalid name for a sheet or chart, or the name is taken."); sh.name = v; } },
      Visible: { get: () => sh.vis, set: v => { sh.vis = v === true ? -1 : v === false ? 0 : +v === 2 ? 2 : +v === 0 ? 0 : -1; } },
      Index: () => sh.book.sheets.filter(s => !s.dead).indexOf(sh) + 1,
      Parent: () => sh.book.api,
      UsedRange: () => R(sh, [[1, 1, Math.max(1, sh.maxR), Math.max(1, sh.maxC)]]),
      Rows: () => lines(R(sh, [[1, 1, MAXR, MAXC]]), true), Columns: () => lines(R(sh, [[1, 1, MAXR, MAXC]]), false),
      Hyperlinks: () => links(sh, null), Shapes: () => shapes(sh, hooks),
      AutoFilterMode: { get: () => !!sh.filter, set: v => { if (!v) sh.filter = null; } },
      PageSetup: () => wrap(props({}, (() => { const m = {}; for (const k of ["Orientation", "Zoom", "FitToPagesWide", "FitToPagesTall", "PrintTitleRows", "PrintTitleColumns", "PaperSize", "PrintArea", "CenterHorizontally", "CenterVertically", "LeftMargin", "RightMargin", "TopMargin", "BottomMargin", "HeaderMargin", "FooterMargin", "CenterFooter", "LeftFooter", "RightFooter", "CenterHeader", "LeftHeader", "RightHeader", "PrintGridlines"]) m[k] = { get: () => sh.page[k], set: v => { sh.page[k] = v; } }; return m; })()), "PageSetup"),
      Outline: () => wrap(props({ ShowLevels() { return true; } }, { SummaryRow: { get: () => (sh.sumBelow ? 1 : 0), set: v => { sh.sumBelow = +v !== 0; } }, SummaryColumn: { get: () => (sh.sumRight ? 1 : 0), set: v => { sh.sumRight = +v !== 0; } } }), "Outline"),
      Tab: () => wrap(props({}, { Color: { get: () => (sh.tab == null ? false : sh.tab), set: v => { sh.tab = v === false ? null : +v; } }, ColorIndex: { get: () => -4142, set: v => { sh.tab = +v > 0 ? fromHex(PALETTE[+v - 1] || "000000") : null; } } }), "Tab")
    });
    return wrap(o, "Worksheet");
  }
  function windowOf(book) {
    const sh = () => book.active || book.sheets.find(s => !s.dead);
    return wrap(props({ Activate() { return true; } }, {
      FreezePanes: { get: () => !!(sh() && sh().freeze), set: v => { const s = sh(); if (!s) return; if (!v) { s.freeze = null; s.split = { r: 0, c: 0 }; return; }
          const r = s.split.r || s.split.c ? s.split.r : s.sel.r - 1, c = s.split.r || s.split.c ? s.split.c : s.sel.c - 1; s.freeze = r || c ? { r, c } : null; } },
      SplitRow: { get: () => (sh() ? sh().split.r : 0), set: v => { if (sh()) sh().split.r = +v || 0; } },
      SplitColumn: { get: () => (sh() ? sh().split.c : 0), set: v => { if (sh()) sh().split.c = +v || 0; } },
      DisplayGridlines: { get: () => (sh() ? sh().grid : true), set: v => { if (sh()) sh().grid = !!(v && v !== 0); } },
      Zoom: { get: () => (sh() && sh().zoom) || 100, set: v => { if (sh()) sh().zoom = +v || 100; } },
      ScrollRow: { get: () => 1, set: () => { } }, ScrollColumn: { get: () => 1, set: () => { } }, DisplayHeadings: { get: () => true, set: () => { } }, WindowState: { get: () => -4143, set: () => { } }, Visible: { get: () => true, set: () => { } } }), "Window");
  }
  function bookApi(book, hooks) {
    const live = () => book.sheets.filter(s => !s.dead);
    const ws = i => { const L = live(); if (typeof i === "number" || /^\d+$/.test("" + i)) { const s = L[+i - 1]; if (!s) throw xlErr("Subscript out of range", -2147352565); return s.api; }
      const s = L.find(x => x.name.toLowerCase() === ("" + i).toLowerCase()); if (!s) throw xlErr("Subscript out of range", -2147352565); return s.api; };
    const add = (before, after, count) => { let made = null; for (let n = 0; n < (+count || 1); n++) { const s = mkSheet(book, hooks, nextName(book)); let at = book.sheets.indexOf(book.active || live()[0]);
        if (after && after.Index) at = book.sheets.indexOf(live()[after.Index - 1]) + 1; else if (before && before.Index) at = book.sheets.indexOf(live()[before.Index - 1]);
        book.sheets.splice(Math.max(0, at), 0, s); book.active = s; made = s; } return made.api; };
    const sheetsColl = coll(ws, { Count: () => live().length, Add: { value: add }, Item: { value: ws } }, "Worksheets");
    const win = windowOf(book);
    book.api = wrap(props({
      Close() { book.closed = true; return true; }, Activate() { return true; },
      Save() { return this.SaveAs(book.path); },
      SaveAs(p, fmt) { p = "" + p; const nm = p.substring(p.lastIndexOf("\\") + 1);
        if (/[\[\]]/.test(nm) || p.length > 218) throw xlErr("Microsoft Excel cannot access the file '" + p + "'. The file name or path does not exist, or the file is being used by another program.", -2146827284);
        if (fmt != null && ![51, 52, -4143].includes(+fmt)) throw xlErr("This toolbox in Edge saves Excel workbooks (.xlsx) only");
        if (!live().some(s => s.vis === -1)) throw xlErr("A workbook must contain at least one visible worksheet.");
        hooks.save(p, writeBook(book), book); book.path = p; book.saved = true; return true; },
      Windows(i) { return win; }
    }, {
      Worksheets: () => sheetsColl, Sheets: () => sheetsColl,
      ActiveSheet: () => (book.active || live()[0]).api,
      FullName: () => book.path || "Book1", Name: () => (book.path || "Book1").replace(/^.*\\/, ""), Path: () => (book.path || "").replace(/\\[^\\]*$/, ""),
      Saved: { get: () => !!book.saved, set: v => { book.saved = !!v; } }, ReadOnly: () => !!book.ro
    }), "Workbook");
    book.win = win; return book.api;
  }
  function nextName(book) { let n = book.count = (book.count || book.sheets.length) + 1; while (book.sheets.some(s => !s.dead && s.name.toLowerCase() === "sheet" + n)) n = book.count = n + 1; return "Sheet" + n; }
  function mkSheet(book, hooks, name) { const s = newSheet(book, name); s.api = sheetApi(s, hooks); return s; }
  function newBook(hooks) { const book = { sheets: [], active: null, path: "", font: DEF_FONT, d1904: false, count: 1 }; const s = mkSheet(book, hooks, "Sheet1"); book.sheets.push(s); book.active = s; bookApi(book, hooks); return book; }
  /* the parts of a sheet that are its content (copied, so two books never share them) */
  function copySheet(m, s) {
    const cells = new Map(); for (const [k, x] of m.cells) cells.set(k, { v: x.v, f: x.f, s: x.s });
    return Object.assign(s, { name: m.name, vis: m.vis, cells, maxR: m.maxR, maxC: m.maxC, cols: new Map([...m.cols].map(([k, v]) => [k, Object.assign({}, v)])), rows: new Map([...m.rows].map(([k, v]) => [k, Object.assign({}, v)])),
      merges: m.merges.map(x => x.slice()), filter: m.filter && m.filter.slice(), links: m.links.map(x => Object.assign({}, x)), pics: m.pics.map(x => Object.assign({}, x)), dv: m.dv.map(x => Object.assign({}, x)),
      cf: (m.cf || []).map(x => Object.assign({}, x, { font: Object.assign({}, x.font) })), freeze: m.freeze && Object.assign({}, m.freeze), grid: m.grid, tab: m.tab, defW: m.defW, defH: m.defH, sumBelow: m.sumBelow !== false, sumRight: m.sumRight !== false, page: Object.assign({}, m.page), zoom: m.zoom });
  }
  /* what a saved book holds, kept so the toolbox can read a file it has just written at once (like Excel can) */
  function snap(book) { const L = book.sheets.filter(s => !s.dead); return { font: book.font, d1904: book.d1904, activeTab: Math.max(0, L.indexOf(book.active)), sheets: L.map(s => copySheet(s, newSheet(null, s.name))) }; }
  /* a book read from a file, made live (each open gets its own copy, so nothing touches the one in memory) */
  function liveBook(model, hooks, path, ro) {
    const book = { sheets: [], active: null, path, font: model.font || DEF_FONT, d1904: !!model.d1904, ro: !!ro, count: model.sheets.length };
    for (const m of model.sheets) { const s = mkSheet(book, hooks, m.name); copySheet(m, s); book.sheets.push(s); }
    book.active = book.sheets[model.activeTab || 0] || book.sheets[0]; bookApi(book, hooks); return book;
  }
  /* hooks = { bytes(path) -> Uint8Array (now), save(path, bytes), open(path) -> a book read before (or throws "still reading") } */
  function app(hooks) {
    const books = [];
    const wbs = coll(i => books[+i - 1].api, {
      Count: () => books.filter(b => !b.closed).length,
      Add: { value: () => { const b = newBook(hooks); books.push(b); return b.api; } },
      Open: { value: (p, upd, ro) => { p = "" + p; if (/\.(xls|xlsb)$/i.test(p)) throw xlErr(OLD_MSG, -2146827284); const b = liveBook(hooks.open(p), hooks, p, ro); books.push(b); return b.api; } },
      Item: { value: i => books[+i - 1].api } }, "Workbooks");
    const cur = () => books.filter(b => !b.closed).pop();
    const st = { Visible: false, DisplayAlerts: true, ScreenUpdating: true, AutomationSecurity: 1, EnableEvents: true, Interactive: true, AskToUpdateLinks: true, StatusBar: false, Calculation: -4105, CutCopyMode: false, DisplayStatusBar: true };
    const o = props({ Quit() { return true; }, Calculate() { return true; } }, {
      Workbooks: () => wbs, Version: () => "16.0", Name: () => "Microsoft Excel",
      ActiveWorkbook: () => (cur() ? cur().api : null),
      ActiveSheet: () => (cur() ? (cur().active || cur().sheets[0]).api : null),
      ActiveWindow: () => (cur() ? cur().win : null),
      ActiveCell: () => { const b = cur(), s = b && (b.active || b.sheets[0]); return s ? R(s, [[s.sel.r, s.sel.c, s.sel.r, s.sel.c]]) : null; },
      Selection: () => { const b = cur(), s = b && (b.active || b.sheets[0]); return s ? R(s, [[s.sel.r, s.sel.c, s.sel.r, s.sel.c]]) : null; }
    });
    for (const k in st) Object.defineProperty(o, k, { get: () => st[k], set: v => { st[k] = v; }, enumerable: false });
    return wrap(o, "Application");
  }

  /* ================= reading a .xlsx ================= */
  async function unzip(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (u8[0] !== 0x50 || u8[1] !== 0x4b) throw xlErr(u8[0] === 0xd0 && u8[1] === 0xcf ? LOCKED_MSG : "This isn't an Excel workbook (.xlsx) - it can't be read.");
    let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw xlErr("This Excel file looks damaged - it can't be read.");
    const n = dv.getUint16(eocd + 10, true), ent = {}, td = new TextDecoder(); let p = dv.getUint32(eocd + 16, true);
    for (let k = 0; k < n; k++) { const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      ent[td.decode(u8.subarray(p + 46, p + 46 + nl)).replace(/\\/g, "/").toLowerCase()] = { method, csize, off }; p += 46 + nl + el + cl; }
    const bin = async name => { const e = ent[name.replace(/^\//, "").toLowerCase()]; if (!e) return null; const start = e.off + 30 + dv.getUint16(e.off + 26, true) + dv.getUint16(e.off + 28, true), raw = u8.subarray(start, start + e.csize);
      if (e.method === 0) return raw.slice(); if (e.method !== 8) throw xlErr("This Excel file is packed in a way Edge can't open.");
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()); };
    return { bin, text: async name => { const b = await bin(name); return b ? td.decode(b) : null; }, has: name => !!ent[name.replace(/^\//, "").toLowerCase()] };
  }
  const parseXml = s => new DOMParser().parseFromString(s, "application/xml");
  const kids = (el, name) => el ? Array.from(el.getElementsByTagNameNS("*", name)) : [];
  const kid = (el, name) => kids(el, name)[0] || null;
  const child = (el, name) => el ? Array.from(el.children).filter(x => x.localName === name) : [];
  const rid = el => el.getAttributeNS(NS_R, "id") || el.getAttribute("r:id");
  /* where a relationship points: relative to the part's folder */
  function relTarget(base, t) { if (/^\//.test(t)) return t.substring(1); const parts = base.split("/"); parts.pop(); for (const q of t.split("/")) { if (q === "..") parts.pop(); else if (q && q !== ".") parts.push(q); } return parts.join("/"); }
  async function relsOf(z, part) { const i = part.lastIndexOf("/"), t = await z.text(part.substring(0, i) + "/_rels/" + part.substring(i + 1) + ".rels"), m = {};
    if (t) for (const r of kids(parseXml(t), "Relationship")) m[r.getAttribute("Id")] = { target: r.getAttribute("TargetMode") === "External" ? r.getAttribute("Target") : relTarget(part, r.getAttribute("Target")), ext: r.getAttribute("TargetMode") === "External", type: r.getAttribute("Type") || "" };
    return m; }
  const BUILTIN_NF = { 0: "General", 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 9: "0%", 10: "0.00%", 11: "0.00E+00", 12: "# ?/?", 13: "# ??/??", 14: "dd/mm/yyyy", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy", 18: "h:mm AM/PM", 19: "h:mm:ss AM/PM", 20: "h:mm", 21: "h:mm:ss", 22: "m/d/yy h:mm", 37: "#,##0 ;(#,##0)", 38: "#,##0 ;[Red](#,##0)", 39: "#,##0.00;(#,##0.00)", 40: "#,##0.00;[Red](#,##0.00)", 45: "mm:ss", 46: "[h]:mm:ss", 47: "mmss.0", 48: "##0.0E+0", 49: "@" };
  for (let i = 27; i <= 36; i++) BUILTIN_NF[i] = "dd/mm/yyyy"; for (let i = 50; i <= 58; i++) BUILTIN_NF[i] = "dd/mm/yyyy";
  function colorOf(el, theme) { if (!el) return null; if (el.getAttribute("rgb")) return fromHex(el.getAttribute("rgb")); if (el.getAttribute("theme") != null) { const t = theme[+el.getAttribute("theme")]; return t == null ? null : t; }
    if (el.getAttribute("indexed") != null) { const i = +el.getAttribute("indexed"); return i < 64 && PALETTE[i] ? fromHex(PALETTE[i]) : null; } return null; }
  async function readStyles(z, theme) {
    const t = await z.text("xl/styles.xml"); if (!t) return { xf: [], font: DEF_FONT, dxf: [] };
    const doc = parseXml(t), nf = Object.assign({}, BUILTIN_NF);
    for (const n of kids(doc, "numFmt")) nf[+n.getAttribute("numFmtId")] = n.getAttribute("formatCode");
    const fonts = child(kid(doc, "fonts"), "font").map(f => { const o = {}, g = n => child(f, n)[0];
      if (g("b") && g("b").getAttribute("val") !== "0") o.b = 1; if (g("i") && g("i").getAttribute("val") !== "0") o.i = 1; if (g("strike") && g("strike").getAttribute("val") !== "0") o.st = 1;
      if (g("u")) o.u = g("u").getAttribute("val") === "double" ? 2 : 1; if (g("sz")) o.sz = +g("sz").getAttribute("val"); if (g("name")) o.fn = g("name").getAttribute("val"); const c = colorOf(g("color"), theme); if (c != null) o.fc = c; return o; });
    const fills = child(kid(doc, "fills"), "fill").map(f => { const p = child(f, "patternFill")[0]; if (!p || !p.getAttribute("patternType") || p.getAttribute("patternType") === "none" || p.getAttribute("patternType") === "gray125") return null; const c = colorOf(child(p, "fgColor")[0], theme); return c == null ? null : c; });
    const bords = child(kid(doc, "borders"), "border").map(b => { const o = {}; for (const [n, k] of [["left", "bl"], ["right", "br"], ["top", "bt"], ["bottom", "bb"]]) { const e = child(b, n)[0], s = e && e.getAttribute("style"); if (s && s !== "none") { const m = BREAD[s] || [1, 2]; o[k] = { ls: m[0], wt: m[1], c: colorOf(child(e, "color")[0], theme) }; } } return o; });
    const xf = child(kid(doc, "cellXfs"), "xf").map(x => { const s = Object.assign({}, fonts[+x.getAttribute("fontId") || 0] || {}), f = fills[+x.getAttribute("fillId") || 0], b = bords[+x.getAttribute("borderId") || 0] || {};
      delete s.fn; delete s.sz; const f0 = fonts[+x.getAttribute("fontId") || 0] || {}, base = fonts[0] || {}; if (f0.fn && f0.fn !== base.fn) s.fn = f0.fn; if (f0.sz && f0.sz !== 11) s.sz = f0.sz;
      if (f != null) s.fill = f; Object.assign(s, b); const id = +x.getAttribute("numFmtId") || 0; if (id) s.nf = nf[id] || "General"; if (x.getAttribute("quotePrefix") === "1") s.qp = 1;
      const al = child(x, "alignment")[0]; if (al) { if (al.getAttribute("horizontal")) s.h = al.getAttribute("horizontal"); if (al.getAttribute("vertical")) s.va = al.getAttribute("vertical"); if (al.getAttribute("wrapText") === "1") s.wrap = 1; if (+al.getAttribute("indent")) s.ind = +al.getAttribute("indent"); if (+al.getAttribute("textRotation")) s.rot = +al.getAttribute("textRotation"); }
      return Object.keys(s).length ? s : null; });
    return { xf, font: (fonts[0] || {}).fn || DEF_FONT };
  }
  /* the picture as a .png (the HTA's Chart.Export gives a .png); a picture the browser can't draw (emf) stays as it is */
  async function asPng(bytes, ext) {
    if (ext === "png") return bytes;
    try { const bmp = await createImageBitmap(new Blob([bytes], { type: MIME[ext] || "application/octet-stream" })), cv = new OffscreenCanvas(bmp.width, bmp.height); cv.getContext("2d").drawImage(bmp, 0, 0);
      return new Uint8Array(await (await cv.convertToBlob({ type: "image/png" })).arrayBuffer()); } catch (e) { return null; }
  }
  async function readBook(u8) {
    const z = await unzip(u8);
    const wbText = await z.text("xl/workbook.xml"); if (!wbText) throw xlErr("This isn't an Excel workbook (.xlsx) - it can't be read.");
    const wb = parseXml(wbText), wbRels = await relsOf(z, "xl/workbook.xml");
    /* theme colours (index 0 = light 1, 1 = dark 1, as Excel numbers them) */
    const theme = []; { const tp = Object.values(wbRels).find(r => /\/theme$/.test(r.type)); const tt = tp && await z.text(tp.target);
      if (tt) { const cs = kid(parseXml(tt), "clrScheme"); if (cs) for (const n of ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"]) { const e = child(cs, n)[0], c = e && e.firstElementChild; theme.push(c ? fromHex(c.getAttribute("lastClr") || c.getAttribute("val")) : null); } } }
    const st = await readStyles(z, theme);
    const ssp = Object.values(wbRels).find(r => /\/sharedStrings$/.test(r.type)), sst = await z.text(ssp ? ssp.target : "xl/sharedStrings.xml");
    const shared = sst ? kids(parseXml(sst), "si").map(si => { let s = ""; for (const n of si.children) { if (n.localName === "t") s += n.textContent; else if (n.localName === "r") for (const q of n.children) if (q.localName === "t") s += q.textContent; } return s; }) : [];
    const pr = kid(wb, "workbookPr"), view = kid(wb, "workbookView");
    const model = { sheets: [], font: st.font, d1904: !!(pr && /^(1|true)$/.test(pr.getAttribute("date1904") || "")), activeTab: view ? +view.getAttribute("activeTab") || 0 : 0 };
    for (const s of kids(wb, "sheet")) {
      const rel = wbRels[rid(s)]; if (!rel || !/\/worksheet$/.test(rel.type)) continue;   /* chart sheets are left out, like Worksheets() in Excel */
      const sh = newSheet(model, s.getAttribute("name")), state = s.getAttribute("state"); sh.vis = state === "veryHidden" ? 2 : state === "hidden" ? 0 : -1;
      const tx = await z.text(rel.target); if (!tx) { model.sheets.push(sh); continue; }
      const doc = parseXml(tx), sRels = await relsOf(z, rel.target);
      const fmt = kid(doc, "sheetFormatPr"); if (fmt) { if (fmt.getAttribute("defaultRowHeight")) sh.defH = +fmt.getAttribute("defaultRowHeight"); if (fmt.getAttribute("defaultColWidth")) sh.defW = Math.round((+fmt.getAttribute("defaultColWidth") * 7 - 5) / 7 * 100) / 100; }
      for (const c of kids(kid(doc, "cols"), "col")) for (let i = +c.getAttribute("min"); i <= Math.min(+c.getAttribute("max"), 16384); i++) { const o = {}; if (c.getAttribute("width") && c.getAttribute("customWidth") !== "0") o.w = Math.round((+c.getAttribute("width") * 7 - 5) / 7 * 100) / 100; else if (c.getAttribute("width")) o.w = Math.round((+c.getAttribute("width") * 7 - 5) / 7 * 100) / 100;
        if (/^(1|true)$/.test(c.getAttribute("hidden") || "")) o.hidden = true; if (+c.getAttribute("outlineLevel")) o.lvl = +c.getAttribute("outlineLevel"); sh.cols.set(i, o); if (i > 1100) break; }
      let lastR = 0;
      for (const row of kids(kid(doc, "sheetData"), "row")) {
        const r = row.getAttribute("r") ? +row.getAttribute("r") : lastR + 1; lastR = r; const ro = {};
        if (row.getAttribute("ht") && /^(1|true)$/.test(row.getAttribute("customHeight") || "")) ro.h = +row.getAttribute("ht"); if (/^(1|true)$/.test(row.getAttribute("hidden") || "")) ro.hidden = true; if (+row.getAttribute("outlineLevel")) ro.lvl = +row.getAttribute("outlineLevel"); if (Object.keys(ro).length) sh.rows.set(r, ro);
        let lastC = 0;
        for (const c of row.children) { if (c.localName !== "c") continue; const ref = c.getAttribute("r"), col = ref ? colNum(ref.replace(/\d+/g, "")) : lastC + 1; lastC = col;
          const t = c.getAttribute("t") || "n", ve = child(c, "v")[0], fe = child(c, "f")[0], s = c.getAttribute("s"); let v = null;
          if (t === "s") v = ve ? shared[+ve.textContent] : null; else if (t === "inlineStr") { const is = child(c, "is")[0]; v = is ? kids(is, "t").filter(q => !q.closest || !q.parentNode || q.parentNode.localName !== "rPh").map(q => q.textContent).join("") : ""; }
          else if (t === "b") v = ve ? ve.textContent === "1" : null; else if (t === "str" || t === "e" || t === "d") v = ve ? ve.textContent : null; else v = ve && ve.textContent !== "" ? +ve.textContent : null;
          const style = s ? st.xf[+s] || null : null; if (v == null && !fe && !style) continue;
          const x = cellAt(sh, r, col, true); x.v = v; x.s = style; if (fe && fe.textContent) x.f = fe.textContent; } }
      for (const m of kids(kid(doc, "mergeCells"), "mergeCell")) sh.merges.push(parseArea(m.getAttribute("ref")));
      const af = kid(doc, "autoFilter"); if (af && af.getAttribute("ref")) sh.filter = parseArea(af.getAttribute("ref"));
      for (const h of kids(kid(doc, "hyperlinks"), "hyperlink")) { const a = parseArea(h.getAttribute("ref")), rr = rid(h) && sRels[rid(h)];
        sh.links.push({ r: a[0], c: a[1], addr: rr ? rr.target.replace(/^file:\/\/\//i, "").replace(/^file:/i, "") : "", sub: h.getAttribute("location") || "", tip: h.getAttribute("tooltip") || "" }); }
      const sv = kid(doc, "sheetView"); if (sv) { if (sv.getAttribute("showGridLines") === "0") sh.grid = false; const pane = child(sv, "pane")[0]; if (pane && /frozen/.test(pane.getAttribute("state") || "")) sh.freeze = { r: +pane.getAttribute("ySplit") || 0, c: +pane.getAttribute("xSplit") || 0 }; }
      const tc = kid(kid(doc, "sheetPr"), "tabColor"); if (tc) sh.tab = colorOf(tc, theme);
      for (const d of kids(kid(doc, "dataValidations"), "dataValidation")) sh.dv.push({ sq: (d.getAttribute("sqref") || "").split(/\s+/).map(q => areaRef(parseArea(q))).join(" "), type: { whole: 1, decimal: 2, list: 3, date: 4, time: 5, textLength: 6, custom: 7 }[d.getAttribute("type")] || 0,
        alert: 1, op: 1, f1: (kid(d, "formula1") || { textContent: "" }).textContent.replace(/^"(.*)"$/, "$1"), f2: (kid(d, "formula2") || { textContent: "" }).textContent, ErrorTitle: d.getAttribute("errorTitle") || "", ErrorMessage: d.getAttribute("error") || "", IgnoreBlank: d.getAttribute("allowBlank") === "1", InCellDropdown: d.getAttribute("showDropDown") !== "1", ShowError: true, ShowInput: true });
      /* pictures: where each sits (the cell it starts in) and its bytes */
      const dr = kid(doc, "drawing"), drel = dr && sRels[rid(dr)];
      if (drel) { const dt = await z.text(drel.target);
        if (dt) { const dd = parseXml(dt), dRels = await relsOf(z, drel.target);
          for (const an of Array.from(dd.documentElement.children)) { if (!/Anchor$/.test(an.localName)) continue; const pic = child(an, "pic")[0]; if (!pic) continue;
            const blip = kid(pic, "blip"), mr = blip && dRels[blip.getAttributeNS(NS_R, "embed") || blip.getAttribute("r:embed")]; if (!mr) continue;
            const bytes = await z.bin(mr.target); if (!bytes) continue;
            const pos = el => { const g = n => +((child(el, n)[0] || {}).textContent || 0); return { c: g("col") + 1, co: g("colOff") / EMU, r: g("row") + 1, ro: g("rowOff") / EMU }; };
            let left, top, w, h; const from = child(an, "from")[0], to = child(an, "to")[0], ext = child(an, "ext")[0], off = kid(an, "off"), xe = kid(kid(pic, "xfrm"), "ext");
            if (from) { const f = pos(from); left = leftOf(sh, f.c) + f.co; top = topOf(sh, f.r) + f.ro; } else if (off) { left = +off.getAttribute("x") / EMU; top = +off.getAttribute("y") / EMU; } else { left = 0; top = 0; }
            if (to) { const t2 = pos(to); w = leftOf(sh, t2.c) + t2.co - left; h = topOf(sh, t2.r) + t2.ro - top; } else if (ext) { w = +ext.getAttribute("cx") / EMU; h = +ext.getAttribute("cy") / EMU; } else if (xe) { w = +xe.getAttribute("cx") / EMU; h = +xe.getAttribute("cy") / EMU; } else { const d = imgSize(bytes); w = d.w * 0.75; h = d.h * 0.75; }
            const d = imgSize(bytes), ext2 = (mr.target.split(".").pop() || d.ext).toLowerCase().replace("jpg", "jpeg"), nv = kid(pic, "cNvPr");
            sh.pics.push({ bytes, ext: ext2, png: await asPng(bytes, ext2), left, top, w, h, lock: true, place: an.getAttribute("editAs") === "oneCell" ? 2 : an.getAttribute("editAs") === "absolute" ? 3 : an.localName === "twoCellAnchor" ? 1 : 2, name: nv ? nv.getAttribute("name") : "Picture " + (sh.pics.length + 1) }); } } }
      model.sheets.push(sh);
    }
    return model;
  }

  /* ================= writing a .xlsx ================= */
  const NF_ID = { "General": 0, "0": 1, "0.00": 2, "#,##0": 3, "#,##0.00": 4, "0%": 9, "0.00%": 10, "0.00E+00": 11, "d-mmm-yy": 15, "d-mmm": 16, "mmm-yy": 17, "h:mm": 20, "h:mm:ss": 21, "@": 49 };
  const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n', NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  function writeBook(book) {
    const sheets = book.sheets.filter(s => !s.dead), files = {}, media = [];
    /* styles: every different look once */
    const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], bords = ["<border><left/><right/><top/><bottom/><diagonal/></border>"], nfs = [], xfs = [], dxfs = [];
    const idx = (arr, s) => { let i = arr.indexOf(s); if (i < 0) { arr.push(s); i = arr.length - 1; } return i; };
    const fontXml = s => "<font>" + (s.b ? "<b/>" : "") + (s.i ? "<i/>" : "") + (s.st ? "<strike/>" : "") + (s.u ? (s.u === 2 ? '<u val="double"/>' : "<u/>") : "") + '<sz val="' + (s.sz || 11) + '"/>' + (s.fc != null ? '<color rgb="' + toArgb(s.fc) + '"/>' : "") + '<name val="' + X(s.fn || book.font) + '"/><family val="2"/></font>';
    idx(fonts, fontXml({}));
    const side = (n, b) => { const st = BSTYLE(b); return st ? "<" + n + ' style="' + st + '">' + (b.c != null ? '<color rgb="' + toArgb(b.c) + '"/>' : '<color indexed="64"/>') + "</" + n + ">" : "<" + n + "/>"; };
    const xfCache = new Map(); xfs.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'); xfCache.set("{}", 0);
    const xfOf = s => { if (!s) return 0; const k = JSON.stringify(s); if (xfCache.has(k)) return xfCache.get(k);
      const fi = idx(fonts, fontXml(s)), fl = s.fill != null ? idx(fills, '<fill><patternFill patternType="solid"><fgColor rgb="' + toArgb(s.fill) + '"/><bgColor indexed="64"/></patternFill></fill>') : 0;
      const bx = s.bl || s.br || s.bt || s.bb ? idx(bords, "<border>" + side("left", s.bl) + side("right", s.br) + side("top", s.bt) + side("bottom", s.bb) + "<diagonal/></border>") : 0;
      let nf = 0; if (s.nf) { if (NF_ID[s.nf] != null) nf = NF_ID[s.nf]; else nf = 164 + idx(nfs, s.nf); }
      const al = (s.h ? ' horizontal="' + s.h + '"' : "") + (s.va ? ' vertical="' + s.va + '"' : "") + (s.wrap ? ' wrapText="1"' : "") + (s.ind ? ' indent="' + s.ind + '"' : "") + (s.rot ? ' textRotation="' + s.rot + '"' : "") + (s.shr ? ' shrinkToFit="1"' : "");
      xfs.push('<xf numFmtId="' + nf + '" fontId="' + fi + '" fillId="' + fl + '" borderId="' + bx + '" xfId="0"' + (nf ? ' applyNumberFormat="1"' : "") + (fi ? ' applyFont="1"' : "") + (fl ? ' applyFill="1"' : "") + (bx ? ' applyBorder="1"' : "") + (al ? ' applyAlignment="1"' : "") + (s.qp ? ' quotePrefix="1"' : "") + (al ? "><alignment" + al + "/></xf>" : "/>"));
      xfCache.set(k, xfs.length - 1); return xfs.length - 1; };
    const defs = [];
    let ctSheets = "", ctDraw = "", wbRels = "", sheetXml = "";
    const active = Math.max(0, sheets.indexOf(book.active && !book.active.dead && book.active.vis === -1 ? book.active : sheets.find(s => s.vis === -1)));
    sheets.forEach((sh, i) => {
      const n = i + 1, q = "'" + sh.name.replace(/'/g, "''") + "'";
      let maxR = 0, maxC = 0; const rows = new Map();
      for (const [k, x] of sh.cells) { const r = Math.floor(k / 32768), c = k % 32768; if (x.v == null && !x.f && !x.s) continue; (rows.get(r) || rows.set(r, []).get(r)).push([c, x]); if (r > maxR) maxR = r; if (c > maxC) maxC = c; }
      for (const r of sh.rows.keys()) if (!rows.has(r)) rows.set(r, []);
      const rowsXml = [...rows.keys()].sort((a, b) => a - b).map(r => { const ro = sh.rows.get(r) || {}, cs = rows.get(r).sort((a, b) => a[0] - b[0]);
        return '<row r="' + r + '"' + (ro.h != null ? ' ht="' + ro.h + '" customHeight="1"' : "") + (ro.hidden ? ' hidden="1"' : "") + (ro.lvl ? ' outlineLevel="' + ro.lvl + '"' : "") + ">" + cs.map(([c, x]) => {
          const ref = A1(r, c), s = xfOf(x.s), sa = s ? ' s="' + s + '"' : "", f = x.f ? "<f>" + X(x.f) + "</f>" : "";
          if (x.v == null) return '<c r="' + ref + '"' + sa + (f ? ">" + f + "</c>" : "/>");
          if (typeof x.v === "number" && isFinite(x.v)) return '<c r="' + ref + '"' + sa + ">" + f + "<v>" + x.v + "</v></c>";
          if (typeof x.v === "boolean") return '<c r="' + ref + '"' + sa + ' t="b">' + f + "<v>" + (x.v ? 1 : 0) + "</v></c>";
          if (f) return '<c r="' + ref + '"' + sa + ' t="str">' + f + "<v>" + X(x.v) + "</v></c>";
          return '<c r="' + ref + '"' + sa + ' t="inlineStr"><is><t xml:space="preserve">' + X(("" + x.v).substring(0, 32767)) + "</t></is></c>"; }).join("") + "</row>"; }).join("");
      /* columns */
      const colsXml = [...sh.cols.keys()].sort((a, b) => a - b).map(c => { const o = sh.cols.get(c), w = o.w != null ? o.w : sh.defW;
        return '<col min="' + c + '" max="' + c + '" width="' + (Math.floor((w * 7 + 5) / 7 * 256) / 256) + '"' + (o.w != null ? ' customWidth="1"' : "") + (o.hidden ? ' hidden="1"' : "") + (o.lvl ? ' outlineLevel="' + o.lvl + '"' : "") + "/>"; }).join("");
      const lvlR = Math.max(0, ...[...sh.rows.values()].map(o => o.lvl || 0)), lvlC = Math.max(0, ...[...sh.cols.values()].map(o => o.lvl || 0));
      const pg = sh.page, fit = pg.Zoom === false || pg.FitToPagesWide != null && pg.Zoom === false;
      const sheetPr = (sh.tab != null ? '<tabColor rgb="' + toArgb(sh.tab) + '"/>' : "") + (!sh.sumBelow || !sh.sumRight ? "<outlinePr" + (!sh.sumBelow ? ' summaryBelow="0"' : "") + (!sh.sumRight ? ' summaryRight="0"' : "") + "/>" : "") + (fit ? '<pageSetUpPr fitToPage="1"/>' : "");
      const fz = sh.freeze; let pane = "", selPane = "";
      if (fz && (fz.r || fz.c)) { const ap = fz.r && fz.c ? "bottomRight" : fz.r ? "bottomLeft" : "topRight"; pane = "<pane" + (fz.c ? ' xSplit="' + fz.c + '"' : "") + (fz.r ? ' ySplit="' + fz.r + '"' : "") + ' topLeftCell="' + A1(fz.r + 1, fz.c + 1) + '" activePane="' + ap + '" state="frozen"/>'; selPane = ' pane="' + ap + '"'; }
      const selRef = A1(sh.sel.r, sh.sel.c);
      let x = XML_HEAD + '<worksheet xmlns="' + NS_MAIN + '" xmlns:r="' + NS_R + '">' + (sheetPr ? "<sheetPr>" + sheetPr + "</sheetPr>" : "") +
        '<dimension ref="' + (maxR && maxC ? "A1:" + A1(maxR, maxC) : "A1") + '"/><sheetViews><sheetView' + (sh.grid ? "" : ' showGridLines="0"') + (i === active ? ' tabSelected="1"' : "") + (sh.zoom && sh.zoom !== 100 ? ' zoomScale="' + sh.zoom + '"' : "") + ' workbookViewId="0">' + pane + "<selection" + selPane + ' activeCell="' + selRef + '" sqref="' + selRef + '"/></sheetView></sheetViews>' +
        '<sheetFormatPr defaultRowHeight="' + sh.defH + '"' + (lvlR ? ' outlineLevelRow="' + lvlR + '"' : "") + (lvlC ? ' outlineLevelCol="' + lvlC + '"' : "") + "/>" + (colsXml ? "<cols>" + colsXml + "</cols>" : "") + "<sheetData>" + rowsXml + "</sheetData>";
      if (sh.filter) { x += '<autoFilter ref="' + areaRef(sh.filter) + '"/>'; defs.push('<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">' + X(q + "!" + absRef(sh.filter)) + "</definedName>"); }
      if (sh.merges.length) x += '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map(m => '<mergeCell ref="' + areaRef(m) + '"/>').join("") + "</mergeCells>";
      let prio = 0; for (const r of sh.cf) { const dx = "<dxf>" + (r.font.b || r.font.i || r.font.c != null || r.font.st ? "<font>" + (r.font.b ? "<b/>" : "") + (r.font.i ? "<i/>" : "") + (r.font.st ? "<strike/>" : "") + (r.font.c != null ? '<color rgb="' + toArgb(r.font.c) + '"/>' : "") + "</font>" : "") + (r.fill != null ? '<fill><patternFill><bgColor rgb="' + toArgb(r.fill) + '"/></patternFill></fill>' : "") + "</dxf>";
        const di = idx(dxfs, dx), ops = ["between", "between", "notBetween", "equal", "notEqual", "greaterThan", "lessThan", "greaterThanOrEqual", "lessThanOrEqual"];
        x += '<conditionalFormatting sqref="' + r.sq + '"><cfRule type="' + (r.type === 2 ? "expression" : "cellIs") + '" dxfId="' + di + '" priority="' + (++prio) + '"' + (r.stop ? ' stopIfTrue="1"' : "") + (r.type !== 2 ? ' operator="' + (ops[r.op] || "equal") + '"' : "") + "><formula>" + X(r.f1) + "</formula>" + (r.f2 && r.type !== 2 && r.op <= 2 ? "<formula>" + X(r.f2) + "</formula>" : "") + "</cfRule></conditionalFormatting>"; }
      if (sh.dv.length) x += '<dataValidations count="' + sh.dv.length + '">' + sh.dv.map(d => { const tp = ["none", "whole", "decimal", "list", "date", "time", "textLength", "custom"][d.type] || "none", ops = ["between", "between", "notBetween", "equal", "notEqual", "greaterThan", "lessThan", "greaterThanOrEqual", "lessThanOrEqual"];
        const f1 = tp === "list" ? (/^=/.test(d.f1) ? d.f1.substring(1) : '"' + d.f1.replace(/"/g, '""') + '"') : d.f1.replace(/^=/, "");
        return '<dataValidation type="' + tp + '"' + (d.alert === 2 ? ' errorStyle="warning"' : d.alert === 3 ? ' errorStyle="information"' : "") + (tp !== "list" && tp !== "custom" && d.op !== 1 ? ' operator="' + ops[d.op] + '"' : "") + (d.IgnoreBlank ? ' allowBlank="1"' : "") + (d.InCellDropdown === false ? ' showDropDown="1"' : "") + (d.ShowInput !== false ? ' showInputMessage="1"' : "") + (d.ShowError !== false ? ' showErrorMessage="1"' : "") +
          (d.ErrorTitle ? ' errorTitle="' + X(d.ErrorTitle) + '"' : "") + (d.ErrorMessage ? ' error="' + X(d.ErrorMessage) + '"' : "") + (d.InputTitle ? ' promptTitle="' + X(d.InputTitle) + '"' : "") + (d.InputMessage ? ' prompt="' + X(d.InputMessage) + '"' : "") + ' sqref="' + d.sq + '"><formula1>' + X(f1) + "</formula1>" + (d.f2 ? "<formula2>" + X(d.f2.replace(/^=/, "")) + "</formula2>" : "") + "</dataValidation>"; }).join("") + "</dataValidations>";
      const sRels = []; let rn = 0;
      if (sh.links.length) x += "<hyperlinks>" + sh.links.map(l => { let a = ""; if (l.addr) { rn++; const t = /^[a-z][a-z0-9+.-]*:/i.test(l.addr) && !/^[a-z]:\\/i.test(l.addr) ? l.addr : "file:///" + l.addr; sRels.push('<Relationship Id="rId' + rn + '" Type="' + NS_R + '/hyperlink" Target="' + X(t) + '" TargetMode="External"/>'); a = ' r:id="rId' + rn + '"'; }
        return '<hyperlink ref="' + A1(l.r, l.c) + '"' + a + (l.sub ? ' location="' + X(l.sub) + '"' : "") + (l.tip ? ' tooltip="' + X(l.tip) + '"' : "") + "/>"; }).join("") + "</hyperlinks>";
      x += '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>';
      if (pg.Orientation != null || fit || pg.PaperSize != null) x += "<pageSetup" + (pg.PaperSize ? ' paperSize="' + (+pg.PaperSize) + '"' : "") + (fit ? ' fitToWidth="' + (pg.FitToPagesWide === false ? 0 : +pg.FitToPagesWide || 1) + '" fitToHeight="' + (pg.FitToPagesTall === false || pg.FitToPagesTall == null ? 0 : +pg.FitToPagesTall) + '"' : "") + (pg.Orientation != null ? ' orientation="' + (+pg.Orientation === 2 ? "landscape" : "portrait") + '"' : "") + "/>";
      const pt = [pg.PrintTitleColumns, pg.PrintTitleRows].filter(v => v).map(v => q + "!" + ("" + v).replace(/^.*!/, "")); if (pt.length) defs.push('<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">' + X(pt.join(",")) + "</definedName>");
      /* pictures: anchored to the cells they sit on (Placement 1 = move and size with the cells) */
      if (sh.pics.length) { rn++; sRels.push('<Relationship Id="rId' + rn + '" Type="' + NS_R + '/drawing" Target="../drawings/drawing' + n + '.xml"/>'); x += '<drawing r:id="rId' + rn + '"/>'; ctDraw += '<Override PartName="/xl/drawings/drawing' + n + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>';
        const dRels = []; let dx = XML_HEAD + '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">';
        sh.pics.forEach((p, k) => { media.push(p); const mi = media.length, ext = p.ext === "jpg" ? "jpeg" : p.ext; files["xl/media/image" + mi + "." + ext] = p.bytes; dRels.push('<Relationship Id="rId' + (k + 1) + '" Type="' + NS_R + '/image" Target="../media/image' + mi + "." + ext + '"/>');
          const f = { c: at(sh, p.left, false), r: at(sh, p.top, true) }, t = { c: at(sh, p.left + p.w, false), r: at(sh, p.top + p.h, true) }, E = v => Math.round(v * EMU);
          const mark = (tag, o) => "<xdr:" + tag + "><xdr:col>" + (o.c.i - 1) + "</xdr:col><xdr:colOff>" + E(o.c.off) + "</xdr:colOff><xdr:row>" + (o.r.i - 1) + "</xdr:row><xdr:rowOff>" + E(o.r.off) + "</xdr:rowOff></xdr:" + tag + ">";
          dx += '<xdr:twoCellAnchor editAs="' + (p.place === 1 ? "twoCell" : p.place === 3 ? "absolute" : "oneCell") + '">' + mark("from", f) + mark("to", t) + '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (k + 2) + '" name="' + X(p.name) + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
            '<xdr:blipFill><a:blip xmlns:r="' + NS_R + '" r:embed="rId' + (k + 1) + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="' + E(p.left) + '" y="' + E(p.top) + '"/><a:ext cx="' + E(p.w) + '" cy="' + E(p.h) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor>'; });
        files["xl/drawings/drawing" + n + ".xml"] = dx + "</xdr:wsDr>";
        files["xl/drawings/_rels/drawing" + n + ".xml.rels"] = XML_HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + dRels.join("") + "</Relationships>"; }
      files["xl/worksheets/sheet" + n + ".xml"] = x + "</worksheet>";
      if (sRels.length) files["xl/worksheets/_rels/sheet" + n + ".xml.rels"] = XML_HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sRels.join("") + "</Relationships>";
      ctSheets += '<Override PartName="/xl/worksheets/sheet' + n + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      wbRels += '<Relationship Id="rId' + n + '" Type="' + NS_R + '/worksheet" Target="worksheets/sheet' + n + '.xml"/>';
      sheetXml += '<sheet name="' + X(sh.name) + '" sheetId="' + n + '"' + (sh.vis === 0 ? ' state="hidden"' : sh.vis === 2 ? ' state="veryHidden"' : "") + ' r:id="rId' + n + '"/>';
    });
    const exts = {}; for (const p of media) exts[p.ext === "jpg" ? "jpeg" : p.ext] = 1;
    files["[Content_Types].xml"] = XML_HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      Object.keys(exts).map(e => '<Default Extension="' + e + '" ContentType="' + (MIME[e] || "application/octet-stream") + '"/>').join("") +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + ctSheets + ctDraw + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>';
    files["_rels/.rels"] = XML_HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + NS_R + '/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="' + NS_R + '/extended-properties" Target="docProps/app.xml"/></Relationships>';
    const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    files["docProps/core.xml"] = XML_HEAD + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>Lew\'s Toolbox</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + "</dcterms:modified></cp:coreProperties>";
    files["docProps/app.xml"] = XML_HEAD + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>';
    files["xl/workbook.xml"] = XML_HEAD + '<workbook xmlns="' + NS_MAIN + '" xmlns:r="' + NS_R + '"><workbookPr/><bookViews><workbookView activeTab="' + active + '"/></bookViews><sheets>' + sheetXml + "</sheets>" + (defs.length ? "<definedNames>" + defs.join("") + "</definedNames>" : "") + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
    files["xl/_rels/workbook.xml.rels"] = XML_HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + wbRels + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + NS_R + '/styles" Target="styles.xml"/></Relationships>';
    files["xl/styles.xml"] = XML_HEAD + '<styleSheet xmlns="' + NS_MAIN + '">' + (nfs.length ? '<numFmts count="' + nfs.length + '">' + nfs.map((f, i) => '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + X(f) + '"/>').join("") + "</numFmts>" : "") +
      '<fonts count="' + fonts.length + '">' + fonts.join("") + '</fonts><fills count="' + fills.length + '">' + fills.join("") + '</fills><borders count="' + bords.length + '">' + bords.join("") + "</borders>" +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.join("") + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '<dxfs count="' + dxfs.length + '">' + dxfs.join("") + "</dxfs></styleSheet>";
    return zip(files);
  }
  /* a zip with the parts stored as they are (no packing: Excel opens it the same) */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let off = 0; const d = new Date(), dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const name in files) { const nb = enc.encode(name), data = typeof files[name] === "string" ? enc.encode(files[name]) : files[name], crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, dosT, true); h.setUint16(12, dosD, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
      parts.push(new Uint8Array(h.buffer), nb, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, dosT, true); c.setUint16(14, dosD, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length; }
    const csz = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)), n = Object.keys(files).length;
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, csz, true); e.setUint32(16, off, true);
    const all = [...parts, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
  }

  W.__ltXl = { app, readBook, writeBook, newBook, liveBook, snap, imgSize, isDateFmt, MISSING, OLD_MSG, parseArea, colName };
})();
