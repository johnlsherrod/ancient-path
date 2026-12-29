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
// the emails a card sends: read on the card first, and sent only as they were read
{ const body = (n) => { const i = src.indexOf('function ' + n + '('); return src.slice(i, src.indexOf('\n}\n', i)); };
  const mk = (rows, who) => new Function(...Object.keys(g), src + `
;SpreadsheetApp = { openById: () => ({ getSheetByName: (n) => n }) }; rows_ = (n) => __rows[n] || []; byOf_ = () => 'John Sherrod'; isOurs_ = () => false; readConfig_ = () => ({ roomSize: 8 }); actUndoSave_ = () => {}; ensureBuild30_ = () => {};
let went = 0; wlSend_ = () => { went++; return { went: 'Sent.' }; }; actionClose_ = () => ({ ok: true });
return { cardMail_, cardActDo_, sent: () => went };`)(...Object.values(g));
  globalThis.__rows = { Actions: [{ key: 'wl:a@example.com', status: 'open', for: 'Al' }, { key: 'note:john:x', because: 'Subject: Tonight\n\nBring a pen.' }, { key: 'note:john:y', because: 'Call Dan' }], Room: [{ email: 'b@example.com' }], Roster: [{ email: 'a@example.com', name: 'Al Sample' }] };
  const Y = mk(), w = Y.cardMail_(us, 'wl:a@example.com', 'wl');
  ok(w.subject === 'You are on the January wait list' && /^Hello Al,/.test(w.body) && /John Sherrod\nAncient Path$/.test(w.body), 'the wait-list welcome is read whole, in his name and ours');
  ok(w.to === 'a@example.com' && Y.cardMail_(us, 'note:john:x', 'note').to === 1, 'the card says who it goes to'); ok(Y.cardMail_(us, 'note:john:x', 'note').body === 'Bring a pen.' && Y.cardMail_(us, 'note:john:y', 'note') === null, 'a note to the room is read; a plain note has no email');
  const go = (b) => thr(() => Y.cardActDo_(us, 'wl:a@example.com', 'send', b));
  ok(go({ platform: true }) === 'mail_changed' && go({ platform: true, was: w.subject + '\nold words' }) === 'mail_changed' && Y.sent() === 0, 'an email nobody read, or one that changed since, is not sent');
  go({ platform: true, was: w.subject + '\n' + w.body }); ok(Y.sent() === 1, 'the email that was read is the one that goes, once');
  go({}); ok(Y.sent() === 2, 'the old desk sends as it always has');
  ok(/seatMail_\(row, ss, cfg\)/.test(body('seatSend_')) && /wlMail_\(who, em, ss\)/.test(body('wlSend_')) && /roomAskText_\(who, b\)/.test(body('roomAskSend_')) && /noteMail_\(row\['because'\]\)/.test(body('noteSend_')), 'what is shown and what is sent come from the same place'); }
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
