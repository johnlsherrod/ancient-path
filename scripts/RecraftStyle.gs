/* AP-HOUSE-STYLE build 1.13.5 (the picture run, Nov 28, 2026; the sections below are numbered by their own build, 1.3 to 1.13.5) · Ancient Path Biblical Coaching
   Lives in the "Anthropic Key" Apps Script project beside Code.gs and RecraftCord.gs.
   Reads RECRAFT_API_TOKEN from Script Properties. Never holds a key itself.

   WHAT ROUNDS 1 AND 2 TAUGHT (Oct 20): Recraft's curated looks each carry their own palette and ignore ours
   (yellow-and-red poster, then pink-and-green, purple, two-color woodcut). The house already has a look — the
   twenty graded photographs on the blog shelf — so the house style is built from those, not from someone else's look.

   BUILD 1.3 — Run → buildHouse. One run, no hand step:
     1. fetches ten shelf pictures from the repo (raw.githubusercontent) and creates the custom style at Recraft;
        saves its id as Script Property RECRAFT_STYLE_ID (skipped if the property is already there);
     2. draws the three audition scenes in the house style into the Drive folder
        "Ancient Path — house style audition 3", trying the model and size Recraft will accept and logging which.
     To start the style over: delete RECRAFT_STYLE_ID in Project Settings → Script Properties, then run again.

   FROM THEN ON: apPicture(prompt) draws any picture in the house style with one line (Run → tryHouseStyle to see one).

   Settings (Script Properties):
     RECRAFT_API_TOKEN   required. From recraft.ai/profile/api.
     RECRAFT_STYLE_ID    written by buildHouse. Delete it to start over.
     RECRAFT_MODEL       written by buildHouse: the model name the style answered to.
     RECRAFT_SIZE        written by buildHouse: the wide size the style answered to.
*/

var ROUND = 3;
var RECRAFT_GEN = 'https://external.api.recraft.ai/v1/images/generations';
var RECRAFT_STYLES = 'https://external.api.recraft.ai/v1/styles';
var AUDITION_NAME = 'Ancient Path — house style audition ' + ROUND;
var SHELF = 'https://raw.githubusercontent.com/johnlsherrod/ancient-path/main/pictures/';

// Ten shelf pictures that carry the grade best: muted, foggy, warm-neutral, no faces, no words.
var REFERENCES = ['willow.jpg', 'why-it-stays-fog.jpg', 'field-after-harvest.jpg', 'where-im-from-road.jpg',
  'home-forest.jpg', 'gate-stone-wall.jpg', 'stones-field.jpg', 'crossing.jpg', 'bitter-tree.jpg', 'integrity.jpg'];

// The house in words. Every prompt carries it.
var HOUSE = 'Muted, natural, quiet and still, in soft morning light or thin fog. No faces, no people, no words, ' +
  'no letters, nothing posed. The subject sits in the middle third of a wide frame with calm empty space around it.';

// Tried in order until Recraft accepts one; the winners are saved so later calls go straight to them.
var MODELS = ['', 'recraftv4', 'recraftv4_1', 'recraftv3'];     // '' = let Recraft choose for the style
var SIZES = ['1820x1024', '1792x1024', '1536x1024', '1365x1024', '1024x1024'];

// Three scenes the courses will actually need. Objects, never faces. Each written with its ending in mind.
var SCENES = [
  { name: 'rahab-window',
    prompt: 'A small window high in an old stone city wall. A thin scarlet cord is tied at the window sill and trails straight down the outside of the wall to the ground. Nothing else hangs anywhere; no loops, no knots in the air. First light, the wall mostly in shadow.' },
  { name: 'tent-and-stars',
    prompt: 'A plain dark goat-hair tent pitched alone on open ground at dusk, the first few stars out, a low line of hills far off.' },
  { name: 'basket-in-reeds',
    prompt: 'A small woven basket resting among tall river reeds at the water\'s edge, morning mist on the water.' }
];

/* ---------- Run → buildHouse ---------- */
function buildHouse() {
  var key = key_();
  var props = PropertiesService.getScriptProperties();
  var styleId = props.getProperty('RECRAFT_STYLE_ID');
  if (!styleId) {
    styleId = makeHouseStyle_(key);
    props.setProperty('RECRAFT_STYLE_ID', styleId);
    props.deleteProperty('RECRAFT_MODEL'); props.deleteProperty('RECRAFT_SIZE');
    Logger.log('House style made from ' + REFERENCES.length + ' shelf pictures. RECRAFT_STYLE_ID saved.');
  } else {
    Logger.log('House style already there (RECRAFT_STYLE_ID); drawing with it.');
  }

  var folder = folder_(AUDITION_NAME);
  var have = existing_(folder);
  var drawn = 0, skipped = 0, failed = [];
  SCENES.forEach(function (scene) {
    var fileName = scene.name + '--house.png';
    if (have[fileName]) { skipped++; return; }
    var got = drawHouse_(key, props, styleId, scene.prompt, '');
    if (!got.ok) { failed.push(fileName + ': ' + got.error); return; }
    folder.createFile(UrlFetchApp.fetch(got.url).getBlob().setName(fileName));
    drawn++;
    Logger.log('drew ' + fileName);
  });
  Logger.log('Audition ' + ROUND + ': ' + drawn + ' drawn, ' + skipped + ' already there, ' + failed.length + ' failed.');
  failed.forEach(function (f) { Logger.log('  ' + f); });
  Logger.log('Folder: ' + folder.getUrl());
}

/* Creates the custom style from the shelf pictures. Returns the style id. */
function makeHouseStyle_(key) {
  var payload = { style: 'realistic_image' };
  REFERENCES.forEach(function (name, i) {
    var res = UrlFetchApp.fetch(SHELF + name, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('Could not fetch the shelf picture ' + name + ' (' + res.getResponseCode() + ')');
    payload['file' + (i + 1)] = res.getBlob().setName(name);
  });
  var res = UrlFetchApp.fetch(RECRAFT_STYLES, {
    method: 'post', headers: { Authorization: 'Bearer ' + key }, payload: payload, muteHttpExceptions: true
  });
  var status = res.getResponseCode(), text = res.getContentText() || '';
  if (status !== 200) throw new Error('Recraft refused the style (' + status + '): ' + text.slice(0, 300));
  var id = JSON.parse(text).id;
  if (!id) throw new Error('Recraft answered without a style id: ' + text.slice(0, 300));
  return id;
}

/* Draws one picture in the house style, finding (then remembering) the model and size the style accepts. */
function drawHouse_(key, props, styleId, prompt, size) {
  var models = props.getProperty('RECRAFT_MODEL') !== null ? [props.getProperty('RECRAFT_MODEL')] : MODELS;
  var sizes = size ? [size] : (props.getProperty('RECRAFT_SIZE') ? [props.getProperty('RECRAFT_SIZE')] : SIZES);
  var last = '';
  for (var m = 0; m < models.length; m++) {
    for (var s = 0; s < sizes.length; s++) {
      var body = { prompt: prompt + ' ' + HOUSE, style_id: styleId, size: sizes[s], n: 1 };
      if (models[m]) body.model = models[m];
      var got = generate_(key, body);
      if (got.ok) {
        if (!props.getProperty('RECRAFT_SIZE')) {
          props.setProperty('RECRAFT_MODEL', models[m]); props.setProperty('RECRAFT_SIZE', sizes[s]);
          Logger.log('Recraft accepted model "' + (models[m] || 'default') + '" at ' + sizes[s] + '; remembered.');
        }
        return got;
      }
      last = got.error;
      if (last.indexOf('size') < 0 && last.indexOf('model') < 0 && last.indexOf('style') < 0) return got;   // a real failure, not a shape mismatch
    }
  }
  return { ok: false, error: last };
}

/* One line, any picture, the house style. Returns the Drive file. */
function apPicture(prompt, size) {
  var key = key_();
  var props = PropertiesService.getScriptProperties();
  var styleId = props.getProperty('RECRAFT_STYLE_ID');
  if (!styleId) throw new Error('No RECRAFT_STYLE_ID yet. Run buildHouse first.');
  var got = drawHouse_(key, props, styleId, prompt, size || '');
  if (!got.ok) throw new Error('Recraft refused the picture: ' + got.error);
  var name = prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '.png';
  var file = folder_('Ancient Path — pictures').createFile(UrlFetchApp.fetch(got.url).getBlob().setName(name));
  Logger.log('Drew ' + name + ': ' + file.getUrl());
  return file;
}

function tryHouseStyle() {
  apPicture('A shepherd\'s staff leaning against a stone wall beside an open wooden gate.');
}

/* ---------- the call to Recraft ---------- */
function generate_(key, body) {
  var res;
  try {
    res = UrlFetchApp.fetch(RECRAFT_GEN, {
      method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + key },
      payload: JSON.stringify(body), muteHttpExceptions: true
    });
  } catch (err) { return { ok: false, error: 'network ' + String(err).slice(0, 120) }; }
  var status = res.getResponseCode(), text = res.getContentText() || '';
  if (status !== 200) return { ok: false, error: status + ' ' + text.slice(0, 200) };
  var data; try { data = JSON.parse(text).data; } catch (err) { return { ok: false, error: 'bad json' }; }
  if (!data || !data[0] || !data[0].url) return { ok: false, error: 'no picture in the answer' };
  return { ok: true, url: data[0].url };
}

/* ---------- Drive ---------- */
function key_() {
  var key = PropertiesService.getScriptProperties().getProperty('RECRAFT_API_TOKEN');
  if (!key) throw new Error('RECRAFT_API_TOKEN is not in this project\'s Script Properties.');
  return key;
}

function folder_(name) {
  var found = DriveApp.getFoldersByName(name);
  return found.hasNext() ? found.next() : DriveApp.createFolder(name);
}

function existing_(folder) {
  var have = {}, files = folder.getFiles();
  while (files.hasNext()) have[files.next().getName()] = true;
  return have;
}

/* The craftsman's bench, Exodus 31:3 - two takes for Your Growth (Oct 21, 2026). Run -> benchPictures. */
function benchPictures() {
  apPicture('The workbench of an ancient craftsman at first light: a low table of rough acacia wood under the open side of a goat-hair tent held by ropes and pegs, a wooden mallet and a bronze chisel resting beside one piece of acacia wood half carved, fresh shavings on the bench, a thin strip of hammered gold catching the light. Open ground and a line of hills far off.');
    apPicture('A low workbench of rough acacia wood standing alone on open desert ground in thin morning fog, a wooden mallet and a bronze chisel laid down beside one piece of carved acacia wood, a few curls of fresh shavings, a small strip of hammered gold. Nothing else on the bench.');
    }
    

    function benchPicture3() {
  apPicture('A low workbench of weathered hand-hewn acacia wood on open ground in thin morning fog, a goat-hair tent held by ropes and pegs soft in the fog behind it, a line of hills far off. On the bench one wooden mallet lying beside a block of acacia wood half carved, fresh curls of shavings around it. Nothing else on the bench.');
}

/* The two band pictures (Oct 21, 2026): the road at first light for Your Page, the table at Mamre for Your Desk. Run -> bandPictures. Held until John asks. */
function bandPictures() {
  apPicture('An ancient dirt road worn smooth by feet and hooves, running from the bottom of the frame toward a line of low hills, open country on both sides, first light breaking low and warm across thin fog, two old standing stones beside the road. Nothing on the road.');
  apPicture('A low table of rough acacia wood set in the shade of great old oak trees beside a goat-hair tent held by ropes and pegs, on the table three flat loaves of bread, a clay bowl and a clay pitcher, open ground beyond the oaks in warm light and thin haze. No one at the table.');
}

/* What earns its place (Oct 22, 2026, John: show the men a picture of what we are doing): the threshing floor at evening. Many voices are winnowed; one basket of clean grain is set apart for him. Run -> loopPicture. */
function loopPicture() {
  apPicture('A round threshing floor of packed earth and flat stones on a low hilltop at evening, a heap of threshed wheat in the middle with a wooden winnowing fork standing upright in it, a thin drift of chaff blowing away on the wind to one side, and at the near edge of the floor one small woven reed basket filled with clean grain set apart by itself. Open country and a line of low hills beyond in warm low light. No one on the floor.');
  apPicture('A stone threshing floor at evening seen from low and close: in the foreground one small woven reed basket of clean grain set apart on the flat stones, behind it a heap of threshed wheat with a wooden winnowing fork leaning in it, chaff drifting off on the wind, a line of low hills far beyond in warm low light. No one there.');
}

/* ---------- The land (For your road on Your Page) · build 1.4 ----------
   The master scene: week one, morning, the whole land empty but for the gate and the staked plot. Drawn twice,
   once in the house style (the photographs' grade) and once in Recraft's vector style with the house colors,
   both 1820x1024, so John can judge each by the basket test (could it sit beside the willow?).
   Every later piece of the kit is drawn against the master so one horizon and one light hold. */

var LAND_SIZE = '1820x1024';

// The land in words. Every land prompt carries it in place of HOUSE (a whole land is not a subject in the middle third).
var LAND = 'Muted, natural, quiet and still. No faces, no words, no letters, nothing posed, nothing modern. ' +
  'One wide frame, the horizon a third of the way down.';

// The house colors for the vector style, taken from the shelf: stone, camel, olive, fog, on cream.
var LAND_COLORS = { colors: [ {rgb: [142, 138, 116]}, {rgb: [176, 122, 62]}, {rgb: [107, 111, 78]}, {rgb: [196, 196, 190]} ],
  background_color: {rgb: [251, 247, 239]} };

var LAND_MASTER = 'A wide stretch of ancient near-eastern farmland at first light, seen from just inside its near edge. ' +
  'In the near left corner, a low gate of weathered wood standing open in a dry-stone wall. ' +
  'In the middle ground on bare earth, four wooden stakes with a cord strung low between them marking the rectangle where a house will stand; nothing built yet. ' +
  'A small clear stream running across the land from one side to the other, flat stones at its edge. ' +
  'Near the stream a bare garden bed of freshly turned dark earth edged with field stones, nothing planted. ' +
  'On the right, a low table of rough acacia wood in the shade of one old oak tree, in sight of the staked plot. ' +
  'Beyond, open grass and a line of low hills on the horizon in thin morning fog. ' +
  'Soft light from the left, long low shadows. No buildings, no roads, no people, no animals.';

/* Run → landMaster. Two files land in "Ancient Path — pictures": land-master--house.webp and land-master--vector.svg.
   With GITHUB_TOKEN in Script Properties (a fine-grained token, repo ancient-path, Contents read and write) each file is
   also committed to the repo at pictures/land/ so a Cowork task can read it back; without the token, Drive only. */
function landMaster() {
  var a = landPicture_('land-master--house', LAND_MASTER, 'house');
  var b = landPicture_('land-master--vector', LAND_MASTER, 'vector');
  Logger.log('Master drawn.\nHouse: ' + a.getUrl() + '\nVector: ' + b.getUrl());
}

/* One land picture, named, in the house style ('house') or the vector style ('vector'). Returns the Drive file.
   The kit pieces will come through here too, so every piece is drawn, named and filed the same way. */
function landPicture_(name, prompt, kind) {
  var key = key_();
  var props = PropertiesService.getScriptProperties();
  var body = { prompt: prompt + ' ' + LAND, size: LAND_SIZE, n: 1 };
  if (kind === 'vector') {
    body.style = 'vector_illustration';
    body.controls = LAND_COLORS;
  } else {
    var styleId = props.getProperty('RECRAFT_STYLE_ID');
    if (!styleId) throw new Error('No RECRAFT_STYLE_ID yet. Run buildHouse first.');
    body.style_id = styleId;
    if (props.getProperty('RECRAFT_MODEL')) body.model = props.getProperty('RECRAFT_MODEL');
  }
  var got = generate_(key, body);
  if (!got.ok) throw new Error('Recraft refused ' + name + ': ' + got.error);
  var blob = UrlFetchApp.fetch(got.url).getBlob();
  var type = String(blob.getContentType() || '');
  var ext = type.indexOf('svg') >= 0 ? '.svg' : type.indexOf('png') >= 0 ? '.png' : type.indexOf('jpeg') >= 0 ? '.jpg' : '.webp';
  blob.setName(name + ext);
  var file = folder_('Ancient Path — pictures').createFile(blob);
  Logger.log('Drew ' + name + ext + ': ' + file.getUrl());
  pushToRepo_('pictures/land/' + name + ext, blob);
  return file;
}

/* Commits one file to github.com/johnlsherrod/ancient-path on main when GITHUB_TOKEN is set; otherwise does nothing.
   A file already there is replaced (its sha is fetched first). Logs the result; never throws, so Drive always keeps the picture. */
function pushToRepo_(path, blob) {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) { Logger.log('No GITHUB_TOKEN; ' + path + ' stays in Drive only.'); return; }
  var url = 'https://api.github.com/repos/johnlsherrod/ancient-path/contents/' + path;
  var headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  var sha = '';
  var look = UrlFetchApp.fetch(url, { headers: headers, muteHttpExceptions: true });
  if (look.getResponseCode() === 200) { try { sha = JSON.parse(look.getContentText()).sha || ''; } catch (e) {} }
  var payload = { message: 'land kit: ' + path.split('/').pop(), content: Utilities.base64Encode(blob.getBytes()) };
  if (sha) payload.sha = sha;
  var res = UrlFetchApp.fetch(url, { method: 'put', contentType: 'application/json', headers: headers,
    payload: JSON.stringify(payload), muteHttpExceptions: true });
  var code = res.getResponseCode();
  Logger.log(code === 200 || code === 201 ? 'Committed ' + path : 'GitHub refused ' + path + ' (' + code + '): ' + res.getContentText().slice(0, 200));
}

/* build 1.4.1 (Oct 24): Recraft's default vector model is V4.1 and refuses 1820x1024. Run → landMasterVector draws the vector
   master alone, trying the v3 vector model at 1820x1024 first, then the nearest wide sizes, and logs which one Recraft took. */
function landMasterVector() {
  var key = key_();
  var tries = [ { model: 'recraftv3', size: '1820x1024' }, { size: '1536x1024' }, { model: 'recraftv3', size: '1536x1024' }, { size: '1365x1024' } ];
  var last = '';
  for (var i = 0; i < tries.length; i++) {
    var body = { prompt: LAND_MASTER + ' ' + LAND, style: 'vector_illustration', controls: LAND_COLORS, size: tries[i].size, n: 1 };
    if (tries[i].model) body.model = tries[i].model;
    var got = generate_(key, body);
    if (got.ok) {
      var blob = UrlFetchApp.fetch(got.url).getBlob();
      var ext = String(blob.getContentType() || '').indexOf('svg') >= 0 ? '.svg' : '.webp';
      blob.setName('land-master--vector' + ext);
      var file = folder_('Ancient Path — pictures').createFile(blob);
      Logger.log('Vector accepted model "' + (tries[i].model || 'default') + '" at ' + tries[i].size + '. Drew land-master--vector' + ext + ': ' + file.getUrl());
      pushToRepo_('pictures/land/land-master--vector' + ext, blob);
      return;
    }
    last = got.error;
    Logger.log('vector try ' + (tries[i].model || 'default') + ' at ' + tries[i].size + ' refused: ' + last);
  }
  throw new Error('Recraft refused the vector master every way: ' + last);
}


// ============================================================
// RecraftStyle.gs — build 1.5 — THE LAND LINE
// Appended after landMasterVector (build 1.4.1). Nothing above is changed.
//
// What this does, in John's order:
//   1. landLineAudition  — one scene (the gate, the man at the near edge),
//                          drawn three ways on cream. John rules the line.
//   2. landRefs          — four more pieces drawn in the ruled line.
//      landBuildStyle    — the Recraft style built from those five pictures,
//                          saved as Script Property LAND_STYLE_ID
//                          (never RECRAFT_STYLE_ID, which stays the house style).
//   3. landFrames        — in that style: the gate (frame 1), the horizon with the
//                          mountain and the sun at its setting (frame 12), the two
//                          men on the road (after); the man alone from behind
//                          standing, walking, seated; the ground only.
//   4. landPieces        — house (window unlit), the light, garden, stream under
//                          a plank, table under a tree.
//
// Every picture: vector (recraftv3), cream paper, camel the only wash, no words,
// nothing modern, the age and the making named, never a cord. Pictures land in
// the Drive folder "Ancient Path — pictures". Nothing goes to the repo from here.
// ============================================================

