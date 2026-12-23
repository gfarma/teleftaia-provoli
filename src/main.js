import './style.css';
import * as THREE from 'three';
import { FIGHT, QUALITY } from './tuning.js';
import { BASE, fetchBytes, parseModel, parseTexture, plain } from './render/load.js';
import { dress, FILES, filesOf } from './render/dress.js';
import { FOES } from './foes.js';
import { Replay } from './render/replay.js';
import { Library } from './render/motion.js';
import { Hands } from './render/hands.js';
import { buildCinema, envMap, FILES as PLACE } from './render/cinema.js';
import { Picture } from './render/picture.js';
import { gloveLeather } from './render/materials.js';
import { Moves } from './input/moves.js';
import { Tracker } from './input/camera.js';
import { Manual } from './input/manual.js';
import { Fight } from './game/fight.js';
import { Sound } from './audio.js';
import { SAY, STEPS, REEL, VERDICT, CAMERA_ERROR, FAMILY, CUE, ALL_DONE, gender, punchName } from './words.js';

const $ = (id) => document.getElementById(id), any = (a) => a[Math.random() * a.length | 0], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ιδιωτική περιήγηση */ } } };
const phone = matchMedia('(pointer: coarse)').matches, screen_ = (n) => { document.body.dataset.screen = n; };

// ---------- Σκηνή ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('stage'), antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .04, 60); cam.rotation.order = 'YXZ'; scene.add(cam);
const cinema = buildCinema(scene), picture = new Picture(renderer), sound = new Sound();
const EYE = new THREE.Vector3(0, 1.60, 1.32);

let level = phone ? 2 : 1, slowFor = 0, fpsAvg = 60;
function resize() {
  const q = QUALITY.steps[level], w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, q.dpr);
  renderer.setPixelRatio(d); renderer.setSize(w, h, false); picture.size(Math.round(w * d), Math.round(h * d), level < 4 ? 4 : 0);
  cam.aspect = w / h; cam.fov = w > h ? 50 : 68; cam.updateProjectionMatrix();
  cinema.lighten(level); cinema.dust.geometry.setDrawRange(0, q.dust); for (const l of [cinema.beam, cinema.key]) { const s = l === cinema.key ? q.shadow / 2 : q.shadow; if (l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; } }
}
addEventListener('resize', resize); resize();
let cap = QUALITY.most, heavyFor = 0, triedCpu = false;
// Η καθυστέρηση μετρά περισσότερο από την εικόνα: αν η αναγνώριση δεν προλαβαίνει, κόβει πρώτα γραφικά.
function relieve(dt) {
  const ms = tracker.running ? tracker.stats.pure ?? 0 : 0; heavyFor = ms > QUALITY.trackSlow && !document.hidden ? heavyFor + dt : 0; if (heavyFor < 2) return; heavyFor = -1;
  if (level < QUALITY.steps.length - 1) { level = Math.min(level + 2, QUALITY.steps.length - 1); resize(); } else if (cap > QUALITY.calm) cap = QUALITY.calm; else if (!triedCpu) { triedCpu = true; before = ms; tracker.use('CPU'); heavyFor = -4; } else if (before && ms > before) { before = 0; tracker.use('GPU'); }
}
let before = 0, settled = 0;
function watchSpeed(dt) {
  relieve(dt); if (cap === QUALITY.calm) return; settled = fight ? settled + dt : 0; if (settled < 3) { fpsAvg = 60; slowFor = 0; return; } // τα κομπιάσματα της φόρτωσης δεν λένε τίποτα για την κάρτα
  fpsAvg += (1 / dt - fpsAvg) * .03; const lim = phone ? QUALITY.phoneSlow : QUALITY.slow;
  slowFor = 1 / fpsAvg > lim && !document.hidden ? slowFor + dt : 0;
  if (slowFor > 1.5 && level < QUALITY.steps.length - 1) { level++; slowFor = -1.5; fpsAvg = 60; resize(); }
}

