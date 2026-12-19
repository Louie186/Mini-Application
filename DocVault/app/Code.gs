/**
 * DocVault – personal document vault
 * Google Apps Script web app: Google Drive (files) + Google Sheet (index) + Gemini (auto-sort)
 *
 * Security model
 *  - Web app runs as you and only your Google account can open it (see appsscript.json)
 *  - Optional 6-digit app PIN (off until you switch it on in Settings): hashed, 5 wrong tries = 15 min lock-out + email alert
 *  - Every action needs a session issued by the server (6 hours)
 *  - Files are kept private; a daily check removes any public link or unknown person
 */

const CFG = {
  ROOT_NAME: 'DocVault',
  INDEX_NAME: 'DocVault-Index',
  PENDING: '_Pending',
  INBOX: '00_Inbox',
  ARCHIVE: '99_Archive',
  SESSION_MIN: 360,
  MAX_TRIES: 5,
  LOCK_MIN: 15,
  MAX_MB: 25,
  REMIND_DAYS: [60, 30, 14, 7, 1, 0],
  MODEL_DEFAULT: 'gemini-2.5-flash'
};

const STRUCTURE = [
  { folder: '01_ID-and-Travel', label: 'ID & Travel', short: 'ID', color: 'lilac',
    subs: ['Passport', 'Driving-Licence', 'Birth-and-Certificates', 'Visas-and-Residency', 'Other'] },
  { folder: '02_Work-Cards', label: 'Work Cards', short: 'Work', color: 'peach',
    subs: ['CSCS', 'SMSTS-SSSTS', 'Training-Certificates', 'Employment', 'Other'] },
  { folder: '03_Money-and-Tax', label: 'Money & Tax', short: 'Money', color: 'mint',
    subs: ['Payslips', 'Bank-Statements', 'Tax', 'Pension', 'Other'] },
  { folder: '04_House', label: 'House', short: 'House', color: 'blue',
    subs: ['Mortgage-or-Tenancy', 'Council-Tax', 'Bills-and-Utilities', 'Insurance', 'Other'] },
  { folder: '05_Car', label: 'Car', short: 'Car', color: 'lemon',
    subs: ['V5C-Logbook', 'MOT-and-Service', 'Insurance', 'Other'] },
  { folder: '06_Medical', label: 'Medical', short: 'Medical', color: 'pink',
    subs: ['Records', 'Prescriptions', 'Other'] },
  { folder: '07_Career', label: 'Career', short: 'Career', color: 'teal',
    subs: ['CV', 'Portfolio', 'Cover-Letters', 'References', 'Other'] }
];

// Family members. Each gets a top folder in Drive. "names" = other names that appear on their documents
// (surname, full name) so Gemini can tell whose document it is. Add or rename people here.
const PEOPLE = [
  { id: 'Lew', folder: '01_Lew', color: 'blue', names: [] },
  { id: 'Melliea', folder: '02_Melliea', color: 'pink', names: [] },
  { id: 'Ella', folder: '03_Ella', color: 'lemon', names: [] },
  { id: 'Family', folder: '04_Family-Shared', color: 'mint', names: [], shared: true }
];

// Sub-folders split by year (things that arrive every month / year)
const YEARLY = ['Payslips', 'Bank-Statements', 'Tax', 'Pension', 'Bills-and-Utilities'];
// Sub-folders where only the newest copy is "current" (older one goes to Archive)
const SINGLE_CURRENT = ['Passport', 'Driving-Licence', 'CSCS', 'SMSTS-SSSTS', 'V5C-Logbook', 'CV', 'Portfolio'];

const COLS = ['Id', 'Title', 'Person', 'Folder', 'Subfolder', 'DocDate', 'ExpiryDate', 'Tags', 'FileName',
  'MimeType', 'SizeKB', 'Md5', 'Added', 'Status', 'Notes', 'SharedWith', 'ShareUntil'];

/* ------------------------------------------------------------------ */
/* Web app entry + one-time setup                                      */
/* ------------------------------------------------------------------ */

function doGet() {
  ownerGuard_();
  if (props_().getProperty('SETUP_DONE') !== '1') setup();
  const p = props_();
  const pinOn = pinOn_();
  const boot = {
    token: pinOn ? '' : newToken_(),          // PIN switched off: open straight away
    pinOn: pinOn,
    hasPin: !!p.getProperty('PIN_HASH'),
    lockedUntil: Number(p.getProperty('LOCKED_UNTIL') || 0),
    prefs: prefs_()
  };
  const t = HtmlService.createTemplateFromFile('Index');
  t.boot = JSON.stringify(boot).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle('DocVault')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .addMetaTag('apple-mobile-web-app-capable', 'yes')
    .addMetaTag('theme-color', '#0F172A');
}

