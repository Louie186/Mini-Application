---
name: lt-qa
description: QA/QC for the Lew's Toolbox web core and HTA. Use after any change to test features, run safety scans and the full suite, and report pass or fail with output.
---
# QA/QC: prove it

1. Read PLAN.md "Done means". Every point needs a test step or a screenshot.
2. Web core: extend and run `node tools/core-web/test-core.js` (from `LewsToolboxHTA/`). Add steps for each new point: click, drag, read the saved JSON, check the DOM. No page errors allowed.
3. Safety scans on `LewsToolbox-Core.html` and `tools/core-web/*.js`: no `eval(`, `new Function`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `ActiveX`, `WScript`, `powershell`.
4. Rules by test: never overwrites (a file already there is skipped), no "(2)" names, Undo restores, Find makes no change on disk, shared JSON stays UTF-16 + BOM and keeps unknown fields.
5. HTA: `NODE_PATH=$(npm root -g) node tests/run.js tests/tNN-x.js <outdir>` for the new test; full suite in the background, one test at a time (side-by-side runs clash). ES5 check of changed HTA files.
6. Write to BOARD.md: each check pass/fail, failing output copied exactly, what was not run and why. Do not fix program code; describe the failure for technical.
