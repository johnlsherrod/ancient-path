// checks/carewords59.test.js — Front Desk 59: words that may mean danger. Run: node checks/carewords59.test.js scripts/CareNow.gs
const fs = require('fs'); const src = fs.readFileSync(process.argv[2], 'utf8');
const props = {}, texts = [], calls = [];
const P = { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, getProperties: () => Object.assign({}, props), setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) };
let ok_ = true;
const fn = new Function('PropertiesService', 'Utilities', src + `
;careText_ = function (to, body) { __texts.push({ to: to, body: body }); return __ok(); };
careNumbers_ = function () { return ['+15550100001', '+15550100002']; };
return { careWordsIn_, careQueue_, careWords_ };`);
globalThis.__texts = texts; globalThis.__ok = () => ok_;
const X = fn(P, { formatDate: () => '4:12 PM' });
let pass = 0, fail = 0; const ok = (c, n) => { if (c) pass++; else { fail++; console.log('FAIL: ' + n); } };
ok(['I want to die', 'I can’t go on', 'she said he hits me', 'thinking of suicide'].every(X.careWordsIn_), 'words that may mean danger are seen');
ok(['I want to  die', 'no reason\nto live'].every(X.careWordsIn_), 'however the words are spaced');
ok(!['I want to diet', 'We can go on Tuesday', 'A heavy week', ''].some(X.careWordsIn_), 'ordinary hard words are not');
const call = (name, body) => { calls.push([name, body]); return name === 'care_words_open' ? { ok: true, rows: [{ id: 'f1', at: '2026-12-25T22:12:00Z', person: 'Ann Sample' }] } : { ok: true }; };
X.careQueue_('contact:m1', 'Margaret Doe', '2026-12-25T22:12:00Z', 'm@sample.org');
X.careWords_(call);
ok(texts.length === 4 && texts.every((t) => /(Ann S\.|Margaret D\.) sent at 4:12 PM Central may mean/.test(t.body) && !/die|Sample|Doe/.test(t.body)), 'a text to each number: a first name, a last initial and a time, never a word');
ok(calls.some((c) => c[0] === 'care_words_done' && c[1].p_id === 'f1' && c[1].p_texted === 2) && props['fd:cared:contact:m1'] && !props['fd:careq:contact:m1'], 'and it is marked told');
X.careQueue_('contact:m1', 'Margaret Doe'); ok(!props['fd:careq:contact:m1'], 'once only');
ok_ = false; texts.length = 0; calls.length = 0; X.careQueue_('contact:m2', 'Sam Roe', '', 's@sample.org'); X.careWords_(call);
ok(props['fd:careq:contact:m2'] && !calls.some((c) => c[0] === 'care_words_done'), 'a text that reached no one is tried again');
ok(calls.some((c) => c[0] === 'care_words_email' && c[1].p_email === 's@sample.org') && !/s@sample/.test(props['fd:careq:contact:m2']), 'the hold is recorded without waiting on the text, and the address is not kept after');
props['fd:cared:contact:old'] = '2026-01-01T00:00:00Z'; X.careWords_(call); ok(!props['fd:cared:contact:old'], 'old markers are cleared');
ok_ = true; texts.length = 0; for (const x of Object.keys(props)) if (x.startsWith('fd:careq:')) delete props[x];
const down = (name, body) => (name === 'care_words_email' ? null : call(name, body));
X.careQueue_('contact:m3', 'Jo Roe', '', 'jo@sample.org'); X.careWords_(down); X.careWords_(down); X.careWords_(down);
ok(texts.filter((t) => /Jo R\./.test(t.body)).length === 2 && props['fd:careq:contact:m3'], 'if the hold cannot be recorded yet, one text goes, not one a minute');
X.careWords_(call); ok(!props['fd:careq:contact:m3'] && props['fd:cared:contact:m3'], 'and it finishes once the platform answers');
{ // the day is named when it wasn't today
  const fmt = (d, tz, f) => (f === 'h:mm a' ? '10:23 AM' : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: tz }).format(d));
  const Y = fn(P, { formatDate: fmt }); texts.length = 0;
  Y.careQueue_('contact:m8', 'Old Note', '2026-12-02T16:23:00Z'); Y.careQueue_('contact:m9', 'New Note', new Date().toISOString()); Y.careWords_(() => ({ ok: true, rows: [] }));
  ok(texts.some((t) => /Old N\. sent at 10:23 AM Central on Dec 2 may mean/.test(t.body)), 'an older message names its day');
  ok(texts.some((t) => /New N\. sent at 10:23 AM Central may mean/.test(t.body)), 'one from today gives the time alone');
}
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
