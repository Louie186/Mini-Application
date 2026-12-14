/* ---------- Memory: the sphere of every deliverable in the register ---------- */
let items = [], hubs = [], picks = {}, openHub = null, sel = null, anchor = -1;
const cv = $("#cv"), cx = cv.getContext("2d"), DPR = Math.min(devicePixelRatio || 1, 2);
let W = 0, H = 0, rotY = .5, rotX = -.25, drag = null, hoverHub = null, proj = [], hubProj = [], t0 = performance.now(), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ST_NAME = { todo: "not started", warn: "in progress", ok: "issued", bad: "overdue" };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
function groupKey(it, by) { if (by === "st") return ST_NAME[it.st]; if (by === "model") return it.isModel ? "models" : it.model || "(no model)"; return it[by] || "(not set)"; }
function buildSphere() {
  const by = $("#gby").value, list = drawings(), groups = new Map();
  for (const it of list) { const g = it.isModel && by === "cat" ? it.cat : groupKey(it, by); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(it); }
  const names = [...groups.keys()];
  hubs = names.map((name, gi) => { const phi = Math.acos(1 - 2 * (gi + .5) / names.length), th = Math.PI * (1 + Math.sqrt(5)) * gi; return { name, x: Math.sin(phi) * Math.cos(th), y: Math.cos(phi), z: Math.sin(phi) * Math.sin(th), items: groups.get(name) }; });
  items = [];
  const spread = Math.min(.72, 1.4 / Math.sqrt(names.length + 1));
  for (const h of hubs) h.items.forEach(it => {
    const a = hash(it.key) * 6.283, s = spread * (.35 + hash(it.key + "r") * .65), nx = h.x + Math.cos(a) * s * (1 - h.x * h.x * .5), ny = h.y + Math.sin(a) * s, nz = h.z + (hash(it.key + "z") - .5) * s;
    const l = Math.hypot(nx, ny, nz); Object.assign(it, { x: nx / l, y: ny / l, z: nz / l, group: h.name, pri: it.st === "bad" ? 3 : it.st === "warn" ? 2 : 1, id: items.length }); items.push(it);
  });
  $("#nMem").textContent = items.length || "";
  $("#mFindL").innerHTML = items.slice(0, 3000).map(i => '<option value="' + esc(i.num) + '">' + esc(i.title) + "</option>").join("");
  if (openHub) { const h = hubs.find(x => x.name === openHub.name); if (h) showList(h); else hideList(); }
  if (sel) { const it = items.find(i => i.key === sel.key); if (it) showHistory(it, true); else sel = null; }
}
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
let C = {}; function colours() { C = {}; ["--text", "--muted", "--accent", "--accent2", "--ok", "--warn", "--bad", "--todo", "--line2", "--panel", "--glow"].forEach(k => C[k] = css(k)); }
function size() { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0); }
function P3(p, R) { const cy = Math.cos(rotY), sy = Math.sin(rotY), cr = Math.cos(rotX), sx = Math.sin(rotX); let x = p.x * cy - p.z * sy, z = p.x * sy + p.z * cy; const y = p.y * cr - z * sx; z = p.y * sx + z * cr; const f = 2.6 / (2.6 + z); return { x: W / 2 + x * R * f, y: H / 2 + y * R * f, z, f }; }
function frame(now) {
  requestAnimationFrame(frame);
  if (!$("#v-memory").classList.contains("on") || !W) return;
  const t = (now - t0) / 1000, R = Math.min(W, H) * .36 * Math.min(1, .55 + t * .9);
  if (!drag && !calm && !openHub) rotY += .0016;
  cx.clearRect(0, 0, W, H);
  const g = cx.createRadialGradient(W / 2 - R * .3, H / 2 - R * .35, R * .1, W / 2, H / 2, R * 1.05); g.addColorStop(0, C["--glow"] || "transparent"); g.addColorStop(1, "transparent");
  cx.fillStyle = g; cx.beginPath(); cx.arc(W / 2, H / 2, R, 0, 6.283); cx.fill();
  cx.strokeStyle = C["--line2"]; cx.globalAlpha = .7; cx.lineWidth = 1; cx.beginPath(); cx.arc(W / 2, H / 2, R, 0, 6.283); cx.stroke();
  cx.setLineDash([2, 5]); cx.globalAlpha = .35;
  for (let k = -2; k <= 2; k++) { const la = k * .5, rr = Math.cos(la); cx.beginPath(); for (let a = 0; a <= 64; a++) { const q = P3({ x: rr * Math.cos(a / 64 * 6.283), y: Math.sin(la), z: rr * Math.sin(a / 64 * 6.283) }, R); a ? cx.lineTo(q.x, q.y) : cx.moveTo(q.x, q.y); } cx.stroke(); }
  cx.setLineDash([]);
  if (!items.length) { cx.globalAlpha = 1; cx.fillStyle = C["--muted"]; cx.font = "13px " + css("--font"); cx.textAlign = "center"; cx.fillText(S.P ? "No drawings yet: load a MIDP." : "No project yet: load a MIDP to start one.", W / 2, H / 2); return; }
  hubProj = hubs.map(h => ({ h, p: P3(h, R) })); const hp = {}; hubProj.forEach(o => hp[o.h.name] = o.p);
  proj = items.map(it => ({ it, p: P3(it, R) }));
  cx.lineWidth = 1;
  for (const o of proj) { const h = hp[o.it.group], on = openHub && openHub.name === o.it.group; cx.globalAlpha = (on ? .55 : items.length > 400 ? .07 : .14) * (o.p.z < 0 ? 1 : .35); cx.strokeStyle = on ? C["--accent2"] : C["--muted"]; cx.beginPath(); cx.moveTo(h.x, h.y); cx.quadraticCurveTo((h.x + o.p.x) / 2 + (W / 2 - (h.x + o.p.x) / 2) * .08, (h.y + o.p.y) / 2 + (H / 2 - (h.y + o.p.y) / 2) * .08, o.p.x, o.p.y); cx.stroke(); }
  if (!calm) { const pi = Math.floor(t * .7) % proj.length, pt = (t * .7) % 1, po = proj[pi], ph = hp[po.it.group]; cx.globalAlpha = .9; cx.fillStyle = C["--accent2"]; cx.beginPath(); cx.arc(ph.x + (po.p.x - ph.x) * pt, ph.y + (po.p.y - ph.y) * pt, 2, 0, 6.283); cx.fill(); }
  proj.slice().sort((a, b) => b.p.z - a.p.z).forEach(o => {
    const it = o.it, r = (1.6 + it.pri * .8) * o.p.f, back = o.p.z > 0, col = C["--" + it.st];
    cx.globalAlpha = back ? .3 : 1; cx.fillStyle = col;
    if (it.isModel) { cx.strokeStyle = col; cx.lineWidth = 1.4; cx.beginPath(); cx.rect(o.p.x - r, o.p.y - r, r * 2, r * 2); cx.stroke(); }
    else { cx.beginPath(); cx.arc(o.p.x, o.p.y, r, 0, 6.283); cx.fill(); }
    if (it.st === "bad" && !back && !calm) { const w = (t * .8 + it.id * .1) % 1; cx.globalAlpha = (1 - w) * .6; cx.strokeStyle = col; cx.lineWidth = 1; cx.beginPath(); cx.arc(o.p.x, o.p.y, r + w * 10, 0, 6.283); cx.stroke(); }
    if (it.fresh && !back) { cx.globalAlpha = .9; cx.strokeStyle = C["--accent2"]; cx.lineWidth = 1; cx.beginPath(); cx.arc(o.p.x, o.p.y, r + 3, 0, 6.283); cx.stroke(); }
    if (picks[it.key] || (sel && sel.key === it.key)) { cx.globalAlpha = 1; cx.strokeStyle = C["--text"]; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(o.p.x, o.p.y, r + 4 + Math.sin(t * 4), 0, 6.283); cx.stroke(); }
  });
  cx.font = "500 12px " + css("--font");
  for (const o of hubProj) {
    const back = o.p.z > .2, txt = o.h.name + "  " + o.h.items.length, w = cx.measureText(txt).width + 22, on = hoverHub === o.h || openHub === o.h;
    o.box = { x: o.p.x - w / 2, y: o.p.y - 30, w, h: 22 };
    cx.globalAlpha = back ? .35 : 1; cx.fillStyle = C["--panel"]; cx.strokeStyle = on ? C["--accent2"] : C["--line2"]; cx.lineWidth = 1;
    cx.beginPath(); cx.roundRect(o.box.x, o.box.y, w, 22, 11); cx.fill(); cx.stroke();
    cx.fillStyle = on ? C["--accent2"] : C["--text"]; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(txt, o.p.x, o.p.y - 19);
    cx.fillStyle = C["--accent2"]; cx.beginPath(); cx.arc(o.p.x, o.p.y, 3, 0, 6.283); cx.fill();
  }
  cx.globalAlpha = 1;
  if (openHub) placeList();
}
function hitHub(x, y) { for (let i = hubProj.length - 1; i >= 0; i--) { const b = hubProj[i].box; if (b && hubProj[i].p.z < .2 && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return hubProj[i].h; } return null; }
function hitDot(x, y) { let best = null, d = 12; for (const o of proj) { if (o.p.z > .1) continue; const dd = Math.hypot(o.p.x - x, o.p.y - y); if (dd < d) { d = dd; best = o.it; } } return best; }
cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, ry: rotY, rx: rotX, moved: false }; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; rotY = drag.ry + dx * .006; rotX = Math.max(-1.2, Math.min(1.2, drag.rx + dy * .006)); return; }
  hoverHub = hitHub(x, y); cv.style.cursor = hoverHub || hitDot(x, y) ? "pointer" : "grab"; };
