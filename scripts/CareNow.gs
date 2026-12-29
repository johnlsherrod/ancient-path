/**
 * Ancient Path — Front Desk · CareNow.gs · build 52 (Nov 20, 2026, the morning build). Built on the live build 50.1 read through the Google Drive connector (the
 *   platform's text outbox, platformTexts, still rides this timer after Care · Now). Two things, on the same one-minute timer:
 *   1. A Care · Now card stays on the desk. Build 51's sweep sends every card whose kind CHOICES_ does not know to Claude, and care: was not in
 *      the table, so a Care · Now card would have left the desk as "Moved to Claude" within five minutes of going up. Code.gs 52 adds
 *      care: CH_OWN_ (a person waiting is our team's work, never Claude's); this file is unchanged for Care · Now.
 *   2. A raised hand reaches our team as a waiting person (support-7 H1.1). The platform no longer writes a hand to the event log as a
 *      failure (it became a "fix" card, "S2: a feature is broken", swept to Claude). Every minute, careHands_ reads open hands through
 *      public.help_hands_open (the same secret), puts one card at the top of the Actions tab (key care:hand:<hand>, rule R32, owner John):
 *      "Join <first name and last initial> on a call", with the page it came from and the link to Our Team on that school's address; no text
 *      goes. The card arrives with the account already read (support-7 H2: which sign-in, last visit, the course and week, how many pieces are
 *      kept and when the last was; never a word). The card comes down by itself (status done, closed how Proven or Lapsed) when the hand is answered, lowered, or two hours old,
 *      and the platform is told each time (help_hand_carded), so a hand is never carded twice.
 *   Install: open the Front Desk project, CareNow.gs, select all, paste this file, save. No setup run and no new deployment: the timer runs
 *   the saved code. Code.gs 52 is pasted the same sitting (its one change is the care: line in CHOICES_).
 *   Preflight: both new doors proven on the live database Nov 20 (checks/who-sees-help-desk.sql, 18 of 18 in a trial that kept nothing);
 *   careNowPull_ run against stand-ins (checks/frontdesk/care-now.test.js), and every key this file writes read through Code.gs's own
 *   claudeOwn_ (never swept) and choicesFor_ (a known kind).
 *   Simplicity: no timer, tab, page or connector added; retires the hand's "fix" card. Next school: nothing more (the link is the hand's
 *   own school's address).
 */
/**
 * Ancient Path — Front Desk · CareNow.gs · build 50.1 (Witness 6, Nov 20, 2026; built on the live build 50 read through the Google Drive connector, so everything in 50 is kept). The one change: careNow also calls platformTexts() (PlatformTexts.gs PT1) each minute, after Care · Now, in its own try, so the platform's text outbox rides this one timer and neither can stop the other. Build 50 (desk-6, Nov 19, 2026). John, Nov 19: "text to jason and john for now. we want to be able to set a call tree like
 * function for care now." One file beside Code.gs and Notices.gs in the Front Desk project; Code.gs is not changed.
 *   Every minute, careNow reads the platform's Care · Now taps (public.care_now_open, behind the event log's secret this project already holds as tri:secret).
 *   For each: one card at the top of the Actions tab (key care:now:<tap>, rule R31, owner John; it stays open until marked done by hand), a text to each number
 *   in the Config row "care now numbers" (who tapped and when, never the person's name, the room or a word from the note; no quiet hours), then the platform is
 *   told the tap was carried (public.care_now_done), so it is never carded or texted twice. It takes the script lock, so it never writes the Actions tab while the
 *   5-minute run does; when the lock is busy it waits for the next minute and marks nothing.
 *   Install: add this file, save, run careNowSetup once (it makes the one-minute timer). No new deployment is needed: a timer runs the saved code.
 *   Preflight: the Twilio keys are this project's own Script Properties (Notices.gs sends with the same four); both platform doors were proven on the live database
 *   Nov 19 (checks/who-sees-care-now.sql, 13 of 13); careNowPull_ was run against stand-ins for the sheet, Twilio and the doors (care-now.test.js, 12 of 12).
 *   Simplicity: +1 timer (a minute, not five, because Care · Now cannot wait); retires nothing yet; the call tree (schooladmin-6) replaces the Config row later.
 *   Moves to the platform as it is: the card and the text.
 */

/** Run once: the one-minute timer for careNow (a second run replaces it, never doubles it). */
function careNowSetup() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'careNow') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('careNow').timeBased().everyMinutes(1).create();
  careNow();
}
/** The timer's job. Never throws: a failure reaches John through the Front Desk's own alert. */
function careNow() {
  try { careNowPull_(); } catch (e) { try { alert_('Care · Now could not be read from the platform: ' + e + '\n' + (e.stack || '')); } catch (x) {} }
  try { if (typeof platformTexts === 'function') platformTexts(); } catch (e) {}   // 50.1: the platform's text outbox (PlatformTexts.gs); it alerts for itself
}