var LL_BUILD = '1.5';
var LL_FOLDER = 'Ancient Path — pictures';
var LL_PAPER = [251, 247, 239];   // cream #FBF7EF
var LL_WASH  = [176, 122, 62];    // camel #B07A3E
var LL_INK   = [59, 42, 30];      // the line itself, dark umber ink
var LL_MODEL = 'recraftv3';
var LL_WIDE  = '1820x1024';
var LL_TALL  = '1024x1365';
var LL_SQ    = '1024x1024';

// The rules, carried into every prompt.
var LL_RULES = ' Ancient Near East, the age of the patriarchs: dry-stone walls, rough timber held by wooden pegs, goat-hair cloth, packed earthen ground. Nothing modern anywhere. No words, letters, numbers or marks. No rope or cord hanging from anything. Drawn on bare cream paper the color of old parchment; most of the paper is left empty. The only color is one wash of camel brown. Strong, simple, quiet.';

// The man, wherever he appears.
var LL_MAN = 'a man seen only from behind, in a plain belted tunic of goat-hair cloth, bare head, his hands empty at his sides, carrying nothing';

// The three lines auditioned on one scene.
var LL_LINES = {
  A: { name: 'pen and one wash',
       text: 'Drawn with a reed pen in dark umber ink: a fine, sure, broken line, short hatching for shadow, and one flat wash of camel brown laid over the ground and the gate.' },
  B: { name: 'dry brush and one wash',
       text: 'Drawn with a dry brush and charcoal: a dragged, grainy, broken stroke, soft smudged shadow, edges left open, and one loose wash of camel brown over the ground.' },
  C: { name: 'the scribe’s quill and one wash',
       text: 'Drawn with a scribe’s reed quill as on a Torah scroll: each line one pull of the quill, heavy where it begins, thin where it lifts, no hatching, wide bare paper, one wash of camel brown over the ground.' }
};

// The one scene for the audition — the gate.
var LL_GATE = 'An open gate of rough timber held by wooden pegs, set in a low dry-stone wall. A worn earthen path runs from the near edge of the picture through the gate and on into open ground toward low hills. At the near edge, close and large, ' + LL_MAN + ', about to walk through.';

// ---------- plumbing ----------

function ll_props_() { return PropertiesService.getScriptProperties(); }

function ll_token_() {
  var t = ll_props_().getProperty('RECRAFT_API_TOKEN');
  if (!t) throw new Error('RECRAFT_API_TOKEN is not in Script Properties.');
  return t;
}

function ll_folder_() {
  var it = DriveApp.getFoldersByName(LL_FOLDER);
  if (it.hasNext()) return it.next();
  var f = DriveApp.createFolder(LL_FOLDER);
  Logger.log('made Drive folder ' + LL_FOLDER);
  return f;
}

function ll_bytes_(s) { return Utilities.newBlob(s).getBytes().length; }

// One call to Recraft. opts: {size, n, styleId, line}
// With opts.line the prompt is scene + line + rules (audition and references).
// With opts.styleId the prompt is scene + rules and the style carries the line.
function ll_draw_(scene, opts) {
  opts = opts || {};
  var prompt = scene + (opts.line ? ' ' + opts.line : '') + LL_RULES;
  var bytes = ll_bytes_(prompt);
  if (bytes > 1000) throw new Error('prompt is ' + bytes + ' bytes, over Recraft’s 1000: ' + prompt.slice(0, 80));
  var body = {
    prompt: prompt,
    model: LL_MODEL,
    size: opts.size || LL_WIDE,
    n: opts.n || 1,
    response_format: 'url',
    controls: {
      colors: [ { rgb: LL_WASH }, { rgb: LL_INK } ],
      background_color: { rgb: LL_PAPER },
      no_text: true
    }
  };
  if (opts.styleId) body.style_id = opts.styleId; else body.style = 'vector_illustration';
  var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/generations', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ll_token_() },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var text = res.getContentText();
  if (code === 400 && body.controls) {
    // Recraft refused the color controls for this style or model: say so and draw once without them.
    Logger.log('  Recraft 400 with color controls (' + text.slice(0, 160) + ') — drawing once without them; the paper and wash are then in the prompt only.');
    delete body.controls;
    res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/generations', {
      method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ll_token_() },
      payload: JSON.stringify(body), muteHttpExceptions: true
    });
    code = res.getResponseCode(); text = res.getContentText();
  }
  if (code !== 200) throw new Error('Recraft ' + code + ' for ' + (opts.size || LL_WIDE) + ' n=' + (opts.n || 1) + ': ' + text.slice(0, 300));
  var data = JSON.parse(text).data || [];
  return data.map(function (d) { return d.url; });
}

// Fetch a picture URL and save it in the folder under name (svg for vector).
function ll_save_(url, name) {
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('could not fetch ' + name + ': ' + res.getResponseCode());
  var blob = res.getBlob();
  var ct = (res.getHeaders()['Content-Type'] || res.getHeaders()['content-type'] || '').toLowerCase();
  var ext = ct.indexOf('svg') >= 0 ? 'svg' : (ct.indexOf('webp') >= 0 ? 'webp' : (ct.indexOf('png') >= 0 ? 'png' : 'img'));
  var full = name + '.' + ext;
  var folder = ll_folder_();
  var old = folder.getFilesByName(full);
  while (old.hasNext()) old.next().setTrashed(true);   // one file per name; the newer take replaces it
  var file = folder.createFile(blob.setName(full));
  Logger.log('saved ' + full + ' (' + Math.round(file.getSize() / 1024) + ' KB) ' + file.getUrl());
  return file;
}

// Draw and save n takes under base-1, base-2 ...
function ll_takes_(base, scene, opts) {
  var urls = ll_draw_(scene, opts);
  var files = [];
  for (var i = 0; i < urls.length; i++) files.push(ll_save_(urls[i], base + '-' + (i + 1)));
  return files;
}

function ll_need_(key) {
  var v = ll_props_().getProperty(key);
  if (!v) throw new Error(key + ' is not set in Script Properties. Stop here and tell John.');
  return v;
}

// ---------- 1. the audition ----------
// Three lines, one scene, two takes each. Files: land-line-A-1.svg, land-line-A-2.svg, B-1, B-2, C-1, C-2.
function landLineAudition() {
  Logger.log('land line audition — build ' + LL_BUILD + ' — folder: ' + LL_FOLDER);
  ['A', 'B', 'C'].forEach(function (k) {
    Logger.log('line ' + k + ': ' + LL_LINES[k].name);
    try {
      ll_takes_('land-line-' + k, LL_GATE, { line: LL_LINES[k].text, size: LL_WIDE, n: 2 });
    } catch (e) {
      Logger.log('line ' + k + ' FAILED: ' + e.message);
    }
  });
  Logger.log('audition done. Cowork reads the folder and makes the sheet.');
}

// ---------- 2. the references and the style ----------
// Before running: Script Property LAND_LINE = the ruled take, e.g. "B-2".
// Draws four pieces in that line; with the ruled take they are the five references.
function landRefs() {
  var ruled = ll_need_('LAND_LINE');               // e.g. "B-2"
  var k = ruled.charAt(0).toUpperCase();
  if (!LL_LINES[k]) throw new Error('LAND_LINE must start with A, B or C — got ' + ruled);
  var line = LL_LINES[k].text;
  Logger.log('references in line ' + k + ' (' + LL_LINES[k].name + '), ruled take land-line-' + ruled);
  var pieces = [
    ['land-ref-2-man',     'A worn earthen path, and on it ' + LL_MAN + ', walking away along the path, mid-stride. Nothing else on the paper.', LL_TALL],
    ['land-ref-3-house',   'A small one-room house of dry-stone walls with a flat roof of timber beams and packed earth, one small square window, unlit, a low open doorway, standing alone on open ground beside a worn path. Nothing else on the paper.', LL_SQ],
    ['land-ref-4-horizon', 'A worn earthen path running away from the viewer across open ground to a single mountain on the horizon, the sun at its setting behind the mountain’s shoulder, the light of evening. Far along the path, small, ' + LL_MAN + '. The near ground is empty.', LL_WIDE],
    ['land-ref-5-table',   'A low table of rough timber held by wooden pegs, standing under one broad old tree on open ground, the table bare. Nothing else on the paper.', LL_SQ]
  ];
  pieces.forEach(function (p) {
    try { ll_takes_(p[0], p[1], { line: line, size: p[2], n: 1 }); }
    catch (e) { Logger.log(p[0] + ' FAILED: ' + e.message); }
  });
  Logger.log('references drawn. Wait a minute for Drive to make its thumbnails, then run landBuildStyle.');
}

// A PNG for a reference: a Cowork-made <base>.png in the folder if there is one,
// else Drive’s own rendering of the file (works for svg), at width w.
function ll_refPng_(folder, base, w) {
  var ready = folder.getFilesByName(base + '.png');
  if (ready.hasNext()) { var f = ready.next(); Logger.log('  ' + base + '.png from the folder (' + Math.round(f.getSize() / 1024) + ' KB)'); return f.getBlob(); }
  var files = folder.getFiles(), src = null;
  while (files.hasNext()) { var g = files.next(); if (g.getName().indexOf(base + '.') === 0) { src = g; break; } }
  if (!src) throw new Error('no file named ' + base + '.* in ' + LL_FOLDER);
  var res = UrlFetchApp.fetch('https://drive.google.com/thumbnail?sz=w' + w + '&id=' + src.getId(), {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    followRedirects: true,
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('Drive would not render ' + src.getName() + ' (' + res.getResponseCode() + '). Cowork can put ' + base + '.png in the folder instead.');
  var blob = res.getBlob().setName(base + '.png');
  Logger.log('  ' + src.getName() + ' rendered by Drive at w' + w + ' (' + Math.round(blob.getBytes().length / 1024) + ' KB)');
  return blob;
}

// Builds the land style from the five references. Saves LAND_STYLE_ID. Never touches RECRAFT_STYLE_ID.
function landBuildStyle() {
  var ruled = ll_need_('LAND_LINE');
  var folder = ll_folder_();
  var bases = ['land-line-' + ruled, 'land-ref-2-man', 'land-ref-3-house', 'land-ref-4-horizon', 'land-ref-5-table'];
  var widths = [1600, 1200, 1000];   // Recraft takes at most five references, 5 MB in all
  var blobs = null, total = 0;
  for (var wi = 0; wi < widths.length && !blobs; wi++) {
    var tryBlobs = [], sum = 0;
    for (var i = 0; i < bases.length; i++) { var b = ll_refPng_(folder, bases[i], widths[wi]); tryBlobs.push(b); sum += b.getBytes().length; }
    Logger.log('references at w' + widths[wi] + ': ' + Math.round(sum / 1024) + ' KB in all');
    if (sum < 5 * 1024 * 1024) { blobs = tryBlobs; total = sum; }
  }
  if (!blobs) throw new Error('the five references are over 5 MB even at w1000. Cowork makes smaller PNG copies named land-line-' + ruled + '.png, land-ref-2-man.png ... in the folder, then run again.');
  var payload = { style: 'vector_illustration' };
  blobs.forEach(function (b, i) { payload['file' + (i + 1)] = b; });
  var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/styles', {
    method: 'post',
    headers: { Authorization: 'Bearer ' + ll_token_() },
    payload: payload,
    muteHttpExceptions: true
  });
  var code = res.getResponseCode(), text = res.getContentText();
  if (code !== 200) throw new Error('Recraft styles ' + code + ': ' + text.slice(0, 300));
  var id = JSON.parse(text).id;
  if (!id) throw new Error('no style id in: ' + text.slice(0, 300));
  var props = ll_props_();
  var house = props.getProperty('RECRAFT_STYLE_ID');
  props.setProperty('LAND_STYLE_ID', id);
  Logger.log('LAND_STYLE_ID saved: ' + id + ' (' + blobs.length + ' references, ' + Math.round(total / 1024) + ' KB). RECRAFT_STYLE_ID untouched: ' + (props.getProperty('RECRAFT_STYLE_ID') === house ? 'yes' : 'NO — tell John'));
  // one picture in the new style, for the eye
  try { ll_takes_('land-style-test-gate', LL_GATE, { styleId: id, size: LL_WIDE, n: 1 }); }
  catch (e) { Logger.log('style test FAILED: ' + e.message); }
  Logger.log('style built. Next: landFrames.');
}

// ---------- 3. the frames ----------
function landFrames() {
  var sid = ll_need_('LAND_STYLE_ID');
  Logger.log('frames in LAND_STYLE_ID ' + sid);
  var frames = [
    ['land-frame-01-gate', LL_GATE, LL_WIDE],
    ['land-frame-12-horizon', 'A worn earthen path running away from the viewer across open ground to a single mountain on the horizon, the sun at its setting behind the mountain’s shoulder, the light of evening. Far along the path, small, ' + LL_MAN + '. The near ground is empty.', LL_WIDE],
    ['land-after-two-men', 'A worn earthen path across open ground, and on it two men seen only from behind, walking side by side, one half a step ahead, both in plain belted tunics of goat-hair cloth, bare heads, hands empty, carrying nothing, the gate small and far behind them. Nothing else on the paper.', LL_WIDE],
    ['land-man-standing', 'On bare paper, nothing else: ' + LL_MAN + ', standing still, feet set, looking ahead.', LL_TALL],
    ['land-man-walking',  'On bare paper, nothing else: ' + LL_MAN + ', walking away, mid-stride.', LL_TALL],
    ['land-man-seated',   'On bare paper, nothing else: ' + LL_MAN + ', seated on a low flat stone, his back to the viewer, his forearms resting on his knees.', LL_TALL],
    ['land-ground', 'The land empty: a worn earthen path from the near edge of the picture to a far low line of hills, a short run of dry-stone wall at the left, open ground, bare sky. No gate, no house, no man, no tree, no water. Nothing else on the paper.', LL_WIDE]
  ];
  frames.forEach(function (f) {
    try { ll_takes_(f[0], f[1], { styleId: sid, size: f[2], n: 2 }); }
    catch (e) { Logger.log(f[0] + ' FAILED: ' + e.message); }
  });
  Logger.log('frames drawn. Cowork makes the contact sheet; John rules each yes or redraw.');
}

// ---------- 4. the pieces ----------
function landPieces() {
  var sid = ll_need_('LAND_STYLE_ID');
  Logger.log('pieces in LAND_STYLE_ID ' + sid);
  var pieces = [
    ['land-house-unlit', 'On bare paper, nothing else: a small one-room house of dry-stone walls with a flat roof of timber beams and packed earth, one small square window, dark and unlit, a low open doorway.', LL_SQ],
    ['land-light', 'On bare paper, nothing else: one small square window in a dry-stone wall at evening, warm light glowing from within the room, seen only through the window. No lamp, no flame, no hand, no cord.', LL_SQ],
    ['land-garden', 'On bare paper, nothing else: a small plot of ground newly broken and turned, edged with a low line of fieldstones, the first shoots standing in two short rows.', LL_SQ],
    ['land-stream', 'On bare paper, nothing else: a narrow stream crossing a worn earthen path once, a single plank of rough timber laid over it, the water drawn in a few lines, reeds at the bank.', LL_WIDE],
    ['land-table', 'On bare paper, nothing else: a low table of rough timber held by wooden pegs under one broad old tree, the table bare.', LL_SQ]
  ];
  pieces.forEach(function (p) {
    try { ll_takes_(p[0], p[1], { styleId: sid, size: p[2], n: 2 }); }
    catch (e) { Logger.log(p[0] + ' FAILED: ' + e.message); }
  });
  Logger.log('pieces drawn. Accepted files go to pictures/land/ in the repo by a Sonnet task.');
}

// ===== build 1.6: landPhoto_ (raster take of the ruled gate line, two strengths) =====
var LAND_PHOTO_SRC = 'land-line2-C-2.svg';
var LAND_PHOTO_FOLDER = 'Ancient Path — pictures';
var LAND_PHOTO_STRENGTHS = [0.45, 0.65];
var LAND_PHOTO_PROMPT = 'Photographic, realistic. An ancient near-eastern gate of dry-laid stone standing open on bare ground in thin morning fog, one confident strong man seen from behind at the near edge, standing tall and upright with shoulders back, carrying nothing, ready to walk through. Keep the composition, the gate and the figure as drawn. No words, nothing modern.';
var LAND_PHOTO_NEGATIVE = 'text, letters, signs, modern objects, wire fence, power lines, rope, cord, noose, slumped or leaning posture';

// Public runner: functions ending in an underscore do not appear in the Run menu.
function landPhoto() { return landPhoto_(); }

function landPhoto_() {
  var t0 = Date.now();
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('RECRAFT_API_TOKEN');
  var styleId = props.getProperty('RECRAFT_STYLE_ID');
  if (!token) throw new Error('RECRAFT_API_TOKEN is not set');
  if (!styleId) throw new Error('RECRAFT_STYLE_ID is not set');
  Logger.log('landPhoto_ start · style ' + styleId);

  var folders = DriveApp.getFoldersByName(LAND_PHOTO_FOLDER);
  if (!folders.hasNext()) throw new Error('Drive folder not found: ' + LAND_PHOTO_FOLDER);
  var folder = folders.next();
  if (folders.hasNext()) Logger.log('WARNING: more than one folder named "' + LAND_PHOTO_FOLDER + '"; using the first');
  var files = folder.getFilesByName(LAND_PHOTO_SRC);
  if (!files.hasNext()) throw new Error('File not found in folder: ' + LAND_PHOTO_SRC);
  var src = files.next();
  Logger.log('source: ' + src.getName() + ' · ' + src.getId());

  var png = landPhotoPng_(src);
  Logger.log('rendered to ' + png.getContentType() + ' · ' + png.getBytes().length + ' bytes · ' + (landPhotoDims_(png.getBytes()) || 'dimensions unreadable') + ' (target 1820x1024)');

  var made = [];
  LAND_PHOTO_STRENGTHS.forEach(function (s) {
    var tag = String(Math.round(s * 100));
    var name = 'gate-photo-' + tag + '.webp';
    var t1 = Date.now();
    var out = landPhotoRecraft_(token, styleId, png, s);
    var bytes = out.getBytes();
    var fmt = landPhotoFormat_(bytes);
    var file = folder.createFile(out.setName(name).setContentType(fmt === 'png' ? 'image/png' : 'image/webp'));
    Logger.log('strength ' + s + ' → ' + name + ' · ' + bytes.length + ' bytes · actual format ' + fmt + ' · ' + (Date.now() - t1) + ' ms · ' + file.getUrl());
    made.push(name);
  });
  Logger.log('landPhoto_ done · ' + made.join(', ') + ' · ' + (Date.now() - t0) + ' ms');
}

