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
- `LewsToolboxHTA/` – the HTA app (mshta / IE11) → **ES5 only** (no let/const, arrow functions, template strings, etc.)
- `LewsToolbox.hta` = shell · `core/lt-core.js` = shared code (`LT.*`), version + What's new · `tabs/*.html` = tabs · `tabs/parts/*.html` = views inside a tab (in an iframe)
- Folder Check (`tabs/check.html`) views are picked from `#fcSel`; each view = `tabs/parts/<value>.html`
- Settings per tool are JSON in the data folder (`LT.dataPath("x.json")`), logs go to `LT.exportsDir()`
- Theme colours only through `LT.applyLook([...])` tokens: `{panel}{line}{accent}{accSoft}{bg}{muted}{text}{ok}{bad}{warn}{okSoft}{warnSoft}{badSoft}{chip}{r}{r2}{rc}{accText}`

## After EVERY change (Lew's routine)
1. Bump `L.VERSION` (format `2026.12.NN`) and add a `L.WHATS_NEW` entry in `core/lt-core.js`
2. Add a note in `LewsToolboxHTA/README.md`
3. Add / update a test in `tests/tNN-*.js`; run the **full suite in the background** (long foreground runs get interrupted)
4. ES5 check + scan for "powershell"
5. Commit (with the session trailer) and push to the working branch
6. Zip `LewsToolboxHTA` **without** `tests/*` and `tools/*` → `LewsToolboxHTA_<version>_SafeEdition.zip`; send it with a screenshot
7. **Keep this file up to date:** after any important update (new tool, changed rule, Lew's decision, something left out), edit this `CLAUDE.md` ("Where things stand" / rules), commit it with the change, and **send the latest `CLAUDE.md` to Lew together with the zip**

## Tests
- One test: `NODE_PATH=$(npm root -g) node tests/run.js tests/tNN.js <outdir>` → lines `PASS` / `FAIL`
- Full suite: `ls tests/t*.js | xargs -P3 ...` – some tests fail **only** when run in parallel (shared temp folder) → re-run those alone before calling it a failure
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
- File operations: **check first (a plan), then Run**; never overwrite silently; old revisions → `_Superseded`; **Undo** + CSV log

## Where things stand (2026.12.67)
- **☁ ACC / Desktop Connector (Lew, 10 Dec, .60):** anything in an ACC folder happens in ACC for the whole team. Core: `LT.isAcc(path)` (…\ACCDocs\, …\BIM 360\, …\Autodesk Docs\, …\Autodesk Drive\ + `acc.json` `list` / `not`), `LT.accCfg()` {batch 100, pause 20 s, block types}, `LT.accBlocked(name)`, `LT.accLong(full)` (> `LT.ACC_PATH` 240; DC stops at 244), `LT.accGuard(paths, what, n, extra)` = the ask-first dialog (true for non-ACC). **Every tool that changes files must call `LT.accGuard` first.** Sort & copy: `PLAN.acc`, group `accver` (same name in ACC → skip / `version` = copy over, backup in sort-undo `u.ver`), `accOpts` drops both/replace, batches + pause in `run()`. Find: no (2) in ACC. Replace (swap): ACC = copy over (`u.accVer`, Undo can't). Settings › ACC folders + health check row. Test t120. Rules: never "(2)" copies in ACC, never delete+add for a same name (version instead), ACC dates can't be trusted for "same file"
- **Sort & copy – picked only (Lew, .61):** rows picked in From = only those are projected into Into (`scope()` = picked or `picked()`; `FILT`/`filtSync()`/`filtOn()`, `SHOWALL`, `#pickNote` "Showing where your N picked files go · show all folders · clear (Esc)"; tree, bars, `cfg.extra` folders and the big button `bGo` use `scope()`). Nothing picked = whole folder. Picks made inside the Into tree (`SELSRC = "tree"`) don't change the view; `PRESS` = mouse down → Into waits until mouse-up so a drag target never moves. Test t121 (t103/t106 clear SEL first)
- **📸 Coordination – Consultant layout (Lew, .62, from the ARADA Akala ID X trackers):** send dialog `#sndL0/#sndL1` (`data.lastLay`), `#sndLvl` (grey level rows from a column, default /level|floor/), headings `#sndCom`/`#sndResp` (`data.cons`, `T.consLvl`, `consCfg()`). `exportExcelCons` / `exportHtmlCons`: A1:A2 project (bold 14, medium border), B1:E1 title CAPS, B2 meta; rows Location · Comment · Image · Response · Image, hidden F = Ref "#no", widths 25/31/51/36/40.5, Aptos Narrow 11, thin black borders, section rows grey A (0xD0D0D0) + bold headings, item rows 165, AutoFilter col A. `readReplies(p)` (📥 `#bRep`): read-only open, heading row = short Response AND short Comment cell (a purpose line like "For response / comment" must not count), match by Ref then by comment text (`nrm`), never guess (unmatched listed), adds a "Response" column (`respCol()`), their pictures via ChartObject → `Chart.Export` → `it.rimg` (`.rimg` thumb, click = big). Test t122
- **Plan reader (PDF before/after + revision clouds):** Lew will make it a **separate program** – not in the toolbox. Table (Excel) compare was offered as an option – not built, ask before doing it
- **Tasks – Task manager (Lew said GO, 10 Dec; build in 5 steps, zip after each):** 1 Move what's left (done .63) → 2 time per item + hours a day (done .64) → 3 Task manager view with levels + bars (done .65) → 4 links (whole task or some items) + real finish dates through the chain (done .66) → 5 Meetings → tasks (done .67 – **all 5 steps done**; markers ACTION / DECISION / INFO / after:, check table with amber for unsure, nothing created until Lew clicks, each task remembers its meeting + line, "Actions from last meeting"). Mock-ups: scratchpad `tm/task.html`, `tm/meet.html`
  - Planner (`tracker.html`): `#mv` check dialog (`mvOpen(t, fill)`, `mvCalc`, `mvApply` → `t.planUndo` {n, moves}, `mvUndo`), `SZ()` sizes (`data.sizes`), `x.hrs`, `hrsOf`, `fmtH`, `hpdOf(t)` = `t.plan.hpd`, `hrsInfo(t)` {open, need, fin}, `fillCalc`, `lateItems`. Tests t123, t124
  - Task manager view `data.view == "tm"` (`tmView`, `TM` {sel, last, open}, levels `data.tmLv` [grp/model/tower/typo/who], `x.grp` = item group, `tmGroups`, `tmBar`, `tmRow`, `tmMoveTo(t, day)` uses `planUndo`, `tmAddLines` "group ; item ; hours", keys Ctrl+A / Esc / Space). Classes start `tm…` (don't reuse `.tg` – `.tchip.tg` exists). Test t125; t59 now sets a 1400px window (the extra view button wraps the bar at 924px)
  - Links (.66): `t.after` = task ids (as before) + `t.afterIt` {predId: [item indexes]} = waits only for those items (`itWait`, `itOpen`); `holdOf` skips a pred whose picked items are done; `itemRel()` in `save()` releases + bell once (`t.afterItOk`); `unlink` clears `afterIt`. Dialog `#lk` (`lkOpen(t)`, row picking `LK.sel`). Real finish: `RF` cache (reset in `tmView`), `ownFin(t)` {fin, dur} = max(hours finish, last planned day), `readyOf(t,p)`, `realFin(t)` {fin, own, by, r}, `tmChain(t)`. Test t126
  - Meetings (.67, view `data.view == "mt"`): `data.meets` [{id, title, date, text, made {lineKey: taskId}, dec {lineKey:1}}], `data.mtSel`, `mtCur()`, `mtRead(line, today, people())` → {kind a/d/i/"", who, due, after, warn[]}, `mtDate`, `mtLines(m)`, `mtTodo` (picked actions, else actions with no warn), `mtMake` (task `t.meet` {id, line} + notes, `t.after` from after:), `mtDecs` → `LT.diaryAdd("decision", …, {meeting})`, `mtLast` (overlay `#mtAc`, `mtPrev`), live re-read on typing (350 ms). Rule: no AI – fixed rules only. Test t127
- **⇄ Sort & copy** (`tabs/parts/sort.html`) = Sort into folders + Two folders merged (Two folders' page is gone; an old "twin" view opens this one)
  - Left: 1 From · 2 Sort by (optional) · 3 Into. Right: From card | Copy/Move | Into card; drag across or onto a folder
  - From card shows Tower · Typology · Model from the MIDP; each file tagged (✔ new / ↻ replaces T1 / = already there…)
  - Same file = name + size + date within 3 s. Newer revision → old one to `_Superseded`
  - "The latest revision only" + file types are in step 1 (*Which files*)
  - From card **Files | Drawings** toggle (`cfg.byDwg`): one line per drawing (types, "3 revs T0 · T1 · T2", files); rows `data-dk`
  - **Progress bars** (Lew's idea): green = drawing already in Into (any rev, recursive, `_` folders skipped), red = still to come, **"5/8" + %** on every folder + chips at the top. "Progress against" (step 3, `cfg.target`): From drawings (default) / My set / pasted list / none; list groupings count too
  - Not carried over: Folder pairs, the "compare" tick box (offer to bring back if Lew asks)
- **Folder Check redesign (Lew said GO, 9 Dec):** every view gets the Sort & copy layout – side panel with numbered steps + result cards, green/red bars with 5/8, Tower | Typology | Model switch, row picking (no tick boxes). Order: Sort & copy bars (done .44) → Quick check (done .45) → Check (done .46) → Contents (done .47) → Review (done .48) → Names (done .49) → Replace by file type (done .50) – **redesign finished**; one zip after each. Mock-ups were approved (Review: tick boxes replaced by picking rows + ✔ OK (Space) / ⚠ Has comments (C))
  - **Group by more than one (Lew, .55):** the `#gSeg` Tower | Typology | Model switch is multi-pick – `cfg.grp` / `store.grp` = "tower,typo,model" (always that order, "" = none). Use `LT.grpToggle(g, v)`, `LT.grpSeg(el, g)`, `LT.grpKey(g, dwgInfo, alt)` (key "T1 · 1BRA"), `LT.grpTitle(g, key)` ("Tower T1 · Typology 1BRA"). `LT.gTags(num)` = small T1 / 1BRA / model tags after a drawing number (Quick check left card, Check + Superseded tables). Sort & copy has its own multi-level Sort by – not changed
  - Shared kit for the redesigned views: `core/lt-view.css` (`#app.vw`, `#side` + `.sc` steps, `#mainp`, `.two` > `.card2` (`.ch` / `.cl` / `.cf`), `.dl` drawing lines, `.dwt` type badges, `.pgh` / `.pbig` / `.pch` bars) + `LT.VIEW_LOOK` (theme rules: `LT.applyLook(LT.VIEW_LOOK.concat([...]))`), `LT.pbar(d,t)`, `LT.pct`, `LT.pgHead(name,d,t,attrs)`
- **Classic views (Lew, 9 Dec – "Mix"):** Superseded + Compare get the new layout; **Groups, Submission check, Revisions are retired** (Check / Contents / the bars do their jobs; old links open the new view). Superseded (done .52) → Compare + retire the three (done .53). Drop-down now: Quick check · Check · Review · Contents | Tools: Sort & copy · Names · Replace · Superseded · Compare. Retired views: `RETIRED` map + `retired(v)` in `check.html` (used by `ltReceive("view")` and the saved `cfg.view`); `setView("sub"/"groups"/"revisions")` still works inside (old tests use it) – the code is kept, just not offered
  - Compare (.53, `compare.html`): steps 1–4 left, `#cards` chips on top of `#mainp`, card `#res` (table kept incl. the Tower · Typology · Model column + `.mlk` link), right card Unchanged bars over `result` (`TAG` per change), `cfg.grp`
  - **Folders not read (Lew, .57):** every Folder Check scan skips subfolders where `LT.skipDir(path)` is true: Superseded, _Superseded, _Replaced, superseded.json `subName` + `central` (and inside it), and Lew's own list `skipfolders.json` {list} (a name = any folder with that name, a path = that folder). Step 1 of each view has `<div class="skl" id="skipL">` painted by `LT.skipPaint`; **change** = `LT.skipEdit()` (bumps `top.__ltSkipV` so other views refresh). Use `LT.skipDir` in any new folder scan. Find is NOT affected
  - **Superseded – what to keep (Lew, .56):** `keeper(g)` puts the kept file first: `cfg.keep[g.gk]` = Lew's own choice (rev, remembered; ★ Keep button `data-keep` in the Revision cell, or K) > `cfg.keepBy == "midp"` (MIDP rev from `LT.dwgInfo`) > latest. `g.why` = mine / midp / nomidp / latest; `f.newer` = newer than the kept one. Table is `grid nofit` (the auto column fitter made it too wide)
  - Superseded (.52, `superseded.html`): steps 1–3 left, card `#res` rows `tr[data-f="g:f"]` (`:0` = latest, click = all its old ones), `ORD` = old rows, `SEL`, `willMove(k)` (picked, or `f.move` when nothing picked), `todoList()`; right card Tidy bars over `ALL` (every drawing, green = 1 rev), `cfg.grp`
  - Replace (.50, `swap.html`): steps 1–3 left, `#sum` + card `#res` (rows `tr[data-i]`, Model | clean | → | old | what happens) + right card `.pgc` `#pgL` Ready bar + counts. Picking: `SEL`, `todo()` = picked (never `bad`) or `r.on` (ready) when nothing picked, `pickReady()` (Ctrl+A / Pick all ready), `side()` refreshes button + card
  - Names (.49, `naming.html`): steps 1–4 left (`#bulk` tools + `#bRen` in step 4, `#pkInfo`), `#ruleBox` + `#sum` on top of `#mainp`, card `#res` (Name now → New name, `td.now`, `.fx.on` = will change), right card `.pgc` `#pgL` bars per file (green = no probs, `store.grp`, red line `data-pf` → picks the row). Picking: `SEL` {i:1}, `nSel()`, `ticked()` = picked & changed, or `f.tick` (suggested) when nothing picked; `bulk()` needs picked rows; editing a row adds it when something is picked. Example chips are `.ept` (not `.pt`, which the bars use)
  - Review (.48, `review.html`): `SEL` {key:1} + `cur`/`curKey`, `pickRow`, `paintSel`, `picked()` (SEL or the cur line), `setMany(v)` (toggle when all already v); keys Space/C/X/N/Enter/arrows/Ctrl+A/Esc; right card `#pk` (picked + `#pNote`) + `#pgB` bars (`store.grp`); rows have a status tag, no `.sb` buttons
  - `core/lt-view.css` has a `@media (max-width:1250px)` rule: slimmer side + right card
  - Contents (.47, `contents.html`): steps 1–3 left, `#sum` + middle card `#res` (old table/grouping kept), right card `.pgc` `#pgL` bars over `result.items` (green = st != missing, lacking tagged), `cfg.grp`
  - Check (.46, `checkall.html`): steps 1–4 left (`#fixBox` = fix + report buttons, `data-act` → `doAction`), middle card `#res` (old table/grouping kept, dwg column dropped), right card `.pgc` 340px `#pgL` bars (green = found any rev, `st != Missing`) + extra files; tests t36/t38/t62/t67/t71 still pass
  - Lesson: at 1600 px a wide table + bars card don't fit → slim fixed bars card (340px), narrower side (`#app.vw #side` 280px) and drop columns the bars already show
  - **Quick check adjustable + Accept (.59, Lew):** columns `cfg.qhide` {i:1} + widths `cfg.qcw` (px per column; null = % defaults), `VC` = shown columns (cell `data-c` = shown position, `csText` maps through `VC`), `.crz` edge drag, `#qCols` / right-click heading = `colMenu`. Cards splitter `#qSplit` (`cfg.split` %, 20–80, `splitPaint`). Accept: `cfg.acc[key]` (`accKey(c,x)`: name/empty = stem, dup = k+ext, pair = k+why, rev = k+MIDP rev); `applyAcc()` filters `M.raw` → `M.name/empty/dup/pair/rev` (+ accepted rev → ok), `M.accd` = accepted; tag `.acc` ✔ (menu: this / all like it via `likeKeys`), grey `.t-acc` + `.unacc` ↶, "N accepted · undo all". Test t119. Lew wants an Accept/ignore option wherever a check can be wrong for a good reason
  - **Quick check (.58, Lew):** right card `#chkB` = `#mSeg` Count only | With checks (`cfg.qmode`) + check chips `data-ck` (`cfg.chk` dup/rev/name/pair/empty), `issues()` → amber `.pl2.am` lines with `.tag.t-warn` tags; `LT.pbar(d,t,a)` / `LT.pgHead(...,a)` take an amber count. Lines: `.dn` = done (green), `.td` = still to come (red). Groups fold (`OPENG`, default open when red or problems), `data-fold` Fold/Open all. Left card = `#qtab` 7 columns, Excel-like cell range `CS` + `csText()` (tab / CRLF), Ctrl+C, header click = column. Double-click (both lists) → `openFirst(fs)` → `LT.showInFolder` (PDF first). Test t118
  - Quick check (.45): steps 1–4 left; `#cards` = the 4 summary boxes (data-q, `all` = every drawing one line); left card `#lst` (lines), right card `#pgL` bars by `cfg.grp` (tower/typo/model/""), done folded (`OPENG`)
- **🔎 Find** (`tabs/find.html`) – its **own tab** (FILES group), **READ-ONLY** for the searched folders (company library / history – Lew must never edit them by accident)
  - Lew picks what to copy by **row selection like My sets** (click / Ctrl+click / Shift+click, click a drawing = its files, Ctrl+A, Esc) – **NO tick boxes** (Lew said no). Nothing picked = all shown
  - The only file action: **Copy the files to a folder…** (the picked files) → one folder of Lew's (a folder inside a searched folder is refused) → then "Sort them now?" → Sort & copy
  - Never add move / rename / delete / supersede actions to Find
  - Lew (9 Dec): **no Drawings view in Find** – keep it a search + copy only. Safety net in `copyTo()`: a target inside `cfg.roots` is skipped; t104 checks the library files keep the same text + date
- **Long jobs:** the "still working" box (count, time, current file, Stop) – Lew wants this for **any** long job
- **⇆ Replace by file type** (`swap.html`) – clean `.nwd` becomes the `.nwc` (old one to `_Replaced\<date>`), Undo, log
- **Tasks Planner** (`tracker.html`) – fixed-size day cells that scroll; plan days flow to Delegate as the item Due
- **Delegate** – resizable columns (saved; double-click the edge = reset)
- Sort by: lists (paste numbers or a My set), drag files onto folders (✋ pins), own folders, "Here, in the same folder", ★ Saved sortings