// ---------- Κατέβασμα ----------
let boxer, hands, replay, foe, dressed = {}, kit; const tracker = new Tracker(), moves = new Moves();
const TOTAL = { core: __CORE_BYTES__, track: __TRACK_BYTES__ }, got = { core: 0, track: 0 };
const showLoad = () => { const p = clamp((got.core + got.track) / (TOTAL.core + TOTAL.track)); $('withCam').querySelector('i').style.setProperty('--left', 1 - p); $('loadText').textContent = p < 1 ? `Φορτώνει: ${Math.floor(p * 100)}%` : ''; };
const count = (k) => (n) => { got[k] += n; showLoad(); };
async function loadCore() {
  const first = FOES.find((f) => f.id === store.get('foe')) ?? FOES[0]; pickFoe(first, true);
  const [[glove, moves_, near, armImg], who, [mapB, reliefB], place] = await Promise.all([Promise.all([...FILES, 'models/glove-near.glb', 'models/arm.glb'].map((f) => fetchBytes(f, count('core')))), foeBytes(first, count('core')), Promise.all(['skin', 'relief'].map((x) => fetchBytes(`models/stathis-${x}.webp`, count('core')))), Promise.all(PLACE.map(async (f) => { const b = await fetchBytes(f, count('core')); return [f.replace(/^cinema\/|\.\w+$/g, ''), f.endsWith('.glb') ? await parseModel(b) : await parseTexture(b, f.includes('-color'))]; })), sound.load(count('core')), document.fonts.load('800 40px "Sofia Sans Extra Condensed"', 'Τελ')]);
  const [g, map, relief, gn, arm] = await Promise.all([parseModel(glove), parseTexture(mapB, true), parseTexture(reliefB, false), parseModel(near), parseModel(armImg)]), mesh = plain(g), close = plain(gn);
  const library = new Library(JSON.parse(new TextDecoder().decode(moves_))); kit = { mesh: phone ? mesh : close, library }; await make(first, who); boxer = dressed[first.id]; scene.add(boxer.root);
  const mine = gloveLeather(close.geometry, { base: 0x9c835c, cuff: 0x3b2315, pipe: 0x2c1a10, strap: 0x33200f, wear: 1 }); hands = new Hands(cam, close, mine, arm, map, relief, library); cinema.furnish(Object.fromEntries(place)); cinema.lighten(level); scene.environment = envMap(renderer, scene, [boxer.root, cam]); scene.environmentIntensity = .75;
  cinema.film.beamMap = (t) => { cinema.beam.map = t ?? cinema.film.texture; }; replay = new Replay(renderer, scene, boxer, hands, cinema.film); renderer.compile(scene, cam);
  $('noCam').disabled = false;
}
// Κάθε αντίπαλος έχει δικά του αρχεία. Ο πρώτος έρχεται με το παιχνίδι, οι άλλοι όσο διαβάζεις την αρχική.
const foeBytes = (f, on) => Promise.all(filesOf(f).map((x) => fetchBytes(x, on)));
async function make(f, bytes) { const [m, s, r] = bytes, [model, map, relief] = await Promise.all([parseModel(m), parseTexture(s, true), parseTexture(r, false)]); dressed[f.id] = dress(f, model, kit.mesh, kit.library, map, relief); return dressed[f.id]; }
// Τα αρχεία κατεβαίνουν νωρίς, το στήσιμο γίνεται μόνο όταν τον διαλέξεις: σε αδύναμη κάρτα παγώνει την εικόνα.
const stored = {}; const early = (f) => (stored[f.id] ??= foeBytes(f).catch((e) => { delete stored[f.id]; throw e; }));
const coming = {}; const fetchFoe = (f) => dressed[f.id] ? Promise.resolve(dressed[f.id]) : (coming[f.id] ??= early(f).then((b) => make(f, b)).then(async (b) => { b.root.visible = true; delete stored[f.id]; scene.add(b.root); b.root.position.z = -40; await renderer.compileAsync(b.root, cam, scene).catch(() => {}); if (boxer !== b) scene.remove(b.root); b.root.position.z = 0; return b; }).catch((e) => { delete coming[f.id]; throw e; }));
let picking = 0;
async function pickFoe(f, quiet) {
  foe = f; const n = ++picking; store.set('foe', f.id); paintFoes(); if (quiet) return; if (boxer?.foe === f) return; const say_ = (t) => { $('foeBio').textContent = t; }; if (!dressed[f.id]) { say_('Έρχεται…'); await new Promise((r) => setTimeout(r, 60)); if (n !== picking) return; }
  let b; try { b = await fetchFoe(f); } catch (e) { console.warn(e); if (n === picking) { foe = boxer.foe; paintFoes(); say_('Δεν κατέβηκε. Έλεγξε τη σύνδεση και ξαναδιάλεξε.'); } return; }
  if (n !== picking) return; scene.remove(boxer.root); boxer = b; scene.add(b.root); replay.use(b); resetBoxer(); paintFoes();
}
const beaten = () => (store.get('beaten') ?? '').split(',').filter((x) => FOES.some((f) => f.id === x));
function paintFoes() { const won = beaten(); $('foes').innerHTML = FOES.map((f) => `<button role="radio" data-foe="${f.id}" aria-checked="${f === foe}">${f.name}${won.includes(f.id) ? '<small>νικήθηκε</small>' : ''}</button>`).join(''); $('foeBio').textContent = `${foe.full}, ${foe.nick}. ${foe.bio}`; $('foeName').textContent = foe.name; }
$('foes').onclick = (e) => { const b = e.target.closest('[data-foe]'); if (b && kit) pickFoe(FOES.find((f) => f.id === b.dataset.foe)); };
let trackReady;
async function loadTrack() {
  const [wasm, model] = await Promise.all([fetchBytes('vendor/vision_wasm_module_internal.wasm', count('track')), fetchBytes('models/pose_landmarker_lite.task', count('track'))]);
  got.track = TOTAL.track; showLoad(); $('loadText').textContent = 'Στήνει τη μηχανή…'; await tracker.load(BASE, wasm, model, new URLSearchParams(location.search).get('on') ?? 'GPU'); weakCard();
}
const coreReady = Promise.resolve().then(loadCore).catch((e) => { console.error(e); $('loadText').textContent = 'Κάτι δεν κατέβηκε. Έλεγξε τη σύνδεση και άνοιξε ξανά τη σελίδα.'; throw e; });
trackReady = coreReady.then(loadTrack).then(() => { (async () => { for (const f of FOES) if (!dressed[f.id]) await early(f); })().catch((e) => console.warn(e)); $('withCam').disabled = false; $('loadText').textContent = ''; }, (e) => { console.warn(e); if (boxer) $('loadText').textContent = 'Η αναγνώριση κινήσεων δεν ξεκίνησε σε αυτή τη συσκευή. Μπορείς να παίξεις χωρίς κάμερα.'; });

