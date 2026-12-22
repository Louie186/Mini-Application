/* Shared by the new layouts (2026.12.98): Tasks > Now, Meetings (notes in rows / sort), Delegate > People.
   LT.av(name) = the round initials, LT.cardDrag(...) = drag a card with the mouse (no HTML5 drag, same in the HTA and Edge), LT.CARD_CSS = the look.
   Movement plays only when a view is opened (class "play" on its box), never while you pick or type. */
(function (L) {
  var AVC = ["#3b6fd8", "#1f9254", "#7a55c9", "#c2410c", "#0e7490", "#b45309", "#be185d", "#4d7c0f"];
  L.avColor = function (n) { n = "" + (n || ""); var h = 0, i; for (i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 997; return AVC[h % AVC.length]; };
  L.initials = function (n) { var p = L.trim("" + (n || "")).split(/\s+/); return ((p[0] || "?").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : (p[0] || "").charAt(1))).toUpperCase(); };
  L.av = function (n, cls) { return '<span class="cav ' + (cls || "") + '" style="background:' + L.avColor(n) + '" title="' + L.esc(n) + '">' + L.esc(L.initials(n)) + "</span>"; };
  L.shortDay = function (iso) { var d = L.parseIso(iso); return d ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()] + " " + d.getDate() + " " + L.MON[d.getMonth()] : ""; };

  /* one card on the move: from = attribute of a card, to = attribute of a place to drop. get(el) -> text for the ghost (or null = this one can't move), drop(value, placeEl, e) */
  var G = null;
  function ghost() { var g = document.getElementById("cdGhost"); if (!g) { g = document.createElement("div"); g.id = "cdGhost"; document.body.appendChild(g); } return g; }
  function hot(el) { if (G.hot && G.hot !== el) G.hot.className = G.hot.className.replace(/\s*\bcdhot\b/g, ""); if (el && el !== G.hot) el.className += " cdhot"; G.hot = el; }
  function stop() { if (G) { if (G.hot) hot(null); if (G.el) G.el.className = G.el.className.replace(/\s*\bcdup\b/g, ""); } G = null; var g = document.getElementById("cdGhost"); if (g) g.style.display = "none"; }
  function place(e) { var g = ghost(); g.style.display = "none"; var el = document.elementFromPoint(e.clientX, e.clientY); if (G.on) g.style.display = "block"; return el ? L.up(el, G.o.to) : null; }
  L.cardMoved = function () { return !!(G && G.was); };
  L.cardBusy = function () { return !!(G && G.on); };
  L.cardDrag = function (box, o) {
    box.onmousedown = function (e) { e = e || window.event; var t = e.target || e.srcElement; if (e.button > 1 || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName) || L.up(t, "data-nodrag")) return;
      var c = L.up(t, o.from); if (!c) return; var txt = o.get(c); if (txt == null) return; G = { o: o, el: c, v: c.getAttribute(o.from), txt: txt, x: e.clientX, y: e.clientY, on: false, hot: null }; };
  };
  function mv(e) { e = e || window.event; if (!G || G.was) return; if (e.buttons === 0) { stop(); return; }
    if (!G.on) { if (Math.abs(e.clientX - G.x) + Math.abs(e.clientY - G.y) < 7) return; G.on = true; G.el.className += " cdup"; ghost().innerHTML = L.esc(G.txt); }
    var g = ghost(); g.style.display = "block"; g.style.left = (e.clientX + 14) + "px"; g.style.top = (e.clientY + 10) + "px"; hot(place(e)); if (e.preventDefault) e.preventDefault(); }
  function up(e) { e = e || window.event; if (!G || G.was) return; if (!G.on) { G = null; return; } var d = G, p = place(e); stop(); G = { was: true }; window.setTimeout(function () { if (G && G.was) G = null; }, 0); if (p) d.o.drop(d.v, p, e); }
  function key(e) { e = e || window.event; if (G && G.on && e.keyCode == 27) stop(); }
  if (document.addEventListener) { document.addEventListener("mousemove", mv, false); document.addEventListener("mouseup", up, false); document.addEventListener("keydown", key, false); window.addEventListener("blur", function () { if (G && G.on) stop(); }, false); }
  else { document.attachEvent("onmousemove", mv); document.attachEvent("onmouseup", up); document.attachEvent("onkeydown", key); }

  /* redraw a box but keep where each list inside was scrolled (data-keep = its name) */
  L.keepScroll = function (box, html) { var o = {}, a = box.querySelectorAll("[data-keep]"), i; for (i = 0; i < a.length; i++) o[a[i].getAttribute("data-keep")] = a[i].scrollTop; box.innerHTML = html; a = box.querySelectorAll("[data-keep]"); for (i = 0; i < a.length; i++) { var v = o[a[i].getAttribute("data-keep")]; if (v) a[i].scrollTop = v; } };

  L.CARD_CSS = [
    "@keyframes cdIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}@keyframes cdGrow{from{width:0}}@keyframes cdPop{0%{transform:scale(.5)}60%{transform:scale(1.2)}100%{transform:scale(1)}}@keyframes cdGlow{0%{box-shadow:0 0 0 0 {badSoft}}50%{box-shadow:0 0 0 5px {badSoft}}100%{box-shadow:0 0 0 0 {badSoft}}}",
    ".play .cin{animation:cdIn .42s cubic-bezier(.2,.8,.3,1) backwards}.play .cin.d1{animation-delay:.06s}.play .cin.d2{animation-delay:.12s}.play .cin.d3{animation-delay:.18s}.play .cin.d4{animation-delay:.24s}.play .cin.d5{animation-delay:.3s}.play .cbr i{animation:cdGrow .8s ease-out}.cpop{animation:cdPop .3s ease-out}.cfresh{animation:cdIn .35s ease-out}",
    "@media (prefers-reduced-motion:reduce){.play .cin,.play .cbr i,.cpop,.cfresh,.ccard.late{animation:none!important}}",
    ".cav{display:inline-block;width:28px;height:28px;line-height:28px;border-radius:50%;color:#fff;font-size:11px;font-weight:bold;text-align:center;flex:none;cursor:default}.cav.s{width:22px;height:22px;line-height:22px;font-size:9.5px}.cav.b{width:38px;height:38px;line-height:38px;font-size:14px}",
    ".cbr{height:6px;border-radius:3px;background:{chip};overflow:hidden}.cbr i{display:block;height:6px;border-radius:3px;background:{ok}}.cbr i.w{background:{accent}}.cbr i.x{background:{bad}}",
    ".cch{display:inline-block;padding:1px 9px;margin:0 5px 4px 0;border-radius:11px;font-size:.86em;font-weight:600;background:{chip};color:{text};white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}.cch.am{background:{warnSoft};color:{warn}}.cch.ok{background:{okSoft};color:{ok}}.cch.bad{background:{badSoft};color:{bad}}.cch.ac{background:{accSoft};color:{accent}}.cch.in{background:rgba(37,99,235,.14);color:#3b78f0}.cch.miss{background:transparent;border:1px dashed {warn};color:{warn}}.cch.go{background:{text};color:{panel}}.cch.ck{cursor:pointer}.cch.ck:hover{box-shadow:0 0 0 1px {accent}}",
    ".cln{border-radius:{r2}px;background:{chip};border:1px solid {line};display:flex;flex-direction:column;flex:1 1 0px;width:0;min-width:0;min-height:0;overflow:hidden;margin-left:12px;transition:background .15s}.cln:first-child{margin-left:0}.cln h3{flex:none;margin:0;padding:10px 12px 8px;font-size:1.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cln h3 i{font-style:normal;font-weight:normal;color:{muted};margin-left:5px}.cln .lnb{flex:1 1 0px;height:0;min-height:0;overflow-y:auto;overflow-x:hidden;padding:0 10px 8px}.cln .lnf{flex:none;padding:8px 10px 10px}.cln.cdhot,.cdhot{background:{accSoft}!important;outline:2px dashed {accent};outline-offset:-2px}",
    ".ccard{background:{panel};border:1px solid {line};border-radius:{r}px;padding:9px 11px;margin-bottom:8px;cursor:default;transition:transform .15s,box-shadow .15s}.ccard:hover{transform:translateY(-2px);box-shadow:0 7px 18px rgba(0,0,0,.13)}.ccard .q{font-weight:600;line-height:1.35;word-wrap:break-word}.ccard .cdh{display:flex;justify-content:space-between;font-size:.84em;color:{muted}}.ccard .cdh span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:62%}.ccard .f{margin-top:7px;margin-bottom:-4px}.ccard .f:after{content:'';display:block;clear:both}.ccard .cbr{margin-top:8px}.ccard,.cln h3,.mrm{-ms-user-select:none;-webkit-user-select:none;user-select:none}.ccard.foc{box-shadow:inset 0 0 0 2px {accent}}.ccard.late{border-color:{bad}}.play .ccard.late{animation:cdIn .42s ease-out backwards,cdGlow 2.2s ease-in-out .5s 3}.ccard.back{border-color:{ok};background:{okSoft}}.ccard.cdup{opacity:.4}",
    ".cnx{float:right;font-size:.86em;font-weight:bold;color:{accent};cursor:pointer;padding:1px 2px}.cnx:hover{text-decoration:underline}",
    "#cdGhost{position:fixed;z-index:200;display:none;max-width:300px;padding:9px 13px;background:{panel};color:{text};border:1px solid {accent};border-radius:{r}px;font-weight:600;box-shadow:0 14px 34px rgba(0,0,0,.28);transform:rotate(1.5deg);pointer-events:none}",
    ".cseg{display:inline-block;background:{panel};border:1px solid {line};border-radius:18px;padding:3px;white-space:nowrap}.cseg span{display:inline-block;padding:4px 14px;border-radius:14px;font-weight:600;cursor:pointer;color:{muted}}.cseg span.on{background:{text};color:{panel}}.cseg span:hover{color:{text}}.cseg span.on:hover{color:{panel}}",
    ".cempty{padding:18px 10px;text-align:center;color:{muted};font-size:.95em;line-height:1.5}"
  ];
})(window.LT);
