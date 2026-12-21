# Live Yard – handoff notes

Use this file to continue the work in another chat.

---

## 1. What it is

- A 3D yard where every **Tracker task is a truck**
- It's built into **Lew's Toolbox (HTA version)**, in the repo `Louie186/Mini-Application`, folder `LewsToolboxHTA/`
- Branch: `claude/kind-gates-4v4d93` (pushed, no pull request yet)
- It's based on the original prototype `yard.html` and spec `YARD_SPEC.md` (Three.js r128, single file)

| Tracker status | Truck | Tag colour |
|---|---|---|
| To do, Waiting | Parked in the yellow bays (10 bays) | Grey `#8a93a6` |
| Doing | Backed into dock D1–D4, extras queue next to the warehouse (5 spots) | Amber `#f5a524` |
| Done | Drives out the gate; the 6 most recent loop on the road | Green `#22a06b` |

- Late tasks have a red ring on their tag
- Delegated tasks (from the Delegate tab) park as "Waiting on <name>"

---

## 2. Why the 3D yard runs in the browser, not inside the HTA

- HTA files run on the **Internet Explorer 11** engine
- IE11 can't run the 3D code (modern JavaScript, Three.js)
- So:
  - the **HTA tab** is simple ES5 code: it shows counts and opens the yard
  - the **yard page** opens in **Edge or Chrome**
  - the Toolbox writes a small **feed file** that the yard reads every 3 seconds

---

## 3. Files

| File | What it does |
|---|---|
| `LewsToolboxHTA/tabs/yard.html` | New side-menu tab "🚚 Live yard" (order 3.5, just after Tracker). Counts, **Open the Live yard**, **Open with ▾** (Edge / Chrome / show folder / show feed file), **Copy link**, **Update now**. ES5 only |
| `LewsToolboxHTA/yard/yard.html` | The 3D yard page (browser). Built from the prototype |
| `LewsToolboxHTA/yard/three.min.js` | Three.js r128 (MIT), included so it works offline |
| `LewsToolboxHTA/core/lt-core.js` | New functions: `LT.writeYardFeed()`, `LT.yardTasks()`, `LT.yardStatus()`, `LT.fileUrl()`. They are hooked into `LT.saveJson` and `LT.saveSettings` |
| `LewsToolboxHTA/tests/t13-yard.js` | Test for the tab and the feed (in the pretend Windows) |
| `LewsToolboxHTA/README.md` | New "Live yard" section, plus rows in the tabs table and setup list |
| `LewsToolboxHTA/.gitignore` | Ignores `yard/yard-where.js` and `LewsToolbox-data/` |

**Files written while it runs (not in git):**
- `<data folder>/yard-feed.js`: the task feed
- `LewsToolboxHTA/yard/yard-where.js`: `window.YARD_FEED = "file:///…/yard-feed.js";`, so the yard can find the feed even if the data folder was moved (Settings → Data folder)

---

## 4. How the data gets to the yard

1. The Tracker or Delegate saves `tracker.json` / `delegate-feed.json` through `LT.saveJson`
2. `LT.saveJson` sees the file name and calls `LT.writeYardFeed()`
3. A theme change (through `LT.saveSettings`) also calls it, so the yard can switch between day and night
4. The Toolbox also writes it once at start-up, because the main window saves settings when it opens
5. `writeYardFeed` does nothing if the `yard\` folder is missing, and it never throws
6. The yard page adds `<script src="yard-feed.js?t=…">` every 3 seconds. This works on `file://`, unlike `fetch`
7. If the `updated` value has changed, it runs `sync()`

**Feed format:**
```js
yardFeed({
  v: 1, updated: 1734700000000, theme: "dark" | "light", accent: "#2f6fed", user: "Lew",
  doneTotal: 42,
  tasks: [ { id, name, who, waitOn, project, due, st, late, high, doneOn, delegated? } ]
});
// st: "idle" | "loading" | "deliver"
```
- Tracker: `Doing` → loading, `Done` → deliver, everything else → idle
- Only the latest 20 Done tasks go into the feed
- Delegated open tasks → idle, with `waitOn` = the person
- Dark looks (`dark`, `blueprint`, `retro`, `slate`) → `theme: "dark"`
- No feed found → sample tasks (TSK-101…110), with the auto demo, Next buttons and Replay

