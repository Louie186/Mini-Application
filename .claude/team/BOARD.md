# Team board (newest at the top)

Each entry: round, who, what was done, files, result (pass / fail with output), what is open.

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
