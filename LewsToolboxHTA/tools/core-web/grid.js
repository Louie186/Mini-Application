/* ---------- tables you can copy from, like the toolbox's Quick check ----------
   Drag over cells (any direction) = a block; click a heading = the whole column; Shift extends;
   Ctrl + click or drag adds another block; Ctrl+A = everything; Esc = nothing; Ctrl+C copies (tabs, for Excel).
   Right-click a heading = show / hide columns; drag a heading's right edge = its width (both remembered).
   The rows a block touches are the "picked" rows the buttons work on. Only classes change: still view.
   A plain click (or Ctrl+click, Shift+click from it, Ctrl+A) picks whole rows: no cell box. The cell box shows only
   after a drag to a second cell or a heading click. Copy: a row picked whole gives all its shown cells; scattered
   blocks give one grid (the columns of all blocks), with a blank where that row's cell was not picked. */
let GRID_ON = null;   // the table Ctrl+C / Ctrl+A / Esc go to
/* a small menu at x, y (up = its bottom at y). Measured while shown but invisible, then kept 8px inside the window; long menus scroll */
function popMenu(x, y, list, up) {
  let m = $("#pmenu"); if (!m) { m = document.createElement("div"); m.id = "pmenu"; m.className = "pmenu"; document.body.appendChild(m); }
  m.innerHTML = list.map((it, i) => it === "-" ? "<hr>" : it.head ? '<div class="mg">' + esc(it.head) + "</div>" : '<button data-i="' + i + '"' + (it.on ? ' class="on"' : "") + (it.attr ? " " + it.attr : "") + ">" + it.label + "</button>").join("");
  m.style.maxHeight = (innerHeight - 16) + "px"; m.style.visibility = "hidden"; m.style.left = "0px"; m.style.top = "0px"; m.hidden = false;
  const w = m.offsetWidth, h = m.offsetHeight, M = 8;
  m.style.left = Math.max(M, Math.min(x, innerWidth - w - M)) + "px";
  m.style.top = Math.max(M, Math.min(up ? y - h - 4 : y, innerHeight - h - M)) + "px"; m.style.visibility = "";
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return; const it = list[+b.dataset.i]; if (!it.keep) m.hidden = true; it.fn(); };
  setTimeout(() => addEventListener("pointerdown", function off(e) { if (!m.contains(e.target)) { m.hidden = true; removeEventListener("pointerdown", off, true); } }, true), 0);
}
function gridPicker(table, opt = {}) {
  const id = opt.id || table.id, tbody = table.tBodies[0], thead = table.tHead;
  let B = [], drag = false, hide = {}, widths = {}, auto = {};
  const rows = () => [...tbody.querySelectorAll("tr[data-i]")];
  const ncols = () => (thead && thead.rows[0] ? thead.rows[0].cells.length : 0);
  const isHid = c => hide[c] != null ? !!hide[c] : !!auto[c];   // hidden by Lew, else hidden because empty
  const vis = () => { const o = []; for (let c = 0; c < ncols(); c++) if (!isHid(c)) o.push(c); return o; };
  function style() {
    let s = $("#gs-" + id); if (!s) { s = document.createElement("style"); s.id = "gs-" + id; document.head.appendChild(s); }
    const H = []; for (let c = 0; c < ncols(); c++) if (isHid(c)) H.push(c);
    s.textContent = H.map(c => "#" + table.id + " tr > :nth-child(" + (+c + 1) + "){display:none}").join("");
    const ths = thead && thead.rows[0] ? [...thead.rows[0].cells] : [];
    ths.forEach((th, c) => { th.style.width = widths[c] ? widths[c] + "px" : ""; if (!th.querySelector(".crz")) th.insertAdjacentHTML("beforeend", '<span class="crz" data-crz="' + c + '"></span>'); });
    table.classList.toggle("fixed", Object.keys(widths).length > 0);
  }
  (async () => { const s = (await kvGet("grid:" + id)) || {}; hide = s.hide || {}; widths = s.widths || {}; style(); })();
  const keep = () => kvSet("grid:" + id, { hide, widths });
  function cellOf(t) { const td = t.closest && t.closest("td"); const tr = td && td.closest("tr[data-i]"); if (!tr || !tbody.contains(tr)) return null; return { r: rows().indexOf(tr), c: td.cellIndex }; }
  const inR = (b, r) => r >= Math.min(b.r0, b.r1) && r <= Math.max(b.r0, b.r1), inC = (b, c) => c >= Math.min(b.c0, b.c1) && c <= Math.max(b.c0, b.c1);
  function paint() {
    rows().forEach((tr, r) => { const on = B.filter(b => inR(b, r)); tr.classList.toggle("pick", on.length > 0); const cells = on.filter(b => !b.row);
      [...tr.cells].forEach((td, c) => td.classList.toggle("cs", cells.some(b => inC(b, c)))); });
    if (opt.onChange) opt.onChange();
  }
  tbody.addEventListener("mousedown", e => {
    if (e.button !== 0 || e.target.closest("button,input,select,a,textarea")) return; const p = cellOf(e.target); if (!p) return; GRID_ON = api;
    if (e.shiftKey && B.length) { const b = B[B.length - 1]; b.r1 = p.r; b.c1 = p.c; }
    else if (e.ctrlKey || e.metaKey) B.push({ r0: p.r, c0: p.c, r1: p.r, c1: p.c, row: true });
    else { const b = B.length === 1 ? B[0] : null; if (b && b.row && b.r0 === p.r && b.r1 === p.r && !opt.keepOne) { B = []; paint(); return; } B = [{ r0: p.r, c0: p.c, r1: p.r, c1: p.c, row: true }]; }
    drag = true; paint(); e.preventDefault();
  });
  tbody.addEventListener("mouseover", e => { if (!drag || !B.length) return; if (e.buttons === 0) { drag = false; return; } const p = cellOf(e.target); if (!p) return; const b = B[B.length - 1]; if (b.r1 !== p.r || b.c1 !== p.c) { b.r1 = p.r; b.c1 = p.c; b.row = false; paint(); } });
  addEventListener("mouseup", () => { drag = false; });
  if (thead) {
    let rz = null;
    thead.addEventListener("mousedown", e => {
      const z = e.target.closest("[data-crz]"); const th = e.target.closest("th"); if (!th) return; GRID_ON = api;
      if (z) { rz = { c: +z.dataset.crz, x: e.clientX, w: th.offsetWidth }; e.preventDefault(); return; }
      if (e.button !== 0) return; const c = th.cellIndex, n = rows().length - 1; if (n < 0) return;
      if (e.shiftKey && B.length) { const b = B[B.length - 1]; b.c1 = c; b.row = false; } else if (e.ctrlKey || e.metaKey) B.push({ r0: 0, r1: n, c0: c, c1: c }); else B = [{ r0: 0, r1: n, c0: c, c1: c }];
      paint(); e.preventDefault();
    });
    addEventListener("mousemove", e => { if (!rz) return; if (e.buttons === 0) { rz = null; keep(); return; } widths[rz.c] = Math.max(40, rz.w + e.clientX - rz.x); style(); });
    addEventListener("mouseup", () => { if (rz) { rz = null; keep(); } });
    thead.addEventListener("dblclick", e => { if (e.target.closest("[data-crz]")) { widths = {}; style(); keep(); } });
    thead.addEventListener("contextmenu", e => { e.preventDefault(); colMenu(e.clientX, e.clientY); });
  }
  tbody.addEventListener("contextmenu", e => { const p = cellOf(e.target); if (!p) return; e.preventDefault(); if (!B.some(b => inR(b, p.r))) { B = [{ r0: p.r, c0: p.c, r1: p.r, c1: p.c, row: true }]; paint(); }
    popMenu(e.clientX, e.clientY, [{ label: "Copy <span class=\"kc\">Ctrl</span> <span class=\"kc\">C</span>", fn: () => api.copy() }, { label: "Copy whole rows", fn: () => api.copy(true) }, { label: "Copy with headings", fn: () => api.copy(true, true) }, "-", { label: "Show / hide columns", fn: () => colMenu(e.clientX, e.clientY) }].concat(opt.menu ? opt.menu(api) : [])); });
  function colMenu(x, y) {
    const names = thead ? [...thead.rows[0].cells].map(th => th.textContent.trim() || "(no name)") : [];
    popMenu(x, y, names.map((n, c) => ({ label: (isHid(c) ? "&#9744; " : "&#9745; ") + esc(n), keep: true, fn: () => { const h = isHid(c); if (!h && vis().length < 2) { toast("Keep at least one column"); return; } hide[c] = h ? 0 : 1; style(); keep(); colMenu(x, y); } }))
      .concat(["-", { label: "Show all and reset the widths", fn: () => { hide = {}; for (let c = 0; c < ncols(); c++) hide[c] = 0; widths = {}; style(); keep(); } }]));
  }
  const cellText = td => (td ? td.innerText : "").replace(/\s+/g, " ").trim();
  const api = {
    table,
    picked() { const R = rows(), o = []; R.forEach((tr, r) => { if (tr.classList.contains("pick")) o.push(+tr.dataset.i); }); return o; },
    all() { const n = rows().length; B = n ? [{ r0: 0, r1: n - 1, c0: 0, c1: ncols() - 1, row: true }] : []; GRID_ON = api; paint(); },
    /* columns hidden because they are empty (until Lew shows or hides them himself) */
    autoHide(cols) { const a = {}; cols.forEach(c => a[c] = 1); if (JSON.stringify(a) === JSON.stringify(auto)) return; auto = a; style(); },
    none() { B = []; paint(); },
    /* pick these rows (indexes among the data rows), as plain clicks would */
    pickRows(L) { B = L.map(r => ({ r0: r, r1: r, c0: 0, c1: 0, row: true })); paint(); },
    reset() { B = []; style(); if (opt.onChange) opt.onChange(); },
    has: () => B.length > 0,
    copy(whole, heads) {
      if (!B.length) { toast("Pick cells first: drag over them, or click a heading"); return; }
      const R = rows(), V = vis(), rs = [...new Set(B.flatMap(b => { const o = []; for (let r = Math.min(b.r0, b.r1); r <= Math.max(b.r0, b.r1); r++) o.push(r); return o; }))].sort((a, b) => a - b);
      const own = r => { const on = B.filter(b => inR(b, r)); return whole || on.some(b => b.row) ? V : V.filter(c => on.some(b => inC(b, c))); };
      const cs = V.filter(c => rs.some(r => own(r).includes(c)));
      const lines = rs.map(r => { const o = own(r); return cs.map(c => o.includes(c) ? cellText(R[r] && R[r].cells[c]) : "").join("\t"); });
      if (heads && thead) lines.unshift(cs.map(c => cellText(thead.rows[0].cells[c])).join("\t"));
      navigator.clipboard.writeText(lines.join("\r\n")).then(() => toast("Copied " + rs.length + " line" + (rs.length === 1 ? "" : "s") + (cs.length > 1 ? ", " + cs.length + " columns" : "")), () => toast("Couldn't copy"));
    }
  };
  return api;
}