/** The numbers in the Config row "care now numbers", as +1XXXXXXXXXX (a US number of ten digits, or eleven starting with 1). */
function careNumbers_() {
  const raw = String(configRaw_()['care now numbers'] || '');
  const out = [];
  raw.split(/[,;\n]+/).forEach(x => {
    let d = String(x).replace(/\D/g, '');
    if (d.length === 11 && d[0] === '1') d = d.slice(1);
    if (d.length === 10 && out.indexOf('+1' + d) < 0) out.push('+1' + d);
  });
  return out;
}
/** A Central time like "4:12 PM". */
function careWhen_(iso) { try { return Utilities.formatDate(new Date(iso), 'America/Chicago', 'h:mm a'); } catch (e) { return ''; } }
/** The time, and the day when it wasn't today, so an older message never reads as if it just came. */
function careDayWhen_(iso) {
  const t = careWhen_(iso); if (!t) return '';
  try { const d = (x) => Utilities.formatDate(x, 'America/Chicago', 'MMM d'), then = d(new Date(iso)); return then === d(new Date()) ? t : t + ' on ' + then; } catch (e) { return t; }
}
/** First name and last initial, so a lock screen never shows a whole name. */
function careShort_(n) { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return !w.length ? 'A leader' : w.length > 1 ? w[0] + ' ' + w[w.length - 1].charAt(0) + '.' : w[0]; }
/** One text through Twilio, with the same keys Notices.gs uses. true when Twilio took it. */
function careText_(to, body) {
  try {
    const p = PropertiesService.getScriptProperties().getProperties();
    if (!p.TWILIO_ACCOUNT_SID || !p.TWILIO_SERVICE_SID || !p.TWILIO_KEY_SID || !p.TWILIO_KEY_SECRET) return false;
    const res = UrlFetchApp.fetch('https://api.twilio.com/2010-04-01/Accounts/' + p.TWILIO_ACCOUNT_SID + '/Messages.json', {
      method: 'post', headers: { Authorization: 'Basic ' + Utilities.base64Encode(p.TWILIO_KEY_SID + ':' + p.TWILIO_KEY_SECRET) },
      payload: { To: to, MessagingServiceSid: p.TWILIO_SERVICE_SID, Body: body }, muteHttpExceptions: true });
    const code = res.getResponseCode();
    let j = {}; try { j = JSON.parse(res.getContentText()); } catch (x) { j = {}; }
    return code >= 200 && code < 300 && !!j.sid;
  } catch (e) { return false; }
}
/**
 * Every Care · Now tap the platform holds that has not reached our team: one card at the top of the Actions tab, a text to each number in
 * "care now numbers", then the platform is told it was carried. A tap whose card could not be written is left for the next run (it is never marked carried).
 */
function careNowPull_() {
  const c = triCfg_(); if (!c) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return; // the 5-minute run is writing the Actions tab; the next minute tries again, and nothing is marked carried
  try { careNowPull1_(c); } finally { lock.releaseLock(); }
}
function careNowPull1_(c) {
  const call = (name, body) => {
    const r = UrlFetchApp.fetch(TRI_RPC_ + name, { method: 'post', contentType: 'application/json', headers: { apikey: TRI_.KEY }, muteHttpExceptions: true, payload: JSON.stringify(Object.assign({ p_secret: c.secret }, body || {})) });
    if (r.getResponseCode() !== 200) return null;
    const j = JSON.parse(r.getContentText()); return j && j.ok === true ? j : null;
  };
  try { careWords_(call); } catch (e) { try { alert_('The danger-word texts could not be sent: ' + e + '\n' + (e.stack || '')); } catch (x) {} }
  try { careHands_(call); } catch (e) { try { alert_('Raised hands could not be read from the platform: ' + e + '\n' + (e.stack || '')); } catch (x) {} }
  const open = call('care_now_open'); if (!open || !(open.rows || []).length) return;
  const nums = careNumbers_();
  const sh = SpreadsheetApp.openById(FD.SHEET_ID).getSheetByName('Actions'), H = headerIndex_(sh);
  open.rows.forEach(t => {
    const key = 'care:now:' + t.id, when = careWhen_(t.at), leader = careShort_(t.leader);
    const data = sh.getDataRange().getValues();
    let has = false; for (let i = 1; i < data.length; i++) if (String(data[i][H['key']] || '').trim() === key) { has = true; break; }
    let sent = 0;
    if (!has) {
      nums.forEach(n => { if (careText_(n, 'Ancient Path: Care \u00b7 Now from ' + leader + ' at ' + when + ' Central. Call them now. The Front Desk has the card: ' + TRI_.DESK + ' Reply STOP to end these texts.')) sent++; });
      const row = actionsBlankRow_(sh);
      row[H['key']] = key; row[H['first seen']] = new Date(); row[H['owner']] = 'John';
      row[H['do this']] = 'Care \u00b7 Now: call ' + String(t.leader || 'the leader') + ' now. They tapped it at ' + when + ' Central after session ' + t.session + ' with ' + String(t.person || 'a person') + (t.room ? ' (' + t.room + ')' : '') + '.';
      row[H['for']] = 'Care \u00b7 Now';
      row[H['because']] = 'A leader asked for help now. The note\u2019s words stay with the leader; the call is how we hear what is needed. ' + (nums.length ? 'Texted ' + sent + ' of ' + nums.length + ' numbers.' : 'No number is set in Config, care now numbers, so no text went.');
      row[H['link']] = TRI_.DESK; row[H['status']] = 'open'; row[H['mark done by hand']] = false; row[H['rule']] = 'R31';
      sh.insertRowBefore(2); sh.getRange(2, 1, 1, row.length).setValues([row]);
    }
    call('care_now_done', { p_id: t.id, p_texted: sent, p_note: has ? 'card already up' : ('card up; ' + sent + ' of ' + nums.length + ' texts') });
  });
}