// Σε φορητό με δύο κάρτες γραφικών ο Chrome παίρνει συνήθως την αδύναμη, και μόνο ο χρήστης μπορεί να το αλλάξει.
function weakCard() {
  const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); tracker.stats.card = n.replace(/^ANGLE \(\w+, /, '').replace(/ \(0x.*| Direct3D.*/, '');
  $('card').hidden = !(/Windows/.test(navigator.userAgent) && /Intel/.test(n) && !/Arc/.test(n));
}

// ---------- Κατάσταση ----------
let fight = null, mode = 'menu', input = 'keys', step = null, look = { x: 0, y: 0 }, kick = { x: 0, y: 0, r: 0, z: 0 }, daze = 0, flash = 0, stop = 0, burn = 0, subFor = 0, saidAt = {}, log = [], lagLog = [], lostAt = 0;
const say = (t, hold = 2.2) => { $('sub').textContent = gender(t, foe.f); subFor = hold; };
const remark = (k, hold) => { const now = performance.now(); if (subFor > 1.2 || now - (saidAt[k] ?? -9e9) < 7000) return; saidAt[k] = now; say(any(SAY[k]), hold); };

function me() {
  if (input !== 'cam') return manual.state;
  return { guard: moves.tracked ? moves.guard : 0, tight: moves.tracked ? moves.tight ?? 0 : 0, slip: moves.slip, duck: moves.duck, head: { x: clamp(moves.head.x + moves.head.vx * .04, -1.6, 1.6), y: clamp(moves.head.y + moves.head.vy * .04, -1.8, .5) } };
}
const spot = (zone, side) => { const p = boxer.head.clone(); if (zone === 'body') { p.y -= .34; p.z += .06; } else p.z += .10; p.x += side === 'L' ? -.03 : .03; return boxer.root.localToWorld(p); };

// Η γροθιά του παίκτη, απ' όπου κι αν ήρθε. Το γάντι φεύγει αμέσως, το χτύπημα κρίνεται στην επαφή.
function playerPunch(u, seenAt = performance.now()) {
  if (!boxer) return; u.kind ??= u.side === 'L' ? 'jab' : 'cross';
  const T = FIGHT.contact[u.kind]; hands.punch(u, spot(u.zone, u.side), T); sound.whoosh(.16 + .22 * u.power, u.side === 'L' ? -.4 : .4, .15); lagLog.push(performance.now() - seenAt);
  if (fight?.phase === 'round') { fight.punch(u); if (fight.p.breath < 8) remark('breath'); }
  if (mode === 'setup' && step) setTimeout(() => stepPunch(u), 170); else setTimeout(() => call(u), input === 'cam' ? 110 : 0);
}
// Η αναγνώριση άλλαξε γνώμη όσο ταξίδευε το χέρι: το γάντι στρίβει στη σωστή τροχιά.
function rekind(u) { if (hands && boxer) hands.rekind(u.side, spot(u.zone, u.side), FIGHT.contact[u.kind]); }
let calledAt = 0; const call = (u) => { const c = $('called'); c.textContent = punchName(u).replace(/^./, (x) => x.toUpperCase()); c.classList.add('on'); clearTimeout(calledAt); calledAt = setTimeout(() => c.classList.remove('on'), 550); };
const manual = new Manual($('touch'), $('defend'), playerPunch);

tracker.onPose = (p, t, now) => {
  moves.aspect = tracker.aspect; if (p) { log.push({ t: Math.round(t * 1000), p: Array.from(p, (x) => +x.toFixed(3)) }); if (log.length > 3600) log.shift(); }
  for (const e of moves.update(p, t)) {
    if (e.type === 'punch') playerPunch(e.punch, now); else if (e.type === 'kind') rekind(e.punch); else if (mode === 'setup') stepMove(e);
    if (e.type === 'lost') lostAt = now; if (e.type === 'found') { lostAt = 0; if ($('sub').textContent === SAY.lost) subFor = 0; }
  }
  if (mode === 'setup') drawBones(p);
};

// ---------- Πρόβα ----------
let doubt = null, samples = [], tops = [], done = 0;
function setStep(i) {
  step = STEPS[i]; done = 0; doubt = null; if (!step) return startFight(); if (step.id === 'left') moves.learning = true; if (step.id === 'hook') { moves.learnHead(tops); moves.learning = false; } if (step.id === 'guard') moves.personalise(samples); $('heard').textContent = '';
  $('stepTitle').textContent = step.title; $('stepText').textContent = gender(step.text, foe.f); pips(); drill = step.drill ? { wait: 2.2, fails: 0 } : null;
}
// Στην πρόβα της άμυνας ρίχνει αργά και αληθινά. Κρίνεται η στιγμή που φτάνει η γροθιά, όπως στον αγώνα.
let drill = null; const SLOW = { wind: 1.0, hit: .2, back: .5 };
function rehearse(dt) {
  if (mode !== 'setup' || !drill || done >= step.need) return; const d = drill, m = me();
  if (d.at === undefined) { d.wait -= dt; if (d.wait > 0 || !moves.tracked) return; d.n = (d.n ?? 0) + 1; const kind = step.drill === 'duck' ? 'hook' : d.n % 2 ? 'jab' : 'cross', side = kind === 'jab' || (kind === 'hook' && d.n % 2) ? 'L' : 'R'; aimed(boxer.throw(kind, side, 'head', 1, SLOW)); d.at = 0; d.gap = 9; return; }
  d.at += dt; if (d.at > .6) d.gap = Math.min(d.gap, moves.gap ?? 9); if (d.at < SLOW.wind + SLOW.hit + .05) return; d.at = undefined; d.wait = 1.1;
  const ok = step.drill === 'guard' ? m.tight > .5 : step.drill === 'slip' ? m.slip !== 0 : m.duck; if (ok) { if (step.drill === 'guard') sound.play('block', .7); else sound.whoosh(.5, 0, .2); if (step.drill === 'guard') hands.knock(.4); $('heard').textContent = step.drill === 'guard' ? 'Δεν πέρασε τίποτα.' : 'Πέρασε δίπλα σου.'; d.fails = 0; return advance(); }
  d.fails++; sound.play('block', .6); kick.z += .03; $('heard').textContent = { guard: 'Πιο κοντά στο πρόσωπο, και τα δύο χέρια.', slip: 'Γείρε περισσότερο, με όλο τον κορμό.', duck: 'Πιο χαμηλά, λύγισε τα γόνατα.' }[step.drill];
  if (step.drill === 'guard' && d.fails > 1 && d.gap < .75) moves.tightAt = clamp(d.gap + .08, .48, .78); // αν εκεί φτάνουν τα χέρια σου, εκεί είναι η άμυνά σου
}
const aimed = (b) => { const k = boxer.root.scale.x; b.aim = { x: cam.position.x / k, y: cam.position.y / k, z: cam.position.z / k }; };
const pips = () => { $('pips').innerHTML = Array.from({ length: step.need }, (_, i) => `<b class="${i < done ? 'on' : ''}"></b>`).join(''); };
function advance() { done++; pips(); sound.tick(); if (done >= step.need) { const s = step; setTimeout(() => step === s && setStep(STEPS.indexOf(s) + 1), 450); } }
// Στην πρόβα ξέρει τι σου ζήτησε, άρα κάθε γροθιά είναι και μάθημα: λέει τι κατάλαβε, και μαθαίνει πώς τη ρίχνεις εσύ.
function stepPunch(u) {
  if (!step?.family || done >= step.need) return; const right = step.id === 'left' ? 'L' : step.id === 'right' ? 'R' : null; if (right && u.side !== right) { $('heard').textContent = `Αυτό ήταν με το ${u.side === 'L' ? 'αριστερό' : 'δεξί'}.`; return; }
  const ok = !u.family || u.family === step.family;
  if (!ok && !doubt) { doubt = u; $('heard').textContent = `Μου φάνηκε ${FAMILY[u.family]}. Ρίξε άλλη μία να σιγουρευτώ.`; return; } // μία φορά μπορεί να ήταν τυχαίο, δύο είναι το στυλ σου
  if (!ok) samples.push({ family: step.family, seen: doubt.seen ?? [] }); samples.push({ family: step.family, seen: u.seen ?? [] }); doubt = null; if (step.family === 'straight' && u.top !== undefined) tops.push(u.top); if (!ok) moves.personalise(samples);
  $('heard').textContent = ok ? `Το είδα: ${FAMILY[step.family]}.` : `Εντάξει, το έμαθα: έτσι ρίχνεις εσύ ${step.family === 'straight' ? 'την' : 'το'} ${FAMILY[step.family]}.`;
  boxer.hit({ kind: u.kind, zone: 'head', x: u.side === 'R' ? 1 : -1, power: .4, blocked: false }); boxer.face.hit(.2, 'head', u.side, true); sound.play('block', .7); advance();
}
function stepMove(e) { if (!step || done >= step.need) return; if (step.id === 'stand' && e.type === 'ready') advance(); }
function drawBones(p) {
  const c = $('bones'), v = $('cam'), g = c.getContext('2d'); if (v.videoWidth && c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; $('setup').style.setProperty('--ar', v.videoWidth / v.videoHeight); }
  g.clearRect(0, 0, c.width, c.height); if (!p) return; const P = (i) => [p[i * 7] * c.width, p[i * 7 + 1] * c.height]; g.strokeStyle = '#ffe2b0'; g.lineWidth = c.width / 110; g.lineCap = 'round';
  for (const l of [[11, 12], [11, 13, 15], [12, 14, 16], [11, 23, 24, 12]]) { g.beginPath(); l.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](...P(i))); g.stroke(); } g.fillStyle = '#a8452c'; for (const i of [15, 16]) { g.beginPath(); g.arc(...P(i), c.width / 38, 0, 7); g.fill(); }
}