/** Run once from the editor: makes folders, index sheet and the daily job. Safe to run again. */
function setup() {
  const root = getRoot_();
  child_(root, CFG.INBOX);
  child_(root, CFG.ARCHIVE);
  child_(root, CFG.PENDING);
  PEOPLE.forEach(p => child_(root, p.folder));   // category folders are made when first used
  sheet_();
  logSheet_();
  const p = props_();
  if (!p.getProperty('GEMINI_MODEL')) p.setProperty('GEMINI_MODEL', CFG.MODEL_DEFAULT);
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'dailyJobs')) {
    ScriptApp.newTrigger('dailyJobs').timeBased().everyDays(1).atHour(7).create();
  }
  p.setProperty('SETUP_DONE', '1');
  return 'DocVault is set up: ' + root.getUrl();
}

/* ------------------------------------------------------------------ */
/* Lock: PIN + sessions                                                */
/* ------------------------------------------------------------------ */

/** The PIN is off until you switch it on in Settings (PIN_ON = 1). */
function pinOn_() {
  const p = props_();
  return p.getProperty('PIN_ON') === '1' && !!p.getProperty('PIN_HASH');
}

function appStatus() {
  ownerGuard_();
  const p = props_();
  return {
    pinOn: pinOn_(),
    hasPin: !!p.getProperty('PIN_HASH'),
    lockedUntil: Number(p.getProperty('LOCKED_UNTIL') || 0),
    now: Date.now(),
    hasGemini: !!p.getProperty('GEMINI_API_KEY')
  };
}

function createPin(pin) {
  ownerGuard_();
  validPin_(pin);
  const p = props_();
  if (pinOn_()) throw new Error('A PIN is already set.');
  const salt = Utilities.getUuid();
  p.setProperties({ PIN_SALT: salt, PIN_HASH: hash_(String(pin), salt), FAILS: '0', PIN_ON: '1' });
  log_('PIN created', '');
  return { token: newToken_() };
}

function unlock(pin) {
  ownerGuard_();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = props_();
    const until = Number(p.getProperty('LOCKED_UNTIL') || 0);
    if (Date.now() < until) {
      throw new Error('Locked after too many wrong tries. Try again at ' +
        Utilities.formatDate(new Date(until), tz_(), 'HH:mm') + '.');
    }
    if (hash_(String(pin), p.getProperty('PIN_SALT')) === p.getProperty('PIN_HASH')) {
      p.setProperty('FAILS', '0');
      log_('Unlocked', '');
      return { token: newToken_() };
    }
    const fails = Number(p.getProperty('FAILS') || 0) + 1;
    if (fails >= CFG.MAX_TRIES) {
      p.setProperties({ FAILS: '0', LOCKED_UNTIL: String(Date.now() + CFG.LOCK_MIN * 60000) });
      log_('LOCKED OUT', fails + ' wrong PINs in a row');
      alert_('DocVault: wrong PIN entered ' + fails + ' times',
        'Someone entered the wrong DocVault PIN ' + fails + ' times (' + new Date() + ').\n' +
        'The app is locked for ' + CFG.LOCK_MIN + ' minutes.\n\n' +
        'If this was not you:\n' +
        '1. Change your Google password\n' +
        '2. Sign out unknown devices: https://myaccount.google.com/device-activity\n' +
        '3. Change your DocVault PIN in Settings');
      throw new Error('Too many wrong tries. Locked for ' + CFG.LOCK_MIN + ' minutes.');
    }
    p.setProperty('FAILS', String(fails));
    log_('Wrong PIN', 'try ' + fails);
    throw new Error('Wrong PIN. ' + (CFG.MAX_TRIES - fails) + ' tries left.');
  } finally {
    lock.releaseLock();
  }
}

/** With the PIN off, the app asks for a fresh session when an old one runs out. */
function openSession() {
  ownerGuard_();
  if (pinOn_()) throw new Error('LOCKED');
  return { token: newToken_() };
}

/** Every app action goes through here: checks owner + live session first. */
function api(token, method, args) {
  ownerGuard_();
  checkToken_(token);
  const fn = API_[method];
  if (!fn) throw new Error('Unknown action.');
  return fn.apply(null, args || []);
}

const API_ = {
  list: () => listDocs_(),
  file: id => getFile_(id),
  prefs: p => savePrefs_(p),
  pinOff: () => { props_().setProperty('PIN_ON', '0'); log_('PIN switched off', ''); return true; },
  analyze: f => analyze_(f),
  save: (tempId, d) => save_(tempId, d),
  cancel: tempId => cancelPending_(tempId),
  update: (id, d) => update_(id, d),
  archive: id => archive_(id),
  email: (id, to, msg) => emailDoc_(id, to, msg),
  share: (id, email, days) => shareDoc_(id, email, days),
  unshare: id => unshare_(id),
  log: () => recentLog_(),
  changePin: (oldPin, newPin) => changePin_(oldPin, newPin),
  lock: token => { CacheService.getUserCache().remove('s_' + token); log_('Locked', ''); return true; }
};

