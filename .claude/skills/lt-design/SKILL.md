---
name: lt-design
description: Design review for the Lew's Toolbox web core. Use to check look, layout, wording and themes of LewsToolbox-Core.html and to write exact fixes.
---
# Design and appearance: review

1. Build is `LewsToolboxHTA/LewsToolbox-Core.html`. Open it with Playwright the way `tools/core-web/test-core.js` does (OPFS stands in for folders; seed data from that test).
2. Screens: Memory (sphere, list, My list), Task (list, open task, board, planner, map, delegate), Folder Check (Quick check and tools), Find, Smart Inbox, Logs.
3. Each screen in every theme, at 1366×768 and 1920×1080. Screenshots at deviceScaleFactor 1 into the scratchpad.
4. Check:
   - Direction: drawing office, quiet surfaces, one accent, mono figures, `.rv` revision boxes. Nothing AI-template (glow, gradients, emoji icons, uppercase tracked labels, looping motion without a reason).
   - 4px grid, aligned columns, nothing cut off or overlapping, scroll where lists are long, contrast readable.
   - Motion: purposeful and calm; the Still option stops it.
   - Words: sentence case, plain English, no trailing periods on labels.
5. Write to BOARD.md: "must fix" (broken, unreadable, overlapping, off-direction) and "nice to have", each with where and the exact fix.

## Use the unslop skill (Lew's choice)
Every review follows the unslop skill: read `/root/.claude/plugins/synced/f2270b70-a2af-4f85-9347-5f965600ad5d_a1012838-cca3-4aa6-b74c-e704731e41e4/unslop/skills/unslop/SKILL.md` and its `references/` (signs.md for the audit, tokens.md for exact values) before you start.
1. **Audit** with references/signs.md: list every sign, one line each, with screen and theme.
2. **Direction** is already set, keep it: Product = a BIM technician's daily desk for drawings, tasks and files. Character = exact, steady, calm. World = a drawing office: register sheets, title blocks, drafting paper. Moments = the Memory sphere and the Quick check cards. Signature = the title-block revision box (.rv).
3. **Nine passes in order**: spacing, color, icons, copy, type, layout, details, visuals, motion. Write each "must fix" under the pass it belongs to, with exact values from tokens.md.
4. **Checklist**: run the unslop checklist at the end and report each line pass / fail.
5. Apps rule: surfaces stay neutral, one accent, no glow, no hue gradients, no emoji, sentence case, motion only where it explains something (Lew's Still switch stops it).
