# DocVault – personal document vault

Scan, file, find and send your family's documents from your phone or PC, with no app to install.

- **Files:** your own Google Drive, in a `DocVault` folder
- **List of documents:** a Google Sheet (`DocVault-Index`)
- **Auto-sorting:** Gemini reads each document and suggests the name, folder and dates
- **App:** a Google Apps Script web app (3 files in `app/`)

---

## Set up (about 20 minutes, one time)

### 1. Protect your Google account first
- Turn on **2-Step Verification**: myaccount.google.com → Security
- Better still, add a **passkey** on the same page
- Everything else depends on this account staying safe

### 2. Create the project
1. Go to **script.google.com** → **New project**
2. Click "Untitled project" and rename it to `DocVault`
3. Click ⚙ **Project Settings** → tick **Show "appsscript.json" manifest file in editor**

### 3. Paste in the 3 files
1. Go back to the **Editor** (`< >` icon)
2. **Code.gs:** delete what's there, then paste in all of `app/Code.gs`
3. **appsscript.json:** paste in all of `app/appsscript.json`
4. Click **+** → **HTML** → name it `Index` (not `Index.html`), then paste in all of `app/Index.html`
5. Click 💾 **Save**

### 4. Connect Gemini (optional, but this is what sorts your files)
1. Go to **aistudio.google.com** → **Get API key** → **Create API key**
2. Set up **billing** for that key (the paid plan)
   - On the free plan, Google may use what you send to improve its products
   - On the paid plan, it doesn't. A few documents a month costs pennies
3. In Apps Script: ⚙ **Project Settings** → **Script Properties** → **Add script property**
   - Property: `GEMINI_API_KEY`
   - Value: your key
4. Optional: add `GEMINI_MODEL` to choose a different Gemini model. The default is `gemini-2.5-flash`
- Without a key the app still works; you fill in the details yourself

### 5. Run the setup once
1. In the Editor, pick `setup` in the function list → **Run**
2. Google asks for permission → choose your account
3. You'll see "Google hasn't verified this app". That's normal, because it's your own app
   - Click **Advanced** → **Go to DocVault** → **Allow**
4. Check Google Drive: you should now have a `DocVault` folder with all its sub-folders

### 6. Publish it, just for you
1. **Deploy** → **New deployment** → ⚙ → **Web app**
2. **Execute as:** Me
3. **Who has access:** **Only myself**. This is important, so don't change it
4. **Deploy** → copy the **Web app URL**

### 7. Put it on your phone and PC
- **Phone:** open the URL in Chrome or Safari, signed in to the same Google account
  - iPhone: Share → **Add to Home Screen**
  - Android: ⋮ → **Add to Home screen**
