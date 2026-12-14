async function readXlsx(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer);
  if (u8[0] !== 0x50 || u8[1] !== 0x4b) throw new Error("This is not an .xlsx file. Old .xls files need saving as .xlsx first.");
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Could not read inside this Excel file.");
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const ent = {}, td = new TextDecoder();
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    ent[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { method, csize, off }; p += 46 + nl + el + cl;
  }
  async function read(name) {
    const e = ent[name.replace(/^\//, "")]; if (!e) return null;
    const start = e.off + 30 + dv.getUint16(e.off + 26, true) + dv.getUint16(e.off + 28, true);
    const raw = u8.subarray(start, start + e.csize);
    if (e.method === 0) return td.decode(raw);
    return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  }
  const xml = s => new DOMParser().parseFromString(s, "application/xml");
  const wb = xml(await read("xl/workbook.xml") || "");
  const rels = xml(await read("xl/_rels/workbook.xml.rels") || "<r/>");
  const relMap = {}; for (const r of rels.getElementsByTagName("Relationship")) relMap[r.getAttribute("Id")] = r.getAttribute("Target");
  const sheets = [...wb.getElementsByTagName("sheet")].map(s => {
    const rid = s.getAttribute("r:id") || s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    let t = relMap[rid] || ""; t = t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, "");
    return { name: s.getAttribute("name"), path: t };
  });
  const ssx = await read("xl/sharedStrings.xml");
  const shared = ssx ? [...xml(ssx).getElementsByTagName("si")].map(si => [...si.getElementsByTagName("t")].map(t => t.textContent).join("")) : [];
  const colIx = ref => { let c = 0; for (const ch of ref.replace(/\d+/g, "")) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
  async function rows(sheet) {
    const doc = xml(await read(sheet.path) || "<x/>"), out = [];
    for (const r of doc.getElementsByTagName("row")) {
      const ri = +r.getAttribute("r") - 1, row = [];
      for (const c of r.getElementsByTagName("c")) {
        const ref = c.getAttribute("r"), t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0];
        let val = "";
        if (t === "s") val = shared[+(v && v.textContent)] ?? "";
        else if (t === "inlineStr") val = [...c.getElementsByTagName("t")].map(x => x.textContent).join("");
        else if (v) val = v.textContent;
        if (ref) row[colIx(ref)] = val; else row.push(val);
      }
      out[ri] = row;
    }
    return Array.from(out, r => r || []);
  }
  return { sheets, rows };
}
function readCsv(text) {
  const out = []; let row = [], cell = "", q = false;
  const first = text.split(/\r?\n/).find(l => l.trim()) || "";
  const sep = text.includes("\t") ? "\t" : (first.includes(";") && !first.includes(",")) ? ";" : ",";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); out.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}