function landPhotoPng_(file) {
  var auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  var meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + file.getId() + '?fields=thumbnailLink,mimeType&supportsAllDrives=true', { headers: auth, muteHttpExceptions: true });
  if (meta.getResponseCode() !== 200) throw new Error('Drive metadata ' + meta.getResponseCode() + ': ' + meta.getContentText().slice(0, 300));
  var m = JSON.parse(meta.getContentText());
  if (!m.thumbnailLink) throw new Error('Drive has no rendered preview for ' + file.getName() + ' (' + m.mimeType + ')');
  var url = m.thumbnailLink.replace(/=s\d+[^=]*$/i, '') + '=s1820';
  var r = UrlFetchApp.fetch(url, { headers: auth, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Preview fetch ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
  var b = r.getBlob();
  var fmt = landPhotoFormat_(b.getBytes());
  return b.setName('land-line2-C-2.' + (fmt === 'png' ? 'png' : 'jpg'));
}

function landPhotoDims_(b) {
  if ((b[0] & 255) !== 137) return null;
  var w = ((b[16] & 255) << 24) | ((b[17] & 255) << 16) | ((b[18] & 255) << 8) | (b[19] & 255);
  var h = ((b[20] & 255) << 24) | ((b[21] & 255) << 16) | ((b[22] & 255) << 8) | (b[23] & 255);
  return w + 'x' + h;
}

function landPhotoFormat_(b) {
  var s = '';
  for (var i = 0; i < 12; i++) s += String.fromCharCode(b[i] & 255);
  if (s.indexOf('RIFF') === 0 && s.indexOf('WEBP') === 8) return 'webp';
  if ((b[0] & 255) === 137) return 'png';
  return 'other';
}

function landPhotoRecraft_(token, styleId, pngBlob, strength) {
  var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/imageToImage', {
    method: 'post',
    headers: { Authorization: 'Bearer ' + token },
    payload: { image: pngBlob, prompt: LAND_PHOTO_PROMPT, negative_prompt: LAND_PHOTO_NEGATIVE, strength: String(strength), style_id: styleId, n: '1', response_format: 'url' },
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  if (code !== 200) throw new Error('Recraft ' + code + ' at strength ' + strength + ': ' + res.getContentText().slice(0, 400));
  var j = JSON.parse(res.getContentText());
  if (!j.data || !j.data[0] || !j.data[0].url) throw new Error('Recraft returned no image url: ' + res.getContentText().slice(0, 300));
  var img = UrlFetchApp.fetch(j.data[0].url, { muteHttpExceptions: true });
  if (img.getResponseCode() !== 200) throw new Error('Image download ' + img.getResponseCode());
  return img.getBlob();
}

// What is in the folder now.
function landList() {
  var files = ll_folder_().getFiles(), n = 0;
  while (files.hasNext()) { var f = files.next(); n++; Logger.log(f.getName() + '  ' + Math.round(f.getSize() / 1024) + ' KB  ' + f.getDateCreated()); }
  Logger.log(n + ' files in ' + LL_FOLDER);
}

// ============================================================
// RecraftStyle.gs — build 1.5.1 — THE LAND LINE, second audition
// Appended after build 1.5. Later definitions replace the earlier ones of the
// same name (LL_RULES, LL_LINES, LL_MAN, LL_GATE, ll_draw_, landLineAudition, landRefs, landBuildStyle);
// nothing above is edited.
//
// Why: the first audition came back as one line six times. Recraft's vector
// engine ignored the medium written in prose and filled the whole paper.
// This time the line is Recraft's own named line for vectors (substyle), the
// wash is told where it may lie, and the gate and the man are described so
// the engine cannot reach for a picket fence, a staff, boots or trousers.
// ============================================================

var LL_RULES = ' Ancient Near East, the age of the patriarchs: dry stone, timber held by wooden pegs, goat-hair cloth, packed earth. Nothing modern. No words or letters. No rope or cord hanging anywhere. Cream paper the color of old parchment, most of it left bare; camel brown the only color.';

var LL_LINES = {
  A: { name: 'pen and one wash', substyle: 'line_art',
       text: 'A fine reed-pen line in dark umber ink, open and unfilled; one flat wash of camel brown on the ground and gate only; sky, hills and wall bare cream paper.' },
  B: { name: 'dry brush and one wash', substyle: 'engraving',
       text: 'A dragged dry-brush and charcoal line, grainy and broken, shadow from strokes not fills; one loose wash of camel brown on the ground only; sky, hills and wall bare cream paper.' },
  C: { name: 'the scribe’s quill and one wash', substyle: 'bold_stroke',
       text: 'A scribe’s reed quill as on a Torah scroll: each line one pull, heavy where it begins, thin where it lifts, no hatching; one wash of camel brown on the ground only; sky, hills and wall bare cream paper.' }
};

var LL_MAN = 'a man seen only from behind, in a plain knee-length goat-hair tunic with a cloth belt, bare head and forearms, sandals, both hands open and empty at his sides, no staff, no stick, no bag';

var LL_GATE = 'A low gate of three rough timbers between two upright posts, pegged, no pickets, standing open in a gap in a low dry-stone wall. A worn earthen path runs from the near edge through the gap and on toward low hills. At the near edge, close and large, ' + LL_MAN + ', one step from the gate.';

function ll_draw_(scene, opts) {
  opts = opts || {};
  var prompt = scene + (opts.line ? ' ' + opts.line : '') + LL_RULES;
  var bytes = ll_bytes_(prompt);
  if (bytes > 1000) throw new Error('prompt is ' + bytes + ' bytes, over Recraft’s 1000: ' + prompt.slice(0, 80));
  var body = {
    prompt: prompt,
    model: LL_MODEL,
    size: opts.size || LL_WIDE,
    n: opts.n || 1,
    response_format: 'url',
    controls: {
      colors: [ { rgb: LL_WASH }, { rgb: LL_INK } ],
      background_color: { rgb: LL_PAPER },
      no_text: true
    }
  };
  if (opts.styleId) { body.style_id = opts.styleId; }
  else { body.style = 'vector_illustration'; if (opts.substyle) body.substyle = opts.substyle; }
  var url = 'https://external.api.recraft.ai/v1/images/generations';
  var req = function (b) {
    return UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ll_token_() }, payload: JSON.stringify(b), muteHttpExceptions: true });
  };
  var res = req(body), code = res.getResponseCode(), text = res.getContentText();
  if (code === 400 && body.controls) {
    Logger.log('  Recraft 400 with color controls (' + text.slice(0, 160) + ') — drawing once without them.');
    delete body.controls; res = req(body); code = res.getResponseCode(); text = res.getContentText();
  }
  if (code === 400 && body.substyle) {
    Logger.log('  Recraft 400 with substyle ' + body.substyle + ' (' + text.slice(0, 160) + ') — drawing once without it.');
    delete body.substyle; res = req(body); code = res.getResponseCode(); text = res.getContentText();
  }
  if (code !== 200) throw new Error('Recraft ' + code + ' for ' + (opts.size || LL_WIDE) + ' n=' + (opts.n || 1) + ': ' + text.slice(0, 300));
  var data = JSON.parse(text).data || [];
  return data.map(function (d) { return d.url; });
}

// Second audition. Files: land-line2-A-1.svg, land-line2-A-2.svg, B-1, B-2, C-1, C-2 (the first six stay).
function landLineAudition() {
  Logger.log('land line audition 2 — build 1.5.1 — folder: ' + LL_FOLDER);
  ['A', 'B', 'C'].forEach(function (k) {
    Logger.log('line ' + k + ': ' + LL_LINES[k].name + ' (substyle ' + LL_LINES[k].substyle + ')');
    try {
      ll_takes_('land-line2-' + k, LL_GATE, { line: LL_LINES[k].text, substyle: LL_LINES[k].substyle, size: LL_WIDE, n: 2 });
    } catch (e) {
      Logger.log('line ' + k + ' FAILED: ' + e.message);
    }
  });
  Logger.log('audition 2 done. Cowork reads the folder and makes the sheet.');
}

// Before running: Script Property LAND_LINE = the ruled take, e.g. "B-2" (a take from audition 2, land-line2-B-2).
function landRefs() {
  var ruled = ll_need_('LAND_LINE');
  var k = ruled.charAt(0).toUpperCase();
  if (!LL_LINES[k]) throw new Error('LAND_LINE must start with A, B or C — got ' + ruled);
  var L = LL_LINES[k];
  Logger.log('references in line ' + k + ' (' + L.name + ', substyle ' + L.substyle + '), ruled take land-line2-' + ruled);
  var pieces = [
    ['land-ref-2-man',     'A worn earthen path across bare cream paper, and on it ' + LL_MAN + ', walking away along the path, mid-stride. Nothing else on the paper.', LL_TALL],
    ['land-ref-3-house',   'A small one-room house of dry-stone walls with a flat roof of timber beams and packed earth, one small square window, unlit, a low open doorway, standing alone on open ground beside a worn path. Nothing else on the paper.', LL_SQ],
    ['land-ref-4-horizon', 'A worn earthen path running away from the viewer across open ground to a single mountain on the horizon, the sun at its setting behind the mountain’s shoulder, the light of evening. Far along the path, small, ' + LL_MAN + '. The near ground is empty.', LL_WIDE],
    ['land-ref-5-table',   'A low table of rough timber held by wooden pegs, standing under one broad old tree on open ground, the table bare. Nothing else on the paper.', LL_SQ]
  ];
  pieces.forEach(function (p) {
    try { ll_takes_(p[0], p[1], { line: L.text, substyle: L.substyle, size: p[2], n: 1 }); }
    catch (e) { Logger.log(p[0] + ' FAILED: ' + e.message); }
  });
  Logger.log('references drawn. Wait a minute for Drive to make its thumbnails, then run landBuildStyle.');
}

// landBuildStyle reads the ruled take by name: with audition 2 the file is land-line2-<LAND_LINE>.
function landBuildStyle() {
  var ruled = ll_need_('LAND_LINE');
  var folder = ll_folder_();
  var bases = ['land-line2-' + ruled, 'land-ref-2-man', 'land-ref-3-house', 'land-ref-4-horizon', 'land-ref-5-table'];
  var widths = [1600, 1200, 1000];
  var blobs = null, total = 0;
  for (var wi = 0; wi < widths.length && !blobs; wi++) {
    var tryBlobs = [], sum = 0;
    for (var i = 0; i < bases.length; i++) { var b = ll_refPng_(folder, bases[i], widths[wi]); tryBlobs.push(b); sum += b.getBytes().length; }
    Logger.log('references at w' + widths[wi] + ': ' + Math.round(sum / 1024) + ' KB in all');
    if (sum < 5 * 1024 * 1024) { blobs = tryBlobs; total = sum; }
  }
  if (!blobs) throw new Error('the five references are over 5 MB even at w1000. Cowork makes smaller PNG copies named land-line2-' + ruled + '.png, land-ref-2-man.png ... in the folder, then run again.');
  var payload = { style: 'vector_illustration' };
  blobs.forEach(function (b, i) { payload['file' + (i + 1)] = b; });
  var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/styles', {
    method: 'post', headers: { Authorization: 'Bearer ' + ll_token_() }, payload: payload, muteHttpExceptions: true
  });
  var code = res.getResponseCode(), text = res.getContentText();
  if (code !== 200) throw new Error('Recraft styles ' + code + ': ' + text.slice(0, 300));
  var id = JSON.parse(text).id;
  if (!id) throw new Error('no style id in: ' + text.slice(0, 300));
  var props = ll_props_();
  var house = props.getProperty('RECRAFT_STYLE_ID');
  props.setProperty('LAND_STYLE_ID', id);
  Logger.log('LAND_STYLE_ID saved: ' + id + ' (' + blobs.length + ' references, ' + Math.round(total / 1024) + ' KB). RECRAFT_STYLE_ID untouched: ' + (props.getProperty('RECRAFT_STYLE_ID') === house ? 'yes' : 'NO — tell John'));
  try { ll_takes_('land-style-test-gate', LL_GATE, { styleId: id, size: LL_WIDE, n: 1 }); }
  catch (e) { Logger.log('style test FAILED: ' + e.message); }
  Logger.log('style built. Next: landFrames.');
}

// ===== The Place — week twelve, build 1 (Oct 26, 2026) =====
// Three house-style takes of the week-twelve scene (The Place, evening) for page 17 of the partner deck.
// 16:9 (1820x1024), no words in the picture. Files land in the Drive folder "Ancient Path — pictures" as
// the-place-week-twelve--take1.webp (+ a small --preview.jpg beside each so the takes can be read in chat).
// Run → placeWeekTwelve. Reads RECRAFT_API_TOKEN and RECRAFT_STYLE_ID (the house style) from Script Properties.

function placeWeekTwelve() {
  var P = PropertiesService.getScriptProperties();
  var token = P.getProperty('RECRAFT_API_TOKEN');
  var styleId = P.getProperty('RECRAFT_STYLE_ID');
  if (!token || !styleId) { Logger.log('Stopped: RECRAFT_API_TOKEN or RECRAFT_STYLE_ID is missing from Script Properties.'); return; }
  var folders = DriveApp.getFoldersByName('Ancient Path — pictures');
  if (!folders.hasNext()) { Logger.log('Stopped: the Drive folder "Ancient Path — pictures" was not found.'); return; }
  var folder = folders.next();

  var AGE = ' Ancient near-eastern hill country; nothing modern anywhere; no writing, lettering, signs or symbols of any kind.';

  var takes = [
    { name: 'the-place-week-twelve--take1',
      prompt: 'A small house of dry-laid field stone with a flat earthen roof and a timber lintel over its door, standing on open ground at evening, its two small windows glowing warm from oil lamps lit inside. Before the house a garden plot of full, well-tended rows, and a low heap of field stones set at the edge of the garden. A shallow stream crosses the foreground. Far to the left, two plain timber gateposts. The sun sets low at the right; the sky is deep blue overhead turning to warm gold at the horizon, with a thin evening haze on the land. Seen from low and a little distance, the house and its lit windows the quiet center of the picture. No people.' + AGE },
    { name: 'the-place-week-twelve--take2',
      prompt: 'A small house of dry-laid field stone with a flat earthen roof and a timber lintel over its door, standing on open ground at evening, its two small windows glowing warm from oil lamps lit inside. Before the house a garden plot of full, well-tended rows, with a low heap of field stones at its edge. A shallow stream crosses the foreground. Far to the left, two plain timber gateposts. One man in a plain woolen robe, seen only from behind, stands at the near edge of the garden with his hands empty at his sides, looking toward the lit windows. The sun sets low at the right; the sky deep blue overhead turning to warm gold at the horizon, a thin evening haze on the land.' + AGE },
    { name: 'the-place-week-twelve--take3',
      prompt: 'Close and low at evening: a small house of dry-laid field stone with a flat earthen roof and a timber lintel over its door, its two small windows glowing warm from oil lamps lit inside, the warm light the brightest thing in the picture. In the foreground a garden plot of full, well-tended rows runs toward the house, and a shallow stream catches the last light along the bottom edge. The sun sets low at the right behind the house; the sky deep blue overhead turning to warm gold at the horizon, a thin evening haze. No people.' + AGE }
  ];

  takes.forEach(function (t) {
    try {
      var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/generations', {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify({ prompt: t.prompt, style_id: styleId, model: 'recraftv3', size: '1820x1024', n: 1 }),
        muteHttpExceptions: true
      });
      var code = res.getResponseCode();
      if (code !== 200) { Logger.log(t.name + ': Recraft answered ' + code + ' — ' + res.getContentText().slice(0, 300)); return; }
      var url = JSON.parse(res.getContentText()).data[0].url;
      var img = UrlFetchApp.fetch(url);
      var ctype = String(img.getHeaders()['Content-Type'] || 'image/webp').split(';')[0];
      var ext = ctype.indexOf('png') > -1 ? 'png' : (ctype.indexOf('jpeg') > -1 ? 'jpg' : 'webp');
      var file = folder.createFile(img.getBlob().setName(t.name + '.' + ext).setContentType(ctype));
      Logger.log(t.name + '.' + ext + ' saved — ' + Math.round(file.getSize() / 1024) + ' KB — ' + file.getUrl());
      Logger.log(placePreview_(file, folder, t.name));
    } catch (e) {
      Logger.log(t.name + ' failed: ' + e);
    }
  });
  Logger.log('Done. Folder: ' + folder.getUrl());
}

// A small JPEG preview (about 900 px wide) from Drive's own thumbnail, saved beside the full take.
function placePreview_(file, folder, name) {
  var tok = ScriptApp.getOAuthToken();
  for (var i = 0; i < 6; i++) {
    Utilities.sleep(5000);
    var meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + file.getId() + '?fields=thumbnailLink',
      { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
    if (meta.getResponseCode() !== 200) continue;
    var link = JSON.parse(meta.getContentText()).thumbnailLink;
    if (!link) continue;
    var r = UrlFetchApp.fetch(link.replace(/=s\d+.*$/, '=s900'), { muteHttpExceptions: true });
    if (r.getResponseCode() === 200 && r.getBlob().getBytes().length > 5000) {
      var p = folder.createFile(r.getBlob().setName(name + '--preview.jpg').setContentType('image/jpeg'));
      return name + '--preview.jpg saved — ' + Math.round(p.getSize() / 1024) + ' KB';
    }
  }
  return name + '--preview.jpg not made (Drive had no thumbnail yet); the full take is saved.';
}


/* ---------- build 1.6 (Nov 6, 2026): the Witness pictures, two men on the road (Ecclesiastes 4:9-10) ----------
   Not through apPicture: its HOUSE line says "no people", and these pictures are of two men. Same style, same folder. */
function witnessRoad() {
  var key = key_(), props = PropertiesService.getScriptProperties(), styleId = props.getProperty('RECRAFT_STYLE_ID');
  if (!styleId) { Logger.log('Stopped: no RECRAFT_STYLE_ID.'); return; }
  var LOOK = ' Muted, natural, quiet light, the same grade as the house photographs. Faces not shown: the men are seen from behind or at a distance. No words, no letters, nothing posed. Wide frame with calm space around them.';
  var AGE = ' Ancient near-eastern hill country, the same age as a dry-stone gate; plain wool tunics and cloaks; nothing modern anywhere; no writing, signs or symbols of any kind.';
  var takes = [
    ['witness-road--take1', 'Two men walking side by side away from us on a worn dirt track at early evening, one man\'s hand resting on the other\'s shoulder, both walking upright with a steady, confident stride, low dry-stone walls along the track, a few olive trees, warm light on the hills ahead.'],
    ['witness-road--take2', 'Two men climbing a gentle rise together on a stony footpath in soft morning light, seen from behind, one turning his head to speak and the other listening as they walk, both upright and strong, a terraced hillside and a dry-stone wall beside them.'],
    ['witness-road--take3', 'Two men seated side by side on a low dry-stone wall beside a dirt road at first light, seen from behind, one speaking and the other turned toward him listening, their walking staffs leaning on the wall, open hill country and a long road beyond them.']
  ];
  var folder = folder_('Ancient Path — pictures');
  takes.forEach(function (tk) {
    var body = { prompt: tk[1] + AGE + LOOK, style_id: styleId, size: props.getProperty('RECRAFT_SIZE') || '1820x1024', n: 1 };
    if (props.getProperty('RECRAFT_MODEL')) body.model = props.getProperty('RECRAFT_MODEL');
    var got = generate_(key, body);
    if (!got.ok) { Logger.log(tk[0] + ' refused: ' + got.error); return; }
    var f = folder.createFile(UrlFetchApp.fetch(got.url).getBlob().setName(tk[0] + '.png'));
    Logger.log('Drew ' + tk[0] + ': ' + f.getId());
  });
}


/* ---------- Seal of Hope, the four marks (appended Nov 18, 2026, after build 1.6) ----------
   Eight Recraft vector pictures: held, seen, sure, leads, each as take A (ink only) and take B (the same line plus
   one light camel wash). recraftv3, 1024x1024, vector_illustration, substyle bold_stroke. Saved as .svg in the Drive
   folder "Ancient Path — pictures" as seal-<quarter>-line.svg and seal-<quarter>-wash.svg.
   Run sealMarks once. If recraftv3 refuses 1024x1024 it tries 1024x1365 once, then stops and says so in the log.
   A take that comes back is never redrawn here; a take that fails is logged and skipped. */
function sealMarks() {
  var ENDPOINT = 'https://external.api.recraft.ai/v1/images/generations';
  var MARKS = [
    ['held', 'One short scarlet cord of handspun wool, coiled in a loose circle and tied with a single knot, lying flat, ancient near-eastern, single subject on bare cream paper, nothing hanging, no second cord, no words.'],
    ['seen', 'A small square window in a dry-stone wall, warm oil-lamp light glowing from inside, ancient near-eastern, single subject on bare cream paper, nothing in the window, no words.'],
    ['sure', 'A plain first-century anchor of iron with a wooden stock, standing upright, no chain, single subject on bare cream paper, no words.'],
    ['leads', 'A narrow dirt track running from the near ground toward a low sun on the horizon, open land, nothing else, single subject on bare cream paper, no words.']
  ];
  var TAKES = [
    ['line', ' Ink only.'],
    ['wash', ' With one light camel wash, very pale, most of the paper left bare.']
  ];
  var SIZES = ['1024x1024', '1024x1365'];
  var sizeAt = 0, sizeSettled = false, saved = 0;
  Logger.log('sealMarks: 8 takes, recraftv3, vector_illustration, bold_stroke, starting at ' + SIZES[0]);
  for (var m = 0; m < MARKS.length; m++) {
    for (var t = 0; t < TAKES.length; t++) {
      var name = 'seal-' + MARKS[m][0] + '-' + TAKES[t][0];
      var prompt = MARKS[m][1] + TAKES[t][1];
      var url = null;
      while (url === null) {
        var res = UrlFetchApp.fetch(ENDPOINT, {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: 'Bearer ' + ll_token_() },
          payload: JSON.stringify({
            prompt: prompt,
            model: 'recraftv3',
            size: SIZES[sizeAt],
            style: 'vector_illustration',
            substyle: 'bold_stroke',
            n: 1,
            response_format: 'url'
          }),
          muteHttpExceptions: true
        });
        var code = res.getResponseCode();
        var text = res.getContentText();
        if (code === 200) {
          sizeSettled = true;
          try { url = JSON.parse(text).data[0].url; } catch (e) { Logger.log(name + ': 200 but no picture url in the answer: ' + text.slice(0, 200)); }
          if (url === null) break;
          Logger.log(name + ': drawn at ' + SIZES[sizeAt]);
        } else if (code === 400 && !sizeSettled) {
          Logger.log(name + ': Recraft 400 at ' + SIZES[sizeAt] + ': ' + text.slice(0, 300));
          sizeAt++;
          if (sizeAt >= SIZES.length) {
            Logger.log('Stopped: recraftv3 refused both sizes (1024x1024 and 1024x1365). Nothing more was drawn. Saved so far: ' + saved + ' of 8.');
            return;
          }
          Logger.log('Trying ' + SIZES[sizeAt] + ' once.');
        } else {
          Logger.log(name + ': Recraft ' + code + ' at ' + SIZES[sizeAt] + ': ' + text.slice(0, 300) + ' (skipped, not retried)');
          break;
        }
      }
      if (url !== null) {
        try { ll_save_(url, name); saved++; } catch (e) { Logger.log(name + ': not saved: ' + e.message); }
      }
    }
  }
  Logger.log('sealMarks done: ' + saved + ' of 8 saved in the Drive folder "' + LL_FOLDER + '".');
}

