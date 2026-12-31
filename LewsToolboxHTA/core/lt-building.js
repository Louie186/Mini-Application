/* Lew's Toolbox - Building: levels, units and their drawings, and quick answers for meetings (2026.12.112).
   No pictures here, only the facts: works in the HTA and in Edge.
   A building  = { id, n: name, c: short name (T1), f: how unit numbers look, p: letters in front,
                   g: [{ id, n: name, lv: "1-10, 12", u: "2BRA, 1BRA x3, 2BRA", d: [drawing numbers], m: model }],     one line = levels that are the same
                   t: { "2BRA": { d: [drawing numbers], m: model, a: area, x: note } } }                                    once per unit type, for this building only
   LT.BLD.ask("what level is 805", buildings, dwg) -> [{ big, text, rows: [[name, value]], d: [numbers], go: { b, k, u, t } }] */
(function (L) {
  var B = L.BLD = {};
  function U(s) { return L.trim("" + (s == null ? "" : s)).toUpperCase(); }
  function N(s) { return U(s).replace(/[^A-Z0-9]/g, ""); }
  function has(a, x) { for (var i = 0; i < a.length; i++) if (a[i] === x) return true; return false; }
  B.key = U; B.norm = N;
  B.COL = ["#f2b45c", "#6fb1e0", "#7fc08a", "#d98bb5", "#9d8fdc", "#e58a68", "#5fc0b8", "#c9b458", "#8aa4c8", "#b98a6a"];
  B.FMT = [["{L}{UU}", "801"], ["{LL}{UU}", "0801"], ["{L}-{UU}", "8-01"], ["{LL}-{UU}", "08-01"], ["{L}.{UU}", "8.01"], ["{L}{U}", "81"]];

  /* ---------- levels ---------- */
  /* where a level goes in the tower: B2 < B1 < G < M < P1 < 1 < 2 ... < R */
  B.rank = function (k) { var m; k = U(k); if (/^\d+$/.test(k)) return +k; if ((m = /^B(\d*)$/.exec(k))) return -(+m[1] || 1); if (k == "G" || k == "LG" || k == "UG") return k == "LG" ? -0.5 : k == "UG" ? 0.1 : 0;
    if ((m = /^M(\d*)$/.exec(k))) return 0.2 + (+m[1] || 0) / 1000; if ((m = /^P(\d*)$/.exec(k))) return 0.4 + (+m[1] || 0) / 1000; return /^R/.test(k) ? 1000 : 900; };
  B.lvName = function (k) { var m; if (/^\d+$/.test(k)) return "Level " + k; if (k == "G") return "Ground floor"; if (k == "LG") return "Lower ground"; if (k == "UG") return "Upper ground"; if (/^R(OOF)?$/.test(k)) return "Roof"; if (k == "M") return "Mezzanine";
    if ((m = /^([BPM])(\d*)$/.exec(k))) return { B: "Basement", P: "Podium", M: "Mezzanine" }[m[1]] + (m[2] ? " " + m[2] : ""); return "Level " + k; };
  function oneLv(s) { s = U(s).replace(/^(LEVEL|LVL|L)\s*(?=\d)/, ""); if (/^\d+$/.test(s)) s = "" + (+s); if (s == "0" || s == "GF" || s == "GROUND" || s == "GROUND FLOOR") s = "G"; if (s == "RF" || s == "ROOF") s = "R"; return s; }
  B.lvList = function (txt) { var o = [], bad = [], ps = ("" + (txt || "")).split(/[,;\/]+/);
    for (var i = 0; i < ps.length; i++) { var p = L.trim(ps[i]); if (!p) continue; var m = /^(?:levels?|lvl|l)?\s*([a-z]?)\s*0*(\d+)\s*(?:-|\u2013|to)\s*(?:levels?|lvl|l)?\s*([a-z]?)\s*0*(\d+)$/i.exec(p);
      if (m && (U(m[1]) == U(m[3]) || !m[3])) { var a = +m[2], z = +m[4], s = a <= z ? 1 : -1; if (Math.abs(z - a) > 150) { bad.push(p); continue; } for (var k = a; s > 0 ? k <= z : k >= z; k += s) o.push(oneLv(U(m[1]) + k)); }
      else if ((m = /^(G|GF|GROUND)\s*(?:-|\u2013|to)\s*0*(\d+)$/i.exec(p)) && +m[2] <= 150) { o.push("G"); for (var j = 1; j <= +m[2]; j++) o.push("" + j); }
      else { p = oneLv(p); if (p.length > 12) bad.push(p); else o.push(p); } }
    return { k: o, bad: bad }; };
  /* a building's levels from the bottom up: [{ k, g: its line }]; .twice = levels typed in two lines */
  B.levels = function (x) { var o = [], seen = {}, i, j; o.twice = []; o.bad = [];
    for (i = 0; i < (x.g || []).length; i++) { var a = B.lvList(x.g[i].lv); o.bad = o.bad.concat(a.bad); for (j = 0; j < a.k.length; j++) { if (seen[a.k[j]]) { if (!has(o.twice, a.k[j])) o.twice.push(a.k[j]); continue; } seen[a.k[j]] = 1; o.push({ k: a.k[j], g: x.g[i], r: B.rank(a.k[j]), i: o.length }); } }
    o.sort(function (p, q) { return p.r - q.r || p.i - q.i; }); return o; };
  /* heights (2026.12.120), only from what is typed: x.fh = floor to floor, a line's own h goes first, x.gl = the ground floor's level (nothing typed = 0).
     { k: { fh, at } }; at = null from the first floor whose height isn't known */
  B.num = function (v) { var m = /-?\d+(?:[.,]\d+)?/.exec("" + (v == null ? "" : v)); return m ? +m[0].replace(",", ".") : null; };
  B.heights = function (x) { var lv = B.levels(x), o = {}, i, g = 0, a, fh = function (l) { var h = B.num(l.g.h); return h == null ? B.num(x.fh) : h; }; while (g < lv.length && lv[g].r < 0) g++;
    a = B.num(x.gl) || 0; for (i = g; i < lv.length; i++) { o[lv[i].k] = { fh: fh(lv[i]), at: a }; a = a == null || fh(lv[i]) == null ? null : a + fh(lv[i]); }
    a = B.num(x.gl) || 0; for (i = g - 1; i >= 0; i--) { a = a == null || fh(lv[i]) == null ? null : a - fh(lv[i]); o[lv[i].k] = { fh: fh(lv[i]), at: a }; } o.any = false; for (i = 0; i < lv.length; i++) if (fh(lv[i]) != null) o.any = true; return o; };
  B.m = function (v, sign) { if (v == null) return ""; var s = (Math.round(Math.abs(v) * 1000) / 1000).toFixed(2).replace(/0$/, ""); return (v < -0.0005 ? "-" : sign ? "+" : "") + s + " m"; };
  /* ["1","2","3","5"] -> "1 to 3, 5" */
  B.span = function (ks) { var o = [], i = 0; while (i < ks.length) { var j = i; if (/^\d+$/.test(ks[i])) while (j + 1 < ks.length && /^\d+$/.test(ks[j + 1]) && +ks[j + 1] == +ks[j] + 1) j++; o.push(j > i + 1 ? ks[i] + " to " + ks[j] : j > i ? ks[i] + ", " + ks[j] : ks[i]); i = j + 1; } return o.join(", "); };
  B.onLv = function (ks) { if (!ks.length) return "no level"; if (ks.length == 1) return B.lvName(ks[0]); for (var i = 0, w = []; i < ks.length; i++) if (/^\d+$/.test(ks[i])) break; else w.push(B.lvName(ks[i])); var r = [], e = []; for (; i < ks.length; i++) (/^\d+$/.test(ks[i]) ? r : e).push(ks[i]); if (r.length) w.push((r.length > 1 ? "Levels " : "Level ") + B.span(r)); for (i = 0; i < e.length; i++) w.push(B.lvName(e[i])); return w.join(", "); };

  /* ---------- units ---------- */
  var ROOM = /\b(LOBBY|SHOPS?|RETAIL|GYM|PLANT|PARKING|CAR ?PARK|OFFICES?|POOL|STORES?|STORAGE|AMENIT|LOUNGE|REFUSE|ROOF|GARDEN|MEP|BOH|KIDS|MAJLIS|PRAYER|RECEPTION|CAFE|RESTAURANT|CORE|TERRACE|CLUB|SERVICE|MECHANICAL|ELECTRICAL|SPA|CINEMA|NURSERY|HALL)/;
  B.home = function (t) { if (/\b(SUITES?|GUEST ?ROOMS?|HOTEL ROOMS?|KING|QUEEN|TWIN|VILLA|DUPLEX|PENTHOUSE|STUDIO)\b/.test(U(t)) && !/\b(FOH|BOH|LOBBY|CORRIDORS?)\b/.test(U(t))) return true; if (/(^|[^A-Z])(FOH|BOH|MEP|PLANT|PARKING|CAR PARK|PODIUM|HOTEL|AMENIT(Y|IES)|POOL|CORRIDORS?|LIFT)([^A-Z]|$)/.test(U(t)) && B.beds(t) == null) return false; return !ROOM.test(U(t)); };
  B.beds = function (t) { t = U(t); if (/^(STUDIO|STD?\b)/.test(t)) return 0; var m = /^(\d)\s*-?\s*B/.exec(t); return m ? +m[1] : null; };
  /* "2BRA, 1BRA x3, 2BRA #8" in the order of the unit numbers -> [{ t, n }]; #8 = the numbers go on from 8 */
  B.units = function (txt) { var o = [], n = 1, ps = ("" + (txt || "")).split(/[,;\n]+/);
    for (var i = 0; i < ps.length; i++) { var p = L.trim(ps[i]), m; if (!p) continue; if ((m = /\s*#\s*(\d+)\s*$/.exec(p))) { n = +m[1]; p = L.trim(p.substring(0, m.index)); }
      var c = 1; if ((m = /^(.+?)\s*[x\u00d7*]\s*(\d+)$/i.exec(p))) { p = L.trim(m[1]); c = +m[2]; } else if ((m = /^(\d+)\s*(?:x\s+|[\u00d7*]\s*)(.+)$/i.exec(p))) { p = L.trim(m[2]); c = +m[1]; }
      if (!p) continue; for (var j = 0; j < c && o.length < 60; j++) o.push({ t: p, n: B.home(p) ? n++ : 0 }); }
    return o; };
  B.no = function (x, k, n) { if (!n) return ""; var two = function (s) { s = "" + s; return /^\d$/.test(s) ? "0" + s : s; }; return (x.p || "") + (x.f || "{L}{UU}").replace("{LL}", two(k)).replace("{L}", k).replace("{UU}", two(n)).replace("{U}", n); };
  B.types = function (x) { var o = [], s = {}, i, j; for (i = 0; i < (x.g || []).length; i++) { var u = B.units(x.g[i].u); for (j = 0; j < u.length; j++) if (!s[U(u[j].t)]) { s[U(u[j].t)] = 1; o.push(u[j].t); } }
    return o.sort(function (a, b) { var h = function (t) { var d = B.beds(t); return !B.home(t) ? 99 : d == null ? 50 : d; }; return h(a) - h(b) || (U(a) < U(b) ? -1 : 1); }); };
  B.color = function (x, t) { var a = B.types(x); for (var i = 0; i < a.length; i++) if (U(a[i]) == U(t)) return B.COL[i % B.COL.length]; return "#aab0b6"; };
  /* everything about a type in one building */
  B.typeAt = function (x, t) { var lv = B.levels(x), o = { ks: [], n: 0, per: [], nos: [] }, i, j; for (i = 0; i < lv.length; i++) { var u = B.units(lv[i].g.u), c = 0, w = []; for (j = 0; j < u.length; j++) if (U(u[j].t) == U(t)) { c++; if (u[j].n) w.push(B.no(x, lv[i].k, u[j].n)); }
      if (!c) continue; o.ks.push(lv[i].k); o.n += c; o.nos.push({ k: lv[i].k, a: w }); var p = o.per[o.per.length - 1]; if (p && p.c == c) p.ks.push(lv[i].k); else o.per.push({ c: c, ks: [lv[i].k] }); } return o; };
  B.total = function (x) { var lv = B.levels(x), o = { lv: lv.length, homes: 0, by: {} }, i, j; for (i = 0; i < lv.length; i++) { var u = B.units(lv[i].g.u); for (j = 0; j < u.length; j++) { if (B.home(u[j].t)) o.homes++; o.by[U(u[j].t)] = (o.by[U(u[j].t)] || 0) + 1; } } return o; };
  B.count = function (us) { var o = [], s = {}; for (var i = 0; i < us.length; i++) { var k = U(us[i].t); if (!s[k]) { s[k] = { t: us[i].t, c: 0, n: [] }; o.push(s[k]); } s[k].c++; if (us[i].n) s[k].n.push(us[i].n); } return o; };
  function mix(us) { var c = B.count(us), o = []; for (var i = 0; i < c.length; i++) o.push(c[i].c + " \u00d7 " + c[i].t); return o.join(", "); }
  function bedName(d) { return d === 0 ? "studio" : d + " bedroom" + (d > 1 ? "s" : ""); }

  /* ---------- the Drawing Register: which drawings could belong here ---------- */
  function parts(s) { var a = ("" + (s || "")).split(/[,;\/&+]+|\band\b/i), o = []; for (var i = 0; i < a.length; i++) if (N(a[i])) o.push(N(a[i])); return o; }
  /* a drawing's towers: its Tower in the register; nothing there = the T1 / T2 inside its number */
  function towersOf(d) { var o = d.tower && d.tower != "-" ? parts(d.tower) : [], i, a; if (!o.length) { a = U(d.number).split(/[-_ .]+/); for (i = 0; i < a.length; i++) if (/^T\d{1,2}$/.test(a[i])) o.push(a[i]); } return o; }
  /* the towers in the register: ["T1", "T2"] */
  B.towers = function (list) { if (list._tw) return list._tw; var o = [], s = {}; for (var i = 0; i < list.length; i++) { var a = towersOf(list[i]); for (var j = 0; j < a.length; j++) if (!s[a[j]]) { s[a[j]] = 1; o.push(a[j]); } } return (list._tw = o.sort()); };
  /* which of them is this building? its short name first, then its name ("Tower 1" = T1); "" = can't tell */
  B.towerOf = function (x, list) { var T = B.towers(list), c = N(x.c), n = N(x.n), t = n.replace(/^TOWER0*(?=\d)/, "T"); return has(T, c) ? c : has(T, n) ? n : has(T, t) ? t : ""; };
  function mine(x, list, d) { var T = towersOf(d); return !T.length || (B.towerOf(x, list) !== "" && has(T, B.towerOf(x, list))); }
  /* the register, read live: B.reg() gives its drawings; the unit's Typology + Tower there = its drawings and model here (2026.12.113) */
  B.reg = function () { return []; };
  function index(x) { var list = B.reg(), tw = B.towerOf(x, list), c = list._ix = list._ix || {}, i, j; if (c["t" + tw]) return c["t" + tw]; var o = c["t" + tw] = {}; for (i = 0; i < list.length; i++) { var d = list[i], a = d.typo && d.typo != "-" ? parts(d.typo) : []; if (!a.length || !mine(x, list, d)) continue; for (j = 0; j < a.length; j++) { var e = o[a[j]] = o[a[j]] || { t: L.trim(d.typo), d: [], c: {}, m: "" }; e.d.push(d.number); if (d.model) { e.c[d.model] = (e.c[d.model] || 0) + 1; if (!e.m || e.c[d.model] > e.c[e.m]) e.m = d.model; } } } return o; }
  /* a unit type here: what the register says (minus what Lew took off) + what Lew added by hand. o.r = its name in the register when that differs */
  B.info = function (x, t) { var o = (x.t || {})[U(t)] || {}, e = index(x)[N(o.r || t)], d = [], i, auto = []; for (i = 0; e && i < e.d.length; i++) if (!has(o.off || [], e.d[i]) && !has(d, e.d[i])) { d.push(e.d[i]); auto.push(e.d[i]); } for (i = 0; i < (o.d || []).length; i++) if (!has(d, o.d[i])) d.push(o.d[i]);
    return { d: d, auto: auto, m: o.m || (e ? e.m : ""), am: e ? e.m : "", own: o.m || "", a: o.a || "", x: o.x || "", r: o.r || "", known: !!e, off: (o.off || []).length }; };
  /* the text of a line in pieces and back: "2BRA, 1BRA x3 #8" <-> [{ t, c, h }] (2026.12.114) */
  B.pieces = function (txt) { var o = [], ps = ("" + (txt || "")).split(/[,;\n]+/); for (var i = 0; i < ps.length; i++) { var p = L.trim(ps[i]), h = "", m, a; if (!p) continue; if ((m = /\s*#\s*(\d+)\s*$/.exec(p))) { h = m[1]; p = L.trim(p.substring(0, m.index)); } a = B.units(p); if (a.length) o.push({ t: a[0].t, c: a.length, h: h }); } return o; };
  B.join = function (a) { var o = []; for (var i = 0; i < a.length; i++) if (a[i].c > 0) o.push(a[i].t + (a[i].c > 1 ? " x" + a[i].c : "") + (a[i].h ? " #" + a[i].h : "")); return o.join(", "); };
  /* the cards to pick from: the register's typologies of this tower, then names typed before in this building that are not in it: [{ t, d: drawings, own }] */
  B.cards = function (x) { var ix = index(x), o = [], s = {}, k, i, t = B.types(x); for (k in ix) if (ix.hasOwnProperty(k)) { var nm = ix[k].t, a = nm.split(/\s*[,;\/&+]\s*|\s+and\s+/i); for (i = 0; i < a.length; i++) if (N(a[i]) == k) nm = L.trim(a[i]); s[k] = 1; o.push({ t: nm, d: ix[k].d.length, own: false }); }
    for (i = 0; i < t.length; i++) if (!s[N(t[i])]) { s[N(t[i])] = 1; o.push({ t: t[i], d: 0, own: true }); }
    var nat = function (v) { return U(v).replace(/\d+/g, function (z) { return ("0000" + z).slice(-5); }); }, bd = function (c) { var z = B.beds(c.t); return z == null ? 99 : z; }; o.sort(function (p, q) { return bd(p) - bd(q) || (nat(p.t) < nat(q.t) ? -1 : 1); }); return o; };
  /* cards that have every word typed, dashes and spaces ignored */
  B.match = function (cards, txt) { var w = U(txt).split(/[^A-Z0-9]+/), o = [], i, j; for (i = 0; i < cards.length; i++) { for (j = 0; j < w.length; j++) if (w[j] && N(cards[i].t).indexOf(w[j]) < 0) break; if (j == w.length) o.push(cards[i]); } return o; };
  /* "superior suite-a" -> the way the register writes it; what was kept for the old spelling goes along */
  B.snap = function (x, txt) { var c = B.cards(x), p = B.pieces(txt), i, j; for (i = 0; i < p.length; i++) for (j = 0; j < c.length; j++) if (N(c[j].t) && N(c[j].t) == N(p[i].t)) { var a = U(p[i].t), z = U(c[j].t); if (a != z && x.t && x.t[a] && !x.t[z]) { x.t[z] = x.t[a]; delete x.t[a]; } if (a != z && B.moved) B.moved(x, a, z); p[i].t = c[j].t; break; } return B.join(p); };
  /* the register has no such typology in this tower: the closest names it does have */
  B.near = function (x, t) { var ix = index(x), k, o = [], n = N(t), h = /^(\d+[A-Z]+?)(?:[A-Z]?\d*)$/.exec(n), i; for (k in ix) if (ix.hasOwnProperty(k) && k != n && (k.indexOf(n) == 0 || n.indexOf(k) == 0)) o.push(ix[k].t); if (!o.length && B.beds(t) != null) for (k in ix) if (ix.hasOwnProperty(k) && B.beds(k) === B.beds(t)) o.push(ix[k].t); return o.sort().slice(0, 8); };
  function wordRe(t) { var s = N(t).split("").join("[\\s_.-]*"); return new RegExp("(^|[^A-Z0-9])" + s + "S?(?![A-Z0-9])"); }
  B.wordRe = wordRe;
  /* only suggestions: the unit type is in the title, but not in the register's Typology */
  B.sugType = function (x, t, list) { var o = [], re = wordRe(t), y = B.info(x, t), off = ((x.t || {})[U(t)] || {}).off || []; for (var i = 0; i < list.length; i++) { var d = list[i]; if ((d.typo && d.typo != "-") || !re.test(U(d.title)) || has(y.d, d.number) || has(off, d.number) || !mine(x, list, d)) continue; o.push(d); } return o; };
  /* the levels a title names: "LEVEL 04", "LEVELS 04-15", "12TH FLOOR", "GROUND" */
  B.titleLv = function (s) { s = U(s); var m, o = [], i; if (/\bGROUND\b/.test(s)) return ["G"]; if ((m = /\b(?:LEVELS?|LVLS?|L)\s*-?\s*0*(\d+)\s*(?:-|\u2013|TO)\s*(?:LEVELS?|LVL|L)?\s*0*(\d+)\b(?!\s*-?\s*BE?D?R)/.exec(s)) && +m[2] > +m[1] && +m[2] - m[1] < 150) { for (i = +m[1]; i <= +m[2]; i++) o.push("" + i); return o; }
    if ((m = /\b(?:LEVELS?|LVL|L)\s*-?\s*0*(\d+)\b/.exec(s)) || (m = /\b0*(\d+)(?:ST|ND|RD|TH)\s+(?:FLOOR|LEVEL)/.exec(s))) return [oneLv(m[1])]; if ((m = /\bBASEMENT\s*0*(\d*)/.exec(s))) return ["B" + (m[1] || 1)]; return /\bROOF\b/.test(s) ? ["R"] : []; };
  B.sugLevel = function (x, g, list) { var ks = B.lvList(g.lv).k, o = [], ts = B.types(x), re = [], q; for (q = 0; q < ts.length; q++) if (B.home(ts[q])) re.push(wordRe(ts[q]));
    for (var i = 0; i < list.length; i++) { var d = list[i], s = U(d.title); if (has(g.d || [], d.number) || (d.typo && d.typo != "-")) continue; var lv = B.titleLv(s), hit = false; for (q = 0; q < lv.length && !hit; q++) hit = has(ks, lv[q]); if (!hit || !mine(x, list, d)) continue; for (q = 0; q < re.length; q++) if (re[q].test(s)) break; if (q == re.length) o.push(d); } return o; };

  /* ---------- quick answers ---------- */
  var NUM = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6 };
  /* dwg(number) -> { number, title, rev } or null: the register */
  B.ask = function (q, all, dwg) {
    var s = " " + U(q).replace(/[?!,;:"']+/g, " ").replace(/\.(\s|$)/g, " ").replace(/\s+/g, " ") + " ", out = [], i, j, k, m; if (!L.trim(s)) return out;
    var bs = [], lvK = [], ts = [], beds = [], uns = [];
    var cut = function (re) { s = s.replace(re, " "); };
    for (i = 0; i < all.length; i++) { var nm = [all[i].n, all[i].c], hit = false; for (j = 0; j < 2; j++) { if (!N(nm[j]) || (N(nm[j]).length < 2 && N(s) != N(nm[j]))) continue; var br = wordRe(nm[j]); if (br.test(s)) { hit = true; cut(br); } } if (hit) bs.push(i); }
    var over = bs.length ? bs : []; if (!bs.length) for (i = 0; i < all.length; i++) over.push(i);
    var LV = [], known = {}; for (i = 0; i < all.length; i++) { LV[i] = B.levels(all[i]); for (j = 0; j < LV[i].length; j++) known[LV[i][j].k] = 1; }
    /* unit types first: "2BRA" is never "2 bedrooms" */
    var tn = {}; for (i = 0; i < over.length; i++) { var tt = B.types(all[over[i]]); for (j = 0; j < tt.length; j++) if (!tn[U(tt[j])]) tn[U(tt[j])] = tt[j]; }
    for (k in tn) if (tn.hasOwnProperty(k) && wordRe(k).test(s)) { ts.push(tn[k]); }
    for (i = 0; i < ts.length; i++) cut(wordRe(ts[i]));
    /* levels */
    var addL = function (x) { x = oneLv(x); if (known[x] && !has(lvK, x)) lvK.push(x); return known[x]; }, lw = false;
    s = s.replace(/\b(?:LEVELS?|LVL|FLOORS?|L)\s*-?\s*0*(\d+|[A-Z]\d*)(?![A-Z0-9.-])/g, function (a, b) { return addL(b) ? " " : (/\d/.test(b) ? (lw = b, " ") : a); });
    s = s.replace(/\b0*(\d+)(?:ST|ND|RD|TH)\b(?:\s*(?:FLOOR|LEVEL))?/g, function (a, b) { return addL(b) ? " " : (lw = b, " "); });
    s = s.replace(/\bGROUND(?:\s*(?:FLOOR|LEVEL))?\b/g, function (a) { return addL("G") ? " " : a; }).replace(/\bBASEMENT\s*(\d*)\b/g, function (a, b) { return addL("B" + (b || 1)) || (!b && addL("B")) ? " " : a; }).replace(/\bPODIUM\s*(\d*)\b/g, function (a, b) { return addL("P" + b) || addL("P1") ? " " : a; }).replace(/\b(?:MEZZANINE|MEZZ)\b/g, function (a) { return addL("M") ? " " : a; }).replace(/\bROOF\b/g, function (a) { return addL("R") ? " " : a; });
    /* "2 bed", "two bedroom", "studios" */
    s = s.replace(/\b(\d|ONE|TWO|THREE|FOUR|FIVE|SIX)\s*-?\s*(?:BED(?:ROOM)?S?|BR|BHK)\b/g, function (a, b) { beds.push(NUM[b] || +b); return " "; }).replace(/\bSTUDIOS?\b/g, function () { beds.push(0); return " "; });
    /* unit numbers and drawings: every word with a digit in it */
    var ws = L.trim(s).split(" "), left = [], dw = [];
    var flat = function (v) { return N(v).replace(/^0+(?=.)/, ""); };
    for (k = 0; k < ws.length; k++) { var w = ws[k], f = flat(w), got = false; if (!/\d/.test(w)) { if (w) left.push(w); continue; }
      for (i = 0; i < over.length; i++) { var x = all[over[i]]; for (j = 0; j < LV[over[i]].length; j++) { var V = LV[over[i]][j], us = B.units(V.g.u); for (m = 0; m < us.length; m++) { if (!us[m].n) continue; var no = B.no(x, V.k, us[m].n); if (flat(no) == f || (x.p && flat(no.substring(x.p.length)) == f)) { uns.push({ b: over[i], k: V.k, u: m, no: no, t: us[m].t }); got = true; } } } }
      if (!got && /^\d+$/.test(w) && addL(w)) got = true;
      if (!got) { left.push(w); if (N(w).length >= 4) dw.push(w); } }
    var facts = function (x, t, r) { var o = B.info(x, t); if (o.a) r.push(["Area", o.a + (/^[\d.,\s]+$/.test(o.a) ? " m\u00b2" : "")]); if (o.x) r.push(["Note", o.x]); return o.d || []; };
    var kOf = function (b, kk) { for (var z = 0; z < LV[b].length; z++) if (LV[b][z].k == kk) return LV[b][z]; return null; };
    var firstU = function (b, kk, t) { var u = B.units(kOf(b, kk).g.u); for (var z = 0; z < u.length; z++) if (U(u[z].t) == U(t)) return z; return null; };
    var typeAns = function (b, t) { var x = all[b], a = B.typeAt(x, t); if (!a.n) return; var r = [], p = []; for (var z = 0; z < a.per.length; z++) p.push(a.per[z].c + " on " + B.onLv(a.per[z].ks).toLowerCase()); if (a.ks.length > 1) r.push(["On each level", p.join("; ")]);
      var e = a.nos[0]; if (e.a.length) r.push(["Unit numbers", e.a.join(", ") + (a.nos.length > 1 ? " on " + B.lvName(e.k).toLowerCase() + (a.nos.length > 2 || a.per.length > 1 ? ", and so on" : "") : "")]); var bd = B.beds(t); if (bd != null && B.home(t)) r.push(["Size", bedName(bd)]);
      var d = facts(x, t, r); out.push({ big: B.onLv(a.ks), text: t + " is on " + B.onLv(a.ks).toLowerCase() + " of " + x.n + ", " + a.n + (a.n == 1 ? " unit" : " units") + " in total.", rows: r, d: d, go: { b: b, t: t } }); };

    if (uns.length) for (i = 0; i < uns.length && i < 8; i++) { var y = uns[i], x1 = all[y.b]; if (lvK.length && !has(lvK, y.k)) continue; var at = B.typeAt(x1, y.t), r1 = [["Unit type", y.t + (B.beds(y.t) != null ? ", " + bedName(B.beds(y.t)) : "")], ["Same type on", B.onLv(at.ks).toLowerCase() + ", " + at.n + (at.n == 1 ? " unit" : " units")]];
      var d1 = facts(x1, y.t, r1); out.push({ big: B.lvName(y.k), text: y.no + " is a " + y.t + " on " + B.lvName(y.k).toLowerCase() + " of " + x1.n + ".", rows: r1, d: d1, go: { b: y.b, k: y.k, u: y.u } }); }
    else if (ts.length && lvK.length) { for (i = 0; i < over.length; i++) for (j = 0; j < lvK.length; j++) { var V2 = kOf(over[i], lvK[j]); if (!V2) continue; for (k = 0; k < ts.length; k++) { var x2 = all[over[i]], ct = B.count(B.units(V2.g.u)), c2 = null; for (m = 0; m < ct.length; m++) if (U(ct[m].t) == U(ts[k])) c2 = ct[m];
        if (c2) { var ns = []; for (m = 0; m < c2.n.length; m++) ns.push(B.no(x2, V2.k, c2.n[m])); var r2 = []; var d2 = facts(x2, ts[k], r2); out.push({ big: ns.join(", ") || "" + c2.c, text: B.lvName(V2.k) + " of " + x2.n + " has " + c2.c + " \u00d7 " + ts[k] + ".", rows: r2, d: d2, go: { b: over[i], k: V2.k, u: firstU(over[i], V2.k, ts[k]) } }); }
        else { var a3 = B.typeAt(x2, ts[k]); if (a3.n) out.push({ big: "None", text: B.lvName(V2.k) + " of " + x2.n + " has no " + ts[k] + ". It is on " + B.onLv(a3.ks).toLowerCase() + ".", rows: [], d: [], go: { b: over[i], t: ts[k] } }); } } } }
    else if (ts.length) { for (k = 0; k < ts.length; k++) for (i = 0; i < over.length; i++) typeAns(over[i], ts[k]); }
    else if (beds.length) for (i = 0; i < over.length; i++) for (k = 0; k < beds.length; k++) { var x4 = all[over[i]], tl = B.types(x4), n4 = 0, r4 = [], ks4 = {}, lst = []; for (j = 0; j < tl.length; j++) { if (B.beds(tl[j]) !== beds[k] || !B.home(tl[j])) continue; var a4 = B.typeAt(x4, tl[j]), c4 = 0, kk4 = []; for (m = 0; m < a4.nos.length; m++) if (!lvK.length || has(lvK, a4.nos[m].k)) { c4 += a4.nos[m].a.length; kk4.push(a4.nos[m].k); ks4[a4.nos[m].k] = 1; } if (c4) { n4 += c4; r4.push([tl[j], c4 + " on " + B.onLv(kk4).toLowerCase()]); } }
        for (j = 0; j < LV[over[i]].length; j++) if (ks4[LV[over[i]][j].k]) lst.push(LV[over[i]][j].k);
        if (n4) out.push({ big: n4 + (n4 == 1 ? " unit" : " units"), text: x4.n + " has " + n4 + " \u00d7 " + (beds[k] ? beds[k] + " bedroom" : "studio") + ", on " + B.onLv(lst).toLowerCase() + ".", rows: r4, d: [], go: lvK.length ? { b: over[i], k: lvK[0] } : { b: over[i], t: r4[0][0] } }); }
    else if (lvK.length) for (j = 0; j < lvK.length; j++) for (i = 0; i < over.length; i++) { var V5 = kOf(over[i], lvK[j]), x5 = all[over[i]]; if (!V5) continue; var u5 = B.units(V5.g.u), c5 = B.count(u5), r5 = [], same = [], hm = 0; for (m = 0; m < u5.length; m++) if (B.home(u5[m].t)) hm++;
        for (m = 0; m < c5.length; m++) { var n5 = []; for (k = 0; k < c5[m].n.length; k++) n5.push(B.no(x5, V5.k, c5[m].n[k])); r5.push([c5[m].t, n5.join(", ") || "" + c5[m].c]); }
        for (m = 0; m < LV[over[i]].length; m++) if (LV[over[i]][m].g === V5.g) same.push(LV[over[i]][m].k); if (same.length > 1) r5.push(["The same on", B.onLv(same).toLowerCase()]); var h5 = B.heights(x5); if (h5.any && h5[V5.k].at != null) r5.push(["Floor level", B.m(h5[V5.k].at, true)]); if (h5[V5.k].fh != null) r5.push(["Floor to floor", B.m(h5[V5.k].fh)]);
        out.push({ big: hm ? hm + (hm == 1 ? " unit" : " units") : u5.length ? mix(u5) : "No units", text: B.lvName(V5.k) + " of " + x5.n + (u5.length ? " has " + mix(u5) + "." : " has no units typed in yet."), rows: r5, d: V5.g.d || [], go: { b: over[i], k: V5.k } }); }
    /* a drawing: what is it for? */
    if (!out.length) for (k = 0; k < dw.length; k++) { var D = dwg ? dwg(dw[k]) : null, dn = D ? U(D.number) : U(dw[k]), wh = [], g0 = null; for (i = 0; i < all.length; i++) { var x6 = all[i], hitD = function (a) { for (var z = 0; z < (a || []).length; z++) if (U(a[z]) == dn || (!D && N(a[z]).slice(-N(dn).length) == N(dn))) { dn = U(a[z]); return true; } return false; }, t6 = B.types(x6);
        for (j = 0; j < t6.length; j++) if (hitD(B.info(x6, t6[j]).d)) { wh.push([t6[j] + ", " + x6.n, B.onLv(B.typeAt(x6, t6[j]).ks).toLowerCase()]); g0 = g0 || { b: i, t: t6[j] }; } for (j = 0; j < x6.g.length; j++) if (hitD(x6.g[j].d)) { var kl = B.lvList(x6.g[j].lv).k; wh.push([(x6.g[j].n || "Whole level") + ", " + x6.n, B.onLv(kl).toLowerCase()]); g0 = g0 || { b: i, k: kl[0] }; } }
      D = D || (wh.length && dwg ? dwg(dn) : null);
      if (wh.length) out.push({ big: wh[0][0], text: dn + (D && D.title ? " (" + D.title + ")" : "") + " is for " + wh[0][0] + ".", rows: wh, d: [dn], go: g0 }); else if (D) out.push({ big: "Not linked yet", text: D.number + (D.title ? " (" + D.title + ")" : "") + " is in the register, but not linked to a unit or a level.", rows: [], d: [D.number], go: null }); }
    if (!out.length && !lw && (bs.length || /\b(HOW MANY|TOTAL|HOMES|UNITS|LEVELS|FLOORS|APARTMENTS|FLATS)\b/.test(s))) for (i = 0; i < over.length; i++) { var x7 = all[over[i]], t7 = B.total(x7), y7 = B.types(x7), r7 = []; for (j = 0; j < y7.length; j++) r7.push([y7[j], "" + t7.by[U(y7[j])]]); out.push({ big: t7.homes + " units", text: x7.n + " has " + t7.lv + " levels and " + t7.homes + " units.", rows: r7, d: [], go: { b: over[i] } }); }
    /* last: words in the notes and model names */
    if (!out.length && !lw) { var fw = []; for (i = 0; i < left.length; i++) if (left[i].length > 2 && !/^(WHAT|WHICH|WHERE|THE|THIS|THAT|ARE|HOW|MANY|UNITS?|LEVELS?|FLOORS?|DRAWINGS?|MODELS?|HAS|HAVE|DOES|FOR|AND|WITH|ON|IN|IS|OF|DO|WHO|WHEN|WHY)$/.test(left[i])) fw.push(left[i]);
      if (fw.length) for (i = 0; i < over.length; i++) { var x8 = all[over[i]], t8 = B.types(x8); for (j = 0; j < t8.length; j++) { var o8 = B.info(x8, t8[j]), hy = U([o8.x, o8.m, o8.a].join(" ")); for (k = 0; k < fw.length; k++) if (hy.indexOf(fw[k]) < 0) break; if (k == fw.length) typeAns(over[i], t8[j]); } } }
    return out; };

  /* one page with everything: levels down, unit types across */
  B.sheet = function (x) { var ty = B.types(x), o = { head: ["Levels", "How many"].concat(ty, ["Units"]), rows: [] }, i, j, sum = [], all = 0, nl = 0, lv = B.levels(x), by = [];
    for (i = 0; i < x.g.length; i++) { var ks = []; for (j = 0; j < lv.length; j++) if (lv[j].g === x.g[i]) ks.push(lv[j].k); if (ks.length) by.push({ g: x.g[i], ks: ks, r: B.rank(ks[0]) }); } by.sort(function (a, b) { return b.r - a.r; });
    for (i = 0; i < by.length; i++) { var c = B.count(B.units(by[i].g.u)), m = {}, h = 0, n = by[i].ks.length, r = [B.onLv(by[i].ks), n]; for (j = 0; j < c.length; j++) { m[U(c[j].t)] = c[j].c; if (B.home(c[j].t)) h += c[j].c; } for (j = 0; j < ty.length; j++) { var v = m[U(ty[j])] || 0; r.push(v || ""); sum[j] = (sum[j] || 0) + v * n; } r.push(h * n); all += h * n; nl += n; o.rows.push(r); }
    o.foot = ["Total", nl].concat(sum, [all]); return o; };

  /* ---------- data ---------- */
  B.FILE = function () { return L.dataPath("building.json"); };
  B.load = function () { var d = L.track(L.readJson(B.FILE(), null) || {}, B.FILE()); d.sets = d.sets || []; return d; };
  /* the buildings of the project the Drawing Register is on now */
  B.set = function (d, make) { var id = L.registerIndex().current || "-", i, s = null; for (i = 0; i < d.sets.length; i++) if (d.sets[i].id == id) s = d.sets[i]; if (!s && id != "-") for (i = 0; i < d.sets.length; i++) if (d.sets[i].id == "-" && !d.sets[i].demo) { s = d.sets[i]; s.id = id; } if (!s) { s = { id: id, b: [] }; if (make) d.sets.push(s); } s.b = s.b || []; return s; };
  B.fresh = function (n, c) { return { id: L.uid("b"), n: n, c: c || "", f: "{L}{UU}", p: "", g: [{ id: L.uid("g"), n: "Ground", lv: "G", u: "", d: [], m: "" }, { id: L.uid("g"), n: "Typical", lv: "", u: "", d: [], m: "" }], t: {} }; };
  /* towers and unit types the register already knows; the levels are for Lew to fill in */
  B.fromRegister = function (list) { var tw = [], by = {}, i, j; for (i = 0; i < list.length; i++) { var t = L.trim(list[i].tower); if (!t || t == "-" || /[,;\/&+]/.test(t)) continue; if (!by[U(t)]) { by[U(t)] = { n: t, t: [], s: {} }; tw.push(by[U(t)]); } var a = ("" + list[i].typo).split(/[,;\/&+]+/); for (j = 0; j < a.length; j++) { var y = L.trim(a[j]); if (/^(\d\s*-?\s*B|STUDIO|STD|PH|PENTHOUSE)/i.test(y) && !by[U(t)].s[U(y)]) { by[U(t)].s[U(y)] = 1; by[U(t)].t.push(y); } } }
    var o = []; for (i = 0; i < tw.length && o.length < 8; i++) if (tw[i].t.length) { var x = B.fresh(/^T\s*\d+$/i.test(tw[i].n) ? "Tower " + tw[i].n.replace(/\D/g, "") : tw[i].n, tw[i].n); x.g[1].u = tw[i].t.sort().join(", "); o.push(x); } return o; };
  B.example = function () { var g = function (n, lv, u, d, m) { return { id: L.uid("g"), n: n, lv: lv, u: u, d: d, m: m }; }, t = function (d, m, a, x) { return { d: d, m: m, a: a || "", x: x || "" }; };
    return { b: [{ id: L.uid("b"), n: "Tower 1", c: "T1", f: "{L}{UU}", p: "", pl: "Example Bay", ol: "The sea", fh: "3.6", gl: "0", g: [g("Ground", "G", "Lobby, Shop x2, Gym", ["A-0100"], "T1_Level_00"), g("Typical", "1-10", "2BRA, 1BRA x4, 1BRB x2, 2BRA", ["A-0101", "A-0151"], "T1_Level_01-10"), g("Upper", "11-13", "2BRA x2, 3BRA x2", ["A-0111"], "T1_Level_11-13"), g("Top", "14", "Penthouse x2", ["A-0114"], "T1_Level_14")],
      t: { "1BRA": t(["A-1101", "A-1102"], "T1_Unit_1BRA", "62", "Balcony"), "1BRB": t(["A-1111", "A-1112"], "T1_Unit_1BRB", "68", "Corner kitchen"), "2BRA": t(["A-1201", "A-1202", "A-1203"], "T1_Unit_2BRA", "104", "Two bathrooms, maid's room"), "3BRA": t(["A-1301"], "T1_Unit_3BRA", "151"), "PENTHOUSE": t(["A-1401"], "T1_Unit_PH", "240", "Private terrace") } },
      { id: L.uid("b"), n: "Tower 2", c: "T2", f: "{L}{UU}", p: "", pl: "Example Bay", ol: "The city", fh: "3.6", gl: "0", g: [g("Ground", "G", "Lobby, Shop x3", ["A-2000"], "T2_Level_00"), g("Typical", "1-8", "1BRA x4, 2BRA x2", ["A-2001"], "T2_Level_01-08")], t: { "1BRA": t(["A-2101", "A-2102"], "T2_Unit_1BRA", "58"), "2BRA": t(["A-2201"], "T2_Unit_2BRA", "98") } }],
      ex: { "A-0100": ["Ground floor plan", "P05"], "A-0101": ["Level 1 to 10, floor plan", "P06"], "A-0151": ["Level 1 to 10, ceiling plan", "P03"], "A-0111": ["Level 11 to 13, floor plan", "P02"], "A-0114": ["Level 14, floor plan", "P02"], "A-1101": ["Unit 1BRA, plan", "P03"], "A-1102": ["Unit 1BRA, elevations", "P02"], "A-1111": ["Unit 1BRB, plan", "P02"], "A-1112": ["Unit 1BRB, elevations", "P01"], "A-1201": ["Unit 2BRA, plan", "P04"], "A-1202": ["Unit 2BRA, kitchen", "P02"], "A-1203": ["Two bedroom corner, bathrooms", "P02"], "A-1301": ["Unit 3BRA, plan", "P02"], "A-1401": ["Penthouse, plan", "P01"], "A-2000": ["Ground floor plan", "P02"], "A-2001": ["Level 1 to 8, floor plan", "P04"], "A-2101": ["Unit 1BRA, plan", "P02"], "A-2102": ["Unit 1BRA, elevations", "P01"], "A-2201": ["Unit 2BRA, plan", "P03"] } }; };
})(LT);