// ---------- Ροή ----------
let wake; const keepAwake = async () => { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* προαιρετικό */ } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode !== 'menu') keepAwake(); });
$('withCam').onclick = async () => {
  sound.start(); $('withCam').disabled = true; $('loadText').textContent = 'Ανοίγει η κάμερα…';
  try { await tracker.open($('cam')); } catch (e) { console.warn(e); $('loadText').textContent = CAMERA_ERROR[e.name] ?? CAMERA_ERROR.other; $('withCam').disabled = false; return; }
  $('withCam').disabled = false; $('loadText').textContent = ''; input = 'cam'; document.body.dataset.input = 'cam'; moves.reset(); moves.net = null; moves.reset(); samples = []; tops = []; moves.tightAt = undefined; mode = 'setup'; screen_('setup'); setStep(0); keepAwake();
};
$('noCam').onclick = () => { sound.start(); input = phone ? 'touch' : 'keys'; document.body.dataset.input = input; mode = 'keys'; screen_('keys'); };
$('ready').onclick = () => { keepAwake(); startFight(); };
$('skip').onclick = () => { if (tops.length) moves.learnHead(tops); moves.personalise(samples); moves.learning = false; startFight(); };
$('again').onclick = () => startFight();
$('home').onclick = () => { if (tracker.running) tracker.close(); fight = null; mode = 'menu'; manual.active = false; cinema.film.show('blank'); replay.reset(); resetBoxer(); screen_('menu'); };
function resetBoxer() { boxer.relax(); boxer.low = 0; for (const k of ['uHitL', 'uHitR', 'uBody']) boxer.look[k].value = 0; boxer.fatigue = 0; boxer.sway = 1; for (const k in boxer.s) { const s = boxer.s[k]; s.to = s.x = s.v = 0; } }
function startFight() { replay.reset(); step = drill = null; resetBoxer(); fight = new Fight({ foe }); bars(true); mode = 'fight'; manual.active = input !== 'cam'; daze = burn = 0; screen_('fight'); fight.begin(); }

