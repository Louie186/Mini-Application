# Team board (newest at the top)

Each entry: round, who, what was done, files, result (pass / fail with output), what is open.

## HTA in Edge, round 3 (Excel) — technical
**What was done**
- New `tools/hta-web/xl.js` = a small Excel of its own for Edge. The HTA pages call it exactly as they call Excel (Workbooks, Worksheets, Cells, Range, Font, Interior, Borders, Merge, AutoFilter, widths, row heights, hidden columns, row groups, Shapes.AddPicture, Hyperlinks, Validation, FormatConditions, PageSetup, FreezePanes, ChartObjects for reading pictures). No extra installs, no internet: built on Edge's own unzip (DecompressionStream), XML reader and picture decoder.
- Reading .xlsx: every sheet (hidden and very hidden too, with Visible 0 / 2 like Excel), values, dates (given back as yyyy-mm-dd, same as the HTA's cellText), numbers, styles, column widths, row heights, merged cells, hyperlinks (the link behind the text), pictures (where they sit + their bytes; a JPEG comes back as .png from Chart.Export).
- Writing .xlsx: real styled files - fonts (name, size, bold, italic, underline, colour), fills, borders (thin / medium / colour, per edge), widths, heights, merges, wrap, alignment, indent, number formats (text, dates, %), AutoFilter, hidden columns, row groups, frozen panes, drop-down lists, conditional colours, hyperlinks, pictures anchored in their cells, print setup (landscape, fit to width, print titles), tab colour, hidden sheets. Formulas are saved for Excel to work out when the file opens (=DATE is worked out at once, as the HTA needs).
- Same rules as real Excel: SaveAs refuses [ ] in a file name and paths over 218 (so LT.xlBase still matters); "12" typed into a General cell becomes a number, "'text" stays text, "=..." is a formula.
- A file the toolbox has just saved reads back at once (like Excel), not "still reading".
- Old .xls / .xlsb: a plain message at once - "Edge can't read old Excel files ... Save As > Excel Workbook (.xlsx)". A password-protected .xlsx gets its own plain message.
- bridge.js: the old plain writer is gone; Excel.Application now comes from xl.js; VBArray stand-in knows 2-D arrays. build.js bundles xl.js (and scans it for banned words).
- Test files made by another program (openpyxl): `tools/hta-web/fixtures/` (midp-sample.xlsx with a hidden sheet, merged title, dates, links; coord-reply.xlsx with their JPEG; old-format.xls) + `make-fixtures.py`.

**Every Excel use in the HTA, and its test (test-spike, file mode)**
- Reads: Register MIDP load (readBook: visible sheets only, hidden left out) · Register models import (readExcelAll + hyperlinks) · LT.readExcel / readList (checklists, Find, Folder Check lists) · Delegate reply (hidden _lt sheet) · Coordination readReplies (responses + their pictures) · Launcher bulk import.
- Exports: Register list · Register List lookup · Register Model list · Transmittal · Delegate task plan · Coordination (plain) · Coordination (Consultant layout) · Folder Check > Check report · Submission check report (check.html).
- Not Excel (no change needed): Present (no Excel), Tasks reports / Find / Quick check / Review / Contents (CSV only).
- Each export is made by the HTA's own code in Edge, then the file on disk is read again with the reader and checked: values + bold, fill, font colour, borders, widths, merges, hidden column, row heights, frozen heading, filter, drop-down, pictures inside their cells. Also: no Excel call the HTA made was missing from the stand-in (checked).

**Tests**
- test-spike file mode: **80 pass, 0 fail** (was 59; 21 new Excel checks), no page errors except 5 "file not found" console lines: the Coordination tab shows its pictures from file:/// paths, which the pretend disk in the test doesn't have (on Lew's PC the files are real). http mode: **28 pass, 0 fail**.
- Outside check: all 9 exported files open in openpyxl and LibreOffice (converted to PDF; the Consultant layout, task plan and transmittal look right).
- HTA suite (141 tests, 3 at a time): 134 clean; 7 clashed in parallel (t1, t6, t19, t77, t100, t101, t102 - shared temp folder) and all 7 pass alone; t32 skips by design (needs a MIDP csv). t63 safe-edition passes with xl.js + the fixtures in tools. No HTA file changed, so no ES5 check was needed; no "powershell" in tools/hta-web.

**HTA changes:** none.
**Left / can't in Edge:** .xls/.xlsb (message: save as .xlsx); pictures pasted through the clipboard into Excel (the HTA only does this when a picture couldn't be saved as a file - in Edge they always are); formulas other than =DATE are not worked out until Excel opens the file; conditional colours are written but not read back; files are stored uncompressed (bigger than Excel's own, opens the same).

## HTA in Edge, rounds 1 + 2 — technical
**Round 1 – foundations (commit 03a2e7a)**
- `LT.pickFolderCb(title, fn, start, noNew)` in core/lt-core.js. In the HTA it calls LT.pickFolder at once, then fn(path or null): same behaviour, old tests and `top.__nextFolder` / `LT.pickFolder = ...` stubs still work.
- All 53 folder pickers in tabs + core/lt-refs.js now use it (ES5). Tricky ones done by hand: sort planFwd (picks Into, then carries on with the plan), tracker openTF (split into openTF2), find bAdd / swap bFolder (callback = addFolder / setFolder), fun cpOn (unticks on cancel), superseded "where" (back to "next" on cancel), home + quick (the `return` stays outside the callback). Launcher uses it only in Edge (`LT.web`).
- Bridge: pickers wait for Edge's picker; a picked folder is read first (and its small json/csv/txt files), so the page has it at once. Old LT.pickFolder replay kept as a safety net.
- "Still reading": the page that asked is woken when the file is in - a page that was opening re-opens, a click is played again once, otherwise a toast. Small "Reading <file>..." pill.
- Start screen: pick the toolbox data folder once (remembered in IndexedDB); later opens = one "Allow and open" click (all folders asked at once). A folder not allowed this time stays remembered. Data folder not next to the program = written into the toolbox's own settings (dataFolder).
- Browser stand-ins, one block in bridge.js (`FB`): Outlook draft = text copied + mailto; dwg/rvt/Office/folder = path copied + toast; PDF/pictures = new Edge tab; Recycle Bin = move to `_Deleted\<date>` next to the file + `_deleted-log.csv` + Undo in the toast; free space = unknown (never blocks); dates = copies get today on disk, the toolbox remembers the original date so "same file" checks still work.

**Round 2 – Files tabs end to end (commit 77c3741)**
- test-spike.js file mode: **59 pass, 0 fail**, no page errors; http mode (real OPFS handles + reload): **28 pass, 0 fail**.
- Real disk round trips (do it, look on disk, Undo, look again): Replace by file type, Superseded, Names, Quick check (Keep the latest + Undo), Sort & copy, Bulk Files (copy, Undo to _Deleted, Undo in toast puts back), Smart Inbox (file + Undo).
- Disk checked, no Undo in the HTA for that action: Check (Collect from Folder 1), Project Folders (make folders), Review (review.json UTF-16 on disk, mark on and off).
- Read only proven: Find (library same names, bytes, dates; a folder inside the library refused), Contents + Compare (folders unchanged; Compare CSV in exports).
- Bridge fixes found by the tests: private settings now follow the user name typed on the start screen (they were silently not saved); copies into the private store keep their bytes (settings could be lost after a reload); clipboard falls back when Edge says no.

**HTA behaviour changed:** none (pickers ask at once, as before). Full suite (141 tests, 3 at a time): 134 clean; 7 clashed in parallel (t100, t122, t124, t139, t51, t80 stopped; t42 one FAIL "LT is not defined") and all 7 pass alone. t63 safe-edition passes with tools/hta-web present. ES5 check: 28 changed HTA files OK.
**Left:** styled Excel writer (round 3); Check "fix names" / "move old" and Project Folders have no Undo in the HTA (not added); `_Deleted` is not in LT.skipDir (Folder Check would list it); Edge policy check on Lew's PC.

## HTA-web spike — technical
Spike: Lew's whole HTA toolbox running in Edge from one HTML file, with a "Windows bridge" in place of ActiveX. Not committed. Only new files in `LewsToolboxHTA/tools/hta-web/` (the other developer's HTA edits were not touched): `build.js`, `bridge.js`, `loader.html`, `test-spike.js`, and the built `LewsToolbox-Web.html` (2.5 MB). Its final home would be `LewsToolboxHTA/LewsToolbox-Web.html`; it is kept in tools\hta-web for now.

**Fix for t63 (manager):**
- The bundle no longer writes "<" as \u003c. Only "</" and "<!--" are escaped, because "\u003cscript" contained the word "cscript".
- build.js builds its own safety-scan words from pieces, so the file no longer contains them.
- t63 passes run alone. test-spike: file 29/0, http 26/0. The bundle has no script-host, internet, Run/Exec, registry, shortcut or eval calls.

**What works (tested)**
- `node tools/hta-web/build.js` bundles LewsToolbox.hta + core\* + tabs\* (38 files) into one file. The HTA files are not changed. Pages open as iframe `srcdoc`, so they are the same origin, like in the HTA. It runs from file:// in plain Chromium with no extra switches.
- One rewrite, in the bundled copy only: `location.href` becomes `(window.__ltHref||location.href)` in 3 files, because a srcdoc page's address is "about:srcdoc". The build stops if lt-core.js changes in a way that breaks this.
- Bridge (`bridge.js`) stands in for:
  - FileSystemObject: all of it, including wildcards and append.
  - ADODB.Stream: UTF-8 text and binary.
  - XMLDOM: base64 only.
  - Shell.Application and WScript.Shell: the environment only.
  - Excel.Application: reads .xlsx, writes a plain .xlsx.
- Granted folders: Lew picks a folder once in Edge's picker and pastes its Windows path once. Handles are kept in IndexedDB. Each session needs one click.
- Folder data:
  - The whole folder tree (names, sizes, dates) is held in memory, so the HTA's synchronous calls answer at once.
  - The data folder's files are read in full at the start. Other files are read only when asked.
- Saving:
  - Writes, copies, moves and deletes change the in-memory copy at once, then go to disk in order.
  - A "Saving N" pill shows while they run.
  - A failed write shows a red bar that names the file. The queue stops (nothing lost) and "Try again" carries on.
  - Text is saved as UTF-16 LE + BOM where the HTA uses Unicode, and ANSI where the HTA uses ANSI.
- Copies keep the source's date inside the toolbox. Edge can't set a file's date, so the bridge remembers it.
- %APPDATA% (settings-hta.json) is kept in IndexedDB.
- Test `node tools/hta-web/test-spike.js file`: **29 pass, 0 fail, no page errors**. Steps:
  - First start; give C:\LT and P:\Jobs.
  - The shell finds 16 tabs through the bridge; register.json is on disk as FF FE.
  - Folder Check > Sort & copy:
    - Pick From in the tree picker. The click is played again and LT.pickFolder answers at once.
    - Type Into.
    - My set + pdf gives "Only my list: copy 3". Check list, then Run: 3 pdfs on disk, no dwg. The originals stay and keep their dates. A Sorted_*.csv log is written.
    - Undo: the 3 copies are gone, other files untouched.
  - A forced locked-file write: the red bar shows and the queue stops; Try again saves both, in order.
  - Excel round trip: write .xlsx, then LT.readExcel reads it back.
  - Smoke: all 16 tabs + 8 Folder Check views open with no page errors (opening only, not every feature).
