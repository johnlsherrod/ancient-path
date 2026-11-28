/* COURSE-READ 1.0 · the course read page: one template for every school.
   It reads two files and nothing else: the school's tokens (colors, type, spacing) and one course file (course-read.json).
   The course file names the course, its units, each picture place with its takes, our pick and its reason, and who may note and rule.
   A take marked passed:false is never drawn. A place whose review has not run says "Being drawn" and shows no pick.
   Build: COURSE-READ 1.0 */
(function () {
  'use strict';
  var BUILD = 'COURSE-READ 1.0';
  var TEXT = {
    beingDrawn: 'Being drawn again. It appears here once it passes our standard.',
    countNone: 'The week pictures are being drawn again as one story, in the look of the course page. They appear here once the whole set passes our standard.',
    countSome: '{n} of {total} chosen. The pictures in the order a reader meets them, each showing the take you are looking at. Tap one to go to it in its week.',
    courseStrip: '0 · Course page', liveToday: 'Live today',
    notKeptYet: 'Not kept yet.', notChosen: 'Not chosen yet.',
    noNote: 'Notes on this page are left by {who} only.', noRule: 'Choosing is done by {who} only.',
    loadFail: 'This page could not load its course file. Reload it in a moment.'
  };
  var ROLE_WORD = { owner: 'the owner of this course', editor: 'the people who edit this course' };
  var ME = document.currentScript;
  var DATA_URL = (ME && ME.getAttribute('data-course')) || 'course-read.json';

  /* A table that stacks on a phone gets its column names from its own header. */
  new MutationObserver(function () {
    document.querySelectorAll('.stack td:not([data-l])').forEach(function (c) {
      var i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
      var r = c.closest('table').rows[0]; c.dataset.l = (r && r.cells[i] && r.cells[i].textContent) || '';
    });
  }).observe(document, { childList: true, subtree: true });

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fill = function (s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return k in o ? o[k] : m; }); };
  var tm = function () { return new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }); };

  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }

  function fail(e) {
    console.error('COURSE-READ: ' + (e && e.message || e));
    document.body.innerHTML = '<main style="max-width:640px;margin:48px auto;padding:0 18px;font:17px/1.55 system-ui,sans-serif"><p>' + TEXT.loadFail + '</p></main>';
  }

  getJSON(DATA_URL).then(function (d) {
    return getJSON(d.tokens || 'tokens.json').then(function (t) { start(d, t); });
  }).catch(fail);

  /* ---------- tokens -> one :root, and token markers in the course's own markup ---------- */
  function rootVars(t) {
    var o = [];
    ((t.color && t.color.tokens) || []).forEach(function (c) { o.push('--' + c.name + ':' + c.value); });
    ((t.page && t.page.tints) || []).forEach(function (c) { o.push('--' + c.name + ':' + c.value); });
    var f = (t.type && t.type.families) || {};
    if (f.serif) o.push('--serif:' + f.serif);
    if (f.sans) o.push('--sans:' + f.sans);
    ['spacing', 'radius', 'shadow'].forEach(function (g) { ((t[g] && t[g].tokens) || []).forEach(function (c) { o.push('--' + c.name + ':' + c.value); }); });
    return ':root{color-scheme:light;' + o.join(';') + '}';
  }
  function tokenize(s, t) {
    var map = {}; ((t.color && t.color.tokens) || []).forEach(function (c) { map[c.name] = c.value; });
    return s.replace(/\{\{token:([a-z0-9-]+)\}\}/g, function (m, n) { if (!map[n]) throw new Error('unknown token ' + n); return map[n]; });
  }

  var CSS = `
*{box-sizing:border-box;min-width:0}
html{scroll-padding-top:72px}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.55 var(--sans);overflow-x:clip}
.band{background:var(--night);color:var(--cream);padding:28px max(5vw,18px) 0}
.band .eb{font:600 14px/1.3 var(--sans);letter-spacing:.1em;color:var(--lamp-on-night);margin:0 0 10px}
.band h1{font:400 30px/1.12 var(--serif);margin:0 0 8px;max-width:760px;text-wrap:balance}
.band p.sub{color:var(--cream-quiet);margin:0;max-width:680px;font-size:17px}
.road{display:block;width:100%;max-width:900px;height:auto;margin-top:18px}
.land{height:22px;background:linear-gradient(var(--night),var(--land-mid,color-mix(in srgb,var(--night) 55%,var(--stone))) 40%,var(--land-low,var(--stone)))}
main{max-width:820px;padding:0 max(4vw,16px) 64px;margin:0 auto}
.hero{background:var(--vellum);border:1px solid var(--rule);border-top:3px solid var(--bronze);border-radius:6px;padding:28px;margin:28px 0}
.hero h2{font:400 22px/1.2 var(--serif);margin:0 0 10px}
.hero ol{margin:8px 0 16px;padding-left:22px}
.go{display:inline-block;background:var(--night);color:var(--cream);font:600 17px/1 var(--sans);padding:14px 20px;border-radius:4px;text-decoration:none;min-height:44px}
.go:focus-visible,a:focus-visible,textarea:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--lamp);outline-offset:2px}
nav.jump{position:sticky;top:0;z-index:5;background:var(--paper);border-bottom:1px solid var(--rule);display:flex;gap:4px 20px;flex-wrap:nowrap;overflow-x:auto;padding:0 max(4vw,16px)} nav.jump a{flex:none}
nav.jump a{color:var(--ink);font:600 14px/1.3 var(--sans);padding:13px 0;text-decoration:none;display:inline-block;border-bottom:2px solid transparent;min-width:44px;text-align:center}
nav.jump a:hover{border-color:var(--bronze)}
.week{padding-top:28px;border-top:1px solid var(--rule);margin-top:40px}
.eyebrow{font:600 14px/1.3 var(--sans);letter-spacing:.1em;color:var(--earth-ink);margin:0 0 8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
h2{font:400 30px/1.15 var(--serif);margin:0 0 12px;text-wrap:balance}
h3{font:400 22px/1.2 var(--serif);margin:28px 0 8px}
.week h2+p, .week p{margin:0 0 14px}
em{font-style:italic}
.week a{padding-block:10px}
.card{background:var(--vellum);border:1px solid var(--rule);border-top:3px solid var(--bronze);border-radius:6px;padding:18px 22px;margin:22px 0}
.card.k-where{background:var(--card)}
.card.k-care{background:var(--dawn-ground);border-top-color:var(--lamp)}
.card.k-cord .eyebrow{color:var(--night)}
.card.k-story{border-top-color:var(--earth)}
.card.k-pause{border-top-color:var(--night)}
.mk{width:22px;height:22px;color:var(--earth);flex:none}
.slot{margin:22px 0}
.slotbox{aspect-ratio:21/8;border:2px dashed var(--stone);border-radius:6px;display:grid;place-items:center;background:repeating-linear-gradient(135deg,var(--vellum) 0 12px,var(--paper) 12px 24px)}
.slotbox span{font:600 14px/1.3 var(--sans);color:var(--quiet)}
figcaption{font-size:14px;margin-top:8px}
.q{color:var(--quiet);font-size:14px}
blockquote{margin:18px 0;padding:6px 0 6px 18px;border-left:3px solid var(--testimony);font:400 17px/1.6 var(--serif)}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;margin:14px 0;font-size:15px;background:var(--card)}
th,td{border-bottom:1px solid var(--rule);padding:8px 10px;text-align:left;vertical-align:top}
th{font:600 14px/1.3 var(--sans);color:var(--earth-ink)}
.notes{background:var(--card);border:1px solid var(--rule);border-top:3px solid var(--lamp);border-radius:6px;padding:18px 22px;margin:28px 0 0}
.notes h3{margin-top:0}
.box{position:relative}
textarea{width:100%;font:17px/1.5 var(--sans);color:var(--ink);background:var(--vellum);border:1px solid var(--stone);border-radius:4px;padding:12px 52px 12px 12px;resize:vertical}
.mic{position:absolute;right:8px;bottom:12px;width:44px;height:44px;border-radius:999px;border:1px solid var(--rule);background:var(--card);color:var(--ink);display:grid;place-items:center;cursor:pointer}
.mic svg{width:20px;height:20px}
.mic.on{background:var(--night);color:var(--cream)}
.state{font-size:14px;color:var(--quiet);margin:8px 0 0}
.me{display:flex;gap:12px;align-items:center;font:600 17px/1.3 var(--sans);margin:18px 0 6px;min-height:44px}
.me input{width:24px;height:24px;accent-color:var(--night)}
footer{font-size:14px;color:var(--quiet);border-top:1px solid var(--rule);margin-top:48px;padding-top:16px}
@media(max-width:600px){.band h1{font-size:28px} h2{font-size:26px} .card,.notes,.hero{padding:16px} table{font-size:14px}
.stack thead{display:none}.stack tr{display:grid;padding-block:10px}.stack td{display:flow-root;border:0;padding:3px 0;padding-inline-start:8em;text-align:start}.stack td::before{content:attr(data-l);float:inline-start;width:7.5em;margin-inline-start:-8em;white-space:normal;font-weight:600;color:var(--earth-ink);font-size:13px}.stack td:empty{display:none}}
@media(prefers-reduced-motion:no-preference){.lampdot{animation:warm 2.4s ease-out 1}}
@keyframes warm{from{opacity:.2}to{opacity:1}}
/* the picture places, chosen in the course flow */
.story{margin:28px 0 0}
.story h2{margin-bottom:6px}
.strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:14px;margin-top:14px}
.strip a{text-decoration:none;color:var(--ink);font:600 14px/1.3 var(--sans)}
.strip img{display:block;width:100%;aspect-ratio:1820/1024;object-fit:cover;border-radius:4px;border:1px solid var(--rule);background:var(--vellum)}
.strip a.open img{outline:2px dashed var(--stone);outline-offset:-2px}
.strip small{display:block;font:400 13px/1.3 var(--sans);color:var(--quiet);margin-top:2px}
.pick-img{display:block;width:100%;aspect-ratio:1820/1024;object-fit:cover;border-radius:6px;background:var(--vellum)}
.pick-bar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:10px}
.pick-takes{display:flex;gap:8px}
.pick-t{border:2px solid transparent;border-radius:6px;background:var(--card);padding:2px;cursor:pointer;font:600 13px/1.2 var(--sans);color:var(--ink);text-align:left}
.pick-t img{display:block;width:92px;aspect-ratio:1820/1024;object-fit:cover;border-radius:4px}
.pick-t span{display:block;padding:4px 2px 2px}
.pick-t[aria-pressed=true],.pick-t.is-only{border-color:var(--night)}
.pick-t.is-only{cursor:default}
.pick-use{background:var(--night);color:var(--cream);border:0;border-radius:4px;font:600 16px/1 var(--sans);padding:13px 18px;min-height:44px;cursor:pointer}
.pick-use[disabled]{background:var(--dawn-ground);color:var(--ink);cursor:default}
.pick-state{font-size:14px;color:var(--quiet)}
.cover{margin:16px 0 8px}
.cover img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:6px}
.cover figcaption{margin-top:10px;font:400 17px/1.5 var(--sans)}
.cover figcaption .q{display:block;font-size:14px}
.cover figcaption b{display:block;font:400 22px/1.2 var(--serif);margin:4px 0}

.week p.pick-rec{margin:.5rem 0 0;font-size:14px;line-height:1.45}
`;

  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>';

  function start(D, T) {
    var TX = Object.assign({}, TEXT, D.text || {});
    var COURSE = D.course || {};
    var KEEP = Object.assign({ notes: 'notes/{key}', choice: 'notes/pic2-{key}', localNotes: 'course-', localChoice: 'course-pic-' }, D.keep || {});
    var WHO = Object.assign({ note: 'viewer', rule: 'viewer' }, D.who || {});
    var path = function (pat, k) { return pat.replace('{key}', k); };

    document.documentElement.setAttribute('data-build', BUILD);
    document.title = (COURSE.name || 'Course') + ' · Read';
    if (D.fonts) { var fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = D.fonts; document.head.appendChild(fl); }
    var st = document.createElement('style'); st.textContent = rootVars(T) + '\n' + CSS; document.head.appendChild(st);

    /* ---------- the page ---------- */
    var band = D.band || {}, h = '';
    h += '<header class="band"><p class="eb">' + esc(band.eyebrow || '') + '</p><h1>' + esc(band.title || '') + '</h1><p class="sub">' + esc(band.sub || '') + '</p>' + tokenize(band.road || '', T) + '</header>';
    h += '<div class="land" aria-hidden="true"></div>';
    var nav = (D.nav || []).concat(D.units.map(function (u) { return { href: '#' + u.key, label: u.label }; }));
    h += '<nav class="jump" aria-label="On this page">' + nav.map(function (n) { return '<a href="' + esc(n.href) + '">' + esc(n.label) + '</a>'; }).join('') + '</nav><main>';
    h += '<section class="hero" id="start">\n' + tokenize(D.hero || '', T) + '\n</section>';
    var cv = D.cover || {};
    h += '<section class="story" id="pictures"><h2>' + esc((D.pictures && D.pictures.heading) || 'The Story in Pictures') + '</h2>'
      + '<figure class="cover"><img src="' + esc(cv.file) + '" alt="' + esc(cv.alt || '') + '"><figcaption><span class="q">' + (cv.kicker || '') + '</span><b>' + (cv.title || esc(COURSE.name || '')) + '</b>' + (cv.blurb || '') + '</figcaption></figure>'
      + '<p class="q" id="pic-count"></p><div class="strip" id="strip"></div></section>';
    D.units.forEach(function (u) { h += '<article class="week" id="' + esc(u.key) + '">' + tokenize(u.html, T) + '\n' + notesHtml(u, D) + '</article>'; });
    h += '<footer>' + (D.footer || []).map(function (p) { return '<p>' + p + '</p>'; }).join('\n') + '<p>Build ' + BUILD + ' · ' + esc(D.date || '') + '</p></footer></main>';
    document.body.innerHTML = h;

    function notesHtml(u, D) {
      var n = Object.assign({}, D.notes || {}, u.notes || {});
      var title = fill(n.title || 'Your Notes on {label}', { label: u.label });
      var k = u.key, c = n.confirm;
      return '<section class="notes" id="n-' + k + '">\n<h3>' + esc(title) + '</h3>\n'
        + (c ? '<label class="me"><input type="checkbox" id="c-' + k + '" data-field="' + esc(c.field || 'confirmed') + '"> ' + esc(c.label) + '</label>\n' : '')
        + '<p class="q">' + (n.hint || '') + '</p>\n'
        + '<div class="box"><textarea id="t-' + k + '" data-key="' + k + '" rows="' + (n.rows || 6) + '" placeholder="' + esc(n.placeholder || '') + '"></textarea>\n'
        + '<button class="mic" type="button" data-for="t-' + k + '" hidden aria-label="Talk">' + MIC + '</button></div>\n'
        + '<p class="state" id="s-' + k + '" aria-live="polite">' + esc(TX.notKeptYet) + '</p>\n</section>';
    }

    /* ---------- who may note and who may rule ---------- */
    var perm = { note: WHO.note === 'viewer', rule: WHO.rule === 'viewer' };   /* closed until the user is known, unless anyone may */
    var dbh = null;

    /* ---------- notes ---------- */
    var keys = D.units.map(function (u) { return u.key; });
    var timers = {};
    var setState = function (k, t) { var e = document.getElementById('s-' + k); if (e) e.textContent = t; };
    function lsNote(k, v) { try { if (v === undefined) return localStorage.getItem(KEEP.localNotes + k); localStorage.setItem(KEEP.localNotes + k, v); } catch (e) { return null; } }
    keys.forEach(function (k) {
      var t = document.getElementById('t-' + k), d = lsNote(k); if (d && !t.value) t.value = d;
      t.addEventListener('input', function () { lsNote(k, t.value); setState(k, 'Writing…'); clearTimeout(timers[k]); timers[k] = setTimeout(function () { saveNote(k); }, 1200); });
      var c = document.getElementById('c-' + k); if (c) c.addEventListener('change', function () { saveNote(k); });
    });
    async function saveNote(k) {
      var t = document.getElementById('t-' + k), c = document.getElementById('c-' + k);
      if (!perm.note) return;
      if (!dbh) { setState(k, 'Kept on this device only. Open this page signed in to Claude to keep it for our team.'); return; }
      var data = { text: t.value, at: new Date().toISOString() };
      if (c) data[c.dataset.field] = c.checked;
      try { await dbh.doc(path(KEEP.notes, k)).set(data); setState(k, 'Kept · ' + tm() + ' Central'); }
      catch (e) { setState(k, 'Not kept just now. Your words are safe on this device; it will try again when you type.'); }
    }

    /* ---------- pictures ---------- */
    var PL = ((D.pictures && D.pictures.places) || []);
    var P = {};            /* key -> place with its drawable takes */
    PL.forEach(function (p) {
      var shown = (p.takes || []).filter(function (t) { return t && t.passed === true && t.file; });   /* a failed take is never drawn */
      var ran = !!(p.review && p.review.ran === true);
      var pick = null;
      if (ran && p.pick && shown.some(function (t) { return t.n === p.pick.take; })) pick = p.pick;   /* a pick is a passing take, after a review that ran */
      else if (ran && p.pick) console.warn('COURSE-READ: pick for ' + p.key + ' is not a passing take; ignored');
      P[p.key] = { def: p, takes: shown, ran: ran, pick: pick, ok: ran && shown.length > 0 };
    });
    var KEYS = PL.map(function (p) { return p.key; });
    var shownTake = {}, chosen = {}, figs = {};
    var file = function (k, n) { var t = P[k].takes.filter(function (x) { return x.n === n; })[0]; return t ? t.file : ''; };
    function lsPic(k, v) { try { if (v === undefined) return localStorage.getItem(KEEP.localChoice + k); localStorage.setItem(KEEP.localChoice + k, v); } catch (e) { return null; } }

    function findFigure(p) {
      var f = document.querySelector('figure.slot[data-place="' + p.key + '"]'); if (f) return f;
      var art = document.getElementById(p.unit); if (!art) return null;
      f = document.createElement('figure'); f.className = 'slot'; f.setAttribute('data-place', p.key);
      f.innerHTML = '<div class="slotbox"></div><figcaption><b>' + esc(p.caption || p.label) + '</b></figcaption>';
      var after = (p.after && document.querySelector('figure.slot[data-place="' + p.after + '"]')) || art.querySelector('h2');
      if (!after) return null;
      after.parentNode.insertBefore(f, after.nextSibling); return f;
    }
    function beingDrawn(fig) {
      var box = fig.querySelector('.slotbox'); if (!box) return;
      var sp = box.querySelector('span'); if (!sp) { sp = document.createElement('span'); box.appendChild(sp); }
      sp.textContent = TX.beingDrawn;
    }
    function build(k, fig) {
      var q = P[k], pick = q.pick;
      fig.id = 'pic-' + k;
      var cap = fig.querySelector('figcaption b'); var alt = cap ? cap.textContent : q.def.label;
      var w = document.createElement('div'); w.className = 'pick';
      w.innerHTML = '<img class="pick-img" alt="">'
        + '<div class="pick-bar"><div class="pick-takes" role="group" aria-label="Takes for this picture">'
        + q.takes.map(function (t) {
          var inner = '<img src="' + esc(t.file) + '" alt="" loading="lazy"><span>Take ' + t.n + (pick && pick.take === t.n ? ' · Our pick' : '') + '</span>';
          /* one passing take: a labeled picture, not a button that does nothing */
          return q.takes.length > 1 ? '<button type="button" class="pick-t" data-t="' + t.n + '">' + inner + '</button>' : '<div class="pick-t is-only" data-t="' + t.n + '">' + inner + '</div>';
        }).join('')
        + '</div><button type="button" class="pick-use"></button><span class="pick-state" aria-live="polite"></span></div>'
        + (pick ? '<p class="pick-rec"><b>Our pick: Take ' + pick.take + '.</b> ' + esc(pick.reason || '') + '</p>' : '');
      var box = fig.querySelector('.slotbox'); if (box) box.replaceWith(w); else fig.insertBefore(w, fig.firstChild);
      w.querySelector('.pick-img').alt = alt;
      w.querySelectorAll('button.pick-t').forEach(function (b) { b.addEventListener('click', function () { shownTake[k] = +b.dataset.t; paint(k); }); });
      w.querySelector('.pick-use').addEventListener('click', function () { choose(k); });
      figs[k] = fig;
    }
    function paint(k) {
      var f = figs[k]; if (!f) return; var n = shownTake[k];
      f.querySelector('.pick-img').src = file(k, n);
      f.querySelectorAll('button.pick-t').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.t === n)); });
      var u = f.querySelector('.pick-use'), is = chosen[k] === n;
      u.disabled = is || !perm.rule; u.textContent = is ? ('Take ' + n + ' chosen') : ('Use Take ' + n);
      var s = f.querySelector('.pick-state');
      if (!s.dataset.busy) s.textContent = chosen[k] ? ('Chosen: Take ' + chosen[k] + '.') : (perm.rule ? TX.notChosen : fill(TX.noRule, { who: ROLE_WORD[WHO.rule] || WHO.rule }));
      strip();
    }
    function strip() {
      var el = document.getElementById('strip'); if (!el) return;
      var cvr = D.cover || {};
      el.innerHTML = '<a href="#pictures"><img src="' + esc(cvr.file) + '" alt="' + esc(cvr.stripAlt || '') + '">' + esc(TX.courseStrip) + '<small>' + esc(TX.liveToday) + '</small></a>'
        + KEYS.filter(function (k) { return figs[k]; }).map(function (k, i) {
          return '<a href="#pic-' + k + '"' + (chosen[k] ? '' : ' class="open"') + '><img src="' + esc(file(k, shownTake[k])) + '" alt="' + esc(P[k].def.label) + ', take ' + shownTake[k] + '">' + (i + 1) + ' · ' + esc(P[k].def.label) + '<small>' + (chosen[k] ? ('Take ' + chosen[k] + ' chosen') : 'Not chosen yet') + '</small></a>';
        }).join('');
      var n = KEYS.filter(function (k) { return chosen[k]; }).length;
      var c = document.getElementById('pic-count');
      if (c) c.textContent = Object.keys(figs).length ? fill(TX.countSome, { n: n, total: KEYS.length }) : TX.countNone;
    }
    async function choose(k) {
      if (!perm.rule) return;
      var n = shownTake[k]; chosen[k] = n; lsPic(k, String(n)); paint(k);
      var s = figs[k].querySelector('.pick-state');
      if (!dbh) { s.textContent = 'Chosen: Take ' + n + '. Kept on this device only. Open this page signed in to Claude to keep it for our team.'; return; }
      s.dataset.busy = '1'; s.textContent = 'Keeping…';
      try { await dbh.doc(path(KEEP.choice, k)).set({ take: 'take' + n, at: new Date().toISOString() }); s.textContent = 'Chosen: Take ' + n + '. Kept · ' + tm() + ' Central.'; }
      catch (e) { s.textContent = 'Chosen: Take ' + n + ' on this device. Not kept for our team just now; choose again in a moment.'; }
      delete s.dataset.busy;
    }
    var passing = function (k, n) { return P[k].takes.some(function (t) { return t.n === n; }); };
    PL.forEach(function (p) {
      var k = p.key, fig = findFigure(p); if (!fig) return;
      if (!P[k].ok) { beingDrawn(fig); return; }          /* review not run, or nothing passed: no pick, no picture */
      var d = lsPic(k); d = d && passing(k, +d) ? +d : 0;
      chosen[k] = d; shownTake[k] = d || (P[k].pick ? P[k].pick.take : P[k].takes[0].n);
      build(k, fig); paint(k);
    });
    strip();

    /* ---------- the keep: notes and choices, loaded once ---------- */
    async function resolveRoles() {
      var need = [WHO.note, WHO.rule].some(function (r) { return r && r !== 'viewer'; });
      if (!need) return;
      var u = null; try { u = await window.claude.use('user'); } catch (e) { u = null; }
      var ok = async function (r) {
        if (!r || r === 'viewer') return true; if (!u) return false;
        try { if (r === 'owner') return !!(await u.isOwner()); if (r === 'editor') return !!((await u.isOwner()) || (await u.canEdit())); } catch (e) { }
        return false;
      };
      perm.note = await ok(WHO.note); perm.rule = await ok(WHO.rule);
    }
    function applyRoles() {
      document.querySelectorAll('.notes textarea, .notes input').forEach(function (e) { e.disabled = !perm.note; });
      if (!perm.note) keys.forEach(function (k) { var s = document.getElementById('s-' + k); if (s && !s.textContent.indexOf(TX.notKeptYet)) s.textContent = fill(TX.noNote, { who: ROLE_WORD[WHO.note] || WHO.note }); });
      Object.keys(figs).forEach(paint);
    }
    (async function () {
      if (!window.claude) { await resolveRoles().catch(function () { }); applyRoles(); finish(); return; }
      try { dbh = await window.claude.use('db'); } catch (e) { dbh = null; }
      await resolveRoles().catch(function () { });
      applyRoles();
      if (dbh) {
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          try {
            var snap = await dbh.doc(path(KEEP.notes, k)).get(), v = snap && (snap.data ? snap.data() : snap);
            var t = document.getElementById('t-' + k), c = document.getElementById('c-' + k);
            if (v && v.text) { if (!t.value) t.value = v.text; setState(k, 'Kept · earlier'); }
            if (c && v && v[c.dataset.field]) c.checked = true;
          } catch (e) { }
        }
        for (var j = 0; j < KEYS.length; j++) {
          var q = KEYS[j]; if (!figs[q]) continue;
          try {
            var sn = await dbh.doc(path(KEEP.choice, q)).get(), w = sn && (sn.data ? sn.data() : sn);
            if (w && w.take) { var n = +String(w.take).replace(/\D/g, ''); if (n && passing(q, n)) { chosen[q] = n; shownTake[q] = n; lsPic(q, String(n)); paint(q); } }
          } catch (e) { }
        }
      }
      var dict = null; try { dict = await window.claude.use('dictation'); } catch (e) { }
      if (dict && perm.note) {
        var target = null, btn = null;
        dict.onFinal(function (r) { if (target) { target.value = (target.value ? target.value.replace(/\s*$/, ' ') : '') + r.text; target.dispatchEvent(new Event('input')); } });
        dict.onState(function (r) { if (btn) btn.classList.toggle('on', r.state === 'listening'); if (r.state !== 'listening') btn = null; });
        document.querySelectorAll('.mic').forEach(function (b) {
          b.hidden = false;
          b.addEventListener('click', function () {
            if (b.classList.contains('on')) { dict.stop().catch(function () { }); return; }
            target = document.getElementById(b.dataset.for); btn = b; dict.start().catch(function () { b.hidden = true; });
          });
        });
      }
      finish();
    })();

    function finish() {
      window.COURSE_READ = { build: BUILD, course: COURSE.name, ready: true, chosen: chosen };
      console.info(BUILD + ' · ' + COURSE.name + ' · ready');
      document.dispatchEvent(new CustomEvent('course-read:ready', { detail: { build: BUILD } }));
    }
  }
})();