function changePin_(oldPin, newPin) {
  const p = props_();
  if (hash_(String(oldPin), p.getProperty('PIN_SALT')) !== p.getProperty('PIN_HASH')) {
    log_('PIN change failed', 'wrong current PIN');
    throw new Error('Current PIN is wrong.');
  }
  validPin_(newPin);
  const salt = Utilities.getUuid();
  p.setProperties({ PIN_SALT: salt, PIN_HASH: hash_(String(newPin), salt) });
  log_('PIN changed', '');
  alert_('DocVault: PIN changed', 'Your DocVault PIN was changed (' + new Date() + '). If this was not you, change your Google password now.');
  return true;
}

function prefs_() {
  try { return JSON.parse(props_().getProperty('PREFS') || '{}'); } catch (e) { return {}; }
}

function savePrefs_(p) {
  const cur = prefs_();
  if (p && ['slate', 'sandstone', 'midnight', 'graphite'].indexOf(p.theme) >= 0) cur.theme = p.theme;
  if (p && typeof p.motion === 'boolean') cur.motion = p.motion;
  props_().setProperty('PREFS', JSON.stringify(cur));
  return cur;
}

/** Sends the file itself to the app, so it can be shown and downloaded without opening Google Drive. */
function getFile_(id) {
  const row = findRow_(id);
  const file = DriveApp.getFileById(row.Id);
  let blob = file.getBlob();
  let mime = blob.getContentType();
  if (/^application\/vnd\.google-apps/.test(file.getMimeType())) {
    blob = file.getAs('application/pdf');
    mime = 'application/pdf';
  }
  const bytes = blob.getBytes();
  if (bytes.length > CFG.MAX_MB * 1024 * 1024) throw new Error('File too big to show here. Use "Open in Drive".');
  log_('Viewed', row.Title);
  return { name: row.FileName, mime: mime, data: Utilities.base64Encode(bytes) };
}

function validPin_(pin) {
  if (!/^\d{6}$/.test(String(pin))) throw new Error('PIN must be 6 numbers.');
  if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) {
    throw new Error('Pick a harder PIN (not 111111 or 123456).');
  }
}

function hash_(pin, salt) {
  let h = salt + ':' + pin;
  for (let i = 0; i < 500; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h));
  }
  return h;
}

function newToken_() {
  const t = Utilities.getUuid();
  CacheService.getUserCache().put('s_' + t, '1', CFG.SESSION_MIN * 60);
  return t;
}

function checkToken_(t) {
  const c = CacheService.getUserCache();
  if (!t || !c.get('s_' + t)) throw new Error('LOCKED');
  c.put('s_' + t, '1', CFG.SESSION_MIN * 60);
}

function ownerGuard_() {
  const active = Session.getActiveUser().getEmail();
  const owner = Session.getEffectiveUser().getEmail();
  if (!active || active !== owner) throw new Error('Not allowed.');
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

function listDocs_() {
  const docs = readRows_().filter(r => r.Status !== 'Deleted').map(r => {
    const o = {};
    COLS.forEach(c => { o[c] = r[c]; });
    return o;
  });
  return {
    docs: docs,
    structure: STRUCTURE,
    people: PEOPLE,
    singleCurrent: SINGLE_CURRENT,
    inbox: CFG.INBOX,
    owner: Session.getEffectiveUser().getEmail(),
    // authuser makes Drive open in THIS account, even when several Google accounts are signed in
    rootUrl: withUser_(getRoot_().getUrl()),
    indexUrl: withUser_(SpreadsheetApp.openById(props_().getProperty('INDEX_ID')).getUrl()),
    pinOn: pinOn_(),
    hasGemini: !!props_().getProperty('GEMINI_API_KEY')
  };
}

function analyze_(file) {
  if (!file || !file.data) throw new Error('No file received.');
  const bytes = Utilities.base64Decode(file.data);
  if (bytes.length > CFG.MAX_MB * 1024 * 1024) throw new Error('File is bigger than ' + CFG.MAX_MB + ' MB.');
  const mime = String(file.mimeType || 'application/octet-stream');
  const blob = Utilities.newBlob(bytes, mime, safeName_(file.name || 'document'));
  const md5 = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes));
  const dup = readRows_().find(r => r.Md5 === md5 && r.Status !== 'Deleted');
  const temp = child_(getRoot_(), CFG.PENDING).createFile(blob);
  const ai = aiSuggest_(blob, file.name || '');
  return {
    tempId: temp.getId(),
    md5: md5,
    sizeKB: Math.max(1, Math.round(bytes.length / 1024)),
    mimeType: mime,
    ext: extFor_(mime, file.name),
    suggestion: cleanSuggestion_(ai, file.name || ''),
    duplicate: dup ? { title: dup.Title, folder: dup.Folder, subfolder: dup.Subfolder } : null
  };
}

