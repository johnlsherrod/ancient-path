/* Guide build 7: the hourly article list across the address move (node checks/guide7.test.js). No network; the sheet and the sites are stand-ins. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const FILE = process.argv[2] || path.join(__dirname, '..', 'scripts', 'Guide.gs');
const W = 'https://www.ancientpathcoaching.com', LW = 'https://lwfiles.mycourse.app/69ff74fa031fcc8033475300-public/';
let fails = 0; const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); if (!c) fails++; };
const slugs = Array.from({ length: 21 }, (_, i) => 'article-' + i), words = 'Plain words for hard things. '.repeat(20);
const page = '<div id="pageContainer"><p>' + words + '</p></div>';
const hub = '<section class="itow-piece" data-p="light"><p class="itow-eb">Poem</p><h3>What Kind of Light</h3><p>A light on a hill, still burning.</p></section>';
const oldList = JSON.stringify({ blogPosts: slugs.map((s, i) => ({ slug: s, title: s, description: 'd', image: 'pic' + i + '.jpg', published: 1788094612, modified: 1788094999, categories: [] })) });
const newList = JSON.stringify({ blogPosts: slugs.map((s, i) => ({ slug: s, title: s, description: 'd', image: '/files/pic' + i + '.jpg', published: 1788094612, categories: [], author_name: '' })) });
const feed = JSON.stringify({ pieces: [{ id: 's1', piece: 'My story. It is true.', at: '2026-11-01', name: 'A man' }] });
function world() {
  const tabs = {}, sheet = n => { const d = tabs[n] = [[]]; return { d, getLastRow: () => d.length === 1 && !d[0].length ? 0 : d.length, getLastColumn: () => d[0].length,
    getDataRange: () => ({ getValues: () => d.map(r => r.slice()) }), appendRow: r => d.push(r), setFrozenRows() {}, getName: () => n,
    getRange: (r, c, h = 1, w = 1) => ({ getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => (d[r - 1 + i] || [])[c - 1 + j] ?? '')), setValue(v) { d[r - 1][c - 1] = v; }, setValues: v => v.forEach((row, i) => { d[r - 1 + i] = d[r - 1 + i] || []; row.forEach((x, j) => { d[r - 1 + i][c - 1 + j] = x; }); }), clearContent() { d.splice(r - 1, h); } }) }; };
  const S = {}, ss = { getSheetByName: n => S[n] || null, insertSheet: n => (S[n] = sheet(n)), getSheets: () => Object.values(S), deleteSheet() {}, getId: () => 'x' };
  const web = {}, asked = [];
  const ctx = { console, Logger: { log() {} }, SpreadsheetApp: { openById: () => ss, getActiveSpreadsheet: () => ss, create: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'x', setProperty() {}, deleteProperty() {} }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
    Utilities: { formatDate: d => d.toISOString().slice(0, 10), sleep() {}, getUuid: () => 'u' }, LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) }, ScriptApp: { getProjectTriggers: () => [] }, MailApp: { sendEmail() {} },
    UrlFetchApp: { fetch: u => { asked.push(u); const v = Object.keys(web).filter(k => u.startsWith(k)).sort((a, b) => b.length - a.length)[0]; const a = v ? web[v] : null; return { getResponseCode: () => a === null ? 404 : (a.code || 200), getContentText: () => a === null ? '<h1>We Can’t Find That Page</h1>' : (a.body ?? a) }; } } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(FILE, 'utf8'), ctx);
  vm.runInContext("triage_ = function(){}; cleanRun_ = function(){}; relay_ = function(){ return { ok: true, data: { concern: 'Anger' } }; };", ctx);
  const script = 'https://script.google.com';
  const before = () => { for (const k in web) delete web[k]; web[W + '/api/blogPosts'] = oldList; web[W + '/blog/'] = page; web[W + '/your-story'] = hub; web[W + '/a'] = web[W + '/about'] = page; delete web[W + '/a']; web[W + '/article-list.json'] = { code: 404, body: 'no' }; web[script] = feed; };
  const after = () => { before(); delete web[W + '/api/blogPosts']; web[W + '/article-list.json'] = newList; };
  const run = () => vm.runInContext('refreshPieces_()', ctx), rows = () => { const d = S.Pieces.d, h = d[0]; return d.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
  vm.runInContext('ensureTabs_(sheet_())', ctx); { const h = S.Concerns.d[0]; const r = h.map(() => ''); r[h.indexOf('concern')] = 'Anger'; r[h.indexOf('order')] = 1; r[h.indexOf('open')] = true; r[h.indexOf('state')] = 'door'; S.Concerns.d.push(r); }
  return { web, before, after, run, rows, S, asked };
}
const arts = w => w.rows().filter(r => r.source === 'article' && r.lives !== 'ours');
{ const w = world(); w.before(); w.run(); ok('before the move: 21 articles from the old list, as today', arts(w).length === 21 && arts(w)[0].picture === LW + 'pic0.jpg', arts(w)[0]);
  const h = w.S.Pieces.d[0], ours = h.map(() => ''); Object.entries({ id: 'read:ours', source: 'article', title: 'Ours', address: 'https://read.ancientpathcoaching.com/ours', body: '<p>ours</p>', status: 'published', lives: 'ours', picture: 'crossing', published: '2026-11-09' }).forEach(([k, v]) => { ours[h.indexOf(k)] = v; }); w.S.Pieces.d.push(ours);
  const c = arts(w).map(r => r.concern).join(); w.S.Pieces.d[1][h.indexOf('keep')] = 'typed by hand';
  w.after(); w.run(); ok('the morning of the move: all 21 articles stay', arts(w).length === 21, arts(w).length);
  ok('after the move: every picture is on our own site', arts(w).every(r => String(r.picture).startsWith(W + '/files/')), arts(w)[0] && arts(w)[0].picture);
  ok('after the move: nothing names the old file store', !JSON.stringify(w.rows()).includes('lwfiles'));
  ok('the concerns, a typed cell and our own row are kept', arts(w).map(r => r.concern).join() === c && w.rows()[0].keep === 'typed by hand' && w.rows().some(r => r.id === 'read:ours' && r.picture === 'crossing'));
  w.run(); ok('an hour later: the same', arts(w).length === 21); }
{ const w = world(); w.before(); w.run(); const n = w.rows().length; delete w.web[W + '/api/blogPosts']; w.web[W + '/your-story'] = '<p>nothing</p>'; w.web['https://script.google.com'] = { code: 500, body: '' }; w.run();
  ok('every list failing at once drops nothing', w.rows().length === n && arts(w).length === 21, [n, w.rows().length]); }
{ const w = world(); w.after(); w.run(); const j = JSON.parse(newList); j.blogPosts.pop(); w.web[W + '/article-list.json'] = JSON.stringify(j); w.run(); ok('an article really taken down still leaves', arts(w).length === 20, arts(w).length); }
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
