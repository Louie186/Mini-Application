# Team plan: web core 2026.12.8 (toolbox 2026.12.80)

Lew talks only to the manager. The manager keeps this file and `BOARD.md` up to date.
Everyone reads both before starting, and writes their result into `BOARD.md`.

## Lew's request (every point, numbered — none may be dropped)
1. Different projects: easy to switch and to make a new one; tasks can be shown for this project or all
2. Task: a task list view of all tasks, and open a task (full details, edit there)
3. Task map fixed properly: each task box has a node for receiving (in) and a node for sending (out); drag out → in to link
4. Planner: pick the working days (Sun–Thu, Sun–Sat, Mon–Fri, or any days); flexible per task
5. Planner: day cards a fixed size, based on the window size (columns = working days of a week)
6. Delegate more useful: arrange (order) the tasks to give; update tasks straight from the list (due, who, status, priority)
7. Memory (the globe) first in the side menu
8. Memory: a list view of all items
9. Memory: pick items to make a list (My list), send it to a task, or to Folder Check as the checklist
10. Globe: a "still" (not moving) option
11. Globe: show more connection lines when items are connected (same task / same transmittal)
12. Folder Check: the toolbox's Quick check moved over — rename, superseded (keep latest), accept, grouping, cards
13. Copy columns and rows like the toolbox's Quick check (drag over cells, click a heading = column, Ctrl+C)
14. Check what else of the toolbox can be moved over (researcher list), and move it
15. Better theme options (manager's pick: add Blueprint, Drafting, Carbon, Studio to Slate, Graphite, Paper; theme chooser)
16. Overall: it is a move from the HTA to HTML, but better — nothing the HTA does may be lost

## Where the code is now (start of the loop)
- Written, not wired, not built: `tools/core-web/grid.js` (copyable tables, `gridPicker`, `popMenu`), `tools/core-web/quick.js` (Quick check, `initQuick`)
- `body.html`: Memory section rebuilt (sphere / list switch, My list tray, Still, Connections, list table `#mTab`); Memory is first in the menu.
  Still to add in body.html: the Quick check pane in Folder Check (ids used by quick.js: qcFolders qcAdd qcSubs qcAg qcTypes qcRev qcG qcSaved qcExp qcRun qcCards qcTab qcBody qcLH qcN qcAct(data-q copy/rename/keep/accept) qcUndo qcRT qcChk qcPg qcPgF), task List sub-tab and open-task panel, planner working-day picker, delegate order/edit columns, theme chooser
- `memory.js` still has the old code: needs myList() (kv "mylist:"+pid), list view, Still, Connections, the new ids (glAdd), the old `.gb` box is gone (controls are now in `.mtop`)
- `build.sh` must add `grid.js` and `quick.js` (before check.js; grid.js after fs.js) and main.js must call `initQuick()`
- CSS needed for: .mtop .mbody .mlist .mytray .ctl .tchip .pmenu .crz table.fixed td.cs .qbar .qcards .qc .ql .big .pbar .pgbig .pgh .pl2 .tag .acc .fchip .ok-t .warn-t .bad-t .ln-link, task list/open panel, planner week grid

## Done means (the loop stops only when all are true)
- Every numbered point above works in the built `LewsToolbox-Core.html`, shown by a test step or a screenshot
- `node tools/core-web/test-core.js` passes with no page errors, extended to cover points 1–13
- New HTA test `tests/t139-*.js` passes; full suite 0 FAIL; ES5 check and powershell scan clean
- Safety: no eval / new Function / fetch / XHR / WebSocket in the core; Find never writes; never overwrites; Undo puts files back
- Design review: no "must fix" left, in all themes, at 1366×768 and 1920×1080
- Repo routine done: VERSION + WHATS_NEW (core main.js and HTA lt-core.js), README, CLAUDE.md, commit + push, zip
- Most rounds: 5. If still not done, the manager reports what is left and why
