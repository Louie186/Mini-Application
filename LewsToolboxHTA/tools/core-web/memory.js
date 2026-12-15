/* ---------- Memory: every deliverable in the register, as a sphere or a list ----------
   Sphere: groups (MIDP section, tower, typology, model, status) with their drawings around them.
   Connections: faint lines between drawings that share a task or a transmittal; a picked or hovered dot shows its own strongly.
   Still (the Motion switch in the side menu, also on the sphere bar): no turning, no pulses, no grow-in;
   the sphere is only drawn again when something changes (drag still turns it).
   List: every item in a table you can copy from. My list: drawings you collect for one job (kv "mylist:" + project). */
let items = [], hubs = [], picks = {}, openHub = null, sel = null, anchor = -1, byKey = new Map();
const cv = $("#cv"), cx = cv.getContext("2d"), DPR = Math.min(devicePixelRatio || 1, 2);
let W = 0, H = 0, rotY = .5, rotX = -.25, drag = null, hoverHub = null, hoverDot = null, proj = [], hubProj = [], t0 = performance.now();
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let still = calm, showLinks = true, mView = "sphere", dirty = true, LINKS = [], focusC = { key: "", list: [], ids: new Set() };
const ST_NAME = { todo: "Not started", warn: "In progress", ok: "Issued", bad: "Overdue" };
const redraw = () => { dirty = true; };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function groupKey(it, by) { if (by === "st") return ST_NAME[it.st]; if (by === "model") return it.isModel ? "models" : it.model || "(no model)"; return it[by] || "(not set)"; }
function buildSphere() {
  const by = $("#gby").value, list = drawings(), groups = new Map();
  for (const it of list) { const g = it.isModel && by === "cat" ? it.cat : groupKey(it, by); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(it); }
  const names = [...groups.keys()];
  hubs = names.map((name, gi) => { const phi = Math.acos(1 - 2 * (gi + .5) / names.length), th = Math.PI * (1 + Math.sqrt(5)) * gi; return { name, x: Math.sin(phi) * Math.cos(th), y: Math.cos(phi), z: Math.sin(phi) * Math.sin(th), items: groups.get(name) }; });
  items = [];
  const spread = Math.min(.72, 1.4 / Math.sqrt(names.length + 1));
  /* each group is a sunflower round its hub (golden angle by index): the dots spread evenly and the label sits in the middle of them */
  for (const h of hubs) { const n = h.items.length, up = Math.abs(h.y) > .9 ? [1, 0, 0] : [0, 1, 0];
    let u = [up[1] * h.z - up[2] * h.y, up[2] * h.x - up[0] * h.z, up[0] * h.y - up[1] * h.x]; const ul = Math.hypot(...u); u = u.map(c => c / ul);
    const v = [h.y * u[2] - h.z * u[1], h.z * u[0] - h.x * u[2], h.x * u[1] - h.y * u[0]], a0 = hash(h.name) * 6.283;
    h.items.forEach((it, i) => {
    const a = i * 2.39996 + a0, s = spread * Math.sqrt((i + .5) / n), c = Math.cos(a) * s, d = Math.sin(a) * s, nx = h.x + u[0] * c + v[0] * d, ny = h.y + u[1] * c + v[1] * d, nz = h.z + u[2] * c + v[2] * d;
    const l = Math.hypot(nx, ny, nz); Object.assign(it, { x: nx / l, y: ny / l, z: nz / l, group: h.name, pri: it.st === "bad" ? 3 : it.st === "warn" ? 2 : 1, id: items.length }); items.push(it);
  }); }
  byKey = new Map(items.map(i => [i.key, i])); buildLinks();
  $("#nMem").textContent = items.length || "";
  $("#mFindL").innerHTML = items.slice(0, 3000).map(i => '<option value="' + esc(i.num) + '">' + esc(i.title) + "</option>").join("");
  if (openHub) { const h = hubs.find(x => x.name === openHub.name); if (h) showList(h); else hideList(); }
  if (sel) { const it = byKey.get(sel.key); if (it) showHistory(it, true); else sel = null; }
  hoverDot = null; if (MY_PID !== S.pid) myLoad(); else myRender();
  mlRender(); redraw();
}
/* ---------- connections: drawings that share a task or a transmittal ----------
   For the faint lines each task / transmittal is a chain (a-b, b-c, ...), not every pair, so 2000+ drawings stay fast. */
