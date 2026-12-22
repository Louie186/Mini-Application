# Notes for Claude – Lew's Toolbox (read first)

## Who I'm working with
- Lew – Senior BIM Technician, construction & design consultancy
- Answers: **bullet points, short, plain English, no jargon**; break hard things into steps
- Show a mock-up / screenshot before big UI changes when Lew asks "show me first"
- Web search only when really needed

## Hard rules (never break)
- **Safe Edition:** no PowerShell, cmd, scripts, `WScript.Shell.Run/Exec`, hidden browser or Word, registry, `CreateShortcut`, self-rewriting HTA, `eval` / `new Function`, internet requests, scrambled output
- The word "powershell" must not appear in program files (only `FOR-IT.html` / `FOR-IT.md`)
- Lew uses the toolbox **only with IT approval** – never help get round IT
- **No Copilot:** don't build anything that connects to Copilot, and no "ask Copilot then copy-paste" feature
- Do not create a pull request unless Lew asks

## The project
- `LewsToolboxHTA/` – the HTA app (mshta / IE11) → **ES5 only** (no let/const, arrow functions, template strings, etc.) – except `LewsToolbox-Core.html` + `tools/core-web/` (Edge/Chrome only)
- `LewsToolbox.hta` = shell · `core/lt-core.js` = shared code (`LT.*`), version + What's new · `tabs/*.html` = tabs · `tabs/parts/*.html` = views inside a tab (in an iframe)
- Folder Check (`tabs/check.html`) views are picked from `#fcSel`; each view = `tabs/parts/<value>.html`
- Settings per tool are JSON in the data folder (`LT.dataPath("x.json")`), logs go to `LT.exportsDir()`
- Theme colours only through `LT.applyLook([...])` tokens: `{panel}{line}{accent}{accSoft}{bg}{muted}{text}{ok}{bad}{warn}{okSoft}{warnSoft}{badSoft}{chip}{r}{r2}{rc}{accText}`