---

## 5. Yard page – changes from the prototype

- Tasks change at run time: `sync(list, snap)` adds trucks, removes trucks and updates status
  - A new truck drives in from the road (hidden until the entry is clear)
  - A removed task's truck disappears, and its memory is freed
- **Space per status (`CAP`):** idle 10, loading 9, deliver 6
  - A truck still standing in a bay or dock it is about to leave counts against that space (`held`)
  - Who gets a truck: trucks already in that status keep their place, then late tasks, then high priority, then earliest due date. For Done: newest first
  - Tasks with no truck are still listed, marked "not in the yard (lot full)"
- **Read-only** when live: no Next buttons, no auto demo
- **Fix:** every 1 s, when the yard is quiet, `layout(false)` runs so a truck queued for a dock moves up to a free dock. The prototype only did this when data changed
- Tags show the task name (short), not an ID. The tag for the selected truck shows status, "Late", and "Waiting on X"
- KPI cards: Waiting, In progress (x of 4 docks), Done (total), **Late** (replaces "Total")
- **Simple view** button: no shadows, pixel ratio 1. Remembered with `localStorage` key `lt-yard-simple`
- Follows the Toolbox theme through `data-theme` on `<html>`
- `window.__yard` is a read-only window into the yard's state for tests
- Unchanged: traffic rules (one mover at a time, FIFO queue, turn before moving, merge rule, road gaps, stable slots), camera, scene, made-up truck brands
- Small change: a road truck that reappears also resets its z position and heading

---

## 6. Tests (all passing)

- Toolbox: `NODE_PATH=$(npm root -g) node LewsToolboxHTA/tests/run.js LewsToolboxHTA/tests/t13-yard.js <outdir>`
  - The tab is in the menu, and the feed is written at start-up and after each save
  - Status mapping, late flag, waiting-on, the Done total, `yard-where.js` and network-path links
  - Theme change → dark yard
- All older tests (t1–t12) still pass. The "DIALOG" lines are normal confirm boxes
- Yard page (a Playwright script that isn't in the repo):
  - Demo mode when there's no feed
  - Live mode when there is one: 14 tasks, the lot-full case, read-only
  - 7 rounds of changes (status changes, a new task, a removed task, 6 tasks in progress): **0 overlaps in about 600 checks**, every truck reached its spot
  - Dark theme, phone width (no sideways scroll), Simple view
- **Not tested on a real Windows PC yet**

---

## 7. Choices made (confirm with Lew)

- "Waiting" tasks **park**, the same as To do
- 6 Done trucks on the road
- The yard can't change tasks (read-only)
- New tab placed after Tracker, so the **Ctrl+number shortcuts from Delegate onwards move up by 1**

---

## 8. Ideas not built yet (from the spec)

- Name docks after people instead of D1–D4
- QA/QC link: a red "Failed check" truck that drives back to parking
- Register link: a Done truck's tag shows drawing number and revision
- "Stuck for X days" warning (needs a "Doing since" date; check `t.log` in the Tracker)
- A "Show last N done" setting (fixed at 6 for now)
- Write status back from the yard (would need the Toolbox to read a reply file)
- More than 10 parking bays (would need a second row and new paths)
- Test on a real work PC: Edge opening `file://` links, OneDrive / network data folders, the UTF-16 feed when ADODB is blocked

---

## 9. Other things in the repo (for context)

- `QuickLaunch.hta`: a separate launcher
- `LewsToolbox/`: the C# version of the Toolbox (not changed)
- `project-dashboard/`: the Sitewise web dashboard (`localStorage` key `sitewise-data`)
- Rules: HTA code must be **ES5 only**. One tab = one file in `tabs/`, found by its `<title>` and `lt-order` / `lt-icon` / `lt-desc` meta tags