function buildLinks() {
  const seen = new Set(), L = []; focusC = { key: "", list: [], ids: new Set() };
  const chain = keys => { const its = [...new Set(keys)].map(k => byKey.get(k)).filter(it => it && !it.isModel);
    for (let i = 1; i < its.length && i <= 80; i++) { const a = its[i - 1].id, b = its[i].id, k = a < b ? a + "|" + b : b + "|" + a; if (!seen.has(k)) { seen.add(k); L.push([a, b]); } } };
  for (const t of S.TR.tasks) chain((t.subs || []).filter(s => !s.listGone).map(subKey).filter(Boolean));
  for (const tr of S.TM.log) chain((tr.items || []).map(x => splitNo(x.number).key).filter(Boolean));
  LINKS = L;
}
/* every drawing one drawing is connected to, and why (for the strong lines and the history panel) */
function linksOf(k) {
  if (focusC.key === k) return focusC.list;
  const M = new Map(), add = (k2, why) => { if (!k2 || k2 === k) return; const it = byKey.get(k2); if (!it || it.isModel) return; if (!M.has(k2)) M.set(k2, { it, why: [] }); const w = M.get(k2).why; if (!w.includes(why)) w.push(why); };
  const tSeen = new Set(); for (const { t } of X.tasks[k] || []) { if (tSeen.has(t)) continue; tSeen.add(t); (t.subs || []).forEach(s => { if (!s.listGone) add(subKey(s), "task " + t.code); }); }
  const rSeen = new Set(); for (const { tr } of X.sent[k] || []) { if (rSeen.has(tr)) continue; rSeen.add(tr); (tr.items || []).forEach(x => add(splitNo(x.number).key, "transmittal " + tr.no)); }
  const list = [...M.values()].slice(0, 400); focusC = { key: k, list, ids: new Set(list.map(x => x.it.id)) }; return list;
}
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
let C = {}; function colours() { C = {}; ["--text", "--muted", "--accent", "--accent2", "--ok", "--warn", "--bad", "--todo", "--line2", "--panel", "--font"].forEach(k => C[k] = css(k)); redraw(); }
function size() { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0); redraw(); }
function P3(p, R) { const cy = Math.cos(rotY), sy = Math.sin(rotY), cr = Math.cos(rotX), sx = Math.sin(rotX); let x = p.x * cy - p.z * sy, z = p.x * sy + p.z * cy; const y = p.y * cr - z * sx; z = p.y * sx + z * cr; const f = 2.6 / (2.6 + z); return { x: W / 2 + x * R * f, y: H / 2 + y * R * f, z, f }; }
function frame(now) {
  requestAnimationFrame(frame);
  if (mView !== "sphere" || !W || !$("#v-memory").classList.contains("on")) return;
  if (still && !dirty) return;              // still: nothing changed, nothing drawn
  dirty = false;
  const t = (now - t0) / 1000, R = Math.min(W, H) * .36 * (still ? 1 : Math.min(1, .55 + t * .9));
  if (!still && !drag && !openHub) rotY += .0016;
  if (!still && R < Math.min(W, H) * .36) dirty = true;
  cx.clearRect(0, 0, W, H);
  cx.strokeStyle = C["--line2"]; cx.globalAlpha = .7; cx.lineWidth = 1; cx.beginPath(); cx.arc(W / 2, H / 2, R, 0, 6.283); cx.stroke();
  cx.setLineDash([2, 5]); cx.globalAlpha = .35;
  for (let k = -2; k <= 2; k++) { const la = k * .5, rr = Math.cos(la); cx.beginPath(); for (let a = 0; a <= 64; a++) { const q = P3({ x: rr * Math.cos(a / 64 * 6.283), y: Math.sin(la), z: rr * Math.sin(a / 64 * 6.283) }, R); a ? cx.lineTo(q.x, q.y) : cx.moveTo(q.x, q.y); } cx.stroke(); }
  cx.setLineDash([]);
  if (!items.length) { cx.globalAlpha = 1; cx.fillStyle = C["--muted"]; cx.font = "13px " + C["--font"]; cx.textAlign = "center"; cx.fillText(S.P ? "No drawings yet: load a MIDP." : "No project yet: load a MIDP to start one.", W / 2, H / 2); return; }
  hubProj = hubs.map(h => ({ h, p: P3(h, R) })); const hp = {}; hubProj.forEach(o => hp[o.h.name] = o.p);
  proj = items.map(it => ({ it, p: P3(it, R) }));
  const fIt = showLinks ? hoverDot || sel : null, focus = fIt && !fIt.isModel ? (linksOf(fIt.key), focusC) : null;
  /* spokes: group to its drawings */
  cx.lineWidth = 1; cx.strokeStyle = C["--muted"];
  for (const o of proj) { if (openHub && openHub.name === o.it.group) continue; const h = hp[o.it.group]; cx.globalAlpha = (focus ? .04 : items.length > 400 ? .07 : .14) * (o.p.z < 0 ? 1 : .35); cx.beginPath(); cx.moveTo(h.x, h.y); cx.quadraticCurveTo((h.x + o.p.x) / 2 + (W / 2 - (h.x + o.p.x) / 2) * .08, (h.y + o.p.y) / 2 + (H / 2 - (h.y + o.p.y) / 2) * .08, o.p.x, o.p.y); cx.stroke(); }
  if (openHub) { const h = hp[openHub.name]; cx.strokeStyle = C["--accent2"]; cx.globalAlpha = .55; cx.beginPath(); for (const it of openHub.items) { const p = proj[it.id].p; cx.moveTo(h.x, h.y); cx.lineTo(p.x, p.y); } cx.stroke(); }
  /* connections: faint for all, strong for the picked / hovered drawing */
  if (showLinks && LINKS.length) {
    cx.strokeStyle = C["--accent2"]; cx.lineWidth = 1; cx.globalAlpha = focus ? .05 : LINKS.length > 800 ? .1 : .2; cx.beginPath();
    for (const [a, b] of LINKS) { const pa = proj[a].p, pb = proj[b].p; if (pa.z > .3 && pb.z > .3) continue; cx.moveTo(pa.x, pa.y); cx.lineTo(pb.x, pb.y); }
    cx.stroke();
    if (focus && focus.list.length) { const pf = proj[fIt.id].p; cx.globalAlpha = .9; cx.lineWidth = 1.5; cx.strokeStyle = C["--accent2"]; cx.beginPath();
      for (const x of focus.list) { const q = proj[x.it.id].p; cx.moveTo(pf.x, pf.y); cx.quadraticCurveTo((pf.x + q.x) / 2 + (W / 2 - (pf.x + q.x) / 2) * .15, (pf.y + q.y) / 2 + (H / 2 - (pf.y + q.y) / 2) * .15, q.x, q.y); }
      cx.stroke(); }
  }
  proj.slice().sort((a, b) => b.p.z - a.p.z).forEach(o => {
    const it = o.it, r = (3 + it.pri) * o.p.f, back = o.p.z > 0, col = C["--" + it.st], dim = focus && focus.list.length && it !== fIt && !focus.ids.has(it.id);
    cx.globalAlpha = (back ? .45 : 1) * (dim ? .55 : 1); cx.fillStyle = col;
    if (it.isModel) { cx.strokeStyle = col; cx.lineWidth = 1.4; cx.beginPath(); cx.rect(o.p.x - r, o.p.y - r, r * 2, r * 2); cx.stroke(); }
    else { cx.beginPath(); cx.arc(o.p.x, o.p.y, r, 0, 6.283); cx.fill(); }
    if (it.st === "bad" && !back && !still) { const w = (t * .8 + it.id * .1) % 1; cx.globalAlpha = (1 - w) * .6; cx.strokeStyle = col; cx.lineWidth = 1; cx.beginPath(); cx.arc(o.p.x, o.p.y, r + w * 10, 0, 6.283); cx.stroke(); }
    if (it.fresh && !back) { cx.globalAlpha = dim ? .3 : .9; cx.strokeStyle = C["--accent2"]; cx.lineWidth = 1; cx.beginPath(); cx.arc(o.p.x, o.p.y, r + 3, 0, 6.283); cx.stroke(); }
    if (picks[it.key] || it === sel || it === hoverDot) { cx.globalAlpha = 1; cx.strokeStyle = C["--text"]; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(o.p.x, o.p.y, r + 4, 0, 6.283); cx.stroke(); }
  });
  cx.font = "500 12px " + C["--font"];
  /* group labels: the front ones are placed first and win; a label that would sit on one already placed moves down 26px (up to 3 times), else it is hidden */
  const placed = [], hit = (a, b) => a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 2 && b.y < a.y + a.h + 2;
  for (const o of hubProj.slice().sort((a, b) => a.p.z - b.p.z)) {
    const txt = o.h.name + "  " + o.h.items.length, w = cx.measureText(txt).width + 22, lx = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, o.p.x));
    let box = { x: lx - w / 2, y: o.p.y - 30, w, h: 22 }, n = 0;
    while (placed.some(b => hit(box, b)) && n < 3) { box = Object.assign({}, box, { y: box.y + 26 }); n++; }
    o.box = placed.some(b => hit(box, b)) && !(hoverHub === o.h || openHub === o.h) ? null : box; o.txt = txt; o.lx = lx; if (o.box) placed.push(box);
  }
  for (const o of hubProj) {
    const back = o.p.z > .2, on = hoverHub === o.h || openHub === o.h;
    if (!o.box) { cx.globalAlpha = back ? .35 : 1; cx.fillStyle = C["--accent2"]; cx.beginPath(); cx.arc(o.p.x, o.p.y, 3, 0, 6.283); cx.fill(); continue; }
    const w = o.box.w, lx = o.lx, txt = o.txt;
    cx.globalAlpha = back ? .35 : 1; cx.fillStyle = C["--panel"]; cx.strokeStyle = on ? C["--accent2"] : C["--line2"]; cx.lineWidth = 1;
    cx.beginPath(); cx.roundRect(o.box.x, o.box.y, w, 22, 11); cx.fill(); cx.stroke();
    cx.fillStyle = on ? C["--accent2"] : C["--text"]; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(txt, lx, o.box.y + 11);
    cx.fillStyle = C["--accent2"]; cx.beginPath(); cx.arc(o.p.x, o.p.y, 3, 0, 6.283); cx.fill();
  }
  cx.globalAlpha = 1;
  if (openHub) placeList();
}
function hitHub(x, y) { for (let i = hubProj.length - 1; i >= 0; i--) { const b = hubProj[i].box; if (b && hubProj[i].p.z < .2 && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return hubProj[i].h; } return null; }
function hitDot(x, y) { let best = null, d = 14; for (const o of proj) { if (o.p.z > .1) continue; const dd = Math.hypot(o.p.x - x, o.p.y - y); if (dd < d) { d = dd; best = o.it; } } return best; }
cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, ry: rotY, rx: rotX, moved: false }; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; rotY = drag.ry + dx * .006; rotX = Math.max(-1.2, Math.min(1.2, drag.rx + dy * .006)); redraw(); return; }
  const hh = hitHub(x, y), hd = hh ? null : hitDot(x, y);
  if (hh !== hoverHub || hd !== hoverDot) { hoverHub = hh; hoverDot = hd; redraw(); }
  cv.style.cursor = hh || hd ? "pointer" : "grab"; };