/* Seal of Hope, the artifact (build 1.7, appended Nov 18, 2026, after sealMarks)
   Four raster pictures in the house style: the style id from RECRAFT_STYLE_ID, the call generate_ makes,
   1820x1024, the four prompts exactly as ruled (no extra words added). Saved to the Drive folder
   "Ancient Path — pictures" as seal-artifact-<name>.png. Run sealArtifact once. A picture that
   fails is logged and skipped, never redrawn here. */
function sealArtifact() {
  var key = key_();
  var props = PropertiesService.getScriptProperties();
  var styleId = props.getProperty('RECRAFT_STYLE_ID');
  if (!styleId) throw new Error('No RECRAFT_STYLE_ID yet. Run buildHouse first.');
  var SIZE = '1820x1024';
  var PICTURES = [
    ['stone-1', "An ancient oval signet seal of dark carved stone, lying on rough undyed linen, its face carved in deep relief with a single anchor, a cord wound twice around the anchor's shank, ancient near-eastern craftsmanship, worn edges, soft morning light, one subject, nothing modern, no words, no letters."],
    ['stone-2', "The same ancient carved stone signet seal held between a man's fingertips, seen close, its carved face turned to the light showing a single anchor with a cord wound around its shank, plain linen sleeve, ancient near-eastern, one subject, nothing modern, no words, no letters."],
    ['clay-1', "An ancient clay seal impression, a small oval of red-brown clay pressed flat, showing a single anchor with a cord wound around its shank in raised relief, lying on worn stone, soft side light, ancient near-eastern, one subject, nothing modern, no words, no letters."],
    ['clay-2', "An ancient red-brown clay seal impression beside the dark carved stone signet that made it, both resting on rough linen, the impression showing a single anchor with a cord wound around its shank, soft morning light, ancient near-eastern, nothing modern, no words, no letters."]
  ];
  var folder = folder_('Ancient Path — pictures');
  var saved = 0;
  Logger.log('sealArtifact build 1.7: ' + PICTURES.length + ' takes, house style, ' + SIZE);
  PICTURES.forEach(function (p) {
    var name = 'seal-artifact-' + p[0] + '.png';
    var body = { prompt: p[1], style_id: styleId, size: SIZE, n: 1 };
    if (props.getProperty('RECRAFT_MODEL')) body.model = props.getProperty('RECRAFT_MODEL');
    var got = generate_(key, body);
    if (!got.ok) { Logger.log(name + ' refused: ' + got.error); return; }
    try {
      var f = folder.createFile(UrlFetchApp.fetch(got.url).getBlob().setName(name));
      saved++;
      Logger.log('Drew ' + name + ': ' + f.getUrl());
    } catch (err) {
      Logger.log(name + ' not saved: ' + String(err).slice(0, 200));
    }
  });
  Logger.log('sealArtifact done: ' + saved + ' of ' + PICTURES.length + ' saved.');
}

/* Seal of Hope, the bulla and the stamp seal (build 1.7.1, appended Nov 18, 2026, after sealArtifact)
   Same call and settings as sealArtifact: the house style id from RECRAFT_STYLE_ID, the call generate_
   makes, 1820x1024, the four prompts exactly as ruled (no extra words added). Saved to the Drive folder
   "Ancient Path — pictures" as seal-bulla-<name>.png. Run sealArtifact2 once. A picture that fails
   is logged and skipped, never redrawn here. */
function sealArtifact2() {
  var key = key_();
  var props = PropertiesService.getScriptProperties();
  var styleId = props.getProperty('RECRAFT_STYLE_ID');
  if (!styleId) throw new Error('No RECRAFT_STYLE_ID yet. Run buildHouse first.');
  var SIZE = '1820x1024';
  var PICTURES = [
    ['bulla-1', "An ancient clay bulla, a thumb-sized lump of red-brown clay with ragged uneven edges, stamped with a single anchor with a cord wound around its shank, an archaeological find from the Iron Age Levant, lying on rough undyed linen, soft morning light, no handle, no wax, nothing modern, no words, no letters."],
    ['bulla-2', "Two ancient clay bullae, small irregular lumps of red-brown clay, each stamped with a single anchor with a cord wound around its shank, one turned over to show fine string marks on its back, resting on worn limestone, soft side light, archaeological find, no wax, nothing modern, no words, no letters."],
    ['stamp-1', "An ancient oval stamp seal of dark carved stone, about the size of a thumbnail, pierced through for a cord, its flat face engraved with a single anchor with a cord wound around its shank, an archaeological find from the ancient Levant, lying on rough linen, no handle, nothing modern, no words, no letters."],
    ['stamp-2', "An ancient carved stone stamp seal on a simple cord beside the red-brown clay bulla it pressed, the bulla showing a single anchor with a cord wound around its shank, resting on worn limestone, soft morning light, archaeological find, no handle, no wax, nothing modern, no words, no letters."]
  ];
  var folder = folder_('Ancient Path — pictures');
  var saved = 0;
  Logger.log('sealArtifact2 build 1.7.1: ' + PICTURES.length + ' takes, house style, ' + SIZE);
  PICTURES.forEach(function (p) {
    var name = 'seal-bulla-' + p[0] + '.png';
    var body = { prompt: p[1], style_id: styleId, size: SIZE, n: 1 };
    if (props.getProperty('RECRAFT_MODEL')) body.model = props.getProperty('RECRAFT_MODEL');
    var got = generate_(key, body);
    if (!got.ok) { Logger.log(name + ' refused: ' + got.error); return; }
    try {
      var f = folder.createFile(UrlFetchApp.fetch(got.url).getBlob().setName(name));
      saved++;
      Logger.log('Drew ' + name + ': ' + f.getUrl());
    } catch (err) {
      Logger.log(name + ' not saved: ' + String(err).slice(0, 200));
    }
  });
  Logger.log('sealArtifact2 done: ' + saved + ' of ' + PICTURES.length + ' saved.');
}


/** build 1.7.3: sealArtifact3, the anchor seal on a scroll and on a letter (4 takes, house style; paced, skips takes already saved) */
function sealArtifact3() {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('RECRAFT_API_TOKEN');
  var style = props.getProperty('RECRAFT_STYLE_ID');
  var folder = DriveApp.getFolderById('1nGJCBU9TjKs84TL06ln_qsofzIUz9PSx');
  var seal = 'a disc of red-brown fired clay pressed over the tie, its face impressed with one clear classic anchor ' +
    '(ring, stock, shank, two curved arms), a scarlet thread wound tightly around the anchor shank';
  var rest = 'resting on a rough timber table, soft early morning light, seen close from slightly above; ' +
    'no writing, no wax, no metal, nothing modern';
  var shots = [
    ['scroll', 'an ancient near-eastern papyrus scroll rolled and tied tight with plain flax twine, ' + seal + ', ' + rest],
    ['letter', 'an ancient near-eastern papyrus sheet folded into a narrow packet and tied tight with plain flax twine, ' + seal + ', ' + rest]
  ];
  function draw(prompt, withModel) {
    var body = { prompt: prompt, style_id: style, size: '1024x1024', n: 1 };
    if (withModel) body.model = 'recraftv3';
    return UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/generations', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(body)
    });
  }
  function drawPaced(prompt, name) {
    var waits = [0, 20000, 40000];
    var res;
    for (var t = 0; t < waits.length; t++) {
      if (waits[t]) { Logger.log(name + ' rate limited, waiting ' + (waits[t] / 1000) + 's'); Utilities.sleep(waits[t]); }
      res = draw(prompt, true);
      if (res.getResponseCode() === 429) continue;
      if (res.getResponseCode() !== 200) res = draw(prompt, false);
      if (res.getResponseCode() !== 429) return res;
    }
    return res;
  }
  var first = true;
  shots.forEach(function (s) {
    for (var i = 1; i <= 2; i++) {
      var name = 'seal-' + s[0] + '-' + i + '.png';
      if (folder.getFilesByName(name).hasNext()) { Logger.log(name + ' already saved, skipped'); continue; }
      if (!first) Utilities.sleep(15000);
      first = false;
      try {
        var res = drawPaced(s[1], name);
        if (res.getResponseCode() !== 200) {
          Logger.log(name + ' FAILED ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
          continue;
        }
        var url = JSON.parse(res.getContentText()).data[0].url;
        var file = folder.createFile(UrlFetchApp.fetch(url).getBlob().setName(name));
        Logger.log(name + ' saved ' + file.getUrl());
      } catch (e) {
        Logger.log(name + ' ERROR ' + e);
      }
    }
  });
  Logger.log('sealArtifact3 build 1.7.3 done');
}

/** build 1.8: sealOnScroll, clay-1 carried onto aged papyrus by image-to-image (3 strengths; paced; skips takes already saved) */
function sealOnScroll() {
  var token = PropertiesService.getScriptProperties().getProperty('RECRAFT_API_TOKEN');
  var folder = DriveApp.getFolderById('1nGJCBU9TjKs84TL06ln_qsofzIUz9PSx');
  var src = DriveApp.getFileById('1sqYcJH11muKF-h0pikWn0b54JvUCeFXi').getBlob()
    .setContentType('image/webp').setName('clay-1.webp');
  var prompt = 'Keep the red-brown seal and its anchor exactly as they are. ' +
    'Replace the dark cloth beneath it with a sheet of aged cream papyrus, the edge of a rolled scroll tied with plain flax twine. ' +
    'Remove the metal stamp handle entirely. A rough timber table beneath, soft early morning side light. ' +
    'Nothing modern, no metal, no writing.';
  var takes = [['seal-clay-papyrus-1.png', 0.3], ['seal-clay-papyrus-2.png', 0.45], ['seal-clay-papyrus-3.png', 0.6]];
  function call(strength) {
    return UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/imageToImage', {
      method: 'post', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token },
      payload: { image: src, prompt: prompt, strength: String(strength), n: '1', image_format: 'png' }
    });
  }
  function callPaced(strength, name) {
    var waits = [0, 20000, 40000];
    var res;
    for (var t = 0; t < waits.length; t++) {
      if (waits[t]) { Logger.log(name + ' rate limited, waiting ' + (waits[t] / 1000) + 's'); Utilities.sleep(waits[t]); }
      res = call(strength);
      if (res.getResponseCode() !== 429) return res;
    }
    return res;
  }
  var first = true;
  takes.forEach(function (tk) {
    var name = tk[0];
    if (folder.getFilesByName(name).hasNext()) { Logger.log(name + ' already saved, skipped'); return; }
    if (!first) Utilities.sleep(15000);
    first = false;
    try {
      var res = callPaced(tk[1], name);
      if (res.getResponseCode() !== 200) {
        Logger.log(name + ' FAILED ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
        return;
      }
      var url = JSON.parse(res.getContentText()).data[0].url;
      var file = folder.createFile(UrlFetchApp.fetch(url).getBlob().setName(name));
      Logger.log(name + ' (strength ' + tk[1] + ') saved ' + file.getUrl());
    } catch (e) {
      Logger.log(name + ' ERROR ' + e);
    }
  });
  Logger.log('sealOnScroll build 1.8 done');
}


// ===== Sana pictures, round 3 (build 1.8, Nov 22, 2026) =====
// Fine-line engraving, one subject per picture, black line on white; recolored to Sana's ink after.
var SANA3_FOLDER_PARENT = '1Q9crpPyXB7OdqRRIX-hyhEZfPALTe8Sf'; // Sana 01 Brand
var SANA3_STYLE = 'Nineteenth-century copperplate anatomical engraving, as in the plates of Gray\'s Anatomy: fine hairline pen work, delicate cross-hatching and stippling, varied line weight like a fountain pen, no solid filled areas, mostly white paper showing through, one subject alone and centered on a plain white background with wide empty margins, no frame, no border, no text, no letters, no people, no hands, no faces.';
var SANA3_SUBJECTS = {
  home:   'A human heart, front view, with its great vessels, drawn as a careful scientific plate.',
  mind:   'A human brain seen from the side, its folds and lobes drawn as a careful scientific plate.',
  learn:  'A single broad leaf with its full network of veins, a round magnifying lens resting over one part of it, a botanical study plate.',
  course: 'A small stack of three old cloth-bound books with a ribbon page marker, drawn as a quiet still life.',
  story:  'A fountain pen lying beside a small glass ink bottle, drawn as a quiet still life.',
  apply:  'A round wooden table with four empty wooden chairs set around it, seen from slightly above, drawn as a quiet still life.',
  growth: 'A young seedling with two leaves above the soil line and its fine roots shown spreading below ground in cross-section, a botanical study plate.'
};
function sana3Folder_() {
  var parent = DriveApp.getFolderById(SANA3_FOLDER_PARENT);
  var it = parent.getFoldersByName('Third Pictures (from our team)');
  return it.hasNext() ? it.next() : parent.createFolder('Third Pictures (from our team)');
}
function sana3Draw_(name, folder) {
  var token = PropertiesService.getScriptProperties().getProperty('RECRAFT_API_TOKEN');
  var body = { prompt: SANA3_SUBJECTS[name] + ' ' + SANA3_STYLE, style: 'vector_illustration', substyle: 'engraving', model: 'recraftv3', size: '2048x1024', n: 2 };
  var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/generations', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(body), muteHttpExceptions: true });
  var code = res.getResponseCode();
  if (code !== 200) { Logger.log(name + ' FAILED ' + code + ' ' + res.getContentText().slice(0, 300)); return; }
  var data = JSON.parse(res.getContentText()).data || [];
  data.forEach(function (d, i) {
    var blob = UrlFetchApp.fetch(d.url).getBlob().setName('sana3-' + name + '-take' + (i + 1) + '.svg');
    var old = folder.getFilesByName(blob.getName()); while (old.hasNext()) old.next().setTrashed(true);
    folder.createFile(blob);
    Logger.log(name + ' take ' + (i + 1) + ' saved');
  });
}
function sanaRound3a() { // round 3, engraving substyle (ran Nov 22)
  var folder = sana3Folder_();
  var names = Object.keys(SANA3_SUBJECTS);
  var props = PropertiesService.getScriptProperties();
  var start = Date.now();
  names.forEach(function (n) {
    if (props.getProperty('SANA3_DONE_' + n)) { Logger.log(n + ' already drawn'); return; }
    if (Date.now() - start > 300000) { Logger.log(n + ' waits, out of time; run again'); return; }
    sana3Draw_(n, folder);
    props.setProperty('SANA3_DONE_' + n, '1');
  });
  Logger.log('Folder: ' + folder.getId());
}
function sanaRound3Reset() { var p = PropertiesService.getScriptProperties(); Object.keys(SANA3_SUBJECTS).forEach(function (n) { p.deleteProperty('SANA3_DONE_' + n); }); }


// Round 3b: the engraving substyle came back as white-on-black woodcut, so the same subjects in the line_art substyle.
var SANA3B_STYLE = 'Fine black ink pen drawing on plain white paper, like a careful nineteenth-century scientific plate in Gray\'s Anatomy: thin hairlines, light cross-hatching only in the shadows, varied line weight like a fountain pen, the paper white everywhere around the subject, no black background, no solid black areas, one subject alone and small in the frame with wide white margins, no frame, no border, no text, no people, no hands, no faces.';
function sanaRound3b() { // round 3b, line_art substyle
  var folder = sana3Folder_();
  var token = PropertiesService.getScriptProperties().getProperty('RECRAFT_API_TOKEN');
  var props = PropertiesService.getScriptProperties();
  var start = Date.now();
  Object.keys(SANA3_SUBJECTS).forEach(function (name) {
    if (props.getProperty('SANA3B_DONE_' + name)) { Logger.log(name + ' already drawn'); return; }
    if (Date.now() - start > 300000) { Logger.log(name + ' waits, out of time; run again'); return; }
    var body = { prompt: SANA3_SUBJECTS[name] + ' ' + SANA3B_STYLE, style: 'vector_illustration', substyle: 'line_art', model: 'recraftv3', size: '2048x1024', n: 2 };
    var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/generations', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(body), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) { Logger.log(name + ' FAILED ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 300)); return; }
    (JSON.parse(res.getContentText()).data || []).forEach(function (d, i) {
      var blob = UrlFetchApp.fetch(d.url).getBlob().setName('sana3b-' + name + '-take' + (i + 1) + '.svg');
      var old = folder.getFilesByName(blob.getName()); while (old.hasNext()) old.next().setTrashed(true);
      folder.createFile(blob);
      Logger.log(name + ' take ' + (i + 1) + ' saved');
    });
    props.setProperty('SANA3B_DONE_' + name, '1');
  });
}