function save_(tempId, d) {
  const file = DriveApp.getFileById(tempId);
  if (!isInside_(file, child_(getRoot_(), CFG.PENDING))) throw new Error('That file is not waiting to be saved.');
  const det = cleanDetails_(d);
  if (det.archiveOld && SINGLE_CURRENT.indexOf(det.subfolder) >= 0) {
    readRows_()
      .filter(r => r.Status === 'Current' && r.Person === det.person && r.Folder === det.folder && r.Subfolder === det.subfolder)
      .forEach(r => archive_(r.Id));
  }
  const target = targetFolder_(det.person, det.folder, det.subfolder, det.docDate);
  const name = uniqueName_(target, makeName_(det, d.ext || extFor_(file.getMimeType(), file.getName())));
  file.setName(name);
  file.moveTo(target);
  file.setDescription(det.title + (det.tags ? ' | ' + det.tags : ''));
  keepPrivate_(file);
  const row = {
    Id: file.getId(), Title: det.title, Person: det.person, Folder: det.folder, Subfolder: det.subfolder,
    DocDate: det.docDate, ExpiryDate: det.expiryDate, Tags: det.tags, FileName: name,
    MimeType: file.getMimeType(), SizeKB: Number(d.sizeKB) || Math.round(file.getSize() / 1024),
    Md5: String(d.md5 || ''), Added: today_(), Status: det.folder === CFG.INBOX ? 'Inbox' : 'Current',
    Notes: det.notes, SharedWith: '', ShareUntil: ''
  };
  writeRow_(row);
  log_('Saved', det.folder + '/' + det.subfolder + '/' + name);
  return row;
}

function cancelPending_(tempId) {
  const file = DriveApp.getFileById(tempId);
  if (isInside_(file, child_(getRoot_(), CFG.PENDING))) file.setTrashed(true);
  return true;
}

function update_(id, d) {
  const row = findRow_(id);
  const det = cleanDetails_(d);
  const file = DriveApp.getFileById(id);
  const wasArchived = row.Status === 'Archived';
  const target = wasArchived ? archiveFolder_(det.person, det.folder, det.subfolder) : targetFolder_(det.person, det.folder, det.subfolder, det.docDate);
  const ext = extFor_(file.getMimeType(), file.getName());
  let name = makeName_(det, ext);
  if (name !== file.getName() || !isDirectChild_(file, target)) {
    name = uniqueName_(target, name, id);
    file.setName(name);
    file.moveTo(target);
  }
  file.setDescription(det.title + (det.tags ? ' | ' + det.tags : ''));
  Object.assign(row, {
    Title: det.title, Person: det.person, Folder: det.folder, Subfolder: det.subfolder, DocDate: det.docDate,
    ExpiryDate: det.expiryDate, Tags: det.tags, FileName: name, Notes: det.notes,
    Status: wasArchived ? 'Archived' : (det.folder === CFG.INBOX ? 'Inbox' : 'Current')
  });
  writeRow_(row, row._row);
  log_('Updated', name);
  return strip_(row);
}

function archive_(id) {
  const row = findRow_(id);
  const file = DriveApp.getFileById(id);
  file.moveTo(archiveFolder_(row.Person, row.Folder, row.Subfolder));
  row.Status = 'Archived';
  writeRow_(row, row._row);
  log_('Archived', row.FileName);
  return strip_(row);
}

function emailDoc_(id, to, msg) {
  to = String(to || '').trim();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) throw new Error('Enter one valid email address.');
  const row = findRow_(id);
  const file = DriveApp.getFileById(id);
  if (file.getSize() > 24 * 1024 * 1024) throw new Error('File too big to email (24 MB max). Use Share instead.');
  MailApp.sendEmail({
    to: to,
    subject: row.Title,
    body: (msg ? String(msg) + '\n\n' : 'Please find the document attached.\n\n') + 'Sent from DocVault',
    attachments: [file.getBlob().setName(file.getName())]
  });
  log_('Emailed', row.FileName + ' to ' + to);
  return true;
}

function shareDoc_(id, email, days) {
  email = String(email || '').trim().toLowerCase();
  days = Math.min(30, Math.max(1, Number(days) || 7));
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) throw new Error('Enter one valid email address.');
  const row = findRow_(id);
  const file = DriveApp.getFileById(id);
  try {
    file.addViewer(email);
  } catch (e) {
    throw new Error('Could not share with that address (it may not be a Google account). Use Email instead.');
  }
  const until = new Date();
  until.setDate(until.getDate() + days);
  row.SharedWith = email;
  row.ShareUntil = fmt_(until);
  writeRow_(row, row._row);
  log_('Shared', row.FileName + ' with ' + email + ' until ' + row.ShareUntil);
  return { url: file.getUrl(), until: row.ShareUntil };
}