cv.onpointerup = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, moved = drag && drag.moved; drag = null; if (moved) return;
  const h = hitHub(x, y); if (h) { showList(h); return; } const it = hitDot(x, y); if (it) { showHistory(it); return; } hideList(); };
/* turn the sphere so a drawing faces you */
function face(it) { rotY = Math.atan2(it.x, -it.z); rotX = Math.max(-1.2, Math.min(1.2, Math.atan2(-it.y, Math.hypot(it.x, it.z)) * .9)); }

/* ---------- group list: click a ring's name, pick items easily ---------- */
function showList(h) { openHub = h; picks = {}; anchor = -1; $("#glName").textContent = h.name; $("#glN").textContent = h.items.length + " items";
  $("#glList").innerHTML = h.items.map((it, i) => '<li data-i="' + i + '" style="animation-delay:' + Math.min(i, 30) * 18 + 'ms"><span class="dot ' + it.st + '"></span><span><span class="mono">' + esc(it.num) + "</span>  " + esc(it.title) + "</span></li>").join("");
  $("#gl").classList.add("on"); pickUI(); }
function placeList() { const o = hubProj.find(x => x.h === openHub), gl = $("#gl"); if (!o) return; const x = Math.min(Math.max(10, o.p.x + 16), W - 340), y = Math.max(10, Math.min(o.p.y - 10, H - 370)); gl.style.left = x + "px"; gl.style.top = y + "px"; }
function hideList() { openHub = null; picks = {}; $("#gl").classList.remove("on"); }
function pickUI() { let n = 0; $$("#glList li").forEach(li => { const it = openHub.items[+li.dataset.i]; li.classList.toggle("pick", !!picks[it.key]); if (picks[it.key]) n++; }); $("#glPick").textContent = n ? n + " picked" : "click, Ctrl, Shift, Ctrl+A"; }
$("#glList").onclick = e => { const li = e.target.closest("li"); if (!li) return; const i = +li.dataset.i, it = openHub.items[i];
  if (e.shiftKey && anchor >= 0) { for (let k = Math.min(anchor, i); k <= Math.max(anchor, i); k++) picks[openHub.items[k].key] = 1; }
  else if (e.ctrlKey || e.metaKey) { picks[it.key] ? delete picks[it.key] : picks[it.key] = 1; anchor = i; }
  else { picks = {}; picks[it.key] = 1; anchor = i; showHistory(it, true); }
  pickUI(); };