- **PC:** open the URL in Chrome or Edge, then bookmark it or pin it to the taskbar
- **First open:** a short intro plays, then your documents appear. There's no PIN until you switch it on in **Settings**
- If you see "Sorry, unable to open the file", you're signed in to more than one Google account in that browser
  - Use the link with **/u/1/** after `/macros/` (try /u/2/ if 1 doesn't work) and bookmark the one that opens
  - Or use a browser profile with only this account
  - Once the app is open, **View** and **Download** work inside the app, so they always use the right account

### Updating the app later
- Paste in the new code (all 3 files) → 💾 **Save**
- **Deploy** → **Manage deployments** → ✏ → **Version: New version** → **Deploy**
- The URL stays the same. Close and reopen the app on your phone to get the new version

### Using the app
- **Bottom bar (phone) / left menu (PC):** Home · All files · **+** (scan or upload) · Alerts · Settings
- **All files:** every document in one list. Filter by person and folder, search, sort, group by person or folder, and switch on **Old copies** to see archived versions
- **View:** opens the document inside the app (PDF pages and photos), with zoom
- **Download:** saves the file straight to your phone or PC. The file starts loading as soon as you open a document, so it's quick
- **Send:** your phone's apps (WhatsApp, Mail), email as an attachment, or time-limited access
- **Settings:** 4 themes (Slate, Sandstone, Midnight, Graphite), animations on/off, app PIN on/off
- **PC:** you can drag a file onto the window to add it

---

## How files are organised in Drive

Each family member has their own folder. Inside, the same folders every time:

```
DocVault/
├── 00_Inbox                      Not sure whose / what it is yet – you decide
├── 01_Lew/
│   ├── 01_ID-and-Travel/         Passport, Driving-Licence, Birth-and-Certificates, Visas-and-Residency, Other
│   ├── 02_Work-Cards/            CSCS, SMSTS-SSSTS, Training-Certificates, Employment, Other
│   ├── 03_Money-and-Tax/         Payslips/2026, Bank-Statements/2026, Tax/2026, Pension/2026, Other
│   ├── 06_Medical/               Records, Prescriptions, Other
│   └── 07_Career/                CV, Portfolio, Cover-Letters, References, Other
├── 02_Melliea/                   (same folders)
├── 03_Ella/                      (same folders – usually ID, Medical)
├── 04_Family-Shared/             House, Car, joint bills and accounts
│   ├── 04_House/                 Mortgage-or-Tenancy, Council-Tax, Bills-and-Utilities/2026, Insurance, Other
│   └── 05_Car/                   V5C-Logbook, MOT-and-Service, Insurance, Other
├── 99_Archive/                   Old or replaced copies – same layout per person
└── DocVault-Index                Google Sheet: one row per document (with a Person column) + activity log
```

- **Folders are only made when needed:** Drive stays tidy, with no empty folders
- **Whose document?** Gemini reads the name on it. You confirm by tapping Lew, Melliea, Ella or Family
- **File names:** `YYYY-MM-DD_Person_Folder_Subfolder_Detail.pdf`
  - Example: `2026-12-01_Melliea_Career_CV.pdf`
  - Example: `2026-11-30_Lew_Money_Payslips_November.pdf`
- **In the app:** tap a name at the top to see only that person's documents. "Everyone" shows all
- **Only one current copy, per person:** for passport, driving licence, CSCS, SMSTS, V5C, CV and Portfolio
  - Saving a new one moves only that person's old copy to `99_Archive`
- **CV and Portfolio updates:** open the current one → **Upload new version**
  - The old one is kept under **Previous versions**
- **Year folders:** documents that arrive every month go under the year
- **Duplicate warning:** uploading the exact same file twice shows a warning
- **Multi-page scans:** saved as one PDF
- **Moving files:** do it in the app. If you move or rename a file in Drive by hand, the daily check updates the list
- **Changing the family list:** edit `PEOPLE` at the top of `Code.gs`
  - Add a new family member as a new line (next number, e.g. `05_Name`)
  - Add surnames or full names in `names` so Gemini can match them
- **Changing folders:** edit `STRUCTURE` at the top of `Code.gs`

---

## Security

| Risk | What protects you |
|---|---|
| Someone else opens the app link | It's set to **Only myself**, so Google refuses anyone who isn't signed in as you |
| Someone gets into your Google account | **2-Step Verification or a passkey** (step 1) |
| Someone picks up your unlocked phone or PC | Your phone/PC screen lock. **App PIN** is optional: switch it on in Settings and DocVault asks for it every time it opens (it's off for now, while testing) |
| Someone guesses the PIN | 5 wrong tries locks the app for 15 minutes, and you get an **email alert** |
| A file is shared by mistake or made public | **Daily privacy check** (7 am): removes any public link or unknown person and emails you |
| A share is forgotten | Shares are for one named Google account and **end on their own** (1–30 days) |
| Gemini keeping your data | Use the **paid** Gemini plan (step 4) |
| Not knowing what happened | The **activity log** (Settings, and the `Log` tab in the sheet) records unlocks, wrong PINs, saves, shares and emails |

**Good habits**
- Keep a screen lock (PIN or Face ID) on your phone and PC
- Don't stay signed in to Google on shared or work PCs
- Lost your phone? Sign it out at **myaccount.google.com/device-activity**
- Want to share a whole folder with someone, such as your partner?
  - Add a script property `ALLOWED_PEOPLE` = their email
  - Otherwise the daily check removes them

**Forgot your PIN?**
- Apps Script → ⚙ Project Settings → Script Properties → set `PIN_ON` to `0` (or delete `PIN_HASH`)
- The next time you open the app, it asks you to create a new PIN
- Only you can do this, because it needs your Google login

**Limits (honest)**
- The PIN protects the **app**. Someone with full access to your unlocked Google account could still open Google Drive directly, which is why step 1 matters most
- Files are encrypted by Google, but not hidden from Google itself

---

## Test checklist

- [ ] Intro plays → home screen shows the family and 7 folders
- [ ] Phone: **Scan** → take 2 photos → **Done** → Gemini fills in the details → **Save**
- [ ] The file appears in Drive under the right folder, with the right name, and as a new row in the sheet
- [ ] **Upload file** from the PC (a PDF)
- [ ] Search finds it by a word in the name or tags
- [ ] Open it → **View** shows the pages inside the app → **Download** saves it → **Send** → Email (send to yourself)
- [ ] **All files** → filter by Melliea, then by Career → only her CVs show
- [ ] **Settings** → try each theme
- [ ] **Edit / move** it to a different folder, then check Drive
- [ ] Scan a new CSCS card → the old one moves to `99_Archive`
- [ ] Later, when you want it: **Settings → App PIN** on → close and reopen → it asks for the PIN