function unshare_(id) {
  const row = findRow_(id);
  const file = DriveApp.getFileById(id);
  String(row.SharedWith || '').split(',').map(s => s.trim()).filter(Boolean).forEach(e => {
    try { file.removeViewer(e); } catch (err) { /* already gone */ }
  });
  log_('Unshared', row.FileName + ' from ' + row.SharedWith);
  row.SharedWith = '';
  row.ShareUntil = '';
  writeRow_(row, row._row);
  keepPrivate_(file);
  return strip_(row);
}

/* ------------------------------------------------------------------ */
/* Gemini                                                              */
/* ------------------------------------------------------------------ */

function aiSuggest_(blob, name) {
  const p = props_();
  const key = p.getProperty('GEMINI_API_KEY');
  const type = blob.getContentType();
  const readable = /^image\/(png|jpeg|webp|heic|heif)$/.test(type) || type === 'application/pdf';
  if (!key) return { confidence: 0, note: 'Gemini is not set up yet – please fill in the details.' };
  if (!readable) return { confidence: 0, note: 'Gemini reads PDFs and photos only – please fill in the details.' };
  const list = STRUCTURE.map(c => c.folder + ': ' + c.subs.join(', ')).join('\n');
  const prompt = [
    'You file one personal document (UK) into a fixed folder structure.',
    'Reply with JSON only, in this shape:',
    '{"title":"short clear title, e.g. Payslip – November 2026","person":"whose document it is, one of the people below",',
    '"folder":"one folder name from the list",',
    '"subfolder":"one sub-folder of that folder","docDate":"YYYY-MM-DD issue or statement date, or empty",',
    '"expiryDate":"YYYY-MM-DD expiry or renewal date, or empty","tags":["up to 5 short words"],',
    '"detail":"1-3 words for the file name, e.g. November or Blue-Card","confidence":0.0}',
    'People: ' + PEOPLE.map(p => p.id + (p.names.length ? ' (also written as ' + p.names.join(', ') + ')' : '') +
      (p.shared ? ' = shared household papers (house, bills, joint accounts, family car)' : '')).join('; '),
    'Pick the person whose name the document is about; use "" if you cannot tell.',
    'Folders and sub-folders:',
    list,
    'Rules: dates on UK documents are day/month/year. Use "Other" if no sub-folder fits.',
    'A CV / resume goes in 07_Career/CV; a work portfolio goes in 07_Career/Portfolio.',
    'If you cannot tell what the document is, set confidence below 0.6.',
    'Original file name: ' + name
  ].join('\n');
  const body = {
    contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: type, data: Utilities.base64Encode(blob.getBytes()) } }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
  };
  const model = p.getProperty('GEMINI_MODEL') || CFG.MODEL_DEFAULT;
  const res = UrlFetchApp.fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
    { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key },
      payload: JSON.stringify(body), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    log_('Gemini error', 'HTTP ' + res.getResponseCode());
    return { confidence: 0, note: 'Gemini could not read it this time – please fill in the details.' };
  }
  try {
    const j = JSON.parse(res.getContentText());
    const txt = j.candidates[0].content.parts.map(x => x.text || '').join('');
    return JSON.parse(txt.replace(/^\s*```(json)?/i, '').replace(/```\s*$/, ''));
  } catch (e) {
    return { confidence: 0, note: 'Gemini reply was unclear – please check the details.' };
  }
}

function cleanSuggestion_(s, name) {
  s = s || {};
  const base = String(name || 'Document').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Document';
  let cat = STRUCTURE.find(c => c.folder === s.folder);
  let sub = cat && cat.subs.indexOf(s.subfolder) >= 0 ? s.subfolder : (cat ? 'Other' : '');
  const conf = Math.max(0, Math.min(1, Number(s.confidence) || 0));
  return {
    title: String(s.title || base).slice(0, 80),
    person: personById_(s.person) ? personById_(s.person).id : '',
    folder: cat ? cat.folder : CFG.INBOX,
    subfolder: cat ? sub : '',
    docDate: isoDate_(s.docDate),
    expiryDate: isoDate_(s.expiryDate),
    tags: (Array.isArray(s.tags) ? s.tags : []).map(t => String(t).trim()).filter(Boolean).slice(0, 5).join(', '),
    detail: slug_(s.detail || '').slice(0, 30),
    confidence: conf,
    unsure: !cat || conf < 0.6 || !personById_(s.person),
    note: s.note || ''
  };
}

/* ------------------------------------------------------------------ */
/* Daily jobs: reminders, expired shares, privacy check, tidy-up       */
/* ------------------------------------------------------------------ */

function dailyJobs() {
  const out = [];
  try { out.push(expireShares_()); } catch (e) { out.push('Shares: ' + e.message); }
  try { out.push(tidy_()); } catch (e) { out.push('Tidy: ' + e.message); }
  try { out.push(auditSharing_()); } catch (e) { out.push('Privacy check: ' + e.message); }
  try { out.push(reminders_()); } catch (e) { out.push('Reminders: ' + e.message); }
  log_('Daily check', out.filter(Boolean).join(' | ').slice(0, 450));
}

