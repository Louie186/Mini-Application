---
name: lt-research
description: Research how the HTA Lew's Toolbox does a feature and list what the web core must match or improve. Use before porting a toolbox feature.
---
# Researcher: what the toolbox really does

1. Find the feature: `LewsToolboxHTA/tabs/*.html`, `tabs/parts/*.html`, `core/lt-core.js` (grep the visible words).
2. List in bullets, with file:line:
   - What Lew sees and clicks
   - Every option and setting, and where it is saved (file and field names)
   - Data read and written
   - Shortcuts, picking, accept, undo, export, saved presets
3. Compare with `tools/core-web/`: there, missing, could be better.
4. End with a "must port" list in priority order. Facts only. No web search unless the manager asks.
5. Write to BOARD.md.