function onEvent(e) {
  const f = fight;
  if (e.type === 'phase') {
    $('reelName').textContent = REEL[e.round] ?? '';
    if (e.name === 'countdown') { replay.stop(); cinema.film.show('leader', '3'); say(foe.begin[e.round - 1], 3); if (e.round === 1) setTimeout(() => fight === f && f.phase === 'countdown' && say(foe.tip, 3.2), 1600); boxer.s.cover.to = 0; }
    if (e.name === 'round') { cinema.film.show('blank'); sound.bell(1); }
    if (e.name === 'rest') { cinema.film.show('card', 'ΔΙΑΛΕΙΜΜΑ'); setTimeout(() => fight?.phase === 'rest' && replay.play(), 2600); sound.bell(2); say(SAY.rest, 4); }
    if (e.name === 'over') finish();
  } else if (e.type === 'throw') { const s = e.strike; aimed(boxer.throw(s.kind, s.side, s.zone, 1, s.T)); if ($('hints').checked) { const left = s.side === 'R', c = s.kind === 'hook' && s.zone !== 'body' ? CUE.hook : CUE.straight[left ? 0 : 1]; cue(c, c === CUE.hook ? 'mid' : left ? 'left' : 'right', 4); cue.strike = s; } }
  else if (e.type === 'interrupt') boxer.relax(.22);
  else if (e.type === 'stun') { boxer.stagger(); say(SAY.stun[0], 1.6); boxer.low = 1; setTimeout(() => (boxer.low = 0), 1100); }
  else if (e.type === 'hit' && e.by === 'player') {
    const { u, x, power } = e;
    if (e.result === 'miss') { boxer.evade(u.side === 'L' ? 1 : -1); remark('miss', 1.3); return; }
    const blocked = e.result === 'blocked'; hands.impact(u.side, blocked); boxer.hit({ kind: u.kind, zone: u.zone, x, power, blocked }); boxer.face.hit(power, u.zone, u.side, blocked); if (blocked) boxer.s.cover.v += 14;
    sound.play(blocked ? 'block' : u.zone, .45 + power * .75, u.side === 'L' ? -.15 : .15, blocked ? 1 : 1.08 - power * .16); if (!blocked) replay.mark(e.dmg, u.side); if (!blocked && power > .3) { stop = .03 + power * .045; kick.z -= .02 * power; }
    if (blocked) remark('blocked', 1.3); else if (e.open) remark('open'); else if (u.zone === 'body') remark('body'); else if (power > .6) remark('strong');
  } else if (e.type === 'hit') {
    const s = e.s, d = s.side === 'L' ? 1 : -1; // το αριστερό του χέρι έρχεται από τα δεξιά σου
    if (e.result === 'miss') { sound.whoosh(.5, d * .6, .2); remark('dodge'); cue(CUE.now, 'mid now', .55); return; }
    if (e.result === 'perfect') { sound.play('block', 1, d * .3, .9); hands.knock(.5); kick.z += .02; remark('perfect', 1.4); cue(CUE.now, 'mid now', .5); return; }
    if (e.result === 'blocked') { sound.play('block', .8, d * .3); hands.knock(.7); kick.z += .03; remark('guard', 1.2); return; }
    sound.play(s.zone, 1, d * .3, .92); flash = 1; daze = Math.min(1, daze + e.dmg / 26); hands.knock(1);
    const k = e.dmg / 12; if (s.kind === 'hook') { kick.r += d * .16 * k; kick.x += -d * .07 * k; } else if (s.kind === 'upper') kick.y += .13 * k; else { kick.y += .06 * k; kick.z += .07 * k; } navigator.vibrate?.(40); remark('hurt');
  } else if (e.type === 'down') { cinema.film.show('blank'); if (e.who === 'rival') { boxer.fall(); sound.play('body', .7, 0, .7); } else { daze = 1; say(e.final ? '' : SAY.riseHint, 9); } }
  else if (e.type === 'count') { cinema.film.show('card', String(e.n)); sound.tick(); if (e.who === 'rival' && e.n === 4 && f.r.downs < 3) boxer.rise(); if (e.who === 'player' && !(f.p.downs >= 2)) say(SAY.riseHint, 1.4); }
  else if (e.type === 'up') { cinema.film.show('blank'); if (e.who === 'rival') { if (boxer.motion.clip.type === 'fall') boxer.rise(); say(SAY.rivalUp); } else say(SAY.playerUp); }
}
const cue = (t, where, hold) => { const c = $('cue'); if (!$('hints').checked) return; c.textContent = t; c.className = where + ' on'; cue.strike = null; clearTimeout(cue.at); cue.at = setTimeout(() => c.classList.remove('on'), hold * 1000); };
// Η ζωή σε καρέ φιλμ. Ένα καρέ που αδειάζει, καίγεται.
for (const x of document.querySelectorAll('.life .film')) x.innerHTML = '<i></i>'.repeat(10);
const shown = {}; function bars(fresh) {
  for (const [id, v] of [['mine', fight.p.hp / FIGHT.player.hp], ['his', fight.r.hp / foe.hp]]) { const k = Math.round(v * 200) / 200; if (!fresh && shown[id] === k) continue; shown[id] = k; const el = $(id); el.classList.toggle('low', k < .3); [...el.querySelector('.film').children].forEach((c, i) => { const q = clamp(k * 10 - i); if (fresh) c.className = ''; else if (q === 0 && c.q > 0) { c.className = ''; void c.offsetWidth; c.className = 'burn'; } c.q = q; c.style.setProperty('--k', q); }); }
  const a = Math.round(fight.p.breath / 2) / 50; if (shown.air !== a) { shown.air = a; $('mine').querySelector('.air i').style.setProperty('--k', a); }
}
function finish() {
  const f = fight, win = f.winner === 'player', a = VERDICT[(win ? 'win' : 'lose') + (f.ko ? 'Ko' : '')]; if (win) store.set('beaten', [...new Set([...beaten(), foe.id])].join(',')); const left = FOES.filter((q) => !beaten().includes(q.id)), b = win ? foe.win + (left.length ? '' : ' ' + ALL_DONE) : foe.lose, nextFoe = win && left[0]; paintFoes(); $('next').hidden = !nextFoe; $('again').className = nextFoe ? 'plain' : 'main'; if (nextFoe) { $('next').firstChild.textContent = `Επόμενος αγώνας: ${nextFoe.name}`; early(nextFoe).catch(() => {}); $('next').onclick = async () => { $('next').disabled = true; $('next').firstChild.textContent = 'Έρχεται…'; await new Promise((r) => setTimeout(r, 60)); await pickFoe(nextFoe); $('next').disabled = false; if (boxer.foe === nextFoe) startFight(); }; } sound.bell(3); cinema.film.show('card', 'ΤΕΛΟΣ'); setTimeout(() => mode === 'over' && replay.play(), 3200); manual.active = false; mode = 'over';  
  $('verdict').textContent = a; $('verdictText').textContent = b; const pct = f.p.thrown ? Math.round(100 * f.p.landed / f.p.thrown) : 0;
  $('credits').innerHTML = [`Γροθιές που βρήκαν: <b>${f.p.landed} από ${f.p.thrown}</b> (${pct}%)`, `Αποφυγές: <b>${f.p.dodged}</b>, στα γάντια: <b>${f.p.blocked}</b>, τέλεια κλεισίματα: <b>${f.p.perfect}</b>`, f.best ? `Η καλύτερη: <b>${punchName(f.best)}</b>` : ''].filter(Boolean).map((x) => `<li>${x}</li>`).join('');
  setTimeout(() => mode === 'over' && screen_('over'), 1800);
}

