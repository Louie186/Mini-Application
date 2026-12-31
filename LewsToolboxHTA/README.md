# Lew's Toolbox (HTA version)

**Safe Edition.** Plain HTML + JavaScript, opened by Windows' own `mshta.exe`. No install, no build step.

## Before you use it at work

- **Only use it on a work PC if IT has approved it.** Give IT **`FOR-IT.html`** (in this folder): it lists everything the program does and doesn't do
- The Safe Edition runs **no PowerShell, no scripts, no hidden programs**, makes **no registry changes, no shortcuts**, has **no internet access**, and writes nothing scrambled
- Delete older copies of the Toolbox and **QuickLaunch.hta** – they still have the old PowerShell features

## Set up

1. Extract the zip (**Extract All**)
2. Keep these together in one folder:
   - `LewsToolbox.hta` – double-click this to open
   - `LewsToolbox.ico`
   - `core\` and `tabs\` folders
   - `FOR-IT.html` / `FOR-IT.md` – for IT
3. Optional, the Toolbox icon on the taskbar button and a pin: **Settings › Pin to the taskbar / Start**. Part A (automatic): the taskbar icon – the Toolbox copies its icon to `C:\Users\Public\Documents\LewsToolbox` each time it opens, and the window always looks there, so it works wherever the Toolbox folder is (close and open it once after the first start). Part B: the pin – one shortcut you make by hand (make it again if you move the folder) – 7 short steps with your own paths ready to **Copy** (Desktop › New › Shortcut, Start in, Change Icon, Pin). You make the shortcut once, by hand; the Toolbox makes nothing itself. (Pinning the open window doesn't work: it belongs to Windows' `mshta.exe`)

### What works differently in the Safe Edition

- **No PDFs made by the Toolbox** – summaries, lists and the diary open as a page: **Ctrl+P › Microsoft Print to PDF**
- **No zips made by the Toolbox** – close-out packs and "one folder to send" transmittals are **folders**; to zip one: right-click it › **Send to › Compressed (zipped) folder**. A `.zip` reference is copied as it is (unzip it yourself)
- **Paste files** (Ctrl+V / the Paste buttons): in Explorer select the files, **Shift + right-click › Copy as path**, then paste. **Screenshots can't be pasted** – save the snip as a file first, then **+ Add files**
- **Launcher:** opens files, folders and links as before, but **runs no scripts**; website icons aren't loaded from the internet; the timer has no sound
- **Task packs** sent to people are plain, readable HTML (nothing scrambled) – they look and work the same

- Your work is saved in `LewsToolbox-data` next to it (Settings → Data folder to move it, e.g. to OneDrive)
- Settings for this PC are in `%APPDATA%\LewsToolbox\settings-hta.json`

## Keeping your data safe (updates, backups)

- **Program** = `LewsToolbox.hta` + `core\` + `tabs\` – this is what an update replaces
- **Your data** = the data folder (tasks, delegate tasks and groups, transmittal log, Drawing Register, lists, Launcher list). It's never in the update zip
- **Do this once:** Settings → **Data folder → Change folder…** → e.g. Documents or OneDrive → **Yes** to copy your data. Until then a small box in the side menu reminds you
- **Updating:** close the Toolbox → unblock + extract the new zip → copy the new `LewsToolboxHTA` folder **over** the old one → **Replace the files**. Never delete the old folder while your data is still in it
- **Backups:** every day, the first time you open the Toolbox, the data folder is copied to `Backups\<date>` – **without the spare copies** (*.backup, *.tmp), so each backup is about half the size. **Kept:** every day for the days you choose (Settings → *Keep daily backups for* 3 / 7 / 14 days, 7 by default), then one a week for 3 weeks; the newest 5 manual / before-restore backups; the newest 3 program versions. Settings shows **how much space backups use**; **🧹 Clean up now** applies the rules and takes the spares out of older backups. Settings → **💾 Back up now** · **↩ Restore this backup…** (what you have is backed up first, as "before restore")
- Every saved file also keeps its previous version as `.backup` (used by itself if a file is ever damaged)

## Tabs

The side menu follows the way the work flows: **WORK** (log it → hand it out → send it), **DRAWINGS**, **FILES**. Ten tabs (was 13): Find Drawings and Superseded now live in Folder Check, the Weekly Report in Home.

| Tab | What it does |
|---|---|
| Home | Your dashboard: my day, my team, the project's drawings (% issued), what went out; today, waiting on others, next 2 weeks, done in the last 7 days, team load, last transmittals, recent files · **Weekly report** |
| Launcher | Your full QuickLaunch, inside the Toolbox |
| **WORK** | |
| Tasks | Every task starts here: your own to-dos and work to hand out – description, checklist, who (a person or a group), references · List, Board, Calendar |
| Delegate | Hand tasks out from Tasks: task packs with the references, groups with a lead, replies back · Board, Calendar, Team & groups, **Week plan**, Workload, Team Board, Chase up |
| Transmittal | Numbered issue sheets (TR-001…), log only / zip / folder, and the **History** of everything that went out |
| Project Diary | One record of everything – files, tasks, hand-outs, transmittals, replies. Search in plain words, add notes, export a PDF |
| **DRAWINGS** | |
| Drawing Register | Load each new MIDP: new / removed / retitled drawings, every drawing's Tower / Typology / Model, Status, My sets, List lookup, filters |
| Building | Your project as levels and units: ask what is where, and which drawings go with it · 3D in Edge |
| Folder Check | **Check** (folders · checklist · incorrect names like 40440) · Submission check · Contents & checklist · **Groups** (Tower › Typology › Model) · Review · Names · Compare · **Find drawings** · **Superseded** |
| **FILES** | |
| Smart Inbox | Drop a pile of files: each one shows where it goes, wrong names are fixed, old revisions move to Superseded · preview, one button, Undo |
| Bulk Files | Rename / copy / move with preview, Excel, multi-select, lock and Undo |
| Project Folders | Your standard folder tree for a new project in one click |
| Settings | Looks, data folder, Launcher list, links, taskbar shortcut, backups |

## The workflow: Tasks → Delegate → Transmittal

1. **Tasks** – log the task: what, description, checklist, **who does it** (a person or a group) and **references** (links, files, folders, drawings, notes – for the task and for each checklist item)
2. **Delegate** – **📥 From Tasks…** (or right-click the task in Tasks → **Delegate this task…**). The task comes across with everything, and **Send** opens
   - A **person** gets their own task pack. A **group** goes to its **lead**, who picks who does each item
3. **Make the files** – each person (or lead) gets a **transmittal folder** (TR-…): the transmittal sheet, their task pack and the reference files. Send that folder
4. Replies come back in **Delegate** (Load replies / Paste reply). **Tasks** shows who has it, how far it is (2/5 done), and marks it done when it's completed

## Quick keys and helpers

- **Ctrl+K** (any tab) – **search everything**: tasks and their checklist items, delegated work, transmittals (TR-…), drawings in the Register, people and groups, files in your task folders, and tab names. ↑ ↓ to pick, **Enter** opens it (the task, the person's work, the transmittal folder, the file)
- **Ctrl+V on a task** (Tasks: click the task, then Ctrl+V) – what you copied goes into its **Reference** folder:
  - **files or folders copied with "Copy as path"** (Explorer: Shift + right-click) → copied in (the originals stay). Screenshots: save the snip as a file, then **+ Add files**
  - no task folder yet? It offers to make one, then pastes straight in
  - Ctrl+V while typing in a box is the normal paste
- **What's new** – after an update, a short list of the new things (once). Settings → Reminders → **What's new** shows it again
- **Reminder on opening** (in the side menu) – once a day: your tasks due today, your late tasks, and who on the team has late work. **Chase up** goes straight to Delegate → Chase up. Turn it off / show it now: **Settings → Reminders**
- **Copy as email** – right-click a task → **✉ Copy as email** (or **✉ Email it** = an Outlook draft): subject, greeting, details, checklist, references and the task folder, ready to send

## The window (new look)

- **Ember** – the new look: the menu and the work area float as rounded panels, the open tab sits on a **pill that slides** when you switch (with a soft bounce), amber gradient buttons, pill-shaped buttons and fields. **Ember** (dark) and **Ember Light** – switch with the **☀ / ☾** toggle at the top. Everyone moves to Ember once after the update; **Settings → Looks** still has the others (Studio, Slate, Light…)
- **Glass** and **Glass Light** (Settings → Look) – frosted-glass panels: translucent cards with a lit top edge over a soft orange glow, an orange-red accent, cards that lift when you point at them. The **☀ / ☾** switch moves between Glass Light and Glass. (The HTA's engine can't blur what's behind a panel, so the "frost" is painted with translucent layers and highlights – it looks the same on every PC)
- Tabs fade and slide in when you open them
- **Tasks** and **Delegate** in the menu show small counts (yours due / late; the team's late)
- **+ New** (top bar): new task, task from a template, new transmittal, check a folder, new project
- **Top bar**, the same on every tab:
  - **Project ▾** – the project you're working on (the Drawing Register's projects): switch, **New project…**, **Project setup (MIDP, models, ACC)…**. Home, the Register, the model links and the drawing columns everywhere follow it
  - **Search** – click it or press **Ctrl+K**: tasks, drawings, transmittals, people, files
  - **🔔 Bell** – how many things need you (your tasks due / late + the team's late work). Once a day on opening it glows; click it for the list (My tasks · Chase up). Nothing pops up over your work
  - **☀ / ☾** – light / dark in one click · **the clock** – today's date and time · **your name** – Settings
- **Fold the menu:** click **‹** next to *Lew's Toolbox* (or press **Ctrl+[**) – icons only; remembered
- Buttons that had an emoji now show the matching line icon (same on every PC)

## Tables (every tab)

- **No.** – every row has a number on the left, so you always know which row you're on
- **Column titles stay on top** when you scroll down
- **No. + column A are frozen** – the row number and drawing / document number (and any tick box) stay in place when you scroll sideways
  - It never wraps, so the number is always on one line
- **Change a column's width** – drag the right edge of its heading (it turns blue when you point at it)
  - **Double-click** the edge = back to normal
  - Widths are remembered per tab on this PC
- **Long text wraps** onto more lines instead of being cut off
- **Codes in a fixed-width font (Consolas)** – drawing numbers, revisions, IDs, models, file names and folders, so they line up character for character
  - Titles, notes and buttons stay in the normal font (easier to read)
  - The Retro looks keep their own font

## Launcher

- Works exactly like QuickLaunch (same buttons, keys, Excel bulk edit, timer)
- Its list is separate from your QuickLaunch.hta list, unless you choose:
  - **Settings → Launcher list → Use my QuickLaunch list…** and pick the folder that has QuickLaunch.hta
  - Then both show the same list. Don't keep both open at the same time (the last one closed saves)
- QuickLaunch.hta itself is never changed

## Bulk Files

Three steps on screen. Nothing changes on disk until you click **▶ Preview and run…** and say OK.

1. **Pick folder…** (or right-click a folder in the Launcher → Open in Bulk Files). **Options ▾**: include subfolders, only some files (e.g. `*.pdf`)
2. **New names** for the ticked files: **Find → Replace with** (e.g. `_P01` → `_P02`), or type in the **New name** box
   - **More name tools ▾**: add text at the start / end, numbering, case, spaces, remove characters, date, file ending, put names back
   - **Excel ▾**: edit the new names in Excel, then load them back
3. Choose **Copy to a folder** (default, safe), **Move to a folder** or **Rename in place** → **Preview and run…**
   - Move and Rename stay 🔒 locked until you tick *Allow changes to the original folder* (locks again after each run)

**Select several rows like File Explorer:** click, **Ctrl+click**, **Shift+click**, **Ctrl+A**
- **Space** = tick / untick the selected rows; ticking one box of a selection ticks them all
- **Delete** = take the selected rows off the list (the files themselves are not touched)
- **Right-click** = tick / untick, tick only these, take off the list, put names back, show in folder

**Check** column: green OK · orange warning (still runs) · red problem (skipped). **Never overwrites, never deletes.** **Undo last run** puts things back; a CSV log is saved for every run.

## Tasks

- **Quick add:** type and press **Enter**. Words it understands: `today`, `tomorrow`, `mon` … `sun`, `next week`, `25/11` (due date), `#Tower1` (project, `_` for spaces), `!` / `!low` (priority), `@Sam` (waiting on Sam), `&MEP_Team` (who does it)
  - Example: `Check RFI drawings fri #Tower1 !`. Added in **Today** with no date = due today
- Every task gets an ID: `TL-001`, its checklist items `TL-001.1` …
- **+ Detailed…** for every field:
  - **Who does it** – empty = you. A person, or a group (groups are made in Delegate → Team & groups)
  - **Description / notes**, project, due (click it for a calendar), priority, status, repeat, time
  - **References for the whole task** – pick 🔗 Link · 📄 File · 📁 Folder · 📐 Drawing · 📝 Note, type or **Browse…**, **+ Add**
    - **Show as** (optional) – a short name instead of the long link / path, e.g. paste the ACC link and type `ACC – Tower 1 model`
    - Without a name it shows neatly by itself: a link shows its page / file name and the site (`Roof Kitchen Equipment Schedule.xlsx · keo.sharepoint.com`), a path shows the file name and only the last two folders (`…\Markups\2026-11-10`)
    - Click the name to open it · point at it to see the full link / path · **✎** to rename or change the link (Enter = done)
    - Files and folders: **Send a copy** (copied into the transmittal) or **Link only** (already on a shared drive)
    - Drawings: several at once (one per line, or `,` between). The title comes from the Drawing Register
  - **Checklist** – items with their own person, date, status and **📎 references** (click 📎 on the item)
  - **📋 Save and delegate** – saves, then hands it to Delegate
- **Views:** Today · This week · Overdue (red) · **To delegate** · **Waiting on others** · All open · **Board** · **Calendar** · Done
- **Calendar** – each task on its due day (red = late, amber = doing, ✔ = done). **Drag** a task to another day = new due date (Undo for 6 seconds). Hold **Ctrl** while dropping = a **copy** on that day (new ID, checklist copied and all *to do*). Tasks without a date wait in a strip at the top – drag them onto a day. This month's days are white, the days of the months before / after are grey; **today** is outlined with a blue number. Long titles are shortened (full title on hover); a busy day (4+) shows the task numbers (`TL-004`) with a count – **Show all** lists them in full. ‹ › for months, double-click = edit, right-click = more
- Tick = done · double-click = edit · right-click = **Delegate this task…**, status, due date, timer, add time, duplicate, delete
- **Repeat** daily / weekdays / weekly / monthly: tick it done and the next one is made
- **Time:** right-click → Start timer (shown at the top), or Add time (`1.5` or `0:45`)
- **Export ▾:** copy this week's summary for email / Teams, or CSV for Excel (with checklist and references)
- **📷 Snips (no task folder needed):** a task that came by Teams or email – **Win+Shift+S**, then **Ctrl+V**:
  - in the task window (or **📋 Paste snip**) → kept with the task; **+ Picture file…** for a saved picture
  - on a clicked task in the list → kept with that task
  - nothing clicked → **a new task from the snip** (type what it is, Save)
  - **📷 2** on the task – click it to see the snips big, add a note (e.g. *Akram, Teams 9:59*), ◀ ▶, Delete, Open
  - Saved as PNG files in the Toolbox data folder (`snips`), not in a task folder
