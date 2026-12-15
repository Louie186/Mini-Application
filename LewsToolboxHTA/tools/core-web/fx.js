/* ---------- motion and effects: Full | Calm | Still ----------
   Full: every effect (sphere big bang, particles, stamps, scan line, arcs, rolling numbers, shine).
   Calm: only the short glides (cards and rows slide to their new place, views cross-fade, bars fill).
   Still, or "reduce motion" in Windows: nothing moves on its own; no animations, no canvas loops.
   Effects run only on real events (a status change, a run, a new link), never on picking or hovering.
   Only transform, opacity, filter, stroke-dashoffset or canvas are animated. One easing curve: --ease. */
const RMQ = matchMedia("(prefers-reduced-motion: reduce)");
let MOTION = "on";                       // "on" = Full, "calm", "still"
const EASE = "cubic-bezier(.22,1,.36,1)";
const fxFull = () => MOTION === "on" && !RMQ.matches;
const fxGlide = () => MOTION !== "still" && !RMQ.matches;
const fxSeen = el => !!(el && el.isConnected && el.offsetParent !== null && !document.hidden);
/* one WAAPI animation, only when the motion level allows it (full = Full only, else Calm too) */
function fxAnim(el, kf, opt, full) {
  if (!el || !(full ? fxFull() : fxGlide()) || document.hidden) return null;
  try { return el.animate(kf, Object.assign({ easing: EASE }, opt)); } catch { return null; }
}
const fxWait = ms => new Promise(r => setTimeout(r, ms));
/* FLIP: remember where things are, change the DOM, then glide each one from where it was */
function flipSnap(root, sel, attr) {
  const m = new Map(); if (!fxGlide() || !fxSeen(root)) return m;
  root.querySelectorAll(sel).forEach(el => { const k = el.getAttribute(attr); if (k != null && !m.has(k)) m.set(k, el.getBoundingClientRect()); });
  return m;
}
function flipPlay(root, sel, attr, snap, dur = 420) {
  if (!snap || !snap.size || !fxGlide()) return 0; let n = 0; const seen = new Set();
  root.querySelectorAll(sel).forEach(el => { const k = el.getAttribute(attr), r0 = snap.get(k); if (!r0 || seen.has(k)) return; seen.add(k);
    const r = el.getBoundingClientRect(), dx = r0.left - r.left, dy = r0.top - r.top; if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    n++; el.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: dur, easing: EASE }); });
  return n;
}
/* numbers roll like an odometer; the end result is the plain number, as if it had just been written */
function fxRoll(el, to) {
  if (!el) return; to = String(to);
  if (el._roll) { el._roll.forEach(a => a.cancel()); el._roll = null; el.textContent = el._to; }
  const from = el.textContent; if (from === to) return;
  if (!fxFull() || !fxSeen(el) || !/^\d{1,5}$/.test(from) || !/^\d{1,5}$/.test(to)) { el.textContent = to; return; }
  const up = +to > +from, len = Math.max(from.length, to.length), a = from.padStart(len, " "), b = to.padStart(len, " "), anims = [];
  el.textContent = ""; el._to = to;
  for (let i = 0; i < len; i++) {
    if (a[i] === b[i]) { el.appendChild(document.createTextNode(b[i].trim())); continue; }
    const col = document.createElement("span"), strip = document.createElement("span");
    col.className = "odo"; strip.className = "odos"; strip.textContent = up ? (a[i].trim() || " ") + "\n" + b[i].trim() : b[i].trim() + "\n" + (a[i].trim() || " ");
    col.appendChild(strip); el.appendChild(col);
    anims.push(strip.animate(up ? [{ transform: "translateY(0)" }, { transform: "translateY(-50%)" }] : [{ transform: "translateY(-50%)" }, { transform: "translateY(0)" }], { duration: 520 + i * 60, easing: EASE, fill: "forwards" }));
  }
  el._roll = anims;
  Promise.all(anims.map(x => x.finished)).then(() => { if (el._roll === anims) { el._roll = null; el.textContent = to; } }, () => { });
}
/* the rubber stamp: DONE, DELEGATED, ISSUED, slammed onto a card or a row with a short shake */
function fxStamp(el, word, tone) {
  if (!fxFull() || !fxSeen(el)) return null;
  /* a card still gliding to its column: the stamp lands when it does */
  const moving = el.getAnimations().filter(a => a.playState === "running");
  if (moving.length) { Promise.all(moving.map(a => a.finished)).then(() => fxStamp(el, word, tone), () => { }); return null; }
  const r = el.getBoundingClientRect(); if (r.width < 20 || r.bottom < 0 || r.top > innerHeight) return null;
  const s = document.createElement("div"); s.className = "fxstamp " + (tone || "ok"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = "<span>" + esc(word) + "</span>"; s.style.left = (r.left + r.width / 2) + "px"; s.style.top = (r.top + r.height / 2) + "px";
  const fs = Math.max(13, Math.min(26, r.height * .34, r.width / (word.length * .95 + 1.6))); s.style.fontSize = fs + "px"; document.body.appendChild(s);
  const rot = -6 - (word.length % 4), a = s.animate([
    { transform: "translate(-50%,-50%) scale(2.6) rotate(" + (rot + 6) + "deg)", opacity: 0, filter: "blur(2px)" },
    { transform: "translate(-50%,-50%) scale(.9) rotate(" + rot + "deg)", opacity: 1, filter: "blur(0)", offset: .55 },
    { transform: "translate(-50%,-50%) scale(1.04) rotate(" + rot + "deg)", opacity: 1, filter: "blur(0)", offset: .75 },
    { transform: "translate(-50%,-50%) scale(1) rotate(" + rot + "deg)", opacity: 1, filter: "blur(0)" }], { duration: 600, easing: EASE, fill: "forwards" });
  setTimeout(() => fxAnim(el, [{ transform: "translate(0,0)" }, { transform: "translate(-3px,1px)" }, { transform: "translate(3px,-1px)" }, { transform: "translate(-2px,0)" }, { transform: "translate(0,0)" }], { duration: 260, easing: "linear" }, true), 330);
  a.finished.then(() => fxWait(900)).then(() => { const b = s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: "forwards" }); return b.finished; }).catch(() => { }).then(() => s.remove());
  return s;
}
/* one shine sweep across a button when a job finishes */
function fxShine(btn) {
  if (!fxFull() || !fxSeen(btn) || btn._shine) return;
  const s = document.createElement("i"); s.className = "fxshine"; btn.classList.add("fx-shining"); btn.appendChild(s); btn._shine = 1;
  const a = s.animate([{ transform: "translateX(-120%) skewX(-20deg)" }, { transform: "translateX(320%) skewX(-20deg)" }], { duration: 900, easing: EASE });
  const end = () => { s.remove(); btn.classList.remove("fx-shining"); btn._shine = 0; }; a.finished.then(end, end);
}
/* a plotter-style scan line sweeping down a table while it is being checked */
function fxScan(box) {
  if (!fxFull() || !fxSeen(box)) return () => { };
  const s = document.createElement("i"); s.className = "fxscan"; box.classList.add("fx-scanning"); box.appendChild(s);
  const h = Math.max(60, Math.min(box.clientHeight, box.scrollHeight)), a = s.animate([{ transform: "translateY(0)", opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .92 }, { transform: "translateY(" + h + "px)", opacity: 0 }], { duration: 1500, iterations: Infinity, easing: "linear" });
  return () => { a.cancel(); s.remove(); box.classList.remove("fx-scanning"); };
}
/* a small chip that flies along an arc from one element to another (Smart Inbox, the Superseded stack) */
function fxFly(text, from, to, delay = 0) {
  if (!fxFull() || !fxSeen(from) || !fxSeen(to)) return Promise.resolve();
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), g = document.createElement("div");
  g.className = "fxfly"; g.textContent = text; document.body.appendChild(g);
  const x0 = a.left + 8, y0 = a.top + a.height / 2 - 10, x1 = b.left + 12, y1 = b.top + b.height / 2 - 10, lift = Math.min(160, 40 + Math.hypot(x1 - x0, y1 - y0) * .25), kf = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t, cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - lift, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    kf.push({ transform: "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + (1 - .35 * t).toFixed(3) + ")", opacity: i === 12 ? 0 : i < 2 ? .5 + i * .25 : 1 }); }
  const an = g.animate(kf, { duration: 560, delay, easing: EASE, fill: "both" });
  return an.finished.catch(() => { }).then(() => g.remove());
}
/* rows "print in" like a plotter: each fades in with a line drawn under it */
function fxPrint(rows, step = 45) {
  if (!fxFull()) return; let i = 0;
  for (const r of rows) { if (i > 40) break; const d = i++ * step;
    fxAnim(r, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: d, fill: "backwards" }, true);
    const ln = document.createElement("i"); ln.className = "fxpline"; const host = r; host.classList.add("fx-pl"); host.appendChild(ln);
    const a = ln.animate([{ transform: "scaleX(0)", opacity: 1 }, { transform: "scaleX(1)", opacity: 1, offset: .7 }, { transform: "scaleX(1)", opacity: 0 }], { duration: 900, delay: d + 120, easing: EASE, fill: "backwards" });
    const end = () => { ln.remove(); host.classList.remove("fx-pl"); }; a.finished.then(end, end); }
}
/* bars fill from their last value (transform only), rings turn to theirs (stroke-dashoffset) */
const FILLV = new Map();
function fxFill(root, sel, keyOf) {
  if (!root) return; const run = fxGlide() && fxSeen(root);
  root.querySelectorAll(sel).forEach(el => { const k = keyOf(el); if (k == null) return; const isRing = el.tagName.toLowerCase() === "circle";
    const v = isRing ? +el.dataset.v : parseFloat(el.style.width) / 100, was = FILLV.get(k); FILLV.set(k, v);
    if (!run || was == null || Math.abs(was - v) < .005) return;
    if (isRing) { const C = +el.dataset.c; fxAnim(el, [{ strokeDashoffset: C * (1 - was) }, { strokeDashoffset: C * (1 - v) }], { duration: 700 }); }
    else if (v > 0) fxAnim(el, [{ transform: "scaleX(" + Math.min(4, was / v) + ")" }, { transform: "scaleX(1)" }], { duration: 700 }); });
}
/* a view or a sub-tab coming in: cross-fade and slide 12px */
function fxEnter(el) { fxAnim(el, [{ opacity: 0, transform: "translateX(12px)" }, { opacity: 1, transform: "none" }], { duration: 240 }); }
/* motion level on the page: html.still / html.m-calm / html.m-full, for the CSS effects */
function motionClass() { const h = document.documentElement, st = MOTION === "still" || RMQ.matches; h.classList.toggle("still", st); h.classList.toggle("m-calm", !st && MOTION === "calm"); h.classList.toggle("m-full", !st && MOTION === "on"); }
/* the tests count animation frames: none may be asked for while nothing moves */
/* going to Calm or Still: running effects jump to their end (loops stop), leftovers are taken away */
function fxStopAll(all) {
  for (const a of document.getAnimations()) { const inf = a.effect && a.effect.getComputedTiming().iterations === Infinity; if (!all && !inf) continue; try { inf ? a.cancel() : a.finish(); } catch { a.cancel(); } }
  document.querySelectorAll(".fxstamp,.fxfly,.fxscan,.fxshine,.fxpline").forEach(x => x.parentNode && x.parentNode.removeChild(x));
}