// Round 3c ran as sanaRound3c: engraving substyle, each subject alone on solid black, reversed afterward to ink on white paper.
var SANA3C_SUBJECTS = {
  home:   'An anatomical human heart, front view, with the aorta and great vessels, as in an old medical atlas.',
  learn:  'A single oak leaf seen flat from above with its full network of veins.',
  story:  'A fountain pen and a small glass ink bottle, nothing else.',
  apply:  'Two empty plain wooden chairs facing each other, nothing else.',
  growth: 'A young seedling with two leaves and its fine roots spreading below it, no soil drawn, nothing else.',
  course: 'A single old book lying open, its pages fanning, nothing else.'
};
var SANA3C_STYLE = 'Copperplate scientific engraving, fine white hairlines and cross-hatching. The subject floats alone in the middle of a completely solid flat black background with very wide empty black margins on every side, no table, no ground, no floor, no wall, no shadow, no horizon, no frame, no text, no people, no hands.';
function sanaRound3c() { /* superseded by the round below; kept for the record */ }
var SANA3D_SUBJECTS = {
  home: 'One single anatomical human heart only (not lungs, no ribs, no chest), front view, the aorta arching from its top, small in the middle of the frame, as in an old medical atlas plate.',
  story: 'One closed metal-nibbed fountain pen lying diagonally beside a small square glass ink bottle, small in the middle of the frame, no feather, no quill, no grass, no table.'
};
function sanaRound3() { // round 3d: heart and pen again
  var folder = sana3Folder_();
  var token = PropertiesService.getScriptProperties().getProperty('RECRAFT_API_TOKEN');
  Object.keys(SANA3D_SUBJECTS).forEach(function (name) {
    var body = { prompt: SANA3D_SUBJECTS[name] + ' ' + SANA3C_STYLE, style: 'vector_illustration', substyle: 'engraving', model: 'recraftv3', size: '2048x1024', n: 2 };
    var res = UrlFetchApp.fetch('https://external.api.recraft.ai/v1/images/generations', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(body), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) { Logger.log(name + ' FAILED ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 300)); return; }
    (JSON.parse(res.getContentText()).data || []).forEach(function (d, i) {
      var blob = UrlFetchApp.fetch(d.url).getBlob().setName('sana3d-' + name + '-take' + (i + 1) + '.svg');
      var old = folder.getFilesByName(blob.getName()); while (old.hasNext()) old.next().setTrashed(true);
      folder.createFile(blob);
      Logger.log(name + ' take ' + (i + 1) + ' saved');
    });
  });
}

/* AP-RYR-WEEK-PICTURES build 1.8 · Run Your Race week pictures
   Draws two house-style takes of each of nine Run Your Race scenes (begin here, weeks 2 to 8, and the week 8 anchor)
   and saves them in the Drive folder "Ancient Path — pictures" / "Run Your Race — week pictures",
   named ryr-<key>--take1 and ryr-<key>--take2. 16:9 (1820x1024), no words in the picture.
   Draw only: nothing is placed on any page.
   Run → rrWeekPictures. Reads RECRAFT_API_TOKEN and RECRAFT_STYLE_ID (the house style) from Script Properties.
   A take already in the folder is skipped, so a second run finishes what a first one left. */
function rrWeekPictures() {
  var P = PropertiesService.getScriptProperties();
  var token = P.getProperty('RECRAFT_API_TOKEN');
  var styleId = P.getProperty('RECRAFT_STYLE_ID');
  if (!token || !styleId) { Logger.log('Stopped: RECRAFT_API_TOKEN or RECRAFT_STYLE_ID is missing from Script Properties.'); return; }
  var parents = DriveApp.getFoldersByName('Ancient Path — pictures');
  if (!parents.hasNext()) { Logger.log('Stopped: the Drive folder "Ancient Path — pictures" was not found.'); return; }
  var parent = parents.next();
  var subs = parent.getFoldersByName('Run Your Race — week pictures');
  var folder = subs.hasNext() ? subs.next() : parent.createFolder('Run Your Race — week pictures');

  var START = 'documentary 35mm film photograph, ancient Near East, nothing younger than the Iron Age, no people, no words, ';
  var scenes = [
    { key: 'begin-here', prompt: 'worn stone starting sill of an ancient Greek stadium at first light, toe grooves cut in the stone, dry-grass embankments rising on both sides' },
    { key: 'week-2', prompt: 'an empty carved stone seat of honor beside the finish line of an ancient stone stadium track, long warm evening light across the track' },
    { key: 'week-3', prompt: 'the unfinished timber frame of a great boat standing on dry ground, beams held by wooden pegs, clay pots of pitch beside it, low hills, clear dry sky, no rain' },
    { key: 'week-4', prompt: 'a black goat-hair tent held by ropes and wooden pegs under oak trees at night, the tent door open with warm lamplight inside, a sky thick with stars above dark hills' },
    { key: 'week-5', prompt: 'a wide path of wet sand and stones across a seabed at first light, tall dark walls of water standing on both sides, footprints leading forward, low far shore under a dawn sky' },
    { key: 'week-6', prompt: 'the mouth of a rough rock cave high in a dry desert mountainside at evening, a small clay oil lamp burning just inside, warm light on the stone, wide empty wilderness below' },
    { key: 'week-7', prompt: 'a low heap of rough fieldstones set beside a dirt track in hill country, late golden light, dry grass and a few olive trees' },
    { key: 'week-8', prompt: 'a low table set for a Sabbath evening inside a dry-stone house, a round loaf under a linen cloth, two lit clay lamps, the wooden door open to blue dusk' },
    { key: 'week-8-anchor', prompt: 'a small wooden boat riding out a storm at night on dark heaving water, its anchor line running taut from the bow down into deep water, one clay lamp lit under the boat\'s shelter' }
  ];

  var have = {};
  var files = folder.getFiles();
  while (files.hasNext()) have[files.next().getName().replace(/\.[^.]+$/, '')] = true;

  scenes.forEach(function (s) {
    var todo = ['ryr-' + s.key + '--take1', 'ryr-' + s.key + '--take2'].filter(function (n) { return !have[n]; });
    if (!todo.length) { Logger.log(s.key + ': both takes were already saved.'); return; }
    var reqs = todo.map(function () {
      return {
        url: 'https://external.api.recraft.ai/v1/images/generations',
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify({ prompt: START + s.prompt, style_id: styleId, model: 'recraftv3', size: '1820x1024', n: 1 }),
        muteHttpExceptions: true
      };
    });
    var res;
    try { res = UrlFetchApp.fetchAll(reqs); }
    catch (e) { Logger.log(s.key + ' failed: ' + e); return; }
    todo.forEach(function (n, i) {
      try {
        var code = res[i].getResponseCode();
        if (code !== 200) { Logger.log(n + ': Recraft answered ' + code + ' - ' + res[i].getContentText().slice(0, 300)); return; }
        var url = JSON.parse(res[i].getContentText()).data[0].url;
        var img = UrlFetchApp.fetch(url);
        var ctype = String(img.getHeaders()['Content-Type'] || 'image/webp').split(';')[0];
        var ext = ctype.indexOf('png') > -1 ? 'png' : (ctype.indexOf('jpeg') > -1 ? 'jpg' : 'webp');
        var file = folder.createFile(img.getBlob().setName(n + '.' + ext).setContentType(ctype));
        Logger.log(n + '.' + ext + ' saved - ' + Math.round(file.getSize() / 1024) + ' KB - ' + file.getUrl());
      } catch (e) { Logger.log(n + ' failed: ' + e); }
    });
  });
  Logger.log('Done. Folder: ' + folder.getUrl());
}

/* AP-RYR-WEEK-DECK build 1.8 view · Run Your Race week pictures in story order
   Builds one Google Slides deck, "Run Your Race Week Pictures", in the Drive folder
   "Ancient Path — pictures" / "Run Your Race — week pictures": nine slides in story order,
   take 1 and take 2 side by side, each with its file name underneath.
   Uses the house --preview.jpg beside each take (made here with placePreview_ when missing).
   Look only: nothing is placed on any page. Run → rrWeekDeck. Each run makes a new deck. */
function rrWeekDeck() {
  var parents = DriveApp.getFoldersByName('Ancient Path — pictures');
  if (!parents.hasNext()) { Logger.log('Stopped: the Drive folder "Ancient Path — pictures" was not found.'); return; }
  var subs = parents.next().getFoldersByName('Run Your Race — week pictures');
  if (!subs.hasNext()) { Logger.log('Stopped: the Drive folder "Run Your Race — week pictures" was not found.'); return; }
  var folder = subs.next();

  var SCENES = [
    ['begin-here', 'Begin Here', 'The worn stone starting sill at first light.'],
    ['week-2', 'Week 2', 'An empty seat of honor beside the finish line.'],
    ['week-3', 'Week 3', 'The unfinished frame of a great boat on dry ground.'],
    ['week-4', 'Week 4', 'A tent door open to lamplight under the stars.'],
    ['week-5', 'Week 5', 'A path across the seabed at first light.'],
    ['week-6', 'Week 6', 'One small lamp burning in a cave mouth at evening.'],
    ['week-7', 'Week 7', 'A heap of fieldstones beside the track.'],
    ['week-8', 'Week 8', 'A Sabbath table set as blue dusk comes.'],
    ['week-8-anchor', 'Week 8 Anchor', 'A small boat riding out the storm, held by its anchor line.']
  ];

  // A picture of the take from Drive's own thumbnail (Slides cannot read webp). Nothing is saved.
  function pic(name) {
    var take = folder.getFilesByName(name + '.webp');
    if (!take.hasNext()) throw new Error(name + '.webp is not in the folder.');
    var id = take.next().getId();
    var tok = ScriptApp.getOAuthToken();
    var ends = ['=s1400-rj', '=s1400-rp'];
    for (var i = 0; i < 4; i++) {
      var meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?fields=thumbnailLink', { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
      if (meta.getResponseCode() === 200) {
        var link = JSON.parse(meta.getContentText()).thumbnailLink;
        if (link) {
          for (var k = 0; k < ends.length; k++) {
            var r = UrlFetchApp.fetch(link.replace(/=s\d+.*$/, ends[k]), { muteHttpExceptions: true });
            var b = r.getBlob();
            var by = b.getBytes();
            var jpg = by.length > 5000 && by[0] === -1 && by[1] === -40 && by[2] === -1;
            var png = by.length > 5000 && by[0] === -119 && by[1] === 80 && by[2] === 78 && by[3] === 71;
            if (r.getResponseCode() === 200 && (jpg || png)) return b.setContentType(jpg ? 'image/jpeg' : 'image/png').setName(name + (jpg ? '.jpg' : '.png'));
            Logger.log(name + ': ' + ends[k] + ' gave ' + r.getResponseCode() + ', ' + by.length + ' bytes, not jpeg or png.');
          }
        }
      }
      Utilities.sleep(3000);
    }
    throw new Error('Drive had no usable picture for ' + name + '.');
  }

  var deck = SlidesApp.create('Run Your Race Week Pictures');
  var W = 325, H = Math.round(W * 1024 / 1820);
  SCENES.forEach(function (s, i) {
    var slide = deck.appendSlide(SlidesApp.PredefinedLayout.BLANK);
    slide.getBackground().setSolidFill('#ECEFEE');
    var t = slide.insertTextBox((i + 1) + '   ' + s[1], 30, 22, 660, 40);
    t.getText().getTextStyle().setFontFamily('Georgia').setFontSize(28).setBold(true).setForegroundColor('#1C2225');
    var c = slide.insertTextBox(s[2], 30, 64, 660, 26);
    c.getText().getTextStyle().setFontFamily('Arial').setFontSize(15).setForegroundColor('#56636A');
    [1, 2].forEach(function (n) {
      var name = 'ryr-' + s[0] + '--take' + n;
      var x = n === 1 ? 30 : 365;
      try {
        slide.insertImage(pic(name), x, 118, W, H);
      } catch (e) {
        var miss = slide.insertTextBox('This picture did not load: ' + e, x, 118, W, H);
        miss.getText().getTextStyle().setFontSize(12).setForegroundColor('#8A5A14');
        Logger.log(name + ' failed: ' + e);
      }
      var lab = slide.insertTextBox('Take ' + n, x, 118 + H + 6, W, 24);
      lab.getText().getTextStyle().setFontFamily('Arial').setFontSize(14).setBold(true).setForegroundColor('#1C2225');
      var fn = slide.insertTextBox(name, x, 118 + H + 30, W, 20);
      fn.getText().getTextStyle().setFontFamily('Arial').setFontSize(10).setForegroundColor('#56636A');
    });
    Logger.log('Slide ' + (i + 1) + ' (' + s[1] + ') done.');
  });
  deck.getSlides()[0].remove();
  DriveApp.getFileById(deck.getId()).moveTo(folder);
  Logger.log('Done. Deck: ' + deck.getUrl());
  Logger.log('Folder: ' + folder.getUrl());
}


/* build 1.9 · Run Your Race week pictures, round 2 · the Week 2 audition: the seat at the finish,
   drawn in the look of the course page (the stadium). Two takes drawn from the course page picture itself
   (image to image), two drawn new in a realistic photograph style. Look only: nothing is placed. */
function rrRound2WeekTwo() {
  var P = PropertiesService.getScriptProperties();
  var token = P.getProperty('RECRAFT_API_TOKEN');
  if (!token) { Logger.log('Stopped: no RECRAFT_API_TOKEN.'); return; }
  var parent = DriveApp.getFolderById('1izxWxdAbCyyKoasFVAWe4AFSTUOuA1y7');
  var subs = parent.getFoldersByName('Round 2');
  var folder = subs.hasNext() ? subs.next() : parent.createFolder('Round 2');
  var cover = DriveApp.getFileById('1Xzb-laCki1Xfa7h17Lmk6H635YA_DDcr').getBlob();
  var FROM_COVER = 'documentary photograph, the same ancient stone stadium seen from its far end at the finish line, a single carved stone seat of honor with a high back standing alone beside the track, late afternoon sun breaking through the storm clouds and falling warm and golden on the empty seat, a small clay oil lamp burning on its step, deep natural color, rich green grass, nothing modern, no people, no words';
  var NEW = 'documentary 35mm film photograph, an ancient stone stadium with tiered stone seats under a dramatic storm sky, at the finish line a single carved stone seat of honor with a high back stands alone beside the track, late afternoon sun breaking through the clouds and falling warm and golden on the empty seat, a small clay oil lamp burning on its step, deep natural color, rich green grass, nothing younger than the Roman age, no people, no words';
  var jobs = [
    { name: 'ryr2-week-2--cover-50', i2i: true, strength: '0.5' },
    { name: 'ryr2-week-2--cover-70', i2i: true, strength: '0.7' },
    { name: 'ryr2-week-2--new-1', i2i: false },
    { name: 'ryr2-week-2--new-2', i2i: false }
  ];
  var reqs = jobs.map(function (j) {
    if (j.i2i) return { url: 'https://external.api.recraft.ai/v1/images/imageToImage', method: 'post',
      headers: { Authorization: 'Bearer ' + token },
      payload: { image: cover, prompt: FROM_COVER, strength: j.strength, style: 'realistic_image' }, muteHttpExceptions: true };
    return { url: 'https://external.api.recraft.ai/v1/images/generations', method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({ prompt: NEW, style: 'realistic_image', model: 'recraftv3', size: '1820x1024', n: 1 }), muteHttpExceptions: true };
  });
  var res = UrlFetchApp.fetchAll(reqs);
  res.forEach(function (r, i) {
    var j = jobs[i];
    if (r.getResponseCode() !== 200) { Logger.log(j.name + ' failed: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300)); return; }
    var url = JSON.parse(r.getContentText()).data[0].url;
    var b = UrlFetchApp.fetch(url).getBlob();
    var t = String(b.getContentType() || '');
    var ext = t.indexOf('png') >= 0 ? 'png' : (t.indexOf('webp') >= 0 ? 'webp' : 'jpg');
    var f = folder.createFile(b.setName(j.name + '.' + ext));
    Logger.log(j.name + '.' + ext + ' saved - ' + Math.round(f.getSize() / 1024) + ' KB - ' + f.getId());
  });
  Logger.log('Done. Folder: ' + folder.getUrl());
}


/* build 1.9.1 · Week 2 audition, second pass. The first pass had the right look and the right seat,
   but every take added a modern running track (painted lanes) and some added floodlights: the age rule fails.
   Same scene from the course page picture, the track named as bare earth, modern things ruled out. */
function rrRound2WeekTwoB() {
  var token = PropertiesService.getScriptProperties().getProperty('RECRAFT_API_TOKEN');
  var parent = DriveApp.getFolderById('1izxWxdAbCyyKoasFVAWe4AFSTUOuA1y7');
  var subs = parent.getFoldersByName('Round 2');
  var folder = subs.hasNext() ? subs.next() : parent.createFolder('Round 2');
  var cover = DriveApp.getFileById('1Xzb-laCki1Xfa7h17Lmk6H635YA_DDcr').getBlob();
  var PROMPT = 'documentary photograph of an ancient ruined stone stadium two thousand years old, its long racecourse is bare packed earth and grass with no markings, at the finish end a single carved marble seat of honor with a high back and carved arms stands alone at the edge of the course, a small clay oil lamp with one small flame burns on the seat, late afternoon sun breaking through storm clouds and falling warm and golden across the seat, worn stone seating tiers rising behind, deep natural color, nothing modern anywhere, no people, no words';
  var NO = 'running track, painted lines, lanes, red track surface, floodlights, lamp posts, poles, fences, flags, buildings, goal posts, benches, signs, people, modern objects, text';
  var jobs = [
    { name: 'ryr2-week-2--b-60', strength: '0.6' },
    { name: 'ryr2-week-2--b-70', strength: '0.7' },
    { name: 'ryr2-week-2--b-75a', strength: '0.75' },
    { name: 'ryr2-week-2--b-75b', strength: '0.75' }
  ];
  var res = UrlFetchApp.fetchAll(jobs.map(function (j) {
    return { url: 'https://external.api.recraft.ai/v1/images/imageToImage', method: 'post',
      headers: { Authorization: 'Bearer ' + token },
      payload: { image: cover, prompt: PROMPT, negative_prompt: NO, strength: j.strength, style: 'realistic_image' }, muteHttpExceptions: true };
  }));
  res.forEach(function (r, i) {
    var j = jobs[i];
    if (r.getResponseCode() !== 200) { Logger.log(j.name + ' failed: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300)); return; }
    var b = UrlFetchApp.fetch(JSON.parse(r.getContentText()).data[0].url).getBlob();
    var f = folder.createFile(b.setName(j.name + '.webp'));
    Logger.log(j.name + '.webp saved - ' + Math.round(f.getSize() / 1024) + ' KB - ' + f.getId());
  });
  Logger.log('Done.');
}


/* build 1.10 · Picture sets, one general drawer (Nov 28, 2026). Any school, any course:
   a reference picture (the course page's own), one look line, one "never" line, a scene list, a folder.
   Scenes that live in the reference's own place are drawn from the reference (image to image);
   every other scene is drawn new in the same look. Takes land in the folder for review; nothing is placed. */
function drawPictureSet_(cfg) {
  var token = PropertiesService.getScriptProperties().getProperty('RECRAFT_API_TOKEN');
  var ref = cfg.referenceId ? DriveApp.getFileById(cfg.referenceId).getBlob() : null;
  var log = [];
  cfg.scenes.forEach(function (s) {
    var n = s.takes || 2, reqs = [];
    for (var t = 0; t < n; t++) {
      var prompt = cfg.look + ', ' + s.prompt;
      if (s.fromReference && ref) {
        reqs.push({ url: 'https://external.api.recraft.ai/v1/images/imageToImage', method: 'post',
          headers: { Authorization: 'Bearer ' + token },
          payload: { image: ref, prompt: prompt, negative_prompt: cfg.never, strength: s.strength || '0.75', style: 'realistic_image' },
          muteHttpExceptions: true });
      } else {
        reqs.push({ url: 'https://external.api.recraft.ai/v1/images/generations', method: 'post', contentType: 'application/json',
          headers: { Authorization: 'Bearer ' + token },
          payload: JSON.stringify({ prompt: prompt, negative_prompt: cfg.never, style: 'realistic_image', model: 'recraftv3', size: '1820x1024', n: 1 }),
          muteHttpExceptions: true });
      }
    }
    UrlFetchApp.fetchAll(reqs).forEach(function (r, i) {
      var name = cfg.prefix + s.key + '--' + (i + 1);
      if (r.getResponseCode() !== 200) { Logger.log(name + ' failed: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)); return; }
      var b = UrlFetchApp.fetch(JSON.parse(r.getContentText()).data[0].url).getBlob();
      var old = cfg.folder.getFilesByName(name + '.webp'); while (old.hasNext()) old.next().setTrashed(true);
      var f = cfg.folder.createFile(b.setName(name + '.webp'));
      Logger.log(name + '.webp saved - ' + f.getId());
    });
  });
  Logger.log('Done. Folder: ' + cfg.folder.getUrl());
}

/* Run Your Race, round 2: the eight scenes after Week 2, in the look of the course page (the stadium). */
function rrRound2Set() {
  var parent = DriveApp.getFolderById('1izxWxdAbCyyKoasFVAWe4AFSTUOuA1y7');
  var subs = parent.getFoldersByName('Round 2');
  drawPictureSet_({
    referenceId: '1Xzb-laCki1Xfa7h17Lmk6H635YA_DDcr',
    folder: subs.hasNext() ? subs.next() : parent.createFolder('Round 2'),
    prefix: 'ryr2-',
    look: 'documentary photograph, ancient Near East two thousand years ago, real place, dramatic sky with light breaking through, deep natural color, rich earth and stone textures, one clear subject, wide frame',
    never: 'modern objects, metal, plastic, concrete, painted lines, running track, floodlights, poles, power lines, fences, buildings, roads, vehicles, motor boats, lighthouses, city lights, people, figures, text, letters, watermark',
    scenes: [
      { key: 'begin-here', fromReference: true, strength: '0.75', prompt: 'the same ancient stone stadium at first light, close on the worn marble starting sill laid across the bare earth track, two parallel toe grooves cut along the stone, a small clay oil lamp burning on the sill, low dawn sun warming the stone under storm clouds, bare packed earth, no markings' },
      { key: 'week-3', prompt: 'the unfinished wooden frame of a great boat standing on dry hill ground far from any sea, raw timber ribs and keel lashed with rope and pegged, a small clay oil lamp burning on a beam, morning light breaking under heavy rain clouds gathering on the horizon' },
      { key: 'week-4', prompt: 'a large black goat-hair tent pitched on open hill country at night under a sky full of stars, the tent door flap tied open, warm lamplight glowing from inside, a clay oil lamp at the threshold, deep blue night' },
      { key: 'week-5', prompt: 'a dry path of wet stones and sand running across a sea bed at first light, the sea standing as tall walls of water on both sides, dawn sun low at the far end of the path, a small clay oil lamp set on a stone in the foreground' },
      { key: 'week-6', prompt: 'the mouth of a rocky limestone cave in a wilderness hillside at evening, one small clay oil lamp burning on a ledge just inside the cave mouth, warm glow against the dark rock, the last red light of sunset over the hills beyond' },
      { key: 'week-7', prompt: 'a heap of rough uncut fieldstones piled beside an old dirt track through hill country, the stones gathered by hand as a memorial, a small clay oil lamp burning on the top stone, warm late afternoon sun breaking through clouds' },
      { key: 'week-8', prompt: 'a low wooden table set under an olive tree outside a dry-stone house as blue dusk comes, round flat bread under a cloth, a clay cup of wine, two clay oil lamps lit on the table, warm light against the deep blue evening' },
      { key: 'week-8-anchor', prompt: 'a small wooden fishing boat with no sail riding out a night storm on a dark sea, held head to the waves by a taut rope anchor line running from its bow down into the water, one clay oil lamp burning in the boat, a break in the storm clouds with moonlight on the water' }
    ]
  });
}


/* build 1.10.1 · round 2, second pass. The first pass had the look, but every "clay oil lamp" came back as a
   modern glass-and-metal lantern, Week 3 drew a finished boat by the sea, Week 4 a yurt with a door.
   The lamp is now named by its shape (an open terracotta saucer, a wick at the pinched spout, no glass, no metal),
   and the "never" line names the faults seen. */
function rrRound2SetB() {
  var parent = DriveApp.getFolderById('1izxWxdAbCyyKoasFVAWe4AFSTUOuA1y7');
  var subs = parent.getFoldersByName('Round 2');
  var LAMP = 'a tiny open terracotta saucer oil lamp of the Iron Age, palm-sized, a single small bare flame at its pinched spout, no glass, no metal, no handle frame';
  drawPictureSet_({
    referenceId: '1Xzb-laCki1Xfa7h17Lmk6H635YA_DDcr',
    folder: subs.hasNext() ? subs.next() : parent.createFolder('Round 2'),
    prefix: 'ryr2b-',
    look: 'documentary photograph, ancient Near East two thousand years ago, real place, dramatic sky with light breaking through, deep natural color, rich earth and stone textures, one clear subject, wide frame',
    never: 'lantern, glass, metal, iron, hurricane lamp, candle holder, lamp post, street light, electric light, searchlight, light beam from the ground, yurt, felt dome, wooden door, paneled door, window frame, finished boat, sailboat, modern objects, plastic, concrete, painted lines, running track, floodlights, poles, power lines, fences, buildings, roads, vehicles, city lights, people, figures, animals, text, letters, watermark',
    scenes: [
      { key: 'begin-here', fromReference: true, strength: '0.75', prompt: 'the same ancient stone stadium at first light, close on a long worn marble starting sill laid flat across the bare earth track, two long parallel toe grooves cut into the top of the stone, ' + LAMP + ' resting on the sill, low gold dawn sun under storm clouds, bare packed earth with no markings' },
      { key: 'week-3', prompt: 'the bare unfinished wooden skeleton of an enormous boat under construction on a dry rocky hilltop far inland, only the keel and rows of raw curved timber ribs standing like bones, no planks yet, no sea anywhere, dry hills to the horizon, heavy rain clouds gathering, ' + LAMP + ' set on a cut timber in the foreground' },
      { key: 'week-4', prompt: 'a long low black goat-hair Bedouin tent on wooden poles and taut ropes pitched on open hill country under a vast sky full of stars, the front panel of the tent rolled up open, warm firelight glowing from inside, ' + LAMP + ' on a flat stone at the open front, deep blue night' },
      { key: 'week-5', prompt: 'a dry path of wet stones and sand running straight across the sea bed at first light, the sea standing as tall walls of water on both sides, low dawn sun at the far end of the path, ' + LAMP + ' set on a wet stone in the foreground' },
      { key: 'week-6', prompt: 'the mouth of a rough limestone cave in a wilderness hillside at evening, ' + LAMP + ' burning on a rock ledge just inside the dark mouth, warm glow on the rock, the last red sunset light over the hills beyond' },
      { key: 'week-7', prompt: 'a waist-high heap of rough uncut fieldstones piled by hand beside an old dirt track through hill country, ' + LAMP + ' resting on the top stone, warm late afternoon sun breaking through clouds' },
      { key: 'week-8', prompt: 'a low wooden table under an old olive tree beside a dry-stone house as blue dusk comes, round flat bread on a cloth, a clay cup, two of ' + LAMP.replace('a tiny', 'the same tiny') + ' lit on the table, warm light against the deep blue evening' },
      { key: 'week-8-anchor', prompt: 'a small ancient wooden fishing boat with no sail riding out a night storm on a dark sea, a thick rope anchor line running taut from its bow down into the waves, ' + LAMP + ' burning low in the boat, a break in the storm clouds with moonlight on the water' }
    ]
  });
}


/* build 1.11 · Nano Banana test (Nov 28, 2026). The three hardest Run Your Race scenes, drawn by Google's
   image model with the course page picture (the stadium) as the look reference. Tries the model names in order
   and logs which one answered. Takes land in "Round 2" as gem-<scene>--<n>; nothing is placed. */
function gemTest() {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) { Logger.log('Stopped: GEMINI_API_KEY is not in Script Properties.'); return; }
  Logger.log('GEMINI_API_KEY present (' + key.length + ' characters).');
  var parent = DriveApp.getFolderById('1izxWxdAbCyyKoasFVAWe4AFSTUOuA1y7');
  var subs = parent.getFoldersByName('Round 2');
  var folder = subs.hasNext() ? subs.next() : parent.createFolder('Round 2');
  var ref = DriveApp.getFileById('1Xzb-laCki1Xfa7h17Lmk6H635YA_DDcr').getBlob();
  var refData = Utilities.base64Encode(ref.getBytes());
  var RULES = 'Make a new documentary photograph in exactly the photographic look of the reference picture: the same real-camera realism, deep natural color, dramatic storm sky with warm light breaking through, rich stone and earth textures. Do not copy the stadium. The scene is in the ancient Near East about three thousand years ago. Everything in the frame must be from that age: no metal lanterns, no glass, no modern objects, no poles, no fences, no buildings, no roads, no people, no animals, no text. One clear subject, wide 16:9 frame. Somewhere in the scene a tiny open clay saucer oil lamp burns with one small bare flame. ';
  var scenes = [
    ['week-3', 'The scene: the bare unfinished wooden skeleton of an enormous ark under construction on a dry rocky hilltop far inland. Only the long keel and rows of raw curved timber ribs stand like bones against the sky; there are no planks yet. There is no sea or water anywhere, only dry hills to the horizon, and heavy rain clouds gathering. The little clay lamp sits on a cut timber in the foreground.'],
    ['week-5', 'The scene: the Red Sea parted. A dry path of wet stones and sand runs straight away from the viewer across the sea floor, with the sea standing up as tall walls of water on the left and on the right. The low dawn sun rises at the far end of the path. The little clay lamp sits on a wet stone in the foreground.'],
    ['week-8-anchor', 'The scene: a small ancient wooden fishing boat with no sail riding out a night storm on a dark sea. A thick rope anchor line runs taut from its bow down into the waves, clearly holding the boat. The little clay lamp burns low inside the boat. A break in the storm clouds lets moonlight fall on the water.']
  ];
  var MODELS = ['gemini-nano-banana-2.1', 'gemini-3.1-flash-image', 'gemini-3.1-flash-image-preview', 'gemini-3-pro-image-preview'];
  var model = null;
  scenes.forEach(function (s) {
    for (var t = 1; t <= 2; t++) {
      var body = { contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: refData } }, { text: RULES + s[1] }] }],
                   generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '16:9' } } };
      var tries = model ? [model] : MODELS, done = false;
      for (var m = 0; m < tries.length && !done; m++) {
        var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + tries[m] + ':generateContent', {
          method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key },
          payload: JSON.stringify(body), muteHttpExceptions: true });
        if (r.getResponseCode() !== 200) { Logger.log(tries[m] + ' answered ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 160)); continue; }
        var parts = ((JSON.parse(r.getContentText()).candidates || [])[0] || {}).content;
        parts = parts ? parts.parts : [];
        var img = parts.filter(function (p) { return p.inlineData || p.inline_data; })[0];
        if (!img) { Logger.log(tries[m] + ' returned no picture for ' + s[0]); continue; }
        var d = img.inlineData || img.inline_data;
        var ext = /png/.test(d.mimeType || d.mime_type) ? 'png' : 'jpg';
        var f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.data), d.mimeType || d.mime_type, 'gem-' + s[0] + '--' + t + '.' + ext));
        if (!model) { model = tries[m]; Logger.log('Model answering: ' + model); }
        Logger.log(f.getName() + ' saved - ' + Math.round(f.getSize() / 1024) + ' KB - ' + f.getId());
        done = true;
      }
    }
  });
  Logger.log('Done.');
}


