---
name: lt-technical
description: Developer steps for the Lew's Toolbox web core and HTA. Use when building or fixing a feature in tools/core-web or LewsToolboxHTA.
---
# Technical: build it right the first time

1. Read `.claude/team/PLAN.md`, `.claude/team/BOARD.md`, `CLAUDE.md`, then the modules you touch.
2. Web core lives in `LewsToolboxHTA/tools/core-web/`. Order in `build.sh`: io xlsx data midp memory task fs grid quick check find inbox main. Build: `sh tools/core-web/build.sh`.
3. After each build, syntax-check the module script:
   `sed -n '/<script type="module">/,/<\/script>/p' LewsToolbox-Core.html | sed '1d;$d' > /tmp/m.mjs && node --check /tmp/m.mjs`
4. Rules in code:
   - Shared JSON: save only through `update(path, fn)` (reads fresh, UTF-16 + BOM, .backup). Keep fields you do not use.
   - File actions: build steps, `runSteps(tag, ...)` shows the check list, then Run; `undoRun(tag)`. Never overwrite.
   - Undo of data edits: `undoable(label, back)`.
   - Picking: `gridPicker` for tables, or the My sets style. Still view: change classes, not whole lists, on pick or hover.
   - Copy for Lew: sentence case, no exclamation marks, no emoji icons, short.
   - HTA files: ES5 only.
5. Run `node tools/core-web/test-core.js` before handing back.
6. Write to BOARD.md: points done, files changed, test output (pass/fail), anything left out and why.

## Looks: the unslop skill
- New or changed screens follow the unslop skill (`/root/.claude/plugins/synced/f2270b70-a2af-4f85-9347-5f965600ad5d_a1012838-cca3-4aa6-b74c-e704731e41e4/unslop/skills/unslop/SKILL.md`, exact values in `references/tokens.md`): 4px spacing grid, neutral surfaces, one accent, no glow or hue gradients, no emoji icons, sentence case, weights 400-600, tabular figures, motion only where it explains something.