// ---------- Κάθε καρέ ----------
let last = performance.now(), dot = 0; const gaze = { x: 0, y: 1.5 }; // το βλέμμα σου τον ακολουθεί με μικρή καθυστέρηση
function frame(now) {
  requestAnimationFrame(frame); if (now - last < 1000 / cap - 1.5) return; const real = Math.min(.1, Math.max(.001, (now - last) / 1000)); last = now; watchSpeed(real); tick(real);
}
function tick(real) {
  let dt = Math.min(real, .05); if (stop > 0) { stop -= dt; dt *= .12; }
  const m = me();
  if (fight && mode !== 'menu') {
    if (input === 'cam' && lostAt && performance.now() - lostAt > 700 && fight.phase === 'round') { say(SAY.lost, .3); } // το ρολόι περιμένει όσο λείπεις
    else for (const e of fight.update(dt, m)) onEvent(e);
    bars(); if (cue.strike && (fight.r.strike !== cue.strike || cue.strike.phase === 'back')) { cue.strike = null; $('cue').classList.remove('on'); } const c = fight, t = Math.max(0, Math.ceil(c.phase === 'round' || c.phase === 'rest' ? c.t : c.phase === 'count' ? c.left : FIGHT.round)); $('clock').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    if (c.phase === 'countdown') { const n = String(Math.max(1, Math.ceil(c.t))); if (cinema.film.text !== n) { cinema.film.show('leader', n); sound.tick(); } }
    if (boxer) { boxer.fatigue = c.rivalTired; boxer.s.cover.to = c.r.cover > 0 && !boxer.strike ? 1 : 0; boxer.look.uSweat.value = .25 + .75 * clamp(c.progress * .8 + c.rivalTired * .5); }
    burn += ((c.phase === 'count' && c.who === 'player' ? 1 : (1 - c.p.hp / FIGHT.player.hp) ** 1.5 * .8) - burn) * Math.min(1, dt * 4);
    if (tracker.running && tracker.stats.light < .13 && c.phase === 'countdown') say(SAY.dim, .4);
  } else burn += -burn * dt * 3;
  rehearse(dt);
  if (subFor > 0 && (subFor -= real) <= 0) $('sub').textContent = '';

  // Κάμερα: τα μάτια σου
  const track = input === 'cam' && moves.tracked ? { L: moves.handAt('L'), R: moves.handAt('R') } : null, menu = mode === 'menu' || mode === 'keys', down = fight?.phase === 'count' && fight.who === 'player' ? 1 : 0;
  const k = 1 - Math.exp(-real * (input === 'cam' ? 40 : 15)); look.x += (m.head.x - look.x) * k; look.y += (m.head.y - look.y) * k; look.d = (look.d ?? 0) + (down - (look.d ?? 0)) * Math.min(1, dt * 5);
  for (const q in kick) kick[q] *= Math.exp(-dt * 7); daze = Math.max(0, daze - dt * .55); flash *= Math.exp(-dt * 14); dot += dt;
  const sway = Math.sin(dot * 1.5) * .006; cam.position.set(EYE.x - look.x * .27 + kick.x + sway, EYE.y + look.y * .30 + kick.y * .4 + Math.sin(dot * 4.6) * .004 - look.d * .75, EYE.z + kick.z - (hands?.body.z ?? 0) + look.d * .2 + (menu ? .55 : 0));
  const tx = (gaze.x += ((boxer?.head.x ?? 0) * .55 - gaze.x) * Math.min(1, dt * 5)), ty = (gaze.y += (1.52 + ((boxer?.head.y ?? 1.44) - 1.44) * (.5 + .22 * (boxer?.floor ?? 0)) - gaze.y) * Math.min(1, dt * 5)) + (menu ? -.12 : 0) + look.d * .1; cam.rotation.set(Math.atan2(ty - cam.position.y, cam.position.z) * .75 + kick.y + (menu ? (innerWidth > innerHeight ? .02 : -.30) : 0), Math.atan2(cam.position.x - tx, cam.position.z) * .72 + kick.x * .6 + (hands?.body.y ?? 0) + (menu && innerWidth > innerHeight ? .30 : 0), look.x * .13 + kick.r + (hands?.body.r ?? 0) + daze * .02 * Math.sin(dot * 2.4));
  cam.updateMatrixWorld();
  if (boxer) {
    boxer.update(dt); const eye = cam.position.clone().sub(boxer.root.localToWorld(boxer.head.clone())).applyQuaternion(boxer.headTurn.clone().invert()).normalize(), f = fight;
    boxer.face.update(dt, { x: eye.x * .8, y: eye.y * .8 }, { strike: boxer.strike, tired: boxer.fatigue, dazed: boxer.low > 0, down: boxer.floor ?? 0, time: f?.progress ?? 0 });
    hands.update(real, track, m.guard, (fight?.p.breath ?? 100) / 100); hands.visible(!menu);
  }
  cinema.flicker = daze * .5; cinema.update(dt); sound.daze(clamp(daze * .8 + (down ? .5 : 0)));
  const u = picture.m.uniforms; u.burn.value = burn; u.flash.value = flash; u.daze.value = clamp(daze); draw(real);
}
const draw = (dt = 0) => { if (fight?.phase === 'round' && replay) replay.record(); replay?.draw(dt); window.__game?.camHook?.(); picture.render(scene, cam, dt); };
requestAnimationFrame(frame);

