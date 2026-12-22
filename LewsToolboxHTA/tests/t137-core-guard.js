// Web core (LewsToolbox-Core.html) shares the data folder: L.saveJson asks before saving over a file the core changed after this tab read it (2026.12.78)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const r = await page.evaluate(() => {
    const p = LT.dataPath('guard-test.json'), disk = () => JSON.parse(LT.readText(p)), o = {}; let asked = 0;
    LT.saveJson(p, { a: 1 }); LT.saveJson(p, { a: 2 }); o.plain = disk().a == 2 && asked == 0;
    LT.saveJson(p, { a: 3, _core: { at: 'A' } });
    window.confirm = () => { asked++; return true; }; LT.saveJson(p, { a: 4, _core: { at: 'A' } }); o.same = disk().a == 4 && asked == 0;
    LT.writeText(p, JSON.stringify({ a: 5, _core: { at: 'B' } })); asked = 0;   // the web core saves
    window.confirm = () => { asked++; return false; }; let threw = false; try { LT.saveJson(p, { a: 6, _core: { at: 'A' } }); } catch (e) { threw = /web core/.test(e.message); }
    o.cancel = threw && asked == 1 && disk().a == 5;
    asked = 0; window.confirm = () => { asked++; return true; }; const mine = { a: 7, _core: { at: 'A' } }; LT.saveJson(p, mine);
    o.overwrite = asked == 1 && disk().a == 7 && mine._core.at == 'B'; asked = 0; LT.saveJson(p, mine); o.once = asked == 0;
    asked = 0; LT.saveJson(p, { a: 8 }); o.noStamp = asked == 1;
    o.ver = !LT.verOlder(LT.VERSION, '2026.12.78');
    return o; });
  ok(r.plain, 'files without a core stamp save as before (no question)');
  ok(r.same, 'same core stamp as loaded: saves without asking');
  ok(r.cancel, 'core changed the file after this tab read it: asks; Cancel = not saved, file kept');
  ok(r.overwrite, 'OK = saves this tab\'s version and takes the new stamp');
  ok(r.once, 'asks only once for the same change');
  ok(r.noStamp, 'a tab that never saw the core stamp is asked too');
  ok(r.ver, 'version 2026.12.78 or later');
};
