// checks/frontdesk59.test.js — Front Desk 59 (desk-1): card_more, and which calls a platform sign-in may make. Run: node checks/frontdesk59.test.js scripts/FrontDesk.gs
const fs = require('fs'); const src = fs.readFileSync(process.argv[2], 'utf8');
const feed = { actions: [
  { key: 'contact:m1', because: 'She asked about January', reply: { message: ['Is there room?'], subject: 'Question' }, from: { head: 'From his message', lines: ['Is there room?'], src: 'Inbound' }, link: 'https://mail.google.com/x' },
  { key: 'art:one', because: 'a picture', pic: 'https://example.org/p.jpg' },
  { key: 'draft:two', because: 'an article', link: 'https://docs.google.com/document/d/abc' },
  { key: 'workshop:w', because: 'Line one\nLine two\n' }] };
const g = { SpreadsheetApp: { openById: () => ({}) }, PropertiesService: {}, CacheService: {}, Utilities: {}, LockService: {}, ContentService: {}, HtmlService: {}, Session: {}, MailApp: {}, GmailApp: {}, DriveApp: {}, CalendarApp: {}, ScriptApp: {}, UrlFetchApp: {}, Logger: { log() {} }, console };
const fn = new Function(...Object.keys(g), src + `
;cardFromFeed_ = function (ss, key) { return __feed.actions.filter(function (a) { return a.key === key; })[0] || null; };
canClose_ = function (who) { return who.role === 'admin'; };
return { cardMore_, PLATFORM_ACTIONS_, DESK_READ_ACTIONS_ };`);
globalThis.__feed = feed;
const X = fn(...Object.values(g));
let pass = 0, fail = 0; const ok = (c, n) => { if (c) pass++; else { fail++; console.log('FAIL: ' + n); } };
const thr = (f) => { try { f(); return null; } catch (e) { return e && e.code; } };
const us = { role: 'admin' };
const m = X.cardMore_(us, { actionKey: 'contact:m1' });
ok(m.reply.message[0] === 'Is there room?' && m.reply.subject === 'Question' && m.from.lines.length === 1 && !m.link, 'a reply card gets the message and where it came from, never a mail link');
ok(X.cardMore_(us, { actionKey: 'art:one' }).pic === 'https://example.org/p.jpg', 'a picture card gets its picture');
ok(X.cardMore_(us, { actionKey: 'draft:two' }).link === 'https://docs.google.com/document/d/abc', 'an article card gets its draft');
ok(X.cardMore_(us, { actionKey: 'workshop:w' }).lines.join('|') === 'Line one|Line two', 'the team update gets its lines, in order');
ok(thr(() => X.cardMore_({ role: 'facilitator' }, { actionKey: 'contact:m1' })) === 'not_yours', 'someone whose card it is not reads nothing');
ok(thr(() => X.cardMore_(us, { actionKey: 'contact:gone' })) === 'none' && thr(() => X.cardMore_(us, { actionKey: '../x' })) === 'bad_action', 'a card not on the desk, or a bad key, reads nothing');
ok(Object.keys(X.PLATFORM_ACTIONS_).sort().join() === 'ask,card_act,card_more,undo,workshop_send', 'a platform sign-in makes these five calls and no other');
ok(X.DESK_READ_ACTIONS_.card_more === 1, 'reading a card changes nothing');
// a press from the platform is never queued behind a busy lock, and a card already finished says so
ok(/pressLock_\(b\.platform \? '' : 'card_act'/.test(src) && /pressLock_\(b\.platform \? '' : 'workshop_send'/.test(src) && /pressLock_\(b\.platform \? '' : 'undo'/.test(src), 'a platform press is told busy, never queued');
ok(/=== 'done'\) return Object\.assign\(\{ already: true \}, actionClose_/.test(src), 'a card already finished answers already, so nothing is shown as sent');
ok(/code: 'lines_changed'/.test(src), 'the team update is not sent if its lines changed under the page');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
