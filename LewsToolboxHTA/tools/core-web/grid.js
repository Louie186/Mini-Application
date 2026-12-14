/* ---------- tables you can copy from, like the toolbox's Quick check ----------
   Drag over cells (any direction) = a block; click a heading = the whole column; Shift extends;
   Ctrl + click or drag adds another block; Ctrl+A = everything; Esc = nothing; Ctrl+C copies (tabs, for Excel).
   Right-click a heading = show / hide columns; drag a heading's right edge = its width (both remembered).
   The rows a block touches are the "picked" rows the buttons work on. Only classes change: still view. */
let GRID_ON = null;   // the table Ctrl+C / Ctrl+A / Esc go to
function popMenu(x, y, list) {
  let m = $("#pmenu"); if (!m) { m = document.createElement("div"); m.id = "pmenu"; m.className = "pmenu"; document.body.appendChild(m); }
  m.innerHTML = list.map((it, i) => it === "-" ? "<hr>" : '<button data-i="' + i + '"' + (it.on ? ' class="on"' : "") + ">" + it.label + "</button>").join("");
  m.style.left = Math.min(x, innerWidth - 260) + "px"; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 8 || y) + "px"; m.hidden = false;
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return; const it = list[+b.dataset.i]; if (!it.keep) m.hidden = true; it.fn(); };
  setTimeout(() => addEventListener("pointerdown", function off(e) { if (!m.contains(e.target)) { m.hidden = true; removeEventListener("pointerdown", off, true); } }, true), 0);
}
function gridPicker(table, opt = {}) {
  const id = opt.id || table.id, tbody = table.tBodies[0], thead = table.tHead;
  let B = [], drag = false, hide = {}, widths = {};
  const rows = () => [...tbody.querySelectorAll("tr[data-i]")];
  const ncols = () => (thead && thead.rows[0] ? thead.rows[0].cells.length : 0);
  const vis = () => { const o = []; for (let c = 0; c < ncols(); c++) if (!hide[c]) o.push(c); return o; };
  function style() {
    let s = $("#gs-" + id); if (!s) { s = document.createElement("style"); s.id = "gs-" + id; document.head.appendChild(s); }
    s.textContent = Object.keys(hide).filter(c => hide[c]).map(c => "#" + table.id + " tr > :nth-child(" + (+c + 1) + "){display:none}").join("");
    const ths = thead && thead.rows[0] ? [...thead.rows[0].cells] : [];
    ths.forEach((th, c) => { th.style.width = widths[c] ? widths[c] + "px" : ""; if (!th.querySelector(".crz")) th.insertAdjacentHTML("beforeend", '<span class="crz" data-crz="' + c + '"></span>'); });
    table.classList.toggle("fixed", Object.keys(widths).length > 0);
  }
  (async () => { const s = (await kvGet("grid:" + id)) || {}; hide = s.hide || {}; widths = s.widths || {}; style(); })();
  const keep = () => kvSet("grid:" + id, { hide, widths });
  function cellOf(t) { const td = t.closest && t.closest("td"); const tr = td && td.closest("tr[data-i]"); if (!tr || !tbody.contains(tr)) return null; return { r: rows().indexOf(tr), c: td.cellIndex }; }
  function paint() {
    const R = rows(), on = new Set();
    R.forEach((tr, r) => { let any = false; [...tr.cells].forEach((td, c) => { const hit = B.some(b => r >= Math.min(b.r0, b.r1) && r <= Math.max(b.r0, b.r1) && c >= Math.min(b.c0, b.c1) && c <= Math.max(b.c0, b.c1)); td.classList.toggle("cs", hit); if (hit) any = true; }); tr.classList.toggle("pick", any); if (any) on.add(r); });
    if (opt.onChange) opt.onChange();
  }
  tbody.addEventListener("mousedown", e => {
    if (e.button !== 0 || e.target.closest("button,input,select,a,textarea")) return; const p = cellOf(e.target); if (!p) return; GRID_ON = api;
    if (e.shiftKey && B.length) { const b = B[B.length - 1]; b.r1 = p.r; b.c1 = p.c; }
    else if (e.ctrlKey || e.metaKey) B.push({ r0: p.r, c0: p.c, r1: p.r, c1: p.c });
    else { const b = B.length === 1 ? B[0] : null; if (b && b.r0 === p.r && b.r1 === p.r && b.c0 === p.c && b.c1 === p.c && !opt.keepOne) { B = []; paint(); return; } B = [{ r0: p.r, c0: p.c, r1: p.r, c1: p.c }]; }
    drag = true; paint(); e.preventDefault();
  });
  tbody.addEventListener("mouseover", e => { if (!drag || !B.length) return; if (e.buttons === 0) { drag = false; return; } const p = cellOf(e.target); if (!p) return; const b = B[B.length - 1]; if (b.r1 !== p.r || b.c1 !== p.c) { b.r1 = p.r; b.c1 = p.c; paint(); } });
  addEventListener("mouseup", () => { drag = false; });
  if (thead) {
    let rz = null;
    thead.addEventListener("mousedown", e => {
      const z = e.target.closest("[data-crz]"); const th = e.target.closest("th"); if (!th) return; GRID_ON = api;
      if (z) { rz = { c: +z.dataset.crz, x: e.clientX, w: th.offsetWidth }; e.preventDefault(); return; }
      if (e.button !== 0) return; const c = th.cellIndex, n = rows().length - 1; if (n < 0) return;
      if (e.shiftKey && B.length) B[B.length - 1].c1 = c; else if (e.ctrlKey || e.metaKey) B.push({ r0: 0, r1: n, c0: c, c1: c }); else B = [{ r0: 0, r1: n, c0: c, c1: c }];
      paint(); e.preventDefault();
    });
    addEventListener("mousemove", e => { if (!rz) return; if (e.buttons === 0) { rz = null; keep(); return; } widths[rz.c] = Math.max(40, rz.w + e.clientX - rz.x); style(); });
    addEventListener("mouseup", () => { if (rz) { rz = null; keep(); } });
    thead.addEventListener("dblclick", e => { if (e.target.closest("[data-crz]")) { widths = {}; style(); keep(); } });
    thead.addEventListener("contextmenu", e => { e.preventDefault(); colMenu(e.clientX, e.clientY); });
  }
  tbody.addEventListener("contextmenu", e => { const p = cellOf(e.target); if (!p) return; e.preventDefault(); if (!B.some(b => p.r >= Math.min(b.r0, b.r1) && p.r <= Math.max(b.r0, b.r1))) { B = [{ r0: p.r, c0: p.c, r1: p.r, c1: p.c }]; paint(); }
    popMenu(e.clientX, e.clientY, [{ label: "Copy <span class=\"kc\">Ctrl</span> <span class=\"kc\">C</span>", fn: () => api.copy() }, { label: "Copy whole rows", fn: () => api.copy(true) }, { label: "Copy with headings", fn: () => api.copy(true, true) }, "-", { label: "Show / hide columns", fn: () => colMenu(e.clientX, e.clientY) }].concat(opt.menu ? opt.menu(api) : [])); });
  function colMenu(x, y) {
    const names = thead ? [...thead.rows[0].cells].map(th => th.textContent.trim() || "(no name)") : [];
    popMenu(x, y, names.map((n, c) => ({ label: (hide[c] ? "&#9744; " : "&#9745; ") + esc(n), keep: true, fn: () => { if (!hide[c] && vis().length < 2) { toast("Keep at least one column"); return; } if (hide[c]) delete hide[c]; else hide[c] = 1; style(); keep(); colMenu(x, y); } }))
      .concat(["-", { label: "Show all and reset the widths", fn: () => { hide = {}; widths = {}; style(); keep(); } }]));
  }
  const cellText = td => (td ? td.innerText : "").replace(/\s+/g, " ").trim();
  const api = {
    table,
    picked() { const R = rows(), o = []; R.forEach((tr, r) => { if (tr.classList.contains("pick")) o.push(+tr.dataset.i); }); return o; },
    all() { const n = rows().length; B = n ? [{ r0: 0, r1: n - 1, c0: 0, c1: ncols() - 1 }] : []; GRID_ON = api; paint(); },
    none() { B = []; paint(); },
    reset() { B = []; style(); if (opt.onChange) opt.onChange(); },
    has: () => B.length > 0,
    copy(whole, heads) {
      if (!B.length) { toast("Pick cells first: drag over them, or click a heading"); return; }
      const R = rows(), rs = [...new Set(B.flatMap(b => { const o = []; for (let r = Math.min(b.r0, b.r1); r <= Math.max(b.r0, b.r1); r++) o.push(r); return o; }))].sort((a, b) => a - b);
      let cs = whole ? vis() : vis().filter(c => B.some(b => c >= Math.min(b.c0, b.c1) && c <= Math.max(b.c0, b.c1)));
      const lines = rs.map(r => cs.map(c => cellText(R[r] && R[r].cells[c])).join("\t"));
      if (heads && thead) lines.unshift(cs.map(c => cellText(thead.rows[0].cells[c])).join("\t"));
      navigator.clipboard.writeText(lines.join("\r\n")).then(() => toast("Copied " + rs.length + " line" + (rs.length === 1 ? "" : "s") + (cs.length > 1 ? ", " + cs.length + " columns" : "")), () => toast("Couldn't copy"));
    }
  };
  return api;
}