cv.onpointerleave = () => { if (hoverDot || hoverHub) { hoverDot = hoverHub = null; redraw(); } };
cv.onpointerup = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, moved = drag && drag.moved; drag = null; redraw(); if (moved) return;
  const h = hitHub(x, y); if (h) { showList(h); return; } const it = hitDot(x, y); if (it) { showHistory(it); return; } hideList(); };
/* turn the sphere so a drawing faces you */
function face(it) { rotY = Math.atan2(-it.x, -it.z); rotX = Math.max(-1.2, Math.min(1.2, Math.atan2(-it.y, Math.hypot(it.x, it.z)) * .9)); redraw(); }

/* ---------- group list: click a group's name, pick items easily ---------- */
function showList(h) { openHub = h; picks = {}; anchor = -1; $("#glName").textContent = h.name; $("#glN").textContent = h.items.length + " items";
  $("#glList").innerHTML = h.items.map((it, i) => '<li data-i="' + i + '"><span class="dot ' + it.st + '"></span><span><span class="mono">' + esc(it.num) + "</span>  " + esc(it.title) + "</span></li>").join("");
  $("#gl").classList.add("on"); pickUI(); redraw(); }
function placeList() { const o = hubProj.find(x => x.h === openHub), gl = $("#gl"); if (!o) return; const x = Math.min(Math.max(10, o.p.x + 16), W - 350), y = Math.max(10, Math.min(o.p.y - 10, H - 390)); gl.style.left = x + "px"; gl.style.top = y + "px"; }
function hideList() { if (!openHub) return; openHub = null; picks = {}; $("#gl").classList.remove("on"); redraw(); }
function pickUI() { let n = 0; $$("#glList li").forEach(li => { const it = openHub.items[+li.dataset.i]; li.classList.toggle("pick", !!picks[it.key]); if (picks[it.key]) n++; }); $("#glPick").textContent = n ? n + " picked" : "Click, Ctrl, Shift, Ctrl+A"; redraw(); }
$("#glList").onclick = e => { const li = e.target.closest("li"); if (!li) return; const i = +li.dataset.i, it = openHub.items[i];
  if (e.shiftKey && anchor >= 0) { for (let k = Math.min(anchor, i); k <= Math.max(anchor, i); k++) picks[openHub.items[k].key] = 1; }
  else if (e.ctrlKey || e.metaKey) { picks[it.key] ? delete picks[it.key] : picks[it.key] = 1; anchor = i; }
  else { picks = {}; picks[it.key] = 1; anchor = i; showHistory(it, true, true); }
  pickUI(); };