/* build 1.12 · Picture sets on Google's image model (Nov 28, 2026). Replaces Recraft for photographs:
   the Nano Banana test passed 5 of 6 takes on the three hardest scenes, where Recraft passed none.
   One general drawer for any school: a reference picture (the course page's own), one look line, a scene list,
   a folder and a file prefix. Takes land in the folder for review; nothing is placed. */
function drawSetGem_(cfg) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  var model = cfg.model || 'gemini-nano-banana-2.1';
  var refData = Utilities.base64Encode(DriveApp.getFileById(cfg.referenceId).getBlob().getBytes());
  var saved = []; // build 1.13: the drawer now also hands back what it saved (it only logged before); nothing else about it changed
  cfg.scenes.forEach(function (s) {
    for (var t = 1; t <= (s.takes || cfg.takes || 2); t++) {
      var name = cfg.prefix + s.key + '--' + t;
      var r = null;
      [cfg.imageSize || '', ''].forEach(function (size, pass) { // build 1.13: ask for a larger picture when the caller wants one, and draw again without it if the model refuses the setting
        if (pass === 1 && (!cfg.imageSize || (r && r.getResponseCode() === 200))) return;
        var ic = { aspectRatio: '16:9' }; if (size) ic.imageSize = size;
        var body = { contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: refData } }, { text: cfg.look + ' ' + s.prompt }] }],
                     generationConfig: { responseModalities: ['IMAGE'], imageConfig: ic } };
        r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
          method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key },
          payload: JSON.stringify(body), muteHttpExceptions: true });
      });
      if (r.getResponseCode() !== 200) { Logger.log(name + ' failed: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 160)); continue; }
      var parts = (((JSON.parse(r.getContentText()).candidates || [])[0] || {}).content || {}).parts || [];
      var img = parts.filter(function (p) { return p.inlineData || p.inline_data; })[0];
      if (!img) { Logger.log(name + ': no picture returned'); continue; }
      var d = img.inlineData || img.inline_data, mime = d.mimeType || d.mime_type;
      var old = cfg.folder.getFilesByName(name + '.jpg'); while (old.hasNext()) old.next().setTrashed(true);
      var f = cfg.folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.data), mime, name + '.jpg'));
      Logger.log(name + '.jpg saved - ' + f.getId());
      saved.push({ key: s.key, take: t, name: name, id: f.getId() });
    }
  });
  Logger.log('Done.');
  return saved;
}

/* Run Your Race, the full set on Nano Banana (Week 3 and Week 5 already passed in gemTest). */
function gemRyrSet() {
  var parent = DriveApp.getFolderById('1izxWxdAbCyyKoasFVAWe4AFSTUOuA1y7');
  var subs = parent.getFoldersByName('Round 2');
  var LOOK = 'Make a new documentary photograph in exactly the photographic look of the reference picture: the same real-camera realism, deep natural color, dramatic storm sky with warm light breaking through, rich stone and earth textures. The scene is in the ancient Near East about three thousand years ago. Everything in the frame must be from that age: no metal lanterns, no glass, no modern objects, no poles, no fences, no roads, no people, no animals, no text. One clear subject, wide 16:9 frame. Somewhere in the scene a tiny open clay saucer oil lamp burns with one small bare flame.';
  drawSetGem_({
    referenceId: '1Xzb-laCki1Xfa7h17Lmk6H635YA_DDcr',
    folder: subs.hasNext() ? subs.next() : parent.createFolder('Round 2'),
    prefix: 'gem-',
    look: LOOK,
    scenes: [
      { key: 'begin-here', prompt: 'The scene: this same ancient stone stadium at first light, seen low and close at the start line: a long worn marble starting sill laid across the bare earth racecourse, with two long parallel grooves cut into its top for the runners’ toes. The racecourse stretches away behind it toward the far end. The little clay lamp sits on the sill. Low gold dawn sun under the storm clouds.' },
      { key: 'week-2', prompt: 'The scene: this same ancient stone stadium at its far end, the finish. A single carved marble seat of honor with a high back and carved arms stands alone beside the bare earth racecourse, empty. Late afternoon sun breaks through the storm clouds and falls warm and golden on the seat. The little clay lamp burns on the step of the seat.' },
      { key: 'week-4', prompt: 'The scene: a long, low black goat-hair tent held up by wooden poles and taut ropes, pitched on open hill country at night under a vast sky full of stars. The front of the tent is rolled up open and warm firelight glows from inside. The little clay lamp sits on a flat stone at the open front. Deep blue night.' },
      { key: 'week-6', prompt: 'The scene: the mouth of a rough limestone cave in a wilderness hillside at evening. The little clay lamp burns on a rock ledge just inside the dark mouth of the cave, its warm glow on the rock. The last red light of sunset lies over the hills beyond.' },
      { key: 'week-7', prompt: 'The scene: a waist-high heap of rough, uncut fieldstones piled by hand beside an old dirt track through hill country, a memorial heap and not a wall. The little clay lamp rests on the top stone. Warm late afternoon sun breaks through the clouds.' },
      { key: 'week-8', prompt: 'The scene: a low wooden table under an old olive tree beside a dry-stone house as blue dusk comes. Round flat bread lies on a cloth beside a clay cup. Two of the little clay lamps burn on the table, warm against the deep blue evening.' },
      { key: 'week-8-anchor', prompt: 'The scene: a small ancient wooden fishing boat with no sail riding out a night storm on a dark sea. A thick rope anchor line runs from its bow straight DOWN INTO the waves and disappears beneath the water, pulled taut, holding the boat head to the waves; the rope must enter the water, not leave the frame. The little clay lamp burns low inside the boat. A break in the clouds lets moonlight fall on the water.' }
    ]
  });
}

/* build 1.12.2 · Nov 28, 2026 · Run Your Race redraw after the fresh review: Week 3 (the ark as a box, Genesis 6:14-16) and Week 5 (truly dry ground, Exodus 14:22). Open saucer lamp, the age of the scene. */
function gemRyrRedraw() {
  var LOOK2 = "Make a new documentary photograph in exactly the photographic look of the reference picture: the same warm muted grade, film grain, heavy dramatic sky and natural light, as if shot by the same photographer on the same trip. The world is the ancient Near East about three thousand years ago. No metal lanterns, no glass, no modern objects, no fences, no roads, no people, no animals, no text. One clear subject, wide 16:9 frame. In the near foreground a tiny open clay saucer oil lamp with a pinched spout, the oldest kind of lamp, burns with one small bare flame.";
  drawSetGem_({
    referenceId: "1Xzb-laCki1Xfa7h17Lmk6H635YA_DDcr",
    folder: DriveApp.getFolderById("1eamQyJvcTvD3Pjsa-kTgICkBt0y1u0J4"),
    prefix: "gem-",
    look: LOOK2,
    scenes: [
      { key: "week-3", takes: 2, prompt: "Noah's ark half built on dry high ground far from any sea, under a gathering storm with one shaft of late light. The ark is an enormous rectangular wooden box, long, low and flat-sided like a giant chest, about six times as long as it is wide, with straight vertical plank walls and a flat roof line: NOT a ship, no keel, no curved hull, no pointed bow or prow. Heavy squared timbers, plank walls half closed, a ramp of packed earth, stacked beams and pots of pitch nearby. The lamp sits on a squared beam in the foreground." },
      { key: "week-5", takes: 2, prompt: "The bed of the sea just after the waters parted, at first light. A wide path of truly dry ground: pale dry sand and cracked dry mud, completely dry, no standing water, no puddles, no wet shine, no seaweed, no shells. The walls of water are not shown directly: only towering grey sea mist and spray rising at the far left and far right edges of the frame, so the eye stays on the dry path. The path runs straight ahead to a low sunrise over the far shore. The lamp sits on a dry stone in the foreground, centered on the path." }
    ]
  });
}



/* build 1.12 · Breaking Free On Your Own week pictures on Google's image model (Nov 28, 2026; picture standard,
   brand book section 7: photographs by Google from one reference picture). The look comes from the workbook's own
   gate (gate-ruled.jpg); the nine weeks without a workbook picture, two takes each, split in two runs so each stays
   inside the six-minute limit. Takes land in "Breaking Free On Your Own — week pictures" as bfoy-<week>--<n>.jpg;
   nothing is placed. Run bfoyGemA, then bfoyGemB. */
function bfoyGem_(keys) {
  var parent = DriveApp.getFolderById('1nGJCBU9TjKs84TL06ln_qsofzIUz9PSx');
  var subs = parent.getFoldersByName('Breaking Free On Your Own — week pictures');
  var folder = subs.hasNext() ? subs.next() : parent.createFolder('Breaking Free On Your Own — week pictures');
  Logger.log('Folder: ' + folder.getUrl());
  var LOOK = 'Match the look of the reference photograph exactly: a documentary photograph on 35mm film with natural grain, warm low light, the same dry-stone and pale limestone hill country of the ancient Near East, nothing younger than the Iron Age. Do not copy the reference scene and do not include its person. No people, no hands, no animals, no writing or letters anywhere, no modern objects, no metal buckles, no fences, no paved roads. One clear subject, wide 16:9 frame.';
  var ALL = {
    'week-2': 'The scene: inside a room of rough dry stone and plaster at first light, a small clay oil lamp burns on a low stone window ledge beside a closed, rolled leather scroll tied shut; a wooden shutter stands open to pale limestone hills.',
    'week-3': 'The scene: a round well of fitted rough fieldstones in a village courtyard of dry-stone houses in clear early morning light; on its rim stands a tall red-brown clay water jar with two handles, wet and brimming; a worn earth path leads to the well.',
    'week-4': 'The scene: close view in a potter\'s workshop of dry stone, a warm shaft of early sunlight falls across a low stone potter\'s wheel; on it a half-formed bowl of wet grey clay, glistening, finger marks spiraling up its wall; a clay bowl of water and a lump of fresh clay beside it; older cracked pots in soft shadow behind.',
    'week-6': 'The scene: a round wooden shield faced with dark scuffed leather and bound with stitched rawhide leans upright against a low dry-stone field wall at first light; a coiled leather girdle lies on the wall top beside it; terraced hills and olive trees behind in soft haze.',
    'week-7': 'The scene: inside a rock-cut cell, a heavy plank door stands wide open and bright daylight pours in across the rough stone floor; on the floor in the light lies a broken bronze fetter, its ring snapped open; dust drifts in the beam.',
    'week-8': 'The scene: the exposed roots of a great old olive tree gripping the cracked white limestone of an eroded hillside, thick twisted roots running deep into the rock, low warm evening light, dry grass, a valley soft in the distance.',
    'week-9': 'The scene: a shepherd\'s staff of dark olive wood with a curved crook at the top leans against a pale boulder at the head of a narrow stony path that goes down between steep rocky slopes into a deep wilderness valley; the far side of the valley glows in first light, the path below still in cool shadow.',
    'week-11': 'The scene: on top of a rebuilt city wall of rough limestone blocks at first light, a curved ram\'s horn rests on the stones beside the glowing embers of a small watch fire, a thin thread of smoke rising; beyond the wall the valley lies under morning mist and a plain stone gate tower of the same age stands at the far end of the wall.',
    'week-12': 'The scene: a single tall rough standing stone of uncut limestone set upright alone on a bare hilltop at sunrise, dry grass and a few loose rocks at its base, the valley below filled with morning mist and far ridges in gold light.'
  };
  drawSetGem_({
    referenceId: '1I9fqz58bmY4m8qlK8CrSst2WrMepo5qb',
    folder: folder,
    prefix: 'bfoy-',
    look: LOOK,
    scenes: keys.map(function (k) { return { key: k, prompt: ALL[k], takes: 2 }; })
  });
}
function bfoyGemA() { bfoyGem_(['week-2', 'week-3', 'week-4', 'week-6', 'week-7']); }
function bfoyGemB() { bfoyGem_(['week-8', 'week-9', 'week-11', 'week-12']); }


/* build 1.12.1 · the set check's redraws (Nov 28, 2026): Week 7 Blocker (milled door), Weeks 2, 3, 4 Majors, the light arc
   (Week 4 brighter, Week 7 the deepest dark turning to light), Renewing (water in Week 3), Minors in Weeks 6, 9, 12.
   Same folder and look as build 1.12; takes land as bfoy-<week>--3 and --4. Run bfoyGemFix. */