// ---- words that may mean danger (build 59, desk-2; John: ruled Dec 24, 2026) ----
/** The same list the platform's private.care_words reads. Looked for, never scored; a leader judges. */
const CARE_WORDS_RE_ = /\b(kill(ing)? myself|end(ing)? (my life|it all)|tak(e|ing) my( own)? life|want(ed)? to die|wish i (was|were) dead|better off (dead|without me)|no reason to (live|be here)|(can't|cannot|can not) go on|(hurt|harm|cutt?)(ing)? myself|suicid[a-z]*|overdos[a-z]*|(going|want) to (hurt|kill) (him|her|them|someone|somebody)|(hurting|hitting|abusing) (my|a) (child|kid|son|daughter|wife)|(hits|beats|hurts) me)\b/i;
function careWordsIn_(text) { return CARE_WORDS_RE_.test(String(text || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ')); }
/** A message or answer that says so is queued once, whatever the desk does with its card. The address is kept only until the hold is recorded. No word of it is kept. */
function careQueue_(key, name, at, email) {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('fd:cared:' + key) || p.getProperty('fd:careq:' + key)) return;
  p.setProperty('fd:careq:' + key, JSON.stringify({ person: String(name || ''), at: at || new Date().toISOString(), email: String(email || '') }));
}
/**
 * For everything that may mean danger: campaign email to that address is held on the platform, and each care number gets one text with a first name,
 * a last initial, a time, and the day when it wasn't today. Never a word. The hold does not wait on the text, and a text that reached no one is tried again.
 */
function careWords_(call) {
  const nums = careNumbers_();
  const tell = (name, at) => {
    const body = 'Ancient Path: something ' + (String(name || '').trim() ? careShort_(name) : 'a person') + ' sent at ' + careDayWhen_(at).replace(/^(\S+ [AP]M)/, '$1 Central') + ' may mean they\u2019re in danger. Open Your Desk now: https://app.ancientpathcoaching.com/desk/ Reply STOP to end these texts.';
    let n = 0; nums.forEach(to => { if (careText_(to, body)) n++; }); return n;
  };
  if (nums.length) {
    const got = call('care_words_open');
    ((got && got.rows) || []).forEach(r => { const n = tell(r.person, r.at); if (n) call('care_words_done', { p_id: r.id, p_texted: n }); });
  }
  const p = PropertiesService.getScriptProperties(), all = p.getProperties();
  Object.keys(all).filter(k => k.indexOf('fd:careq:') === 0).forEach(k => {
    let q = {}; try { q = JSON.parse(all[k]); } catch (e) {}
    // each half is remembered as it succeeds, so a hold that can't be recorded yet never sends a second text
    if (q.email && call('care_words_email', { p_email: q.email })) { q.email = ''; p.setProperty(k, JSON.stringify(q)); }
    if (!q.told && tell(q.person, q.at)) { q.told = true; p.setProperty(k, JSON.stringify(q)); }
    if (!q.told || q.email) return;
    p.setProperty('fd:cared:' + k.slice('fd:careq:'.length), new Date().toISOString()); p.deleteProperty(k);
  });
  // the markers that stop a second text are kept two months, longer than any card stays
  Object.keys(all).filter(k => k.indexOf('fd:cared:') === 0 && Date.now() - Date.parse(all[k]) > 60 * 864e5).forEach(k => p.deleteProperty(k));
}

/** support-7 H2: the account, already read (which sign-in, last visit, where they are, what is kept), in one line; '' when nothing was read. Never a word anyone wrote. */
function careAccount_(a) {
  if (!a) return '';
  const day = (iso) => { try { return Utilities.formatDate(new Date(iso), 'America/Chicago', 'MMM d, h:mm a'); } catch (e) { return ''; } };
  const parts = [];
  if (a.sign_in) parts.push('signed in as ' + a.sign_in + (Number(a.sign_ins) > 1 ? ' (' + a.sign_ins + ' sign-ins joined as theirs)' : ''));
  else parts.push('no sign-in on record');
  parts.push(a.last_visit ? 'last here ' + day(a.last_visit) : 'no visit on record');
  if (a.course) parts.push(a.course + (a.week ? ', ' + (a.unit_word || 'Week') + ' ' + a.week : ''));
  const n = Number(a.kept || 0);
  parts.push(n ? n + ' piece' + (n === 1 ? '' : 's') + ' kept' + (a.last_kept ? ', the last ' + day(a.last_kept) : '') : 'nothing kept yet');
  return 'Their account, read for you: ' + parts.join(' · ') + '. ';
}
/** A page a hand was raised from, in plain words: "menu" → "the menu", "this-week" → "This Week". */
function careHandPlace_(p) {
  const w = String(p || 'page').replace(/-/g, ' ').trim();
  const named = { menu: 'the menu', room: 'the room', page: 'a page', lesson: 'the lesson', 'this week': 'This Week', story: 'Story', settings: 'Settings' };
  return named[w] || w;
}
/**
 * Every raised hand the platform holds: an open hand gets one card at the top of the Actions tab for our team; a hand that was answered, lowered
 * or is two hours old has its card taken down. The platform is told each time (help_hand_carded), and a card the sheet would not take is tried
 * again the next minute (nothing is marked). No text goes: a hand asks for a call when our team can, Care · Now is the line that texts.
 */
function careHands_(call) {
  const got = call('help_hands_open'); if (!got) return;
  const up = got.up || [], down = got.down || [];
  if (!up.length && !down.length) return;
  const sh = SpreadsheetApp.openById(FD.SHEET_ID).getSheetByName('Actions'), H = headerIndex_(sh);
  up.forEach(x => {
    const key = 'care:hand:' + x.id, data = sh.getDataRange().getValues();
    let has = false; for (let i = 1; i < data.length; i++) if (String(data[i][H['key']] || '').trim() === key) { has = true; break; }
    if (!has) {
      const row = actionsBlankRow_(sh), who = String(x.who || 'A person');
      row[H['key']] = key; row[H['first seen']] = new Date(); row[H['owner']] = 'John';
      row[H['do this']] = 'Join ' + who + ' on a call: they raised a hand for help at ' + careWhen_(x.at) + ' Central, from ' + careHandPlace_(x.place) + '. Open Our Team and press Join them.';
      row[H['for']] = 'Help Together';
      row[H['because']] = 'A person asked our team for help on a call (I need a hand' + (x.school ? ', ' + x.school : '') + '). ' + careAccount_(x.account) + 'Nothing is recorded and the hand holds no words. This card comes down by itself when someone joins them, when they lower the hand, or after two hours.';
      row[H['link']] = String(x.link || TRI_.DESK); row[H['status']] = 'open'; row[H['mark done by hand']] = false; row[H['rule']] = 'R32';
      sh.insertRowBefore(2); sh.getRange(2, 1, 1, row.length).setValues([row]);
    }
    call('help_hand_carded', { p_id: x.id, p_state: 'up' });
  });
  if (down.length) {
    const data = sh.getDataRange().getValues();
    down.forEach(x => {
      const key = 'care:hand:' + x.id;
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][H['key']] || '').trim() !== key || String(data[i][H['status']]) !== 'open') continue;
        sh.getRange(i + 1, H['status'] + 1).setValue('done');
        sh.getRange(i + 1, H['done at'] + 1).setValue(new Date());
        if (H['done by'] !== undefined) sh.getRange(i + 1, H['done by'] + 1).setValue(x.how === 'answered' ? String(x.by || 'our team') : 'The desk');
        if (H['closed how'] !== undefined) sh.getRange(i + 1, H['closed how'] + 1).setValue(x.how === 'lapsed' ? 'Lapsed' : 'Proven');
      }
      call('help_hand_carded', { p_id: x.id, p_state: x.how });
    });
  }
}