function reminders_() {
  const now = startOfDay_(new Date());
  const due = readRows_().filter(r => r.Status === 'Current' && r.ExpiryDate).map(r => {
    const days = Math.round((startOfDay_(parseIso_(r.ExpiryDate)) - now) / 86400000);
    return { r: r, days: days };
  }).filter(x => CFG.REMIND_DAYS.indexOf(x.days) >= 0);
  if (!due.length) return 'Reminders: none due';
  const lines = due.map(x => '• ' + (x.r.Person ? x.r.Person + ' – ' : '') + x.r.Title + ' – ' + (x.days === 0 ? 'expires TODAY' : 'expires in ' + x.days + ' days') + ' (' + x.r.ExpiryDate + ')');
  alert_('DocVault: ' + due.length + ' document(s) expiring soon', lines.join('\n') + '\n\nScan the new copy in DocVault when you get it – the old one moves to Archive automatically.');
  return 'Reminders: ' + due.length + ' sent';
}

function expireShares_() {
  const today = today_();
  let n = 0;
  readRows_().filter(r => r.SharedWith && r.ShareUntil && r.ShareUntil < today).forEach(r => {
    unshare_(r.Id);
    n++;
  });
  return 'Expired shares removed: ' + n;
}

/** Makes sure nothing in DocVault is public or shared with someone unexpected. */
function auditSharing_() {
  const owner = Session.getEffectiveUser().getEmail().toLowerCase();
  const allowedAll = String(props_().getProperty('ALLOWED_PEOPLE') || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  const today = today_();
  const allowedFor = {};
  readRows_().forEach(r => {
    if (r.SharedWith && r.ShareUntil >= today) allowedFor[r.Id] = String(r.SharedWith).toLowerCase().split(',').map(s => s.trim());
  });
  const fixes = [];
  const check = (item, isFolder) => {
    if (item.getSharingAccess() !== DriveApp.Access.PRIVATE) {
      item.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
      fixes.push('Public/link access removed: ' + item.getName());
    }
    const ok = allowedAll.concat(isFolder ? [] : (allowedFor[item.getId()] || []));
    item.getEditors().concat(item.getViewers()).forEach(u => {
      const e = String(u.getEmail() || '').toLowerCase();
      if (!e || e === owner || ok.indexOf(e) >= 0) return;
      try { item.removeEditor(e); } catch (err) { /* not an editor */ }
      try { item.removeViewer(e); } catch (err) { /* not a viewer */ }
      fixes.push('Removed ' + e + ' from ' + item.getName());
    });
  };
  walk_(getRoot_(), check);
  if (fixes.length) {
    alert_('DocVault: privacy check fixed ' + fixes.length + ' item(s)',
      'The daily check found sharing you did not set up in the app and removed it:\n\n' + fixes.join('\n') +
      '\n\nIf you did not share these, change your Google password and review https://myaccount.google.com/security');
  }
  return 'Privacy check: ' + fixes.length + ' fixed';
}

/** Keeps the index in line with Drive if files were moved, renamed or deleted by hand. */
function tidy_() {
  const root = getRoot_();
  const rows = readRows_();
  const known = {};
  let changed = 0, added = 0;
  rows.forEach(r => {
    known[r.Id] = true;
    if (r.Status === 'Deleted') return;
    let file;
    try { file = DriveApp.getFileById(r.Id); } catch (e) { file = null; }
    if (!file || file.isTrashed()) { r.Status = 'Deleted'; writeRow_(r, r._row); changed++; return; }
    const loc = locate_(file, root);
    if (!loc) { r.Status = 'Deleted'; writeRow_(r, r._row); changed++; return; }
    if (loc.person !== r.Person || loc.folder !== r.Folder || loc.subfolder !== r.Subfolder || file.getName() !== r.FileName || loc.status !== r.Status) {
      Object.assign(r, { Person: loc.person, Folder: loc.folder, Subfolder: loc.subfolder, FileName: file.getName(), Status: loc.status });
      writeRow_(r, r._row);
      changed++;
    }
  });
  const indexId = props_().getProperty('INDEX_ID');
  const pending = child_(root, CFG.PENDING);
  walk_(root, (item, isFolder) => {
    if (isFolder || known[item.getId()] || item.getId() === indexId) return;
    if (isInside_(item, pending)) {
      if (Date.now() - item.getDateCreated().getTime() > 86400000) item.setTrashed(true);
      return;
    }
    const loc = locate_(item, root);
    if (!loc) return;
    writeRow_({
      Id: item.getId(), Title: item.getName().replace(/\.[^.]+$/, ''), Person: loc.person, Folder: loc.folder, Subfolder: loc.subfolder,
      DocDate: '', ExpiryDate: '', Tags: '', FileName: item.getName(), MimeType: item.getMimeType(),
      SizeKB: Math.round(item.getSize() / 1024), Md5: '', Added: today_(), Status: loc.status,
      Notes: 'Found in Drive by the daily check', SharedWith: '', ShareUntil: ''
    });
    added++;
  });
  return 'Tidy: ' + changed + ' updated, ' + added + ' found';
}

/* ------------------------------------------------------------------ */
/* Drive + Sheet helpers                                               */
/* ------------------------------------------------------------------ */

function withUser_(url) {
  return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'authuser=' + encodeURIComponent(Session.getEffectiveUser().getEmail());
}

function props_() { return PropertiesService.getScriptProperties(); }
function tz_() { return Session.getScriptTimeZone() || 'Europe/London'; }

function getRoot_() {
  const p = props_();
  const id = p.getProperty('ROOT_ID');
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* recreate */ }
  }
  const it = DriveApp.getRootFolder().getFoldersByName(CFG.ROOT_NAME);
  const f = it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(CFG.ROOT_NAME);
  p.setProperty('ROOT_ID', f.getId());
  return f;
}