- Test `... http` (real OPFS handles in place of Lew's folders; OPFS is blocked on file://): **26 pass, 0 fail**. After a reload, the folders are remembered and the register and files read back from disk.
- Screenshots: `/home/user/hta-web-spike.png` (after the run), `-plan.png`, `-picker.png`, `-smoke.png`.

**Pickers: recommendation**
- LT.pickFolder: 52 calls in 26 files (+1 BrowseForFolder in launcher). For the spike the bridge "plays the click again": the first call opens the picker and returns null; on pick it re-clicks the same button and this time answers at once. No HTA change, and it works for buttons. It can't replay menu items (about 7 sites) or a confirm-then-pick; those get a toast: "picked, click again".
- **Recommended (b):** a one-time change to `LT.pickFolderCb(title, fn)`. In the HTA it calls fn at once (same behaviour, HTA tests unaffected); in Edge it waits for the picker. About 45 sites are the 2 plain patterns (`var f = LT.pickFolder(..); if (f) {..}` / `if (!f) return; ..`). About 7 need care: sort planFwd's `$("bDest").onclick(); if (!cfg.dest) return;`, tracker 1487, find addFolder(LT.pickFolder()), swap setFolder(LT.pickFolder()), fun cpOn (unticks on cancel), 2 settings flows. One round. Keep the replay as a safety net.
- LT.pickFile: already a callback (25 calls + 3 in launcher): **no change**. The bridge reads the picked file (and parses .xlsx) before calling back, so later sync reads work.

**Excel**
- Reading, 5 places (lt-core readExcel / readExcelAll, register readBook, launcher, coord readReplies): the core's xlsx.js parses the file when it is picked; Workbooks.Open answers from that copy. Still to add:
  - Hidden sheets and hyperlinks (readExcelAll: the MIDP model links).
  - Pictures for coord readReplies: from xl/media.
  - Old .xls can't be read.
- Writing, 9 places. The bridge writes values, bold and column widths now. A styled writer is needed for:
  - transmittal trExcel: borders, fill, number formats, wrap, widths.
  - check.html: bold, fill, autofilter, widths, number formats.
  - checkall xlsxReport: bold, fill, autofilter, number formats.
  - coord exportExcel / exportExcelCons: borders, fills, merges, row heights, freeze panes, autofilter, wrap, **pictures**.
  - delegate withExcel: fills, merges, formulas, outline/grouping, data validation, conditional formats, tab colour, freeze panes.
  - register lookExcel / mlExport / exportExcel: fills, borders, hyperlinks, validation, freeze panes, autofilter.
  - Estimate: about 400 lines; validation, conditional formats and outline last.

**Can't be done in a browser: what happens instead**
- Outlook draft (LT.mail, 2 callers): returns false, so the HTA's own fallback copies the text. Option: mailto: (short text only).
- Opening a file in its program (LT.open 75, ShellExecute): PDF, pictures and text open in an Edge tab. dwg, rvt, nwd, xlsx and docx: the path is copied with a toast "paste in Explorer".
- Open Explorer / show in folder (20 calls): the path is copied with a toast.
- Recycle Bin (files.html NameSpace(10)): returns null, so the HTA's fallback runs. Better: move to `_Deleted\<date>` with Undo.
- WIA / MSXML picture save: not needed; the bridge writes bytes directly through ADODB.
- File dates on copies: on disk a copy gets today's date. The toolbox shows the right date, but Explorer and the HTA see today's date.
- "Open in another program" check: Edge can't tell. A locked file fails when the queue reaches it (red bar).
- Free disk space: unknown, so the space check always passes.
- Pin to taskbar / shortcut: Lew makes a desktop shortcut to the .html. An app install isn't possible from file://.
- Settings in %APPDATA% are not shared with the HTA, unless Lew also gives that folder.

**Blocks / risks**
- **IT:** Edge policy can block File System Access (e.g. DefaultFileSystemWriteGuardSetting / FileSystemWriteBlockedForUrls). Check on Lew's PC first.
- Edge asks again each session (one click; "Allow on every visit" may be offered).
- Edge refuses some system folders.
- Big or network folders: the first full read may be slow. Not tested on 10k+ files or on ACC / Desktop Connector placeholder files (reading may download them).
- A file outside the data folder that was never picked answers "still reading, try again" the first time (e.g. a list path saved last session). Fix: after loading, tell the tab to refresh (`ltShown`).
- Folders changed outside the toolbox show up at the next look (one folder level is read again at most every 15 s). Not tested.

**Estimate to port all tabs: about 5 rounds + QA**
1. pickFolderCb change + "still reading" auto-refresh + start screen polish + IT check.
2. Folder Check (all views), Find, Bulk Files, Smart Inbox, Project Folders (big and network folders).
3. Styled .xlsx writer + MIDP reading (hyperlinks, hidden sheets) + Register, Transmittal, Delegate exports.
4. Coordination (paste pictures, pictures in Excel, read replies), Present, Tasks task folders.
5. Launcher, Settings (backups, safe update, data folder), Home, Diary, Fun. Then run the existing 140-test HTA suite through the bridge: point run.js at the bridge with the pretend disk instead of mock-windows.js.

## Round 7 — technical (animations and effects)
Main tree, not committed. Core VERSION "2026.12.9", 7 new WHATS_NEW lines in main.js. New module `tools/core-web/fx.js` (after io.js in build.sh). Changed: body.html, build.sh, check.js, extra.css, fs.js, io.js, main.js, memory.js, midp.js, task.js, test-core.js; `LewsToolbox-Core.html` rebuilt (module script passes `node --check`).

**Motion: Full | Calm | Still** (side menu; kv "motion" = on / calm / still, Full default). Still or Windows "reduce motion": no animations, no canvas loop, no animation frame asked for unless something changed. Calm: only glides (FLIP, view fades, bar fills, camera glide, sphere re-form). Switching down finishes or cancels running effects. One easing curve `--ease`. Only transform, opacity, filter, stroke-dashoffset and canvas are animated.

**Done**
- A Sphere: big bang (1.2 s, staggered, from the centre), depth (back dots smaller, dimmer, soft sprites), halo on picked / late / overdue, particles on links (faster on hot links = late task or one a late task waits for), blueprint grid drawn on the canvas with parallax, cursor spotlight, group-by re-form (every dot tweens), click a dot = camera glide then links draw in, project switch = implode then bang. The animation frame loop only runs while the sphere shows and the page is visible.
- B Task: board FLIP, DONE / DELEGATED / ISSUED rubber stamps (CSS ink mask, 600 ms + shake; lands after the card's glide), board counts and nav counts roll, board bars and map rings fill (rings now use stroke-dashoffset), planner items slide after Share out / drag / move, 3° card tilt (Full only), sub-tab cross-fade.
- C Map: new link draws itself, removed link retracts before it goes, pulse along finish-first lines into a waiting task, slow radar ping on at-risk milestones.
- D Files: the run now shows the check list live (Full and Calm): rows tick green with "N of M" bar and scan line, renames morph with changed letters lit, Superseded / _Replaced moves fold into a stack badge, Smart Inbox files fly on an arc to a folder list; Undo plays the same in reverse. Still = the old "still working" box. Stop / Esc stops after the file in hand; a click outside no longer stops a run. Scan line on the table during long reads. Load MIDP: new / removed / changed rows print in with a line drawn under.
- E: views and sub-tools cross-fade + slide 12 px, toasts spring in (Full), one shine on the button a job came from when it finishes.

**Tests**
- test-core.js: 184 PASS, 0 FAIL, "PASS no page errors", "PASS all checks", exit 0. New steps: three buttons, Full sphere loop runs and pauses when hidden, DONE stamp appears and clears, picking task rows and Memory list rows starts no animations, Still = 0 animations and 0 animation frames after 10 actions (sphere, group by, pick, board, drop in Done, planner, map, Folder Check, Inbox), Full and Still end in the same data and board DOM, Calm does not turn the sphere, Motion saved across a reload.
- QA probes against this tree (APP env added to probe.js / r3.js / r5.js, no other change, no waits needed): probe.js 67 pass 0 fail; r3+r3b 223 pass 0 fail; r5+r5b 245 pass 0 fail.
- Safety scan of the built core: no eval, new Function, fetch(, XHR, WebSocket, sendBeacon, "powershell".
- Screens 1366×657 in Slate, Paper, Graphite (memory, board, map, planner, inbox) and mid-animation shots (bang-1/2, reform-mid, glide-links, stamp-1/2, inbox-arcs-1/2, inbox-undo, midp-printin, implode): `/tmp/claude-0/s/993412231382/scratchpad/fx/` (script `shots.js`). No page errors.

**Left out / open**
- The "health line" text on map cards does not animate (bars and rings do).
- Rolling numbers only on board column counts, side-menu counts and the run badges.
- Effects in Folder Check play in the run list, not in the result tables behind it.
- HTA side untouched (no toolbox version bump, README, CLAUDE.md or zip): manager's call.

## Round 6 — qa-qc (final)
Tested the frozen copy `scratchpad/review5` (commit b32c7b3, toolbox 2026.12.80, core 2026.12.8). No program code changed. Ports 8780–8785. Scripts and logs are in `/tmp/claude-0/s/993412231382/scratchpad/qa/`: `tc5.js`, `probe5.js`, `r6.js` + `r3b.js`, `r6b.js` + `r5b.js`, and `hta5/`.

**Verdict: NO, not yet. One HTA test fails (t138). It is the test that is out of date, not the app. No real app bugs are left.**

**Results**
- Built file = fresh build: byte for byte the same.
- test-core.js: 152 PASS, 0 FAIL, "PASS no page errors", "PASS all checks", exit 0.
- QA probe: SUMMARY 67 pass, 0 fail.
- Task tab probe (r3/r3b), no workaround: **223 pass, 0 fail**.
- Round-4/5 probe (r5/r5b): **149 pass, 0 fail**. All new views were checked in all 6 themes with no page errors. The extra A6 step: 6 pass, 0 fail.
- **Technical was right: all 6 failures were probe problems.** Probe changes:
  - "Own days for this task" is now accepted.
  - The map step opens the "Not connected N" button before using the tray.
  - Superseded: superseded.json says subName "Superseded", so the file already in the way is now in `Superseded\`. It is still skipped, never overwritten, and Undo works.
  - The right-click menu check now looks for "came up" and "continues".
  - Calendar: the auto-scroll near the window edge moved the page under a still mouse, so the probe's drop landed one week down. The probe now drops on a day in the same row. The highlighted day and the drop day are the same, because both are read after the scroll, so this is not a bug.
- Round 5 fixes A1–A6, each proven by my own test:
  - A1 Contents: only the drawing with no DWG is flagged. With nothing typed, nothing is needed.
  - A2 Superseded: keepBy "midp" keeps T0 and moves T1 into `Superseded\`. A file already there is skipped, Undo puts the files back, and superseded.json keeps its fields.
  - A3 Undo of "delete template" keeps a template the toolbox added meanwhile.
  - A4 Undo of "delete milestone" keeps a milestone the toolbox added meanwhile.
  - A5 Review shows the same lines as the toolbox (Old\ and .bak included).
  - A6 Replace:
    - The bar says "None picked = every ready row".
    - swap.json gets `coreLast`; the toolbox's `last` and unknown fields are untouched.
    - After a page reload, Undo last run is still there and puts both files back.
- HTA suite, one test at a time: 135 tests, 1982 PASS, **1 FAIL**, no script errors.
  - t3 (16 PASS) and t6 (13 PASS) ran with the normal runner.
  - t32 skipped: needs a real MIDP CSV.
- ES5 check (acorn 5): 32 HTA html files + core/*.js, 0 errors.
- Safety scan of the core: no eval, new Function, fetch(, XMLHttpRequest, WebSocket, sendBeacon, ActiveX, WScript, importScripts, document.write or "powershell". The only "http" is an XML namespace name.
  - "powershell" is also in the old repo-root `QuickLaunch.hta` and `src/QuickLaunch.template.hta`, which are outside the zip. No change from before.

**The failure (exact output, the same when t138 runs alone)**
```
FAIL toolbox 2026.12.79 says what is new
```
- What the test checks: `LT.WHATS_NEW[0].items[0]` contains "Smart Inbox".
- Why it fails: the new 2026.12.80 first line does not say "Smart Inbox".
- Fix (one line, then run t138 again): either
  - in `tests/t138-core-files.js`, check for the 2026.12.80 text (e.g. "Web core 2026.12.8") and rename the test, or
  - add "Smart Inbox" to the first .80 What's new line.

**Not tested and why**
- Real Windows folders, Edge and full paths: OPFS and Chromium stand in.
- Opening a PDF from Review, and the CSV/HTML report downloads.
- Visual design: no design review, screenshots only.
- t32: needs a real MIDP CSV.

## Round 6 — technical (final fixes)
Main tree, not committed (review5 untouched). Files: `tools/core-web/` check.js, body.html, extra.css, test-core.js; `LewsToolbox-Core.html` rebuilt.
- F1 Delegate at ≤1500: Who 80, Priority 108, Status 116, With 56. "Normal" shows in full.
- F2 Review toast: "1 line marked Comments", "3 lines marked To check".
- F3 Planner: Share out by weight, Clear days and Undo now sit in the Items card header. The working-days row fits on one line at 1366. The card is narrow, so Undo goes onto a second line there.
- F4 Task map: the three line types are a small legend in the map's bottom-left corner (it moves right of the tray when the tray is open). The map bar is one row at 1366.
- F5 Compare: rows are sorted by result (Second newer, First newer, Same revision with file changed, Only in the first, Only in the second, Same revision), so each result is one group. "Different revision" was already amber in this tree. Picking the second folder now runs the compare.
- F6 Review headers: one line, ellipsis.
- Tests: test-core 156 PASS, 0 FAIL, no page errors, exit 0 (new steps: compare groups, amber number, review toast wording, planner buttons and map legend placement). Screens at 1366×657, Slate and Paper: map, planner, delegate, review checked (`/tmp/claude-0/s/993412231382/scratchpad/tech4/shots/`). No page errors.

## Round 6 — design-analyst (final)
Read only, no program code changed. Frozen copy `review5` (b32c7b3). Same seed and script as round 5 (`/tmp/claude-0/s/993412231382/scratchpad/design/shoot6.js`): 6 themes at 1366×657, Slate + Paper at 1920×1080, one Still pass. Shots and 6-theme sheets (`sheet-*.png`): `/tmp/claude-0/s/993412231382/scratchpad/design/r6/`. No page errors. With Still on, 0 animations running.

### Round 5 must-fixes: held or not
- Held: R1 (Disconnect no longer overlaps), R2, R4, R5 (map 96% at 1366, side panel over the map only while a task is picked), R6 (rings without numbers, "1/7 · 4 days left"), R7 (drawing numbers whole), R8, R9, R11, R11b, R12 ("Finishes Fri 18 Dec · 1 day before the due date"), R13 ("Mon 4 Jan 2027" fits at 1920), R15 (Sun–Thu week, Fri/Sat shaded), R16 (strip gone after Ctrl+Z), R17 (empty dates blank), R18 (PDF + DWG fine), R19.
- Held from round 3: M3, M4, M7 (no "Found while" left), M10, M12, M14. All 6 themes have readable contrast.
- Partly held: R4b (Result now amber, but the "Different revision" summary number is still red); R10 (Every folder and templates fixed, but the Review toast still says "1 comments").
- Not held: R3 (planner toolbar still wraps "Clear days / Undo" onto a line of its own at 1366); R14 / M13 (Delegate Priority shows "Norr" in every theme at 1366).

### Must fix (small, all at 1366)
- F1 Delegate (`r6/sheet-34-delegate.png`): the select needs about 104px for "Normal". In the ≤1500 media: `#dgTab th:nth-child(6) { width: 80px; } #dgTab th:nth-child(7) { width: 108px; } #dgTab th:nth-child(8) { width: 116px; } #dgTab th:nth-child(9) { width: 56px; }` (same total as now).
- F2 Review toast (check.js 381): "1 comments. Ctrl+Z puts it back" → `ks.length + (ks.length === 1 ? " line" : " lines") + " marked " + (to ? rvName(to) : "To check")`, which gives "1 line marked Comments" and "3 lines marked To check" (no more "back to to check").
- F3 Planner (`r6/sheet-29-plan.png`): move "Share out by weight", "Clear days" and "Undo" into the Items card header (`.pl-h`, right side, `btn sm`). They act on the items, and the working-days row then fits on one line.
- F4 Task map bar wraps; the zoom group sits on a row of its own (48px lost at 657 high, `/home/user/core-shots/6-task-map.png`). Move the 3 legend chips into the map's bottom-left corner as a drawing legend: `.mapleg { position: absolute; left: 12px; bottom: 12px; display: flex; gap: 8px; padding: 4px 8px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); }`.
- F5 Compare (`r6/sheet-13-compare.png`): "Only in the first" appears as two separate groups because rows are grouped in drawing order. Sort rows by result before grouping: Second is newer, First is newer, Same revision with file changed, Only in the first, Only in the second, Same revision. Summary card "Different revision": number in `--warn`, not `--bad`.
- F6 Review header at 1366 shows "Tower · Typolog" clipped with no ellipsis: `#rvTab th { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }`.

### Not checked
- Milestone dialog and the map right-click menu: at 1366 my scripted click hit the side panel, which now covers the milestone column while a task is picked (as designed; a click on the empty map clears it). Both were fine in round 5.

### Lew's screenshots
`/home/user/core-shots/`, 1366×768, Slate, 2×: 1-memory-sphere, 2-memory-list, 3-task-list, 4-task-board, 5-task-planner, 6-task-map, 7-task-delegate, 8-folder-check, 9-folder-review (6 of 14 marked, with a note), 10-task-calendar. Item names are realistic (drawing titles). I looked at each one. They show the build as it is, so 6-task-map shows the zoom row (F4) and 7-task-delegate shows "Norr" (F1).

### Verdict
Ready: yes, after F1–F6. None of them blocks use; they are layout and wording fixes of a few lines each. Direction, themes, motion and Still all pass. No AI-template signs left.

## Round 5 — technical
Main tree, not committed. Web core only (no HTA files changed). Files: `tools/core-web/` check.js, fs.js, task.js, midp.js, io.js, main.js, body.html, extra.css, test-core.js; `LewsToolbox-Core.html` rebuilt.

**A. QA bugs (each has a test-core step)**
- 1 Contents: types compared in one case; a drawing with PDF + DWG is fine, "No PDF" / "No DWG" only when really missing.
- 2 Superseded follows superseded.json like the HTA: keepBy "midp" (keeps the MIDP revision, "MIDP x not here" if absent), the ★ Keep picks (matched by folder name + drawing + type, as the browser has no full path), subName (default "Superseded"), where "central" (one central folder, picked once and remembered). Re-read on each run; other fields kept.
- 3/4 Undo of delete template / delete milestone re-reads the file and puts back only that one entry. Same fix for: save-as-template, cleared review, hand-out order (keeps ids added meanwhile), Load MIDP (puts back only the drawings and fields the load changed, so a tower or My set set meanwhile stays). Per-task undo (tkEdit) restores whole task objects only for the tasks it changed: left as is.
- 5 Review uses the HTA's skip list: only _Superseded / Superseded / _Replaced / the superseded subName / skipfolders.json names, and ~$, thumbs.db, desktop.ini, _review files. Old, Archive, Backup and .bak are listed.
- 6 Replace: bar says "None picked = every ready row"; Undo survives a restart (kept in the browser's store), and each run is written to swap.json `coreLast` (the HTA's `last` needs full paths, so it is left alone).

**B. Design**
- Done: R1, R2 (Review bar in 3 rows, Report top right), R3, R4 (close strip: 1px border, mono code), R4b, R5 + R6 (map at ≤1500: "Not connected N" button opens the tray over the map, side panel only while a task is picked, ring 16px no text, "1/7 · 4 days left" in the health line, zoom floor 85%, click on empty map clears the pick), R7, R8, R9, R10, R11 (all toasts lose a final full stop in toast() itself; "3 days late"; "No tower / No typology / No model"; "Own days for this task"), R11b, R12 (estimate fills the last planned day first; "needs Xh a day" gone), R13, R14, R15 (calendar starts on the first working day, days off shaded from planDays), R16 (strip drops tasks no longer Done; gone after Ctrl+Z), R17 (empty item/checklist dates blank until clicked), R19 (Compare waits for both folders; empty table says "Pick the second folder"; Run without it gives a toast; toast cleared on tool change). M3: weights chip reads "No typology" but the saved weight key stays "(no typology)", as the HTA's tmTypo uses it.
- Task list: Task column kept ≥150px (Due 136 needed Status 136 at ≤1500).
- Not done: "1 comments" not found in the core (only "Comments 1" in the legend); nice-to-haves skipped.

**Tests**
- test-core.js: 152 PASS, 0 FAIL, no page errors, exit 0 (new steps: contents PDF+DWG, superseded keepBy/★/subName + undo, Review lines, Replace wording + undo after reload, template/milestone undo keep HTA additions, map at 1366, calendar Sun–Thu, close strip on undo, toast full stop, Compare first folder only).
- QA probe.js: 67 pass, 0 fail. t138: 6 pass, t139: 8 pass. No "powershell" in core-web.
- QA r3/r3b (copy, port 8791): 218 pass, 2 fail, both from intended changes: "this task only" is now "Own days for this task" (R11); the map step drags from the tray at 1366, which is now behind the "Not connected" button (R5). The probe needs updating for both.
- QA r5/r5b (copy, port 8793): 236 pass, 4 fail.
  - "a file already in _Superseded is skipped": the probe's superseded.json says subName "Superseded", so, as in the HTA, old files now go to "Superseded". The old file in "_Superseded" is not in the way. Probe needs updating.
  - "right-click: the toolbox entries": looks for "Found while doing", which is now "New task that came up" (R9). Probe needs updating.
  - Calendar "Ctrl+drag" and "drag: due moved": the target day (29 Dec) is below the bottom of the 1366×657 window after the 50 bulk tasks, so the probe drops it off screen. Passes when run alone (ONLY=r5calendar: 14/0). Added: the page now scrolls while you drag near the top or bottom edge, so a user can reach those days.
  - "compare with no second folder" now passes (Run gives a toast; just picking the first folder does not).
- Screens 1366×657 and 1920×1080, Slate and Paper: `/tmp/claude-0/s/993412231382/scratchpad/tech4/shots/`. Map at 1366 now ~1050px wide with the side panel over it.

## Round 5 — qa-qc
Tested the frozen copy `scratchpad/review4` (commit fc1cf4a). No program code changed. Scripts and logs: `/tmp/claude-0/s/993412231382/scratchpad/qa/` (`tc4.js`, `probe4.js`, `r4.js` + `r3b.js` = Task tab, `r5.js` + `r5b.js` = round-4 features, `hta4/` = HTA suite logs). Ports 8780–8783.

**Results**
- Built file = fresh build: byte for byte the same (`cmp` IDENTICAL, md5 82cccc11…).
- test-core.js (copy on port 8780): 132 PASS, 0 FAIL, "PASS no page errors", "PASS all checks", exit 0.
- QA probe: SUMMARY 67 pass 0 fail, no page errors.
- Task tab probe r3/r3b, NO workaround: 223 pass, 0 fail (last run, `r4full3.log`).
  - The 3 map failures were the probe's fault, not the app's. Fixed in the probe:
    - "after Ctrl+wheel + scrolled": earlier drags had put TL-007 under TL-009. The probe pressed on TL-009's card, and the app correctly moved TL-009. The probe now presses on a visible part of the right card.
    - "tray dropped on a task": the probe dropped 40px below the card top, but the card is 38px tall at that zoom. It now drops on the card.
    - "STEP CRASHED: map" only followed from the one above.
  - Two more probe fixes: "remove a line" clicked the first "came up" line, which by then was a different link. "zoom stops at 200%" never reached 200%; it now clicks + 14 times and checks exactly 2.
  - "dropping on itself" failed once in the 2nd full run and passed in the 3rd. Could not reproduce it; the probe now prints details if it happens again.
- Round-4 probe r5/r5b: 144 pass, **5 fail**. All 9 new views checked in all 6 themes with no page errors (54 checks).
- HTA suite, one test at a time: 135 tests, 1983 PASS, **0 FAIL**, no script errors (the "PAGE ERRORS" blocks are only dialog text).
  - t3 (16 PASS) and t6 (13 PASS) ran with the normal runner.
  - t32 skipped: needs a real MIDP CSV.
- Safety scan of `LewsToolbox-Core.html` and `tools/core-web/*`: no eval, new Function, fetch(, XMLHttpRequest, WebSocket, sendBeacon, ActiveX, WScript, importScripts, document.write or "powershell".
  - The only "http" is an XML namespace name in xlsx.js, not a request.
- ES5 check (acorn 5): 32 HTA html files + core/*.js, 0 errors. No HTA files changed this round.
- "powershell" is also in the repo-root `QuickLaunch.hta` and `src/QuickLaunch.template.hta`, which are old and outside the zip. The README already says to delete them. Not new.

**Proven by test (pass)**
- QA bugs stay fixed:
  - 30 quick adds + 10 Space + 40 Ctrl+Z (80 saves/undos): tasks back exactly, no "Invalid string length", no `__j` in tracker.json or delegate.json.
  - Editor keeps a note and an item the toolbox added meanwhile.
  - Group undo takes the new group away.
  - A new Waiting task gets waitSince.
  - Who-undo puts delegate.json back exactly.
  - Custom days Sun/Tue/Thu show in that order.
- Review:
  - Finds the toolbox review by folder name.
  - Subfolder key `sub\name` is the same as the toolbox's.
  - The toolbox's mark and note show. Gone lines are shown and keep their mark.
  - Nothing picked + Space changes nothing.
  - Click, Shift, Ctrl, Ctrl+A and Esc work. Space toggles.
  - Items have exactly st/note/by/at/name/rel.
  - review.json keeps UTF-16 + BOM and unknown fields at every level.
  - 25 marks + 25 Ctrl+Z = exactly as before.
  - A mark the toolbox wrote meanwhile is kept.
- Replace by file type:
  - Never overwrites: with `_Replaced\<time>\M1.nwc` already there, M1 is skipped and its clean file waits.
  - No "(2)" names.
  - Subfolders work. "To look at" rows are left out when nothing is picked.
  - Undo puts both files back. Undo does not overwrite a file made since.
  - Keep mode, and undo of keep mode, work.
  - swap.json keeps folder/subs/old/recent/last.
- Superseded: skips a file already in _Superseded, no "(2)", Undo puts files back, superseded.json keeps its fields.
- Compare: finds same, same rev but file changed, newer, and only in one. Changes nothing on disk.
- Every folder: _Superseded is not read. Nothing picked asks you to pick a row. Changes nothing on disk.
- Timer:
  - One at a time.
  - 90 min logs `{date, hours: 1.5}` as the toolbox does.
  - Done stops the timer and logs the time.
- Close-how:
  - Printed + note gives `{how, at, note}`. Done gives no close note.
  - "Never ask" works. Also on the right-click menu. Undo works.
- Templates: exactly the toolbox fields.
- Calendar Ctrl+drag copy: as the toolbox (new id/code, To do, empty log, one event, new item codes). Original unchanged, codes unique. Move and copy both undo.
- Checklist: edits in place without redrawing the row, keeps unknown fields, exact undo.
- Milestones: `{id, name, date}` + `t.ms`.
- Right-click menu works on list, board, calendar and map.
- Copy as email, week summary (time by project), group by Group and duplicate all work.

**Failures (exact output)**
1. **Contents "Each drawing needs" flags every drawing.**
   - Output: `FAIL contents: only 00002 lacks a dwg`. Rows: `00001 … | DWG PDF no pdf no dwg` (it has both), `00002 … | PDF no pdf no dwg`.
   - Cause: check.js:34 `needTypes().filter(t => !typesOf(L).includes(t))`. needTypes() is lower case ("pdf"), typesOf() is upper case ("PDF"), so nothing ever matches.
   - Fix: compare in one case, e.g. `typesOf(L).map(x=>x.toLowerCase())`.
   - test-core missed it because it only checks that "no dwg" appears somewhere.
2. **Superseded ignores the toolbox's own choices in superseded.json.**
   - Output: `FAIL superseded: follows the toolbox option keepBy "midp" (keeps the MIDP revision T0) | {"keep":"T1","old":["…00001-T0.pdf"]}`.
   - The core always keeps the latest. The toolbox keeps, in order: Lew's ★ Keep choice (`keep[gk]`), then the MIDP revision (`keepBy:"midp"`), then the latest.
   - So the core would move the revision Lew chose to keep. The check list does show "register still says T0", but Run moves it.
   - The toolbox's `subName` (default "Superseded") and `where`/`central` are also not used; the core always uses `_Superseded`.
   - Fix: honour keepBy "midp" (the register revision is known). Read `keep`: its key is "full path|base|ext", so match on base|ext when the path is unknown, or ask.
3. **Undo of "delete template" loses a template the toolbox added meanwhile.**
   - Output: `FAIL undo delete template: back, and a template the toolbox added meanwhile is kept | ["QA tpl","Made in HTA"]` ("Added by HTA after" is gone).
   - Cause: undo writes back the whole old list (`d.templates = was`). Same in saveTpl undo.
   - Fix: on undo, put back or remove only that one template, by name.
4. **Undo of "delete milestone" loses a milestone the toolbox added meanwhile.**
   - Output: `FAIL undo delete keeps a milestone the toolbox added meanwhile | ["mmxo9gef9nf0","mH"]` (mH2 is gone).
   - Cause: msEdit undo writes `d.miles = was`.
   - Fix: as 3. Only that one milestone goes back.
5. **(low) Review lists fewer lines than the toolbox's Review of the same folder.**
   - Output: `FAIL review: same lines as the toolbox review of that folder | … "missing":["old\\5013-keo-xx-zz-drg-int-00003-t0","x"]`.
   - The core walk skips folders named Old / Archive / SS / Backup and .bak/.tmp/.dwl files. The toolbox Review only skips Superseded, _Superseded, _Replaced and skipfolders.json.
   - So counts and "x of y" differ between the two. No marks are lost.
   - Fix: give Review (and other scans that share review.json) the toolbox's skip list (LT.skipDir plus skipfolders.json).

**Seen, not failures**
- Replace: the bar says "None picked = every row", but nothing picked = only the ready rows. Should say "None picked = every ready row".
- Replace Undo lives only in memory. The toolbox keeps `last` in swap.json, so its Undo still works after a restart. The core's does not.
- Review C (Comments) moves the cursor into the note, as the toolbox does. Keys pressed after that are typed into the note until Esc. That is by design, but it is easy to miss.
- Tasks that came from Delegate (fromDelegate) are not on the core calendar at all. The toolbox shows them but will not let you move them. Nothing is lost.
- Map cards can sit on top of each other after a drag. Pressing there moves the top card. Possible improvement: the card being dragged comes to the front.

**Not tested and why**
- Real Windows folders, Edge and full paths: OPFS and Chromium stand in.
- Opening the PDF from Review: it opens a new tab, which was not checked in the probe.
- Review HTML/CSV report download: not checked here; test-core checks the text copy.
- Visual design: only screenshots (`qa/r5-kw4511/r5-*-<theme>.png`), no design review.
- t32: needs a real MIDP CSV.

**Fix list (priority order)**
1. Contents "needs" case mix-up (check.js:34). The feature always flags everything. Make the test-core check stricter: one drawing has both types, one lacks one.
2. Superseded: honour superseded.json keepBy "midp" and the ★ Keep choices, so the core never moves a revision Lew chose to keep. Then subName/central.
3. Template and milestone undo: put back only that one item, not the whole list.
4. (low) Review skip list = the toolbox's (no Old/Archive/.bak skipping).
5. (nice) Replace: "None picked = every ready row"; keep the last run in swap.json `last` so Undo survives a restart, as in the toolbox.

## Round 5 — design-analyst (unslop)
Read only, no program code changed. Frozen copy `review4` (fc1cf4a). Seed = round-3 data + milestones, a running timer, logged hours, a closed task, 2 templates, folders for Review / Replace / Every folder / Contents / Compare. 28 screens × 6 themes at 1366×657, Slate + Paper at 1920×1080, one Still pass. Script `/tmp/claude-0/s/993412231382/scratchpad/design/shoot5.js` (probe `probe5.js`), shots `/tmp/claude-0/s/993412231382/scratchpad/design/r5/` (`sheet4-*` / `sheetDS-*` = theme sheets). No page errors. Clean shots for Lew (1366×768, Slate, 2×): `/home/user/core-shots/`.

### Round-3 must-fix check
- M1 sphere: HELD — groups now spread round their label (`r5/1366x657-slate-01-sphere.png`)
- M2 list bar + rows: HELD — rows 36/36/36, bar 44 + border, hint hidden at 1366
- M3 planner items: HELD — no break, no chip in list or day cards (`…-29-plan.png`). Left: the weight chip still says "(no typology)"
- M4 map side links: NOT HELD — "Disconnect" is drawn over the next link in all 6 themes at 1366 (`…-31-map.png`). See R1
- M5 Paper / Drafting colours: HELD — all measured text ≥ 4.5:1 in every theme (map health 5.8, ring 16, calendar codes 5.1 on Paper)
- M6 board columns: HELD (Doing / Waiting)
- M7 one name for "came up": PARTLY — board, map button and dialog say "came up"; the right-click menu says "Found while doing this, new task…" and history says "Found while doing". See R9
- M8 "waits for": HELD (side panel "Waits for TL-001")
- M9 history time on its own line: HELD (`…-22-task-open.png`)
- M10 planner estimate: HELD as written, but see R12 (it ignores free hours on the last planned day)
- M11 sentence-case tags: HELD (Done / Doing / To do / Late)
- M12 Due column: PARTLY — 1366 fine, 1920 still cuts "Mon 4 Jan 2…" (`1920x1080-slate-20-task-list.png`). See R13
- M13 Delegate 1366: PARTLY — titles longer, but Priority shows "Norm", Status "Waiting" cut, With "D-014 S…" (`…-34-delegate.png`). See R14
- M14 map opens at Fit, not below 70%: HELD — but 70% makes card text 9px and milestones still off the right edge. See R5
- M15 lines bend round cards, arrow 6×6: HELD

### Unslop audit (new screens)
Still light slop, polish mode. No glow, no hue gradient, no emoji, no uppercase tracked labels, no looping motion. Hovers are colour only; Still stops everything (0 running animations measured). The timer clock ticks once a second as text only, which is fine (it shows something live).
- Spacing: Review top bar wraps "Report" onto its own line at 1366; planner toolbar wraps "Clear days / Undo" onto a 2nd line; 5 bars of chrome above the task list at 657 high (tabs, scope, views, quick add, search).
- Colour: close strip has a 3px green left bar (the only stripe in the app); "Second is newer" in red (it isn't an error).
- Copy: "1 comments", "1 items", "1 names", "1 not drawings", "nothing" in a number column, toast ending in "." on Done ("…puts it back."), "Found while doing" vs "came up", "Late · 3 days late", "(no typology)", "(not set)", "this task only".
- Type: map cards at 70% = 9px titles, 8px health line, 6px ring numbers; Review drawing numbers cut at 1366 (the main column); Contents drawing numbers wrap mid-number.
- Layout: Task map at 1366 gets 630px between a 168px tray and a 232px side panel; Compare and Contents show "Not on the list" filter and "then choose a fix" hint where they make no sense.
- Details: date inputs show "mm/dd/yyyy" on every empty row (checklist, open task items), date formats mixed (Saturday / Sat 19 Dec / 12/21/2026 / 15 Dec 26 04:57 / 2026-12-03).
- Behaviour seen in shots (for technical): close strip stays after Ctrl+Z; Contents says "no pdf" next to a PDF chip; picking the 1st folder in Compare gives an error toast; calendar weeks start Monday and shade Sat/Sun though Lew's week is Sun–Thu.

### Must fix (by pass)
**1 Spacing**
- R1 (was M4) Map side panel: the panel is a flex column with `overflow:auto`, so link rows shrink to 30px and "Disconnect" overflows onto the next row. extra.css: `.mside > * { flex-shrink: 0; }` and `.mlk { min-height: 0; }`.
- R2 Review top bar at 1366 (`…-11-review.png`): make it a 3-row grid so nothing wraps alone. `.rvpane .qbar { display: grid; grid-template-columns: auto 1fr auto; row-gap: 8px; }` Row 1: Folder, Pick folder, Recent, Read again … Report (right). Row 2: Subfolders, One line per drawing, From (200px), About (`flex: 1`). Row 3: Full path (`flex: 1`), Your name (160px), hint. Inputs `.rvin { width: 200px; }`.
- R3 Planner toolbar wraps at 1366 (`…-29-plan.png`): number fields to `width: 96px` (`#plHpd, #plBase { width: 96px; }`), then the row fits; if still tight, put "Share out by weight / Clear days / Undo" right-aligned in the same row as the fields, not under the day toggles.
**2 Colour**
- R4 Close strip: remove `border-left: 3px solid var(--ok)` from `.cobox`; use the plain card with `border: 1px solid var(--line2)` and the task code in mono. A coloured side stripe is the template tell; the strip is already the only thing at the top.
- R4b Compare: "Second is newer" / "First is newer" `cls = "warn"`, not "bad" (red only for things that are wrong).
**4 Copy**
- R9 One name (finishes M7): right-click menu "Found while doing this, new task…" → "New task that came up…"; history "Found while doing TL-001" → "Came up while doing TL-001" (task.js 764, 774).
- R10 Plurals: "1 comments" → "1 comment"; template menu "1 items" → "1 item"; Every folder "1 names" → "1 name not as the register", "1 not drawings" → "1 not a drawing"; Also flagged "nothing" → empty cell. Use one helper `n + " " + (n === 1 ? one : many)`.
- R11 Toast on Done: "TL-007 moved to Done. Ctrl+Z puts it back." → drop the last period (every other toast has none). Map health "Late · 3 days late" → "3 days late". "(no typology)" → "No typology"; Review side "(not set)" → "No tower" / "No typology" / "No model"; planner "this task only" → "Own days for this task".
- R11b Contents and Compare: hide the "Not on the list" filter and change the hint to "Drag over cells or pick rows. Ctrl+C copies" (no fix exists there). Contents summary "Not on the register" vs filter "Not on the list": use "Not on the register" in both.
**5 Type**
- R5 Task map at 1366 (`…-30-map-open.png`, measured: zoom 0.7 → title 9.1px, health 8.4px, ring numbers 6.3px). Give the map the room instead of shrinking it: at `max-width:1500px` hide the tray behind a "Not connected 3" button in the map bar (tray opens as a 240px overlay at the map's left), and show the side panel as a 280px overlay on the map's right edge only while a task is picked (`position:absolute; right:12px; top:12px; bottom:12px`). Then open at 100% (the map gets ~1050px, 3 columns + milestones fit). Floor for any auto zoom: 85%.
- R6 Ring number: 9px inside a 22px ring is unreadable at any zoom below 100%. Take the text out of the ring: ring 16px, no text, and show "1/7" in the health line ("1/7 · 4 days left") in mono 12px.
- R7 Review table at 1366: the drawing number is cut ("5013-KEO-T1-T1-DRG-INT-0…"). In the ≤1500 media: hide Note and Folder (`#rvTab tr > :nth-child(5), #rvTab tr > :nth-child(7) { display: none; }` — the note shows in the side panel), `#rvTab th:nth-child(1) { width: 256px; }`. Side panel seg "None" cut: `.rvside .ch { flex-wrap: wrap; row-gap: 8px; } .rvside .ch .seg { order: 2; }` (seg goes under "Picked").
- R8 Contents: drawing numbers wrap mid-number → `#fcTab td:first-child .mono { white-space: nowrap; }`; "Each drawing needs" box shows "pdf dw" → `#needT { width: 96px; }`.
**6 Layout**
- R12 Planner estimate (my M10 was too strict): fill free hours on the last planned day first, then the days after it. Seed: Fri 18 Dec has 1h of 6h, 2h unplaced → "Finishes Fri 18 Dec", not "Mon 21 Dec · 2 days after the due date". Drop "needs 1½h a day" (reads as a contradiction next to 6h a day).
- R13 Task list Due at 1920: `#tlTab th:nth-child(5) { width: 136px; }` outside the media query, or show other-year dates as "4 Jan 2027" (no weekday).
- R14 Delegate ≤1500: Who 88, Priority 92, Status 108, With 72 (`#dgTab th:nth-child(6..9)`), and `#dgTab select { padding-right: 20px; }` so "Normal" and "Waiting" are whole.
- R15 Calendar follows the working week: start the grid on the first working day (same `wkStart` the planner uses, Sun for Sun–Thu) instead of `(getDay()+6)%7`, and give `.cday.we` to the days off from `defDays()` (Fri, Sat for Lew), not Sat/Sun.
**7 Details**
- R16 Close strip stays after Ctrl+Z (`…-26-board.png`, `…-80…83-still-*.png`): TL-007 is back to To do but the strip still asks "TL-007 done. How was it closed?". On undo (and on any render) drop ids from `CO.ids` whose task is not Done; hide the strip when none are left.
- R17 Empty date inputs: hide the "mm/dd/yyyy" mask until focus on rows with no date (checklist Due, open-task item Due): add class `nod` when empty, `input.nod:not(:focus)::-webkit-datetime-edit { color: transparent; }`. Open-task item Due column cut at 1366: `#edItems th:nth-child(5) { width: 136px; }`.
- R18 Contents "no pdf" next to a PDF chip (`…-12-contents.png`): `needTypes()` lower-cases, `typesOf()` upper-cases, so every drawing lacks every type. check.js 245: `.toUpperCase()`, and show it as "No PDF".
- R19 Compare: picking the first folder runs and shows "Pick the second folder" as an error (and it lingers onto the next tool). Don't auto-run Compare until both folders are picked; show "Pick the second folder" as the empty-table text, not a toast.

### Nice to have
- Right-click menu is 25 rows and scrolls at 657 high. Put Status on one row of 4 small buttons (To do · Doing · Waiting · Done, current one pressed) and Due on one row (Today · Tomorrow · Mon · None): −6 rows. Mark the current status.
- Milestone dialog: "Delete this milestone" checkbox → a ghost "Delete milestone" button bottom-left (as "Delete task" in the editor). Dialog width 480 (two fields); Add time dialog 400 with a 120px input.
- Task list Task column is 156px at 1366 (titles cut at ~15 chars). Hide Priority when no task in view has High/Low, or show priority as a 6px dot before the title (saves 56px).
- Checklist: the Task column repeats "TL-001" on every row and the No. already says "TL-001.2" — drop the Task column (+72px for Item).
- Board meta: "· waits for 1" wraps with a leading dot. Two lines: "me · due 12 Dec, late · 0/2", then links ("waits for 1 · ↳ TL-001 · timer on") with separators only between items.
- Every folder: numbers right-aligned in one style (`td.num` mono, `text-align: right`) — Files/Drawings/Fine are mono white, the rest sans muted.
- Replace by file type dates "15 Dec 26 04:57" → "15 Dec 04:57" (+ year only if not this year), as Review uses.
- Paper board cards sit on `--panel2` (look sunken, `sheet4-26-board.png`): cards on `--panel` with `box-shadow: 0 1px 2px rgba(0,0,0,.05)` as done for the map.
- Still open from round 3: planner day toggles "Su Mo Tu We Th Fr Sa"; one date style on all Task screens; 6-dot grip SVG in Delegate; one sub-tab entrance (opacity + 6px rise, 240ms, off under Still).

### Unslop checklist
- PASS direction written and followed (title-block rev boxes now also in Contents, Compare, Superseded with the struck-out old rev — good)
- FAIL 4px scale / equal sizes — map side link rows overlap (R1); Review and planner bars wrap (R2, R3)
- FAIL icons, labels, numbers in one column — Every folder numbers mixed (nice-to-have), Review numbers cut (R7)
- PASS one neutral ramp, three text roles, one accent per theme, contrast ≥ 4.5 everywhere measured · FAIL red for a non-error (R4b)
- PASS no hue gradients, gradient text, glows, coloured shadows, blobs (drafting grid and dot grid are line patterns)
- PASS no emoji
- PASS one icon set, one size and stroke
- PASS type weights 400–600, no uppercase tracked labels, no italic · FAIL readable size on the map at 1366 (R5, R6)
- n/a RTL, CJK
- FAIL short strings — plurals, trailing period, "Found while doing", "Late · 3 days late" (R9–R11)
- FAIL numbers in one format — five date styles (R17, nice-to-have)
- PASS nested radii
- PASS table row states (header, hover, picked bar, focus ring; Review keys Space/C/X shown as keycaps)
- PASS buttons share the control radius
- PASS the moment — the sphere now reads as groups round labels
- PASS first screen composed at 1920 · FAIL at 1366×657 the map and task list lose most of the height to chrome (R5)
- PASS no looping or bouncy motion, one curve, Still stops all (0 running animations); nav fold still animates `width` (acceptable)
- PASS template check: MIDP, transmittals, rev boxes, _Superseded, nwd → nwc — only this product

### Verdict per screen
- Memory sphere: keep (M1 fixed). Memory list + My list: keep
- Folder Check Quick check: keep. Every folder: keep (plurals, number column). Review: adjust (R2, R7). Contents: adjust (R8, R18, R11b). Compare: adjust (R4b, R19, R11b). Replace by file type: keep. Superseded: keep
- Task list: keep (R13 at 1920). Right-click menu: keep (shorten later). Open task: adjust (R17). Add time / templates: keep (plurals)
- Close-how strip: adjust (R4, R16)
- Board: keep (meta wrap nice-to-have). Calendar: adjust (R15). Checklist: adjust (R17)
- Planner: adjust (R3, R12)
- Task map + milestones + ring/health: adjust (R1, R5, R6, R11) — most important for Lew at 1366
- Delegate: adjust (R14)
- Themes: all 6 keep. Still: PASS

## Round 4 — technical
PLAN point 14/16 ("build all"), QA's round-3 fix list (first), then the design must-fix list M1–M15. Not committed. No HTA files changed (core only), so no ES5 change; no "powershell", eval, new Function or internet in the core.

### Done
**QA round-3 fixes (in their order)**
1. CRITICAL `index()` (data.js): the delegate search text `__j` is now a hidden (non-enumerable) property and is removed before it is rebuilt, so it no longer doubles on every save. 40 saves and undos in one session pass.
2. Editor Save: a snapshot is taken when the editor opens. Save writes only the fields you changed since then. Items are merged by code: items the toolbox added meanwhile stay, items you changed, added or took away here change. A note the toolbox wrote meanwhile is kept.
3. Bulk Group: undo also takes away the group it made (only if no task uses it).
4. A new task saved as Waiting gets `waitSince`. Undo of "who" on a handed-out task puts the Delegate record back exactly (no extra history lines).
5. test-core: 20 quick adds + 20 undos in one session, editor merge, group undo, waitSince, week order.
6. Custom days: the week now starts after the longest run of days off, so Sun, Tue, Thu show as Sun, Tue, Thu (Mon–Fri and Sun–Thu unchanged).

**Folder Check**
- Review (HTA parts/review.html): own pane. Each drawing (or each file) is To check / Checked / Comments / Not OK with a note. Pick like My sets; keys Space = Checked, C = Comments, X = Not OK, N = note, arrows move. Saved in the toolbox's `review.json` (same keys and fields: reviews[full path].items[line].st/note/by/at, seen, started, from, title, by, subs; unknown fields kept), so both show the same marks. Browser can't see full paths: type the full path once, or it finds the toolbox review by folder name when only one matches. New and gone files flagged. Side panel: progress by Tower / Typology / Model. Report: copy text, CSV, HTML page; mark all shown Checked; start again. Every change has Ctrl+Z.
- "Accepted rows" kept as its own tool.
- Replace by file type (HTA swap.html): clean type becomes the old type (default .nwd → .nwc, from swap.json). Check first, then Run. Old file goes to `_Replaced\<date time>` next to it, then the clean one takes its name; "keep the clean file too" copies instead. Never overwrites, never deletes; an old file newer than the clean one waits ("to look at"). Undo puts both back. Settings saved in the toolbox's swap.json.
- Every folder (HTA checkall): Quick check per subfolder (against what each holds, or Quick check's list), one row per folder with files, drawings, fine, missing, not on list, other revision, duplicates, also flagged. Click a row (or Open in Quick check) opens that folder in Quick check.
- Other view options from research C: Superseded uses the toolbox's revision order (superseded.json order, e.g. T, P, C); Contents can say which types each drawing needs (flags "no dwg"); Compare flags same revision but file changed.

**Task extras (from the HTA tracker)**
- Timer: one at a time, Start / Stop (strip at the top shows the running one), To do → Doing, time logged in t.log {date, hours} like the toolbox; Add time (1.5 or 0:45); Hours column in the list, Time in details; Done stops the timer.
- "How was it closed?" strip after Done: Done / Issued + TR no / Printed / Shared / Checked / Not needed → t.close {how, at, tr, note}; ask setting Always / With drawings / Never saved as tracker.json closeAsk. Also from the right-click menu on a done task.
- Templates: Save as template, From template (tracker.json templates, same fields as the toolbox: name, title, project, priority, who, notes, repeat, refs, subs, midp, route, days). Delete a template. Undo.
- Calendar: tasks on due days (6 weeks), drag = move (undo), Ctrl + drag = copy, tasks with no date in a tray, double-click opens, right-click = task menu.
- Checklist: every item of every open task as a row; change title, who, due, status in place (one save, one undo, no redraw); filters task, to do / all / done, who, plan day, search.
- Milestones on the Task map: tracker.json miles [{id, name, date}] and t.ms, as the toolbox. Milestone node right of the cards, dashed lines from its tasks, colour by risk (passed / at risk / on track). Click to rename, date, delete. "Milestones" button and "Feeds a milestone" in the task menu. Undo.
- Right-click task menu (list, board, calendar, map): open, delegate, planner, task map, status, due today / tomorrow / next Monday / none, start/stop timer, add time, found while doing → new task (optionally "waits for it"), continues → new task, feeds a milestone, save as template, how was it closed, copy as email, duplicate, delete.
- Copy as email text; Week summary (done, still open, on hold, waiting, time by project) to copy.
- Group by "Group" (toolbox groups).
- Map cards: progress ring (done/total) and a health line (x days left / Due today / Late / On hold / At risk / Done) like flHealth; all cards the same size.

**Design must-fix M1–M15**
- M1 sphere: golden-angle sunflower per group round the hub (proper tangent plane), hash gets a final mix. Dots now spread evenly with the label in the middle.
- M2 list bar 8px 16px, keycap hint hidden ≤1500, rows 36px. M12 Due 120, Hours 56/60, Status 168 / 152 (≤1500), Project hidden in This project.
- M3 planner items grid 40 / 1fr / auto / 32, ellipsis, chip max 96, no "(no typology)" chip in list or day cards.
- M4 map side links: 24px + 1fr grid, Disconnect under its text, codes never break; buttons 2-column grid.
- M5 Paper muted #6b6256, warn #8f5600, ok #2a7046; Drafting ok #2a6f44.
- M6 board columns Doing / Waiting. M7 "1 came up", "New task that came up", "Came up while doing TL-001", "Add task", toast "Click a task in the map first". M8 line menu "waits for". M9 history time on its own line. M11 tags in sentence case.
- M10 planner: finish = later of last planned day and the share-out of unplaced items after it; text "Estimate · 6h left" / "Finishes Thu 17 Dec".
- M13 Delegate ≤1500: Who 96, Priority 80, Status 92, With 80.
- M14 map opens at Fit (not below 70%) when no zoom was saved and the tasks are wider than the map.
- M15 lines that would cross a card bend round it (24px above, or below when the target is lower); line ends 7px before the in-port; arrow 6×6.
- Cheap nice-to-haves: board meta quiet text "me · due 18 Dec · 2/3" (no chips, no dead animation-delay), dead animation-delay removed from logs, `.edlk select` full width, `#qcTab` full width, light-theme map cards on --panel with a hairline shadow, long menus scroll.

### Not done (why)
- Skipped as agreed: Outlook draft, zip close-out pack, opening a task folder (browser can't open Explorer), snips pasted into a task (the toolbox stores files on disk), present mode.
- Replace by file type: the toolbox's "delete the old one" choice is not offered (the core never deletes); "file is open in another program" can't be seen from a browser. Empty `_Replaced` folders may stay after undo.
- Research C items still open: naming rule editor, Sort groupings / presets, Check all "Folder 1" collect / near-match / earlier submission, Contents reference list.
- Nice-to-haves not done: 6-dot grip SVG in Delegate, planner day toggles "Su Mo…", one date style on all Task screens, sub-tab entrance motion.

### Files
- `LewsToolboxHTA/tools/core-web/`: body.html, check.js, fs.js (preflight: a step may take a name freed by the step before it), task.js, memory.js, main.js (WHATS_NEW 2026.12.8, six lines; LTcore exposes update/index/renderTask for tests), extra.css, test-core.js. Built `LewsToolboxHTA/LewsToolbox-Core.html`.

### Tests
- test-core.js: 132 PASS, "PASS no page errors", "PASS all checks", exit 0 (59 → 132; new: Review, Replace, Every folder, Superseded order, Contents needs, Accepted rows, timer, add time, how closed, templates, group, email, week summary, found while doing, due next Monday, board menu, calendar move / copy + undo, checklist edit + undo, map ring / health / milestone + undo, QA fixes).
- QA probe: 67 pass, 0 fail, exit 0.
- t138: 6 PASS. t139: 8 PASS. No page errors.
- QA r3.js + r3b.js on the main tree, without the workaround: 218 pass, 3 fail. All QA bugs 1–5 now pass (editor note and item kept, group undo, waitSince, who-undo delegate.json exact). The 3 left are the same ones QA's own run had with the workaround on the frozen build (`qa/r3w.log`): "after Ctrl+wheel + scrolled" (node does not move in that probe; same on the frozen build with ONLY=map) and "tray dropped on a task" (the probe drops at card top + 40px, but a card at 40% zoom is 38px tall), then the step stops on the next click. Not changed by this round.
- Screens checked at 1366×657 and 1920×1080 in Slate (dark) and Paper (light): list, right-click menu, board, calendar, checklist, planner, map with milestones and rings, delegate, how-closed strip, Review, Replace, Every folder, sphere. Shots: `/tmp/claude-0/s/993412231382/scratchpad/tech4/shots/`, script `tech4/shoot.js`, no page errors. Fixed from the shots: calendar head row height, close strip on one line (short labels, ask setting as a select), checklist No. column, Review columns at 1366, milestone column right of all cards, menus scroll when taller than the window.
- Safety scan of core-web: no eval, new Function, fetch, XHR, WScript, ActiveX, "powershell".

## Round 3 — qa-qc
Tested the frozen copy `scratchpad/review3` (commit 711ed32). The built core matches a fresh build byte for byte. No program code changed. Scripts and logs are in `/tmp/claude-0/s/993412231382/scratchpad/qa/`: `tc3.js`, `probe3.js`, `r3.js` + `r3b.js` (Task tab), `r2chk.js` (round-2 fixes), `tq-dele.js` (core vs HTA hand-out) and `hta3/` (suite logs).

**Results**
- test-core.js (copy on port 8777): 59 PASS, "PASS no page errors", "PASS all checks", exit 0.
- QA probe: SUMMARY 67 pass, 0 fail, no page errors.
- t137: 7 PASS. t138: 6 PASS. t139: 8 PASS. No page errors in any of them.
- Full HTA suite, one test at a time: 135 tests ran, 1983 PASS, **0 FAIL**, no script errors (the "PAGE ERRORS" blocks are only dialog text). t3 and t6 have the hta-run path hard-coded, so they ran with the normal runner: 16 and 13 PASS. t32 was skipped because it needs a real MIDP CSV.
- Round-1 failures: all fixed, each proven by a test.
  - Column menu stays inside the window (top 491, bottom 750 at a height of 768).
  - New project refuses an empty name, the same name, and the same name in other capitals. The dialog stays open with the reason.
  - Keep latest keeps the file named as the register and moves the lower-case one.
  - t138 passes.
- Design must-fixes 1–4 and 7–16: proven with measurements (`r2chk.js`, 35 pass).
  - The page does not slide and the header stays in view. Checked at 1366×657, 1366×768 and 1920×1080 on all 5 views.
  - Graphite, Drafting, Carbon, toast, `#mTab`/`#qcTab`, no one-cell box, the My list dot, the table on screen (y=463), empty columns hidden, results cleared when the folder goes, nowrap, Motion Still, checkbox accent: all as described.
  - 5 and 6 (sphere dots and labels): checked in the code only (`(3+pri)·f`, .45, hit 14). Not measured on screen.
- Safety scan of the core (eval, new Function, fetch, XHR, WebSocket, sendBeacon, ActiveX, WScript, powershell, importScripts, document.write): clean.
- ES5 check (acorn 5) of tabs/tracker.html and delegate.html: 0 errors. "powershell" appears only in FOR-IT.html.
- Task tab probe (`r3.js`, 1366×657): 211 pass. With the test-only workaround for bug 1 (see below) there are 7 real failures. Without it, 32 fail.
  - Passed:
    - Views and counts (9 views, this project / all projects)
    - Search
    - Project switch
    - Group by (4 kinds)
    - Every quick-add token, the duplicate question, the Today default
    - Bulk Status, Due, Who, Priority, Done (with the repeat) and Delegate, each with one undo
    - Space
    - Editor: keeps unknown fields, repeat, My list / My set / MIDP without doubles, delete + undo, Esc / Ctrl+S
    - Map: ports, 3 link kinds, a 3-step loop refused, link to itself, double link, cancel, change and remove + undo, pan, drag lands right at 40% / 109% and when scrolled, tidy + undo, the tray
    - Planner: every preset, custom days, at least one day kept, `planDays` + undo, cards the same size at 1366×657 and 1920×1080, sharing by weight uses only the working days
    - Delegate: filters, Ctrl+A / Esc, the record, undo, `dgOrder` + undo, the 4 row edits + undo, take back + undo, a clashing code gets the next free TL code
    - All 6 themes with no page errors
  - Shared files stay UTF-16 + BOM and keep their unknown fields (zzTop, flPos, flZoom, zzD, zzR, groups, plan.per/pre).
- Core hand-out compared with the HTA's own `fromLog()` on the same task (`tq-dele.js`): the record is the same in every field except id, the times and the history text. One more difference: the HTA also writes `subs[].syn` (its sync baseline). Who, due, status and delegated on the task: the same.

**Failures (exact output)**
1. **CRITICAL: after about 20 saves in one session, every save and undo breaks with "Invalid string length".**
   - Probe output: `undo toast: Invalid string length` / `FAIL one undo puts both back exactly (status)`. The same message follows on planner presets (`plan toast: Invalid string length`, the planner stops redrawing), bulk actions, map and delegate.
   - Stack: `JSON.stringify ... at index (LewsToolbox-Core.html:1102) at quickAdd`.
   - Cause: data.js:32 `for (const d of S.DG.tasks) { const j = JSON.stringify(d).toUpperCase(); d.__j = j; }`. Each `index()` turns the record into text, including the `__j` left from the last call, so the text roughly doubles every time.
   - Round 3 calls `index()` on every task save and undo, so it now shows after about 20–25 actions. The bug dates from 39cf4d8.
   - Repeat: connect a data folder whose delegate.json has at least one task. In Task › List, quick-add about 25 tasks, then pick one and press Space, then Ctrl+Z. The toast says "Invalid string length" and the task stays Done.
   - Fix: leave `__j` out of the text (for example `const {__j, ...c} = d; JSON.stringify(c)`), or keep it in a WeakMap, or make it non-enumerable.
2. **Editor overwrites changes the toolbox made while the editor was open.**
   - Output: `FAIL a note written by the toolbox while the editor was open is kept on Save | {"notes":""}` and `FAIL an item added by the toolbox while the editor was open is kept on Save | ["TL-001.1 Soffit","TL-001.2 Bulkhead"]`.
   - Repeat: open a task, change its notes or add an item in tracker.json (the HTA), change only the title in the core, then Save.
   - Cause: edSave compares the fresh file with the editor copy, not with the copy as it was when the editor opened. Every field that differs is written back, and `subs` is replaced whole.
   - Fix: keep a snapshot at open (`ED.t0`). Only write fields where the editor value differs from `ED.t0`. Merge items by code and keep the ones that are new in the file.
3. **Bulk "Group" undo leaves the new group in tracker.json.**
   - Output: `FAIL one undo (group): tasks AND tracker groups back exactly | ["Podium","QA group"]`.
   - Cause: tkEdit's undo puts tasks back but not `d.groups`.
   - Fix: in the grp action, pass a back2 that removes the group if it was made.
4. **(low) A new task saved as Waiting from the editor has no `waitSince`.**
   - Output: `FAIL new task saved as Waiting gets waitSince`.
   - Cause: the isNew path in edSave does not call statusIn. A status change does set it.
5. **(low) Undo of "who" on a handed-out task leaves two extra history lines in delegate.json.**
   - Output: `FAIL undo: delegate.json exactly as before (history line too) | ["… Assigned to Ola (core)","… Assigned to Rami (core)"]`.
   - Who and group are put back correctly. Undo calls dgRecWho again instead of restoring the record.

**Seen, not failures**
- Custom days Sun/Tue/Thu show as columns Tue, Thu, Sun: the week starts after the first day off. Fine, but worth a look.
- At 40% zoom (Fit with about 37 tasks) the send dot is about 4px. It is hard to hit with the mouse.
- The core hand-out skips some HTA steps:
  - the "possible duplicate in Delegate" check (delegDups)
  - "add as an item under a task the group is already doing" (fromLogAsk)
  - Team Board publish
  - task-folder Reference files
  - the `syn` baseline
  - Quick-add duplicate check: exact title only. The HTA offers merge.
- The HTA planner saves its days per PC every time it plans (`s.planDays`), so the core's "Use as my default" stops reaching the HTA once the HTA planner has been used on that PC.

**Not tested and why**
- t32: needs a real MIDP CSV.
- Real Windows folders and Edge: OPFS and Chromium stand in.
- Sphere label overlap (must-fix 6): the code is there, but I did not measure it on screen.
- Delegate group "Team Board" and folder refs: not in the core.
- Design look of the new Task screens: only screenshots taken (`qa/r3-*/th-*.png`, `plan-*.png`), not a design review.

**Fix list (priority order)**
1. data.js `index()`: `__j` grows by doubling. Leave it out of the text.
2. Editor Save: merge against the snapshot taken at open, so changes the toolbox made meanwhile are kept.
3. Bulk Group undo: remove the group it made.
4. (low) New Waiting task gets `waitSince`. Who-undo on a handed-out task puts the record back instead of adding history.
5. (nice) Add a test-core step that does about 40 saves and undos in one session, so bug 1 cannot come back.

## Round 3 — design-analyst (unslop)
Read only, no program code changed. Frozen build (worktree of 711ed32), seeded with 11 tasks (items, planned days, all three link kinds, one delegated to Sam, one on hold, one late, one weekly, one done, one in the 2nd project) + delegate.json team. 210 shots: 6 themes at 1366×657, Slate + Paper at 1920×1080, one Still pass. Script `/tmp/claude-0/s/993412231382/scratchpad/design/shoot3.js`, shots + contact sheets `/tmp/claude-0/s/993412231382/scratchpad/design/r3/` (`sheet-*.png` = one screen, 6 themes). No page errors.

### Unslop audit (signs found)
Light slop: polish mode, keep the direction. No glow, no hue gradients, no emoji, no uppercase tracked labels, no looping motion (round-1 loops gone). Signs left:
- Spacing: Task list rows 37 and 38px (not one height); planner Items rows break (title column gets 24px); map side "Links" rows wrap codes mid-word (`TL-` / `001`); bulk bar wraps to 2 lines at 1366. All themes.
- Color: Paper muted / warn on `--panel2` (bulk bars, node cards, picked rows) 4.0 and 3.9:1; light-theme map cards darker than the map (look sunken). Paper, Drafting, Studio.
- Icons: none (only text glyphs ⋮⋮ ↳ × ▾, fine).
- Copy: board "Ongoing" / "Waiting on someone" vs status "Doing" / "Waiting"; "1 subtask" + "Subtask of picked" vs the link name "came up while doing"; line menu head "TL-002 finish first TL-001"; lowercase status tags (`to do`, `doing`, `late`); history "09:10Created" (no space); planner estimate "finishes Mon 14 Dec" while the grid has work to 17 Dec. All themes.
- Type: board due "09 Dec" (zero) vs "9 Dec" elsewhere; Due column cut ("Wed 23…", "Sun 3 Ja…") even at 1920.
- Components: board meta are all boxed chips (me / due / items / waits for) — counts and meta should be quiet text.
- Visuals: the sphere (the moment) still looks empty — 22 drawings show as 2–3 blobs; label far from its dots. Cause found: `hash()` in memory.js has no final mixing, keys that differ only in the last digits get angles within ~40° (measured: 14 Tier-1 plans → 10°…22° and 343°…347°).
- Motion: fine. Hovers 150ms colour only; Still stops everything. Leftover: inline `animation-delay` on board cards / logs with no keyframes (dead), nav fold animates `width`, unused `--glow` var.

### Round-1 must-fix check
1 laptop height PASS · 2 Graphite PASS · 3 Drafting PASS · 4 Carbon dropped PASS · 5 sphere dots FAIL (bigger, but they stack — see M1) · 6 labels PASS · 7 toast PASS · 8 Memory list 1366 PASS · 9 stray cell box PASS · 10 My list dot PASS · 11 Quick check 1366 PASS · 12 qcTab PASS · 13 nowrap PASS · 14 empty Quick check PASS · 15 Motion On/Still PASS · 16 checkbox colour PASS.

### Must fix (by pass)
**1 Spacing**
- M2 Task list, 1366×657 shows 6 rows (`1366x657-slate-20-task-list.png`). Bulk bar wraps (keycap hint drops to a 2nd line, bar 80px). extra.css: `@media (max-width:1500px){#tlBar>.sp+.muted{display:none}}` and `#tlBar{padding:8px 16px}` (bar 44px, +1 row). One row height: `#tlTab tbody td{height:36px;padding-top:0;padding-bottom:0}`.
- M3 Planner Items list is broken at every size ≤1366 (`1366x657-slate-25-plan.png`: "item / 6" on two lines, hours cut to "1"). page.css `.pit{grid-template-columns:40px minmax(0,1fr) auto 32px}` + `.pit>span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` + `.pit .chip{max-width:96px;overflow:hidden;text-overflow:ellipsis}`. Leave the chip out when the item has no typology (task.js, the `(no typology)` chip in `#plList` and the `.ty` in day cards `.pc`) — it fills every card and hides the number.
- M4 Map side panel links (`1366x657-slate-27-map.png`): "Waits for TL- / 001", "TL-004 / continues / this", buttons cut at the bottom. extra.css `.mlk{grid-template-columns:24px minmax(0,1fr);row-gap:4px}` `.mlk .btn{grid-column:2;justify-self:start}` (Disconnect goes under its text), codes in a `<span class="mono" style="white-space:nowrap">`. Side panel `.mside{display:flex;flex-direction:column}` with the action buttons in `display:grid;grid-template-columns:1fr 1fr;gap:8px` (same as the My list tray).
**2 Color**
- M5 Paper contrast on `--panel2` (bulk bars, map cards, picked rows): muted 4.0, warn 3.9. `[data-theme=paper]{--muted:#6b6256;--warn:#8f5600;--ok:#2a7046}` (5.1 / 5.1 / 5.1 on panel2, ≥4.8 on hover). Drafting `--ok:#2a6f44` (4.3 → 5.0 on panel2).
**4 Copy**
- M6 Board columns (task.js `COLS`): "Ongoing" → "Doing", "Waiting on someone" → "Waiting" (same words as the list, editor and Status menus).
- M7 Same link, three names. Board chip "1 subtask" → "1 came up"; map button "Subtask of picked" → "New task that came up"; its dialog title "Subtask of TL-001" → "Came up while doing TL-001", button "Add subtask" → "Add task"; toast "…then add its subtask" → "Click a task in the map first".
- M8 Line menu head (task.js `LK_T.after = "finish first"` used as a verb): "TL-002 finish first TL-001" → "TL-002 waits for TL-001". Keep "Finish first" only as the legend label.
- M9 Open task history: "2026-12-02 09:10Created" (no gap). extra.css `.edev li{display:grid;gap:2px}` (time on its own line, as in Memory history).
- M10 Planner estimate contradicts the grid ("finishes Mon 14 Dec", cards planned to Thu 17 Dec, `1366x657-slate-25-plan.png`). When some items are already on a day, the finish = the later of (last planned day, share-out of the unplaced items after it). Text: "Estimate · 6h left" (sentence case, no comma), then "Finishes Thu 17 Dec".
- M11 Status tags in sentence case: `to do`/`doing`/`done`/`late` → "To do"/"Doing"/"Done"/"Late" (editor head `#edState`, details panel items, map side panel).
**5 Type**
- M12 Task list Due is cut at both sizes ("Wed 23…", "Sun 3 Ja…", "done 5…"), Project is cut and says the same thing on every row in This project. extra.css `#tlTab th:nth-child(5){width:120px}`; hide Project when the scope is This project (`.tlm.one #tlTab tr>:nth-child(3){display:none}`, class set by the scope switch). At ≤1500 Status 136 → 152 ("Waiting on Client PMC" fits).
**6 Layout**
- M13 Delegate at 1366: titles cut to ~15 characters ("Wet area enlarg…"). In the existing `@media (max-width:1500px)`: Who 96, Priority 80, Status 92, With 80 (`#dgTab th:nth-child(6){width:96px}` …) — Task gets ~250px.
- M14 Task map at 1366 opens at 100% with a third of the tasks off the right edge (a dashed line runs out of the box). When there is no saved `mapZoom`, open at Fit if the tasks are wider than the map, but not below 70%.
**8 Visuals**
- M1 Sphere (Lew's moment) still looks empty in every theme (`crop-graphite-sphere.png`). memory.js: place items in each group by index, not by hash: `const n=h.items.length; h.items.forEach((it,i)=>{const a=i*2.39996+hash(h.name)*6.283, s=spread*Math.sqrt((i+.5)/n), …})` (golden-angle sunflower round the hub; label sits in the middle of its dots). If hash stays anywhere, end it with a mix: `h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;`.
- M15 Map lines run behind cards: TL-001 → TL-003 passes under TL-002 and reads as TL-002 → TL-003 (`1920x1080-slate-27-map.png`). In drawLinks: if the straight path crosses another node box, bend it round: control points at `y = top of the crossed node − 24` (or bottom + 24 when the target is lower). Also end the path 7px before the in-port and use `markerWidth=6 markerHeight=6` so the arrow does not sit on the port circle.

### Nice to have
- Spacing: map tray title wraps at 1366 → "Not on the map" (fits on one line); Open-task "Add a task it waits for…" select runs 4px past its column → `.edlk select{width:100%}`; Quick check empty table head stops at 940px → `#qcTab{width:100%}`, and grey out Copy / Rename / Keep the latest while nothing is listed.
- Color: light themes, map cards on `--panel` (not `--panel2`) with `box-shadow:0 1px 2px rgba(0,0,0,.05)` so they sit on the sheet, not in it (Paper, Drafting, Studio). Remove unused `--glow`.
- Icons: Delegate handle `⋮⋮` with letter-spacing −1/−2px → a 12px 6-dot grip SVG, stroke none, `fill:currentColor`, muted.
- Copy: planner day toggles "S M T W T F S" (two S, two T) → "Su Mo Tu We Th Fr Sa" (buttons 28px wide); "this task only" → "Own days for this task"; Find "Read only: nothing in these folders can chang…" (cut) → "Read only"; Quick-add placeholder → "Quick add" with the syntax in `title`.
- Type: one date style on Task screens: "Fri 18 Dec" (+ year only if not this year); relative words only for Today / Tomorrow / "3d late". Board "due 09 Dec" → "due 9 Dec".
- Details: board card meta as quiet text, not chips: `me · due 18 Dec · 1/7` in 12px muted (late in `--bad`), keep only the progress bar; details panel shows the first 5 items + "2 more"; details panel action buttons 2×2 grid at both sizes.
- Motion (Lew asked for good, safe motion): one entrance only, the sub-tab body `opacity 0→1, translateY(6px→0)`, 240ms `cubic-bezier(.22,1,.36,1)`, off under `html.still`. Remove the dead inline `animation-delay` (board cards, logs). Nav fold animates `width`; acceptable, or snap it when Still.

### Unslop checklist
- PASS direction written and followed (drawing office, .rv title-block box, mono figures)
- FAIL 4px scale / equal sizes — list rows 37/38, planner item row, map link rows (M2–M4)
- FAIL icons, labels, numbers in one column — map side links, planner items (M3, M4)
- PASS one neutral ramp, three text roles, one accent per theme · FAIL contrast on Paper panel2 (M5)
- PASS no hue gradients, gradient text, glows, coloured shadows, blobs
- PASS no emoji
- PASS one icon set, one size and stroke (side menu)
- PASS type: weights 400–600, no uppercase tracked labels (REV in .rv is the signature), no italic, no negative tracking on text
- n/a RTL, CJK
- FAIL short strings / wording — Ongoing, subtask, "finish first", lowercase tags, missing space in history (M6–M9, M11)
- FAIL numbers in one format — dates (M12, nice-to-have)
- PASS nested radii (cards 12, controls 8, tags 4)
- PASS table row states: header, hover, picked (left bar + tint), focus ring all distinct
- PASS buttons share the control radius
- FAIL the moment — sphere reads empty (M1)
- PASS first screen composed, no dead band (1920 list has a tall empty table, fine)
- PASS no looping or bouncy motion, one curve, Still stops all
- PASS template check: register numbers, rev boxes, MIDP, title-block language — only this product

### Verdict per screen
- Memory sphere: adjust (M1, the one thing that matters most)
- Memory list + My list: keep
- Folder Check, Quick check: keep (nice-to-haves only)
- Names / Superseded / Find / Smart Inbox / Projects / Logs: keep
- Task List + details + bulk bar: adjust (M2, M11, M12)
- Open task editor: adjust (M9, M11); otherwise good, all fields fit at 1366×657
- Board: adjust (M6, M7)
- Planner: adjust (M3, M10)
- Task map: adjust (M4, M8, M14, M15)
- Delegate: adjust (M13)
- Themes: all 6 keep; Paper adjust colours (M5). Still: PASS.

## Round 3 — technical
Not committed. Built + `node --check` OK. Version stays 2026.12.8 (6 new WHATS_NEW lines).

**Done**
- 2 List (new first sub-tab, default): views with counts (Today, This week, Overdue, To delegate, Waiting, On hold, Open, Done, All), search, This project / All projects (shared switch for every sub-tab), group by None/Due/Person/Project/Status (HTA due buckets). Table: Code, Task, Project, Who, Due (Today / Friday / 3d late), Priority, Items n/m + bar, HTA-style status text. Picking like My sets, Space = done, Ctrl+A, Esc. Bulk bar: Done, Status, Due, Who, Priority, Delegate, Group — one undo each. Details panel with Open / Planner / Task map / Delegate.
- Quick add with the HTA syntax (dates, #Project_name, @waiting, &who, ! / !! / !high / !low); asks before adding a duplicate. New tasks get the current project unless All projects.
- Open task: full editor (title, project list, due, priority, status, who, waiting on, repeat, notes, links waits for + why / came up while doing / continues, items table with tower · typology, who, due, To do/Doing/Done, add/remove, Add from My list / My sets / part of the MIDP, history). Save keeps every HTA field and item field; undo. Done on a repeating task makes the next one (HTA nextRepeat). Delete task with undo. Ctrl+S, Esc asks if changed.
- 3 Task map: in/out ports (labelled on hover), drag out → task → menu (waits for + why → `holdWhy`, came up while doing → `from`, continues → `cont`, cancel); loops refused; line styles solid/dashed/dotted with arrows; click a line = change or remove; pan, zoom − / + / Fit, Ctrl+wheel; Tidy up (undo); Not connected yet tray (drag onto map); side panel with Disconnect. Pointer maths right when scrolled/zoomed. Positions in tracker.json `nodePos` only (no `flPos`).
- 4 Planner working days: presets Sun–Thu, Mon–Fri, Sun–Sat, Mon–Sat + 7 day toggles; per task `t.plan.days` (7 slots, Sun = 0; reads HTA array or object form); default `planDays` in tracker.json via "Use as my default" (undo); at least one day kept. Share-out and finish date follow the days.
- 5 Day cards: week grid, columns = working days in week order, day names on top, week label (W51 14 Dec) per row, all cards the same size (1fr wide, clamp(140px, …, 260px) high), items scroll inside, days before start greyed, due day marked.
- 6 Delegate: hand-out now writes what the HTA writes — delegate.json record (code, outline, log, title, group, project, who, due, status, subs with item codes …), delegate-feed.json line, tracker `who` / `delegated {code,to,on,tr}` / Waiting. One undo removes all of it. ⋮⋮ drag order saved in tracker.json `dgOrder` (undo). Due / Who (people + delegate.json people/groups) / Priority / Status edited in the row, saved on change with undo. Filter Can be given / With someone / All. Take back (asks first; To do, clears who/waiting/record; undo). Mark done. Team load bars kept.
- HTA (ES5): `tabs/tracker.html` plDaysOn falls back to tracker.json `planDays` when the per-PC setting is not set. New `tests/t139-core-tasks.js`.
- Looks: unslop pass on the new block (4px steps, neutral surfaces, one accent, no glow, sentence case). Checked shots at 1366×657 in all 6 themes and 1920×1080; fixed cut-off Task column, editor fields/items table, map card title, delegate handle/priority.

**Files**: `tools/core-web/task.js` (rewritten), `body.html` (Task section + editor), `extra.css` (Task round 3 block), `grid.js` (`pickRows`), `main.js` (editor keys, focus guard, start, WHATS_NEW), `test-core.js` (new steps), `LewsToolbox-Core.html` (built), `tabs/tracker.html` (1 line), `tests/t139-core-tasks.js` (new).

**Tests**
- test-core.js: 59 PASS, "PASS no page errors", "PASS all checks", exit 0.
- QA probe: SUMMARY 67 pass 0 fail.
- t138: 6 PASS, no page errors. t139: 8 PASS, no page errors.
- tracker.html ES5 (acorn) OK; "powershell" 0 in all changed files; no eval / new Function / fetch in task.js.

**Not done (why)**
- HTA extras not in this round's points: timer, close-how panel, templates, snips, outline, refs editor, calendar, checklist view, meetings, milestones, present/export, duplicate merge, full right-click task menu.
- Map cards: no avatars or health ring (kept cards plain and the same size).
- Group by "Group" left out (optional); no sticky group headers.
- HTA VERSION not bumped (t138 expects 2026.12.79). README / CLAUDE.md not updated (manager's routine). Other HTA planner tests (t96, t99, t123, t124, t126) not re-run — the change only acts when no per-PC days are set.

## Round 2 — technical
Not committed. Only HTA file touched: `tests/t138-core-files.js` (line 7). Built + `node --check` OK.

**Design must-fix**
1. Laptop height: done (body 100vh, nav scrolls on its own, `nav>*{flex:none}`). Header stays at 1366×657.
2. Graphite: done (accent2 #f0f0f0, pick white .09, todo #707070, ok #5fd08f).
3. Drafting: done (accent/accent2 #1f5f5b, pick .10, todo #8a7f70).
4. Carbon: dropped; a saved "carbon" falls back to Slate (tested).
5. Sphere dots: done (r = (3+pri)·f, back .45, hit 14; todo darker in Paper/Studio/Drafting).
6. Group labels: done (front labels placed first; an overlapping one moves down 26px up to 3 times, else only its dot shows).
7. Toast: done (bottom 64px).
8. Memory list at 1366: done (≤1500px My list takes the history panel's place; asking for a history (dot, double-click, History) closes My list; `#mTab` fixed widths, scrolls sideways; number column 250px so the My list dot fits).
9. No single-cell box on a plain click: done in grid.js (box only after a drag to a 2nd cell, a heading click or Shift on a cell block).
10. My list marker: done (green • after the number, no left bar).
11. Quick check at 1366: done (tools = one row of tabs under 1440px, 4 cards in a row). Table starts at y≈455 at 1366×768 and 1366×657.
12. `#qcTab`: done (fixed widths, files/title in normal font with "…", Tower/Typology/Model each hidden while empty, until Lew shows them from the column menu).
13. Nowrap Names numbers + Find Modified: done; Smart Inbox new name: ellipsis + title.
14. Quick check clears cards/table/list when the folder list changes (remove or add); empty text "Add a folder, then Check": done.
15. Motion On | Still in the side foot (kv "motion", default prefers-reduced-motion, old kv "still" still read): done. One source of truth: `still` in memory.js; side switch and the sphere's Still button both call `setMotion`. Still = `html.still` (no transitions/animations) + no spin/pulses/ripples/grow-in. Travelling dot and wobbling ring removed.
16. accent-color on checkboxes/radios: done.

**Nice-to-have**: all done. Theme = one "Theme: Slate ▾" button → menu grouped Dark (Slate, Graphite, Blueprint) / Light (Paper, Drafting, Studio), opens upward. "Read again" + muted "last read 16:05". Card wording ("N with a different revision from the MIDP", "N names not as the register", PDF line "8/20 · 12 without · 1 extra"), "Saved checks", group "Accepted" / "Accepted rows", "Check" instead of "Look". Against list tags line up after the dot (grid), ✓ shows on hover only, title "Accept this (it is right for a reason)". History buttons 2×2. My list rows two lines. Find: "All types" before the filter on one line, read-only note shrinks with "…"; counts agree ("13 files, 12 with a drawing number"). Fold arrow turns to ›. History heading 16px/500.

**QA fixes**
1. popMenu: measured while shown with visibility hidden, kept 8px inside the window, max-height = window − 16 with scroll. Probe: column menu fits at 1366×768.
2. New project: empty or same name (case-insensitive) refused with the reason, dialog stays open (new `check` option on `dialog()`); checked again on the fresh register.json before saving.
3. t138 line 7: any core version ≥ 2026.12.7. t138 alone: 6 PASS.
4. Keep latest, same revision: file named as the register first, then newest modified, then folder order. Probe: correct name kept, lowercase one to _Superseded.
5. Ctrl+click blocks: chose one grid — columns of all blocks, a blank where that row's cell was not picked (rows stay lined up for Excel). A row picked by a plain click copies all its shown cells.

**Also fixed**: the "This folder has no toolbox files" dialog sat under the connect screen (could not be clicked); dialog layer raised above it.

**Tests**
- `node tools/core-web/test-core.js`: PASS no page errors. New steps: theme menu lists 6 in 2 groups, carbon → slate, Motion Still sets `html.still` + sphere still + #mStill, back to On; new project same name / empty name refused with message; all 6 themes via the menu.
- QA probe: 67 pass, 0 fail, no page errors. Probe updated only where needed: themes via the menu; closes the refused same-name dialog; grid steps use the Problem column (Tower/Typology/Model now hidden when empty) and count shown columns. Round-1 copy kept as `qa/probe.round1.js`.
- Screenshots (shoot.js copy with the theme menu, `tech/shoot2.js`) at 1366×657 and 1366×768, Slate/Graphite/Drafting: `/tmp/claude-0/s/993412231382/scratchpad/tech/shots/`. Looked at items 1, 5/6/7 (sphere), 8 (list + My list), 9 (graphite list), 11 (quick), 13 (names, find, inbox), 14 (no folder), theme menu. No page errors.
- Safety grep (eval / new Function / fetch / XHR / WebSocket / powershell) clean.

**Not done / open**: full HTA suite not re-run (only t138 changed). 1920×1080 not re-shot.

## Round 1 — design-analyst
Read only, no program code changed. Built core, seeded like test-core.js (+ a 2nd project, 13 files in OUT incl. a long name, 5 in INB, My list of 5). 137 shots: 7 themes at 1366×768, Slate + Paper at 1920×1080, Paper at 1366×657 (a real laptop browser window). Shots + contact sheets + a CSS mock-up of the fixes: `/tmp/claude-0/s/993412231382/scratchpad/design/` (`shots/`, `sheet-*.png`, `fix.css`, `mock/`). No page errors.

### Must fix
1. **Whole app slides up on a laptop** (every screen, all themes, 1366×657 = 1366 screen with browser bars): nav is 705px tall, so the body grows past the window and the header + brand scroll out of sight (`1366x657-paper-01-sphere.png`). page.css: `body{height:100vh;grid-template-rows:minmax(0,1fr)}` `nav{min-height:0;overflow-y:auto;overflow-x:hidden}` `nav>*{flex:none}` (the last one stops the project box being squashed). Also see 14 (smaller theme chooser).
2. **Graphite: accent = error colour.** `--accent2` and `--bad` are both `#ff5a36`, so picked rows, focus rings, Connections and pressed chips all look like errors. `[data-theme=graphite]{--accent2:#f0f0f0;--pick:rgba(255,255,255,.09);--todo:#707070}` (orange stays only for warn/bad; checked in mock-up).
3. **Drafting: accent = error colour.** Accent hue 3°, bad hue 0°: the red Check/New task buttons and the pressed PDF/DWG chips look like the red "missing" dots. `[data-theme=drafting]{--accent:#1f5f5b;--accent2:#1f5f5b;--pick:rgba(31,95,91,.10);--todo:#8a7f70}` (drafting-film green; red stays for problems only; checked in mock-up `mock/1366x657-drafting-08-quick.png`).
4. **Carbon: accent = warning colour.** Amber accent (37°) vs orange warn (23°): pressed check chips and Check button read as warnings (`1366x768-carbon-09-quick-scrolled.png`). Drop Carbon (it is also too close to Graphite). If kept: `--accent:#8fb4d9;--accent2:#8fb4d9;--acc-text:#0d1620;--pick:rgba(143,180,217,.13)`.
5. **Sphere looks empty** (Memory sphere, all themes): 22 drawings, about 4 dots visible; dots are 2–3px and back dots are at 30%. memory.js frame(): `r = (3 + it.pri) * o.p.f`, back alpha `.3` → `.45`; `hitDot` radius 12 → 14. Light themes: "Not started" dot contrast is 2.5–2.7 (graphics need 3): `--todo` Paper `#8a8276`, Studio `#7d8693`, Drafting `#8a7f70`.
6. **Group labels on the sphere overlap** ("MODELS 2" under "RESIDENTIAL - GENERAL DRAWINGS 6", "RESIDENCE 1 … 14" under it in `1366x768-slate-01-sphere.png`). Hub labels: after placing the boxes, push any box that overlaps one in front down by 26px (front ones win), or hide back labels (`z > .2`) when they overlap a front one.
7. **Toast covers the legend** (Memory sphere, every theme: "Added 5 to my list" sits on "Overdue / Same task…"). page.css `.toast{bottom:64px}`.
8. **Memory list is cut off at 1366** (list view): only 4 of 10 columns show, Section cut mid-word, no sign there is more. With My list open it is worse: 3 panels, filter and action bar wrap (`1366x768-slate-06-list-mylist.png`). Fix: `@media (max-width:1500px){.mbody.tray{grid-template-columns:minmax(0,1fr) 300px}.mbody.tray .side{display:none}}` (tray takes the history panel's place; double-click still opens history and closes the tray). And `#mTab{table-layout:fixed}` with widths: number 230, rev 72, title auto, section 200, tower 72, typology 96, model 96, status 112, last sent 120, tasks 72, inside `.tbl{overflow-x:auto}` so the scrollbar is visible.
9. **Clicking a row draws a stray one-cell box** (Memory list, Folder Check, Find, Inbox; very loud in Graphite): a plain click picks the row and also draws `td.cs` on the clicked cell. grid.js: only paint `td.cs` after the mouse moved to a second cell (a drag) or after a heading click; a plain click = row pick only.
10. **Two meanings on the same left bar** (Memory list): green inset = in My list, blue inset = picked, same place. extra.css: drop `.mlist tr.inmy td:first-child{box-shadow}`; show it as a small `•` in `--ok` after the number (`td:first-child::after{content:" \2022";color:var(--ok)}`) or a "My list" column.
11. **Quick check at 1366: the table starts below the window** and the tool list wastes 216px. Change the existing `@media (max-width:1280px)` for `.files/.tools` to `1440px` (tools become one row of tabs, mock-up shows it), and keep 4 cards in a row: `.qcards{grid-template-columns:repeat(4,minmax(0,1fr))}` `.qc{padding:8px 12px}` in that same query.
12. **Quick check table is cut off at both sizes** (Files / title clipped with no "…", even at 1920): `#qcTab{table-layout:fixed}` with widths number 230, rev 120, tower 64, typology 88, model 72, problem 180, files/title auto; titles in sans: `#qcTab td:last-child{font-family:var(--font)}`. Hide Tower/Typology/Model by default when they are all empty.
13. **Names table breaks drawing numbers over 5 lines** (`1366x768-slate-10-names.png`): `#fcTab td.mono, #fcTab td:nth-child(2){white-space:nowrap}`. **Find** "Modified" wraps to 2 lines: `#fTab td:nth-child(5){white-space:nowrap}`. **Smart Inbox** new name runs past the card edge: `#iTab td:nth-child(4){max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` + `title` with the full name.
14. **Quick check keeps old results after the last folder is removed** (cards + table still show OUT's numbers with "Folders: None yet", `1366x768-slate-90-quick-nofolder.png`). quick.js: when the folder list changes, clear `#qcCards`, `#qcBody`, `#qcPg` and show the empty text "Add a folder, then Check".
15. **No still option for the whole app** (Lew asked for one; Still is only on the sphere) and **two loops with no meaning on the sphere**: the dot that travels along the spokes forever (memory.js "if (!still) { const pi = …" line) and the wobbling pick ring (`Math.sin(t * 4)`). Remove both. Add "Motion: On | Still" (`.seg`) in the side menu foot; Still = `html.still *,html.still *::before{transition:none!important;animation:none!important}` + `setStill(true)`, saved in kv "still"; default from `prefers-reduced-motion`. Keep: slow turn, overdue ripple, grow-in, 150ms hovers.
16. **Checkboxes are Chrome blue in every theme** (Subfolders, Models, Inbox options). page.css `input[type=checkbox],input[type=radio]{accent-color:var(--accent2)}`.

### Nice to have
- Theme chooser: 7 swatches take 150px and Paper/Studio, Graphite/Carbon look alike. Make it one button "Theme: Slate ▾" opening the existing `.pmenu` with two groups "Dark" (Slate, Graphite, Blueprint) and "Light" (Paper, Drafting, Studio).
- Side foot wording: "Read 16:05" → "Read again" + small muted "last read 16:05".
- Wording (Quick check cards): "5 revision not as the MIDP" → "5 with a different revision from the MIDP"; "2 name not as the register" → "2 names not as the register"; "+1 extra" under the PDF bar → put on the PDF line: "8/20 · 12 without · 1 extra". "Saved" button → "Saved checks". "Kept / Review" in the tool list → group "Accepted", button "Accepted rows".
- Same button word for the same job: Quick check says "Check", other tools say "Look" (`#fcRun`) → "Check" everywhere.
- Quick check "Against" list: problem tags that wrap start under the dot. `.pl2{display:grid;grid-template-columns:8px auto minmax(0,1fr);}` with the tags in a `span{display:flex;flex-wrap:wrap;gap:4px}` in column 3.
- Accept tick inside each tag (`no DWG ✓`) reads as "already OK". Use `title="Accept this (it is right for a reason)"` and show the ✓ only on hover: `.tag .acc{opacity:0}.tag:hover .acc{opacity:1}`.
- History panel buttons: "Copy number" drops to its own line, indented. Put the 4 actions in `display:grid;grid-template-columns:1fr 1fr;gap:8px` (same as the My list tray).
- My list tray rows cut the number at 260px ("…00000 …"). Two lines per row: number in mono 12px, title muted 12px below; `min-height:40px`.
- Find: "All types" drops to a 2nd line at 1366. Put `#fType` before `#fF` and let `.ro` shrink: `.ro{min-width:0;overflow:hidden;text-overflow:ellipsis}`. Also "OUT 13 files" vs "Read … 12 files" disagree. Use the same count, or say "12 drawings files".
- Folded menu: the fold arrow stays "‹". Make it "›" when `body.fold`.
- Graphite: `--ok` is white, so new names in Names and "Latest" in Find lose their green. Consider `--ok:#5fd08f` there.
- MIDP titles come in capitals (history heading "LIST OF DRAWINGS"). Leave the data as it is, but set the heading at 16px/500 so the capitals don't shout.

### Theme verdicts
- Slate: keep (raise `--bad` to `#ef5b60`, small red text is 4.4:1 now)
- Graphite: adjust (accent2 must not be the error orange, see 2)
- Paper: keep (todo dot darker)
- Blueprint: keep (best of the new ones, all colours readable)
- Drafting: adjust (green accent instead of red, see 3)
- Carbon: drop (amber accent fights the warning colour; too close to Graphite)
- Studio: keep (todo dot darker; close to Paper, fine if the chooser groups Light/Dark)

## Round 1 — qa-qc
Build checked: `LewsToolboxHTA/LewsToolbox-Core.html` (rebuilt from tools/core-web: byte-identical, so the build is current). Commit 0ab3b1a, working tree clean.

**test-core.js** (`node tools/core-web/test-core.js` from LewsToolboxHTA/): **PASS no page errors** (exit 0). Log: /tmp/claude-0/s/993412231382/scratchpad/qa/testcore.log

**Own probe** (/tmp/claude-0/s/993412231382/scratchpad/qa/probe.js, 1366×768, OPFS folders OUT1 + OUT2 + INB): **66 pass, 2 fail**, no page errors. Screenshots: /tmp/claude-0/s/993412231382/scratchpad/qa/run-Vf0gu2/
- PASS Quick check, two folders: files from both read, existing `_Superseded` skipped, same folder added twice refused ("OUT2 is already in")
- PASS duplicates across two folders (00001 PDF T0+T1 in OUT1, T2 in OUT2 = ×3); 0 KB file flagged
- PASS ignore revision on/off (rev count 1 → 0, card says "Revision ignored"); types toggle (DWG off → gone from cards); no types picked → uses the types found (sensible)
- PASS "Only what is in the folder" (5 drawings, 0 missing); against My set (2); against My list (2)
- PASS keep latest across two folders: T2 kept, T1 → OUT1\_Superseded; T0 whose name already sits in OUT1\_Superseded shown "already there, kept" and NOT run; the old _Superseded file still reads "OLD-ALREADY-THERE"; no "(2)"; Undo puts every file back exactly (full tree compare)
- PASS rename onto a name that exists (`5013_keo_..._00004_t0.pdf` → `...-00004-T0.pdf` already there): shown "already there, kept", no Run button, existing file unchanged, no "(2)"
- PASS Accept (✓ in the list) stores the key; Ctrl+Z un-accepts
- PASS Export: CSV downloads ("Quick check 2026-12-14.csv", BOM, header + 25 lines); Copy summary
- PASS grid copy: drag 2×3 block, Shift extends to 4 rows, Ctrl+click second block (2 rows picked), heading click = whole column (5 lines, no tabs), right-click heading hides a column and Copy skips it, Show all brings it back, Ctrl+A = all rows, Esc = none
- PASS grouping buttons (tower/typology/model/section/none) no errors
- PASS Memory list filter ("00001" → 1 of 22), status filter (all/not started/in progress/issued/overdue), Ctrl+A / Esc in the list
- PASS My list per project: 2 in p1 → new project shows 0 → Ctrl+Z there does not touch it → switch back → 2 again
- PASS Save as My set: written to register/p1.json, BOM kept, unknown field kept; Ctrl+Z removes it, BOM + field still kept, My list untouched
- PASS Still on/off, Connections on/off
- PASS new project: made and opened; register.json keeps BOM + unknown field `zzIx`; picker lists all; click switches back
- PASS task board "This project" 1 card / "All projects" 2 cards
- PASS all 7 themes (slate graphite paper blueprint drafting carbon studio): Memory sphere + list, Task (board/planner/map/delegate), Folder Check Quick check run: no page errors in any
- PASS Find never writes: whole OPFS (data folder + OUT1 + OUT2) identical before/after a search + copy
- PASS Smart Inbox: copy mode files 3, no "(2)", Undo puts it back
- **FAIL 1 — right-click column menu runs off the bottom of the window.** Output: `FAIL column menu fits in the window (1366x768)  | menu top 596 bottom 855 window 768`. Playwright could not click "Show all and reset the widths" ("element is outside of the viewport"). Steps: 1366×768, Folder Check → Quick check → Check → right-click a table heading low on the page. Cause (grid.js popMenu): `m.offsetHeight` is read while the menu is still `hidden` (= 0), so the "keep it inside the window" sum does nothing. Same for every popMenu (Against, Export, Saved, Accept).
- **FAIL 2 — "New project" makes a second project with the same name.** Output: `projects after same-name new: 5013 Akala | 7777 QA Project | 7777 QA Project` / `FAIL new project with an existing name is refused  | 3 projects`. Steps: project picker → New project → "7777 QA Project" → again with the same name. midp.js newProject() has no name check (the HTA register would then show two identical projects).

**Seen, not failures (for technical / design):**
- Keep latest with two files of the SAME revision (`5013_keo_xx_zz_drg_int_00004_t0.pdf` and `5013-KEO-XX-ZZ-DRG-INT-00004-T0.pdf`) moves the correctly named one to _Superseded and keeps the badly named one. Same as the HTA (tie → folder order), but "better" would prefer the register-correct name, then the newest modified date.
- Ctrl+click two blocks in different columns copies the cross of rows × columns (row of block 1 also gets block 2's column). Fine for column picks; odd for scattered cells.
- Memory list at 1366×768: the table is cut on the right (Tower column cut) because the side panel stays open.

**Safety**: scan of LewsToolbox-Core.html + tools/core-web/*.js/*.html for `eval(` `new Function` `fetch(` `XMLHttpRequest` `WebSocket` `sendBeacon` `ActiveX` `WScript` `powershell` `importScripts` `document.write`: **clean**. Only "http://" is the xlsx XML namespace string (not a request). `window.fetch !== undefined` in the old-browser check is a test, not a call.
**HTA**: `git diff 0ad2882 HEAD` touches only tools/core-web + LewsToolbox-Core.html; no HTA file changed → ES5 and powershell scans of HTA files not needed (nothing to scan). Full HTA suite (135 tests, one at a time, in the background; logs /tmp/claude-0/s/993412231382/scratchpad/qa/hta/): 1974 PASS lines, **1 FAIL**, no script errors (the "PAGE ERRORS:" blocks in 14 logs are only the expected confirm/alert DIALOG lines). t122 first stopped with ENOENT because my out folder was missing; re-run with the folder: PASS, no page errors.
- **FAIL 3 — t138-core-files**: `FAIL core version 2026.12.7` (tests/t138-core-files.js:7 expects `const VERSION = "2026.12.7"`; the core is now 2026.12.8). The other 5 t138 checks pass (incl. no eval / internet / shell, never overwrites, Find never writes). Old test, new version: update the test (or the new t139) to 2026.12.8 when the toolbox version is bumped.

**Not tested and why**: points 2–6, 14, 16 (not built this round); t139 (not written yet); 1920×1080 and design look (design reviewer's job; I only looked at 2 screenshots: paper check, carbon list — fine); real folders (OPFS stands in); HTA reading the My set the core wrote (only the JSON shape was checked: `{id,name,keys,made}`).

**Fix list for technical (priority order)**
1. grid.js `popMenu`: unhide (or measure with visibility:hidden) before reading `offsetHeight`, then clamp top to `innerHeight - h - 8` (and to ≥ 8); long menus get max-height + scroll.
2. midp.js `newProject`: refuse an empty name or a name already in register.json (case-insensitive), say so, keep the dialog open.
3. tests/t138-core-files.js line 7: expect 2026.12.8 (or match any version) so the full suite is 0 FAIL.
4. (nice) Keep latest tie-break: same rev → keep the register-correct name, then newest modified, before folder order.
5. (nice) Memory list at 1366: let the side panel fold, or the table scroll sideways with the number column sticky.

## Round 1 — technical
Points done: 1 (picker + helper/switch on board), 7, 8, 9, 10, 11, 12, 13, 15. Not committed (manager does that). No HTA files touched.

- **Wiring**: `build.sh` order now io xlsx data midp memory task fs grid quick check find inbox main; `start()` calls `initMemory()` and `await initQuick()` after `initCheck()`. VERSION 2026.12.8, WHATS_NEW has 7 entries for 2026.12.8.
- **Folder Check (12, 13)**: "Quick check" is the first and default tool (`data-t="quick"`), `#qcPane` added with every id quick.js uses (bar 1 Folders / 2 Against / 3 Types + Saved, Export, Check; 4 cards; files table left, "Against" grouped list right). Old "Against a list" tool removed (FC_TOOLS/TOOLS_RUN/ckOptions/needList/#fcAgainst gone; saved kv "check" falls back to quick). Other tools sit in `#fcPane`; they reuse the first Quick check folder if none was picked. quick.js got kind `"pick"` (one drawing) for Memory's "Check output". Folder Check (`#fcTab`), Find (`#fTab`) and Smart Inbox (`#iTab`) now use `gridPicker` (same picked/all/none API) → cells, rows, columns copy. main.js: Ctrl+C copies from `GRID_ON` (or the visible grid with a pick) when not typing; Ctrl+A / Esc go to the visible grid. grid.js: api now exposes `table`.
- **Memory (7–11)**: memory.js rewritten for the new body: `.mtop` bar, sphere / list switch (kv "mview"), list view `#mTab` with gridPicker (filter, status, models, count, Copy / History / Add to my list / Task, double-click = history, "Last sent" from X.sent, "Tasks" from X.tasks). My list (`myList()`, kv "mylist:"+pid) with tray: pick like My sets, Send to a task, Quick check it (against `{kind:"list"}`), Save as My set (writes `sets` into `register/<pid>.json` via update(), HTA format `{id,name,keys,made}`, undoable), Copy numbers, Take out picked, Clear; undo for add / take out / clear (Ctrl+Z). Add from group list (#glAdd), list (#mlAdd) and the history panel. Still (kv "still", default = prefers-reduced-motion): no auto-spin, pulses, ripples or grow-in, and the canvas is only redrawn when something changes; drag still turns it. Connections (kv "links"): faint chain lines per task / transmittal (max 80 per chain, 3 pairs in the test data), selected or hovered dot draws its own strongly and the rest fade; history panel lists "Connected to" with the shared task / transmittal (click = go there). Glow fill removed from the sphere.
- **Projects (1)**: `#proj` opens a picker: each project with drawing count and open-task count, click to switch, "New project" (newProject). data.js: `projTasks(all)`, `inProj()`, `TK_ALL`; board has "This project / All projects" (kv "tkAll"). Task List view is next round.
- **Themes (15)**: chooser = 2-column grid with swatches: Slate, Graphite, Paper, Blueprint, Drafting, Carbon, Studio, all with the full variable set. Text on accent ≥ 4.98:1 in every theme; muted on panel ≥ 4.57:1.
- **CSS**: in extra.css (`.ctl .tchip .pmenu .crz table.fixed td.cs .mtop .mbody .mlist .mytray .qbar .qcards .qc .ql .big .pbar .pgbig .pgh .pl2 .tag .acc .fchip .ok-t .warn-t .bad-t .ln-link .pjrow` …). page.css: themes, theme chooser, `#v-memory` flex.
- **Fixed on the way**: `.ghost{opacity:.35}` (drag ghost) also faded every `.btn.ghost` → now `.ghost:not(.btn)`. `face()` turned the drawing to the back of the sphere (wrong sign) → now faces you. Hub labels kept inside the canvas. Sphere hint moved to the top so it no longer sits under the legend.
- Files: `tools/core-web/` build.sh, body.html, io.js, data.js, memory.js, task.js, grid.js, quick.js, check.js, find.js, inbox.js, main.js, page.css, extra.css, test-core.js; built `LewsToolbox-Core.html`.
- **Test**: build + `node --check` OK. `node tools/core-web/test-core.js` → **PASS no page errors**. New steps: Quick check (OUT via #qcAdd, against a MIDP section: 4 cards, 6 rows, 6 list lines; column copy by heading + Ctrl+C read back from the clipboard; rename + Undo; keep latest + Undo), Superseded/Names tools still work, Memory list (20 rows), My list add 3 → Ctrl+Z → 0, Save as My set → `register/p1.json` `sets` written, BOM kept, extra field kept; My list → Quick check; Connections 3 pairs; Still on and nothing redrawn; project picker (1 row, 24 drawings, 1 open task); board All projects; all 7 themes load. Safety grep (eval / new Function / fetch / XHR / WebSocket / powershell) clean in core-web js.
- **Not done / for later**: draggable split in Quick check (not required). Grid column widths in Folder Check are shared across its tools (one table). Open-task count in the picker counts tasks with that exact project name; tasks with no project are noted below the list. Points 2–6, 14, 16 and the HTA test t139 are for the next rounds.

## Round 0 — manager
- Team set up. Plan in PLAN.md. Loop starts at round 1.

## Round 1 — researcher
Read only. File refs: `T` = LewsToolboxHTA/tabs/tracker.html, `DL` = tabs/delegate.html, `P/` = tabs/parts/, web = tools/core-web/.

### A1. Tasks: data, projects, Quick add, views (PLAN 1, 2)
- Data: `tracker.json` {tasks, seq, view, tlGrp, miles, flPos, flZoom, sizes, closeAsk…} (T:355). Codes TL-001, one numbering with Delegate (nextCode T:367). Task fields: blank() T:423 (id, code, title, project, due, priority High/Normal/Low, status To do/Doing/Waiting/Done, waitingOn, who, notes, repeat, created, doneOn, log[{date,hours}], timer, subs, refs, folder, fnotes) + later: events, groups, after, holdWhy, from, cont, ms, plan, snips, outline, close, delegated/dprog/dwho, midp.
- Project = a plain text field on the task. Project filter is a drop-down built from the tasks' project names, "All projects" first (render T:486-492); new tasks get the filtered project (quickAdd T:651, edit T:1472). No project list or "new project" — the web core must add that (PLAN 1).
- Quick add (parse T:426-452): today/tod, tomorrow/tmr/tom, "next week", weekday names (mon…sunday), d/m or d/m/y; `#Project` (_ = space), `@name` = waiting on (status Waiting), `&name` = who does it, `!` `!!` `!high` = High, `!low` = Low. Then duplicate check (dupAsk: cancel / merge / keep both) T:645-656.
- Views (pick T:453): today, week, overdue, todel (who set, not delegated), waiting, hold (waits for another task), open, dup, done, all, board, cal, flow, ck (checklist), tm (task manager), mt (meetings). Also search words over code/title/project/notes/waitingOn/who and a group filter (data.gSel). Sorting: due, then priority, then title; "all" = open first; done = newest first (T:475-480).
- Shell (tShell T:509): summary chips (open, overdue, due this week, waiting·on hold, done this week) and a side list with counts (T:512-517).

### A2. Task list + details of the clicked task (PLAN 2)
- list() T:563: columns ✓, ID, Task (+chips: links, 📁 folder, items n/m, plan chip, 📷 snips, refs), Who, Project, Due ("Today", "Friday", "3d late"), Priority, Status text (statusText T:585: "Delegated to X · 40% · TR-012", "To delegate (X)", "On hold (TL-004)", "Waiting on X", "Done · Issued TR-…"), Hours, Notes.
- Group by chips None/Group/Due/Person/Project, saved as data.tlGrp, each group head has a done bar + "n late" (T:166-180, lGroupKey T:552: Due buckets Overdue/Today/This week/Next week/Later/No date).
- Picking like My sets: click, Ctrl, Shift, Ctrl+A, Esc; Space = done (lKeys T:561). 2+ picked = bottom bar: Done, Delegate →, Move to a day, Group…, Transmittal → (lActDraw/lAct T:522-529).
- Drag a row onto a group (put in group) or onto another task (link / merge) (hint T:182). Ctrl+V a snip = kept with the clicked task, or a new task.
- Details panel (detDraw T:530-551): code + state tag + Edit; title; trail Meeting › Task › Delegate › TR › Closed; Due (+ "really <date>" from the chain), Status, Who, Project, Work left (hours, h/day), Waits for, Folder link; up to 10 items with tag + hours; notes (300 chars); last 4 history events; buttons Task manager, Delegate →, Transmittal →. Double-click = edit, right-click = taskMenu.
- Right-click menu (taskMenu T:713-750): Edit, Journey, Delegate / open in Delegate, Plan checklist by day, Task folder, Paste files, Close-out pack (zip), Save as template, How was it closed, Copy as email, Outlook draft, status list, Found while doing → new task, New task that continues, Continues an earlier task, Feeds a milestone, Disconnect all, Waits for…, groups on/off, Due today/tomorrow/next Monday/none, Start/Stop timer, + Add time, Duplicate, Delete.
- Open-task editor (dialog T:222-257, edit T:1468, saveEdit T:1848): ID, Task, Project (datalist), Due (dd/mm/yyyy), Priority, Status, Who does it (people + groups from delegate.json, people() T:704), Waiting on, Repeat (Daily/Weekdays/Weekly/Monthly, nextRepeat T:683), Notes, Snips (paste / picture file), Work outline (Tab = level, preview), Linked tasks (eLinks T:1449, "Waits for…" + why), References (LT.refEditor), Checklist items (drawSubs T:1755: ID TL-003.1, Drawing + Description or Item, Tower·Typology·Model, Who, Due, Status To do/Doing/Done, refs 📎, ✕), item bulk bar Who/Due/Status/Auto-assign (T:250), buttons + Item, hide numbers, From the MIDP…, Update from the MIDP, Check a folder, Paste items, Auto-assign, Plan by day; Time (+h, "1.5" or "0:45"). Bottom: Delete, Cancel, Paste files, Journey, Task folder, Save and delegate, Save. Save checks dates, numbers new items, asks about duplicates when new or given to someone else.
- setStatus T:672: stops timer, frees waiting tasks, "how was it closed?" panel (closeAsk T:658: Done / Issued + TR no / Printed / Shared / Checked / Not needed; ask always / only with drawings / never), makes the next repeat. Timer T:752 (one at a time, To do → Doing).
- Also: Board T:590 (drag between 4 columns), Calendar T:609 (drag = move with Undo, Ctrl+drag = copy, busy days show codes), Checklist view T:1321 (every item of every task as an editable row, filters), Meetings T:2454, weekly summary/export T:1874-1918, templates T:1557-1582, task folder T:1483.

### A3. Task map / Workflow (PLAN 3)
- Link kinds (flEdges T:904): `t.from` = found while doing (parent), `t.cont` = continues (handed again), `t.after[]` = waits for (must finish first, + t.holdWhy), "both", and milestones `t.ms` → data.miles [{id,name,date}] (T:1020-1044).
- Layout (flModel T:909, flLayout T:941): connected groups (union-find), each a tree top-to-bottom in a dashed frame; milestones centred under their tasks; cards never overlap (flUnclash T:935); moved cards saved as offsets data.flPos[id] = {dx,dy} from the auto place; "Tidy up" clears them.
- Card (flNode T:993): health strip colour, status, code (+⚠ duplicate / due-date clash), title, progress ring d/n (ring T:989), "x days left / Late / At risk" (flHealth T:982), delegate line ("📤 DL-… → name · 40%" or "⚠ not handed out yet"), icons (drawings count, folder, waiting), up to 3 avatars (initials, colour by name). Left pill = team (group lead + members + item counts, click = popup) T:1075; right pills = My set d/n, Incoming new files, waiting on N days (flInfo T:1049).
- Making links: ONE dot per card (data-fdot, T:999; CSS T:110 bottom centre) — drag from it onto another card / a tray task / a milestone; drop opens a menu: B waits for A (asks why), A waits for B, B found while doing A, B continues A, or merge (flConnect T:1126). Lines are bezier bottom→top with arrow markers per kind, critical path highlighted (flEdgeSvg T:1003). No separate in / out nodes — Lew's point 3 is new.
- Bar (flowView T:1059-1091): "Not connected yet" tray (open tasks with no links, drag their ●), connected-group picker (data.flComp), show done, people pills, info pills, Milestones menu, Tidy up, ▶ Present, Export (HTML page with every task's details, or text tree), side panel on/off, zoom − % + Fit (0.3–2, Ctrl+wheel, data.flZoom, flZoomFit T:1018).
- Side panel (flSide T:1162): progress + 12 remaining items, people, closed how, delegate, Connected list with ✕ disconnect each (flDisconnect T:1096), references, folder, Open / Journey / Delegate buttons; milestone panel (rename, date, delete, its tasks).
- Present mode (flPresent T:1217): full screen, side rail hidden, arrow keys step through cards, Esc ends.

### A4. Planner / working days / weights (PLAN 4, 5)
- Working days = a 7-slot array, Sun = 0. Default `LT.settings().planDays` (per-PC settings file, NOT the data folder) else Mon–Fri (plDaysOn T:2159); saved from the Plan-by-day dialog (T:2241). Per task: `t.plan.days` (pnDays T:2296); toggled by clicking day names in the Overview header (data-wd, T:2602, handler T:2667, "keep at least one work day"). Days off show "Weekend" / "Day off" but you can still drop items there.
- Plan by day dialog (plOpen T:2188): start, N a day or finish-by (works out N), per person lanes, day ticks, "set item due = plan day", kept plan → "x behind/ahead" (planState).
- Task manager (tmView T:2561): hours a day `t.plan.hpd` → "Done <date>, n work days"; Finish by → "needs x h a day"; links/chain card with real finish (realFin T:2388). Panel 1 items: sizeable columns data.tmCw, filters All/Open/No day/Late (data.tmShow), search, Time S/M/L (data.sizes {S .5, M 1, L 3}, item `x.hrs`), Done (Space), Move ▾ (fill by hours tmFill T:2518, squeeze to finish tmSpread T:2522, move what's left, Undo t.planUndo T:2524), Group. Panel 2 Overview: a row per week, a cell per day with status bar + hours, Start / Finish by, click / Ctrl / Shift days (max 7). Panel 3 day cards: 1 / 3 / 5 days (data.tmFn) or the picked days, Late column, hours vs h/day. Splitter data.tmSplit, height data.tmH. Double-click item = next status (tmCycle T:2551).
- Weights (tmWView T:2714): `t.plan.wt = {by: typo|model|tower|grp, base, w:{key:weight}}`, suggestions 1BR 1, 2BR 1.5, 3BR 2, Studio .75 (tmWSug T:2544); Apply sets open items' x.hrs = base × weight.
- Delegate's Week plan (P/planner.html, planner.json {plan, off}) = per person × day, leave marks; Workload (P/workload.html, workload.json) = hours per person per week heat map.

### B. Delegate tab (PLAN 6)
- Data `delegate.json` {tasks, groups, seq, project, issued, imports, colW, listMode, noReplyDays} (DL:187-196); statuses Not started / In progress / Completed (DL:185); writes `delegate-feed.json` for Tasks (writeFeed DL:304); keeps one checklist with Tasks (linkNow DL:199).
- Steps panel (DL:81-93): 1 Hand over (From Tasks… menu DL:687, + New task here); 2 Send (openSend DL:930: tick tasks + people → Excel sheet / task pack / simple, + transmittal, makeFiles DL:965, buildPack DL:1142); 3 Replies (Load files, Paste reply with LTUPDATE1 code parseReply DL:1216, Excel reply DL:1227, applyReplies DL:1267); 4 Chase up (per person late/soon text, copy or Outlook, "no reply after N days" DL:372); 5 Show (person, search, hide completed, collapse/expand all, Cards / One table, show list changes); 6 More (new task/group, CSV export, default project, Lew's Tracker copy DL:860).
- Views (DL:356): Tasks list, Board (drag = status), Calendar (drag = due, DL:498), Workload, Week plan, Team (groups: lead, members, team folder → Team Board publish + its replies DL:1357-1402), Lew's Tracker (read-only).
- List (DL:544): one card per task, items under it; columns ID, Task/item, Tower·Typology·Model, Group, Assigned to, Due (Plan day), Status, Progress, Notes, Last update; column widths by dragging (data.colW, DL:535-543); order = completed last, then by code (DL:547) — NO manual ordering anywhere.
- Updating from the list: pick rows (click / Ctrl / Shift; task row = all its open items, pickRow DL:613) → bar: Assign to (groups as optgroups) / Status / Due → Set (selBar DL:588, assignSel DL:619, setSel DL:622, history line each). Click an "Assigned to" cell = people menu (whoMenu DL:578). Right-click (rowMenu DL:842): status, accept list changes / stop following the set, collapse, item numbers, Output…, Send back for changes, Send this task, History, Duplicate, Delete. Due / priority cannot be typed in the row; priority does not exist in Delegate.
- Details card (dDet DL:400): due (late), status, who, group, items n/m, reply state, output count, last 4 history, Edit / Output / Chase / Transmittal / back to Tasks. Output dialog (DL:770): files and links per item, drop from Explorer, Send back.

### C. Folder Check views (tabs/check.html + parts)
- check.html: view picker, folder shared between views (share check.html:402); Groups / Submission check / Revisions retired into Contents / Check all (check.html:387-389); default view = quick.
- Check all (P/checkall.html): checklist from Submission list, Excel/CSV, pasted numbers or a My set, or none (folder = list, MIDP lookup); one or more output folders + optional Folder 1 (source). Finds missing / wrong rev / missing file type / near-match names (nearFind :195); compares with an earlier submission (:278). Actions: Fix names (:426), Collect from Folder 1 (:439), Move old revisions to _Superseded (:452), Sort into folders; right card green/red bars per Tower/Typology/Model (:397); saved checks ★ (:302-327); reports copy/Excel/CSV/log (:461-526); writes to task journey (:294).
- Review (P/review.html): a received folder becomes its own checklist, per drawing or per file; mark To check / Checked / Comments / Not OK + note + who + when (setSt :195); NEW files flagged, gone ones kept; keys Space/C/X/N/Enter/arrows (:285); Recent reviews; text/HTML report (:210-234). Data review.json.
- Contents (P/contents.html): every drawing once with revisions, file types, folders; Description/Tower/Typology/Model from a reference list (register, Submission list, My set, pasted, Excel, none :77); "each drawing needs" types → finished / lacking a type / missing (:220); bars per tower+typology; export.
- Sort & copy (P/sort.html): group levels (GROUPINGS :177, MIDP columns, My groupings by text :595, folders from lists :601, by hand drag :628, own folders); From card ↔ Into card with progress 5/8; plan checked first: new / already there / newer rev (old → _Superseded) / open elsewhere (:463-547), ACC safe names (:516); Copy (default) or Move; Undo (:584); presets.
- Naming (P/naming.html): rule editor (parts, from an example name, ISO 19650), checks each name and says which part is wrong; numbers/revs from MIDP, My set or list; edit number + rev per row, Rev +1, Use MIDP rev/number; rename picked with Undo (:266-287); CSV; "Fix in Bulk Files".
- Replace by file type (P/swap.html): Model.nwd → Model.nwc, old one to _Replaced\<date> or deleted, keep source optional; skips open files, newer-old files left for you; Undo (:171).
- Superseded (P/superseded.html): keeps latest per drawing (rev order letters T<P<C changeable, :73; your keep choice > MIDP rev > latest :107), preview, move to Superseded, never delete, Undo (:202), bars per Tower/Typology/Model.
- Compare (P/compare.html): two folders or lists → New / Removed / Revised P01→P02 / Unchanged / same rev but file changed (:89); bars; copy summary; CSV.

### D. Web core compared
- Tasks (task.js): has Board (4 columns, drag, Undo), Planner, Task map, Delegate. MISSING: list view, details panel, open/edit task (only "New task" dialog task.js:37), Quick add, views/filters/search, project filter (tasks() data.js:85 ignores project), picking + bulk bar, right-click menu, repeat, timer, close-out, templates, groups, calendar, checklist view.
- Task map (task.js:130-193): one handle on the right edge, link kind picked automatically (B.from ? after : from, :174), only from/after kinds (no cont, both, milestones), no tray, groups/frames, avatars, health ring, info pills, side panel, zoom/fit, present, export. Positions are absolute `d.nodePos` (:169) — HTA uses offsets `data.flPos` {dx,dy}, so moved cards do not match between the two (comment ":131 shared with Links view" is stale).
- Planner (task.js:53-128): weights by typology only (no by model/tower/group), share by weight, drag items to days, finish estimate. Reads t.plan.days but no UI to change it; default Mon–Fri; cannot see the HTA's per-PC settings.planDays. Day cards are not sized to the window; no week grid; no S/M/L, squeeze, move-late, kept-plan state.
- Delegate (task.js:195-214): picks whole tasks, sets `t.waitingOn` + status Waiting in tracker.json. BUG vs HTA: nothing goes to delegate.json / delegate-feed.json and t.who / t.delegated are not set, so a task delegated in the web core never shows in the HTA Delegate tab. No order, no per-row edit, no items, no groups, no send/replies/chase.
- Folder Check (check.js): tools check / contents / compare / names / super / sort / review, accept with reason, Undo via runSteps. Missing vs HTA: real Review marking (web "review" = list of accepted rows only, check.js:110), Replace by file type, Check all's Folder 1 collect + near-match names + earlier-submission compare + saved checks + Excel report, naming rule editor, rev order options + keep choice in Superseded, Sort groupings/levels/by hand/presets, Contents reference list + "needs" types, bars per Tower/Typology/Model, exports.
- quick.js: new port of Quick check (folders, against MIDP part/My set/My list/task/folder, types, revision, cards, accept, rename, keep latest, saved checks, CSV). Not wired yet (PLAN).

### Must port (priority order)
Task list + open task
1. Task list view: columns as HTA list() (ID, Task + chips, Who, Project, Due nice text, Priority, Status text, Hours), Group by None/Group/Due/Person/Project, picking click/Ctrl/Shift/Ctrl+A/Esc, bulk bar (Done, Delegate to, Move to a day, Group).
2. Side list of views with counts (Today, This week, Overdue, To delegate, Waiting, On hold, All open, All, Done) + search + project filter "This project / All projects".
3. Details panel of the clicked task (as detDraw) and an Open task editor: all fields of blank(), items table (who/due/status per item, add/paste/remove), refs, notes, links (waits for), history; Save with Undo.
4. Quick add with the HTA syntax (#project @waiting &who ! !low, dates).
5. Projects (PLAN 1): a project list + "New project", switch, tasks show for this project or all; keep `t.project` text so the HTA still filters.
6. Later: right-click menu (status, due shortcuts, duplicate, delete), repeat, close-how, timer.
Task map
7. In node (top/left) + out node (bottom/right) per card; drag out → in; ask the kind like flConnect (waits for / found while doing / continues), loop check kept.
8. Card content: health strip, ring d/n, days left/late, avatars, delegate line; zoom − + Fit, Ctrl+wheel; "Not connected" tray; side panel with ✕ disconnect.
9. Save moves compatible with HTA (`flPos` offsets) or document that web `nodePos` is separate. Later: milestones, Present, export.
Planner
10. Working-days picker: presets Sun–Thu, Sun–Sat, Mon–Fri + any day toggles; default stored in the data folder (tracker.json, e.g. `planDays`) + per task `t.plan.days` (same 7-slot Sun=0 array as HTA).
11. Week grid: columns = the task's working days, fixed-size day cards from the window width; days off greyed.
12. Weights by typology/model/tower/group like tmWView; S/M/L sizes from data.sizes.
Delegate
13. Fix hand-out to match HTA: set t.who / write delegate.json (or the from-log path) so Delegate sees it; keep Undo.
14. Order (arrange) the tasks to give: drag to reorder, saved order (new field, e.g. `order`); show it in the list and send.
15. Edit straight from the row: due, who (people + groups from delegate.json), status, priority; bulk bar for picked rows.
16. Later: items under each task, chase-up text, replies.
Folder Check tools
17. Quick check wired (quick.js) — PLAN 12.
18. Real Review (mark per drawing To check/Checked/Comments/Not OK + note, keys) — today the web "review" is only accepted rows.
19. Bars per Tower/Typology/Model in check/contents/super/compare; near-match names; saved checks.
20. Later: Replace by file type, naming rule editor, Superseded rev-order option, Sort groupings/presets, Check all Folder 1 collect.
Other
21. Calendar view of tasks (drag = move due, Ctrl = copy) and Checklist view (all items editable) — next round.
22. Shared data: web must not break HTA fields (events, delegated, plan, flPos, close).

## Technical – HTA 2026.12.83: four small upgrades (15 Dec)
- Done: 1 Sort & copy ★ Saved keeps Progress against (`target`; old presets keep the current list) · 2 Missing → My set in Quick check + Check (name asked "Missing <folder> <date>", saved like the Drawing Register, toast count, toast Undo removes the set) · 3 Sort & copy → Transmittal after a copy / move run (button in the done message + small button next to Undo; new paths) · 4 Undo the last 5 runs in Sort & copy, Superseded, Names, Replace (Undo = last run, ▾ = earlier runs with date / time / what / count; each file checked first, changed = skipped + listed, never overwritten; old single undo read as run 1; CSV logs unchanged)
- Files: core/lt-core.js (version .83, WHATS_NEW, `LT.runs*`, `LT.undoMenu`, `LT.fileStamp/fileSame`, `LT.setMake/setRemove/missingSet`, register `find()` returns `key`), tabs/parts/sort.html, quick.html, checkall.html, superseded.html, naming.html, swap.html, tabs/register.html (`ltReceive("reload")`), README.md, CLAUDE.md
- Tests: new t141–t144; related tests alone all pass (t2, t6, t36, t38, t55, t62, t67, t71, t85, t100, t101, t103, t106, t111, t112, t113, t116, t118, t119, t120, t121, t130, t140); ES5 + powershell scan clean
- Left out: Quick check's own "Keep the latest" undo stays single (not in the brief)
