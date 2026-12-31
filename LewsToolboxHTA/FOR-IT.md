# Lew's Toolbox (Safe Edition): information for IT

This note describes what the program does on a PC, so IT can review it and decide whether it may be used.
It does not ask for any exception or change to security settings.

## What it is

- A desktop HTML Application (`LewsToolbox.hta`), opened by Windows' own `mshta.exe`.
- All code is plain, readable HTML and JavaScript in this folder (`LewsToolbox.hta`, `tabs\`, `core\`).
  There is no compiled code, no installer, no DLL and no executable of its own.
- It is used for BIM document management: drawing registers (MIDP), checking folders of drawings,
  tasks, delegating work to colleagues and transmittals.
- It runs with the user's normal rights. It needs no admin rights and installs nothing.

## What it does NOT do

| Area | Safe Edition |
| --- | --- |
| PowerShell, cmd, cscript / wscript, batch or other scripts | **Never started.** No `WScript.Shell.Run` / `Exec` anywhere in the code |
| Hidden or background programs | **None.** No hidden browser, no hidden Word. Excel is the one exception: it is opened invisibly to read and write workbooks (see below) |
| Internet / network requests | **None.** No HTTP requests, downloads, uploads, web icons or telemetry. Links are opened only when the user clicks them, in the user's normal browser (in the Edge version: a new tab, since 2026.12.117) |
| Registry | **No reads, no writes, no deletes** |
| Shortcuts, start-up entries, scheduled tasks, services | **None created** |
| Changing its own files | **Never.** The program does not rewrite its own `.hta` / `.js` files |
| Code built or loaded at run time (`eval`, `new Function`, scripts read from files) | **None** |
| Scrambled / encoded content | **None.** Files it writes (including the HTML "task packs" sent to colleagues) are plain, readable text |
| Credentials, passwords, tokens | **Not read, stored or sent** |

The test suite (`tests\t63-safe-edition.js`, kept with the source) scans every program file for the items above
(PowerShell, `.Run(`, `.Exec(`, registry calls, `CreateShortcut`, `eval` / `new Function`, HTTP requests, hidden-browser switches,
scrambling) and fails if any of them appears.

## Windows components it uses, and why

| Component | Used for |
| --- | --- |
| `Scripting.FileSystemObject` | Reading and writing files and folders the user works with: drawing folders they pick, the Toolbox data folder, exports |
| `ADODB.Stream` | Reading and writing **local** text files as UTF-8 (JSON data files, CSV). Never used with a URL |
| `Shell.Application` | Opening a file, folder or link the user clicked, visibly (`ShellExecute` / `Explore`), and the folder-picker dialog |
| `WScript.Shell` | Only `ExpandEnvironmentStrings` (e.g. `%TEMP%`) and `SpecialFolders` (e.g. Desktop). **No `Run`, no registry** |
| `Excel.Application` | Reading the user's Excel lists (MIDP, model list) and writing Excel exports. Excel opens invisibly, does the job and closes |
| `Outlook.Application` | "Email it": creates a **draft** that is shown to the user (`Display`). It **never sends** by itself |
| `window.clipboardData` (text only) | "Paste files": reads file paths the user copied with Explorer's *Copy as path* |

## Files it writes

- **Its data folder.** By default this is `LewsToolbox-data` next to the program, or a folder the user picks in Settings.
  It holds JSON data files, backups and exports.
- **Folders the user chooses:** task folders, transmittal folders, copies of drawings, and exports (Excel, CSV, HTML).
- **One icon file:** `C:\Users\Public\Documents\LewsToolbox\LewsToolbox.ico` (a copy of its own icon, for the taskbar).
- **Live yard feed:** `yard-feed.js` (the user's Tracker tasks as plain data, in the data folder) and `yard\yard-where.js` (one line: where that file is), rewritten when the Tracker saves. They are read only by the Live yard page.
- **Nothing** in system folders, Program Files or the registry. There are no temporary scripts.
- **ACC (Autodesk Desktop Connector) folders:** the Toolbox never talks to ACC or Autodesk servers. When the user copies into a
  Desktop Connector folder it is a plain Windows file copy; Desktop Connector does the upload. In those folders the Toolbox asks first,
  never makes "(2)" duplicate copies, copies over a same-name file so ACC keeps a new version, skips paths over 240 characters and file
  types Desktop Connector won't upload, and copies in batches with a pause (Settings › ACC folders).

## Live yard (3D view of the user's tasks)

- `yard\yard.html` is a local web page that shows the Tracker tasks as trucks in a 3D yard. It opens in the user's default browser
  (Edge / Chrome) from the Live yard tab, or inside the tab in the Edge version of the Toolbox. It only reads; it changes nothing.
- `yard\building.html` (2026.12.112) draws the project's levels and units in 3D the same way, inside the Building tab of the Edge version. It gets its data from the tab, reads and writes no files, and opens nothing. Since 2026.12.120 it also shows 12 ordinary pictures (WebP) of four sample rooms from `yard\rooms`; in the Edge version they are inside the page. Nothing is downloaded. Since 2026.12.121 the Building tab can read DXF drawings (plain text) from a folder the user picks; the files are only read, and the room layouts are kept in `building-layouts.json` in the data folder.
- It uses **Three.js r128** (MIT licence), a 3D drawing library, kept as a local file `yard\three.min.js`. The library's own
- **No internet at all (2026.12.93):** copies 2026.12.87–.92 of `yard.html` asked Google Fonts (`fonts.googleapis.com`) for a typeface when the page opened. That link has been removed; the page now uses the fonts already on the PC. Nothing else in the page reaches the internet.
  file-download functions are switched off in this copy (they throw "Safe Edition: no downloads"); the yard never downloads anything.
- The Toolbox opens the page with the normal "open with the default app" call. It never starts a browser by name or uses the command line.

## Edge ↔ HTA link ("HTA engine", 2026.12.89) – OFF unless the user switches it on

- Purpose: the user works in the Edge version (`LewsToolbox-Web.html`); for three jobs a browser can't do, it asks the HTA, which is open on the same PC.
- How: the Edge page writes a small JSON "job ticket" into the user's own data folder (`engine\requests\`). The HTA checks that folder every 2 seconds **only when Settings › HTA engine is ticked**, deletes each ticket, checks it and (by default) asks the user OK / Cancel.
- Allowed jobs, nothing else: open an existing document or folder with its normal program (the same Windows "open" call the HTA already uses), show it in Explorer, make an Outlook draft that the user sends themselves.
- Refused without asking: any other job, programs and scripts (only a fixed list of document types opens: pdf, dwg, dxf, dwf, dgn, rvt, rfa, rte, rft, nwd, nwc, nwf, ifc, skp, 3dm, Office files, csv, txt, msg, eml, pictures, zip), web links, relative or odd paths, files that don't exist, tickets older than 2 minutes.
- No command line, no PowerShell, no scripts are started; no network; nothing is hidden. Every job (done or refused) is written to `exports\engine-log.csv`.
- The HTA writes `engine\alive.json` (a time stamp) while the engine is on, so Edge knows it can hand jobs over. Switched off / closed = Edge copies the path instead.

## Map (2026.12.88)

- `tabs\parts\map.html` (shown inside the Tasks tab since 2026.12.93) draws the user's tasks as a picture (HTML canvas) inside the Toolbox. It reads `tracker.json` and `delegate-feed.json` only.
- No library, no internet, no new files. A status button on the map hands the change to the Tasks tab, which saves it as usual.

## Things that run by themselves

- **Every 10 minutes while the program is open:** checks the folders the user chose to watch, using
  `FileSystemObject` to list files only. If the user turned it on, it also makes the weekly report (an HTML file in the exports folder).
- Nothing runs when the program is closed.

## "Task packs" sent to colleagues

- These are single HTML files: the task list as plain JSON in a `<script type="application/json">` tag,
  plus readable JavaScript that shows it in the browser.
- The page keeps the colleague's ticks in the browser's own local storage, and lets them save a reply file.
- It makes no network requests and does not run any program.

## Removed in the Safe Edition (compared with earlier versions)

1. Hidden PowerShell (zips, clipboard screenshots, sounds, and the Launcher's script runner, which used `-ExecutionPolicy Bypass`).
2. A hidden Edge / Chrome (`--headless`), and Word in the background, both used to make PDFs.
   The user now prints to PDF themselves (Ctrl+P > Microsoft Print to PDF).
3. The registry setting for graphics acceleration (`HKCU\...\FEATURE_GPU_RENDERING\mshta.exe`).
   If an earlier version set it, it can be removed by hand.
4. Making shortcuts to `mshta.exe`, and the program rewriting its own `.hta` file to fix its icon.
5. Scrambled (XOR / base64) task packs, which were unpacked with `new Function`.
6. Loading a script file with `new Function`, and `eval` of saved lists.
7. Website icons loaded from the internet (Google favicons).

Older copies of the program (including the separate `QuickLaunch.hta`) still contain these and should be deleted.
Older versions may also have left a `helper.ps1` file in the Launcher's data folder: the Safe Edition deletes it when it starts.

## Taskbar shortcut (made by the user)

- The program makes **no** shortcut. Settings only *shows* the steps and the text for a shortcut the user can make by hand in Windows:
  target `%WINDIR%\System32\mshta.exe "<folder>\LewsToolbox.hta"`, Start in `<folder>`, icon `<folder>\LewsToolbox.ico`.
- **Window icon:** Windows needs a full path for an HTA's icon, so `LewsToolbox.hta` points at `C:\Users\Public\Documents\LewsToolbox\LewsToolbox.ico`. Each time the program opens it copies its own `LewsToolbox.ico` there (if missing or changed). That is the only file it writes outside the folders the user chooses; it is an icon, not code.
- This is the normal way to pin an HTA to the taskbar with its own icon. If IT prefers, IT can make or refuse this shortcut.

## How to check

- Every file is plain text, so you can search the folder for `powershell`, `.Run(`, `Reg`, `http`, `eval`, `new Function`.
- `tests\t63-safe-edition.js` is the automatic version of that check.
