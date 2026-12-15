#!/bin/sh
cd "$(dirname "$0")"
{ echo '<!DOCTYPE html>
<html lang="en" data-theme="slate">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lew’s Toolbox core</title>
<style>'; cat page.css extra.css; echo '</style>
</head>
<body>'; cat body.html
echo '<script>
  (function () {
    var ok = !!(window.Promise && window.Map && window.fetch !== undefined && "noModule" in document.createElement("script"));
    if (!ok) { document.body.innerHTML = "<p style=\"font:16px sans-serif;padding:40px\">This browser is too old for the core. Open this file in Microsoft Edge or Google Chrome (right-click the file, Open with, Microsoft Edge).</p>"; }
  })();
</script>
<script type="module">'; cat io.js fx.js xlsx.js data.js midp.js memory.js task.js fs.js grid.js quick.js check.js find.js inbox.js main.js; echo '</script>
</body>
</html>'; } > ../../LewsToolbox-Core.html