$("#glClose").onclick = hideList;
const glPicked = () => { const p = openHub ? openHub.items.filter(i => picks[i.key]) : []; return p.length ? p : openHub ? openHub.items : []; };
$("#glTask").onclick = () => { const p = openHub.items.filter(i => picks[i.key]); newTask(p.length ? p : openHub.items, openHub.name); };
$("#glAdd").onclick = () => myAdd(glPicked().filter(i => !i.isModel).map(i => i.key));
$("#gby").onchange = () => { kvSet("gby", $("#gby").value); hideList(); buildSphere(); };
$("#mFind").addEventListener("change", () => { const v = splitNo($("#mFind").value).key; if (!v) return; const it = byKey.get(v) || items.find(i => i.key.includes(v)); $("#mFind").value = ""; if (it) { if (mView === "sphere") face(it); showHistory(it); } else toast("Not in this project's register."); });

/* ---------- the history panel ----------
   Under 1500px wide My list takes the history panel's place: asking for a history there closes My list
   (soft = a pick in a list, which only updates the panel behind it). */
const narrow = () => matchMedia("(max-width: 1500px)").matches;
function showHistory(it, keep, soft) {
  sel = it; if (!keep) hideList(); if (!soft && myOpen && narrow()) myShow(false); redraw();
  const side = $("#side");
  const tags = '<div class="tags"><span class="chip"><span class="dot ' + it.st + '"></span>' + ST_NAME[it.st] + "</span>" + (it.rev ? rv(it.rev) : "") + (it.tower ? '<span class="chip">' + esc(it.tower) + "</span>" : "") + (it.typo ? '<span class="chip">' + esc(it.typo) + "</span>" : "") + (it.model ? '<span class="chip">model ' + esc(it.model) + "</span>" : "") + '<span class="chip">' + esc(it.cat) + "</span></div>";
  if (it.isModel) { side.innerHTML = '<div class="code mono">' + esc(it.num) + "</div><h2>" + esc(it.title) + "</h2>" + tags + '<p class="muted">Models are kept for the Tower / Typology / Model look-up, but have no history.</p>'; return; }
  const ev = historyOf(it.key), cn = linksOf(it.key), inMy = MY.includes(it.key);
  side.innerHTML = '<div class="code mono">' + esc(it.num) + "</div><h2>" + esc(it.title) + "</h2>" + tags +
    '<div class="hbtns"><button class="btn sm pri" id="hNew">New task</button><button class="btn sm" id="hChk">Check output</button><button class="btn sm" id="hMy"' + (inMy ? " disabled" : "") + ">" + (inMy ? "In my list" : "Add to my list") + '</button><button class="btn sm ghost" id="hCopy">Copy number</button></div>' +
    "<h3>History</h3>" + (ev.length ? '<ul class="timeline">' + ev.map(e => '<li style="--ev:var(' + e.c + ')"><span class="when">' + esc(e.at ? niceD(e.at) + (e.at.length > 10 ? e.at.slice(10) : "") : "") + "</span><b>" + e.t + '</b><span class="what">' + e.w + "</span></li>").join("") + "</ul>" : '<p class="muted">Nothing yet.</p>') +
    (cn.length ? '<h3>Connected to <span class="muted">' + cn.length + '</span></h3><ul class="links">' + cn.slice(0, 40).map(x => '<li data-ck="' + esc(x.it.key) + '" title="Show its history"><span class="dot ' + x.it.st + '"></span><span class="mono">' + esc(x.it.num) + '</span><span class="why">' + esc(x.it.title) + " &middot; same " + esc(x.why.join(", ")) + "</span></li>").join("") + "</ul>" + (cn.length > 40 ? '<p class="muted small">and ' + (cn.length - 40) + " more</p>" : "") : "");
  $("#hNew").onclick = () => newTask([it], it.num);
  $("#hChk").onclick = async () => { await qcSetAgainst({ kind: "pick", key: it.key }); fcTool("quick"); go("check"); toast("Quick check against " + it.num + ". Add the folder, then Check"); };
  $("#hMy").onclick = () => { myAdd([it.key]); showHistory(it, true); };
  $("#hCopy").onclick = () => navigator.clipboard.writeText(it.num).then(() => toast("Copied " + it.num));
}
$("#side").addEventListener("click", e => { const li = e.target.closest("[data-ck]"); if (!li) return; const it = byKey.get(li.dataset.ck); if (!it) return; if (mView === "sphere") face(it); showHistory(it, true); });