function child_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function targetFolder_(person, folder, sub, docDate) {
  const root = getRoot_();
  const p = personById_(person);
  if (folder === CFG.INBOX || !p) return child_(root, CFG.INBOX);
  let f = child_(child_(child_(root, p.folder), folder), sub || 'Other');
  if (YEARLY.indexOf(sub) >= 0) f = child_(f, (docDate || today_()).slice(0, 4));
  return f;
}

function archiveFolder_(person, folder, sub) {
  const a = child_(getRoot_(), CFG.ARCHIVE);
  const p = personById_(person);
  if (!p || !folder || folder === CFG.INBOX) return child_(a, 'Inbox');
  return child_(child_(child_(a, p.folder), folder), sub || 'Other');
}

function personById_(id) { return PEOPLE.find(p => p.id === id) || null; }
function personByFolder_(name) { return PEOPLE.find(p => p.folder === name) || null; }

/** Works out folder / sub-folder / status from where a file sits under DocVault. */
function locate_(file, root) {
  const rootId = root.getId();
  const chain = [];
  let parents = file.getParents();
  let guard = 0;
  while (parents.hasNext() && guard++ < 10) {
    const p = parents.next();
    if (p.getId() === rootId) {
      chain.reverse();
      const inbox = { person: '', folder: CFG.INBOX, subfolder: '', status: 'Inbox' };
      if (chain[0] === CFG.PENDING) return null;
      if (chain[0] === CFG.ARCHIVE) {
        const ap = personByFolder_(chain[1]);
        return ap && chain[2] ? { person: ap.id, folder: chain[2], subfolder: chain[3] || '', status: 'Archived' } : Object.assign({}, inbox, { status: 'Archived' });
      }
      const p = personByFolder_(chain[0]);
      if (!p || !chain[1]) return inbox;
      return { person: p.id, folder: chain[1], subfolder: chain[2] || '', status: 'Current' };
    }
    chain.push(p.getName());
    parents = p.getParents();
  }
  return null;
}

function isInside_(file, folder) {
  const it = file.getParents();
  while (it.hasNext()) if (it.next().getId() === folder.getId()) return true;
  return false;
}
function isDirectChild_(file, folder) { return isInside_(file, folder); }

function walk_(folder, fn) {
  fn(folder, true);
  const files = folder.getFiles();
  while (files.hasNext()) fn(files.next(), false);
  const subs = folder.getFolders();
  while (subs.hasNext()) walk_(subs.next(), fn);
}

function keepPrivate_(file) {
  if (file.getSharingAccess() !== DriveApp.Access.PRIVATE) file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
}

function sheet_() {
  const p = props_();
  let ss = null;
  const id = p.getProperty('INDEX_ID');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(CFG.INDEX_NAME);
    DriveApp.getFileById(ss.getId()).moveTo(getRoot_());
    p.setProperty('INDEX_ID', ss.getId());
  }
  let sh = ss.getSheetByName('Index');
  if (!sh) { sh = ss.getSheets()[0]; sh.setName('Index'); }
  if (sh.getLastRow() === 0) {
    sh.appendRow(COLS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLS.length).setFontWeight('bold').setBackground('#E2E8F0');
    sh.getRange('A:Q').setNumberFormat('@');
  }
  return sh;
}

function logSheet_() {
  const ss = SpreadsheetApp.openById(props_().getProperty('INDEX_ID') || sheet_().getParent().getId());
  let sh = ss.getSheetByName('Log');
  if (!sh) {
    sh = ss.insertSheet('Log');
    sh.appendRow(['Time', 'Event', 'Detail']);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#E2E8F0');
  }
  return sh;
}