function bfoyGemFix() {
  var parent = DriveApp.getFolderById('1nGJCBU9TjKs84TL06ln_qsofzIUz9PSx');
  var folder = parent.getFoldersByName('Breaking Free On Your Own — week pictures').next();
  var LOOK = 'Match the look of the reference photograph exactly: a documentary photograph on 35mm film with natural grain, warm low light, muted earth colors, the same dry-stone and pale limestone hill country of the ancient Near East, nothing younger than the Iron Age. Do not copy the reference scene and do not include its person. No people, no hands, no animals, no writing or letters anywhere, no modern objects, no metal latches or hinges, no sawn lumber, no door frames or casings, no roads, no fences. One clear subject, wide 16:9 frame.';
  var S = [
    { key: 'week-2', prompt: 'The scene: a room of rough dry stone and plaster at first light. On a low stone window ledge a small clay oil lamp burns beside a parchment scroll on two wooden rollers, partly unrolled so its pale creamy sheet shows with no visible writing. A rough wooden shutter tied open with a leather thong; through the window, pale limestone hills in first light. Soft warm light on the parchment.' },
    { key: 'week-3', prompt: 'The scene: looking down into the open round mouth of an ancient well of rough fieldstones in a village courtyard in clear early morning light; dark water glints inside the well. Beside the well on the ground stands a red-brown clay water jar, full and spilling over, the stones around it wet and dark with fresh water, a few green plants growing in the damp cracks. Morning light, fresh, life returning.' },
    { key: 'week-4', prompt: 'The scene: a potter\'s workshop of dry stone with its doorway open to bright morning daylight that floods across the floor. On a low stone potter\'s wheel sits a half-formed bowl of wet grey clay, glistening, its rim still uneven, finger marks spiraling up its wall. A clay bowl of water and a lump of fresh clay beside it. Bright, warm, hopeful daylight, not dark.' },
    { key: 'week-7', prompt: 'The scene: inside a dark rock-cut cell carved from rough limestone, the deepest shadow at the edges of the frame. The doorway is a rough irregular opening hewn in the rock with no frame. A crude door of rough split logs lashed together with rawhide stands swung wide open, and brilliant daylight pours in across the stone floor. In the pool of light lies a broken bronze fetter, its ring snapped open. Dust drifts in the beam. The dark is turning to light.' },
    { key: 'week-6', prompt: 'The scene: at first light on a hill path beside a low dry-stone field wall, a round wooden shield faced with dark scuffed leather and bound with stitched rawhide stands upright and squarely on its rim, facing the viewer, ready; a wide leather girdle is tied around its middle strap. Terraced hills and olive trees behind in soft haze. Steady and ready for the day.' },
    { key: 'week-9', prompt: 'The scene: a long rough shepherd\'s staff of dark gnarled olive wood, taller than a man, with a wide open hook at the top bent from the branch itself, leans against a pale boulder at the head of a narrow stony path that goes down between steep rocky slopes into a deep wilderness valley; the far side glows in first light, the path below in cool shadow.' },
    { key: 'week-12', prompt: 'The scene: a single tall rough standing stone of uncut limestone set upright alone on a bare hilltop at sunrise, dry grass and loose rocks at its base, the whole valley below filled with soft white morning mist with no paths or lines visible, far ridges in gold light.' }
  ];
  S.forEach(function (s) { s.takes = 2; });
  drawSetGem_({ referenceId: '1I9fqz58bmY4m8qlK8CrSst2WrMepo5qb', folder: folder, prefix: 'bfoy-', look: LOOK,
    scenes: S.map(function (s) { return { key: s.key + '-r', prompt: s.prompt, takes: 2 }; }) });
}


/* build 1.12.2 · two edits from the set check's confirm pass (Nov 28, 2026): nothing may hang. Each picked take is the
   reference and is edited, not redrawn, so the rest of the picture stays. Run bfoyGemEdit. */
function bfoyGemEdit() {
  var folder = DriveApp.getFolderById('1nGJCBU9TjKs84TL06ln_qsofzIUz9PSx').getFoldersByName('Breaking Free On Your Own — week pictures').next();
  var KEEP = 'Edit this photograph. Keep everything else exactly as it is: the composition, the light, the film grain, every other object. No people, no writing.';
  drawSetGem_({ referenceId: '1qQZUhMDMYAbMvKk_PZ3JT1HY_e6PyBVX', folder: folder, prefix: 'bfoy-', look: KEEP,
    scenes: [{ key: 'week-2-e', takes: 2, prompt: 'Remove the leather thong and its loop and the hook from the wooden shutter entirely, and remove the small metal fitting on the left side of the window; the shutter is plain weathered wood with nothing hanging from it.' }] });
  drawSetGem_({ referenceId: '19EtKE0tkH3AOashSHO2vlJY2ecm9bc9_', folder: folder, prefix: 'bfoy-', look: KEEP,
    scenes: [{ key: 'week-7-e', takes: 2, prompt: 'Make the lashings on the door short and tight: the poles are bound with neat tight wraps of rawhide only, with no loose ends, no frayed strands, no knots and nothing hanging down anywhere on the door.' }] });
}


/* build 1.13 · The picture run (Nov 28, 2026) — ruled by John Sherrod ("agree. go"), brand book section 7, Pictures.
   One picture function for every course, article and school (apPhoto_), a fresh reviewer who did not draw the pictures
   (apGate_), and the weekday run that gives every waiting article one picked, reviewed picture (articlePictureRun).
   WHAT IT DOES, in order, every weekday at 6:30 AM Central:
     1. Finds each article on the Pieces tab (Guide sheet) that is drafted, has no picture, and whose draft card on the
        Front Desk Actions tab is open. The scene is the card's own "Picture: NEW (...)" line; when the drafting task left
        none, Claude (Opus) writes one plain scene line from the article's own Doc.
     2. Draws two takes from the land series gate picture (gate-ruled.jpg, Drive folder "Ancient Path — pictures"), fits each
        to 1456 x 819, and sends each to a fresh Claude (Opus) reviewer with the section 7 tests. A take that fails is never
        shown; a scene is redrawn at most twice. A scene that still fails gets one plain line on the article's card and no picture.
     3. Claude picks one take with a one-line reason. The pick is saved where the Publisher reads pictures
        (pictures/<name>.jpg on GitHub, named in the Pieces picture cell: one picture, one post; never replaced), the reason is
        written on the article's draft card, and a picture card (Approve · Redraw) shows it full size.
     4. Approve (the card closes as Changed the Actions tab) adds the picture to pictures/shelf.json: a new picture joins the
        shelf only on John's keep. Redraw: the words go on the To Claude tab; the next run reads them as the prompt, draws a
        new picture under a new name (a shelf file is never replaced), and puts a new card.
   Needs: GEMINI_API_KEY, ANTHROPIC_API_KEY, GITHUB_TOKEN (to put the pick on the shelf's folder) in Script Properties. No new permission.
   Run apPictureSetup once to set the 6:30 AM Central trigger; run articlePictureNow to run it on any day.
   WHAT MOVES TO THE PLATFORM: apPhoto_ and apGate_ move as they are (the platform's picture step calls the same two); the card
   writing and the Pieces tab are rebuilt against the platform's own records. */
var AP_BUILD = '1.13.5'; // 1.13.5: the reason on a card reads as plain words (no "Passes:" label, no "Take 2", no doubled period). 1.13.4: Claude is given room to think before it answers (a short limit left the scene line and some reviews blank). // 1.13.3: the article's words are read through the Docs text export (the earlier read returned nothing). // 1.13.1: a scene line that comes back blank is never drawn from; the run asks again, and if it is still blank the article waits for the next run. 1.13.2: after a scene fails the reviewer three times, the next run asks Claude for a different scene that avoids what failed
var AP_PIC = {
  FD_SHEET: '1aKaSP8R4kn-UrVBMzuoEXJ9yQll1oB3p3Z_64Icmrvw',     // Front Desk sheet: Actions tab, To Claude tab
  GUIDE_SHEET: '1q5vIDFVLYMPai_J2cPnSYgeFwdui141xYLsaCMeNh1g',  // Guide sheet: Pieces tab, Log tab
  REF_ID: '1I9fqz58bmY4m8qlK8CrSst2WrMepo5qb',                  // gate-ruled.jpg, the land series gate picture, ruled
  REPO: 'johnlsherrod/ancient-path',
  RAW: 'https://raw.githubusercontent.com/johnlsherrod/ancient-path/main/pictures/',
  TZ: 'America/Chicago',
  PROP: 'AP_PICRUN',
  TAKES: 2, ROUNDS: 3, BUDGET_MS: 150000,
  KEPT: 'Changed the Actions tab', ASKED: 'Changed the words for Claude'
};
var AP_LOOK = 'Make a new documentary photograph in exactly the photographic look of the reference picture: the same real-camera realism, the same muted natural color and the same light. Ancient Near East, the age of the patriarchs: dry-laid stone, timber held by wooden pegs, goat-hair cloth, clay, packed earth. Nothing younger than that: no milled lumber, nails, metal hardware, glass, wire, plastic, paint or modern clothing. One clear subject in the middle third of a wide 16:9 frame. No words, letters, numbers or signs anywhere. No faces. If a figure appears it is small in the frame, in the middle distance or farther, seen from behind, moving ahead, carrying nothing.';

/* ---------- apPhoto_: one picture function for every course, article and school ---------- */
/* cfg: { referenceId, scenes: [{ key, prompt, must, takes }], folder (a Drive folder), prefix, takes, look?, model?, imageSize? }
   Draws the takes with drawSetGem_ (reference picture as inline_data, 16:9), fits each to 1456 x 819 and returns the
   saved files: [{ key, take, name, id, fit, size }]. Nothing is placed and nothing is shown. */
function apPhoto_(cfg) {
  var c = { referenceId: cfg.referenceId, folder: cfg.folder, prefix: cfg.prefix || 'ap-', look: cfg.look || AP_LOOK, model: cfg.model,
            imageSize: cfg.imageSize === undefined ? '2K' : cfg.imageSize, takes: cfg.takes || AP_PIC.TAKES,
            scenes: cfg.scenes.map(function (s) { return { key: s.key, prompt: s.prompt, takes: s.takes }; }) };
  var saved = drawSetGem_(c) || [];
  return saved.map(function (x) {
    var f = apFit_(x.id, x.name, cfg.folder);
    return { key: x.key, take: x.take, name: x.name, id: f.id, fit: f.fit, size: f.size };
  });
}

/* A take cut to exactly 1456 x 819 (Drive's own preview, cropped to fill). Returns the new file when it comes back right,
   the drawn file as it was when it does not (fit false, with the size it has). */
function apFit_(id, name, folder) {
  var file = DriveApp.getFileById(id), auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  for (var tries = 0; tries < 4; tries++) {
    try {
      var meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?fields=thumbnailLink&supportsAllDrives=true', { headers: auth, muteHttpExceptions: true });
      var link = meta.getResponseCode() === 200 ? (JSON.parse(meta.getContentText()).thumbnailLink || '') : '';
      if (link) {
        var r = UrlFetchApp.fetch(link.replace(/=s\d+[^=]*$/i, '') + '=w1456-h819-c', { headers: auth, muteHttpExceptions: true });
        if (r.getResponseCode() === 200) {
          var bytes = r.getBlob().getBytes(), d = apDims_(bytes);
          if (d && d.w === 1456 && d.h === 819 && (bytes[0] & 255) === 255) {
            var old = folder.getFilesByName(name + '.jpg'); while (old.hasNext()) old.next().setTrashed(true);
            var made = folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', name + '.jpg'));
            return { id: made.getId(), fit: true, size: '1456x819' };
          }
        }
      }
    } catch (e) { /* try again */ }
    Utilities.sleep(2500);
  }
  var d0 = apDims_(file.getBlob().getBytes());
  return { id: id, fit: false, size: d0 ? d0.w + 'x' + d0.h : 'unknown' };
}

function apDims_(b) {
  if ((b[0] & 255) === 137) { var w = ((b[16] & 255) << 24) | ((b[17] & 255) << 16) | ((b[18] & 255) << 8) | (b[19] & 255), h = ((b[20] & 255) << 24) | ((b[21] & 255) << 16) | ((b[22] & 255) << 8) | (b[23] & 255); return { w: w, h: h }; }
  if ((b[0] & 255) !== 255 || (b[1] & 255) !== 216) return null;
  var i = 2;
  while (i < b.length - 9) {
    if ((b[i] & 255) !== 255) { i++; continue; }
    var m = b[i + 1] & 255;
    if (m === 216 || m === 1 || (m >= 208 && m <= 215) || m === 255) { i += (m === 255 ? 1 : 2); continue; }
    var len = ((b[i + 2] & 255) << 8) | (b[i + 3] & 255);
    if (m >= 192 && m <= 207 && m !== 196 && m !== 200 && m !== 204) return { h: ((b[i + 5] & 255) << 8) | (b[i + 6] & 255), w: ((b[i + 7] & 255) << 8) | (b[i + 8] & 255) };
    i += 2 + len;
  }
  return null;
}

/* ---------- apGate_: the fresh reviewer ---------- */
/* takes: [{ name, id }] (Drive files). scene: { key, prompt, must }. tests: optional list of { id, line }; defaults to section 7's.
   Each take goes to Claude (Opus, ANTHROPIC_API_KEY) on its own, with nothing about how it was drawn. Returns
   { results: [{ name, id, pass, reason, checks }], pick: { name, id, reason } or null }. */
var AP_TESTS = [
  { id: 'wall', line: 'The wall test: would a person put this picture on his wall?' },
  { id: 'documentary', line: 'The documentary test: would it pass as a still from a documentary? A picture that reads as a Bible illustration, a painting, a render or a staged set fails.' },
  { id: 'age', line: 'The age test: is anything in the frame younger than the gate? Everything must be of the age of the patriarchs: dry-laid stone, pegged timber, goat-hair cloth, clay, packed earth, near-eastern ground. Milled or machine-cut lumber, nails, metal hardware, painted wood, glass, wire, plastic, modern clothing or tools fail.' },
  { id: 'people', line: 'The people rule: no figure at all is fine. A figure must be small in the frame, in the middle distance or farther, seen from behind, moving ahead, carrying nothing, with no face shown. A face, a figure near the camera, a figure carrying something, or more than one figure fails.' },
  { id: 'one_subject', line: 'One subject: one clear subject, sitting in the middle third of the frame, with nothing competing with it.' },
  { id: 'words', line: 'No words: no letters, numbers, signs or marks that read as writing anywhere in the picture.' },
  { id: 'must_have', line: 'The scene must-have: the one thing this scene must show (given below) is plainly there.' },
  { id: 'stones', line: 'The stones test, only if stones are the subject: would a child ask what those stones mean? Otherwise answer null.' }
];

function apGate_(takes, scene, tests) {
  var list = tests && tests.length ? tests : AP_TESTS, results = [];
  var ids = list.map(function (t) { return t.id; });
  takes.forEach(function (t) {
    var res = { name: t.name, id: t.id, pass: false, reason: '', checks: {} };
    try {
      var data = Utilities.base64Encode(DriveApp.getFileById(t.id).getBlob().getBytes());
      var q = 'You are the reviewer of one photograph for Ancient Path. You did not draw it and you have not seen how it was made. Judge only what is in the picture, strictly: a take that fails is redrawn, so passing a weak one is the costly mistake.\n\n'
        + 'The scene it was drawn for: ' + scene.prompt + '\nThe scene must show: ' + (scene.must || scene.prompt) + '\n\nTests, each true or false:\n'
        + list.map(function (x, i) { return (i + 1) + '. ' + x.id + ' — ' + x.line; }).join('\n')
        + '\n\nAnswer with one JSON object and nothing else: {' + ids.map(function (k) { return '"' + k + '": true|false' + (k === 'stones' ? '|null' : ''); }).join(', ')
        + ', "pass": true only if every test that applies is true, "reason": "one plain line: why it passes, or the first test it fails and what you saw"}';
      var out = apClaude_([{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: data } }, { type: 'text', text: q }], 2500);
      var j = apJson_(out);
      ids.forEach(function (k) { res.checks[k] = j[k]; });
      var every = ids.every(function (k) { return j[k] === true || (k === 'stones' && !(j[k] === false && /\bstones\b/i.test(scene.must || scene.prompt))); });
      res.pass = every && j.pass === true; // a take passes only when the reviewer says so AND every test it answered is true
      res.reason = String(j.reason || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    } catch (e) { res.pass = false; res.reason = 'The reviewer could not read this take: ' + String(e.message || e).slice(0, 160); }
    results.push(res);
  });
  var passing = results.filter(function (r) { return r.pass; }), pick = null;
  if (passing.length === 1) pick = { name: passing[0].name, id: passing[0].id, reason: passing[0].reason };
  else if (passing.length > 1) {
    try {
      var content = [];
      passing.forEach(function (r, i) { content.push({ type: 'text', text: 'Take ' + (i + 1) + ':' }); content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Utilities.base64Encode(DriveApp.getFileById(r.id).getBlob().getBytes()) } }); });
      content.push({ type: 'text', text: 'Both takes passed the tests for this scene: ' + scene.prompt + '\nPick the one a person would rather hang on his wall and that holds the scene\'s must-have best. Answer with one JSON object and nothing else: {"pick": 1 or 2, "reason": "one plain line, no more than 25 words, saying why this take and not the other"}' });
      var pj = apJson_(apClaude_(content, 1500)), k = Math.max(1, Math.min(passing.length, Number(pj.pick) || 1)) - 1;
      pick = { name: passing[k].name, id: passing[k].id, reason: String(pj.reason || passing[k].reason).replace(/\s+/g, ' ').trim().slice(0, 240) };
    } catch (e) { pick = { name: passing[0].name, id: passing[0].id, reason: passing[0].reason }; }
  }
  return { results: results, pick: pick };
}

function apJson_(text) {
  var m = /\{[\s\S]*\}/.exec(String(text || ''));
  if (!m) throw new Error('no JSON in the reply');
  return JSON.parse(m[0]);
}

function apClaude_(content, maxTokens) {
  var key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('No ANTHROPIC_API_KEY in Script Properties.');
  var custom = PropertiesService.getScriptProperties().getProperty('AP_REVIEW_MODEL');
  var models = (custom ? [custom] : []).concat(['claude-opus-5-5', 'claude-opus-4-5']), last = '';
  for (var m = 0; m < models.length; m++) {
    for (var attempt = 0; attempt < 3; attempt++) {
      var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, muteHttpExceptions: true,
        payload: JSON.stringify({ model: models[m], max_tokens: maxTokens || 600, messages: [{ role: 'user', content: content }] }) });
      var code = r.getResponseCode();
      if (code === 200) { return (JSON.parse(r.getContentText()).content || []).filter(function (p) { return p.type === 'text'; }).map(function (p) { return p.text; }).join(''); }
      last = code + ' ' + r.getContentText().slice(0, 160);
      if (code === 429 || code === 529 || code >= 500) { Utilities.sleep(4000 * (attempt + 1)); continue; }
      break; // 404 or 400 on this model: try the next one
    }
  }
  throw new Error('Claude refused: ' + last);
}

/* ---------- the run ---------- */
function articlePictureRun() { return apRun_(false); }   // the weekday trigger, 6:30 AM Central
function articlePictureNow() { return apRun_(true, true); } // the same run on any day, by hand; it also tries a failed article again today
function articlePictureMore() { return apRun_(true); }   // the one-time follow-up when a run reaches its time budget

function apPictureSetup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'articlePictureRun') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('articlePictureRun').timeBased().atHour(6).nearMinute(30).everyDays(1).inTimezone(AP_PIC.TZ).create();
  apLog_('trigger set', 'articlePictureRun every day at about 6:30 AM Central; it skips Saturday and Sunday itself');
  return 'trigger set';
}

function apRun_(anyDay, force) {
  var t0 = Date.now();
  if (!anyDay && Number(Utilities.formatDate(new Date(), AP_PIC.TZ, 'u')) > 5) { apLog_('skipped', 'weekend'); return 'weekend'; }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) { apLog_('skipped', 'another run is working'); return 'busy'; }
  var note = [];
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'articlePictureMore') ScriptApp.deleteTrigger(t); });
    var st = apState_();
    try { apShelveKept_(st, note); } catch (e) { apLog_('shelf step failed', String(e.message || e)); }
    try { apTakeRedraws_(st, note); } catch (e) { apLog_('redraw step failed', String(e.message || e)); }
    try { apTakeNew_(st, note, force); } catch (e) { apLog_('new step failed', String(e.message || e)); }
    apSave_(st);
    var slugs = Object.keys(st).filter(function (k) { return st[k].phase === 'drawing' || st[k].phase === 'waiting-push'; });
    for (var i = 0; i < slugs.length; i++) {
      if (Date.now() - t0 > AP_PIC.BUDGET_MS) break;
      try { apStep_(st, slugs[i], t0); } catch (e) { apLog_('error on ' + slugs[i], String(e.message || e)); note.push(slugs[i] + ': ' + String(e.message || e).slice(0, 120)); }
      apSave_(st);
    }
    if (Date.now() - t0 > AP_PIC.BUDGET_MS && Object.keys(st).some(function (k) { return st[k].phase === 'drawing'; })) {
      ScriptApp.newTrigger('articlePictureMore').timeBased().after(60 * 1000).create(); note.push('time budget reached; the rest continues in a minute');
    }
  } finally { lock.releaseLock(); }
  apLog_('run done', note.join(' | ') || 'nothing waiting');
  return note.join(' | ') || 'nothing waiting';
}