/* ---------- list view: every item, copy cells / rows / columns ---------- */
let mlShown = [], mlSt = "", mlT = 0;
const lastSent = k => (X.sent[k] || []).reduce((b, x) => String(x.tr.date || "") > b ? String(x.tr.date) : b, "");
const taskCodes = k => [...new Set((X.tasks[k] || []).map(x => x.t.code).filter(Boolean))].join(", ");
function mlRender() {
  if (mView !== "list") return;
  const q = $("#mlF").value.trim().toUpperCase(), models = $("#mlModels").checked;
  mlShown = items.filter(it => (models || !it.isModel) && (!mlSt || it.st === mlSt) && (!q || (it.num + " " + it.title + " " + it.tower + " " + it.typo + " " + it.cat + " " + it.model).toUpperCase().includes(q)));
  $("#mlCount").textContent = mlShown.length + " of " + items.length;
  $("#mlBody").innerHTML = mlShown.slice(0, 6000).map((it, i) => { const ls = lastSent(it.key);
    return '<tr data-i="' + i + '"' + (MY.includes(it.key) ? ' class="inmy"' : "") + '><td class="mono">' + esc(it.num) + "</td><td>" + (it.rev ? rv(it.rev) : "") + "</td><td>" + esc(it.title) + "</td><td>" + esc(it.cat) + "</td><td>" + esc(it.tower) + "</td><td>" + esc(it.typo) + "</td><td>" + esc(it.model) + '</td><td><span class="st ' + it.st + '">' + (it.isModel ? "Model" : ST_NAME[it.st]) + '</span></td><td class="num">' + (ls ? niceD(ls) : "") + '</td><td class="mono small">' + esc(taskCodes(it.key)) + "</td></tr>"; }).join("")
    || '<tr><td colspan="10" class="empty">' + (items.length ? "Nothing matches the filter" : "No drawings yet: load a MIDP") + "</td></tr>";
  mlP.reset();
}
function mlPickUI() { const n = mlP.picked().length; $("#mlN").textContent = n ? n + " picked" : "None picked"; }
const mlP = gridPicker($("#mTab"), { id: "mTab", onChange: () => mlPickUI() });
const mlPicked = () => mlP.picked().map(i => mlShown[i]).filter(Boolean);
$("#mlBody").addEventListener("dblclick", e => { const tr = e.target.closest("tr[data-i]"); if (tr && mlShown[+tr.dataset.i]) showHistory(mlShown[+tr.dataset.i], true); });
$("#mlF").addEventListener("input", () => { clearTimeout(mlT); mlT = setTimeout(mlRender, 120); });
$("#mlModels").onchange = mlRender;
$("#mlSt").onclick = e => { const b = e.target.closest("button"); if (!b) return; mlSt = b.dataset.s; $$("#mlSt button").forEach(x => x.setAttribute("aria-pressed", x === b)); mlRender(); };
$("#mlCopy").onclick = () => { if (!mlP.has()) mlP.all(); mlP.copy(); };
$("#mlHist").onclick = () => { const p = mlPicked(); if (!p.length) { toast("Pick a row first"); return; } showHistory(p[0], true); };
$("#mlAdd").onclick = () => { const p = mlPicked().filter(i => !i.isModel); if (!p.length) { toast("Pick rows first: click, drag, Shift, Ctrl"); return; } myAdd(p.map(i => i.key)); };
$("#mlTask").onclick = () => { const p = mlPicked(); newTask(p.length ? p : mlShown, p.length ? "" : $("#mlF").value.trim()); };
function setMView(v) {
  mView = v === "list" ? "list" : "sphere"; kvSet("mview", mView);
  $$("#mSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mView));
  $("#stage").hidden = mView !== "sphere"; $("#mList").hidden = mView !== "list"; $("#gby").hidden = mView !== "sphere"; $("#mLinks").hidden = $("#mStill").hidden = mView !== "sphere";
  if (mView === "list") { hideList(); mlRender(); } else setTimeout(() => { size(); colours(); }, 20);
}
$("#mSeg").onclick = e => { const b = e.target.closest("button"); if (b) setMView(b.dataset.m); };

/* ---------- still and connections ---------- */
function setStill(v) { still = !!v; $("#mStill").setAttribute("aria-pressed", still); redraw(); }
function setLinks(v) { showLinks = !!v; $("#mLinks").setAttribute("aria-pressed", showLinks); $$(".legend .ln-link").forEach(x => x.parentElement.hidden = !showLinks); redraw(); }
$("#mStill").onclick = () => setMotion(!still, true);   // the same switch as Motion in the side menu
$("#mLinks").onclick = () => { setLinks(!showLinks); kvSet("links", showLinks); };

/* ---------- My list: drawings collected for one job, kept per project ---------- */
let MY = [], MY_PID = null, myPick = {}, myAnchor = -1, myOpen = false, myFocus = false;
function myList() { return MY.slice(); }
async function myLoad() { const pid = S.pid; MY_PID = pid; const v = (await kvGet("mylist:" + pid)) || []; if (S.pid !== pid) return; MY = v; myPick = {}; myRender(); }
async function mySetList(next, label) { const prev = MY.slice(), pid = S.pid; MY = next; myPick = {}; await kvSet("mylist:" + pid, MY); myRender(); mlRender();
  undoable(label, async () => { if (S.pid !== pid) return; MY = prev; myPick = {}; await kvSet("mylist:" + pid, MY); myRender(); }); }
async function myAdd(keys) { if (!S.P) { toast("No project yet"); return; } const add = [...new Set(keys)].filter(k => !MY.includes(k)); if (!add.length) { toast(keys.length ? "Already in my list" : "Nothing to add"); return; }
  await mySetList(MY.concat(add), "add " + add.length + " to my list"); toast("Added " + add.length + " to my list (" + MY.length + "). Ctrl+Z takes them out"); }
function myItems() { return MY.map(k => byKey.get(k) || { key: k, num: (S.P && S.P.drawings[k] && S.P.drawings[k].num) || k, title: "No longer in the MIDP", st: "todo", gone: true }); }
function myRender() {
  $("#myN").textContent = MY.length || ""; $("#myCnt").textContent = MY.length + " drawing" + (MY.length === 1 ? "" : "s");
  if (!myOpen) return;
  $("#myList").innerHTML = MY.length ? myItems().map((it, i) => '<li data-i="' + i + '"' + (myPick[it.key] ? ' class="pick"' : "") + ' title="' + esc(it.num + "\n" + it.title) + '"><span class="dot ' + it.st + '"></span><span class="two"><span class="mono">' + esc(it.num) + '</span><span class="muted">' + esc(it.title) + "</span></span></li>").join("") : '<li class="empty muted">Empty. Add drawings from a group list, the list view or a drawing\'s history</li>';
}
function myPickUI() { $$("#myList li[data-i]").forEach(li => li.classList.toggle("pick", !!myPick[MY[+li.dataset.i]])); const n = Object.keys(myPick).length; $("#myCnt").textContent = (n ? n + " picked of " : "") + MY.length + " drawing" + (MY.length === 1 ? "" : "s"); }
function myShow(on) { myOpen = !!on; $("#myTray").hidden = !myOpen; $(".mbody").classList.toggle("tray", myOpen); $("#myBtn").setAttribute("aria-pressed", myOpen); kvSet("myOpen", myOpen); myRender(); if (mView === "sphere") setTimeout(size, 20); }
$("#myBtn").onclick = () => myShow(!myOpen);
$("#myClose").onclick = () => myShow(false);
$("#myTray").addEventListener("pointerdown", () => { myFocus = true; });
addEventListener("pointerdown", e => { if (!e.target.closest || !e.target.closest("#myTray")) myFocus = false; }, true);
$("#myList").onclick = e => { const li = e.target.closest("li[data-i]"); if (!li) return; const i = +li.dataset.i, k = MY[i];
  if (e.shiftKey && myAnchor >= 0) { for (let j = Math.min(myAnchor, i); j <= Math.max(myAnchor, i); j++) myPick[MY[j]] = 1; }
  else if (e.ctrlKey || e.metaKey) { myPick[k] ? delete myPick[k] : myPick[k] = 1; myAnchor = i; }
  else { const only = myPick[k] && Object.keys(myPick).length === 1; myPick = {}; if (!only) myPick[k] = 1; myAnchor = i; const it = byKey.get(k); if (it && !only && !narrow()) showHistory(it, true, true); }
  myPickUI(); };
const myPicked = () => { const p = MY.filter(k => myPick[k]); return p.length ? p : MY.slice(); };
$("#myTask").onclick = () => { if (!MY.length) { toast("My list is empty"); return; } newTask(myItems().filter(i => myPicked().includes(i.key) && !i.gone), "My list"); };
$("#myCheck").onclick = async () => { if (!MY.length) { toast("My list is empty"); return; } await qcSetAgainst({ kind: "list" }); fcTool("quick"); go("check"); toast("Quick check against my list (" + MY.length + "). Add the folder, then Check"); };
$("#myCopy").onclick = () => { const L = myItems().filter(i => myPicked().includes(i.key)).map(i => i.num); if (!L.length) { toast("My list is empty"); return; } navigator.clipboard.writeText(L.join("\r\n")).then(() => toast("Copied " + L.length + " number" + (L.length === 1 ? "" : "s"))); };
$("#myOut").onclick = () => { const p = MY.filter(k => myPick[k]); if (!p.length) { toast("Pick the drawings to take out"); return; } mySetList(MY.filter(k => !myPick[k]), "take " + p.length + " out of my list"); toast(p.length + " taken out. Ctrl+Z puts them back"); };
$("#myClear").onclick = () => { if (!MY.length) return; const n = MY.length; mySetList([], "clear my list"); toast("My list cleared (" + n + "). Ctrl+Z puts it back"); };
$("#mySet").onclick = async () => {
  if (!MY.length) { toast("My list is empty"); return; } if (!S.P) return;
  const name = await askText("Save my list as a My set", "Name (like T1 serviced units)"); if (!name) return;
  const set = { id: "s" + Date.now().toString(36), name, keys: myPicked(), made: today() }, pid = S.pid;
  try {
    const o = await update(regPath(pid), p => { p.sets = p.sets || []; p.sets.push(set); });
    if (S.pid === pid) S.P.sets = o.sets; diary("register", "My set made from my list: " + name + " (" + set.keys.length + " drawings)");
    toast("Saved as My set “" + name + "”. The toolbox shows it in My sets");
    undoable("My set " + name, async () => { const o2 = await update(regPath(pid), p => { p.sets = (p.sets || []).filter(s => s.id !== set.id); }); if (S.pid === pid) S.P.sets = o2.sets; });
  } catch (e) { toast(e.message); }
};
async function initMemory() {
  $("#gby").value = (await kvGet("gby")) || "cat";
  const mo = await kvGet("motion"), st = await kvGet("still"), ln = await kvGet("links");
  setMotion(mo ? mo === "still" : st == null ? calm : !!st, false); setLinks(ln == null ? true : ln);
  setMView((await kvGet("mview")) || "sphere"); myShow(!!(await kvGet("myOpen")));
}
addEventListener("resize", () => { size(); colours(); });
