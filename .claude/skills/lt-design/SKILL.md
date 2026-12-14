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
