# Lew's Toolbox – Handover (2026.12.88)

> Snapshot after the Map + meeting-notes upgrade (21 Dec).
> The old final copy (2026.12.87) is still untouched on `claude/stoic-hawking-c3twup` @ `7ff8dbd`.

---

## 1. Where the final files are

| What | Value |
|---|---|
| Repo | `louie186/mini-application` (GitHub may redirect to `Louie186/Mini-Application`) |
| Branch | `claude/elegant-feynman-pnnxi0` (started from `7ff8dbd`) |
| Previous final | `claude/stoic-hawking-c3twup` @ `7ff8dbd` (2026.12.87) – never push there |
| Zip | `LewsToolboxHTA_2026.12.90_SafeEdition.zip` |
| Version | `2026.12.90` |

**Starting an upgrade in a new chat**
1. Clone the repo and check out the latest commit on `claude/elegant-feynman-pnnxi0`
2. Make a new branch, e.g. `claude/upgrade-<topic>`
3. **Never push to `claude/stoic-hawking-c3twup`** – that is the final copy
4. Give the new chat this file and `CLAUDE.md`

---

## 2. Who it's for

- **Lew** – Senior BIM Technician, construction & design consultancy
- Answers: **bullet points, short, plain English, no jargon**; break hard things into steps
- Show a mock-up / screenshot before big layout changes when Lew asks "show me first"
- Web search only when really needed
- **One straight pass – no subagents, no review loops, no "team"** unless Lew asks (Lew's decision, to save tokens)

---

## 3. Hard rules (never break)

- **Safe Edition – none of these in program files:**
  - PowerShell, cmd, scripts, `WScript.Shell.Run/Exec`
  - Hidden browser or hidden Word
  - Registry, `CreateShortcut`
  - Self-rewriting HTA
  - `eval` / `new Function`
  - Internet requests
  - Scrambled / encoded output
- The word **"powershell"** may only appear in `FOR-IT.html` / `FOR-IT.md`
- Lew uses the toolbox **only with IT approval** – never help get round IT
- **No Copilot** – nothing that connects to Copilot, no "ask Copilot then copy-paste"
- **No pull request** unless Lew asks
- **Edge → HTA link = the HTA engine (.89)** – 3 jobs only, off by default, ask first. Never widen it
- **Find stays read-only** – no move / rename / delete there; no Drawings view in Find
- Every tool that changes files must call **`LT.accGuard`** first
- File operations: **check first (a plan), then Run**; never overwrite silently; old revisions → `_Superseded`; **Undo** + CSV log

---

## 4. The two finished versions

### A. HTA (the main tool)
- File: `LewsToolboxHTA/LewsToolbox.hta` – runs in mshta / **IE11**
- **ES5 only** – no `let/const`, arrow functions, template strings, classes, etc.
- Opens files, Explorer, Outlook, real Excel

### B. HTML in Edge (`LewsToolbox-Web.html`)
- The **same HTA code**, bundled into one file that runs in Edge / Chrome
- Built by `LewsToolboxHTA/tools/hta-web/build.js` → copied to the **zip root**
- `bridge.js` = Windows stand-ins over Edge folder access
- `xl.js` = reads / writes Excel without Excel
- `LT.web` = `true` when running in Edge
- Edge asks **"Allow"** once for a folder – that is Edge's own safety and must stay
- **What Edge can't do (and what it does instead):**
  - Outlook → copies the email text + opens a `mailto:`
  - Open DWG / RVT / Office / Explorer → copies the path
  - Zip → makes a folder instead
  - Set file dates → not possible
  - Delete → moves to `_Deleted\<date>` with Undo
- **Both versions share the same data folder** (`LewsToolbox-data`), but neither tells the other what to do

### C. Web core (`LewsToolbox-Core.html`) – ON HOLD
- `tools/core-web/` – sphere "memory", Task / Folder Check redesign
- Lew: "the HTA is amazing, the HTML file isn't useful" → kept but no work on it
- Can use modern JS (Edge/Chrome only)

---

## 5. Project layout

```
LewsToolboxHTA/
  LewsToolbox.hta          shell (tabs, theme, menus)
  core/lt-core.js          shared code LT.*, L.VERSION, L.WHATS_NEW
  core/lt-transmittal.js   must be loaded by every page that loads lt-core.js (test t54)
  tabs/*.html              one file per tab
  tabs/parts/*.html        views inside a tab (iframe)
  yard/                    Live yard page + three.min.js (r128, downloads OFF)
  tests/tNN-*.js           145 tests (not in zip)
  tools/hta-web/           Edge build + bridge + Edge tests (not in zip)
  tools/core-web/          web core (on hold, not in zip)
  README.md                notes per version
  FOR-IT.html / FOR-IT.md  what the toolbox does, for IT approval
CLAUDE.md                  rules + where things stand (read first)
HISTORY.md                 every feature, id and decision in detail
```

**Tabs:** home, tracker (Task manager), map, delegate, yard (Live yard), check (Folder Check), find, inbox, transmittal, register, files, folders, coord, diary, present, launcher, fun, settings

**Folder Check views** (`#fcSel` → `tabs/parts/<value>.html`): checkall, compare, contents, core, groups, naming, planner, quick, report, review, revisions, sort (Sort & copy), superseded, swap, workload

---

## 6. Code rules and patterns

- **Data:** settings per tool = JSON via `LT.dataPath("x.json")`; logs → `LT.exportsDir()`
- **Theme colours only through `LT.applyLook([...])` tokens:**
  `{panel}{line}{accent}{accSoft}{bg}{muted}{text}{ok}{bad}{warn}{okSoft}{warnSoft}{badSoft}{chip}{r}{r2}{rc}{accText}`
- **Folder pickers:** use `LT.pickFolderCb(title, fn, start, noNew)` (works in HTA and Edge)
- **Excel paths:** always `LT.xlBase(base, room)` – Excel refuses `[ ]` and paths over 218 characters
- **Folder Check scans:** use `LT.skipDir` (skips `_Superseded`, `_Deleted`, etc.)
- **Mouse drag** (no HTML5 drag-and-drop): `DRG = {x, y, on, list, hot, kind}`, ghost box, `DRG.was` guard, `e.buttons === 0` and Esc cancel
- **Drop-down buttons:** `.dd > .ddb + .ddm` (`.ddm.r` = right-aligned), `ddClose()`
- **Long folder reads:** chunked, with a "still working" box + **Stop**
- **Picking items:** row selection like My sets – click = one, Ctrl+click = add, Shift+click = range, Ctrl+A, Esc. **No tick boxes**
- **No blue text when picking:** `LT.noSelect("<list selectors>")`
- **Still view:** picking a row never replays an animation
- **Accept / ignore** wherever a check can be wrong for a good reason

---

## 7. Lessons learned

- **The real app runs on IE11, not Chromium** – tests can pass while Lew sees a broken layout
  - Flex layouts: `flex:1 1 0px` + `width:0` (rows) / `height:0` (columns) + `min-*:0` + `overflow:hidden`
  - Never `flex:1 1 auto` for boxes with long lists or `nowrap` text
  - Panels that appear later get a **fixed height**, not `max-height`
- Test new lists / cards with **long file names and 100+ files**
- Excel save errors are path problems – never say "Excel isn't available"
- Third-party libraries (e.g. Three.js) must have their **download code switched off** – test t63 scans for it
- Anything written to the data folder at start-up must be **skipped by backups** (`SPARE` in `lt-core.js`), or the daily backup breaks (t23)

---

## 8. Lew's routine after EVERY change

1. Bump `L.VERSION` (`2026.12.NN`) + add `L.WHATS_NEW` entry in `core/lt-core.js`
2. Add a note in `LewsToolboxHTA/README.md`
3. Add / update a test `tests/tNN-*.js`; run related tests alone; full suite **in the background** only before a zip (report summary only)
4. ES5 check (acorn, `ecmaVersion:5`) + scan for "powershell"
5. Commit (with session trailer) and push to the working branch
6. Rebuild `LewsToolbox-Web.html` (`node tools/hta-web/build.js`) + run `test-spike.js`
7. Zip `LewsToolboxHTA` **without** `tests/*` and `tools/*`, add `LewsToolbox-Web.html` at the zip root → `LewsToolboxHTA_<version>_SafeEdition.zip`; send with a screenshot
8. Update `CLAUDE.md` ("Where things stand") and send it with the zip

---

## 9. Tests

- **One test:** `NODE_PATH=$(npm root -g) node tests/run.js tests/tNN.js <outdir>` → `PASS` / `FAIL` lines
- **Full suite:** `ls tests/t*.js | xargs -P3 ...` – some tests clash **only in parallel** (shared temp folder) → re-run those alone before calling it a failure (t1, t32 print no PASS lines by design)
- **Edge tests:** `NODE_PATH=$(npm root -g) node tools/hta-web/test-spike.js` → **106 pass, 0 fail** at 2026.12.87
- Mock disk: `window.__mockFs.files[lowerpath] = {path, text, time, locked}` + `dirs`; folder pick in tests = `top.__nextFolder`
- Dialogs auto-accepted in tests; mock Excel throws like the real one

**Final results (2026.12.87):** full HTA suite all pass (after re-running parallel clashes alone); Edge tests 106/106

---

## 10. Recent features (latest first)

- **2026.12.90 – 📌 Pin the Edge version:** Settings › Pin box part C – Edge shortcut (own window `--app="file:///…"` or tab), name + icon, all with Copy; HTA shortcut name has Copy too. t63 allows only the one line that shows Edge's path (never started)

- **2026.12.89 – ⚙ HTA engine:** Edge = screen, HTA (Settings › HTA engine, off by default) = engine for 3 jobs: open a document / folder, show in Explorer, Outlook draft. Job tickets in `engine\` of the data folder, ask first, document types only, logged. Tests t147 + Edge 112/112

- **2026.12.88 – ✨ Map + meeting notes:** tab `tabs/map.html` – star map (you in the middle, a planet per project + Personal + Meetings + Delegated, tasks as stars), night-sky look, zoom-in cards, task card with status buttons (handed to Tasks)
  - Tasks › Meetings: Attendees, Notes by, Personal tick, any line → task, 📎 Attach to a task (note reference with Undo)
  - ⏳ stuck for X days (`LT.stuckDays`) on the Map and in the Live yard
  - Tests t146 (+ t127 updated); Edge tests 107 pass

- **2026.12.87 – 🚚 Live yard:** tab `tabs/yard.html`; tasks shown as trucks (idle / loading / deliver)
  - HTA: `saveJson` of tracker / delegate-feed + theme change write `yard-feed.js`; page opens with `LT.open` (no `cmd start msedge`)
  - Edge: yard shows inside the tab (`#webY` / `#yFr`), pushed every 3 s via `LT.yardFeedObj()`
  - Core: `LT.yardTasks / yardStatus / yardFeedObj / yardDark / writeYardFeed / fileUrl`
  - Tests t145 + test-spike "Live yard in Edge"
- **.84–.86 – HTA in Edge:** all tabs work in `LewsToolbox-Web.html` (rounds 1–5); Transmittal column widths `[17, 34, 46, 8, 14]`
- **.83:** Saved sortings keep the list; Missing → My set; Copied → Transmittal; Undo the last 5 runs (t141–t144)
- **.82:** Sort & copy "Only my list" – copies only chosen file types + files in My set (t140)
- **.72:** no blue text when picking (`LT.noSelect`, t132)

Full detail of every feature: **`HISTORY.md`**

---

## 11. Pending / ideas (not built)

- **IT check (21 Dec):** the Windows Security blocks (8 Nov, 18 Nov) came from the old exe build (csc.exe), `WScript.Shell.Run`, shortcuts and hidden PowerShell zipping – all removed in the Safe Edition. Never bring them back
- **Built small (.89):** HTML = interface, HTA = engine – only 3 jobs, documents only, ask first. Don't widen it to programs / scripts / command lines
- **t134** clicks a fixed date (14 Dec) – fails since 21 Dec; test needs a date fix, not the app

- **Lew to do:** try 2026.12.87 on the work PC (Live yard in HTA + Edge); check Edge IT policy allows folder access
- **Skipped (tokens):** running all 140 HTA tests through the Edge bridge; Undo for Check fix names / move old / Collect / Project Folders
- **Live yard ideas:** docks named after people, QA/QC failed-check truck, register tags, change status from the yard ("stuck for X days" done in .88)
- **On hold / not wanted:** Edge → HTA link; web core work; Plan reader (separate program); Excel table compare (ask first); 21st.dev Magic (skipped)

---

## 12. Skills installed in this chat (for design work)

- `hallmark` – new designs (only on existing designs if Lew names it)
- `unslop` – remove "AI template" look
- `astryx`, `hairline-create`, `hairline-adopt`
- Project skills `lt-*` (manager / technical / design / qa / research) exist from the team phase – **not used now** (straight flow)
