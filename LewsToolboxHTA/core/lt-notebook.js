/* Lew's Toolbox - Notebook (2026.12.111): the thinking part - smart numbering, words with bold / italic / highlight, pasting, sketches, the email copy.
   A row = { id, k: "n" numbered | "b" bullet | "c" tick box | "t" plain | "s" sketch | "p" picture, l: 0..4, x: words, f: one digit per letter (1 bold, 2 italic, 4 highlight), g + v: linked words (g = one mark per letter, "0" = none, v = the addresses, one per line), y + z: looks (y = one mark per letter, z = the looks, one per line, like "c=#d92d20;f=Arial;n=1;s=14;u=1": colour, font, not bold, size in pt, underlined), n0: start number, done, u: link of the whole row (older notes), tk: {id, c} task }
   A notebook = { id, t, d (yyyy-mm-dd), num: [five number styles], font, size, rows } */
(function (L) {
  var N = L.NB = {}, esc = function (s) { return L.esc(s == null ? "" : s); };
  N.SETS = { lew: ["I.", "i.", "a.", "1.", "(a)"], rep: ["1.", "1.1", "1.1.1", "a.", "(a)"], cla: ["I.", "A.", "1.", "a.", "i."], num: ["1.", "a.", "i.", "(a)", "(i)"], alp: ["A.", "1.", "a.", "i.", "(a)"] };
  N.INK = ["#1b1b1d", "#d92d20", "#1d6fd1", "#15803d", "#f0a10c"];
  N.media = function (r) { return r && (r.k == "s" || r.k == "p"); };
  N.row = function (k, l, x) { return { id: L.uid("r"), k: k, l: l, x: x || "" }; };

  /* ---------- numbers ---------- */
  var RM = [[50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
  function rom(n) { var s = ""; for (var i = 0; i < RM.length; i++) while (n >= RM[i][0]) { s += RM[i][1]; n -= RM[i][0]; } return s; }
  function abc(n) { var s = ""; while (n > 0) { n--; s = String.fromCharCode(97 + n % 26) + s; n = Math.floor(n / 26); } return s; }
  function unrom(s) { for (var i = 1; i <= 50; i++) if (rom(i) == s) return i; return 0; }
  /* "(a)" -> { a: "(", t: "a", z: ")" };  t: I i A a 1 or m (1.1) */
  function style(f) { var m = /^(\(?)(.*?)([.)]?)$/.exec(f), t = m[2]; return { a: m[1], t: t.indexOf(".") > 0 ? "m" : t, z: m[3] }; }
  N.styleType = function (f) { return style(f).t; };
  function show(f, c, l) { var s = style(f), n = c[l], i, o = []; if (s.t == "m") { for (i = 0; i <= l; i++) o.push(c[i] || 1); return o.join("."); }
    var x = s.t == "I" ? rom(n).toUpperCase() : s.t == "i" ? rom(n) : s.t == "A" ? abc(n).toUpperCase() : s.t == "a" ? abc(n) : "" + n; return s.a + x + s.z; }
  function step(c, r) { var i; if (r.k != "n") return; c[r.l] = c[r.l] ? c[r.l] + 1 : r.n0 || 1; for (i = r.l + 1; i < 5; i++) c[i] = 0; }
  N.nums = function (b) { var c = [0, 0, 0, 0, 0], o = [], i; for (i = 0; i < b.rows.length; i++) { step(c, b.rows[i]); o.push(b.rows[i].k == "n" ? show(b.num[b.rows[i].l], c, b.rows[i].l) : ""); } return o; };
  function counts(b, i) { var c = [0, 0, 0, 0, 0]; for (var k = 0; k < i; k++) step(c, b.rows[k]); return c; }
  /* what a typed mark can mean: "i." = roman one, or the letter i */
  function mark(w) { var m = /^(\(?)([A-Za-z]{1,6}|\d{1,3}(?:\.\d{1,3})*)([.)]?)$/.exec(w), o = [], v; if (!m) return null; var b = m[2], z = m[3], lo = b.toLowerCase();
    if (m[1] && z != ")") return null;
    if (/\./.test(b)) { v = b.split("."); return { a: "", z: "", c: [{ t: "m", v: +v[v.length - 1], p: v }] }; }
    if (!z) return null;
    if (/^\d/.test(b)) { if (+b < 1) return null; o.push({ t: "1", v: +b }); }
    else { if (b != lo && b != b.toUpperCase()) return null; var up = b != lo; v = unrom(lo); if (v) o.push({ t: up ? "I" : "i", v: v }); if (b.length == 1) { var y = { t: up ? "A" : "a", v: lo.charCodeAt(0) - 96 }; if (v == 1 || !v) o.push(y); else o.unshift(y); } }
    return o.length ? { a: m[1], z: z, c: o } : null; }
  N.mark = mark;
  function fmt(M, c, l) { if (c.t == "m") { var s = "1"; for (var i = 0; i < l; i++) s += ".1"; return l ? s : "1."; } return M.a + c.t + M.z; }
  /* deeper levels never use the same marks as a level above */
  function apart(b, l) { var P = ["a.", "i.", "1.", "(a)", "(i)", "(1)"], i, j, k, u; for (i = l + 1; i < 5; i++) { u = false; for (j = 0; j < i; j++) if (b.num[j] == b.num[i]) u = true; if (style(b.num[i]).t == "m" && !/^(m|1)$/.test(style(b.num[i - 1]).t)) u = true; if (!u) continue;
      for (k = 0; k < P.length; k++) { u = false; for (j = 0; j < i; j++) if (b.num[j] == P[k]) u = true; if (!u) { b.num[i] = P[k]; break; } } } }
  /* Lew types "1." / "A." / "II." at the start of row i: the numbering follows. Returns "" (not a number), "ok", or "style" (the look of this level changed) */
  N.typed = function (b, i, w) { var M = mark(w), r = b.rows[i], C, l = r.l, k, q, c, e, pl = -1; if (!M) return ""; C = counts(b, i); for (k = i - 1; k >= 0; k--) if (!N.media(b.rows[k])) { pl = b.rows[k].l; break; }
    if (M.c[0].t == "m") { q = M.c[0].p; k = q.length - 1; if (k > 4 || k > pl + 1 || M.c[0].v != C[k] + 1) return ""; for (e = 0; e < k; e++) if (+q[e] != (C[e] || 1)) return ""; r.k = "n"; r.l = k; if (style(b.num[k]).t == "m") return "ok"; b.num[k] = fmt(M, M.c[0], k); return "style"; }
    for (q = 0; q < M.c.length; q++) if (style(b.num[l]).t == M.c[q].t && M.c[q].v == C[l] + 1) { r.k = "n"; return same(l); }
    for (k = 0; k < 5; k++) for (q = 0; q < M.c.length; q++) { c = style(b.num[k]); if (k != l && k <= pl + 1 && c.t == M.c[q].t && c.a == M.a && M.c[q].v == C[k] + 1) { r.k = "n"; r.l = k; return "ok"; } }
    function same(l) { var s = style(b.num[l]); if (s.a == M.a && s.z == M.z) return "ok"; b.num[l] = M.a + s.t + M.z; return "style"; }
    r.k = "n"; for (q = 0; q < M.c.length; q++) if (style(b.num[l]).t == M.c[q].t) { if (!C[l]) r.n0 = M.c[q].v; return same(l); }
    c = M.c[0]; if (!C[l] && c.v > 1) r.n0 = c.v; else if (!C[l]) delete r.n0;
    if (l == 0) { b.num = (c.t == "1" ? N.SETS.rep : c.t == "A" ? N.SETS.alp : c.t == "I" ? N.SETS.lew : [M.a + c.t + M.z, "1.", "i.", "(a)", "(i)"]).slice(0); b.num[0] = M.a + c.t + M.z; } else b.num[l] = M.a + c.t + M.z;
    apart(b, l); return "style"; };
  N.setOf = function (b) { for (var k in N.SETS) if (N.SETS[k].join(" ") == b.num.join(" ")) return k; return ""; };

  /* ---------- rows ---------- */
  /* the last row that belongs to row i (everything under it, and its sketches) */
  N.kids = function (b, i) { var R = b.rows, j = i, l = R[i].l; if (N.media(R[i])) return i; while (R[j + 1] && (R[j + 1].l > l || (N.media(R[j + 1]) && R[j + 1].l == l))) j++; return j; };
  N.move = function (b, i, by) { var R = b.rows, e = N.kids(b, i), l = R[i].l, B, j; if (by < 0) { if (!i) return i; j = i - 1; while (j > 0 && (R[j].l > l || (N.media(R[j]) && !N.media(R[i])))) j--; B = R.splice(i, e - i + 1); }
    else { if (!R[e + 1]) return i; j = R[e + 1].l < l ? e + 1 : N.kids(b, e + 1); B = R.splice(i, e - i + 1); j = j - B.length + 1; } R.splice.apply(R, [j, 0].concat(B)); return j; };
  N.shift = function (b, i, by) { var R = b.rows, e = N.kids(b, i), q = i - 1, l, j; while (q >= 0 && N.media(R[q])) q--; l = Math.max(0, Math.min(4, R[i].l + by, q < 0 ? 0 : R[q].l + 1)); by = l - R[i].l; if (!by) return false; for (j = i; j <= e; j++) R[j].l = Math.max(0, Math.min(4, R[j].l + by)); return true; };

  /* ---------- words with bold / italic / highlight: f has one digit per letter ---------- */
  function flags(r) { var f = r.f || ""; while (f.length < r.x.length) f += "0"; return f.substring(0, r.x.length); }
  N.setF = function (r, f) { if (/[1-7]/.test(f)) r.f = f; else delete r.f; };
  /* one value per letter, "" = none: kept as marks (key a) + the values (key b), one per line */
  function per(r, a, b) { var o = [], v = r[b] ? r[b].split("\n") : [], g = r[a] || "", i; for (i = 0; i < r.x.length; i++) o.push(i < g.length ? v[g.charCodeAt(i) - 49] || "" : ""); return o; }
  function setPer(r, a, b, U) { var v = [], g = "", i, k; for (i = 0; i < r.x.length; i++) { if (!U[i]) { g += "0"; continue; } for (k = 0; k < v.length; k++) if (v[k] == U[i]) break; if (k == v.length) v.push(U[i]); g += String.fromCharCode(49 + k); } if (v.length) { r[a] = g; r[b] = v.join("\n"); } else { delete r[a]; delete r[b]; } }
  /* the look of the letters: colour, font, size, underline, and "not bold" for titles (they are bold by themselves) */
  N.looks = function (r) { return per(r, "y", "z"); }; N.setLooks = function (r, Y) { setPer(r, "y", "z", Y); };
  N.get = function (y, k) { var m = new RegExp("(?:^|;)" + k + "=([^;]*)").exec(y || ""); return m ? m[1] : ""; };
  function withKey(y, k, v) { var o = [], A = ["c", "f", "n", "s", "u"], i, q; for (i = 0; i < A.length; i++) { q = A[i] == k ? v : N.get(y, A[i]); if (q) o.push(A[i] + "=" + q); } return o.join(";"); }
  N.look = function (r, a, z, k, v) { var Y = N.looks(r), i; for (i = a; i < z; i++) Y[i] = withKey(Y[i], k, v); N.setLooks(r, Y); };
  N.head = function (r) { return r.k == "n" && r.l < 2; };
  N.isBold = function (r, i) { return N.head(r) ? !N.get(N.looks(r)[i], "n") : !!(+flags(r).charAt(i) & 1); };
  N.on = function (r, a, z, w) { if (z <= a) return false; var Y = N.looks(r), g = flags(r), h = N.head(r), i; for (i = a; i < z; i++) if (!(w == 1 && h ? !N.get(Y[i], "n") : w == 8 ? N.get(Y[i], "u") : +g.charAt(i) & w)) return false; return true; };
  N.turn = function (r, a, z, w, on) { var g = flags(r), o = "", i; if (w == 8) { N.look(r, a, z, "u", on ? "1" : ""); return; } if (w == 1) N.look(r, a, z, "n", !on && N.head(r) ? "1" : ""); if (w == 1 && N.head(r) && on) return; for (i = a; i < z; i++) o += on ? +g.charAt(i) | w : +g.charAt(i) & ~w; N.setF(r, g.substring(0, a) + o + g.substring(z)); };
  N.plainLook = function (r, a, z) { var Y = N.looks(r), g = flags(r), o = "", i; for (i = a; i < z; i++) { Y[i] = ""; o += "0"; } N.setLooks(r, Y); N.setF(r, g.substring(0, a) + o + g.substring(z)); };
  /* css of a look; k = how big one pt is on the screen (0 = the email: real pt) */
  N.css = function (y, k) { var o = "", v; if ((v = N.get(y, "c"))) o += "color:" + v + ";"; if ((v = N.get(y, "f"))) o += "font-family:'" + v + "',Calibri,Arial,sans-serif;"; if ((v = N.get(y, "s"))) o += "font-size:" + (k ? Math.round(v * k * 10) / 10 + "px;" : v + "pt;"); if (N.get(y, "u")) o += "text-decoration:underline;"; if (k && N.get(y, "n")) o += "font-weight:normal;"; return o; };
  N.PT = 1.42;
  /* linked words: the address of every letter, "" = none */
  N.urls = function (r) { return per(r, "g", "v"); }; N.setU = function (r, U) { setPer(r, "g", "v", U); };
  N.link = function (r, a, z, u) { var U = N.urls(r), i; for (i = a; i < z; i++) U[i] = u; N.setU(r, U); };
  /* the linked words around letter p. inside = only when the cursor is really in them, not at their edge */
  N.linkAt = function (r, p, inside) { var U = N.urls(r), u = inside ? (p && U[p - 1] && U[p - 1] == U[p] ? U[p] : "") : U[p] || U[p - 1] || "", a, z; if (!u) return null; a = z = U[p] == u ? p : p - 1; while (a && U[a - 1] == u) a--; while (z < U.length && U[z] == u) z++; return { a: a, z: z, u: u }; };
  /* what was typed or pasted -> an address, or "" when it is none */
  N.addr = function (s) { s = L.trim(("" + (s || "")).replace(/[\r\n]+/g, " ")).replace(/^"+|"+$/g, ""); var m = /^file:\/\/(\/?)(.*)$/i.exec(s); if (m) { try { m[2] = decodeURIComponent(m[2]); } catch (e) { } s = (m[1] ? "" : "\\\\") + m[2].replace(/\//g, "\\"); }
    if (/^([a-z]:[\\\/]|\\\\[^\\])/i.test(s)) return s; if (/\s/.test(s)) return ""; if (/^(https?:\/\/|mailto:)\S/i.test(s)) return s; if (/^[^@\/:]+@[^@\/:]+\.[a-z]{2,}$/i.test(s)) return "mailto:" + s; return /^[a-z0-9\-]+(\.[a-z0-9\-]+)*\.[a-z]{2,}(:\d+)?([\/?#].*)?$/i.test(s) ? "https://" + s : ""; };
  N.href = function (u) { if (/^www\./i.test(u)) return "https://" + u; if (!/^([a-z]:|\\\\)/i.test(u)) return u; var p = u.replace(/\\/g, "/"); try { p = encodeURI(p); } catch (e) { } p = p.replace(/#/g, "%23").replace(/\?/g, "%3F"); return p.charAt(0) == "/" ? "file:" + p : "file:///" + p; };
  N.cut = function (r, a, z) { return { x: r.x.substring(a, z), f: flags(r).substring(a, z), u: N.urls(r).slice(a, z), y: N.looks(r).slice(a, z) }; };
  N.fill = function (r, c) { r.x = c.x; N.setF(r, c.f); N.setU(r, c.u); N.setLooks(r, c.y); return r; };
  N.put = function (r, a, z, x, f) { var g = flags(r), U = N.urls(r), Y = N.looks(r), w = a && U[a - 1] && U[a - 1] == U[z] ? U[z] : "", y = (z > a || !a ? Y[a] : Y[a - 1]) || "", M = [], K = []; while (M.length < x.length) { M.push(w); K.push(y); } if (f == null) { f = ""; var c = a ? g.charAt(a - 1) : "0"; while (f.length < x.length) f += c; } r.x = r.x.substring(0, a) + x + r.x.substring(z); N.setF(r, g.substring(0, a) + f + g.substring(z)); N.setU(r, U.slice(0, a).concat(M, U.slice(z))); N.setLooks(r, Y.slice(0, a).concat(K, Y.slice(z))); };
  N.flip = function (r, a, z, bit) { var g = flags(r), o = g.substring(0, a), on = false, i; for (i = a; i < z; i++) if (!(+g.charAt(i) & bit)) on = true; for (i = a; i < z; i++) o += on ? +g.charAt(i) | bit : +g.charAt(i) & ~bit; N.setF(r, o + g.substring(z)); };
  N.has = function (r, a, z, bit) { var g = flags(r); if (z <= a) return false; for (var i = a; i < z; i++) if (!(+g.charAt(i) & bit)) return false; return true; };
  N.runs = function (r) { var g = flags(r), U = N.urls(r), Y = N.looks(r), o = [], i = 0, j; while (i < r.x.length) { j = i; while (j < r.x.length && g.charAt(j) == g.charAt(i) && U[j] == U[i] && Y[j] == Y[i]) j++; o.push({ x: r.x.substring(i, j), f: +g.charAt(i), u: U[i], y: Y[i] }); i = j; } return o; };
  N.rowHtml = function (r) { var R = N.runs(r), h = "", i, x, c; for (i = 0; i < R.length; i++) { x = esc(R[i].x).replace(/\t/g, '<span class="tb">\t</span>'); c = N.css(R[i].y, N.PT) + (R[i].u && R[i].y ? "text-decoration:underline;" : ""); h += R[i].f || R[i].u || c ? '<span class="w' + R[i].f + (R[i].u ? ' lw" data-u="1" title="' + esc(R[i].u) : "") + '" data-w="' + R[i].f + (c ? '" style="' + esc(c) : "") + '">' + x + "</span>" : x; } return h; };
  /* c = where the cursor is. Words typed inside a link belong to it, words typed next to it don't. Gives true when the row has to be drawn again */
  N.read = function (el, r, c) { var x = "", f = "", X = r.x, U = N.urls(r), Y = N.looks(r); (function go(n, w) { for (var c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType == 3) { var t = c.nodeValue.replace(/\u00a0/g, " ").replace(/[\r\n]/g, ""); x += t; for (var i = 0; i < t.length; i++) f += w; } else if (c.nodeType == 1) go(c, c.getAttribute("data-w") || w); } })(el, "0"); r.x = x; N.setF(r, f); if (!r.g && !r.y) return false;
    var o = X.length, n = x.length, p = 0, s = 0, M = [], K = [], w, y; while (p < o && p < n && X.charAt(p) == x.charAt(p)) p++; if (c != null && n > o) p = Math.min(p, Math.max(0, c - n + o)); while (s < o - p && s < n - p && X.charAt(o - 1 - s) == x.charAt(n - 1 - s)) s++;
    w = p && U[p - 1] && U[p - 1] == U[o - s] ? U[p - 1] : ""; y = (o - s > p || !p ? Y[p] : Y[p - 1]) || ""; while (M.length < n - s - p) { M.push(w); K.push(y); } N.setU(r, U.slice(0, p).concat(M, U.slice(o - s))); N.setLooks(r, Y.slice(0, p).concat(K, Y.slice(o - s))); return M.length > 0 && !w && !!(U[p - 1] || U[p] || U[o - s]); };

  /* Tab inside a row lines the words up: every row under the same title gets the same columns.
     start(i) = where the words of row i begin, wide(i, k) = how wide piece k is. Gives per row the place of each tab. A very long piece (past cap) only moves itself */
  N.cols = function (b, start, wide, gap, cap) { var O = [], i = 0, j, k, n, R = b.rows, T, e, C, w; function tabs(r) { return N.media(r) ? 0 : r.x.split("\t").length - 1; }
    while (i < R.length) { T = []; j = i; do { O[j] = []; if (tabs(R[j])) T.push(j); j++; } while (j < R.length && !(R[j].k == "n" && R[j].l == 0)); i = j;
      for (k = 0; T.length; k++) { e = {}; C = 0; w = []; for (n = 0; n < T.length; n++) if (tabs(R[T[n]]) > k) { w.push(T[n]); e[T[n]] = (k ? O[T[n]][k - 1] : start(T[n])) + wide(T[n], k) + gap; if (k || e[T[n]] <= cap) C = Math.max(C, e[T[n]]); } if (!w.length) break; for (n = 0; n < w.length; n++) O[w[n]][k] = Math.round(Math.max(C, e[w[n]])); } } return O; };
  /* piece k of a row, as a row of its own */
  N.piece = function (r, k) { var A = r.x.split("\t"), a = 0, i; for (i = 0; i < k; i++) a += A[i].length + 1; return N.fill({ k: r.k, l: r.l }, N.cut(r, a, a + A[k].length)); };

  /* ---------- paste: many lines become rows; their own numbers, bullets and tick boxes give the levels ---------- */
  N.paste = function (b, i, txt) { var L0 = txt.replace(/\u00a0/g, " ").split(/\r\n|\r|\n/), A = [], j, m, r = b.rows[i], seen = {}, last = r.l, any = false, cnt = {}, val = {}, q;
    for (j = 0; j < b.rows.length; j++) if (j != i && b.rows[j].k == "n") cnt[b.rows[j].l] = 1;
    for (j = 0; j < L0.length; j++) { var s = L.trim(L0[j]); if (!s) continue; var o = N.row(r.k == "n" ? "n" : r.k, any ? last : r.l, s);
      if ((m = /^(\u2610|\u2611|\u2612|\[ ?\]|\[[xX]\])\s*(.*)$/.exec(s))) { o.k = "c"; o.x = m[2]; if (/[\u2611\u2612xX]/.test(m[1])) o.done = true; o.l = Math.min(4, any ? last + 1 : r.l); }
      else if ((m = /^([\u2022\u00b7\u25aa\u25e6\u25cf\uf0b7*\-\u2013])\s+(.*)$/.exec(s))) { o.k = "b"; o.x = m[2]; o.l = Math.min(4, any ? last + 1 : r.l); }
      else if ((m = /^(\S{1,12})\s+(.+)$/.exec(s)) && (q = mark(m[1])) && (q.c[0].t != "m" || q.c[0].p.length > 1 && (any || j == 0 || +q.c[0].p[0] < 30) && !/^(m|mm|cm|km|kg|x)\b/i.test(m[2]))) {
        var c = null, k = -1, y, z; if (q.c[0].t == "m") { c = q.c[0]; k = Math.min(4, c.p.length - 1); if (!cnt[k]) b.num[k] = fmt(q, c, k); }
        else { for (z = 0; z < q.c.length && k < 0; z++) { y = seen[q.a + q.c[z].t + q.z]; if (y != null && (q.c[z].v == (val[y] || 0) + 1 || q.c[z].v == 1)) { c = q.c[z]; k = y; } }
          if (k < 0) { c = q.c[0]; for (z = 0; z < 5; z++) for (y = 0; y < q.c.length; y++) if (k < 0 && b.num[z] == q.a + q.c[y].t + q.z && z <= last + 1) { c = q.c[y]; k = z; } }
          if (k < 0) k = any ? Math.min(4, last + 1) : r.l; if (!cnt[k]) b.num[k] = q.a + c.t + q.z; seen[q.a + c.t + q.z] = k; if (!cnt[k] && c.v > 1 && !val[k]) o.n0 = c.v; }
        for (z = k + 1; z < 5; z++) val[z] = 0; val[k] = c.v; cnt[k] = 1; o.k = "n"; o.l = k; o.x = m[2]; last = k; any = true; }
      A.push(o); }
    if (!A.length) return i; if (!r.x) { A[0].id = r.id; b.rows.splice(i, 1); i--; } b.rows.splice.apply(b.rows, [i + 1, 0].concat(A)); return i + A.length; };

  /* ---------- sketches (660 wide, r.h high) ---------- */
  N.paint = function (g, s, h) { g.clearRect(0, 0, 660, h); for (var i = 0; i < s.length; i++) { var o = s[i], P = o.p, a = P[0], b = P[P.length - 1], k; g.strokeStyle = g.fillStyle = N.INK[o.c]; g.lineWidth = o.t == "mark" ? 14 : 2.4; g.globalAlpha = o.t == "mark" ? 0.32 : 1; g.lineCap = g.lineJoin = "round"; g.beginPath();
      if (o.t == "text") { g.font = '600 15px "Segoe UI",sans-serif'; g.fillText(o.x, a[0], a[1]); }
      else if (o.t == "box") g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      else if (o.t == "circle") { var cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rx = Math.abs(b[0] - a[0]) / 2, ry = Math.abs(b[1] - a[1]) / 2; for (k = 0; k <= 48; k++) g.lineTo(cx + rx * Math.cos(k / 24 * Math.PI), cy + ry * Math.sin(k / 24 * Math.PI)); g.stroke(); }
      else { var Q = o.t == "line" || o.t == "arrow" ? [a, b] : P; g.moveTo(Q[0][0], Q[0][1]); if (Q.length == 1) g.lineTo(Q[0][0] + 0.1, Q[0][1]); for (k = 1; k < Q.length; k++) g.lineTo(Q[k][0], Q[k][1]);
        if (o.t == "arrow") { var w = Math.atan2(b[1] - a[1], b[0] - a[0]); for (k = -1; k < 2; k += 2) { g.moveTo(b[0], b[1]); g.lineTo(b[0] + 11 * Math.cos(w + 2.6 * k), b[1] + 11 * Math.sin(w + 2.6 * k)); } } g.stroke(); } } g.globalAlpha = 1; };
  N.pic = function (r) { var c = document.createElement("canvas"), h = r.h || 300, g; c.width = 1320; c.height = h * 2; g = c.getContext("2d"); g.scale(2, 2); N.paint(g, r.s, h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, 1320, h * 2); return c; };
  N.near = function (o, p) { var a = o.p[0], z = o.p[o.p.length - 1], Q = o.p, i; if (o.t == "box" || o.t == "circle") Q = [a, [a[0], z[1]], z, [z[0], a[1]], a]; if (o.t == "text") Q = [a, [a[0] + 8 * o.x.length, a[1]]];
    for (i = 0; i < Q.length; i++) { var u = Q[i], v = Q[i + 1] || u, dx = v[0] - u[0], dy = v[1] - u[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / l)) : 0, ex = p[0] - u[0] - t * dx, ey = p[1] - u[1] - t * dy; if (ex * ex + ey * ey < 121) return true; } return false; };

  /* ---------- out: email / print / text ---------- */
  function web(u) { return /^(https?:\/\/|www\.)/i.test(u); }
  function A(u, h) { return '<a href="' + esc(N.href(u)) + '" style="color:#0563c1;text-decoration:underline">' + h + "</a>"; }
  N.dmy = function (iso) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : iso || ""; };
  /* img(r) gives { src, w, h } for a sketch or picture row; wide(html, css) = how wide that is in px (for the columns); rg = [first, last] row, or everything.
     Rows with a Tab become a table without lines: the only thing every Outlook keeps lined up */
  N.html = function (b, img, wide, rg) { var n = N.nums(b), F = "font-family:" + (b.font || "Aptos") + ",Calibri,Arial,sans-serif;", S = b.size || 11, z = S - 11, h = [], i, a0 = rg ? rg[0] : 0, z0 = rg ? rg[1] : b.rows.length - 1, all = !a0 && z0 >= b.rows.length - 1, open = "", O;
    function W(x, bo) { return bo ? "<b>" + x + "</b>" : '<span style="font-weight:normal">' + x + "</span>"; }
    function words(r) { var x = "", R = N.runs(r), hd = N.head(r), k; for (k = 0; k < R.length; k++) { var y = esc(R[k].x), c = N.css(R[k].y, 0); if (c) y = '<span style="' + esc(c) + '">' + y + "</span>"; if (R[k].f & 4) y = '<span style="background:#fff2a8">' + y + "</span>"; if (R[k].f & 2) y = "<i>" + y + "</i>"; if (R[k].u) y = A(R[k].u, y); x += W(y, hd ? !N.get(R[k].y, "n") : R[k].f & 1); } return x; }
    function no(i) { var r = b.rows[i], a = r.k == "n" ? n[i] : r.k == "b" ? "\u2022" : r.k == "c" ? (r.done ? "\u2611" : "\u2610") : "", hd = N.head(r), y = N.looks(r)[0] || "", c = (N.get(y, "f") ? "font-family:'" + N.get(y, "f") + "',Calibri,Arial,sans-serif;" : "") + (N.get(y, "s") ? "font-size:" + N.get(y, "s") + "pt;" : ""); return a ? W('<span style="' + esc(c) + "color:" + (hd ? "#c26a00" : "#6d6c69") + '">' + a + "</span>&nbsp; ", hd && !N.get(y, "n")) : ""; }
    function css(r) { var hd = N.head(r); return F + "font-weight:" + (hd ? "bold" : "normal") + ";font-size:" + ((hd ? (r.l ? 12 : 14) : 11) + z) + "pt;"; }
    function shut() { if (open) h.push("</table>"); open = ""; }
    O = N.cols(b, function (i) { return b.rows[i].l * 27; }, function (i, k) { var r = b.rows[i], x = (k ? "" : no(i)) + words(N.piece(r, k)); return wide ? wide(x, css(r)) : x.replace(/<[^>]*>|&nbsp;/g, " ").length * 8; }, 22, 430);
    h.push('<div style="' + F + "font-size:" + S + 'pt;font-weight:normal;color:#1b1b1d">'); if (all) h.push('<p style="' + F + 'font-size:18pt;margin:0"><b>' + esc(b.t || "Notes") + '</b></p><p style="' + F + 'color:#6d6c69;font-weight:normal;margin:0 0 10pt">' + W(esc(N.dmy(b.d))) + "</p>");
    for (i = a0; i <= z0; i++) { var r = b.rows[i], m = r.l * 20, hd = N.head(r), k; if (N.media(r)) { shut(); var p = img(r); if (p) h.push('<p style="margin:6pt 0 8pt ' + m + 'pt"><img width="' + p.w + '" height="' + p.h + '" alt="' + (r.k == "s" ? "Sketch" : "Picture") + '" src="' + esc(p.src) + '"></p>'); continue; }
      if (!r.x && r.k == "n" && !r.u) continue; var up = hd ? (r.l ? 6 : 12) : 2, row = "", tail = r.u ? W(web(r.u) ? (r.x == r.u ? "" : " ") + A(r.u, r.x == r.u ? "(open)" : esc(r.u)) : r.x == r.u ? "" : " (" + A(r.u, esc(r.u)) + ")") : "";
      if (!O[i].length) { shut(); h.push('<p style="' + css(r) + "margin:" + up + "pt 0 2pt " + m + 'pt">' + no(i) + words(r) + tail + "</p>"); continue; }
      if (open != O[i].join()) { shut(); open = O[i].join(); h.push('<table border="0" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:0">'); }
      for (k = 0; k <= O[i].length; k++) { var last = k == O[i].length, w = last ? 0 : O[i][k] - (k ? O[i][k - 1] : 0); row += "<td" + (last ? "" : ' width="' + w + '"') + ' valign="top" style="' + css(r) + "border:0;" + (last ? "" : "white-space:nowrap;width:" + w + "px;") + 'padding:0"><p style="' + css(r) + "margin:" + up + "pt 0 2pt " + (k ? 0 : m) + 'pt">' + (k ? "" : no(i)) + (words(N.piece(r, k)) || "&nbsp;") + (last ? tail : "") + "</p></td>"; }
      h.push("<tr>" + row + "</tr>"); }
    shut(); h.push("</div>"); return h.join(""); };
  /* without layout: the address goes behind the words */
  N.plain = function (r) { var R = N.runs(r), o = "", w = "", i, u; for (i = 0; i < R.length; i++) { u = R[i].u; o += R[i].x; w = u ? w + R[i].x : ""; if (u && (!R[i + 1] || R[i + 1].u != u)) { if (N.addr(w) != u) o += " (" + u.replace(/^mailto:/, "") + ")"; w = ""; } } return o; };
  N.text = function (b, rg) { var n = N.nums(b), a0 = rg ? rg[0] : 0, z0 = rg ? rg[1] : b.rows.length - 1, o = !a0 && z0 >= b.rows.length - 1 ? [b.t || "Notes", N.dmy(b.d), ""] : [], i, k; for (i = a0; i <= z0; i++) { var r = b.rows[i], s = ""; for (k = 0; k < r.l; k++) s += "    "; o.push(s + (r.k == "s" ? "[sketch]" : r.k == "p" ? "[picture]" : (r.k == "b" ? "\u2022 " : r.k == "c" ? (r.done ? "[x] " : "[ ] ") : n[i] ? n[i] + " " : "") + N.plain(r) + (r.u && r.u != r.x ? " (" + r.u + ")" : ""))); } return o.join("\r\n"); };
  N.fresh = function (t, d, kind) { var b = { id: L.uid("nb"), t: t, d: d, num: N.SETS.lew.slice(0), font: "Aptos", size: 11, rows: [] }, T = kind == "h" ? ["Due while I am away", "Who to chase", "Where everything is", "Watch out for", "Who to ask"] : [""]; for (var i = 0; i < T.length; i++) b.rows.push(N.row("n", 0, T[i])); return b; };
})(LT);