// ---------- Ρυθμίσεις ----------
$('gear').onclick = () => { const p = $('panel'); p.hidden = !p.hidden; $('gear').setAttribute('aria-expanded', !p.hidden); };
const setSense = (v) => { moves.sense = v; $('sense').value = v; $('senseOut').textContent = v > 1.05 ? 'υψηλή' : v < .95 ? 'χαμηλή' : 'κανονική'; }; setSense(clamp(+(store.get('sense') ?? 1) || 1, .6, 1.6));
$('sense').oninput = (e) => { setSense(+e.target.value); store.set('sense', e.target.value); };
$('hints').checked = store.get('hints') !== '0'; $('hints').onchange = (e) => { store.set('hints', e.target.checked ? '1' : '0'); if (!e.target.checked) $('cue').classList.remove('on'); };
$('meter').onchange = (e) => { for (const i of ['stats', 'save', 'saveNote']) $(i).hidden = !e.target.checked; };
setInterval(() => {
  if ($('stats').hidden || $('panel').hidden) return; const s = tracker.stats, h = moves.hands;
  $('stats').textContent = [s.card ? `Κάρτα γραφικών: ${s.card}` : '', `Εικόνα: ${fpsAvg.toFixed(0)} καρέ, ποιότητα ${QUALITY.steps.length - level} από ${QUALITY.steps.length}`, tracker.running ? `Κάμερα: ${s.fps.toFixed(0)} καρέ, αναγνώριση ${(s.pure ?? 0).toFixed(0)} ms (${s.on})` : 'Κάμερα: κλειστή', s.delay !== null ? `Από το καρέ της κάμερας ως τη θέση των χεριών: ${s.delay.toFixed(0)} ms` : '', tracker.running ? `Φως: ${((s.light ?? 0) * 100).toFixed(0)}%, ταχύτητα χεριών ${h.L.speed.toFixed(1)} / ${h.R.speed.toFixed(1)}` : '', s.error ? `Σφάλμα: ${s.error}` : ''].filter(Boolean).join('\n');
}, 250);
$('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ aspect: tracker.aspect, headTop: moves.headTop, frames: log })], { type: 'application/json' })); a.download = 'kiniseis.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// Για τις δοκιμές (tools/)
window.__game = { draw, THREE, scene, cam, cinema, moves, tracker, tick, renderer, say, get boxer() { return boxer; }, get hands() { return hands; }, get replay() { return replay; }, get fight() { return fight; }, set fight(f) { fight = f; }, startFight, jump: (i) => setStep(i), pickFoe, fetchFoe, FOES, playerPunch, get level() { return level; }, get fps() { return fpsAvg; }, lagLog, coreReady, trackReady, set input(v) { input = v; }, set mode(v) { mode = v; } };
