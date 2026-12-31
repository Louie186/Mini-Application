/* Lew's Toolbox - unit layouts from DXF files (2026.12.121). Only reads text; no Revit or AutoCAD needed. Works in the HTA and in Edge.
   X.read(text)            -> { why } or { seg, poly, txt, lay: { name: how many }, u: unit code }      everything drawn in model space, blocks opened up
   X.kind(layer)           -> "w" walls, "d" doors, "g" windows, "r" rooms, "f" fittings, "" left out
   X.make(d, kindOf, unit) -> a layout: { w, h, W, D, G, F, R, fr, u, sure } in whole millimetres, x to the right, y up
        W = "x1 y1 x2 y2 thickness ..." (middle of the wall), D G F = "x1 y1 x2 y2 ...", R = [{ n: name, x, y, a: m2, p: "x y x y ..." }], fr = window side: 0 below, 1 right, 2 above, 3 left
   X.svg(ly, flip, px)     -> a picture;  X.put(ly, flip) -> the same in metres round the middle, window side towards +z, for the 3D page */
(function (L) {
  var X = L.DXF = {}, MM = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000, 14: 100 };
  X.UNITS = [[4, "millimetres"], [5, "centimetres"], [6, "metres"], [1, "inches"], [2, "feet"]];
  X.KINDS = [["", "Leave out"], ["w", "Walls"], ["d", "Doors"], ["g", "Windows"], ["r", "Rooms"], ["f", "Fittings"]];

  X.kind = function (n) { n = ("" + n).toUpperCase();
    if (/IDEN|ANNO|DIMS?\b|TEXT|NOTE|GRID|SYMB|PATT|HATCH|TTLB|TITLE|VPRT|VIEWP|DEMO|LEVL|ELEV|SECT|CLNG|CEIL|LITE|LIGHT/.test(n)) return "";
    if (/DOOR/.test(n)) return "d"; if (/GLAZ|WINDOW|(^|[^A-Z])WIN([^A-Z]|$)|CURTAIN|CWMG|MULL/.test(n)) return "g"; if (/WALL|PARTITION|PRTN|COLS|COLUMN/.test(n)) return "w";
    if (/FURN|CASE|FIXT|PFIX|SANR|SANIT|PLUMB|EQPM|APPL|MILLW|JOINERY|KITCHEN/.test(n)) return "f"; if (/AREA|ROOM|SPACE/.test(n)) return "r"; return ""; };

  /* ---------- reading ---------- */
  function num(e, c, d) { for (var i = 0; i < e.c.length; i++) if (e.c[i] === c) { var v = parseFloat(e.v[i]); return isFinite(v) ? v : d; } return d; }
  function str(e, c) { for (var i = 0; i < e.c.length; i++) if (e.c[i] === c) return e.v[i]; return ""; }
  function mul(m, n) { return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; }
  function pt(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  function clean(s) { return L.trim(("" + s).replace(/\\U\+([0-9A-Fa-f]{4})/g, function (a, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/%%[uoUO]/g, "").replace(/%%[dD]/g, "\u00b0").replace(/\\[HhWwTtQqCcFfAa][^;\\{}]*;/g, "").replace(/\\p[^;]*;/g, "").replace(/\\S([^;]*);/g, "$1").replace(/\\~/g, " ").replace(/\\[LlOoKk]/g, "").replace(/[{}]/g, "").replace(/\\P|\^J/g, "\n")); }

  X.read = function (text) {
    if (/^AutoCAD Binary DXF/.test(text)) return { why: "This is a binary DXF. Save it as an ordinary (ASCII) DXF" };
    if (!/^\s*(999|0)\s*\r?\n/.test(text) || text.indexOf("SECTION") < 0) return { why: "This is not a DXF file the toolbox can read" };
    var a = text.split("\n"), n = a.length, i = 0, sec = "", E = [], blk = {}, B = null, cur = null, own = null, off = {}, u = 0, hv = "", c, v; text = null;
    for (; i + 1 < n; i += 2) {
      c = parseInt(a[i], 10); v = a[i + 1]; if (v.charAt(v.length - 1) == "\r") v = v.substring(0, v.length - 1); if (c !== c) return { why: "This DXF is damaged near line " + (i + 1) };
      if (c === 0) { v = L.trim(v); cur = null;
        if (v == "SECTION") { sec = ""; continue; } if (v == "ENDSEC" || v == "EOF") { sec = "-"; B = null; continue; }
        if (sec == "BLOCKS" && v == "BLOCK") { B = { t: v, c: [], v: [], e: [] }; cur = B; own = null; continue; }
        if (sec == "BLOCKS" && v == "ENDBLK") { if (B) blk[str(B, 2).toUpperCase()] = B; B = null; continue; }
        if (sec == "TABLES" && v == "LAYER") { cur = { t: v, c: [], v: [] }; E.push(cur); continue; }
        if (sec == "ENTITIES" || (sec == "BLOCKS" && B)) { cur = { t: v, c: [], v: [], s: null }; if ((v == "VERTEX" || v == "ATTRIB") && own) { (own.s = own.s || []).push(cur); continue; } if (v == "SEQEND") { own = null; continue; } own = v == "POLYLINE" || v == "INSERT" ? cur : null; (B ? B.e : E).push(cur); }
        continue; }
      if (c === 2 && sec === "") { sec = L.trim(v); continue; }
      if (sec == "HEADER") { if (c === 9) hv = L.trim(v); else if (hv == "$INSUNITS" && c === 70) u = parseInt(v, 10) || 0; continue; }
      if (cur) { cur.c.push(c); cur.v.push(v); }
    }
    var o = { seg: [], poly: [], txt: [], lay: {}, u: u, cut: false }, MAX = 150000;
    for (i = 0; i < E.length; i++) if (E[i].t == "LAYER" && (num(E[i], 62, 7) < 0 || num(E[i], 70, 0) & 1)) off[str(E[i], 2).toUpperCase()] = 1;
    function count(l) { o.lay[l] = (o.lay[l] || 0) + 1; }
    function seg(l, p, q, arc) { if (o.seg.length >= MAX) { o.cut = true; return; } if (p[0] === q[0] && p[1] === q[1]) return; if (!isFinite(p[0] + p[1] + q[0] + q[1])) return; o.seg.push([p[0], p[1], q[0], q[1], l, arc ? 1 : 0]); count(l); }
    function arc(l, m, x, y, r, a0, a1, ry) { var k = Math.max(3, Math.ceil(Math.abs(a1 - a0) / 0.3)), p = null, q, j, t; for (j = 0; j <= k; j++) { t = a0 + (a1 - a0) * j / k; q = pt(m, x + r * Math.cos(t), y + (ry || r) * Math.sin(t)); if (p) seg(l, p, q, true); p = q; } }
    function pline(l, m, P, closed) { var j, q = [], N = P.length, p, z, b; for (j = 0; j < N; j++) q.push(pt(m, P[j][0], P[j][1])); for (j = 0; j < (closed ? N : N - 1); j++) { p = P[j]; z = P[(j + 1) % N]; b = p[2];
        if (!b) seg(l, q[j], q[(j + 1) % N]); else { var dx = z[0] - p[0], dy = z[1] - p[1], h = (1 - b * b) / (4 * b), cx = (p[0] + z[0]) / 2 - dy * h, cy = (p[1] + z[1]) / 2 + dx * h, r = Math.sqrt((p[0] - cx) * (p[0] - cx) + (p[1] - cy) * (p[1] - cy)), a0 = Math.atan2(p[1] - cy, p[0] - cx); arc(l, m, cx, cy, r, a0, a0 + 4 * Math.atan(b)); } }
      if (N > 2 && !closed && Math.abs(q[0][0] - q[N - 1][0]) + Math.abs(q[0][1] - q[N - 1][1]) < 1e-6) { closed = true; q.pop(); } if (closed && q.length > 2) o.poly.push({ l: l, p: q }); }
    function walk(list, m, up, deep) { for (var i = 0; i < list.length; i++) { var e = list[i], t = e.t, l = str(e, 8) || "0", M = m, j, k, P, x, y; if (t == "LAYER" || num(e, 67, 0) === 1 || num(e, 60, 0) === 1) continue; if (off[l.toUpperCase()]) continue; if (l === "0" && up) l = up;
        if (num(e, 230, 1) < 0 && !/^(LINE|ELLIPSE|SPLINE|MTEXT)$/.test(t)) M = mul(m, [-1, 0, 0, 1, 0, 0]);
        x = num(e, 10, 0); y = num(e, 20, 0);
        if (t == "LINE") seg(l, pt(M, x, y), pt(M, num(e, 11, 0), num(e, 21, 0)));
        else if (t == "LWPOLYLINE") { P = []; for (j = 0; j < e.c.length; j++) { if (e.c[j] === 10) P.push([+e.v[j], 0, 0]); else if (e.c[j] === 20 && P.length) P[P.length - 1][1] = +e.v[j]; else if (e.c[j] === 42 && P.length) P[P.length - 1][2] = +e.v[j]; } pline(l, M, P, (num(e, 70, 0) & 1) === 1); }
        else if (t == "POLYLINE") { if (num(e, 70, 0) & 80) continue; P = []; for (j = 0; e.s && j < e.s.length; j++) if (!(num(e.s[j], 70, 0) & 16)) P.push([num(e.s[j], 10, 0), num(e.s[j], 20, 0), num(e.s[j], 42, 0)]); pline(l, M, P, (num(e, 70, 0) & 1) === 1); }
        else if (t == "ARC") { j = num(e, 50, 0) * Math.PI / 180; k = num(e, 51, 360) * Math.PI / 180; if (k <= j) k += 2 * Math.PI; arc(l, M, x, y, num(e, 40, 0), j, k); }
        else if (t == "CIRCLE") arc(l, M, x, y, num(e, 40, 0), 0, 2 * Math.PI);
        else if (t == "ELLIPSE") { var ax = num(e, 11, 1), ay = num(e, 21, 0), r = Math.sqrt(ax * ax + ay * ay) || 1, a0 = num(e, 41, 0), a1 = num(e, 42, 2 * Math.PI); if (a1 <= a0) a1 += 2 * Math.PI; if (num(e, 230, 1) < 0) { j = a0; a0 = -a1; a1 = -j; } arc(l, mul(M, [ax / r, ay / r, -ay / r, ax / r, x, y]), 0, 0, r, a0, a1, r * num(e, 40, 1)); }
        else if (t == "SPLINE") { var f = [], g = []; for (j = 0; j < e.c.length; j++) { if (e.c[j] === 11) f.push([+e.v[j], 0, 0]); else if (e.c[j] === 21 && f.length) f[f.length - 1][1] = +e.v[j]; else if (e.c[j] === 10) g.push([+e.v[j], 0, 0]); else if (e.c[j] === 20 && g.length) g[g.length - 1][1] = +e.v[j]; } pline(l, M, f.length > 1 ? f : g, false); }
        else if (t == "TEXT" || t == "MTEXT" || t == "ATTRIB") text1(e, l, M);
        else if (t == "INSERT") { var bk = blk[str(e, 2).toUpperCase()]; for (j = 0; e.s && j < e.s.length; j++) if (!(num(e.s[j], 70, 0) & 1)) text1(e.s[j], str(e.s[j], 8) || l, M); if (!bk || deep > 8) continue;
          var ro = num(e, 50, 0) * Math.PI / 180, sx = num(e, 41, 1), sy = num(e, 42, 1), nc = Math.min(200, Math.max(1, num(e, 70, 1))), nr = Math.min(200, Math.max(1, num(e, 71, 1))), co = Math.cos(ro), si = Math.sin(ro), bx = num(bk, 10, 0), by = num(bk, 20, 0);
          for (j = 0; j < nc; j++) for (k = 0; k < nr; k++) walk(bk.e, mul(mul(M, [co, si, -si, co, x, y]), [sx, 0, 0, sy, j * num(e, 44, 0) - sx * bx, k * num(e, 45, 0) - sy * by]), l, deep + 1); } } }
    function text1(e, l, M) { var s = "", j; if (off[l.toUpperCase()]) return; for (j = 0; j < e.c.length; j++) if (e.c[j] === 3) s += e.v[j]; s = clean(s + str(e, 1)); if (!s) return; var al = e.t != "MTEXT" && (num(e, 72, 0) || num(e, 73, 0)), h = num(e, 40, 1), p = pt(M, al ? num(e, 11, 0) : num(e, 10, 0), al ? num(e, 21, 0) : num(e, 20, 0)), sc = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1, a = s.split("\n");
      for (j = 0; j < a.length; j++) if (L.trim(a[j])) { o.txt.push({ l: l, x: p[0], y: p[1] - j * h * 1.6 * sc, h: h * sc, s: L.trim(a[j]) }); } }
    walk(E, [1, 0, 0, 1, 0, 0], "", 0);
    if (!o.seg.length) o.why = "Nothing is drawn in it (a sheet instead of a view?)";
    return o; };

  /* ---------- a layout ---------- */
  function area(p) { var s = 0, i, q; for (i = 0; i < p.length; i++) { q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(s) / 2; }
  function inside(p, x, y) { var r = false, i, j; for (i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) != (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }
  function mid(p) { var A = 0, x = 0, y = 0, i, q, c; for (i = 0; i < p.length; i++) { q = p[(i + 1) % p.length]; c = p[i][0] * q[1] - q[0] * p[i][1]; A += c; x += (p[i][0] + q[0]) * c; y += (p[i][1] + q[1]) * c; } if (Math.abs(A) < 1e-6) return p[0]; x /= 3 * A; y /= 3 * A; if (inside(p, x, y)) return [x, y];
    /* an L-shaped room: the middle of its widest strip at a few heights */ var y0 = 1e99, y1 = -1e99, best = [0, x, y], j; for (i = 0; i < p.length; i++) { y0 = Math.min(y0, p[i][1]); y1 = Math.max(y1, p[i][1]); } for (j = 1; j < 10; j++) { var yy = y0 + (y1 - y0) * (j / 10 + 0.003), xs = []; for (i = 0; i < p.length; i++) { q = p[(i + 1) % p.length]; if ((p[i][1] > yy) != (q[1] > yy)) xs.push(p[i][0] + (yy - p[i][1]) * (q[0] - p[i][0]) / (q[1] - p[i][1])); } xs.sort(function (a, b) { return a - b; }); for (i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > best[0]) best = [xs[i + 1] - xs[i], (xs[i] + xs[i + 1]) / 2, yy]; } return [best[1], best[2]]; }
  /* the two faces of a wall -> one solid piece: every line looks for the nearest line running along it, 40 to 500 mm away */
  function solids(S) { var o = [], seen = {}, i, j, n = Math.min(S.length, 6000), T = []; for (i = 0; i < n; i++) { var s = S[i], dx = s[2] - s[0], dy = s[3] - s[1], len = Math.sqrt(dx * dx + dy * dy); if (len < 15) continue; dx /= len; dy /= len; if (dx < -1e-4 || (Math.abs(dx) <= 1e-4 && dy < 0)) { dx = -dx; dy = -dy; } T.push({ dx: dx, dy: dy, len: len, a: Math.atan2(dy, dx), s: s }); }
    T.sort(function (a, b) { return a.a - b.a; }); n = T.length;
    for (i = 0; i < n; i++) { var A = T[i], p0 = A.s[0] * A.dx + A.s[1] * A.dy, p1 = A.s[2] * A.dx + A.s[3] * A.dy, of = -A.s[0] * A.dy + A.s[1] * A.dx, lo = Math.min(p0, p1), hi = Math.max(p0, p1), C = [], k, st, z;
      for (st = -1; st < 2; st += 2) for (j = i + st, k = 0; k < n; k++, j += st) { if (j < 0 || j >= n) break; if (Math.abs(T[j].a - A.a) > 0.012) break; var b = T[j].s, d = (-(b[0] + b[2]) / 2 * A.dy + (b[1] + b[3]) / 2 * A.dx) - of; if (Math.abs(d) < 40 || Math.abs(d) > 500) continue; var q0 = b[0] * A.dx + b[1] * A.dy, q1 = b[2] * A.dx + b[3] * A.dy, l1 = Math.max(lo, Math.min(q0, q1)), h1 = Math.min(hi, Math.max(q0, q1)); if (h1 - l1 > 20) C.push([Math.abs(d), d, l1, h1]); }
      C.sort(function (a, b) { return a[0] - b[0]; }); var free = [[lo, hi]], got = 0;
      for (j = 0; j < C.length && free.length; j++) { var nf = []; for (k = 0; k < free.length; k++) { var f = free[k], x0 = Math.max(f[0], C[j][2]), x1 = Math.min(f[1], C[j][3]); if (x1 - x0 <= 20) { nf.push(f); continue; } if (x0 - f[0] > 20) nf.push([f[0], x0]); if (f[1] - x1 > 20) nf.push([x1, f[1]]); got += x1 - x0; var om = of + C[j][1] / 2; add(A, x0, x1, om, C[j][0]); } free = nf; }
      if (got < A.len * 0.02 && A.len > 520) add(A, lo, hi, of, 50); }   /* a wall drawn as one line */
    function add(A, x0, x1, om, t) { var r = [x0 * A.dx - om * A.dy, x0 * A.dy + om * A.dx, x1 * A.dx - om * A.dy, x1 * A.dy + om * A.dx, t], z = [], i; for (i = 0; i < 5; i++) { r[i] = Math.round(r[i]); z.push(Math.round(r[i] / 6)); } z = z.join(); if (!seen[z]) { seen[z] = 1; o.push(r); } }
    /* corners: a piece that stops at the face of another one goes on into it */
    var P = o.length < 1500 ? o.length : 0, E = []; for (i = 0; i < P; i++) for (j = 0; j < 2; j++) { var r = o[i], ex = r[j * 2], ey = r[j * 2 + 1], ux = ex - r[2 - j * 2], uy = ey - r[3 - j * 2], ul = Math.sqrt(ux * ux + uy * uy) || 1, g = 0; ux /= ul; uy /= ul;
      for (k = 0; k < P; k++) { var w = o[k], wx = w[2] - w[0], wy = w[3] - w[1], wl = wx * wx + wy * wy; if (k == i || !wl || Math.abs(ux * wy - uy * wx) < 0.2 * Math.sqrt(wl)) continue; var tt = Math.max(0, Math.min(1, ((ex - w[0]) * wx + (ey - w[1]) * wy) / wl)), ds = Math.sqrt(Math.pow(ex - w[0] - tt * wx, 2) + Math.pow(ey - w[1] - tt * wy, 2)); if (ds <= Math.sqrt(w[4] * w[4] + r[4] * r[4]) / 2 + 15) { wl = Math.sqrt(wl); var un = (ux * wy - uy * wx) / wl, sd = ((ex - w[0]) * wy - (ey - w[1]) * wx) / wl; if (un < 0) { un = -un; sd = -sd; } g = Math.max(g, Math.min(w[4] * 1.5, (w[4] / 2 - sd) / un)); } } if (g > 1) E.push([r, j, ux * g, uy * g]); }
    for (i = 0; i < E.length; i++) { E[i][0][E[i][1] * 2] = Math.round(E[i][0][E[i][1] * 2] + E[i][2]); E[i][0][E[i][1] * 2 + 1] = Math.round(E[i][0][E[i][1] * 2 + 1] + E[i][3]); }
    return o; }

  X.make = function (d, kindOf, unit) {
    var S = { w: [], d: [], g: [], f: [] }, i, j, k, K = {}, s, P = [], x0 = 1e99, y0 = 1e99, x1 = -1e99, y1 = -1e99; function kd(l) { return K.hasOwnProperty(l) ? K[l] : (K[l] = kindOf(l)); }
    for (i = 0; i < d.seg.length; i++) { s = d.seg[i]; k = kd(s[4]); if (!S[k]) continue; S[k].push(s); if (k == "w" || k == "g") { x0 = Math.min(x0, s[0], s[2]); x1 = Math.max(x1, s[0], s[2]); y0 = Math.min(y0, s[1], s[3]); y1 = Math.max(y1, s[1], s[3]); } }
    if (!S.w.length) return { none: true, W: "", D: "", G: "", F: "", R: [], w: 0, h: 0 };
    /* how big is one drawing unit: what the file says, unless the unit would be smaller than 2.5 m or bigger than 90 m */
    var big = Math.max(x1 - x0, y1 - y0), u = unit || d.u, sure = !!unit, fits = function (c) { return MM[c] && big * MM[c] >= 2500 && big * MM[c] <= 90000; }; if (!unit) { if (fits(u)) sure = true; else { var tr = [4, 6, 5, 2, 1]; u = 0; for (i = 0; i < 5 && !u; i++) if (fits(tr[i])) u = tr[i]; if (!u) u = MM[d.u] ? d.u : 4; } }
    var m = MM[u] || 1, lim = function (a, n) { var o = [], q, r; for (var i = 0; i < a.length && o.length < n; i++) { q = a[i]; r = [Math.round((q[0] - x0) * m), Math.round((q[1] - y0) * m), Math.round((q[2] - x0) * m), Math.round((q[3] - y0) * m)]; if (r[0] == r[2] && r[1] == r[3]) continue; o.push(r); } return o; }, flat = function (a) { var o = []; for (var i = 0; i < a.length; i++) o.push(a[i].join(" ")); return o.join(" "); };
    var w = Math.round((x1 - x0) * m), h = Math.round((y1 - y0) * m), ws = []; for (i = 0; i < S.w.length; i++) { s = S.w[i]; ws.push([(s[0] - x0) * m, (s[1] - y0) * m, (s[2] - x0) * m, (s[3] - y0) * m]); }
    var near = function (a) { var o = []; for (var i = 0; i < a.length; i++) { var q = a[i]; if (Math.max(q[0], q[2]) > -1500 && Math.min(q[0], q[2]) < w + 1500 && Math.max(q[1], q[3]) > -1500 && Math.min(q[1], q[3]) < h + 1500) o.push(q); } return o; };
    var o = { w: w, h: h, u: u, sure: sure, W: flat(solids(ws)), D: flat(near(lim(S.d, 1500))), F: flat(near(lim(S.f, 2500))), R: [] }, G = lim(S.g, 1500); o.G = flat(G);
    /* window side: where most glass sits on the outline */
    var sd = [0, 0, 0, 0], e = 700; for (i = 0; i < G.length; i++) { s = G[i]; var lx = Math.abs(s[2] - s[0]), ly = Math.abs(s[3] - s[1]); if (lx > ly * 3) { if (Math.max(s[1], s[3]) < e) sd[0] += lx; else if (Math.min(s[1], s[3]) > h - e) sd[2] += lx; } else if (ly > lx * 3) { if (Math.min(s[0], s[2]) > w - e) sd[1] += ly; else if (Math.max(s[0], s[2]) < e) sd[3] += ly; } } o.fr = 0; for (i = 1; i < 4; i++) if (sd[i] > sd[o.fr]) o.fr = i; o.frs = sd[o.fr] > 0;
    /* rooms: closed outlines on the room layers, then the names written inside */
    for (i = 0; i < d.poly.length; i++) if (kd(d.poly[i].l) == "r") { var q = []; for (j = 0; j < d.poly[i].p.length; j++) q.push([(d.poly[i].p[j][0] - x0) * m, (d.poly[i].p[j][1] - y0) * m]); var a = area(q) / 1e6; if (a > 0.5) P.push({ p: q, a: a, c: mid(q), t: [] }); }
    P.sort(function (a, b) { return a.a - b.a; }); for (i = P.length - 1; i >= 0; i--) { var ins = 0, sum = 0; for (j = 0; j < i; j++) if (Math.abs(P[i].a - P[j].a) < 0.01 && Math.abs(P[i].c[0] - P[j].c[0]) + Math.abs(P[i].c[1] - P[j].c[1]) < 20) { ins = 9; sum = 1e9; } else if (inside(P[i].p, P[j].c[0], P[j].c[1])) { ins++; sum += P[j].a; } if (ins && sum > P[i].a * 0.6) P.splice(i, 1); }   /* the same twice, or the outline of the whole unit */
    var T = [], tag = false, roomy = function (l) { return kd(l) == "r" || /AREA|ROOM|SPACE/i.test(l); }; for (i = 0; i < d.txt.length; i++) if (roomy(d.txt[i].l)) tag = true;
    for (i = 0; i < d.txt.length; i++) { var t = d.txt[i], n = t.s; if (tag ? !roomy(t.l) : /DIM|GRID|DOOR|WALL|GLAZ|TTLB|TITLE|LEVL|SECT|ELEV/i.test(t.l)) continue; if (!/[A-Za-z\u00c0-\uffff]{2}/.test(n) || /^\W*[\d.,]+\s*(m|m2|m\u00b2|sqm|sq\.?\s*m|sf|ft2|mm)?\.?$/i.test(n) || /^(AREA|CH|FFL|SSL|UP|DN)\b[\s:=.+\-\d]*/i.test(n) && !/^AREA [A-Z]/i.test(n) || n.length > 40) continue; T.push({ x: (t.x - x0) * m, y: (t.y - y0) * m, h: t.h * m, s: n }); }
    if (P.length) { for (i = 0; i < T.length; i++) for (j = 0; j < P.length; j++) if (inside(P[j].p, T[i].x, T[i].y)) { P[j].t.push(T[i]); break; } }
    else { T.sort(function (a, b) { return b.y - a.y; }); for (i = 0; i < T.length; i++) { for (j = 0; j < P.length; j++) { k = P[j].t[P[j].t.length - 1]; if (Math.abs(k.x - T[i].x) < T[i].h * 6 && k.y - T[i].y < T[i].h * 2.2) break; } if (T[i].x < 0 || T[i].x > w || T[i].y < 0 || T[i].y > h) continue; if (P[j]) P[j].t.push(T[i]); else P.push({ p: [], a: 0, c: [T[i].x, T[i].y], t: [T[i]] }); } }
    for (i = 0; i < P.length && o.R.length < 60; i++) { P[i].t.sort(function (a, b) { return b.y - a.y; }); var nm = []; for (j = 0; j < P[i].t.length && nm.length < 2; j++) if (!nm.length || (P[i].t[j - 1].y - P[i].t[j].y < P[i].t[j].h * 2.2 && nm[0] != P[i].t[j].s)) nm.push(P[i].t[j].s); var pp = []; for (j = 0; j < P[i].p.length; j++) pp.push(Math.round(P[i].p[j][0]) + " " + Math.round(P[i].p[j][1])); o.R.push({ n: nm.join(" "), x: Math.round(P[i].c[0]), y: Math.round(P[i].c[1]), a: Math.round(P[i].a * 10) / 10, p: pp.join(" ") }); }
    return o; };

  /* wet, bed, living ...: only for the colour of the floor */
  X.room = function (n) { n = ("" + n).toUpperCase(); return /BATH|TOILET|\bWC\b|POWDER|SHOWER|ENSUITE|EN-SUITE|LAUNDRY|UTILITY|WASH/.test(n) ? "wet" : /BALCON|TERRACE|GARDEN|LOGGIA|POOL/.test(n) ? "out" : /KITCHEN|PANTRY/.test(n) ? "kit" : /BED|SLEEP|MAID/.test(n) ? "bed" : /CLOSET|WARDROBE|STORE|SHAFT|RISER|\bAC\b|ELEC/.test(n) ? "sto" : "liv"; };
  X.TINT = { wet: "#cfe0e6", out: "#d5e2c6", kit: "#eadfcb", bed: "#efdfcf", sto: "#dedad2", liv: "#e9d9bd" };
  function nums(s, n) { var a = s ? s.split(" ") : [], o = [], i, j; for (i = 0; i + n <= a.length; i += n) { var r = []; for (j = 0; j < n; j++) r.push(+a[i + j]); o.push(r); } return o; }
  X.nums = nums;
  X.sum = function (ly) { for (var i = 0, a = 0; i < ly.R.length; i++) a += ly.R[i].a; return Math.round(a * 10) / 10; };
  X.size = function (ly) { return (ly.w / 1000).toFixed(1) + " \u00d7 " + (ly.h / 1000).toFixed(1) + " m"; };

  X.svg = function (ly, flip, css, names) { var W = ly.w, H = ly.h, fx = function (x) { return flip ? W - x : x; }, i, h, a, pd = Math.max(W, H) * 0.04, ln = function (s) { for (var a = nums(s, 4), o = "", i = 0; i < a.length; i++) o += "M" + fx(a[i][0]) + " " + (H - a[i][1]) + "L" + fx(a[i][2]) + " " + (H - a[i][3]); return o; }, th = Math.max(W, H) / 400;
    h = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + [-pd, -pd, W + 2 * pd, H + 2 * pd].join(" ") + '" preserveAspectRatio="xMidYMid meet" style="' + css + '" role="img" aria-label="Unit layout">';
    for (i = 0; i < ly.R.length; i++) if (ly.R[i].p) { a = nums(ly.R[i].p, 2); for (var j = 0, o = []; j < a.length; j++) o.push(fx(a[j][0]) + "," + (H - a[j][1])); h += '<polygon points="' + o.join(" ") + '" fill="' + X.TINT[X.room(ly.R[i].n)] + '"></polygon>'; }
    h += '<path d="' + ln(ly.F) + '" fill="none" stroke="#a39c8f" stroke-width="' + th + '"></path><path d="' + ln(ly.D) + '" fill="none" stroke="#c07a2c" stroke-width="' + th * 1.4 + '"></path>'; a = nums(ly.W, 5);
    for (i = 0; i < a.length; i++) h += '<line x1="' + fx(a[i][0]) + '" y1="' + (H - a[i][1]) + '" x2="' + fx(a[i][2]) + '" y2="' + (H - a[i][3]) + '" stroke="#45484f" stroke-width="' + a[i][4] + '"></line>'; h += '<path d="' + ln(ly.G) + '" fill="none" stroke="#3f8fc4" stroke-width="' + th * 2 + '"></path>';
    var f = ly.fr, q = pd * 0.6, c = f === 0 ? [0, H + q, W, H + q] : f === 2 ? [0, -q, W, -q] : (f === 1) != !!flip ? [W + q, 0, W + q, H] : [-q, 0, -q, H]; h += '<line x1="' + c[0] + '" y1="' + c[1] + '" x2="' + c[2] + '" y2="' + c[3] + '" stroke="#e8890c" stroke-width="' + th * 3 + '"></line>';
    if (names) for (i = 0; i < ly.R.length; i++) if (ly.R[i].n) h += '<text x="' + fx(ly.R[i].x) + '" y="' + (H - ly.R[i].y) + '" font-size="' + Math.max(W, H) / 32 + '" text-anchor="middle" fill="#2b2b2e" style="font-family:Segoe UI,Arial,sans-serif">' + L.esc(ly.R[i].n) + "</text>"; return h + "</svg>"; };

  X.put = function (ly, flip) { var f = ly.fr || 0, W = f % 2 ? ly.h : ly.w, H = f % 2 ? ly.w : ly.h, T = function (x, y) { var a = f === 0 ? [x, y] : f === 1 ? [y, ly.w - x] : f === 2 ? [ly.w - x, ly.h - y] : [ly.h - y, x]; return [((flip ? W - a[0] : a[0]) - W / 2) / 1000, (H / 2 - a[1]) / 1000]; }, m = function (s, n) { var a = nums(s, n), o = [], i; for (i = 0; i < a.length; i++) { var r = T(a[i][0], a[i][1]).concat(T(a[i][2], a[i][3])); if (n == 5) r.push(a[i][4] / 1000); o.push(r); } return o; }, R = [], i, j;
    for (i = 0; i < ly.R.length; i++) { var a = nums(ly.R[i].p, 2), p = [], c = T(ly.R[i].x, ly.R[i].y); for (j = 0; j < a.length; j++) p.push(T(a[j][0], a[j][1])); R.push({ n: ly.R[i].n, x: c[0], z: c[1], p: p, c: X.TINT[X.room(ly.R[i].n)] }); } return { w: W / 1000, d: H / 1000, W: m(ly.W, 5), D: m(ly.D, 4), G: m(ly.G, 4), F: m(ly.F, 4), R: R }; };

  /* which unit is this file for? { t: type } or { t: "", why } ; types = names of this building, others = names of the other buildings, mine = of this one */
  X.match = function (file, types, mine, others) { var B = L.BLD, n = file.replace(/\.dxf$/i, ""), U = n.toUpperCase().replace(/_/g, " "), i, hit = [], best = null; for (i = 0; i < others.length; i++) if (others[i] && B.norm(others[i]).length > 1 && B.wordRe(others[i]).test(U)) { for (var j = 0, me = false; j < mine.length; j++) if (mine[j] && B.wordRe(mine[j]).test(U)) me = true; if (!me) return { t: "", why: "The name says " + others[i] + ", another building" }; }
    for (i = 0; i < types.length; i++) if (B.norm(types[i]) == B.norm(n)) return { t: types[i] }; for (i = 0; i < types.length; i++) if (B.norm(types[i]) && B.wordRe(types[i]).test(U)) hit.push(types[i]); for (i = 0; i < hit.length; i++) if (!best || B.norm(hit[i]).length > B.norm(best).length) best = hit[i];
    for (i = 0; i < hit.length; i++) if (hit[i] !== best && B.norm(best).indexOf(B.norm(hit[i])) < 0) return { t: "", why: "The name fits more than one unit" }; return best ? { t: best } : { t: "", why: "No unit with this name in the building" }; };

  /* ---------- kept apart from building.json, because it is bigger: { L: { "building id|2BRA": layout }, lay: { layer name: kind chosen by hand } } ---------- */
  X.FILE = function () { return L.dataPath("building-layouts.json"); };
  X.load = function () { var d = L.track(L.readJson(X.FILE(), null) || {}, X.FILE()); d.L = d.L || {}; d.lay = d.lay || {}; return d; };
})(LT);