function log_(event, detail) {
  try {
    logSheet_().appendRow([Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm:ss'), event, String(detail || '')]);
  } catch (e) { console.warn('log failed: ' + e); }
}

function recentLog_() {
  const sh = logSheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  const from = Math.max(2, n - 29);
  return sh.getRange(from, 1, n - from + 1, 3).getDisplayValues().reverse()
    .map(r => ({ time: r[0], event: r[1], detail: r[2] }));
}

function alert_(subject, body) {
  try { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject, body); } catch (e) { console.warn(e); }
}

function readRows_() {
  const sh = sheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, COLS.length).getValues().map((r, i) => {
    const o = { _row: i + 2 };
    COLS.forEach((c, j) => { o[c] = r[j] instanceof Date ? fmt_(r[j]) : (r[j] === null ? '' : r[j]); });
    o.SizeKB = Number(o.SizeKB) || 0;
    ['Id', 'Title', 'Person', 'Folder', 'Subfolder', 'DocDate', 'ExpiryDate', 'Tags', 'FileName', 'MimeType', 'Md5', 'Added', 'Status', 'Notes', 'SharedWith', 'ShareUntil']
      .forEach(k => { o[k] = String(o[k]); });
    return o;
  });
}

function writeRow_(obj, rowNum) {
  const sh = sheet_();
  const vals = [COLS.map(c => (obj[c] === undefined || obj[c] === null) ? '' : obj[c])];
  const r = rowNum || sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, COLS.length).setNumberFormat('@').setValues(vals);
}

function findRow_(id) {
  const row = readRows_().find(r => r.Id === String(id));
  if (!row) throw new Error('Document not found.');
  return row;
}

function strip_(row) {
  const o = {};
  COLS.forEach(c => { o[c] = row[c]; });
  return o;
}

/* ------------------------------------------------------------------ */
/* Small helpers (no Google services – also unit-tested)               */
/* ------------------------------------------------------------------ */

function cleanDetails_(d) {
  d = d || {};
  const cat = STRUCTURE.find(c => c.folder === d.folder);
  const folder = cat ? cat.folder : CFG.INBOX;
  const subfolder = cat ? (cat.subs.indexOf(d.subfolder) >= 0 ? d.subfolder : 'Other') : '';
  const title = String(d.title || '').trim().slice(0, 80);
  if (!title) throw new Error('Please give the document a name.');
  const person = personById_(d.person);
  if (folder !== CFG.INBOX && !person) throw new Error('Choose whose document this is.');
  return {
    title: title,
    person: person ? person.id : '',
    folder: folder,
    subfolder: subfolder,
    docDate: isoDate_(d.docDate),
    expiryDate: isoDate_(d.expiryDate),
    tags: String(d.tags || '').split(',').map(t => t.trim()).filter(Boolean).slice(0, 8).join(', '),
    detail: slug_(d.detail || '').slice(0, 30),
    notes: String(d.notes || '').slice(0, 500),
    archiveOld: !!d.archiveOld
  };
}

function makeName_(det, ext) {
  const cat = STRUCTURE.find(c => c.folder === det.folder);
  let detail = det.detail || slug_(det.title).slice(0, 30);
  if (cat && detail.toLowerCase() === String(det.subfolder).toLowerCase()) detail = '';   // no "CV_CV"
  const parts = [
    det.docDate || today_(),
    det.person || '',
    cat ? cat.short : 'Inbox',
    cat ? det.subfolder : '',
    detail
  ].filter(Boolean);
  return parts.join('_') + (ext ? '.' + ext : '');
}

function uniqueName_(folder, name, selfId) {
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  let candidate = name;
  for (let i = 2; i < 100; i++) {
    const it = folder.getFilesByName(candidate);
    let clash = false;
    while (it.hasNext()) { if (it.next().getId() !== selfId) { clash = true; break; } }
    if (!clash) return candidate;
    candidate = stem + '-' + i + ext;
  }
  return stem + '-' + Date.now() + ext;
}

function slug_(s) {
  return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, 'and').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function safeName_(s) { return String(s || 'document').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120); }

function extFor_(mime, name) {
  const map = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
    'image/heic': 'heic', 'image/heif': 'heif',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/msword': 'doc', 'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'text/plain': 'txt' };
  if (map[mime]) return map[mime];
  const m = String(name || '').match(/\.([A-Za-z0-9]{1,5})$/);
  return m ? m[1].toLowerCase() : '';
}

function isoDate_(s) {
  s = String(s || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d = parseIso_(s);
  return isNaN(d.getTime()) || fmtUtc_(d) !== s ? '' : s;
}

function parseIso_(s) {
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : new Date(NaN);
}
function fmtUtc_(d) { return d.toISOString().slice(0, 10); }
function startOfDay_(d) { return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
function fmt_(d) { return typeof Utilities !== 'undefined' ? Utilities.formatDate(d, tz_(), 'yyyy-MM-dd') : fmtUtc_(d); }
function today_() { return fmt_(new Date()); }
function hex_(bytes) { return bytes.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join(''); }