## After EVERY change (Lew's routine – one straight pass, no subagents / review loops unless Lew asks)
1. Bump `L.VERSION` (format `2026.12.NN`) and add a `L.WHATS_NEW` entry in `core/lt-core.js`
2. Add a note in `LewsToolboxHTA/README.md`
3. Add / update a test in `tests/tNN-*.js`; run related tests alone, then the **full suite in the background** only before a zip (report the summary only)
4. ES5 check + scan for "powershell"
5. Commit (with the session trailer) and push to the working branch
6. Zip `LewsToolboxHTA` **without** `tests/*` and `tools/*` → `LewsToolboxHTA_<version>_SafeEdition.zip`; send it with a screenshot
7. **Keep this file up to date:** after any important update (new tool, changed rule, Lew's decision, something left out), edit this `CLAUDE.md` ("Where things stand" / rules), commit it with the change, and **send the latest `CLAUDE.md` to Lew together with the zip**

## Tests
- One test: `NODE_PATH=$(npm root -g) node tests/run.js tests/tNN.js <outdir>` → lines `PASS` / `FAIL`
- Full suite: `ls tests/t*.js | xargs -P3 ...` – some tests fail **only** when run in parallel (shared temp folder) → re-run those alone before calling it a failure
- **Parallel full suite without false fails:** give every test its own `/tmp/claude-0` with `unshare -m` + `mount -t tmpfs tmpfs /tmp/claude-0`, output outside it (tests have the `hta-run` path written into them)
- Mock disk: `window.__mockFs.files[lowerpath] = {path, text, time, locked}` + `dirs`; a folder pick in tests = `top.__nextFolder`
- Dialogs are auto-accepted in tests

## Lessons learned
- **The real app runs on IE11, not Chromium** – tests can pass while Lew sees a broken layout. In flex layouts always use `flex:1 1 0px` + `width:0` (rows) / `height:0` (columns) + `min-*:0` + `overflow:hidden`; never `flex:1 1 auto` for boxes holding long lists or `nowrap` text. Panels that appear later (e.g. the plan) get a fixed height, not `max-height`
- Test with long file names and big folders (100+ files) for any new list/card layout
- **Excel `SaveAs` refuses `[ ]` in a file name and paths over 218 characters** ("The file could not be accessed") – always build Excel paths with `LT.xlBase(base, room)`; the test mock Excel now throws like the real one. Never say "Excel isn't available" for a save error

## Code patterns used
- Mouse drag (no HTML5 drag-and-drop): `DRG = {x, y, on, list, hot, kind}`, a ghost box, `DRG.was` guard after drop, `e.buttons === 0` and Esc cancel
- Drop-down buttons: `.dd > .ddb + .ddm` (`.ddm.r` = right-aligned), `ddClose()`
- Long folder reads: chunked with a "still working" box + Stop
- Choosing items in a list: **row selection like My sets** (click = one, Ctrl+click = add, Shift+click = range, Ctrl+A, Esc; highlighted rows) – Lew prefers this to tick boxes
- **No blue text when picking (Lew, .72):** call `LT.noSelect("<list selectors>")` in any page with row picking (blocks text selection + clears it on Shift/Ctrl click; inputs still work). Used in tracker, delegate, transmittal, find; Folder Check views already block selection in `parts/core.html`. Test t132
- File operations: **check first (a plan), then Run**; never overwrite silently; old revisions → `_Superseded`; **Undo** + CSV log

## Where things stand (2026.12.97)
- **New layouts are only MOCK-UPS (Lew, 22 Dec):** Meetings (1 Take notes in rows / 2 Sort after), Tasks (Now card + week bar + lanes), Delegate (a row per person + send tray). Sent as `LewsToolbox-Mockups-New-Layouts.html`; **wait for Lew's pick before building**. More animation goes in with them
- **🚚 Yard changes tasks (Lew, 22 Dec, .97):** `setSt` / `tick` in `yard/yard.html` -> `parent.yardSet / yardTick / yardOpen` (tabs/yard.html) -> `LT.main().ready("tracker", fn)` (new: loads a tab hidden) -> `mapHost.yardStatus / yardTick`. **`LTMain` is only a name inside the shell - tab pages must use `LT.main()`** (that's why Open in Tasks did nothing). Only in Edge / demo; the HTA's browser yard is read-only
- **⏪ While you were away (.97):** `startAway / stepAway / endAway`, `pend` = feed held while the yard isn't on screen, `lt-yard-seen` (localStorage) = what Lew last saw. Tests must send `away: true` or be hidden > 1.5 s
- **History lot (.97):** `LOT`, `lotAt`, 15 bays x 50-72, back row reached by the aisle x 46; `CAP.deliver` 15, no road cruising any more; `.tag.hist` paper tag; roof logo removed. Hero re-picked when its task leaves
- **Folder Check (.97):** `resetView("again|gone|all")`, `goneBar`, `PRESET` keys are never emptied. Edge: `rebuild(f)` + `watchFrames` in bridge.js (frames are re-made from the bundle, **never `location.reload()`** - it can land on file:///). The exact error on Lew's PC was not reproduced here - ask if it's gone
- **Contents > Dates (.97):** `dates()`, `f.mod / f.made`; Edge has no Created date. **Delegate (.97):** `HIDC` = columns moved to the `.s2` line on small windows. Tests t150, t145, test-spike
- **🛡 Two windows, one data folder (Lew, 22 Dec, .96):** Edge + HTA open together used to lose tasks (last save won). `L.readJson` puts a hidden `__lt` (path + text read) on every object; `L.saveJson` compares it with the disk and does a 3-way `L.merge(base, disk, mine)` in place (match by id > code > title/name/path); same part changed in both = `confirm` (`askAll`). `LISTS`/`SHARED` = tracker + delegate keep their own view settings; `ownCodes` = no double TL- numbers; `L.track` (list whose file wasn't there), `L.opened` after `tidy()` (defaults filled in on opening are not a change). `L.live` = every 2 s changes come in, not while typing / a `.ov` form is open. **New long-lived lists: load with `LT.track(LT.readJson(..) || {}, path)` and never copy the list object (the hidden mark is lost).** Damaged file: `setAside` (`*.damaged-<date>`), `goodCopy`, ask. Earlier saves: `Saves\` (one a minute, newest 5 + 8 hourly), `L.restoreSave` (Tasks + Delegate together), Settings `#svList/#bSave`. Edge: bridge `safeSave` (re-reads the real file just before writing) + `watchData` (2.5 s). Tests t149, test-spike "two windows" (119 pass)
- **Agreed (Lew, 22 Dec; the truck fixes, WORK twice and the yellow box are DONE in .97; moving old What's new and all of .98 are still to do):** .97 = 4 truck fixes (hero truck picked again when its task leaves; clipboard keeps its scroll; docks board words = clipboard words; late dates by local day) + move old What's new out of `lt-core.js` (90 KB, most `\\u` codes) + "WORK" twice in the side menu + yellow data box covering the menu on small screens. .98 = Undo for Check fix names / move old / Collect / Project Folders + t134. Then truck visuals (concrete floor, brake / reverse lights, steering wheels, boxes = checklist, late beacon, "+1 waiting outside") - **mock-up first**
- **🚚 Click a truck in the Live yard (Lew, 21 Dec, .95 – concept from a "Advanced Dashboard V2" video; their code NOT used, licence + IT):** `hitTruck` raycast pick (works while moving), frame `FR` rides on the truck, card `#card` (`drawCard`, `phase`, live speed `t.spd`), trailer livery per task (`livery`/`sideFor`), docks board `#docks`, Open in Tasks via `parent.yardOpen` (tabs/yard.html). Feed has `code`/`status`/`started`/`subs` (`LT.yardSubs`: drawing details only when on the register). Card = **clipboard checklist** (`drawCard`, ⤢ full screen `setBig`). Warehouse **look B** (dark orange, charcoal roof, LEW'S WAREHOUSE – Lew's pick). One random **hero truck** "Lew's Legend" (Lew asked for Optimus Prime – declined as a copy of someone's character; own design instead). Test t145
- **🗒 Meeting notebook (Lew, 21 Dec, .94):** Tasks › Meetings – ✎ on a line opens its notebook drawer (`mtDrawer`, jot box `#mtJot`, `mtAct`): notes, snips (`snipArm({to:"mti"})`), links / paths; mark `rv` = task / note; **🗒 Notebook** view (`MT.nb`, `nbView`, filters + find) gathers all meetings; Make task / Attach carry notes, links, snips (`mtCarry`). Data `meeting.items[lineKey]`. Badges sit under the line text (`.mtit`). Test t148 (t127 ignores `.mtit`)
- **📅 Calendar on every date box (Lew, .94):** core installs `LT.datePicker(LT.isDateBox)` on every page (old per-tab calls just add a test – one listener set). New date boxes: give them a dd/mm/yyyy hint, an id ending Date/Due/Start/End or `data-date`; `data-nodate` opts out. `LT.parseAnyDate` reads dd/mm, ISO, "25 Dec 2026". Keeps ISO boxes ISO. Test t148
- **✨ Map inside Tasks (Lew, 21 Dec, .93):** not a side-menu tab any more – `tabs/parts/map.html`, opened by `#bMap` in the Tasks header (toggle, Esc back). Tasks hands its data over in memory (`window.mapHost`), `save()` → `mapPush()`; shell `MOVED.map` keeps old links working. Test t146
- **🚚 Live yard upgrade (Lew, 21 Dec, .93):** `yard/yard.html` rewritten around the kept traffic rules: full-window layout, ⤢ Expand (+ `yardFull` hides the Edge tab bar), camera views `over/docks/gate/city/follow/tour` (Lew's "core view" = **Docks**), detailed trucks (`truck()`, `axle()` wheels turn), bigger warehouse, NPC cars/vans/buses + walkers on own lanes with gap-keeping `drive()` (never collide – test `__yard.minGap()`), forklifts/workers on private paths, surroundings; `kit()` merges parts per colour (~500 draw calls). **Google Fonts link removed** (was an internet request since .87 – flagged to Lew, FOR-IT updated). Tests t145, test-spike "Live yard (.93)"
- **🔷 New icon (Lew asked "more professional", 21 Dec, .92):** `LewsToolbox.ico` = BIM cube on a navy rounded tile, 6 PNG sizes 16–256 (grid on the cube only ≥48 px). Made by `LewsToolboxHTA/tools/make_icon.py` (also has 2 unused options: B "LT" letters, C cube + tick). `iconSetup` re-copies it (size check); `build.js` embeds it in the Edge file. t66 checks the sizes
- **🖼 Edge page icon (Lew, 21 Dec, .91):** `build.js` turns the PNGs inside `LewsToolbox.ico` into `<link rel="icon">` data addresses in `LewsToolbox-Web.html` – Edge shows the page's icon on the window / taskbar (Own window `--app`; an Edge tab keeps Edge's icon). Pin guide step 7 = unpin / re-pin / sign out if the old icon stays. test-spike "Edge page icon" (113 pass)
- **📌 Pin the Edge version (Lew, 21 Dec, .90):** Settings pin box part C (`edgeFill`, `webFile`, `edgeExe`, `#edgeApp/#edgeTab`, `#edgeTarget/#edgeName/#edgeIco`) + Copy for the shortcut names (`#pinName`). Edge's own Pin is greyed for file:// pages. The toolbox still never makes the shortcut (Safe Edition). Test t66
- **⚙ HTA engine (Lew asked, 21 Dec, .89 – after the IT causes were found):** Edge = screen, HTA = engine for 3 jobs only (open a document/folder, show in Explorer, Outlook draft). Edge writes `engine\requests\<id>.json` (bridge `engSend`, `ENG`, pill `#ltEngine`); HTA `LT.engineTick` every 2 s (shell timer) only when `settings.engine` is on: read + delete, `LT.engineCheck` (kinds `L.ENGINE_KINDS`, document types `L.ENGINE_OK`, full path, exists, < 2 min old), ask (`settings.engineAsk`, default on), `LT.engineDo` (same `LT.open / showInFolder / mail`), answer `engine\done\<id>.json`, log `exports\engine-log.csv`; `engine\alive.json` heartbeat (15 s), `LT.engineStop` on close / off; backups skip `engine`. **Never widen it** to programs, scripts, links or command lines. FOR-IT has a section. Tests t147 + test-spike "HTA engine" (112 pass)
- **✨ Map + meeting notes (Lew, 21 Dec, .88):** `tabs/map.html` (star map of work + personal tasks, night-sky look, zoom-in cards, status buttons via Tasks) + Tasks › Meetings (Attendees, Notes by, Personal, any line → task, 📎 Attach to a task) + ⏳ stuck days (`LT.stuckDays`, Map + Live yard). Details in `HISTORY.md`. Tests t146 (+ t127 updated)
- **IT check (21 Dec):** the Windows Security blocks on 8 Nov / 18 Nov came from the old exe build (csc.exe), `WScript.Shell.Run`, shortcuts and hidden PowerShell zipping – all gone since the Safe Edition. Never bring them back
- **IT causes confirmed (Lew's Protection history, 21 Dec):** 8 Nov = ASR "unknown executable" on `cmd.exe` → `LewsToolbox.exe` (old C# build); 18 Nov = ASR "potentially obfuscated scripts" on `mshta.exe` → `lt-transmittal.js` (hidden PowerShell zip). Not Revit. Watch: `lt-core.js` has ~490 `\u` escapes (What's new emojis) – if ASR ever names it, move What's new to a data file
- **t134 fails since ~21 Dec** (it clicks a fixed date, 14 Dec, in the calendar) – old test, not a bug
- **Details of every feature, id and decision are in `HISTORY.md`** – open it (search the tab / element id) only when a task touches that feature
- **Main path to HTML = the HTA in Edge (Lew, 15 Dec):** `LewsToolboxHTA/tools/hta-web/` – `build.js` bundles the HTA into `LewsToolbox-Web.html` (copied into the zip), `bridge.js` = Windows stand-ins over Edge folder access, `xl.js` = Excel read/write without Excel, `test-spike.js` = Edge tests (104 pass). All tabs work in Edge (rounds 1–5 done, .84–.86)
  - Use `LT.pickFolderCb(title, fn, start, noNew)` for any new folder picker (HTA asks at once)
  - Browser can't: Outlook (text copied + mailto), open dwg/rvt/Office/Explorer (path copied), zip (folder instead), set file dates; delete = `_Deleted\<date>` + Undo; `LT.web` = true in Edge
  - Not done: running the 140 HTA tests through the bridge (skipped to save tokens – the HTA tests run in Chromium already, the bridge is covered by test-spike); no Undo for Check fix names / move old / Collect and Project Folders (HTA has none either); Edge IT policy not yet checked on Lew's PC
- **🚚 Live yard (Lew, 21 Dec, .87 – ported from branch `claude/kind-gates-4v4d93`, old base):** tab `tabs/yard.html` (order 3.5), page `yard/yard.html` + `yard/three.min.js` (Three.js r128, **download code switched off** – keep it that way if Three is ever updated, t63 scans it). Core: `LT.yardTasks/yardStatus/yardFeedObj/yardDark/writeYardFeed/fileUrl`; `saveJson` of tracker / delegate-feed + a theme change write `yard-feed.js` (HTA only; `L.web` skips). HTA: opens the page with `LT.open` (the branch's `cmd start msedge` removed – Safe Edition). **Edge version: the yard shows inside the tab** (`#webY` / `#yFr`, src set only when `LT.web`), the tab pushes `yardFeed(LT.yardFeedObj())` every 3 s; the page sees `PUSHED` and doesn't poll. Tests t145 (HTA), test-spike "Live yard in Edge". Ideas not built: docks named after people, QA/QC failed-check truck, register tags, "stuck for X days", write status back
- **Lew uses the HTML file (`LewsToolbox-Web.html`) again (21 Dec) – no loops**
- **Edge → HTA link: built as the HTA engine (.89, Lew asked 21 Dec)** – was on hold since 19 Dec; kept small (3 jobs, document types only, ask first, off by default, logged)
- **Web core `LewsToolbox-Core.html`** (`tools/core-web/`, sphere / Task / Folder Check redesign) is kept but on hold – Lew: "the HTA is amazing, the HTML file isnt useful"
- **Every tool that changes files must call `LT.accGuard` first**; Folder Check scans use `LT.skipDir`; Excel paths use `LT.xlBase`
- **Find stays read-only** (no move / rename / delete there); no Drawings view in Find
- **Lew wants:** row picking (no tick boxes), "still working" box + Stop for long jobs, Accept/ignore wherever a check can be wrong for a good reason, still view (picking never replays animation)
- **Not wanted / separate:** Plan reader (Lew makes it a separate program); Excel table compare (ask first); 21st.dev (skipped)
- **Recent (Lew, 15 Dec):** Sort & copy "Only my list" (.82, t140); Saved sortings keep the list, Missing → My set, Copied → Transmittal, Undo the last 5 runs (.83, t141–t144)
