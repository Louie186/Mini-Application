/* Lew's Toolbox in Edge (spike): bundles LewsToolbox.hta + core\* + tabs\* into ONE file, LewsToolbox-Web.html.
   node tools/hta-web/build.js
   - the HTA files are not changed; the bundle keeps them as text and builds each page when it opens (iframe srcdoc = same origin, like the HTA)
   - one rewrite in the bundled copy only: location.href -> (window.__ltHref||location.href), because a srcdoc page's address is "about:srcdoc"
   - runs from file:// in a normal Edge / Chrome start (no extra switches) */
const fs = require("fs"), path = require("path");
const APP = path.resolve(__dirname, "../.."), HERE = __dirname, OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(HERE, "LewsToolbox-Web.html")   /* final home: LewsToolboxHTA\\LewsToolbox-Web.html (spike: kept in tools\\hta-web while the HTA files are being edited) */;

const files = {}, rewrites = {};
const add = rel => {
  let t = fs.readFileSync(path.join(APP, rel), "utf8");
  if (/\.(html|hta)$/.test(rel) || /lt-core\.js$/.test(rel)) {
    let n = 0;
    t = t.replace(/(^|[^.\w$])location\.(href|pathname)\b/g, (m, pre, k) => { n++; return pre + "(window.__ltHref||location." + k + ")"; });
    if (n) rewrites[rel] = n;
  }
  /* the sample rooms of Building (.120): plain pictures; here they go inside the page because the Edge version is one file */
  if (rel === "yard/building.html") t = t.replace(/src="(rooms\/[a-z_]+\.webp)"/g, (m, f) => 'src="data:image/webp;base64,' + fs.readFileSync(path.join(APP, "yard", f)).toString("base64") + '"');
  files[rel] = t;
};
add("LewsToolbox.hta");
for (const d of ["core", "tabs", "tabs/parts", "yard"]) for (const n of fs.readdirSync(path.join(APP, d)).sort()) if (/\.(js|css|html)$/.test(n)) add(d + "/" + n);
if (!files["core/lt-core.js"] || !/window\.__ltHref\|\|location\.href/.test(files["core/lt-core.js"])) throw new Error("lt-core.js: L.appDir no longer reads location.href - check the rewrite");

/* only "</" and "<!--" are escaped (enough to keep the JSON inside its script tag) */
const json = JSON.stringify(files).replace(/<\//g, "<\\/").replace(/<!--/g, "\\u003c!--").split(String.fromCharCode(0x2028)).join("\\u2028").split(String.fromCharCode(0x2029)).join("\\u2029");
const xlsx = fs.readFileSync(path.join(APP, "tools/core-web/xlsx.js"), "utf8");
const bridge = fs.readFileSync(path.join(HERE, "bridge.js"), "utf8"), xl = fs.readFileSync(path.join(HERE, "xl.js"), "utf8");
const loader = fs.readFileSync(path.join(HERE, "loader.html"), "utf8");
const forbidden = new RegExp("\\beval\\s*\\(|new\\s+Function|\\bfetch\\s*\\(|XML" + "HttpRequest|XML" + "HTTP|Win" + "Http|WebSocket|sendBeacon|" + "power" + "shell|cmd\\.exe|c" + "script|wscript\\.exe", "i");
for (const [n, t] of [["bridge.js", bridge], ["xl.js", xl], ["xlsx.js", xlsx]]) if (/<\/script/i.test(t)) throw new Error(n + " has a closing script tag in it - write it as <\\/script");
for (const [n, t] of [["bridge.js", bridge], ["xl.js", xl], ["loader.html", loader], ["xlsx.js", xlsx]]) if (forbidden.test(t)) throw new Error("Safe Edition: " + n + " has a forbidden word: " + forbidden.exec(t)[0]);

/* the toolbox icon inside the page (.91): Edge shows the page's own icon on the window / taskbar button - without it, Edge's icon.
   LewsToolbox.ico holds PNG pictures (16..256 px): each becomes a <link rel="icon"> (data: address - nothing is downloaded) */
const ico = fs.readFileSync(path.join(APP, "LewsToolbox.ico")), icons = [];
for (let i = 0, n = ico.readUInt16LE(4); i < n; i++) { const e = 6 + 16 * i, w = ico[e] || 256, size = ico.readUInt32LE(e + 8), off = ico.readUInt32LE(e + 12), png = ico.subarray(off, off + size);
  if (png[0] === 0x89 && png[1] === 0x50) icons.push('<link rel="icon" type="image/png" sizes="' + w + 'x' + w + '" href="data:image/png;base64,' + png.toString("base64") + '">'); }
if (!icons.length) throw new Error("LewsToolbox.ico: no PNG pictures found for the page icon");
const html = loader
  .replace("<title>Lew's Toolbox</title>", () => "<title>Lew's Toolbox</title>\n" + icons.join("\n") + '\n<link rel="apple-touch-icon" href="' + /href="([^"]+)"/.exec(icons[icons.length - 1])[1] + '">')
  .replace("<!--SCRIPTS-->", () => "<script>\n" + xlsx + "\n</script>\n<script>\n" + xl + "\n</script>\n<script>\n" + bridge + "\n</script>\n<script type=\"application/json\" id=\"ltBundle\">" + json + "</script>");
fs.writeFileSync(OUT, html);
console.log("LewsToolbox-Web.html: " + (html.length / 1048576).toFixed(2) + " MB, " + icons.length + " icon sizes, " + Object.keys(files).length + " files bundled; location rewrites: " + JSON.stringify(rewrites));