$("#glClose").onclick = hideList;
$("#glHist").onclick = () => { const p = openHub.items.filter(i => picks[i.key]); if (p[0]) showHistory(p[0], true); };
$("#glTask").onclick = () => { const p = openHub.items.filter(i => picks[i.key]); newTask(p.length ? p : openHub.items, openHub.name); };
$("#gby").onchange = () => { kvSet("gby", $("#gby").value); hideList(); buildSphere(); };
$("#mFind").addEventListener("change", () => { const v = splitNo($("#mFind").value).key; const it = items.find(i => i.key === v) || items.find(i => i.key.includes(v)); $("#mFind").value = ""; if (it) { face(it); showHistory(it); } else toast("Not in this project's register."); });

/* ---------- the history panel ---------- */
function showHistory(it, keep) {
  sel = it; if (!keep) hideList();
  const side = $("#side"), d = it.d;
  const tags = '<div class="tags"><span class="chip"><span class="dot ' + it.st + '"></span>' + ST_NAME[it.st] + "</span>" + (it.rev ? '<span class="chip">rev ' + esc(it.rev) + "</span>" : "") + (it.tower ? '<span class="chip">' + esc(it.tower) + "</span>" : "") + (it.typo ? '<span class="chip">' + esc(it.typo) + "</span>" : "") + (it.model ? '<span class="chip">model ' + esc(it.model) + "</span>" : "") + '<span class="chip">' + esc(it.cat) + "</span></div>";
  if (it.isModel) { side.innerHTML = '<div class="code mono">' + esc(it.num) + "</div><h2>" + esc(it.title) + "</h2>" + tags + '<p class="muted">Models are kept for the Tower / Typology / Model look-up, but have no history.</p>'; return; }
  const ev = historyOf(it.key);
  side.innerHTML = '<div class="code mono">' + esc(it.num) + "</div><h2>" + esc(it.title) + "</h2>" + tags +
    '<div class="row" style="margin:12px 0 4px"><button class="btn sm pri" id="hNew">new task</button><button class="btn sm" id="hChk">check output</button><button class="btn sm" id="hCopy">copy number</button></div>' +
    "<h3>history</h3>" + (ev.length ? '<ul class="timeline">' + ev.map((e, i) => '<li style="--ev:var(' + e.c + ");animation-delay:" + Math.min(i, 20) * 50 + 'ms"><span class="when">' + esc(e.at ? niceD(e.at) + (e.at.length > 10 ? e.at.slice(10) : "") : "") + "</span><b>" + e.t + '</b><span class="what">' + e.w + "</span></li>").join("") + "</ul>" : '<p class="muted">Nothing yet.</p>');
  $("#hNew").onclick = () => newTask([it], it.num);
  $("#hChk").onclick = () => { CK.against = "pick:" + it.key; go("check"); };
  $("#hCopy").onclick = () => navigator.clipboard.writeText(it.num).then(() => toast("Copied " + it.num));
}
addEventListener("resize", () => { size(); colours(); });