- **📅 Plan by day** (task window → *Plan by day…*, or right-click a task) – for a long checklist:
  - Type **items a day** → when the last one is done; or **finish by** a date → how many a day it takes
  - Each day: how many, which items, done by then (%); **a day per person** (each person their own items); pick the **work days** (Mon–Fri by default)
  - Says if it ends after the due date, and what a day it would take to make it
  - **Keep this plan** → each item gets its day (tick *also set each item's Due* to put it in Calendar / Week plan / Delegate); the list shows **📅 4 behind** / **2 ahead** / **on plan**
  - **Copy as text** – the plan for an email or Teams
  - **▸ on a day** (▸ in the header = all days) – its drawings show underneath: number, description and **Tower · Typology · Model** in small text. Click to pick (**Ctrl** / **Shift** for many), then **drag** onto another day. After a move the plan is *by hand* – **↺ Spread again** starts over
  - **In the Checklist view:** a **Plan day** column (Today in colour, a passed day not done in red ⚠) – filter it like Excel (tick the days) or sort by it; the **Plan:** pick shows *today · next work day · this week · late · not planned*
- **📅 Planner** view (Tasks → **📅 Planner**) – plan a big task day by day, by dragging:
  - Pick the task at the top. **Left**: its drawings (*not planned yet*, or *all*), with a search box. **Right**: a calendar of work days – each day shows how many, done ✔, and *due* on the due date
  - Every day is the **same size** – a day with many drawings **scrolls inside** (it keeps its place after a drop)
  - **Drag** a drawing onto a day (**Esc** cancels) – click to pick, **Ctrl / Shift** for many, **Ctrl+A** for all on the left. Drag a day's drawing back to the left = not planned. **Double-click** = Done
  - **⚡ Spread automatically…** opens Plan by day to fill it for you; **+ week** adds more weeks
  - The top line: items · done · to go · last planned day (and if it beats the due date) · today *done / planned* · **ahead / behind**
  - **Reports** for the client or your lead – *what can we finish each day?*:
    - **Copy report** – where it stands and the target per day, ready to paste in an email / Teams
    - **Excel** – a CSV in Exports: one row per day and one per drawing
    - **Report page** – a clean page in Exports (print → PDF): the numbers, then each day with its drawings
- **🚆 Journey** – what one task went through, drawn like a train line to the finish flag (task window → **🚆 Journey**, right-click a task, or the Workflow side panel):
  - Each **stop** is a tab the task passed through: Created (Tasks) → Checklist (Register / From the MIDP) → Task folder → Delegated → Transmittal sent → Sent back / Work came back (Delegate) → Folder checked → Milestone → **Finish**
  - **Blue** = done · **red** = a problem (sent back, on hold) · **filled** = where it is now · **grey** = still to come (its milestone, then Finish with the due date)
  - Click a stop: what happened there, with dates, underneath. Click it again (or **Open in …**) to jump to that tab
  - **Side branches**: tasks found while doing it, follow-ups, and what it waits for – click one to see its own journey
  - **Copy as text** – the whole journey for an email or a note
  - Built from the task's timeline and what the other tabs saved, so older tasks show a journey too:
    - **Transmittal** – transmittals made for the task (from its Delegate task) or carrying its drawings, and their **replies** (Status C / D shows red)
    - **Drawing Register** – a newer MIDP that retitled, removed or added the task's drawings
    - **Folder Check** – a Check of a **My set** adds a note to the open tasks that follow that set (*Folder Check: 11 of 12 OK in Prints*)
  - **✎ Plan the route** – tick the stops the task should pass (Checklist, Task folder, Delegate, Transmittal, Reply, Folder Check); the ones not reached yet show **grey**. **Save as template** keeps the plan – or, with no plan, the route the task actually took – so the next task starts with it
  - **Close-out pack** – gets a **Journey.html** page: the line and each stop's history (a plain page, no scripts)
- **Delegate follows the Planner:** the day you give a drawing in Tasks (📅 Planner / Plan by day) shows as its **Due** in Delegate (📅 Today, 📅 Thu 10 Dec, red *late* when passed). Move it in the Planner and Delegate follows. A Due typed for the item in Delegate wins over the plan day
- **Delegate column widths:** drag the right edge of a column title in any task card – every card follows, and it's remembered. Double-click the edge = back to normal
- **Tasks ↔ Delegate – one checklist:** a task you delegate keeps a live link. Change an item in either tab (status, who, due, text), add one or delete one – the other tab shows it straight away, so both show the same progress. Done ↔ Completed, Doing ↔ In progress, To do ↔ Not started
- **One code for both tabs:** the Delegate task keeps the Tasks code (**TL-028**, items **TL-028.1**…). Tasks made in Delegate get the next free TL- number. Older delegated tasks (T004…) take their Tasks code the first time you open the Toolbox – replies to older packs still find them. If a code is used by a *different* task in the other tab, Tasks shows **⚠ TL-012 is also used in Delegate**
- **Delegate cards:** one card per task with its items under it (column titles in each card). **▦ Cards / ☰ One table** switches the layout. No tick boxes – click rows (Ctrl / Shift for more, Ctrl+A all shown, Esc none); click **Assigned to** to assign the selection
- **Model list (Drawing Register):** no tick boxes – click the grey space at the left of a row to pick it (Ctrl / Shift for more), then **Delete selected**
- **⚡ Auto-assign** (task window button, or Checklist view › With the n selected): gives the selected items – or, with none selected, every item with no person – to the best person. You see the plan first, with the reason for each (e.g. *Sections 5★ · has T1 1BRB · 2 open*), and can change any name before **Assign**. How it scores:
  - **Skill** for the kind of drawing, from the number (…-**SEC**-INT-30110 = Sections): 1–5 ★ × 10 points; **0 = never**; not set = 3
  - **Already has** that tower + typology: +6 (same tower only: +3) – so a typology stays with one person
  - **Busy:** −1.5 per open item; never more than their **Max open**
  - **On time** (3+ finished tasks in Delegate): up to ±5
- **👤 People & skills** (button in the Auto-assign window): one row per person – Plans, Sections, Elevations, Details, Other (0–5) and Max open. Starts with the people from Delegate
- **Task window checklist:** no tick boxes – click a row (the ID or drawing number) to pick it, Ctrl / Shift for more, Ctrl+A all, Esc none
- **Task window:** the "Show list changes" tick is back on the "Follows My set" line
- **Filter the Checklist view like Excel:** the **▾** next to each column title opens a box – **Sort A → Z / Z → A**, a search, **(Select all)**, every value with **how many**, **(Blanks)**. Untick what you don't want → **OK**. A lit ▾ = that column is filtered; filters add up. Above each checklist: **"Showing 12 of 60 · 3 done · 9 to do"**; **Clear all filters** on top
- **Pick rows in the Checklist view** like My Sets (no tick boxes): **click** = only that row · **Ctrl+click** = add / take off · **Shift+click** = all between · **Ctrl+A** = all shown · **Esc** = none. Clicking into a box to type doesn't change the pick. Then use **With the n selected…**
- **Resize the Checklist columns:** drag the right edge of a column title; the widths are kept
- **Checklist view scrolls again** – the panel no longer grows as tall as the list
- **Sort the Checklist view:** click a column title – **No. · Drawing · Description · Tower · Typology · Model · Who · Due · Status** – A-Z ▲, again Z-A ▼, a third time the checklist's own order. Empty ones always last (e.g. no due date); numbers sort as numbers (TL-032.10 after .9). Only how it's shown – the items keep their numbers; the sort is remembered
- **Checklist view** (Tasks › ☑ Checklist): drawing items show **Tower · Typology · Model** in their own columns, straight from the Drawing Register (the model's short name; the full name on hover; 🔗 opens it)
- **Checklist columns** (task window): items that are drawings show the **Drawing** number and the **Description** in their own columns – you edit the description; the number stays as it is
- **📘 From the MIDP…** (task window, under the checklist) – a drawing list straight from the **current MIDP** (Drawing Register), e.g. *print every serviced apartment drawing* or *every 1BRA drawing*:
  1. Type words (`serviced apartment`, `1BRA`, `enlarged plan`) and / or pick **Section**, **Tower**, **Typology** – the matching drawings show at once (only drawings in the current MIDP)
  2. **Nothing is ticked by itself** – tick the ones you want: click anywhere on a row, **Shift + click** = every row in between, **Tick all** for the whole result. Ticks **stay while you search again**, so you can pick from several searches (the count shows how many came from earlier searches) → **Add as checklist items** (in MIDP order). Each drawing becomes an item (`TL-001.1  T1-ZZ-DR-A-2101 – Serviced Apartment 1BR Type A – Plan`) with the drawing as its reference – give items a person / date like any other
  3. The task remembers the pick: after you load a new MIDP, **↻ Update from the MIDP** adds the new drawings and flags removed ones *(not in the MIDP)*. If you picked only some of the matches (or from several searches), Update follows **only the drawings you picked** – it won't add the ones you left out
  4. **🔎 Check a folder…** – pick a folder (your prints, or what someone sent back): every drawing found in it is ticked (`A-101.pdf`, `A-101-P02.pdf`, `A-101_P02.dwg` all count). The missing numbers are copied for you, and it's noted on the timeline
  - Save it as a **template** (e.g. *Print 1BRA set*): each time you use it, it brings in drawings added to the MIDP since
  - **My set** – one of your sets, or **📋 List lookup** (the drawings the Drawing Register's List lookup found) – both in their own order
  - Every checklist item that is a drawing of the MIDP shows **Tower · Typology · Model** in its own column (the model opens with a click)
- **Several items at once** (task window): tick items (Shift + tick = a range, the box in the heading = all) → the bar above the checklist sets **Who**, **Due** or **Status** for all of them · **Hide item numbers** (under the checklist) hides TL-003.1, .2… – also when the task is delegated
- **Templates** – right-click a task → **📑 Save as template…** (its checklist, who, references and how many days it usually takes). **📑 From template ▾** (top) starts a new task from one, due that many days from today. Delete a template from the same menu
- **Close-out pack** – right-click a task (or **📦 Close-out pack** in its folder window): its **Output** folder + the summary (HTML) + notes copied into one folder in the task folder: `<ID> <task> - close-out <date>` (zip it yourself if you need to)

- **✎ Needs details** (floating, bottom right) – open tasks with **no date** or **no project**. Type the date (`20/11`) and project, pick the priority, **✓** – or **drag** the task onto a calendar day (it gets that date) or a board column. **✕** = it doesn't need them, stop asking. Click the heading to fold it away
- Dragging a card between board columns changes **only its status** – Priority and Status always show in the task (never empty)

### Task folders (everything about one task in one place)

- In Tasks: right-click a task → **📁 Make a task folder…** (or **📁 Task folder…** in the task window)
  - **Where:** you choose every time (Browse…) · **Folder name:** you type it (the task's name is suggested)
  - It makes: `Reference\` (what it's based on) · `Incoming\` (what comes back) · `Output\` (what you produce)
  - Kept out of the way in `Reference\Backup and Ref\`: **Task Summary.html** (print it to PDF yourself if needed), `Notes.txt`, and the hidden `_task.json` (+ `_task.backup.json`, the one before). Folders made before are tidied into it on the next save
- **Changed in Explorer?** The Toolbox reads the folders every time: a file you rename, add or delete in Explorer shows up as it is (the window checks every few seconds; **Read again** at once). A task reference pointing to an old name says **⚠ not found (renamed or moved?)** – ✎ to fix
- **Filling it** (tabs Reference / Incoming / Output / Notes):
  - Drag files from Explorer, or emails from Outlook, into the box (Windows: **Ctrl** = copy, **Shift** = move)
  - **+ Add files…** / **+ Add a folder…** – choose **Copy** or **Move** (remembered). The same name twice gets (2), (3)…
  - **📋 Paste files (Ctrl+V)** – files whose paths you copied (Explorer: Shift + right-click › Copy as path) are copied in. Goes into the folder you're looking at
  - In the task window: **📋 Paste files** (saves the task, then pastes into Reference)
  - **🕘 Timeline** – everything that happened, newest first: created (or from a template), status changes, delegated (with the TR number), progress and replies from Delegate, chased, files added, close-out. Also in the summary
  - **📝 Notes** – type or paste (Teams / email text, a call, a decision); each note gets the date and time
- **Task Summary** – made new on every save (always the folder as it is now), one professional page: details, description, notes, checklist, references, and every file of Reference / Incoming / Output **with links**. Updated when you close the window (if something changed), or **↻ Update summary (HTML + PDF)**. Open it with **📄 Open the summary** – the links open the files (the HTML keeps working if you move the folder; the PDF is made again on the next save). If the PDF is open in a viewer, close it and update again. The PDF is printed by Edge (or Chrome, or Word) without opening a window
- **📂 Open a task folder…** (top of Tasks) – pick any task folder: its task opens. If it isn't in your Tasks (another PC, or deleted), it's added back from the folder
- The task shows **📁 folder** in the list (click it). **Delegate this task**: the files in **Reference** go along as references (copied into the transmittal)

### Groups, links and duplicates (Tasks)

- **Groups panel** (right side, **▦ Groups** shows / hides it) – a building, an area, a package
  - **+ Group**, then **drag tasks onto it**. A task can be in more than one group
  - Each card: open / done / on hold, the next due date. **Click a group** = only its tasks (click again = all)
  - Right-click a group: rename, **add the tasks with drawings in a tower**, delete (the tasks stay)
- **Linked tasks** – drag a task **onto another task** in the list → a menu:
  - **B waits for A** (A must finish first) – you can type why. B shows **❚❚ on hold – waits for A: why** and its Status says On hold; A shows **holds up B**
  - **⚠ A is due after this** when the task it waits for is due later
  - When A is **done**, B shows **▶ can continue** and the **bell** tells you (opening B clears it)
  - Also: right-click a task › **Waits for another task...**, or the task window › **Linked tasks** (✕ removes a link, click an ID to open it). Loops are refused
  - **❚❚ On hold** view; the weekly summary has an **ON HOLD** section
  - **Delegated tasks:** the Delegate list tags them **❚❚ on hold**, and the **next files you send** say so: the **task pack** shows **ON HOLD – waits for TL-…: why** on that task, the **Excel sheet** has an **ON HOLD** section on its Guide sheet. When the other task is done, the next files don't (it's read from Tasks each time the files are made)
- **Duplicates** – a task with the **same drawings**, the **same My set** or (almost) the **same title** as an open task:
  - Adding it, or giving it to someone (Who), asks first: **Merge into TL-…** (checklist, references, notes, groups and links go into that task), **Keep both** (not asked again for those two), **Cancel**. A task from a template isn't asked (it repeats work on purpose)
  - **Delegate this task** checks the Delegate tab: the same drawings already given to someone → asked first
  - Duplicates already in the list show **⚠ duplicate? TL-…** and a **⚠ Duplicates** view appears
  - Drag one task onto the other › **The same work – merge**
- **The bar:** buttons **All tasks** (open and done, done at the bottom) · **Board** · **Calendar** · **🗺 Workflow**; the lists – Today, This week, Overdue, To delegate, Waiting on others, On hold, All open, Duplicates, Done – are in the **List ▾** drop-down (with counts). The list rows are one line each
- **☑ Checklist view** – edit checklist items without opening the task:
  - one table per task (with its progress), **one row per item** – items made from drawings (My set, the MIDP) show the **Drawing** number and the **Description** in separate columns (you edit the description; the number stays): type straight in the row – the **item**, **who** (names to pick from), **due** (dd/mm); click the **status** to go To do → Doing → Done. Enter in an item goes to the next one
  - **Add items** in the last row of a task: Enter adds it; **paste several lines = several items** (numbered TL-…​.7, .8 …)
  - **Tick rows** (click a row, **shift-click** = a range, the box in the heading = all of that task) → **With the ticked ▾**: Mark done / doing / to do · Who… · Due date… · Move to another task… · Delete
  - Filters on top: the task (or all open tasks with a checklist) · Show: still to do / everything / done · Who · search
- **🗺 Workflow view** – how the work grows, for you and for meetings:
  - **Right-click a task:**
    - **↳ Found while doing this – new task…** – e.g. while updating the ceiling: the lighting link isn't updated → a new task under it. It asks: must it finish first? (yes = the main task is on hold until it's done). References and groups come along
    - **⤴ New task that continues this one…** / **Continues an earlier task…** – work given to you before and handed to you again
  - **Boxes top to bottom:** the earlier task → the task → what was found while doing it. Arrows: dashed blue = found while doing · orange = must finish first · dashed orange = both · dotted grey = continues The lines are plain (no arrowheads or words) – the legend at the top says what each line style means; point at a line to see it. The **●** dots show when you point at a card
  - **Each box:** status (Done / On hold / Late), **progress** bar (done / total checklist items), **people**, **Delegate** (📤 T004 → Ana · 3/5, or ⚠ not handed out yet)
  - **Click a box** → the right panel: progress with the remaining items, people, Delegate (code, who, when, progress), what it waits for / holds up, follow-ups, **references** (click to open), task folder; buttons: Open · Delegate it · Found while doing… · Continue it…
  - **One view for links and workflow** (the old 🕸 Links view is part of it now)
  - **Separate groups:** tasks connected to each other form a group; different groups sit side by side, each in a dashed frame with its name. **Show ▾** lists every group (*TL-002 Update of ceiling · 5 tasks*) – pick one to see only it; finished groups are hidden unless ticked
  - **Connect by dragging:** every box has a **●** at the bottom – drag it onto another box and pick: *B waits for A* / *A waits for B* (must finish first) · *B was found while doing A* · *B continues A* · *the same work – merge*
  - **Disconnect:** click a card – in **Connected** on the right, **✕** next to a link removes just that link; **✂ Disconnect from all** (also on right-click) takes the task out of its group, back to *Not connected yet*
  - **On each card:** a **progress ring** (done / total), a **coloured edge** – green on track, amber **at risk** (3 days or less and under 75% done) or on hold, red **late** – with *days left / days late*, up to **3 initials + "+n"**, and an icon row: 📐 drawings · 📁 folder · ❓ waiting on · ✅ how it was closed
  - **People pill** (tasks with 2+ people): one pill to the left of the card – a Delegate group shows as *North Egypt · 6 people*; **click it** for who and how many items each. **👤** hides the pills (initials stay)
  - **🏁 Milestones** (e.g. *IFC Submission · 15 Dec*): **🏁 Milestones ▾ › New milestone…** (name + date). Connect a task: drag its **●** onto the milestone, or right-click › *Feeds a milestone…*. The milestone sits **under the tasks that feed it** with a **countdown**; it turns **amber / red** when a task before it is at risk, late, on hold behind a late task, or **due after the milestone**; ✔ ready when all are done. Tasks feeding the same milestone are one group. Click it: its tasks (✕ to take one off), Rename, Change the date, Delete
  - **Pills on the right of a card** (**📎** hides them): **📐 My set** (*Resi Plans · 34/89 ✔* – a task made from a My set), **📁 Incoming** (the task folder's Incoming – **pulses** with the number of new files since you last looked; click = open it, marks them seen), **❓ waiting on** someone outside (*MEP consultant · 6 days*, counted from when the task was set to Waiting)
  - **How was it closed?** – ticking a task Done shows a small panel (it doesn't block anything): ✅ Just done · 📨 Transmittal (TR number) · 🖨 Printed / handed over · ✉ Email / Teams · 🔍 Checked internally · ✖ Not needed. A TR is never required. It shows on the card, in the details and in the Status column. **Ask:** always · only tasks with drawings · never; change it any time with right-click › *How was it closed?*
  - **◫** hides / shows the details pane on the right (more room for the boxes)
  - **Zoom:** the **− · % · + · Fit** control at the bottom right of the canvas, or **Ctrl + mouse wheel** (zooms where the mouse is). Click the % = 100%. The zoom is kept
  - A **moved card** remembers how far you moved it from its own place, so it follows when pills are hidden / shown; a card is always pushed clear of the others and their pills (no overlaps)
  - **Cards:** all the same size, a **●** at the **top** and the **bottom** (either one connects). **Drag a card** to put it where you like inside its group (kept); **Tidy up** puts them all back
  - **🔗 toggle** (top left, with the count; open by default): shows the **open tasks not connected yet** on the left – connect one to any card of a group and it moves into that group – drag from their ● onto a box (or from a box's ● onto one of them)
  - Also: the **longest waiting chain glows**, possible **duplicates** are outlined red, a **date clash** is dashed, the task's **groups** show on the box; **right-click** a box = the task menu; **double-click** = open it
  - **▶ Present** – full screen for a meeting (side menu folds in): click a box or **← →** to go from box to box; **Esc** ends
  - **Export ▾** – **HTML page** (the picture + every task's details; opens anywhere, print to PDF) · **Copy as text** (indented list for email / Teams)

## Delegate

1. **📥 From Tasks…** – the tasks you logged with someone in "Who does it" and haven't handed out yet. Pick one: it becomes `T001` (with its checklist `T001.1` … and references) and **Send** opens
   - **More ▾ → + New task here** still makes a task only in Delegate (not in Tasks)
2. **📤 Send to people…** – tick people and file types. Each person gets only their tasks; a group's task goes to its **lead**
   - **Excel task sheet** (yellow boxes, Status drop-down, + / − groups, NEW blocks, a **References** column) – made through your Excel
   - **Which tasks** (top of Send to people): all open tasks, or only the ones you ticked in the list – untick any; the people below follow the tasks you keep
   - **HTML task pack** – opens in any browser (phone too); references are clickable; they press **Save reply** and send you the .txt
     - **Sort** (next to the search): as sent, by drawing number, model or tower – nothing is hidden
     - one line per item when it fits, **the full name always shows**, all items the same size (a long name wraps onto a second line; the drawing isn't repeated under it). Tick **show each drawing's model** (Send to people, under the HTML task pack) to put **only the model** next to each drawing – off by default, remembered, the Team Board follows it. A group's lead **ticks several items → Assign to** one person at once
   - **Simple Excel table**
   - **Make a transmittal for each person** (on by default) – see below
   - Saved in `exports\Delegate\<date time>`; reference copies go into its `References` folder
3. **⬆ Load replies…** (their Excel file or reply .txt) or **📋 Paste reply…** – you see every change first, then OK. Loading the same reply twice adds nothing

**🔔 Chase up…** – one polite message per person with late work, listing exactly what (code, item, how many days late, which task)
- Tick **Also work due in the next 3 days** to add what's coming up
- **Group tasks go to the group's lead** (on): the lead gets one message with the member's name on each item. Off: each member is chased directly
- **📋 Copy** (for Teams) or **✉ Email (Outlook)** – a draft to that person, you check it and press Send. **Copy all** = every message at once
- Each chase is noted in the task's **History** ("Chased up Kim (email)")

**📌 Team Board** (a shared folder for a group – the team opens one page, the Toolbox does all the filing)
- Double-click a group → **Team folder (shared)** → Browse… (a network drive, or a synced SharePoint / OneDrive folder). The board is made straight away
- In that folder:
  - `Team Board - <group>.html` – the page the team opens (Chrome / Edge): every task and item, who, due, status, references (click to open), **NEW** on what you added in the last 7 days
  - `T001 <task>\Reference` – the reference files, copied in (a `.zip` is copied as it is) · `T001 <task>\Output` – for the team's work (listed on the board)
  - `_Replies` – the team presses **Save reply** and saves the file here (Edge / Chrome ask where – pick `_Replies`)
- **Adding work later** (e.g. the team has T001–T005 and you have task 6): make it in **Tasks** as usual (notes, references, task folder) → Delegate → **📥 From Tasks…** → pick it. Because the group is busy it asks: **+ A new task** or **↳ An item under T00x**. Either way it's copied onto the board straight away – the team refreshes the page and sees it marked NEW
- **📥 N replies on team boards** (top of Delegate) – loads the replies in `_Replies` (you see every change first), then moves them to `_Replies\Loaded` and updates the board
- **📌 Update team board** appears when you changed something (status, items, dates) since the last update. Saving a task in the edit window updates it by itself
- **Team & groups** shows each group's board: **Update board** · **Open**
- Can't reach the folder (drive not connected)? It says so; nothing is lost – update later

**Groups and leads** (view **👥 Team & groups** → **+ Group**, double-click to edit)
- A group = name, **lead**, members. A task for the group goes **only to the lead**
- The lead's HTML pack has an **Assign to** box on every item (their team); in the Excel sheet the **Assignee** column is yellow with a drop-down
- When the lead's reply comes back you see who does what ("Sam assigned T001.2 to Ben"); Team and Workload count each item for that person

**References in the packs**
- 🔗 links open the web page · 📄 / 📁 **Send a copy** open the copy in `References\` next to the pack · **Link only** opens the original path · 📐 drawings and 📝 notes are listed
- A reference file that can't be found is named in a message and in the pack, but not copied

**Transmittal for each person** (Send → "Make a transmittal for each person")
- `TR-…` folder (in the Transmittal tab's folder): the **transmittal sheet**, their **task pack(s)** and their **reference copies** (`References\…`, so the pack's links work there too). Drawings in the references are listed on the sheet
- Purpose **For action**; notes name the tasks (`T001`, `TL-001`). It's in the Transmittal log, the Delegate task's history and in Tasks

**Collapse one task:** the **▾ / ▸** button in front of a task's ID folds **only that task's** items (remembered; a folded task says *N items*) – or right-click the task → **Collapse this task**. **▸ Collapse all / ▾ Expand all** (filter bar) do every task. In the **HTML task pack**, ▾ on a task folds just that task too.

**📋 Work outline** (task window, under Notes – in Tasks too, and it comes along when you delegate): what they need to adjust, e.g.
```
RCP printing with FF&E stamp
	Make sure the decorative lights are tagged and with dimension
	No clouds
FF&E printing with FF&E stamp
	Update the legend:
		Furniture seating and Beds: 62004
```
One point per line; **Tab** = one level in, **Shift+Tab** = out (or paste a list that already has 1. a. i.) – it **numbers itself** (1. / a. / i.) with a preview beside it. It goes in the **HTML task pack** (under the task, can be folded), the **Excel task sheet** (on the Guide sheet – the Tasks sheet reads the same, so replies work as before) and the **Team Board**. The list shows **📋 outline** on the task (hover = the outline, click = edit).

**Assign many at once** (Tasks view) – selecting works like My sets: **click a row** = it's highlighted (a task row = its open items), **Ctrl + click** = one more, **Shift + click** = a range; nothing is redrawn and the list doesn't move. Then **click an Assigned to cell** for a menu of people – or tick items – or a task's box = all its open items, or the box in the heading = everything shown – and the bar above the list sets **Assign to** (the people of your groups, or someone else…), **Status** and **Due** for all of them; the task's history notes it. Items are **one line each** (the full title on hover); drawings show **Tower · Typology · Model** in their own column. The **#** next to a task's ID (or right-click) **hides / shows its item numbers**.

**Views:** **Tasks** (progress, late in red) · **▦ Board** · **📅 Calendar** · **👥 Team & groups** · **📊 Workload** · **🌐 Lew's Tracker** (read-only, when linked)
- **▦ Board** – drag a card to another column to change its status (a task with items follows its items)
- **📅 Calendar** – drag to another day to change the due date (**bold** = the task, **↳** = only its items that day; with a person picked, only theirs). Every move is in the task's **History**
- Every drag shows a message with **Undo** for 6 seconds
- **📆 Week plan** – one row per person (you too), one column per day (Mon–Fri; ◀ ▶ change the week). Every open task sits on its **due day**
  - **Drag a task to another day** = the day it's planned (the due date stays; *(due Fri)* shows on it) · **drag it to another person** = they do it now (asks first; Delegate's history notes it). Your own tasks stay yours
  - **leave** (in each box) marks a day off – work on that day turns red · **double-click a task** to type its hours (the same hours as Workload)
  - A box turns **red** when it's too much: more hours than the day has, or – with no hours typed – more than 3 tasks (Options). The line on top says who has too much and **who is free that day**; **free** next to a name = half a week or more is open
  - **⚖ Spread fairly** lays each person's week over their free days, never after a due date, late work first (Undo in the toast) · **To plan** (top row) holds late work and work with no date; drop a task there to take it off the plan
  - Saved in `planner.json` (only the planned days and leave – the tasks stay in Delegate / Tasks)
- **📊 Workload** – people and hours per week (click a name to change hours, e.g. part-time); type the **hours each open task needs**; the heat-map shows green has room · amber 80–100% · red overloaded. Click a box to see its tasks. **Options ▾**: include your own tasks, hours for tasks with no estimate, weeks to show, export
- Right-click a row: status, send this task, history, duplicate, delete. **More ▾**: new task here, new group, CSV export, sent / received log, project name, copy Lew's Tracker tasks in

**🔗 Output** (right-click a task or an item → *Output…*, or click its 🔗 chip)
- What the team sent back. **Paste a link** (e.g. from ACC) · **drop files or folders** (or drag a link from the browser) · **📋 Paste files (Ctrl+V)** after Ctrl+C in Explorer · **Browse…**
- **Files stay where they are** – only their location is kept (click to open). The list shows **each folder once with its files under it**; links on their own
- Each file's name is checked against your **naming rule** (✔ / ✖ name)
- **Copy into the task folder › Output** – only if you want a copy (the task came from Tasks and has a folder)
- A **reply note** with a link or a path (`https://…`, `C:\…`, `\\server\…`) puts it in the Output by itself
- A **new file in a watched folder** (Home › Incoming) with the drawing number of an open item goes into its Output by itself – Home says *output of T001.2*
- **The team adds it themselves** – in the **HTML task pack** each line has a **🔗** button: they paste the link to their output (ACC, WeTransfer, OneDrive…) or a file path, one per line. In the **Excel task sheet** it's the yellow **Output link** column. It comes back with their **reply** and lands in that item's **🔗 Output** (shown when you load the reply)
  - Sending the file itself? They type its **name** and attach it to the email: save the file next to the reply, load the reply – the Toolbox finds it there. Not saved yet = kept as a name (*in their email / WeTransfer*)
  - The pack also shows them what you **already received** for each item
- **↩ Send back for changes…** – not right yet: back to *In progress*, your comment goes in its notes (and the Team Board), *↩ sent back* shows on it

## Coordination (📸 tab)

- **A tracker per type and round** – **▾** next to Tracker → **New MEP / ARC / STR / ID / Civil / Landscape / Facade tracker…** (or *another type*). The drop-down groups them (*MEP coordination*, *ARC coordination*…) and shows *[MEP] MEP clashes – T1 L05*
  - **Each type has its own columns:** a new MEP tracker starts with the columns your MEP trackers have (e.g. Clash ID, Responsible), an ARC one with your ARC columns (e.g. Room). Change a tracker's type, Rename, Copy as a new tracker (same type and columns), Delete from the same menu
- **The flow:**
  1. **Win+Shift+S** – snip the issue
  2. **Ctrl+V** in the tab (anywhere but a text box) – a new row: **No. · Issue snap** (the picture) and the cursor in **Description**. Click a row first to put the picture into *that* row
  3. Type the **Description** and **Location**
  4. **+ Column ▾** – Responsible, Discipline, Status, Due date, Response, Drawing / sheet, Priority, Grid / level, or **Another column…** (your own). Click ▾ on a column title to rename, move left / right, make wider / narrower or delete it
  5. **Pick what to send:** click the rows (**Ctrl+click** add / take off, **Shift+click** all in between, **Ctrl+A** all, **Esc** none)
  6. **📤 Export and send…** – *which items* (the selected · not sent yet · all), **To** (one or more, separated by ;) and **Purpose** (For coordination · For response / comment · For information · For approval · For action · your own) – **Export is off until both are filled in** – an optional **note**, and the format: **Excel** (each picture fitted and centred in its cell, your column widths, fits a landscape page – they type their response in it) or an **HTML page** (any PC; print it to PDF)
     - The file is named *Coordination – [MEP] … – to MEP consultant – date* and its header says **To / Purpose / note**
     - It's **logged straight away**: each item gets *✔ sent … to … (purpose)*, and it goes in **📜 Sent log** (when, tracker, to whom, purpose, which items, the file) and the Transmittal history. Next time *Not sent yet* is picked for you
- **Column widths:** **No.** and **Issue snap** are fixed (the picture sits in the middle of its cell); drag the right edge of any other column title to make it wider / narrower – kept for the tracker and its type. The table is as wide as its columns (nothing stretches)
- **Pictures:** click one to see it big – **scroll the mouse wheel to zoom** in / out right where the mouse is (up to 10× its real size), **drag** to move around, **double-click** to fit; the bar on top: − · zoom % · + · Fit · 100% · ✕ (keys + − 0, Esc; a click on the dark area closes it); right-click → replace with the clipboard picture, a picture file, remove, move the row up / down. **+ Picture file…** adds a saved snip (if pasting a picture doesn't work on a PC)
- **The table:** every row the same height (the picture fits), no boxes – type straight into the cell, light lines between rows and columns, long text wraps inside its column
- **Safe Edition:** no helper programs – the HTA's own engine takes the pasted picture. It's saved as a PNG in the data folder (`coord\…`); work PCs differ in what they allow, so three ways are tried: the usual one (ADODB), Windows' own image tool (WIA), then a plain byte-for-byte file (checked after saving). Only if all three are blocked is the picture kept inside the tracker's data (it's tried again each time you open the tab or export). The **Excel export then puts it in through the clipboard** (copied and pasted into its cell, fitted and centred) – no file needed. If even that is refused, the cell says *(picture in the Toolbox)* and the message lists what the PC refused; the HTML page always has the pictures

## Drawing Register

- **Correct a wrong drawing number** (e.g. the MIDP says PLN but it should be SEC):
  1. Right-click the drawing → **✎ Correct the drawing number...** (or double-click it → **✎ correct the number**)
  2. Type the right number, with or without the revision (…-30160 or …-30160-T0), and why
  3. It shows the part that changes (PLN → SEC) – click **Correct it**
  - The drawing keeps its Tower / Typology / Model, status, link and sets
  - The old number and the reason stay as a note: under the title, in **History ▾ → Drawing numbers corrected**, and in the Excel export's **NOTE** column
  - Searching the old number still finds it. A MIDP that still has the old number is read as the corrected one (not new / removed)
- **Select many rows** (like My sets / File Explorer): **click** a row = just that one · **Ctrl+click** = add / take off · **Shift+click** = every row in between · **Ctrl+A** = all shown · **Esc** = none. Selected rows are highlighted (no tick boxes). The bar in the line above the list – **Set Tower / Typology…**, **Set scope ▾**, **Status**, **Select all shown**, **Clear selection** – and the right-click menu work on all of them; the bar never covers a row
- **The list stays where you were** after you change something (scope, status, Tower / Typology, a corrected number…) – up / down and sideways
- **Scope** column – your own grouping of drawings (e.g. *Interiors, Facade, Landscape*): tick drawings → **Set scope ▾** (or right-click → **Scope ▸**) → pick one or **New scope…**. Filter it like any column; it's in the Excel export, and Folder Check › Sort into folders can sort by it
- **🔁 Renumbered drawings** (e.g. `…-PLN-INT-30170` became `…-SEC-INT-30170`):
  - **While a new MIDP loads:** the *New MIDP* window lists **Renumbered** pairs – a drawing that left the MIDP and a new one that is clearly the same drawing. It checks: same sequence (30170), same title, same place in the MIDP (same neighbours), only 1–2 parts of the number changed, same revision
  - **Sure** (same sequence + same title, one match) is ticked for you · **Likely** is not ticked – you decide · **Which one?** when two could match – pick one, it never guesses
  - A ticked pair is **a new number for the same drawing**, not removed + new: **My sets** swap to the new number; Tower / Typology / Model, status, link and notes move across; the old number stays as a note (like *Correct the drawing number*), and files with the old number are still found
  - **For a MIDP already loaded:** **Removed from the MIDP** → **🔁 Find renumbered drawings…** – same check, nothing changes until you press **Renumber**
- **Edit any drawing:** double-click it (or **+ set ▾** in an empty cell, or tick rows → **Set Tower / Typology...**). The window has **drop-downs**:
  - **🧱 From the model list** (the tab it opens on): every model with its **Tower · Typology**, from your models table (Setup › Models) and the models already on drawings. Search it, **click one row = Model + Tower + Typology set together** (double-click = set and save). A model on two typologies is two rows. A row that clashes with the list is marked ⚠ and can't be picked
  - **⤢** (top right) makes the window big (again = back to normal), or **drag the bottom-right corner**. The size is remembered. Full model numbers always show; long descriptions wrap
  - **Tower · Typology · Model** tab – the drop-downs:
  - **Model first:** pick a model and its **Tower + Typology fill in**. A model with several typologies shows **"which one is this drawing?"** – pick it
  - Or **Tower** → **Typology** (that tower's typologies, with their model, first) → **Model** (the one that goes with them first, then all models with their Tower · Typology)
  - **New...** in any box lets you type a new value
  - A **second, different model for a Tower + Typology** that already has one is **flagged in red and Save is off**. One model on several typologies is fine (a note tells you when it gets one more)
  - Several drawings at once: each box starts on *(leave as it is)*
- **🧱 Model list** (button in the **Models** view, or **Setup › Models › Open the model list**) – your model list in its own columns, the same as your Excel
  - **Import from Excel...** – every column and the sheet name are kept (Tower, Typology, Sheet location, Model number, Scope, Classification, Model type, path…). The **path** column makes the model clickable. Rows with Tower **-** are general models (federated, shared, tier models): their Typology text is kept as their description
  - **Click a cell** to change it (Enter or click away = saved). **+ Add row** for a new model. Tick rows → **Delete ticked**
  - **⚠** marks a Tower + Typology with two models, or a row listed twice
  - **Export to Excel** – the same sheet name and columns, **with your new rows in it** (Exports folder)
  - **Import the file again** later: the rows you added in the Toolbox (tagged ADDED) and the file doesn't have yet are kept. Rows that came from the file take the file's values again – export first if you changed them here
  - A new model typed in the edit window joins the list too
  - **Importing a generated drawing list** (Setup › Import an existing drawing list) checks each row's Tower / Typology / Model against the model list. Anything different opens in a window – the drawing, what the file says, what the list says, and the fix:
    - **Use the model list** – the ones it can fix take the list's values
    - **Keep the file's values** – they stay as imported, flagged **⚠ NOT AS MODEL LIST** (count on top; type `mismatch` in the Note filter) until you fix them
    - **Export these (CSV)** – to send back to whoever made the list
  - **The model list is the main reference:** a drawing with a model takes that model's **Tower + Typology from the list** – when you save it, when you change or import the list, and when the project opens (a toast says how many were lined up). A model with several typologies keeps the drawing's own pair if it's one of them; a pair that isn't in the list shows **⚠ CONFLICT**
- **List lookup:** each drawing row has **✎ Edit** (or double-click) – the same window; the register and the lookup row both update
- **⚠ CONFLICT** in the Note column (and a count on top) = a Tower + Typology that has two different models. Type `conflict` in the Note filter to list them, double-click to fix
- **Search and the column filters** hide / show rows as you type – the list doesn't redraw

One list of every drawing in a project, kept up to date from the MIDP. One register per project (**Project ▾**: new, rename, remove).

**First time for a project (about 2 minutes)**
1. **+ Make a project**, then **⚙ Setup**:
   - **Tower is part no. …** of the drawing number (e.g. `3` for `PRJ-ABC-T1-…`), or 0
   - **Models table → Import from Excel…** (a sheet with Tower, Typology, Model number headings), or type `Tower | Typology | Model` lines
   - **Import an existing drawing list…** (e.g. your last generated list or base data) – these count as checked
   - **Typology rules** (optional): `Unit Type {n} BR - Type {x} => {n}BR{x}`
2. **📥 Load new MIDP…** – the first time it asks which sheet has the drawings, then remembers it

**Every new MIDP**
- **📥 Load new MIDP…** → you see ➕ new, ✖ removed, ✎ title changed, ↩ back, then **Save to the register**
- New drawings get a **Tower / Typology guess** (orange) from:
  1. a known drawing with the most similar title
  2. your typology rules
  3. a section whose drawings have no typology (`-`)
- **Model** comes from the models table (Tower + Typology)
- **To check**: tick rows (click, Shift+click) → **✔ Accept the guesses** or **Set Tower / Typology…**; double-click a row to edit one; right-click for more
- **Not for a typology ( - )** for general drawings

**Views:** In the MIDP · Changes in the last MIDP · To check · Removed from the MIDP · Everything
- **Filter:** Section ▾, Tower ▾, Typology ▾ – tick one or more; type in the box to narrow the list (e.g. `enlarged` → **Tick all shown**). The search box looks in number, title and section. **✕ Clear filters**. Export follows the filters
- **Column widths:** drag the edge of a heading (all but Drawing) – also in the heading that stays on top when you scroll down; double-click the edge = back to normal. Remembered on this PC
- **☷ Filter columns** (button in the filter bar) – opens a panel with a box per column (Drawing, Rev, Title, Section, Tower, Typology, Model, Note / Status). It sits above the list, so it never moves while you scroll. Type words: all must be there; `-word` leaves out. E.g. Section `residential` + Title `enlarged` = Residential Enlarged only; Title `enlarged -kitchen`. Esc empties a box; **Clear these** empties all. The button shows how many columns are filtered; a filtered heading has a dot. **Click a column name** in the list (also in the heading on top when scrolled) to filter that column
- **☆ Saved filters ▾** – **Save the filter you have now…** (name it, e.g. *Residential Enlarged*): the column boxes, the search and the Section / Tower / Typology ticks together, saved with the project. Pick it from the list next time – one click. **✕ Clear filters** clears them all
- **Export ▾:** Excel with Number, Description, Tower, Typology, Model (like the generated list), or with revision / section / status; copy the MIDP changes for email / Teams
- **History ▾:** every MIDP loaded, with its changes
- **📋 Status** view – where every sheet is: **Not started · In progress · Checked · Issued**, with counts, a progress bar and **% issued** (click a count to see only those)
  - **Issued** comes by itself from the Transmittal log (the last rev, TR number and date). Set the others: click the status, or tick rows → **Set status ▾**. A status you set after the last issue wins (e.g. being revised again)
- **📋 List lookup** – someone gives you a list of drawings (or you make one): get Tower, Typology and Model for each, then send it for checking
  1. Paste the list (one drawing per line; a description after a Tab, two spaces, `;` or `|` – optional), or **📁 From My set ▾** (a set's drawings, in its order – filled in at once), or **Load from Excel / CSV…** (the drawing-number column is found by itself, the next text column is the description)
  2. **▶ Fill in Tower / Typology / Model** – drawings in the register take its values (a revision on the number is ignored); others are **guessed from the description** (orange, "guess: like …") the same way as new MIDP drawings; unknown with no description = *not found*
  3. The **Model is clickable** (opens the .rvt or the ACC link). The list is kept until you Clear it
  - **Change many rows at once:** tick them – click a row, **shift-click** another for the rows in between, or the box at the top for all – then **✎ Edit N ticked**: one window sets the Model (or Tower / Typology) for all of them, saved in the register. *untick* clears the ticks
  4. **☑ Task checklist** (next to Make a set) – a new task in Tasks whose checklist is the list, in its order: drawings of the MIDP are linked to their drawing; other lines stay as plain text. Tasks opens it to set the date and who
  5. **Export ▾**: **Excel for checking** – model as a hyperlink, guesses in blue, yellow **Checked** (Yes / No / Query) and **Comments** columns, frozen heading, prints landscape · **HTML page** (opens anywhere, clickable models, a tick box per drawing) · copy as text
     - **⚙ Choose columns…** (in Export ▾): tick the columns – No. · Drawing number · **Drawing number + revision** (e.g. `…-50000-T0`: your list's revision, else the MIDP's) · **Rev** · Rev (MIDP) · Description · Section · Tower · Typology · Model · Model path · Checked · Comments – put them in order with ▲ ▼, and **keep columns in view** when scrolling sideways in Excel (e.g. *up to Description* freezes the drawing and the description). Saved with the project; Excel, the HTML page and Copy as text all use it. *Back to normal* resets
  6. **Rev · MIDP** column – your list's revision against the MIDP: `= P02` same · **`P01 ≠ P02`** different (and *N revision(s) differ from the MIDP* on top) · `P01 · –` the MIDP has none. The revision can be on the number (`…-P01`) or in its own column
  6. **Models in the list** – paste model names (with or without a version, e.g. `T1-2BRB-Unit Model.0003`): Tower, Typology and the **clickable model** are filled in
  7. **📁 Make a set** – everything found (and every drawing of the pasted models) becomes a **My set**
- **Model links from your drawing list** (⚙ Setup → **Import an existing drawing list (with Tower / Typology)…**): add a **Path** column at the end of the list (DRAWING NUMBER · DESCRIPTION · TOWER · TYPOLOGY · MODEL · **Path**) with the model's ACC link. It's found by itself (**Path / link (ACC)** box); the preview says how many rows have one. After the import every drawing's **Model is clickable** – in the register and in the List lookup – and opens the model in ACC. Rows with no path just stay plain text
- **Model paths from your models list** (⚙ Setup → Models table → **Import from Excel…**): put the model's location in a column at the end (heading like **Path**, Link, URL, Location or ACC) – it's picked by itself (check it in the **Path / link (ACC)** box) and shown in the preview
  - A **web link** (`https://acc.autodesk.com/…`) opens the model in ACC
  - An **ACC folder path** (`Project Files/03 WIP/ARC/T1-2BRB-Unit Model.rvt`, with or without the company / project name in front) opens the file through the **ACC Desktop Connector**: set **ACC on this PC** once (Browse… to e.g. `C:\Users\you\DC\ACCDocs\<company>`). Not found → the lookup says *ACC path not found here*
  - A cell that is an Excel **hyperlink** (shows text, links somewhere) – the link behind it is used
  - Importing again keeps the old link of a model that has no path in the new list. The **List lookup** updates its links straight away
- **Model links** (⚙ Setup): in the models table add a 4th part – `T1 | 1BRA | T1-1BRA-Unit Model | M:\Models\T1-1BRA-Unit Model.rvt` (or the ACC / BIM 360 link). Or set a **Models folder**: a model with no link opens the .rvt / .nwd there whose name contains the model's name (backups like `.0001.rvt` are skipped). The Model column in the register is then clickable too
- **📁 My sets** – your own groups of drawings, for when the MIDP doesn't group them the way you need (e.g. *Serviced units*, *Print set for the client*). Set one up once:
  1. **+ New set**, give it a name
  2. Left = the MIDP (narrow it with the Section / Tower / Typology filters and the search box above). Right = your set
  3. **Drag** drawings from left to right (select several with **Ctrl** / **Shift** + click), or double-click, or **Add →** / **All shown →**. Drag back (or **← Remove**) to take them out
     - The left list **stays as it was** while you add: drawings already in the set stay in place, dimmed with *✓ in the set*, and the scroll doesn't jump
     - **Order: as the MIDP** (the default) – however you add them, the set is always in the MIDP's order · **☐ Only the ones not in the set yet** (left) shows just what is still missing
     - **Order: mine** – the order you drop them in: drop on a drawing in the set = before that one; drag inside the set = reorder (dragging inside switches to *mine*)
  4. **☑ Task checklist** – a new task in Tasks whose checklist is the set, one item per drawing in the set's order (each linked to its drawing)
  5. **📋 List lookup** – Tower, Typology and Model for every drawing of the set (the List lookup, filled in at once)
  - **Live lists – a set is linked, not copied.** A task made from a set (☑ Task checklist, or Tasks → 📘 From the MIDP… → My set) **follows it**, in Tasks and in Delegate (when you delegate it):
    - add a drawing to the set → a **NEW** item appears in the task (and in Delegate, with the next item number)
    - take one out → its item is **flagged "removed"** (struck through) – never deleted, it doesn't keep the task open, and it isn't sent in task packs or Excel sheets
    - the task window says *Follows My set …  · +1 new · 1 removed* – **Accept the changes** (clears NEW, takes out the removed items) · **Stop following** (keeps the items as they are) · **Show list changes** (off = no marks, removed items hidden; also in Delegate's filter bar). Delegate: right-click the task for the same
    - each item keeps its own status, who and notes when the set changes; the task's history notes every change
    - **Used in:** under the set's name in My sets – the tasks and checks that use it
  - **Saved filters ▾ → Show only a list:** pick a set (or **My list** from Typology → model) and every view shows only those drawings – the button shows its name; **✕ Clear** or *Show every drawing again* turns it off
  - Saved with the project. A drawing later removed from the MIDP shows struck through in the set
  - Use it: Tasks → a task → **📘 From the MIDP…** → **My set** – and **↻ Update from the MIDP** follows the set when you change it
- **Online link** – double-click a drawing → **Online link** (ACC / SharePoint / BIM 360). It shows as **🔗 link** in the list; drawing references in Tasks / Delegate then open it, and summaries, packs and emails include it
- **Folder Check** looks drawings up here (Contents & checklist: Checklist ▾ → Drawing Register)
- Nothing about a project is written into the program – each project lives in `register\` in your data folder

**🧱 Models** (a view next to My sets)
- A card per model: its drawings' **% issued**, a bar of not started · in progress · checked · issued, and the counts
- The model name opens it (ACC link / file) with a click; *(no link)* means add its Path in Setup → Models
- **Show the N drawings** – each with its status · **📁 Make a set** – the model's drawings become a My set (to print, check or issue)
- **No model yet** – drawings without a tower / typology match · the search box finds a model, tower or typology
- **🔍 Typology → model** (top of the view): type a typology, or paste a list (one per line, or with commas) → the **model of each, per tower**, with its link (click to open) and how many drawings use it
  - **All towers** / one tower · case, spaces and dashes don't matter (`1bra` = `1BR-A`) · part of a name shows the **close matches** (marked) · a typology with no model says so
  - **Copy (for Excel)** = Typology · Tower · Model in columns · what you typed is kept with the project · it reads Setup → Models and the drawings that already have a model
  - **Ctrl+K** finds a model by its typology too – Enter opens this lookup with it
  - **My list** (right of the results): **drag results into it – they stay in the order you drop them** · drop on an item = before it · drag inside = reorder · drag back left (or ✕) = out · double-click a result = add to the end. A new search keeps the list, so you can collect from several searches
  - **☑ Task checklist** – a new task in Tasks whose checklist is the list, in your order (each item linked to its model); Tasks opens it to set the date and who · **📁 Save as a set** – the models' drawings, model by model in your order · **Copy** (for Excel) · **Clear**

**📈 S-curve** (a view next to Models) – drawings issued over time against the plan
- **Start**, **Finish** (dd/mm/yyyy) and **Drawings** (empty = all the MIDP's drawings); **Plan shape**: *Standard S* (slow start, fast middle, slow end) or *Straight line*. Saved with the project
- **Actual** (orange line) comes from your **Transmittal log**: each MIDP drawing counts once, on the day of the first transmittal it was in. **Plan** is the dashed line. A *today* marker shows where you are
- Under the chart: **Issued so far** (e.g. 6 of 20, 30%) · **Planned by today** · **Ahead of / Behind plan** in drawings and percentage points · **Pace** over the last 4 weeks, and the date you'd finish at that pace
- No finish date yet? It still draws your actual progress and asks for the date
- **Export (CSV)** – week by week, planned and issued, to make your own chart in Excel

## 🏢 Building (2026.12.112)

- **What it's for:** quick answers in a meeting. Open **Building** and type: `805`, `what units are on level 8`, `2BRA tower 2`, `how many 2 bed`, a drawing number or a word from your notes
- **No answer?** The toolbox never guesses: it offers to save the question as a task ("Find out: ...")
- **Set up, once per project:**
  1. One line per group of levels that are the same: Levels `1-10, 12`, Units `2BRA, 1BRA x4, 2BRA` (typed in the order of the unit numbers). `#8` lets the numbers go on from 08. Levels can also be `B2-B1, G, M, P1-P3, R`
  2. Drawings and model for whole levels
  3. Drawings, model, area and a note for each unit type, for this building only. The drawings and the model come from the Drawing Register by themselves (same Tower and Typology, read live, 2026.12.113); take one off with x or add another by hand. Units are picked from cards that open under the Units box (2026.12.114), or typed; the spelling follows the register. A unit the register does not know is pointed out
- **Buildings** menu: new, copy (levels and units only, because drawings belong to one building), delete
- **Edge version:** real 3D (click a level, then a unit; drag to turn; Evening; Present). **Flat** is the light view for a slow PC and the one the HTA uses. The rooms are drawn from the number of bedrooms, they are not your plans
- A drawing opens its Drawing Passport. Model names are only shown, models are never opened
- Data: `building.json` in the data folder, one set of buildings per project of the Drawing Register

## 📓 Notebook (2026.12.111)
- New tab `tabs/notebook.html`, thinking part `core/lt-notebook.js`, data `notebook.json` (pictures in `snips\nb-<notebook>\`)
- **Smart numbering:** type `1.`, `A.`, `(a)` or `II.` at the start of a row and the whole level follows; a number that fits another level moves the row there. Ready styles: `I. i. a. 1.` (start), `1. 1.1 1.1.1`, `1. a. i.`, `A. 1. a. i.`, `I. A. 1. a.`
- **Keys:** Enter = next row (empty row = one level up), Tab / Shift+Tab = level, Alt+arrows = move with everything under it, Ctrl+B / Ctrl+I, Ctrl+Z / Ctrl+Y
- **Paste** many lines: their numbers, bullets and tick boxes give the levels
- Sketch, snip / picture, link, **Make a task** (rows under it = checklist)
- **Copy for email** (titles bold, items not; sketches and pictures inside), Copy as text, Print / save as PDF
- **Meetings** are in its side menu; Tasks still keeps them and makes the tasks (its page shows the meeting screen beside the menu)

## ☀ Morning brief + suggestions (2026.12.110)
- **Home > Morning brief** (`tabs/parts/brief.html`, brain `core/lt-brief.js`): up to 5 things to do first with the reason, who to chase (late work, transmittals for comment / approval / action with no reply after 7 days), files changed in the watched folders, what's coming up
- It also spots: work that came back and needs checking, a transmittal answered C or D, a new file for a drawing in one of your open tasks, an Issue Day left half way
- **Suggestions** (`LT.guess`, `LT.suggestUnder`): "Usually ..." under a box when at least 3 earlier cases look like this one and 70% of them had the same answer. Never fills in by itself. Only your own data on this PC; on / off at the bottom of the brief

## 🚀 Issue Day (2026.12.109)
- Tab **Issue Day** (`tabs/issue.html`, settings `issue.json`): pick the folder to issue and where it goes, then six steps
  1. **Check** against the Drawing Register, the last transmittals and one of My sets (changes nothing)
  2. **Names** → the drawing number from the register (or the naming rule)
  3. **Old revisions** → `_Superseded`
  4. **Copy** to the issue folder (a new folder with today's date if you like)
  5. **Transmittal** → opens the Issue wizard with these files; Issue Day sees when it's made
  6. **Tasks** about these drawings → Done
- Plan first, nothing overwritten, ACC warning, Undo per step (File History too). A transmittal can't be undone, only the other steps

## 🛂 Drawing Passport (2026.12.108)
- Tab **Drawing Passport** (`tabs/passport.html`, brain `core/lt-passport.js`). Only reads, changes nothing
- One page per drawing: latest revision, who has it now, stamps for every time it was sent, revisions (MIDP / files / sent / reply), files, your tasks and the team's, meeting lines, and its story by date
- Files come from the folders you watch (already known) and, when you click, from the folders in Find + your own (`passport.json`); Stop works any time
- Opens from Ctrl+K (pick a drawing) too

## 🧹 Clean-up (2026.12.107)
- **Folder Check:** one bar with 5 checks (Quick, Full, Review, Contents, What changed) + a **Tools** button (Sort & copy, Names, Replace by file type, Superseded)
- **What changed** = the old Compare. Full check > Actions opens it with both submissions filled in
- **Delegate > People > Hours per week** = the old Workload (same data, `workload.json`)
- Removed: `parts/groups.html`, `parts/revisions.html` (retired since 9 Dec; Sort & copy, Contents and Full check do their jobs), unused functions, `LewsToolbox-Core.html` from the zip (kept in `tools/core-web`)
- What's new texts moved to `core/lt-news.js`, loaded only by the main window: every tab loads about a third less shared code

## ↶ File History (2026.12.106)
- **Tab File History** (Files group): every run of every tool that copied, moved or renamed files. Click a run to see its files, search a file name, Export CSV
- **Undo** on each run: every file is checked first. Changed since then, or the old place is taken = left alone and listed. Copies go to the Recycle Bin, never the originals
- Runs that **replaced** files (Sort & copy, Replace) are undone in their own tool; the button takes you there
- **New Undo:** Check (fix names, Collect, move old revisions) and Project Folders (only empty folders are removed)
- **Folder Groups** asks first when the target is an ACC folder (this was missing)
- Kept in `file-history.json`: the latest 80 runs

## 🏗 Live yard: projects, waiting on, train, focus (2026.12.105)
- **Projects:** a building site left of the yard. One tower per project (up to 5, the busiest first); finished tasks = finished floors, open tasks = steel frame. The sign shows % done, what is left and what is late. Click a tower = only its tasks
- **Inside:** the roof lifts off. One shelf per person you are waiting on, one box per task (up to 6 drawn). Click a shelf = those tasks
- **Deadline train:** a wagon for each task due in the next 7 days (up to 8; red = late, orange = today). Passes by itself, or Extras > Deadline train
- **Focus timer:** 25 minutes on one task (checklist > Focus, or Extras). Pause, stop, 5 minute break. It never changes the task
- **Crew tips:** people on site say what is late, due today or stuck. Extras switches them off
- **Fly the drone:** Games menu. Arrows / WASD, Space = up, C = down
- **Lighter:** plain colours are baked into the shapes, so there is about 40% less to draw

## ✨ The big Live yard upgrade (2026.12.104)

- **Drag a truck** to *To do*, *Waiting*, *Doing* (the docks) or *Done* (History) = new status. Edge version only; Esc cancels
- **Screens:** over each dock (task, checklist count, days left), at the gate (trucks waiting outside, free docks), on the office roof (time, late, the next 7 days, done today)
- **Boxes next to a docked truck** = lines still open on its checklist (8 at most). Tick a line and a box goes into the trailer. Late trucks have a red beacon. A task that gets Done gives fireworks
- **Extras (✨ or E):** Morning round, My week (W), Replay my week (from each task's own history), Save a photo (PNG in Downloads), sound (off by default), winter lights, light (theme / real time / day / sunset / night) and weather (my tasks / sun / rain / snow / fog)
- **Games (🎮 or G):** Walk the yard, Forklift rush, Park the truck, Stack it! Tasks are never touched
- **Ride** = camera right behind a truck
- Slow PC: the picture gets simpler by itself; *Simple view* still turns shadows off

## 🏗 A busier Live yard, add tasks there, and a small game (2026.12.103)
- **➕ Add a task in the yard** (button, or the **N** key): what, due date, project, high priority, start now. Saved by Tasks with its own rules (code, history, "looks like..." question for doubles). The truck then drives in from the tunnel. Edge version only; the yard opened from the HTA stays read-only
- **🎮 Stack it!** (button, or the **G** key): drop the crane's container on the stack. Click or Space = drop, Esc = back. The best score is kept in the browser; it never touches your tasks
- **Roof:** full solar system (80 panels on rails, cable duct, inverters, battery) instead of the loose skylights
- **Right side:** 12 m opening, conveyor, robot arm that stacks 3 boxes on a forklift, forklifts drive in and out, site engineer in a white helmet
- **Left side:** loading crane that moves containers off and on a trailer; the big container crane works too
- **Roads:** stop light + zebra crossing, traffic enforcers, flyover (tunnel to tunnel), two U-ramps to the highway, a town street. Cars change roads and never overlap
- **People:** new models with knees, elbows, hair, vests and helmets, 67 in all
- New camera views: **Stacking** and **Crane**. Slow PC? Use **Simple view** under the task list

## 🖼 A small poster (2026.12.101, words changed in 2026.12.102)
- Live yard: a small poster on the warehouse wall right of Dock 4, only noticed when you zoom in

## 🚇 Tunnels and a warehouse entry (2026.12.100)
- Live yard: the roads end in tunnels, the gate stands on its own entry road (IN / OUT, two barriers), new tasks drive in from the tunnel and trucks that leave the yard drive out through OUT

## 🚚 Trucks always play your changes (2026.12.99)
- "While you were away" works with the Windows animation effects off (trucks used to jump), shows changes that don't drive (To do / Waiting, ticks) with a blue label on the truck, and runs at the right speed on slow PCs
- **Edge, red "Couldn't save" bar:** a refused file name no longer holds up the saves behind it. That file is left out and named, later steps that need it are left out too (so an original is never deleted without its copy), and the bar has **Skip this one**

## ⚡ New layouts: Now, Meetings in rows, Delegate by person (2026.12.98)
- **Tasks > Now** (`core\lt-nowview.js`): the task you're on, the week bar (6 or more tasks on a day = too many), and the lanes Next up / Doing / Waiting on others. Drag a card to a lane or a day, click a day to see only that day, right-click for more
- **Meetings** (`core\lt-meetrows.js`): 1 Take notes (one note = one row; snip, photo, link on the row; tidy-up offer) and 2 Sort after the meeting (tasks / decisions / notes, then Make tasks). The notes are still plain lines, so the old text layout (More) opens the same notes. "By Fri" is saved as the real date
- **Delegate > People** (`core\lt-people.js`): To hand out on the left, a row per person, Ready to send at the bottom. Send makes the files and opens the folder, as before
- `core\lt-cards.js` = the shared card look, dragging and movement. Movement plays only when a page opens, and not at all with the Smooth setting or when Windows is set to reduce motion
- Tasks opens once on Now after the update, then wherever you left it. Delegate and Meetings remember the layout you chose

## 🚚 Change tasks from the yard, History lot, Folder Check reset + dates (2026.12.97)
- **Live yard:** click a truck for To do / Doing / Waiting / Done, tick checklist lines, or use the button on the task's row (Edge version). Tasks does the change, by its own rules
- **While you were away:** changes made in another tab are played one truck at a time when you come back, with a list. Skip any time; ⏪ shows the list again
- **History lot:** the latest 15 done tasks park beside the warehouse with a small paper tag. Done trucks no longer drive on the road
- **Folder Check › Reset:** open the view again / take out folders that are gone / start fresh. Saved set-ups stay, your files are never touched. In Edge, a view that didn't open is put back by itself
- **Contents › Dates:** every file with Modified (and Created, in the HTA), newest first, in day groups; also in the Excel / CSV export. Edge can't read Created
- **Delegate:** cards fit the window; what has no room for a column goes to a small line under the name

## 🛡 Safe with two windows open (2026.12.96)
- Edge and the HTA can both change Tasks and Delegate: before each save the file is looked at again and both windows' changes are kept
- The same part of the same task changed in both, or deleted in one and changed in the other: it asks, showing both
- Changes from the other window show by themselves after a few seconds (not while you type or have a form open)
- A damaged file: a clear message + the newest good copy with its date; the damaged file is kept as `<name>.damaged-<date>`
- Settings > Backups > **Go back to an earlier save**: Tasks and Delegate together (folder `Saves`: one copy per minute with changes, the newest 5, plus one an hour for 8 hours)
- Not covered: somebody deleting the data folder itself (the backups are inside it)

## 🚚 Live yard: click a truck (2026.12.95)
- Idea from a dashboard video Lew found – built from scratch here (no outside code, no brands)
- Click a truck in the 3D yard (raycast `hitTruck`), also while it drives or backs in → blue corner frame + pulsing ring ride along with it (`FR`), card `#card` (code, name, status steps, who, due, stuck days, spot, live speed from its movement, truck brand), Follow, **Open in Tasks** (Edge tab only: `parent.yardOpen` → `LTMain.send("tracker","show-task",code)`), Esc closes
- Trailer sides are painted per task (`livery()`: brand + task code + name)
- Docks board `#docks`: Dock 1–4, Backing up / Loading / free; click = pick that truck
- **Clipboard card (Lew's mock-ups, .95):** the card is a paper checklist on a clipboard – stamp (status / LATE / DONE), working on it, due, started, stuck days; one line per subtask (tick, crossed out when done, who + date, late dates red); small grey drawing details (number · tower · typology · model) **only for items on the Drawing Register** (`LT.yardSubs` uses `LT.dwgInfo`); "N of M done" bar; ⤢ = full screen sheet (`setBig`, dimmed yard), Esc = back, Esc = close. Handwriting = Windows' Segoe Print
- **Warehouse look B:** dark orange walls, charcoal roof + trim, sign LEW'S WAREHOUSE, roof LEW'S
- **Hero truck:** one random task per session gets the original "Lew's Legend" show truck (deep red cab, gold stripes, roof light bar, tall stacks, dark trailer with gold text). Lew asked for Optimus Prime – not copied (someone else's character); this is an own design
- Feed now has `code`, `status`, `started`, `subs`. Test t145 (real mouse click on a moving truck)

## 🗒 Meeting notebook + 📅 calendar on every date box (2026.12.94)
- **Tasks › Meetings:** ✎ on a line opens its notebook (under the line): jot box (Enter adds; a web address or file path becomes a link), 📷 Paste snip / Latest screenshot / Picture file, links open with one click
- Each line can be marked **⏳ Review → task** or **Keep as note**; badges on the line show 📝 notes, 📷 snips, 🔗 links
- **🗒 Notebook** button (shows "N to review"): every kept line from all meetings, filters To review / Not decided / Kept as notes / Made tasks / All + find box; Make task, Keep as note, Attach…, Open the meeting
- Make task / Attach carry the line's notes (task notes), links (references) and snips (task snips)
- Data: `meeting.items[lineKey] = {line, at, n:[notes], l:[links], s:[snips], rv}`
- **Calendar on every date box (core):** `LT.isDateBox` picks boxes by `data-date`, a dd/mm/yyyy or YYYY-MM-DD hint, ids ending Date/Due/Start/End, `sD/iD/dt` classes; `data-nodate` opts out. Reads dd/mm/yyyy, YYYY-MM-DD, "25 Dec 2026", "Fri 25 Dec"; writes back in the box's own format and fires change. Opens on click or Tab; Today / Tomorrow / Friday / +1 week / Clear, « » = a year
- Test t148

## ✨ Map inside Tasks + 🚚 Live yard upgrade (2026.12.93)
- **Map:** moved from the side menu into Tasks – `tabs/map.html` → `tabs/parts/map.html`; Tasks header button `#bMap` (✨ Map ⇄ ☰ List, Esc goes back), pane `#mapPane` / `#mapFr`
  - The Map reads Tasks' own data in memory (`window.mapHost` in tracker: `data`, `setStatus`, `open`, `close`) – no file read; every Tasks `save()` refreshes an open Map (`mapPush`)
  - Old links to the "map" tab (search, last tab) open Tasks with the Map (`MOVED.map` in the shell)
- **Live yard (`yard/yard.html`):**
  - Fills the window; compact header; ⤢ Expand = the yard only (Esc / F); ☰ shows / hides the task list (remembered); in Edge, Expand also hides the tab's bar (`yardFull`)
  - Camera views (top left): Overview, **Docks** (the warehouse up close), Gate, Highway, Follow (the picked task's truck), Tour; drag = turn + tilt, right-drag = slide, wheel = zoom
  - Bigger warehouse (26 × 18 m, 8 m high) + office, roof units, skylights, sign; trucks with glass, grille, lights, mirrors, fuel tanks, stacks, dual wheels that turn
  - Other traffic: 25 cars / vans / buses on their own lanes, 20 walkers on the pavements, 3 forklifts, 5 workers – each lane keeps a safe gap (`drive()`), so nothing bumps; the task trucks keep the tested traffic rules
  - Around the yard: fence, trees, containers + crane, staff car park, racks + pallets, water tower, highway, town (windows lit at night), wind turbines
  - Small parts are merged into one mesh per colour (`kit()`) → about 500 draw calls a frame; Simple view still there for slow PCs
  - **Google Fonts link removed** (it was an internet request since .87) – uses Segoe UI
- Tests: t146 (Map in Tasks), t145 (yard page asks the internet for nothing), test-spike "Live yard (.93)"

## 🔷 New Toolbox icon (2026.12.92)
- `LewsToolbox.ico` redrawn: white / light-blue BIM cube on a navy rounded tile (was a pixel toolbox)
- 6 sizes inside (16, 24, 32, 48, 64, 256 px); the grid on the cube's top only from 48 px up, so the small sizes stay sharp
- Made by `tools/make_icon.py` (Pillow) – run it with the path of the `.ico` to write
- The HTA copies the new icon to `C:\Users\Public\Documents\LewsToolbox\` by itself (the file size changed); `build.js` puts it into the Edge version
- Windows keeps old icons in a cache: Unpin + pin again, or sign out / in
- Test: t66 checks the icon has every size

## 🖼 Toolbox icon in the Edge version (2026.12.91)
- `LewsToolbox-Web.html` carries the toolbox icon (the PNG pictures inside `LewsToolbox.ico`, 16–256 px, as `<link rel="icon">` data addresses – nothing downloaded); `build.js` adds them
- Why: once the window is open, Edge shows the **page's** icon on the window / taskbar button – the page had none, so it showed Edge's
- **Own window** (`--app`) shows the Toolbox icon; **Edge tab** joins Edge's button and keeps Edge's icon
- After updating: close the Edge toolbox windows, Unpin the old button, pin the shortcut again; still old? sign out / in (Windows icon cache)
- Test: test-spike "Edge page icon"

## 📌 Pin the Edge version (2026.12.90)
- Settings › Pin to the taskbar / Start › **C. Pin the Edge version**: shortcut location filled in (`"…\msedge.exe" --app="file:///…/LewsToolbox-Web.html"` = own window, or `"…\msedge.exe" "…\LewsToolbox-Web.html"` = Edge tab), name and icon – all with **Copy**
- Edge's ··· › More tools › Pin to taskbar is greyed out for a file on the PC (it only pins websites) – that's why
- The HTA checks where Edge is (Program Files (x86) or Program Files); the Edge version can't look, so it says what to change if Windows can't find it
- The HTA shortcut name has a Copy button too. Test t66

## ⚙ HTA engine for the Edge version (2026.12.89)
- **Idea:** `LewsToolbox-Web.html` in Edge = your screen; `LewsToolbox.hta` open in the background = the engine for the 3 jobs a browser can't do
- **Set up (once):**
  1. Open `LewsToolbox.hta` → **Settings › HTA engine** → tick **Let the Edge version ask this HTA to open files** (Ask me first stays ticked)
  2. Open `LewsToolbox-Web.html` in Edge with **the same data folder** as the HTA
  3. Bottom-left in Edge: **⚙ HTA engine on** (green)
- **Use:** open a drawing / show in folder / email in Edge → "Sent to the HTA" → the HTA flashes in the taskbar → **OK** → done; Edge shows "✔ HTA: opened"
- **Jobs:** open a file (pdf, dwg, dxf, dwf, dgn, rvt, rfa, nwd, nwc, ifc, skp, Office, csv, txt, msg, pictures, zip) or folder · show in Explorer · Outlook draft (never sent)
- **Never:** programs, scripts (.exe .bat .cmd .js .vbs .hta .ps1 .lnk .msi …), web links, command lines, files that don't exist, tickets older than 2 minutes
- **How it works:** Edge writes `engine\requests\<id>.json` in the data folder → the HTA (every 2 s, only when switched on) reads + deletes it, checks it, asks, does it with the same calls it always uses, answers in `engine\done\<id>.json`, logs `exports\engine-log.csv`. `engine\alive.json` = the engine is on (Edge treats it as off after 15 s). Backups skip `engine`
- HTA not open / switched off / no answer in 1 minute → Edge copies the path, as before
- Tests t147 (HTA) + test-spike "HTA engine" (Edge)

## ✨ Map + meeting notes (2026.12.88)
- **Map** tab (after Tasks): a star map of your tasks – you in the middle, one planet per project, **Personal** planet for tasks with the project "Personal", a **Meetings** planet (dashed lines to the tasks made from / attached to each meeting), a **Delegated** planet (waiting on others)
  - Planet ring = % done · star colour = To do / Doing / Waiting / Late / Done · small number = open checklist items · ⏳ = no change for 5+ days (Settings value `stuckDays`)
  - Drag to move, mouse wheel / + − to zoom, ◉ or Home = fit · **All / Work / Personal** · ✔ Done shows done tasks · ❚❚ motion off · 🌌 night-sky look on/off · Find box lights up matches (Enter = go)
  - Click a planet → zooms in, cards Open / Doing / Late / Done / Checklist, click a card for its list · click a star → task card: status buttons (Tasks does the change, same rules), attached meeting notes, **Open in Tasks**
  - Bottom strip: Open · Due in 7 days · Late · Done this week (click = light them up)
  - Plain canvas, works in the HTA (IE11) and in Edge; writes nothing itself (only if Tasks isn't open, a status change saves `tracker.json` like Tasks does)
- **Tasks › Meetings:** **Attendees** + **Notes by** (minutes from someone else) + **Personal** tick; lines without a marker are listed under *Other lines* and can be picked – any picked line becomes a task; **📎 Attach to a task…** adds the picked lines (none picked = whole notes) to an existing task as a note reference (`mtg` = meeting id), paperclip + task code on the line, Undo, never twice
- **Live yard:** ⏳ days with no change in the task list / truck status
- Ctrl+number shortcuts after Tasks move up by 1 (Map sits after Tasks)
- Test t146; t127 reads only marked rows now

## 🚚 Live yard (2026.12.87)
- New tab after Delegate: every Tracker task is a truck in a 3D yard (`yard\yard.html`, Three.js r128 kept locally in `yard\three.min.js`)
  - To do / Waiting = parked in the 10 yellow bays · Doing = backed into docks D1–D4 (more queue next to the warehouse) · Done = drives out; the 6 latest stay on the road
  - Late = red ring on the tag; delegated tasks park as "Waiting on <name>"; the yard only reads – change tasks in the Tracker
- **HTA:** *Open the Live yard* opens the page in your default browser (Edge / Chrome); *Copy link* if it opens in another program. The Toolbox writes `yard-feed.js` in the data folder each time the Tracker or Delegate saves; the yard checks it every 3 s
- **Edge version (`LewsToolbox-Web.html`):** the yard shows inside the tab and updates within a few seconds – no feed file
- Keep the `yard` folder next to `LewsToolbox.hta`. Slow PC: *Simple view* under the yard's task list
- Ctrl+number shortcuts from Transmittal onwards move up by 1 (the new tab sits after Delegate)

## Toolbox in Edge – complete (2026.12.86)
- Also working in Edge now: Coordination and Present pictures from your folders, Present references (PDF/pictures/HTML in a tab, others = path copied), Task folders + close-out pack, Delegate task packs (a folder, no zip), Transmittal end to end
- Transmittal Excel: column A wider (17) so the labels aren't cut
- Settings › Pin to taskbar in Edge: Edge's ··· › More tools › Pin to taskbar

## Toolbox in Edge – Excel (2026.12.85)
- In Edge the toolbox reads and writes Excel itself – no Excel needed: MIDP load, models, Delegate / Coordination replies, Launcher import; every export (Register, Transmittal, Delegate, Coordination, Check, Submission) keeps its formatting
- Old `.xls` / `.xlsb` and password-protected files can't be read in Edge – it tells you to Save As `.xlsx`
- Formulas other than DATE are worked out when Excel opens the file

## Toolbox in Edge – preview (2026.12.84)
- `LewsToolbox-Web.html` = this same toolbox running in **Microsoft Edge** (no mshta). Right-click → Open with → Microsoft Edge
- First time: pick your toolbox data folder once. Later: one **Allow and open** click
- Works on disk in Edge: Folder Check (all views), Find (read only), Bulk Files, Smart Inbox, Project Folders – same check first → Run → Undo
- Edge can't drive Outlook / Excel / Explorer: mail text is copied and the mail program opens; dwg, rvt, Office files and folders = path copied; PDFs and pictures open in a tab; "delete" moves to `_Deleted\<date>` with Undo
- Still to come in Edge: Coordination pictures, Present, task folders, Launcher/Settings extras
- Folder Check now also skips `_Deleted` folders

## Four small upgrades (2026.12.83)
- **Sort & copy – ★ Saved remembers the list:** presets also keep `target` (*Progress against*); using one puts it back; an old preset without `target` keeps the current one. Test t141
- **Missing → My set** (Quick check `#bMiss` in step 3, Check `#bMiss` in the fix box): the red / Missing drawings become a My set via `LT.missingSet(nums, folders)` → `LT.setMake(name, nums)` (register `sets` [{id, name, keys, made}], keys = register keys from `R.find(num).key`, unknown numbers kept as typed). Name asked ("Missing <folder> <date>"), toast with the count, the toast's Undo = `LT.setRemove(project, id)`. The register tab reloads (`ltReceive("reload")`). Test t142
- **Copied → Transmittal** (Sort & copy): after a run, `#doneBox` with *Add them to a transmittal* (`#dnTr`) + `#bToTr` next to Undo → `toTrans(run)` = `LT.main().send("transmittal", "view", "new")` + `"add-files"` with the files' new paths. Test t143
- **Undo more than the last run** (Sort & copy, Superseded, Names, Replace): `runs` = the last 5 (`LT.runsAdd`, `LT.runsOpen`, `LT.RUNS_MAX`); `#bUndo` = last run (as before), `#bUndoM` ▾ = `LT.undoMenu` (Undo last run + earlier runs, `LT.runLabel` = date, time, what, count). Each file is checked first (`LT.fileStamp` at run time, `LT.fileSame` at undo, still where the run left it): changed = skipped and listed (`LT.undoReport`), never overwritten. Old data is read as run 1 (sort `last/made/lastMove`, naming `undo`, swap `last`; superseded `runs` already). CSV logs unchanged. Test t144

## Sort & copy – Only my list (2026.12.82)
- **Lew (15 Dec):** a second button `#bGoList` under *Check, then copy*: copies only the files that pass *Which files* (types + latest revision) **and** whose drawing is in the list picked in *Progress against* (My set, pasted list, list groupings). `listKeys()` (from `tgtNums()`, keys `dkey(nk(num))`) + `scopeList()` (= `scope()` filtered by `fileDk`). Hidden when no list is picked; same `planFwd` check list → Run → Undo. Test t140

## Web core (optional, 2026.12.81)

- **`LewsToolbox-Core.html`** – a second way into the same data: the deliverables as a turning sphere, each drawing's history, a task board, planner, task map and delegate, plus **Folder Check**, **Find** and **Smart Inbox**
- **Folder Check** – pick an output folder, then: against a list (a task or a MIDP section), contents, compare two folders, names, superseded, sort & copy, review. Pick rows (click, Ctrl, Shift, Ctrl+A) and choose Rename, Old revisions to _Superseded, Copy to or Move to. A check list shows first, then Run; a file already there is skipped (never overwritten, no "(2)"); **Undo last run** puts it back
- **Find** – read only. Add the folders, read them once, paste drawing numbers (full or short, revision ignored). Copy paths, folders or the list, save a CSV to Downloads, double-click a PDF to preview it
- **Smart Inbox** – the same rules as the toolbox's Smart Inbox: next to the older revision, else your rules, else red for you to place. Names fixed to the register, old revisions to Superseded, copy or move, Undo
- Open it in **Microsoft Edge** (right-click › Open with › Edge), click **open the data folder** and pick `LewsToolbox-data` (the toolbox's data folder). Edge asks once per session to allow it
- It uses the **same files** as the toolbox, so a MIDP loaded, a task made or a status changed in one shows in the other. Close and reopen a toolbox tab to see a change made in the core; if a tab would save over one, the toolbox asks first
- Safe Edition: no internet, no scripts; it only writes inside the data folder you pick

## Folder Check

Five views (pick the folder once – every view uses it), plus **🔧 Tools ▾**:
1. **🔍 Contents** – what's in a folder: every drawing once, its revisions, file types and counts, with **Tower · Typology · Model** from the MIDP in one short column. Give it a checklist (the Drawing Register, **one of My sets** – it follows the set –, a list or pasted numbers) to see **finished / remaining** – see *Contents & checklist*
2. **✅ Checklist** – a checklist (**My set**, Excel / CSV, pasted) against the folder that goes out: remaining, wrong revision, missing file types, extra files, old revisions – and **Collect** – see *Check all*
3. **🏷 Revisions** – does a folder (or a list) have the revision it should? See *Revisions*
- **🌐 Web core 2026.12.9 (2026.12.81): effects:** new `fx.js` (built after io.js). Motion `kv "motion"` = on (Full) / calm / still; Still or reduce-motion = no animations and no frame loops; loops pause when the tab is hidden; picking never replays anything. Sphere big bang, depth, glow, link particles, grid parallax, spotlight, re-form, project implode/burst; task FLIP glides, DONE / DELEGATED / ISSUED stamps, rolling counts, planner slides, hover tilt; map link draw-in / retract, waiting pulse, milestone ping; Run list ticks + scan line + name morph + fold to stack + Inbox arcs + reverse Undo; MIDP rows print in. Run stops only with Stop or Esc. Tests in `test-core.js`.
- **🌐 Web core 2026.12.8 (2026.12.80):** built by the team loop (`.claude/agents`, `.claude/skills/lt-*`, `.claude/team/PLAN.md` + `BOARD.md`). New `grid.js` (copyable tables: cell drag, column pick, Ctrl+C as TSV, column hide/resize) and `quick.js` (the toolbox's Quick check). Memory first: sphere (golden-angle spread, Still, link lines) + list + My list (`mylist:<project>` in browser storage, Save as My set into `register/<id>.json` `sets`). Task: list + open task (edits only changed fields, merges items by code), map with in/out dots and the three link kinds (core keeps `nodePos`), planner working days (`tracker.json` `planDays`, read by `tracker.html` when the PC has none), calendar, checklist, timer, templates, milestones, close-how, Delegate writes `delegate.json` + `delegate-feed.json` like the toolbox (`dgOrder`). Folder Check: Review (`review.json`), Replace by file type (`swap.json` `coreLast`, old file to `_Replaced`), Every folder, Superseded follows `superseded.json`. Every undo re-reads the file and puts back only what it changed. Themes: Slate, Graphite, Blueprint, Paper, Drafting, Studio (Carbon dropped). Tests: `tools/core-web/test-core.js`, t138, t139.
- **🌐 Web core 2026.12.7: new look, Folder Check, Find, Smart Inbox (2026.12.79):** new modules `fs.js` (folder walk, `parseName`, `goodName` = register number + "-" + revision, safe copy / move with `FileSystemHandle.move` or copy-then-remove, `runSteps` check list → Run, never overwrite, `undoRun` = moves back, removes only unchanged copies it made), `check.js` (tools check / contents / compare / names / super → `_Superseded` / sort / review; accepted rows kept in browser storage), `find.js` (folders opened read only; clipboard, CSV download and PDF preview only), `inbox.js` (shares `inbox.json` `rules`, `mode`, `sup`, `fix` with the toolbox; other fields kept; old revisions to `Superseded` like the toolbox; filed names go to the diary, tasks holding them get a log line). Look: graphite ramp, one accent, revision boxes (`.rv`), sentence case. Test t138 + `tools/core-web/test-core.js`.
- **🌐 Web core shares the data folder (2026.12.78):** `LewsToolbox-Core.html` (open in Edge/Chrome; source + build + test in `tools/core-web/`, `sh build.sh`, `node test-core.js`) reads and writes the same files as the toolbox – `register.json` + `register\<id>.json`, `tracker.json`, `diary.json`; reads `transmittals.json`, `delegate.json`. Saved the toolbox way (UTF-16 + BOM, `.backup`), read fresh before every save, unknown fields kept, stamped `_core: { at, by }`. Toolbox side: `coreOk(p, o)` in `L.saveJson` asks before saving over a file whose `_core.at` changed since the tab read it (Cancel = throw "Not saved…", OK = save, take the new stamp). The core adds `P.rows`/`P.rowsAt` and history fields `moved`, `movedKind`, `titles`, `backList`, `by` (ignored by the toolbox). Test t137.
- **🧭 Task manager – compact card 1 + double-click status (2026.12.77):** toolbar on one line – `#tmTimeB` › `#tmTimeM` (`.tmsz`, `#tmTog`), `#tmDone` (✔), `#tmMoveB` › `#tmMoveM` (`#tmNext`, `#tmDate`, `#tmUnplan`, `#tmLate`, `#tmUndo`; the button shows the late count); `.tqdd` menus closed by `tmDdClose()`. Smaller rows / headings. Double-click: item (`.tqr` / `.tmic`) → `tmCycle(t, L)` (To do → Doing → Done → To do; picked = all picked, next status of the least-done one); group heading `.tqg[data-tg]` → all its visible items. Test t136 (t125/t131/t135 open the menus first).
- **🧭 Task manager – Lew's snap layout (2026.12.76):** `.tqleft` (width `data.tmSplit` %, 30–70, default 52) = `.tq1` items + `.tqov` overview under it; `#tmSpl`; `.tq3` day cards full height on the right. `tmFitMin()` keeps 10 rows visible whatever the toolbar wraps to (`TM.minH`). Overview day picking `tmDayPick` → `data.tmSelD` (max 7, Ctrl add, Shift range, `data.tmDLast`); `#tmSdx` Show N days; Back/Next shift the picked days. Status chip `.tmst[data-stx]` → `tmStMenu` / `tmSetSt` (To do / Doing / Done, all picked when that one is picked). `#tmDist` ⚖ Distribute… = `tmSpreadOn(t, L, DL)` over `TM.fd` (days shown) or `tmDaysBetween(start, due)`, picked or all open, confirm + Undo. ⚖ Weights mode `data.tmMode == "wt"` (`#tmMode`): `tmWView` / `tmWBind`, `t.plan.wt` {by typo/model/tower/grp, base, w{key:weight}}, `tmWSug` (Studio 0.75, nBR = 0.5 + 0.5n), Apply sets `x.hrs = base × w` (`t.wtUndo`). `tmTypo(x)` = MIDP typo or from the name (5 BR → 5BR, 2BRA, Studio, Type B2). Group headings + cards: `tmGTags` (`.tqgt` gt-t / gt-y / gt-m). Test t136.
- **🧭 Task manager – 3 panels (2026.12.75, Lew approved the mock-up):** 1 **All items** full width on top (`.tq1`, height `data.tmH`, min `TQMIN` = 10 rows, drag `#tmHg`; columns c2–c6 each a fixed width `data.tmCw` – one column changing never moves the others, the list scrolls sideways, `#tmHead` follows; new **Status** column `tmSt()` done / prog / todo / late / none). Bottom left 2 **Overview** (`.tqov`, width `data.tmSplit` %): `#tmStart` / `#tmDue` typed here, Work days `#tmWd [data-wd]` → `t.plan.days` (weekends can be switched on), calendar `td.tmday.tmov` (`off` striped "Weekend", `out` faded, ▶ Start / ⚑ Finish / today markers, status bar `.tmsb`, `foc` = shown on the right; click with nothing picked = show it). Bottom right 3 **Plan the days** (`.tq3`): `data.tmFn` 1/3/5 cards `.tmday.tmfc[data-tday]` from `tmFocus(t)` (`data.tmFoc`), item cards `.tmdi.tmic` with full names, hours vs hours a day; `#tmFb` / `#tmFt` / `#tmFf`; Late strip on one line. Drag from the list onto a card (existing `TDR` drag). Test t135.
- **🧭 Task manager new layout + Planner merged + Present samples (2026.12.74, Lew – "hard to work on"):** slim "When will it finish?" strip on top (start, hours a day → estimate + 📅 Plan like this; finish by → hours a day needed + ⚡ Spread to fit). Below, two panes side by side: **1 Time for each item** (Show All / Open / No day / Late, Search, S M L h… ∑ ✔, ⋯ = Group / Add items / Sizes; column grips to change widths, `data.tmCw`) and **2 Move items to a day** (calendar weeks × work days, `+ Week`, → Next day, 📅 Date…, × No day, Undo, Late strip). Splitter between the panes (`data.tmSplit` %, double-click resets). Planner button removed – saved view "plan" opens the Task manager. 📋 Report ▾ = copy / Excel / print. **Present ★ Samples ▾:** basic (Design review) and complex (Coordination #12) packs; demo files and pictures go to `<data>\present-samples`. Test t134.
- **🎤 Present – new tab (2026.12.73, Lew):** for meetings you lead (`tabs/present.html`, data `present.json`). **✎ Prepare:** a pack per meeting (title, date, time, minutes, who), agenda points (minutes each, total vs meeting length), per point: files to open (+ Add a file / + Folder / + Paste paths; tiles 1–9; a short note per file e.g. the Navisworks viewpoint name), snips (+ Add a picture / + Latest snips from Pictures\Screenshots), talking points (only you see them), "what we need from them" ACTION / DECISION lines. **+ Actions from last meeting** = a point listing the tasks made at the last Tasks › Meeting (read only). **✔ Check pack:** missing files and a newer revision of the same drawing in the folder (red tile → swap). **▶ Present:** one point at a time (dark), big snip (click = zoom, thumbs, ↑↓), file tiles (click or 1–9 = open in its own program), N hides your notes, ← → points, timer per point (amber near the end, red over), quick note box with + ACTION / + DECISION / + INFO, ✔ Discussed / ↷ Next time (moves on), Esc leaves. **📋 After:** the notes per point → **Send to Meetings** (Tasks › Meetings, same pack = same meeting; nothing made until Create tasks); **Next pack** with the "next time" points (#13 → #14, a week later); **Copy as next** = same points + files, notes cleared. Only opens files – never changes, moves or deletes them. Test t133.
- **No blue text when picking rows (2026.12.72, Lew):** `LT.noSelect(selector)` stops the browser selecting text when you click, Shift+click, Ctrl+click or drag over rows in the Task manager, task list, Delegate, Transmittal and Find. Typing boxes still work as normal. Test t132.
- **Task manager – Together + simulation (2026.12.71):** pick several small items → **∑ Together…** → type the time they take all together (e.g. 1 h for 3 sections) → each gets its share (20m), shown with a ∑ mark; typing a time or S/M/L on one item ends its sharing. Times under 1 h show in minutes. *Spread the items to fit* now shares the work evenly over the days (each item goes to the day its middle falls in), so big items don't pile up on the last day. Drag onto a day: the day list scrolls near its edges. Test t131 = real-size simulation (108 drawings, long names, 4 groups).
- **Task manager – made simple (2026.12.70, Lew: "too hard to manage"):** three cards. **1 Time for each item** – a Time box on every item (type 1.5, Enter = next), or pick rows (click, Ctrl, Shift, Ctrl+A) and S / M / L / Hours…; items grouped by their group; footer counts items without a time. **2 When will it finish?** – *Estimate from my hours*: Start + Hours a day → "Done Tue 15 Dec · in time" → **Plan the days like this**; *Squeeze to a finish date*: Finish by → "Needs 4.4h a day" (red when more than your hours) → **Spread the items to fit**. **3 Move items to a day** – pick items, click a day, or drag them onto a day; → Next work day, To a date…, × No day, Move what's left, Undo. Links (waits for…) behind **Links…** at the top.
- **Delegate + Transmittal – new layouts (2026.12.69):** **Delegate:** steps on the left (1 Hand over: From Tasks, New task here · 2 Send · 3 Replies: Load / Paste · 4 Chase up: who is late + **no reply after N days** (`data.noReplyDays`, default 3: sent N days ago, nothing back in the history, no output) · 5 Show: the filters · 6 More), chips on top, flow strip; right side **Workload this week** per person (late / open / done) + the **clicked task / item** (trail, due, reply, output, history, Edit, Output, Chase up, Transmittal, Back to Tasks). Board / Calendar / Week plan / Workload / Team = full width. **Transmittal (New):** 1 What goes out · 2 To whom · 3 Checks (revision problems, already sent same rev → leave out, no title, new / revised) · 4 Send; rows red = revision problem, amber = re-issue or no title; right side **Preview** + **Recent** (✔ replied / no reply N d for comment, review, approval, action).
- **Tasks – new layout (2026.12.68):** like Folder Check: steps on the left (**1 Add** – quick add, Detailed, From template, From a meeting · **2 Show** – the lists with counts + Project + Search · **3 Groups** · **4 Tools** – task folder, Export, timer), **summary chips** on top (click = that list) and a **flow strip** (Meetings · Tasks · Delegate · Transmittal · Diary). **Group by** None / Group / Due / Person / Project = bars with done/total + late. **Pick rows like My sets** (click, Ctrl, Shift, Ctrl+A, Esc); 2+ picked = an action bar: Done (Space), Delegate →, Move to a day, Group…, Transmittal →. The **details card** on the right shows the clicked task (trail, due + real finish, who, work left, waits for, items, notes, history, Edit, Task manager). Task manager / Planner / Workflow / Checklist / Meetings use the full width.
- **Tasks › 📝 Meetings (2026.12.67):** a new view. **+ New meeting** (title, date), type or paste the notes and start lines with **ACTION:** (also TODO / AP), **DECISION:** (AGREED) or **INFO:** (NOTE / FYI); lines without a marker are skipped. Read with fixed rules – no AI, nothing leaves the PC: who = **@Sam** or "Sam to …" (team list from Delegate), when = **by Fri / by 12/12 / by 12 Dec / today / tomorrow / EOW**, waits for = **after: TL-003**. **What it read** lists every marked line; **amber** = check it (a name not in the team list, "next week", no date, a task not found) – fix the line in the notes, it reads again as you type. Pick rows like My sets; **Create N tasks** = the picked actions, or (nothing picked) the actions with nothing to check – nothing is made before the click, a made line shows ✔ TL-012 made and can't be made twice. Each task gets the meeting + line in its notes (`t.meet`). **Decisions → Project Diary** (once each). **📋 Actions from the last meeting** = the tasks made at the meeting before: late first, then open, then done – copy them, or **Add to these notes** as INFO lines.
- **Tasks › Task manager – links + real finish dates (2026.12.66):** step **3 Links › 🔗 Waits for…** – pick a task and *the whole task* or *only some of its items* (pick rows like My sets) + why. The task is on hold until those items (or the whole task) are done, then "Can continue" + the bell. **Real finish dates:** own finish = my hours a day (or the last planned day) – moved later when what it waits for is ready later (start the next work day + its own work days), and this ripples down the chain. Top chip "Really done Tue 22 Dec ⚠ – waits for TL-001 (ready ~Fri 18 Dec)"; the Links card lists each link (2/3 of its items done · ready ~date), what waits for this task, and **the chain** with real finish dates (red = after its due date). × = unlink; loops are refused.
- **Tasks › 🧭 Task manager (2026.12.65):** a new view for one task in detail. Left: **1 The task** (start, must finish by, my hours a day, who) · **2 Items & time** (levels Group › Person / Model / Tower / Typology; S / M / L / h…, Group…, Done, + Items… = paste "group ; item ; hours") · **3 Links** (what it waits for / what waits for it) · **4 Plan** (Move what's left, Fill days by my hours, Spread to the end date, Undo). Middle: the items under green/red bars per group (2/3 · 67%, hours, late in red), click a bar = fold. Right: the next 10 work days with hours / my hours (red + "1h too much" when over) and a Late box. Pick rows like My sets, then click a day = the picked items go there (Undo).
- **Tasks › Planner – time per item + my hours a day (2026.12.64):** pick items, then **S / M / L** (default 30m / 1h / 3h – **sizes** to change) or **h…** to type hours; no time = counts as M. **My hours a day** (per task) gives *work left*, *Need Xh/day to finish by the due date* and *At Yh/day → done <date>*; each day cell shows *hours / my hours* (red ⚠ when too much). **⏱ Fill days by my hours** packs every open item from today (checked first, Move, Undo).
- **Tasks › Planner – Move what's left (2026.12.63):** when open items sit on days that have gone, the Planner shows **↻ Move what's left (N late)**. It lists each one with its old day and its new day: **at most N a day** (the plan's number; days already holding items count) from today on work days only, or **all onto today**. Nothing moves until **Move**; **↶ Undo move** puts them back (and their Due, when the plan sets Due dates).
- **Coordination – Consultant layout + their replies (2026.12.62):** **Export and send › Layout**: *Ours* (No. · Issue snap · your columns) or *Consultant* – like the trackers other teams send: project (A1) and title on top, **Location · Comment · Image · Response · Image**, grey level rows taken from one of your columns (e.g. Level), tall rows with the picture in its cell, Aptos Narrow, thin borders, a filter on column A, and a hidden **Ref** column (#1, #2…). You type the two headings (e.g. *ID Comment* / *STR Response*); they are remembered. **📥 Read their replies…**: pick their filled-in Excel; each response comes back into the right item (by Ref, else by the same comment text) in a **Response** column, with their picture when this PC allows (shown small in the cell – click to see it big). Their file is opened read-only and closed without saving; rows that can't be matched are listed, never guessed.
- **Sort & copy – only the picked files (2026.12.61):** pick files or drawings in **From** and **Into** shows only the folders they go into (e.g. just 1BRA and its subfolders); the bars and 5/8 count only them and **Check, then copy** takes only them. Nothing picked = the whole folder. A line at the top of Into says "Showing where your N picked files go · show all folders · clear (Esc)". Picking inside the Into folders doesn't change the view. Copying is checked first and the ACC steps still apply.
- **ACC folders – Autodesk Desktop Connector (2026.12.60):** the Toolbox spots ACC folders (`…\ACCDocs\…`, `…\BIM 360\…`, `…\Autodesk Docs\…`, or your own list in Settings › ACC folders). Before anything changes there it asks first (Sort & copy, Find, Quick check tidy, Check fixes, Superseded, Names, Replace, Bulk Files, Smart Inbox). **Sort & copy into ACC:** never "keep both" (… (2)) or "replace"; a same name = ⚠ you choose **skip** or **a new version** (copied over it – ACC keeps the history; the old one is kept for Undo); too-long paths (> 240) and files ACC won't take (.bak, .tmp, ~$ …) are skipped; copies go in **batches** (default 100) with a **pause** (default 20 s); at the end: wait for the green ticks. **Find** never makes (2) in ACC. **Replace by file type** in ACC copies the clean file over = a new version (no _Replaced; Undo can't take a version back – use ACC › Versions). Health check: the Toolbox's data / program / Team Board must not be in ACC.
- **Quick check – adjustable + Accept (2026.12.59):** drag a column heading's edge to resize (double-click the edge = reset), **☰ Columns** or right-click a heading to hide columns; drag the line between the two cards to resize them (double-click = 50/50). Smaller group chips. Each amber problem tag has a **✔** button = **Accept** (this drawing, or all drawings with the same problem) – e.g. a new file with no revision yet. Accepted problems stop counting in the cards, lists and bars, show as a grey "✔ …" tag with **↶** to undo, and are remembered (`quick.json` `acc`). Accepting a name problem of a file with no revision also stops its "no rev" flag.
- **Quick check – checks, folding, columns (2026.12.58):** the right list has **Count only | With checks**. With checks, a drawing that is in the folder but has a problem is **amber** with short tags (×3 PDF · T0 is ≠ MIDP T1 · no DWG · name · 0 KB); pick which checks count (Duplicates, Revision, Name, Missing a type, Empty file). Bars show "⚠ N with problems". Click a group bar to fold / open it (Fold all / Open all). Top card 2 lists each file type in plain words (PDF 122/347 · 225 without · +2 extra). The left list has columns – drag over cells (any direction) or click a heading, then **Ctrl+C**. **Double-click** a line in either list = open its folder with the file selected.
- **Folders that are not read (2026.12.57):** Folder Check leaves out **Superseded, _Superseded, _Replaced** and the **central folder** set in Superseded, so old revisions put away there are not counted as duplicates or wrong revisions. Step 1 of every view shows *⊘ Not read: …* – click **change** to add your own (a name like *Archive* = every folder with that name; a full path = just that folder). Saved in `skipfolders.json`. Find is not affected (it searches everything).
- **Superseded – choose what to keep (2026.12.56):** when the right revision is not the latest (T0 not T1, D0 not D1, D2 not T0), click **★ Keep** on that row (or pick it and press **K**): it stays and the others move. Your choice is remembered next time (*forget them* in step 2). Step 2 also has **Which one to keep: the latest / the revision in the MIDP (else the latest)**. Each drawing says why it is kept; a newer revision that will move is tagged *newer*.
- **Group by more than one + Tower / Typology tags (2026.12.55):** in Folder Check the Tower | Typology | Model switch now lets you pick **more than one** – e.g. Tower + Typology gives bars like "Tower T1 · Typology 1BRA 6/8", so the same typology in another tower (or model) gets its own bar. Click one again to take it off; *None* = no groups. Works in Quick check, Check, Contents, Review, Names, Superseded and Compare. Quick check's left card (and the Check / Superseded tables) show small **T1 · 1BRA · INT-21000** tags after each drawing number.
- **Fix – Excel exports (2026.12.54):** Coordination said "Excel isn't available" for a tracker with a type – the file name had **[MEP]** and Excel refuses [ ] in a file name ("The file could not be accessed"). `LT.xlBase()` now makes every Excel export name safe ([ ] → ( ), long names cut to fit Excel's 218-character limit) – Coordination, Register, Check, Submission check, Delegate, Transmittal. Coordination's message now says what really happened: Excel couldn't start / couldn't save / stopped
- **⇄ Compare – new layout + drop-down tidied (2026.12.53):** Compare is now under *Tools*: steps on the left (1 before · 2 now · 3 compare · 4 share), change chips on top, **Before → Now** card, right card **Unchanged** bars (green = unchanged, red = new / revised P01 → P02 / removed, **5/8** by Tower | Typology | Model). **Groups, Submission check and Revisions are retired** from the drop-down (Check, Contents and the bars do their jobs; an old link opens Contents or Check). No more "Classic views"
- **🗄 Superseded – new layout (2026.12.52):** now under *Tools* in Folder Check. Steps on the left (1 folder · 2 find · 3 move). One card: each drawing's latest revision (✔ stays) with its old revisions under it. **No tick boxes** – pick rows like My sets (click a ✔ line = all its old ones); nothing picked = every old revision moves. Right card **Tidy** bars – green = only the latest left, red = has old revisions, **5/8** by Tower | Typology | Model
- **🔎 Find – read-only double-checked (2026.12.51):** searching only reads the folders (nothing is written, moved, renamed or deleted there). The only file action is **Copy the files to a folder…** of yours. Extra safety net: a copy that would land inside a searched folder is skipped (and logged). Lew decided: no Drawings view in Find
- **⇆ Replace by file type – new layout (2026.12.50):** steps on the left (1 folder · 2 file types · 3 replace). One card **Clean .nwd → becomes the .nwc**. **No tick boxes** – pick rows like My sets (click · Ctrl+click · Shift+click · Ctrl+A · Esc); nothing picked = every ready row is replaced; a ⚠ row (the .nwc is newer) only when you pick it; an open file can't be picked. Right card **Ready** bar (3/5) with the counts and where the old files go. This finishes the Folder Check redesign
- **🔤 Names – new layout (2026.12.49):** steps on the left (1 rule · 2 folder · 3 check · 4 rename). One card **Names now → New name** (wrong names in red, the new name in green, edit the number / revision in place). **No tick boxes** – pick rows like My sets (click · Ctrl+click · Shift+click · Ctrl+A · Esc); nothing picked = **Rename** does every suggested name; Set revision / Rev +1 / Use MIDP… work on the picked rows. Right card **Names right** bars – green = follows the rule, red = still to fix, **5/8** by Tower | Typology | Model; click a red line to jump to its row
- **📝 Review – new layout (2026.12.48):** no buttons on the rows any more – **pick lines like My sets** (click · Ctrl+click · Shift+click · Ctrl+A · Esc) and mark all picked lines at once: **Space** = ✔ Checked · **C** = ✎ Comments · **X** = ✖ Not OK · **N** = note · Enter = open. Steps on the left (1 folder · 2 about it · 3 show / report). Right card: the picked drawing (files to open, Tower · Typology, its note – one note can go on all picked lines) and **Reviewed** bars – green = done, red = still to check, **5/8** by Tower | Typology | Model
- **Contents – new layout (2026.12.47):** steps on the left (1 the folder · 2 checklist (optional) · 3 show: filters, search, group, Export). Middle: the folder list as before. Right: **Checklist** – **green / red bars with 5/8 and %** by **Tower | Typology | Model | None** (green = in the folder, any revision; *no dwg* tagged when a needed type is missing), red = still to come, the done ones fold away
- **✅ Check – new layout (2026.12.46):** steps on the left (1 folder(s) · 2 checklist · 3 options + ▶ Check + ★ Saved · 4 **Fix & report** – Fix names / Collect / old revisions to `_Superseded`, Copy the result, Excel report). Middle: the checklist table (Show / Group / Actions on top, as before; no Tower · Typology · Model column – the bars show it). Right: **In the folder** – **green / red bars with 5/8 and %** by **Tower | Typology | Model | None**, red = still to come, wrong revision / missing type tagged, OK ones fold away; files not on the checklist underneath
- **⚡ Quick check** (Folder Check opens on it) – for when you're in a hurry:
  - **New layout (2026.12.45)** – like Sort & copy: **steps 1–4 on the left** (1 folder(s) · 2 check against · 3 what to check + ▶ Check · 4 tidy up = Keep the latest / Undo), the four summary boxes on top, **two cards**:
    - **📂 In the folder** (left) – the list you clicked; *all N drawings in the folder* = one line per drawing: file types (a missing type crossed out in red), **3 revs T0 · T1 · T2**, files, what's wrong
    - **📘 MIDP / My set** (right) – **green / red bars with 5/8 and %**, grouped by **Tower | Typology | Model | None**; red lines = still to come; the done ones fold into *"6 more already there"* (click = show); chips at the top jump to a group
  - **One line:** **📂 Folders ▾** (one or more, with subfolders or not) · **against ▾** (the whole MIDP · part of it by Section / Tower / Typology / Scope · a My set · only what's in the folder) · **expected types ▾** (PDF + DWG…) · **ignore revision** (on = only the number has to match; off = every file at the MIDP's revision) · **▶ Check**
  - **1 · Drawing numbers vs the MIDP** – how many OK, **missing**, **not on the list / not in the MIDP** (or taken out of it), **revision ≠ MIDP**
  - **2 · Quantity per file type** – per type: *expected* · *drawings* (each once) · *files* (every file). Files ≠ drawings = duplicates
  - **3 · Duplicates** – the same drawing + type more than once (different revisions, a *Copy (2)*, the same file in two folders) → **Keep the latest** moves the older ones into `_Superseded` next to them (**↶ Undo** moves them back)
  - **4 · Also checked** – missing one of its types (PDF without DWG), empty / 0 KB files, named differently (e.g. *MARKUP 5013-…*), not a drawing, name not as the naming rule
  - Click a card (or a line in it) for the list · **Export ▾** → *Copy the summary* (for an email) or an Excel list · **★ Saved ▾** keeps whole checks (folders, against, types, revision)
- **⇄ Sort & copy** (new, Folder Check › Tools) – *Sort into folders* and *Two folders* are now **one tool**:
  - **Files | Drawings** (2026.12.44, top of the From card): *Drawings* = **one line per drawing** – its file types (DWG · NWC · PDF), **how many revisions** (*3 revs T0 · T1 · T2*, the latest in green – every revision in the folder), how many files and the tag. Click a drawing = all its files (Ctrl / Shift for more, drag it across)
  - **Progress bars** (2026.12.44): every folder in the Into card shows a bar – **green = drawings already in the Into folder** (any revision; `_Superseded` doesn't count), **red = still to come** – with **5/8** (5 done of 8) and the %. Chips at the top: *1BRA 7/8 · 2BRA 5/8 · All 12/19*. Drawings of your list with no file yet show in red (*still to come*); file lines are green / red too
    - **Progress against** (step 3): *the drawings in From* (normal), a **My set**, a **pasted list**, or *No bars*. The lists of a *Folders from lists* grouping you sort by count too. The bars fill after each copy / move
  - **Copy only the latest:** step 1 › *Which files* › tick **the latest revision only** (the latest of each drawing, per file type); type e.g. `pdf, dwg` to take only those types
  - (2026.12.41) Long file names / big folders no longer push the Into card and the checked list off the window
  - **Still working box** (like Find): a long check or copy / move shows *how many of how many*, done / skipped, the time, the file it is on (and its size) – **Stop** stops after that file; ↶ Undo takes back what went
  - **Left – the 3 steps:** **1 From** (the folder with the files) · **2 Sort by** (*optional*) · **3 Into** (+ Copy / Move, **▶ Check, then copy N file(s) into M folder(s)**, ↶ Undo)
  - **Right – two cards side by side:** **From** (your files) | **Copy → / Move →** (and **← Copy / ← Move**) | **Into**
  - **From card:** under each file the MIDP knows, a small line: **Tower · Typology · Model** (e.g. *XX · 2BRA · INT-21002*); *not in the MIDP* for drawing numbers it doesn't know. A **filter** box (name, tower, typology, model)
  - **Each file shows a tag before you start:** **✔ new** · **↻ replaces T1** (the old revision goes to `_Superseded`) · **⇧ newer than there** · **= already there** · **⚠** to look at
  - **Into card – nothing ticked in Sort by:** the folder as it is (files + subfolders; double-click a folder to go in, **↑** one up). Files go straight in; pick files there for **← Copy / ← Move**
  - **Into card – something ticked:** the folders to be made (rename, ✚ new folder, drag files onto a folder – from the From card or inside the tree)
  - **Pick files:** click · Ctrl · Shift · Ctrl+A · Esc. **Drag** picked files onto the Into card (asks Copy / Move) or onto a folder. Double-click opens a file; right-click → Open / Show in its folder
  - **Checked first:** every run (the buttons, the drag, the big button) shows the plan at the bottom first – the same checks as *Two folders* below – then **▶ Run**
  - Not carried over from Two folders: *★ Folder pairs* and the *compare* tick box (the tags replace it). The tool remembers the last From and Into
  - The old *Two folders* / *Sort into folders* choices open Sort & copy
- **How the checks work** (from *Two folders*, now inside Sort & copy):
  - **📂** pick each folder, **↑** one up, double-click a subfolder to go in, **filter** box; Name · Size · Modified
  - **Pick files:** click · **Ctrl+click** · **Shift+click** · **Ctrl+A** · **Esc** – the size of what's picked shows below
  - **Copy → / Move →** (or **← Copy / ← Move**), or **drag the picked files across** – it asks *Copy* or *Move*
  - **Checked first – the Plan** at the bottom, a line per file:
    - ✔ **ready**
    - ⚠ **already there** (yours is newer / the one there is newer / the same file) → *replace the one there* · *keep both* (… (2).pdf) · *skip* – the safe choice is picked for you
    - ⚠ **the same drawing with another revision** (…-30140-T1 there, you have -T2) or **the same file under another name** (spaces, dots, dashes, *Copy (2)*) → *keep both* · *old one to _Superseded, then copy / move* · *skip*
    - **Many files (500+):** the plan is a short summary – one line per group: **✔ new here** (copy) · **↻ newer revision** (the older ones there → `_Superseded`) · **⇧ same name, yours newer** (replace) · **= already there, the same** (skip) · **⚠ need a look** (opened, decide each) · **✖ can't go**. Click a line to see its files; the drop-down on the line changes the whole group
    - **All older versions go:** T1 coming in moves *every* older one there – T0 **and** the file with no revision in its name (`…-40920.pdf`) – "T1 replaces T0 + no rev"
    - **After the run:** if older revisions are still next to the new ones, it asks to move them to `_Superseded` too. **↶ Undo** brings everything back; the CSV log in Exports lists them
    - ✖ **can't**: open in another program (Move), not there any more, can't write in that folder, path too long – **skipped, the rest goes ahead**; also *not enough space* on the target drive
    - **↻ Check again** (e.g. after closing the file) · **Clear**
  - **▶ Copy 5 · skip 1** runs it; both sides refresh; **↶ Undo last run** (moved files go back, copies go, replaced files come back); a CSV log in your exports folder
  - **compare the two sides:** each file is tagged *only here* · *newer here* · *older here* · *same* · *other rev there (T1)* · *same, other name there*
  - **Open a file:** double-click it, or right-click → **Open** · **Show in its folder** · **Copy / Move to the other side**
  - **★ Folder pairs ▾:** save the two folders (e.g. *WIP PDF ⇄ IFC PDF*), open them again in one click, **⇄ Swap the two sides**
- **⇆ Replace by file type** (Folder Check › Tools) – for Navisworks: the clean **.nwd** becomes the **.nwc**, for a whole folder:
  - Type the two types once: the clean file **nwd** becomes the **nwc** (any other pair works too). Remembered next time
  - Pick the folder (or **▾ Recent**); tick *include subfolders* if the models are in Tower folders
  - The list shows each model and its two dates: **✔** replace the old .nwc · **✚** no .nwc yet – just renamed · **⚠** the .nwc is *newer* than the clean file (exported again after cleaning?) – unticked · **✖** open in Navisworks – close it, then *Read again*
  - **▶ Replace**: the old .nwc goes to a **_Replaced\<date time>** folder next to it (or *delete it*), then the .nwd is renamed to .nwc. Tick *keep the .nwd too* to copy instead of rename
  - **↶ Undo last run** puts it all back; a CSV log goes to Exports
- **📂 Sort into folders – lists, drag, here** (new):
  - **📋 From lists…** – each folder = its drawings: paste the numbers (a column from Excel; with or without the revision) or pick a **My set** (it follows the set – drawings added later go in too). Drawings on no list → *Not on a list*. Right-click the grouping to change it
  - **✋ Drag** files onto a folder for your own judgement (what the drawing is used for): click, **Ctrl** / **Shift** for many, drag onto a folder. ✋ shows on them; click ✋ to give one back. The next revision goes to the same folder by itself
  - **✚ New folder** (or ✚ on a folder row) – folders of your own to drag into
  - **Layout:** the 3 steps on the left (**1 Folder · 2 Sort by · 3 Where**), the folders to be made on the right. *Sort by* is grouped: from the MIDP / Register, from the file, yours. Extra buttons are in drop-downs: **✚ Add ▾** (lists, my grouping, new folder), **Into ▾** (pick a folder, here), **View ▾** (open / close all, names back, clear what you dragged)
  - **Into ▾ › Here, in the same folder** – the folders are made inside the folder you sort (Move tidies it; Copy keeps the files at the top too)
  - **★ Saved** keeps the lists, your folders and what you dragged – the next issue is one click
- **📂 Sort into folders** (Folder Check › View, or Bulk Files › *Sort into folders…*, or Check › Actions): files of a folder into new folders
  1. **Folder to sort…** (with subfolders or not)
  2. **Sort by** – tick one or more: **Tower · Typology · Model · Section · Scope · File type** (PDF, DWG, IFC, DWF…) **· Series** (10000, 20000… from the drawing's sequence number – or 1000s / 100s) **· Revision · Part of the number** (e.g. PLN / SEC) **· In the MIDP or not · Month changed**. The ticked ones make the folders in the order you tick them – move a level with **◀ ▶**, take it out with **✕** (e.g. *Tower › Typology › File type*)
     - **Only these file types** (e.g. `pdf, dwg`) and **the latest revision only**
     - **✚ My grouping…** – a new way to sort, no update needed: lines of *folder ← text in the file name* (has / starts with / ends with); what fits no line goes to e.g. *Others*. Right-click it to change it
     - Any extra column of the Drawing Register (e.g. one added later) shows up as a grouping to tick too
     - **★ Saved ▾** – save a sorting (e.g. *Tower > Typology > File type*) and use it again
  3. **Into…** – where the folders go; you see every folder (and its files) first – **click a folder name to rename it** (kept for next time; *Names back to normal* resets) → **Copy** (safe) or **Move**. Nothing is overwritten; **↶ Undo last run** removes the copies (or moves the files back). A CSV log goes in your exports folder
4. **🔎 Find** – where are these drawings? One, many, an Excel / CSV list, or **From My set** – in folders and subfolders
   - **Big or network folders:** a box shows it's still working – files and folders read so far, folders to go, the folder it's in and the time so far – with **Stop**. The circle turns a notch each time a bit more is read, so if it's turning, it's working. The same box shows in **✅ Check**
5. **📝 Review** – the folder is your checklist: mark each drawing Checked / Comments (mark-ups too) / Not OK, with notes
- **🔧 Tools ▾:** the classic **Submission check**, **Names** (naming rule), **Compare** (last submission vs this one), **Superseded** (move old revisions out)
- Tower · Typology · Model is **one compact column** in every list (the model opens with a click; the full name on hover)

### 🏷 Revisions
1. **Check** a folder (subfolders too; **Only a set ▾** limits it to one of My sets – drawings of the set that aren't in the folder show as *missing*) – or **a list**: Excel / CSV (the number and revision columns are found by themselves) or **Paste…** (`A-10101  P02` or `A-10101-P02`, one per line)
2. **Against** the **MIDP** (the Drawing Register's revision) or **a LOD list** (Excel / CSV with a number and a revision) – you choose each time
3. **▶ Check revisions** – every drawing: what's in the folder (all revisions found) against the reference: **✔ Same**, **⚠ Older**, **▲ Newer**, *not in the reference*, *no revision in the name* – with Tower · Typology · Model
- **Show:** *Only what differs* (default) or *Everything* · click a count to see only those · Search · **Export CSV** (in exports)

### Folder Check: the layout

- **One View drop-down** (top left) instead of a row of buttons: **✅ Check** (opens first) · **🔎 Find** · **📝 Review** · *Tools:* Names · *Classic views (now inside Check):* Contents, Groups, Submission check, Revisions, Compare, Superseded
- **Check** has one slim bar: **📂 Folders ▾ · ☰ Checklist ▾ · ⚙ Options ▾ · ▶ Check** and **★ Saved ▾** on the right (run a saved check, save this one, delete)
- After a check: the **counts in one line** (click one = only those) and three drop-downs: **Show ▾** · **Group ▾** · **Actions ▾** (Fix names · Collect from Folder 1 · Move old revisions out · Copy into folders by Tower / Typology / Model · Copy the result · **Excel report** · CSV · Log to Transmittal · Save this check). Only what has something to do is listed
- **Revisions (now in Check):** Checklist ▾ › **The MIDP's revisions** – only the drawings in the folder, each against the MIDP: OK (same) · **⬇ Older than wanted** · **⬆ Newer than wanted** · *Not in the MIDP*. Or **A LOD list** (Excel / CSV with revisions) the same way. For any list, Options ▾ › **Only the drawings in the folder** hides the missing ones
- **Compare (now in Check):** Options ▾ › **Compare with an earlier submission** (pick the last one sent): **🆕 New since the earlier one** · **⬆ Revised** (T0 → T1) · **≠ Changed, same revision** (same name, different file – re-issued without a new revision?) · **➖ Gone since the earlier one**. In the copied report too
- **What moved into Check:** Contents (Checklist: *No checklist*; the older revisions in the folder show next to the one found) · Groups (Group ▾; Copy into folders in Actions) · Submission check (Checklist: Excel / CSV + Actions › Excel report) · Superseded (Actions › Move old revisions out)

### 🚦 Check (Folder Check › Check – was "Checklist" / Check all)

Everything about a folder in one go. Three drop-downs – the rest shows only when it's needed:
1. **Folder(s) to check ▾** – **Add a folder…** (add more: e.g. the PDF folder and the DWG folder), ✕ to take one out, **Include subfolders**
2. **Checklist ▾** – **None** (just the folder), the Submission check's list, an Excel / CSV, **Paste a list…**, or a **My set** from the Drawing Register
3. **Other ▾** – only if you need it: **Each drawing needs** (e.g. `pdf, dwg`; a Format column in the list wins) · **Near matches** (on) · **Names** against your rule · **Folder 1** (where the drawings come from, to Collect)
4. **🚦 Check** → coloured cards (click one to see only those):
   - **✔ OK** · **✖ Missing** · **↻ Wrong revision** · **◐ Missing file type** (pdf there, dwg not)
   - **✎ Incorrect names** – a file that clearly is a drawing on the list but isn't named right. It **counts** for that drawing (quantity, file types) but is **flagged**, with the right name. It finds:
     - the sheet number only: `40440.pdf` → `5013-KEO-T2-ZZ-PLN-INT-40440.pdf` (when the number fits one drawing on the list)
     - Revit's own export name: `Akala - Sheet - 40440 - FLOOR PLAN.pdf`
     - one wrong code: `…-SEC-INT-40442` for `…-PLN-INT-40442` · spaces instead of dashes · extra text around the number
     - a number that fits two drawings (T1 and T2) is asked, not guessed (*Which drawing?*)
     - the revision is left out here (it has its own check)
   - **🏷 Name problems** (your rule in Names) · **➕ Not on the checklist** · **🗑 Old revisions too**
   - with Folder 1: **⬆ Newer in Folder 1** · **↔ Differs from Folder 1** · **📥 Can collect**
   - **Quantity vs list:** checklist count · found (how many with an incorrect name) · missing · complete · files per type · expected count
   - **No checklist:** the drawings in the folder(s) are the list; short names are matched through the Drawing Register
5. After the check, only the buttons with something to do show:
   - **✎ Fix the names…** – renames the flagged files to the drawing number, in the same folder (a revision stays only if the old name had one). You see the list first
   - **📥 Collect from Folder 1…** – copies what's missing into the (first) folder: the right revision and file types
   - **🗑 Move old revisions out…** – into `_Superseded` of each folder
   - **Group** (Tower › Typology › Model) · **Report ▾** (copy for email / Teams · Excel (CSV) · Log to Transmittal)
- **Saved checks** (the row on top) – the folders, checklist and options under a name; one click runs it again

### Submission check

1. **Submission folder…** (include subfolders)
2. **My list (Excel / CSV)…** – any register, transmittal or checklist
   - or **📁 My set ▾** – one of your sets (Drawing Register → My sets) is the list: its drawings with the MIDP's title, Tower, Typology and Model. A set has no revision, so **any revision of the drawing counts as found** (the revision in the folder is noted); pick *Rev (MIDP)* as the Revision column to check against the MIDP's revision instead
   - **Sheet:** it picks the sheet with drawing numbers in Column A (else the one with the most numbers); change it with the **Sheet** picker
   - Works **with or without a heading row** (no heading: Column A = numbers, Column B = description)
   - Rows like **"Residential"** or **"Enlarged drawings"** are read as **category titles**, not drawings – the results show each drawing's category
   - **Tower, Typology, Model** columns (optional): found from the headings, or – with no heading row – from what the cells look like (`Tower 1` / `T1`, `1BRA`, `21000`). Not in your list? They come from the **Drawing Register**
   - A list with only the **number part** (e.g. `10110`) matches any file with that number in its name
   - It guesses the columns; change them if needed:
   - **File name / number** (with or without revision / ending), **Revision**, **File types** (e.g. `pdf, dwg`)
   - **More ▾**: Folder column, Title column, file types every row needs (when the list has no types column)
3. **▶ Check** – every list row gets: ✔ Found · ✖ Missing · ✖ Wrong revision · ✖ Missing file type · ⚠ Wrong folder · ⚠ Listed twice · ⚠ Found with a note (case differs, empty file, old revision also there)
   - ➕ files in the folder that aren't on the list, and a **count by file type** (found / needed)
   - Each drawing shows the **file types found** (e.g. `dwg, pdf`) and its Tower / Typology / Model
   - **Tower / Typology filters**, and **Show ▾ > Summary by tower / typology**: drawings, found, missing, wrong revision, file types and model per group (also in the copied summary and the Excel report)
- **Show:** problems only, missing, wrong revision, files not on the list… Double-click a row to open its folder
- **⬆ Remaining on top** (tick box next to Show, on by default): drawings **not yet in the folder** go to the top under **⏳ Remaining**, then **✔ In the folder** in your list's order
  - Order on top: Missing → Missing file type → Wrong revision. The red number next to it = how many are remaining
  - Untick to keep your list's order. Remembered
- **Report ▾:** Excel report (through Excel, or CSV if Excel isn't there), copy summary for email / Teams, other notes
- **Fix names in Bulk Files** opens the folder in Bulk Files. Folder, list and columns are remembered

### Contents & checklist

**Quick checklist check – what's finished, what's still missing**
1. **Folder...** – the folder to check (subfolders too)
2. **Checklist ▾** – your list:
   - **Paste a list** (quickest): one drawing number per line, copied from Excel or an email. A description after it (tab or two spaces) is kept
   - or your Drawing Register, your Submission check list, or any Excel / CSV
   - **Each drawing needs:** (optional) e.g. `pdf, dwg` – a drawing only counts as finished when it has all of these
3. It opens on **Remaining**. The bar on top shows how far you are:
   - **✔ Finished** (green) · **◐ Lacking** a file type (amber) · **✖ Missing** (red)
   - Buttons: **Remaining** · **Finished** · **Whole checklist** · **In the folder, not on the checklist**
- Matches the drawing number with or without the revision, with a date in front, or with the title after it
- **Export ▾** → CSV of what's shown, or **Copy what's remaining** (for email / Teams)
- Your checklist, the file types needed and the view are remembered


The folder comes first – "what's in here?"

1. **Folder…** (include subfolders). The first time it asks **which list gives the Tower / Typology / Model**:
   - your **Drawing Register**, the list you use in Submission check, **another Excel / CSV list**, or **none** (just drawings and file types)
   - Change it any time with **Reference list ▾**; the columns are guessed and can be changed (Sheet, Number, Description, Tower, Typology, Model)
   - With a **Drawing Register**, any Tower / Typology / Model your list doesn't have comes from the register (even with "none")
   - File names with extra text work too, e.g. `…-10100-T1 - Title.pdf` or `20261101_…-10100-T1.pdf`
2. Each drawing is shown **once**: its revisions (`T1, T2`), **file types** (`dwg`, `pdf ×2`, `rvt`), description, Tower, Typology, Model, folder
   - Top line: drawings, files, found in the list, **not in the list**, more than one revision, and a **count per file type** (click one to show only it)
3. **Show:** every drawing · not in the reference list · more than one revision · **summary by tower / typology** · other files (not drawings). Filters: Tower, Typology, File type, search
- **Export ▾:** CSV, copy summary for email / Teams, check this folder in the Submission check view, open it in Bulk Files. Double-click a row to open its folder

### Review (the folder is the checklist)

For drawings someone sends you **to check**: the folder's own contents become your checklist.
- **📂 Folder to review…** – every drawing becomes one line (its pdf, dwg… with the same name together; untick *one line per drawing* for one line per file). Subfolders included
- **From** / **About** – who sent it and what it is (shown in the report)
- Compact **Twr · Typo · Model** columns from the **Drawing Register**, so you know what you're looking at (a revision or file type on the name is ignored). The Model shows the end of its number (`🔗 INT-21000`, full name on hover) and **opens the model** when it has a link (Path column of your imported list, the models table, or the models folder). Not in the register = `–`. The reports include them too
- Each line: **✔ Checked** · **✎ Comments** · **✖ Not OK** (click again to undo) and a **note**. Typing a note on an unmarked line marks it *Comments*. Your name and the time are kept
- **To check on top** (under its own heading) · **Show** / the coloured counts filter · progress bar
- Double-click a line (or click its **pdf** / **dwg**) to open it · right-click for each file, Show in Explorer, status
- Keys: **↑ ↓** move · **Space** = Checked · **Enter** = open · **N** = type a note
- **↻ Read again** – files that arrived since show **NEW**; a marked file that's no longer there stays listed (*not in the folder now*)
- Remembered: stop any time, carry on later – **Recent ▾** lists every review with its progress. A folder picked in another Folder Check view is *offered* (**Review this folder**), not started by itself
- **Report ▾**: copy as text for email / Teams (Not OK, Comments, Still to check) · **HTML report** (saved in the reviewed folder as `_Review <date>.html`, with links to the drawings) · Excel (CSV) · mark everything shown as Checked · start again

### Contents and Checklist: per group, and My sets

- **📁 My set ▾** (step 2 in Contents, step 1 in Checklist) – one of your **My sets** is the checklist, straight away (it follows the set)
- **Group:** *Tower › Typology › Model* (or Tower › Typology, Typology › Model, Model, Tower) – the result in groups: one line per group with **how many drawings**, a bar, **✔ finished / ⚠ lacking / ✖ missing**
  - Click a group's **▶** to open it (its typologies, models, then the drawings with their status); **Open all / Close all**
  - Works with every Show option – e.g. **Checklist: remaining** grouped = what's still missing per tower / typology
  - In Checklist, the cards still filter (e.g. ✖ Missing, grouped). The grouping is kept for next time

### Groups

- **What a folder holds, grouped** by the drawing details from the MIDP: **Tower › Typology › Model** (or Tower › Model, Typology › Model, Model, Tower)
- Each group shows how many drawings (and typologies / models) it holds
- Click a group (the **▶ arrow**) to open it – the drawings under it show their **revisions** and **file types**. Click again to close. Nothing redraws
- **Open all / Close all**, **Search drawings** (opens the groups that match). Open groups stay open after **Read again**
- Drawings not in the MIDP are in their own group at the end. Double-click a drawing = show it in its folder
- **📁 Copy into folders...** – makes the folders of your grouping (e.g. `T1\1BRA\INT-21000\`) in a **Target folder** and copies (or **moves**) the drawings into them
  - The window shows the **folder tree** with how many drawings and files go in each. **Click a folder name to change it** (e.g. `T1` → `Tower 1`, `INT-21000` → `21000 - 1BR Type A`) – kept for next time; **Names back to normal** undoes them
  - **Revisions:** all, or **the latest only**. Drawings not in the MIDP go into **Others** (rename it, or untick to leave them out)
  - Only what the search shows is copied. Files already there are **never overwritten** (skipped and listed). **Undo last run** deletes the copies (or moves the files back) and removes the empty folders it made
  - Also from **Bulk Files** (step 3): **Sort into Tower / Typology / Model folders...**

### Names

1. **Naming rule** – starts with an ISO 19650 rule (Project-Originator-Volume-Level-Type-Role-Number-Revision). **✎ Change the rule** (per part: any text / N letters / N digits / list of codes / revision) or **Rule ▾ > Set up from an example name**. Keep several rules (one per project)
2. **Folder** (subfolders, only some types)
3. **Check names** – each wrong name says which part is wrong ("Type XX is not an allowed code"). **Export (CSV)**, **Fix names in Bulk Files**
4. **Rename to the rule** – where the right name can be worked out (wrong separator `_` `.` or spaces, lower case, a number too short like `101` → `00101`, `P1` → `P01`), the **Rename to** column shows it, ticked. Untick any you don't want, click **Rename to the rule (N)** – same folder, extension kept. A name that's already taken is skipped (never overwritten). **Undo last rename** puts the old names back. Names it can't guess say *by hand*
5. **Correct names from ▾** (next to the folder) – where the right numbers come from: **the MIDP**, one of **My sets**, or **an Excel / CSV list** you pick (number and revision columns are found by themselves), or *the naming rule only*
   - A file that matches a drawing there gets that number in **Rename to** (*from MIDP / set / list*), even when the name follows the rule but the number is different
   - **Single edit:** each row has a **number box** and a **revision box** – type in them: the revision stays as you type it, only in capitals (`t1` → `T1`). The automatic fix uses as many digits as the revision example in your rule (`T1` → one digit, `P01` → two), or click **MIDP rev C03** to take that revision. Editing ticks the row
   - **Bulk edit** (ticked rows): type a revision → **Set**, **Revision +1** (C01 → C02), **Use MIDP / set / list revision**, **Use … number**, **Reset**, **Tick all shown / Untick all**. **Shift+click** a tick box ticks a range
   - **Rename (N)** shows the new names first and warns about any that still break the rule. Nothing redraws while you edit
   - **One line per file**: point at **⚠** to see why a new name still breaks the rule, and at **What's wrong** to read it in full

### Compare

- **Before** and **Now**: each a folder or a list (Excel / CSV) → **Compare**
- Matched by drawing number: ➕ **New** · ↻ **Revised** (P01 → P02) · ✖ **Removed** · ⚠ **Same revision, file changed** (folders: re-issued without a new revision?) · Unchanged
- **Copy summary** for the email "changes since last issue", or **Export (CSV)**

## Find Drawings

"Where is this drawing?" – for one drawing or a whole list.

- **Its own tab** (side menu › FILES › **Find**), not inside Folder Check any more (2026.12.42)
- **🔒 Read-only** for the folders it searches (company library, history): Find never changes, moves, renames or deletes anything there
- **The one file action – 📥 Copy the files to a folder…** (step 3): copies the **picked** files (nothing picked = all the files shown) into **one folder of yours**
  - **Pick the files like in My sets** (2026.12.43): click a file = just that one · **Ctrl+click** = add / take off · **Shift+click** = all in between · click a **drawing** = all its files · **Ctrl+A** = all · **Esc** = none. Picked rows are highlighted; the count (*5 of 30 picked · all · clear*) sits next to the button. *Latest revision only* / *File type* still narrow the list first
  - A folder **inside** a searched folder is refused – nothing can be put into the library by mistake
  - Already there (the same file) → skipped; a different file with the same name → kept as *… (2)*
  - Long copies show the *still working* box (count, time, the file, Stop); a CSV log goes to Exports (*Find copied_…*)
  - Then **Sort them now?** → Folder Check › **Sort & copy** opens with that folder as *From*

1. **Add folder…** – one or more (e.g. the project folder and an archive), subfolders included
   - **✕** at the front of a folder takes it off the search (long paths are shortened – point at one to see it all). **New search** takes all folders off and empties the drawings box. Nothing is deleted from your drive
   - Big folders are read a little at a time: you see the count go up, and **Stop** if it takes too long
   - Read once, then every search is instant. **Read again** after files change
2. **Drawings to find** – type or paste, one per line (Ctrl+Enter = Find). Or **Load a list (Excel / CSV)…**, or **From the Drawing Register…** (by Tower / Typology / Section)
   - The revision is ignored when searching (`…-10100`, `…-10100-T2` find the same files)
   - A short number like `10270` finds the full number
   - File names with a title after the number or a date in front are found too
3. One line per file: **Drawing · Rev · Type · Location · File name · Tower / Typology**
   - The newest revision is marked **latest** (order T → P → C, the same setting as Superseded)
   - ✖ **Not found** in red for drawings with no file
- **Show:** every file / not found only / found only · **latest revision only** · file type
  - Reads like Explorer finds: folders with **very long paths** (over 260 characters) are read through their short name, folders with their own icon / OneDrive folders are included (only **hidden** folders are left out), and a file whose name just **contains** the number counts (tagged *contains*). A folder that can't be read is **reported** in the summary (point at it for the list)
  - The result: for each drawing its files with the **latest on top** (highest revision, then the newest) – **Rev · Type · File name · Folder · Modified (date, time) · size** – with the drawing (files, folders) and its **Tower · Typology · Model** beside them; a thin line between drawings. Point at a folder for its full path
  - **Column widths:** drag the edge of a column heading to make it wider or narrower (kept for next time); double-click the edge for the normal widths
  - Step 2: the drawings box uses the full width (scrolls, counts the drawings); **Find**, **Clear** and **➕ Add drawings from ▾** (Excel / CSV list, Drawing Register, My sets)
  - **latest revision only** never hides files silently: the summary says how many more are hidden (and how many have **no revision in their name**, e.g. `…-10100.pdf`), with **show all revisions**. Files without a revision show *no rev in name*
- **Copy the folders** (full paths), **Export ▾** (CSV, copy the result). Double-click = open the folder; right-click = open the file, copy the location

## Home

Your dashboard – it only reads what the other tabs saved, and every card opens the right place.
- **Where the work stands** – three pill bars: **My tasks**, **Delegated**, **Drawings** – each split into done (dark), moving (amber) and waiting (grey). Click a bar to open that tab
- **The project card** (amber) – % of the drawings issued, with issued · checked · in progress, and a chip when you have late tasks. Click it for the Register's status view
- When you open Home the cards rise in one after the other, the bars grow and the numbers count up (not on every save – only when you open it)
- **Top cards:** **My day** (due today + late) · **My team** (open delegated work, late, replies waiting on team boards) · **Task status** (open, with a ring: done · doing · to do) · **Sent this month** (transmittals, the last one)
- **Today** · **Waiting on others** · **Next 2 weeks** (every date from every tab, by day; 3+ things on a day in red) · **Done in the last 7 days** (a small bar chart, yours + the team's) · **Team this week** (load bars: green has room, amber 80–100%, red overloaded) · **Last transmittals** · **Recent files**
- **Add a task** at the top (the same quick words as Tasks)
- **📥 Incoming** – **+ Watch a folder** (where drawings arrive: an Incoming folder, an ACC sync folder…). The card stays **small**: one two-line entry per folder – its name and when it was checked, then counts: **32 added · 0 changed · 0 removed · 1,016 existing**. New, changed and removed files (subfolders too) also show on the **bell** – checked when the Toolbox opens and every 10 minutes (when you're not busy), or now with **↻ Refresh**. **Seen** on the line clears the counts
  - **Click the card** (or a folder's line) for the **bigger view**: tabs **Added · Changed · Removed · All files** (the files that exist now, with a search box), added files grouped Today / Yesterday / Earlier, a delegated output marked *🔗 output of T001.2*. Click a file to open it. At the bottom: **Check them in Folder Check** · **Mark as seen** · **Open the folder** · **Stop watching**; the folder drop-down switches between watched folders
- **Your weekly report is ready** – when the report made itself (Settings), a banner on top: **Open** · **Copy for email** · ✕
- **📊 Weekly report** – opens inside Home (was its own tab); **‹ Back to Home** to return

### ◉ Core (Home's first face)

Home opens on the **Core**: a glowing core with your tabs around it as **nodes**, each with its live count (Late in red). The greeting says what needs you: late work, a transmittal with no reply for a week, new files. **▦ Dashboard** (top right) shows the cards and charts instead – **◉ Core** on the Dashboard brings this back; your choice is kept.
- **Watched folders** (under the greeting): each folder with **+new ~changed −removed**, when it was checked, **↻ Refresh** and **+ Watch a folder** – click a folder for the Incoming list (Added / Changed / Removed / All files), as on the Dashboard. The **Incoming** node opens it too
- **Arrange it:** drag a node anywhere (its line follows; saved in `core.json`) · drag it onto the **shelf** to put it away · drag a shelf item up to add it (Week plan, Smart Inbox, Diary, Folder Check…) · **Reset layout**
- **Click a node** = its items (open tasks, delegated items, the last transmittals, new files in Incoming, models, weekly reports) · **double-click** (or *Open … ›*) = its tab
- **Drag an item onto another node** = a job, done in the right tab:

| Drag | Onto | What happens |
|---|---|---|
| a file (Incoming, Reports) | Tasks | a task *Review <file>* |
| | Transmittal | added to a new transmittal |
| | Smart Inbox | ready to be filed |
| | Register | its drawing looked up · Folder Check / Bulk Files: its folder · Diary: its history |
| a task | Delegate | handed out (asks who, if nobody yet) · Week plan: opens the plan · Diary: its history |
| a delegated item | Late | the chase-up messages · Week plan · Delegate: opens it |
| a transmittal | Diary | who sent it, to whom, when · Reports: the weekly report |

- **Drag an item onto the core** (or click it) = what the Toolbox knows: for a file its drawing, revision, last issue (*this one is newer*); for a task its status, due date, who; for a transmittal who, when, reply
- A pair with no job says so and does nothing. The Core follows your theme (copper on Ember)
- **Motion:** the core turns slowly, the glow breathes and the dots flow along the lines – a slow script timer, **only while Home shows the Core** (another tab or the Dashboard: nothing runs) and never while you drag. **Smooth mode = still.** Settings → Speed: **Keep the Core moving** (moves in Smooth mode too; every other tab stays smooth) · **Core in motion** (untick = never moves)

## Transmittal

### 🚀 Issue wizard (the easy way)

**+ New → Issue drawings**, or the **Issue wizard** view. Four steps, nothing goes out until the last one:
1. **What goes out** – **From a folder**, **Paste a list**, or **One of my sets** (Drawing Register). Drawings from a set have no files yet: **Find the files in a folder…** takes the highest revision of each
2. **To whom** – To, Attention, Purpose, Project, Notes. It shows what you last sent them (e.g. *TR-003 on 12 Nov · 14 documents*)
3. **Checks** – cards:
   - **What's new since the last issue to them** – **new** (never sent), **revised**, **already sent** with this revision (**Leave these out**), **lower** than what they have
   - **Revisions** – lower than issued, or a newer revision waiting in the same folder (**Leave them out**)
   - **Names** against your naming rule (**Fix them in Folder Check › Names**)
   - **Titles** missing (**Fill from my list**)
4. **Send** – **One folder to send** (the sheet + each file once; zip it yourself if needed), **A folder** (copies), or **Sheet only** → **Make the transmittal** → *TR-005 is ready* (open the folder / see it in History)

### Replies (optional)

- Only for transmittals that get a reply. **History** → **↩** on the transmittal → date, **status** (A Approved · B Approved with comments · C Revise and resubmit · D Rejected · Noted), comment, a link or file
- The **Reply** column shows *Sent* or *Replied · C*; click the row to see every reply (with its link)
- A transmittal made by **Delegate** shows its tasks' status there too (read-only, e.g. *T001 · In progress (1/3 items)*) – you change it in Delegate

### New transmittal (the full form)

1. Project, **To**, Attention, Purpose of issue, Notes
2. Documents: **From a folder**, **Paste a list**, or Folder Check (Submission check) → Report ▾ → **Make a transmittal** – and **Delegate** makes one for each person by itself. **Fill titles from my list** uses the list set up in Folder Check
3. **Make the transmittal** – Excel issue sheet (CSV without Excel), numbered **TR-001, TR-002…**; tick *also copy the files* to put the files in the transmittal folder
- Under the documents: **since the last issue to (To)** – how many are new, revised, and already sent (**leave them out** in one click)
- **Revision check** (the last column), from the Transmittal log and the files' folder:
  - **⚠ Lower than C01 already issued (TR-001)** – red
  - **⚠ C02 is in the folder – newer than C01** – red (you picked an old file)
  - **Same rev as TR-003 – a re-issue?** – amber · **↑ from C01** – green · **First issue**
  - Order of revisions: P (preliminary) → T (tender) → C (construction) → A (as built), then the number. **Make the transmittal** asks first if anything is red
- **Packages** – *also copy the files into a transmittal folder*, or **one folder to send** (`TR-005_Client_<date> - to send`: the sheet + each file once – a file with the same name as another goes in once; zip it yourself if you need a zip). Neither = the sheet + the log only
- **📜 History** (top) – every transmittal that went out, newest first: date, to, purpose, items, package (📝 log only · 📦 zip · 📁 folder), where it came from (an export, Delegate, this tab). **Search** a drawing number, TR number, company or a word in the notes – matching items are highlighted (*where did A-101 go, and when?*). Filter by package, open the zip / folder / sheet, **Export (CSV)** (one line per item)
- **Log to Transmittal from anywhere** – after an export (Drawing Register list, List lookup, Review report, Compare, Submission check, Check all, close-out pack) it asks **Log this to Transmittal?** – optional:
  - **Not this time** · **Don't ask for "…"** (just that kind of export) · or tick what goes out (all, or a few) → To / Attention / Purpose / Notes → **📝 Log only** (files stay on the shared drive / ACC), **📦 One folder to send** or **📁 Folder** → **Log it**
  - Settings → **Transmittal log**: switch the question off, or **Ask again everywhere**
- **Sent log ▾**: reopen or reuse a past transmittal, numbering / prefix, where transmittals are saved, export the log

## Superseded

- Pick the **printed sheets folder** → **Find old revisions**: for each drawing the latest revision stays, older ones are ticked to move (untick to keep)
- Move to a **"Superseded" folder next to them** or **one central folder** → **Preview and move** → **Undo last move** if needed
- **Options ▾**: revision order (default T, P, C – oldest to newest), folder name, central folder. Never overwrites or deletes

## Project Folders

1. **Template** – one folder per line (`01 WIP\Architecture`), `{PROJECT}` = project name. Starts with an ISO 19650 style tree; **Template ▾**: save, save as new, rename, delete, **copy the folders of an existing project**
2. **Where** – parent folder + project folder name; the preview shows what's new and what's already there
3. **Create the folders** – only missing folders are made, nothing is deleted

## Weekly Report

- **This week / Last week**, tick the parts you want: my work (done, still open, time), delegated work by person (and late items), submissions sent, next week, team load
- **Copy for email / Teams**, **Open as an email**, or **Save** (text + CSV)
- **By itself every week** (Settings → Weekly report): pick the day; it's saved in `exports\Weekly reports` (a page + text), the bell glows and Home shows *Your weekly report is ready*. Not open that day? It's made the next time the Toolbox opens that week

## 📥 Smart Inbox

Sorts loose files into the project's filing folder – **you see everything first, nothing is overwritten, and Undo puts it back**.
1. **Files to sort:** *From a folder…*, *Paste copied files* (Explorer: Shift + right-click › Copy as path, then the button or Ctrl+V), or *From Incoming* (the new files of your watched folders)
2. **Filing folder:** choose the project's folder once (kept)
3. The list shows, per file: the drawing (title from the Drawing Register), its revision, **where it goes and why**, and what else happens
   - **Next to its older revision** – a drawing already filed (same number, same file type) pulls the new revision into the same folder; the **old revision moves to `Superseded`** there (Options)
   - else **your rules** (Rules…): one per line, the first that fits – `pdf, dwf -> Drawings\PDF` · `contains: clash -> Coordination\Clash reports` · `starts: T1- -> Tower 1\{EXT}` ({EXT} {REV} {TOWER} {TYPO})
   - else it's **red** ("no rule fits") – click it to choose a folder · also red: *already there*, *older than P03 already filed*
   - **Names** that break your naming rule (Folder Check → Names) are fixed when that's safe (`t1_zz_dr_a_101_p1` → `T1-ZZ-DR-A-0101-P01`), else flagged
- **Copy … into place** (or Move – Options) files the ticked ones · **↶ Undo the last run** removes the copies / moves everything back, old revisions too
- Every run is noted in the **Project Diary**. Settings and the last run: `inbox.json`

## 📖 Project Diary

One running record, newest first, grouped by day – **who sent what, to whom, and when**.
- It reads what the Toolbox already keeps: **Tasks** (created, done, progress), **People** (Delegate: sent, chased, replies, status, who → who), **Transmittals** (sent, with every drawing and revision, and replies) – and adds **Files** (arrived in a watched folder, filed by the Smart Inbox), week-plan changes and **your own notes** (+ Note: a phone call, a decision)
- **Search in plain words:** `rev C02`, `TR-005`, a drawing number, a name – and `today`, `yesterday`, `this week`, `last week`, `this month`, `last month` (e.g. *last week anna*). Chips: Tasks / People / Transmittals / Files / Notes · From / To dates
- **open** jumps to the task or the tab · **Export PDF** makes a page of exactly what you see (print it to PDF: Ctrl+P › Microsoft Print to PDF), oldest first, in `exports\Diary` – for a meeting, a claim, a handover · Export CSV
- Its own entries are in `diary.json` (the newest 4,000)

## 🏀 Fun

A little break, under its own **FUN** heading in the menu: a slingshot game – **pull the ball back, let go, shoot it into the hoop**.
- **Aim and force:** press on the ball and **drag it back** – the further you pull, the harder the shot (a dotted path and an arrow show where it will go; the arrow turns green when it's on target). Let go to shoot. A hit goes through the net with a *+1*
- **A miss lands on the floor, bounces and rolls around** and stays there (up to 14; the oldest goes) while the next ball is ready at once
- **One ball per file:** put files in the queue (**Browse a file…**, or **📋 Paste files (Ctrl+V)** after *Copy as path* in Explorer) and you see **a ball for each** (up to 15 at a time; the caption says *B-1.pdf (+5 more)*). You **aim once**: the front ball goes, and **every other ball follows exactly the same path**, one after another. They all score or all miss together – each ball that scores counts one file. With no files there's one plain ball with no name
- **Take the shot for me** makes a clean shot · `Enter` on the ball does the same
- **Scored** (this visit) and **all time · best streak** are kept in `fun.json`. The look follows your theme (Ember, Glass…)
- **Copy the files I score into [folder]** (optional, off by default) – each file that scores is **copied** into that folder (never moved; a name already there gets *(2)*). Files dropped from Explorer have no location the Toolbox can see, so they only celebrate

## Settings

- **⚡ Speed** – **Smooth mode** (on by default, every look): no animations, lighter shadows, nothing that repaints the whole window – clicking and scrolling stay quick. Switch it off to get the sliding / fading / counting animations back (nicer on a fast PC). Behind it: the menu isn't rebuilt on every click, Home only reads files that changed, and the folder check (Incoming) **waits while you're clicking or typing** and then checks one folder at a time
  - (Safe Edition: no graphics-acceleration switch – the Toolbox changes no Windows settings)
- **Hover tips** (on by default): point at a tab in the side menu to see what it does. Settings also lists **what each tab does**
- Looks (Light, Dark, Blueprint, Retro 8-bit, Retro Grey, Retro Console, Slate, Slate Light) and text size – every tab follows
- Your name, data folder, Launcher list, Lew's Tracker link, taskbar shortcut
- `Ctrl+1` … `Ctrl+9` switch tabs
- **Weekly report** by itself – on / off and the day, **Make it now**
- **🩺 Health check** – looks over everything and says what needs attention (✔ / ⚠ / ✖), with a fix button where there is one:
  - the program (version, running from a zip?) · the data folder (can it save? inside the program folder?) · data files that can't be read · how old the newest backup is
  - Drawing Register projects · transmittal log files that moved · task folders not found · watched folders and saved checks whose folder is gone · Launcher links not found · the naming rule
- **⬇ Update the Toolbox (safely)** – extract the new version's zip, **Update from a folder…**, pick it:
  1. it checks it really is the Toolbox and shows *Update from 2026.11.16 to …* (warns if the new one is older)
  2. the program you have now is backed up to `Backups\Program <version> <date>` (LewsToolbox.hta, core, tabs, README)
  3. the new program files are copied in – **your data is never touched** – then *Restart the Toolbox now?*
  - **↩ Go back to this version…** – pick an earlier version from the list; the current one is backed up first, so you can always come back

## For whoever maintains this

- **One tab = one file** in `tabs\`. The main window lists every `tabs\*.html` by itself, using the page's
  `<title>`, `<meta name="lt-order">`, `<meta name="lt-group">` (WORK / DRAWINGS / FILES heading, `-` = a line), `<meta name="lt-icon">` and `<meta name="lt-desc">` (the hover tip). Adding or changing a tab needs no other edits
- `tabs\parts\` = pages shown **inside** a tab (not in the menu): Workload and Week plan (in Delegate); Core (in Home); Contents, Review, Naming, Compare (in Folder Check). `LT.appDir()` works from there too; `LT.folderPicked(f)` shares a folder with the other Folder Check views
- `core\lt-refs.js` – references (editor, labels, plain-text lines) used by Tasks and Delegate
- `core\lt-transmittal.js` – making a transmittal (`LT.trMake`), used by the Transmittal tab and by Delegate
- `core\lt-taskfolder.js` – task folders (`LT.tfMake`, `tfAdd`, `tfPaste` (Ctrl+V: file paths copied with Copy as path), `tfSave` = _task.json + Notes.txt + summary HTML/PDF, `tfRead`)
- `core\taskpack-runtime.js` – the HTML task pack page; the Toolbox adds references and the lead's "Assign to" (no curly brackets in its top comments)
- Tasks ↔ Delegate: `LT.main().send("delegate", "from-log", task)`, back with `LT.main().post("tracker", "delegated", …)` (post = no tab switch) and `delegate-feed.json` (code, log, to, tr, progress, status)
- Date boxes: `LT.datePicker(test)` adds the pop-up calendar (dd/mm/yyyy)
- `LT.register()` gives the current Drawing Register for look-ups (`find(number or file name)`)
- Lists are read with `LT.readList` (sheet choice, heading row or none, drawing-number column) and `LT.isCategory` (title rows)
- Each tab runs in its own frame (`application="yes"`), shares `core\lt-core.js` (files, settings, themes, Excel, menus)
  and talks to others only through the main window: `LT.main().send("files", "open-folder", path)`
- Plain JavaScript (ES5) only – the HTA engine is Internet Explorer 11
- `tabs\launcher.html` is made from QuickLaunch's code: `python3 LewsToolboxHTA/tools/build_launcher.py`
- `tests\` runs the pages in Chromium with a pretend Windows (`tests/mock-windows.js`); not shipped in the zip

## Start of the Edge version (2026.12.115)

- A loading screen shows the folder being read and that nothing is changed; **Skip this folder** opens the toolbox without it
- A folder that is gone never blocks the start; the data folder must be readable, or the toolbox says so and does not open empty
- **Folders...** (start screen and folder picker): Forget, Set location. Locations are never guessed

## Linked words in the Notebook (2026.12.116)

- Select words > **Link** (or Ctrl+K, or paste the address over them); nothing selected = new linked words at the cursor
- Web addresses, email addresses, files and folders. Click a link: Open, Change, Copy the address, Remove
- **Copy for email** and print give real links; **Copy as text** puts the address behind the words

## Select all, styles and Tab in the Notebook (2026.12.116)

- **Ctrl+A** = all rows; drag over rows, Shift+click or Shift+arrows = some. Then style, Ctrl+C, Ctrl+X, Tab, Delete work on all of them (Ctrl+Z undoes)
- **Font, size, colour, bold, italic, underline, highlight** on the words or rows selected, titles too. Nothing selected: font and size are for the whole notebook. Colour > Clear all styles
- **Tab** at the start of a row = one level in; after words = the words behind it line up under the same title. In the email that is a table without lines

## Web links in the Edge version (2026.12.117)

- A web link opens in a new Edge tab, only right after a click. Before, it was only copied. Files and folders work as before
- Tables on a small window: only as many columns stay fixed as fit in 3/4 of the box, the others scroll along

## Copy latest (2026.12.118)

- Folder Check > Tools > **Copy latest** (`tabs/parts/latest.html`, settings `latest.json`), also a button in Sort & copy
- Folder A, folder B, a list (whole MIDP / My set / pasted), one central superseded folder outside B
- Newer revision, or the same revision with a newer date: copied to where the old one sits. The revision in the list decides; if A doesn't have it, nothing is copied and it is shown
- B is read with its subfolders. Old file out first, then the new one in; if that fails the old one goes back. Undo = File History

## Building: unit layouts from DXF (2026.12.121)
- **Set up > 3 Layout of each unit type:** pick a folder with one DXF per unit type, named like the unit (`2BRA.dxf`, `Tower 1 - 2BRA.dxf`). Check, then *Use these layouts*
- Reads ordinary (ASCII) DXF: lines, polylines, arcs, blocks, texts. Not DWG, RVT, PDF or binary DXF
- Layers are recognised by name (WALL, DOOR, GLAZ, AREA ...); others are chosen by hand once and remembered. Switched-off layers are left out
- Revit: a view with only walls, doors, windows and room names; export rooms as polylines
- Every building has its own layouts, in `building-layouts.json`. The DXF files are only read
- *Mirror this unit* works for that unit on all levels of its line in Set up; *Turn* picks the side with the windows
- Units are fitted to the depth of the drawn floor; their place on the floor is not the real plan yet

## Building: time of day, model view, floors and rooms (2026.12.120)
- **Edge version.** Time slider 4:30 - 8:30 PM (sun, sky, windows, street lamps); city, garden and streets around the towers
- **Highlight floors:** list of all levels with heights; point = the floor lights up on the tower, click = floor card, *Open this floor* or a second click opens it
- **Rooms:** pick a unit, click a pin or *Step inside*. Four sample rooms (own renders, `yard\rooms\*.webp`), marked as samples. *Explore* goes there directly
- **View:** realistic / model in grey / both; front, corner, back, from above, from the street; turn slowly on or off
- **Set up:** optional place, outlook, floor to floor, ground floor level, and a height per line. Heights are only counted from what is typed
- **Present** also shows day to night, the floors one by one, and the rooms

## Adding a folder by its path, Edge version (2026.12.119)

- A path pasted in the folder window (`#bxPath`) goes along with **Add this folder**: copied to the clipboard, the Windows window starts in the nearest known folder, the location isn't asked again
- The picked folder must have the same name as the path (or, when its place is known, be exactly that folder), else it isn't added