function apState_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(AP_PIC.PROP) || '{}'); } catch (e) { return {}; } }
function apSave_(st) { PropertiesService.getScriptProperties().setProperty(AP_PIC.PROP, JSON.stringify(st)); }

function apHdr_(row) { var H = {}; row.forEach(function (h, i) { H[String(h).trim().toLowerCase()] = i; }); return H; }
function apFD_() { return SpreadsheetApp.openById(AP_PIC.FD_SHEET); }
function apGuide_() { return SpreadsheetApp.openById(AP_PIC.GUIDE_SHEET); }
function apLog_(what, detail) { try { apGuide_().getSheetByName('Log').appendRow([new Date(), 'picture run ' + AP_BUILD + ' ' + what, String(detail || '').slice(0, 1800)]); } catch (e) { Logger.log('log: ' + what + ' ' + detail); } }
function apActions_() { var sh = apFD_().getSheetByName('Actions'), d = sh.getDataRange().getValues(); return { sh: sh, d: d, H: apHdr_(d[0]) }; }
function apCardRow_(A, key) { for (var i = 1; i < A.d.length; i++) if (String(A.d[i][A.H['key']] || '').trim() === key) return i; return -1; }

/* ---- 1. what is waiting: new articles ---- */
function apTakeNew_(st, note, force) {
  var pcs = apGuide_().getSheetByName('Pieces'), d = pcs.getDataRange().getValues(), H = apHdr_(d[0]), A = apActions_();
  for (var i = 1; i < d.length; i++) {
    var id = String(d[i][H['id']] || ''), m = /^read:(.+)$/.exec(id);
    if (!m || String(d[i][H['status']] || '').toLowerCase() !== 'drafted' || String(d[i][H['picture']] || '').trim()) continue;
    var slug = m[1];
    if (st[slug] && st[slug].phase !== 'failed') continue;
    if (!force && st[slug] && st[slug].failedOn === Utilities.formatDate(new Date(), AP_PIC.TZ, 'yyyy-MM-dd')) continue;
    if (st[slug] && (st[slug].fails || 0) >= (force ? 4 : 2)) continue;
    var at = apCardRow_(A, 'draft:' + slug);
    if (at < 0 || String(A.d[at][A.H['status']]).toLowerCase() !== 'open') continue;
    var because = String(A.d[at][A.H['because']] || '');
    if (/Picture:\s*(?!NEW)\S/i.test(because) && !/picture run/i.test(because)) continue; // the card already names a shelf picture
    var sc = /Picture:\s*NEW[^(]*\(([^)]+)\)/i.exec(because), scene = (st[slug] && st[slug].scene) || (sc ? sc[1].trim() : ''), how = (st[slug] && st[slug].sceneFrom) || 'the card';
    var prior = (st[slug] && st[slug].phase === 'failed') ? st[slug] : null;
    if (prior) { scene = ''; } // the last scene failed the reviewer: a different one is asked for
    if (!scene) {
      scene = apProposeScene_(String(d[i][H['title']] || ''), String(d[i][H['handed in']] || ''), prior); how = prior ? 'a different scene after the last one failed' : 'proposed from the article';
      if (!scene) { Utilities.sleep(3000); scene = apProposeScene_(String(d[i][H['title']] || ''), String(d[i][H['handed in']] || ''), prior); }
      if (!scene) { apLog_('no scene line for ' + slug, 'the scene line came back blank twice; it is asked again on the next run'); note.push(slug + ': scene line blank, waits'); continue; }
    }
    st[slug] = { phase: 'drawing', scene: scene, sceneFrom: how, title: String(d[i][H['title']] || ''), row: i + 1, round: 0, attempt: (st[slug] && st[slug].attempt) || 1, fails: (st[slug] && st[slug].fails) || 0, note: '', lastScene: prior ? prior.scene : '' };
    note.push(slug + ': scene from ' + how);
  }
}

/* An article's words as plain text, read through the Docs export with the script's own sign-in (no new permission). */
function apDocText_(docUrl) {
  var m = /\/document\/d\/([^/]+)/.exec(docUrl || '');
  if (!m) return '';
  try {
    var r = UrlFetchApp.fetch('https://docs.google.com/document/d/' + m[1] + '/export?format=txt', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() === 200) return r.getContentText();
    Logger.log('doc export answered ' + r.getResponseCode());
  } catch (e) { Logger.log('doc export failed: ' + e); }
  return '';
}

/* The drafting task sometimes leaves no scene line. Claude (Opus) writes one plain line from the article's own Doc. */
function apProposeScene_(title, docUrl, prior) {
  var text = apDocText_(docUrl).slice(0, 7000);
  if (text.length < 200) { apLog_('article words not read', 'only ' + text.length + ' characters came back from the Doc; no scene is asked for without the article'); return ''; }
  var q = 'Write the one scene line for the picture that goes with this Ancient Path article. The picture is a documentary photograph in the land series: real light, real stone, near-eastern ground, the age of the patriarchs (dry-laid stone, pegged timber, goat-hair cloth, clay, packed earth). One clear subject: a place or a plain object that carries the article\'s one idea. No person, or at most one small figure far off, seen from behind, carrying nothing. No words, no faces, nothing modern, nothing younger than the gate.\n'
    + 'Answer with the line only, plain words, one sentence of at most 30 words, in the form: a single ... (place or object), (the light).\n'
    + (prior ? 'An earlier scene failed the reviewer three times, so choose a different subject. The failed scene: ' + prior.scene + '. What the reviewer said: ' + String(prior.why || '').slice(0, 700) + ' Avoid those faults: no sawn or milled wood (no tables, chairs, doors, framed windows), no people near the camera; prefer rough stone, clay, cloth, rope, water or earth.\n' : '')
    + '\nTitle: ' + title + '\n\nArticle:\n' + text;
  var out = String(apClaude_([{ type: 'text', text: q }], 1500)).replace(/^["'\s]+|["'\s]+$/g, '').replace(/\s+/g, ' ').slice(0, 260);
  if (!out) apLog_('scene line blank', 'article text ' + text.length + ' characters read');
  return out;
}

/* ---- 2. a Redraw: John's note becomes the next prompt ---- */
function apTakeRedraws_(st, note) {
  var fd = apFD_(), tc = fd.getSheetByName('To Claude');
  if (!tc || tc.getLastRow() < 2) return;
  var d = tc.getDataRange().getValues(), H = apHdr_(d[0]), A = apActions_();
  for (var i = 1; i < d.length; i++) {
    var key = String(d[i][H['card key']] || '').trim(), taken = String(d[i][H['taken']] || '').trim();
    if (!/^art:/.test(key) || taken) continue;
    var slug = Object.keys(st).filter(function (k) { return st[k].card === key; })[0];
    if (!slug) continue; // not a picture this run drew
    var at = apCardRow_(A, key);
    if (at >= 0 && String(A.d[at][A.H['closed how']] || '') !== AP_PIC.ASKED) continue; // undone, or not yet pressed
    var s = st[slug];
    s.note = String(d[i][H['words']] || '').trim(); s.attempt = (s.attempt || 1) + 1; s.round = 0; s.phase = 'drawing'; s.pick = null; s.name = ''; s.shelved = false;
    tc.getRange(i + 1, H['taken'] + 1).setValue('picture run ' + AP_BUILD + ' · ' + Utilities.formatDate(new Date(), AP_PIC.TZ, 'MMM d, yyyy h:mm a'));
    note.push(slug + ': redraw from John\'s note');
  }
}

/* ---- 3. one article, step by step ---- */
function apStep_(st, slug, t0) {
  var s = st[slug];
  if (!String(s.scene || '').trim()) { delete st[slug]; apLog_('no scene line for ' + slug, 'nothing was drawn; the scene line is asked for again on the next run'); return 'no scene'; }
  if (s.phase === 'waiting-push') return apFinish_(st, slug, s.pick);
  var folder = folder_(LL_FOLDER);
  while (s.phase === 'drawing' && s.round < AP_PIC.ROUNDS) {
    if (Date.now() - t0 > AP_PIC.BUDGET_MS) return;
    s.round++;
    var scene = { key: slug.slice(0, 24).replace(/-+$/, '') + '-a' + s.attempt + '-r' + s.round,
      prompt: 'The scene: ' + s.scene + '.' + (s.note ? ' John asked for this change to the picture, so make it: ' + s.note + '.' : '') + ' Show every object in the age of the patriarchs.',
      must: s.scene };
    var takes = apPhoto_({ referenceId: AP_PIC.REF_ID, folder: folder, prefix: 'ap-', scenes: [{ key: scene.key, prompt: scene.prompt, takes: AP_PIC.TAKES }] });
    var good = takes.filter(function (t) { return t.fit; }); // a take that is not 1456 x 819 is not placed; it is never shown either
    var gate = good.length ? apGate_(good, scene) : { results: [], pick: null };
    s.log = (s.log || []).concat([{ round: s.round, drawn: takes.length, fitted: good.length, passed: gate.results.filter(function (r) { return r.pass; }).length, reasons: gate.results.map(function (r) { return (r.pass ? 'pass: ' : 'fail: ') + r.reason; }) }]).slice(-6);
    apLog_('reviewed ' + slug, 'try ' + s.round + ': ' + takes.length + ' drawn, ' + good.length + ' fitted, ' + s.log[s.log.length - 1].passed + ' passed. ' + s.log[s.log.length - 1].reasons.join(' / '));
    if (gate.pick) { s.pick = gate.pick; s.pick.round = s.round; s.phase = 'waiting-push'; apSave_(st); return apFinish_(st, slug, s.pick); }
    apSave_(st);
  }
  if (s.phase === 'drawing' && s.round >= AP_PIC.ROUNDS) apFailed_(st, slug);
}

/* A scene that still fails after the second redraw: one plain line on the desk, no picture, never shown. */
function apFailed_(st, slug) {
  var s = st[slug], last = (s.log && s.log.length) ? s.log[s.log.length - 1].reasons.join(' ') : '';
  s.why = last.slice(0, 900); s.phase = 'failed'; s.fails = (s.fails || 0) + 1; s.failedOn = Utilities.formatDate(new Date(), AP_PIC.TZ, 'yyyy-MM-dd');
  apDraftLine_(slug, 'No picture yet: three tries did not pass the reviewer, so none is shown. The scene was: ' + String(s.scene).replace(/[.\s]+$/, '') + '. The run tries again the next weekday.');
  apLog_('no picture for ' + slug, last);
}

function apFinish_(st, slug, pick) {
  var s = st[slug];
  if (!s.name) s.name = apName_(slug, s.attempt);
  var path = 'pictures/' + s.name + '.jpg';
  if (!apRawLive_(s.name)) {
    var bytes = DriveApp.getFileById(pick.id).getBlob().getBytes();
    var p = apPush_(path, bytes, 'picture run ' + AP_BUILD + ': ' + s.name + '.jpg for ' + slug);
    if (!p.ok) { s.phase = 'waiting-push'; s.why = p.why; apLog_('picture waiting for the shelf folder', slug + ': ' + p.why); return p.why; }
    var live = false;
    for (var n = 0; n < 6 && !live; n++) { live = apRawLive_(s.name); if (!live) Utilities.sleep(10000); }
    if (!live) { s.phase = 'waiting-push'; s.why = 'committed, not yet readable at its address'; return s.why; }
  }
  // saved where the Publisher reads pictures: the Pieces picture cell names it (one picture, one post)
  var pcs = apGuide_().getSheetByName('Pieces'), pd = pcs.getDataRange().getValues(), H = apHdr_(pd[0]), pr = -1;
  for (var q = 1; q < pd.length; q++) if (String(pd[q][H['id']] || '') === 'read:' + slug) { pr = q + 1; break; }
  if (pr < 0) throw new Error('the Pieces row for ' + slug + ' is gone');
  pcs.getRange(pr, H['picture'] + 1).setValue(s.name);
  s.card = 'art:' + slug + ':' + s.attempt;
  var reason = apTidy_(pick.reason);
  apDraftLine_(slug, 'Picture (picked by the picture run, passed the reviewer): ' + s.name + '.jpg — ' + reason + ' The picture card has it full size, with Approve and Redraw.');
  apAddArtCard_(slug, s, reason);
  s.phase = 'done'; s.pickedAt = Utilities.formatDate(new Date(), AP_PIC.TZ, 'yyyy-MM-dd'); s.shelved = false;
  apLog_('picked ' + slug, s.name + '.jpg on try ' + pick.round + ': ' + reason);
  return 'picked ' + s.name;
}

/* The reviewer's reason is shown to John as written for a card: no "Passes:" label, no "Take 2" (one picture is shown), a capital first, one full stop at the end. */
function apTidy_(reason) {
  var r = String(reason || '').replace(/^\s*Passes(?: every test)?:\s*/i, '').replace(/\bTake \d+['\u2019]s\b/g, 'Its').replace(/\b[Tt]ake \d+\b/g, 'this take').replace(/^\s*this take\b/, 'This take').trim();
  if (!r) return 'It passed every test.';
  r = r.charAt(0).toUpperCase() + r.slice(1);
  return r.replace(/[.\s]+$/, '') + '.';
}

function apName_(slug, attempt) {
  var words = slug.split('-'), n = '';
  for (var i = 0; i < words.length; i++) { if ((n + '-' + words[i]).length > 40) break; n = n ? n + '-' + words[i] : words[i]; }
  n = (n || 'picture') + (attempt > 1 ? '-' + attempt : '');
  var t = 0, base = n;
  while (apRepoHas_('pictures/' + n + '.jpg') && t < 9) { t++; n = base + '-v' + (t + 1); }
  return n;
}
function apRepoHas_(path) {
  var tok = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  var r = UrlFetchApp.fetch('https://api.github.com/repos/' + AP_PIC.REPO + '/contents/' + path, { headers: tok ? { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' } : {}, muteHttpExceptions: true });
  return r.getResponseCode() === 200;
}
function apRawLive_(name) {
  try { var r = UrlFetchApp.fetch(AP_PIC.RAW + name + '.jpg?t=' + Date.now(), { muteHttpExceptions: true }); return r.getResponseCode() === 200 && r.getContent().length > 1000; } catch (e) { return false; }
}
/* Puts one file in the repo. Never replaces: a name already there is a refusal (a shelf file is never replaced or renamed). */
function apPush_(path, bytes, message) {
  var tok = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!tok) return { ok: false, why: 'no GITHUB_TOKEN in Script Properties' };
  var url = 'https://api.github.com/repos/' + AP_PIC.REPO + '/contents/' + path, h = { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' };
  var look = UrlFetchApp.fetch(url, { headers: h, muteHttpExceptions: true });
  if (look.getResponseCode() === 200) return { ok: false, why: path + ' already exists; a picture is never replaced' };
  var r = UrlFetchApp.fetch(url, { method: 'put', contentType: 'application/json', headers: h, muteHttpExceptions: true, payload: JSON.stringify({ message: message, content: Utilities.base64Encode(bytes) }) });
  var c = r.getResponseCode();
  return (c === 200 || c === 201) ? { ok: true } : { ok: false, why: 'GitHub answered ' + c + ': ' + r.getContentText().slice(0, 160) };
}

/* ---- the cards ---- */
/* The article's own draft card: its Picture sentence is replaced by the pick and its reason (or the plain line when none passed). */
function apDraftLine_(slug, sentence) {
  var A = apActions_(), at = apCardRow_(A, 'draft:' + slug);
  if (at < 0) return;
  var b = String(A.d[at][A.H['because']] || '');
  b = b.replace(/\s*Picture \((?:picked by the picture run|picture run)[^]*?(?:Approve and Redraw\.|The run tries again the next weekday\.)/i, '')
       .replace(/\s*Picture:\s*NEW[^(]*(?:\([^)]*\))?[^.]*\.\s*/i, ' ')
       .replace(/\s*No picture yet:[^]*?(?:next weekday\.)/i, '').trim();
  var cut = b.search(/\s*Approve on the Front Desk card/i);
  b = cut >= 0 ? b.slice(0, cut) + ' ' + sentence + b.slice(cut) : b + ' ' + sentence;
  A.sh.getRange(at + 1, A.H['because'] + 1).setValue(b.replace(/\s{2,}/g, ' ').trim());
}

/* The picture card: the picture full size, Approve · Redraw (the desk's own picture card, kind art). */
function apAddArtCard_(slug, s, reason) {
  var A = apActions_(), key = 'art:' + slug + ':' + s.attempt;
  if (apCardRow_(A, key) >= 0) return;
  var row = [], n = A.d[0].length, set = function (h, v) { if (A.H[h] !== undefined) row[A.H[h]] = v; };
  for (var c = 0; c < n; c++) row.push('');
  set('key', key); set('first seen', new Date()); set('owner', 'John'); set('do this', 'Approve the picture — ' + s.title);
  set('for', s.title);
  set('because', reason + ' Scene: ' + String(s.scene).replace(/[.\s]+$/, '') + '. It passed a reviewer who did not draw it (wall, documentary, age, people, one subject, no words, the scene\'s must-have)' + (s.pick && s.pick.round > 1 ? ', on try ' + s.pick.round : '') + '. The link opens it full size.');
  set('link', AP_PIC.RAW + s.name + '.jpg'); set('status', 'open'); set('mark done by hand', false); set('rule', 'R12'); set('choices', 'acts');
  A.sh.getRange(A.sh.getLastRow() + 1, 1, 1, n).setValues([row]);
}

/* ---- 4. Approve: the picture joins the shelf on John's keep ---- */
function apShelveKept_(st, note) {
  var A = null;
  Object.keys(st).forEach(function (slug) {
    var s = st[slug];
    if (s.phase !== 'done' || s.shelved || !s.card) return;
    A = A || apActions_();
    var at = apCardRow_(A, s.card);
    if (at < 0 || String(A.d[at][A.H['closed how']] || '') !== AP_PIC.KEPT) return;
    var r = apShelve_(slug, s);
    if (r.ok) { s.shelved = true; note.push(slug + ': kept, on the shelf'); apLog_('shelved ' + slug, s.name + '.jpg added to pictures/shelf.json'); }
    else apLog_('shelf not written for ' + slug, r.why);
  });
}
function apShelve_(slug, s) {
  var tok = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!tok) return { ok: false, why: 'no GITHUB_TOKEN' };
  var url = 'https://api.github.com/repos/' + AP_PIC.REPO + '/contents/pictures/shelf.json', h = { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' };
  var g = UrlFetchApp.fetch(url, { headers: h, muteHttpExceptions: true });
  if (g.getResponseCode() !== 200) return { ok: false, why: 'shelf.json answered ' + g.getResponseCode() };
  var meta = JSON.parse(g.getContentText()), shelf = JSON.parse(Utilities.newBlob(Utilities.base64Decode(meta.content.replace(/\n/g, ''))).getDataAsString());
  if (shelf.pictures.some(function (p) { return p.name === s.name; })) return { ok: true };
  var addr = 'https://read.ancientpathcoaching.com/' + slug;
  shelf.pictures.push({ name: s.name, file: s.name + '.jpg', picture: s.scene.charAt(0).toUpperCase() + s.scene.slice(1), themes: [], rings: [], size: '1456x819',
    source: 'Google image model (Nano Banana) from the land series gate picture, picture run ' + AP_BUILD + ', kept by John ' + Utilities.formatDate(new Date(), AP_PIC.TZ, 'MMM d, yyyy'), used_by: [addr], added: Utilities.formatDate(new Date(), AP_PIC.TZ, 'yyyy-MM-dd') });
  var body = JSON.stringify(shelf, null, 2) + '\n';
  var p = UrlFetchApp.fetch(url, { method: 'put', contentType: 'application/json', headers: h, muteHttpExceptions: true, payload: JSON.stringify({ message: 'picture run ' + AP_BUILD + ': ' + s.name + ' joins the shelf on John\'s keep', content: Utilities.base64Encode(Utilities.newBlob(body).getBytes()), sha: meta.sha }) });
  return (p.getResponseCode() === 200 || p.getResponseCode() === 201) ? { ok: true } : { ok: false, why: 'shelf.json write answered ' + p.getResponseCode() };
}
