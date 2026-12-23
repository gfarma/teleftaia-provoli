// Οι κανόνες του αγώνα. Χωρίς εικόνα και ήχο: παίρνει κινήσεις, βγάζει γεγονότα.
import { FIGHT, STRIKES } from '../tuning.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Fight {
  constructor({ rng = Math.random, tune = FIGHT, practice = false, foe = {} } = {}) {
    this.foe = { hp: tune.rival.hp, regen: tune.rival.regen, hit: 1, think: tune.think, quick: 1, guard: tune.guardChance, slip: tune.slipChance, counter: 0, style: { jab: 3, cross: 2, hook: 2, upper: 1, two: 2 }, ...foe }; this.T = tune = { ...tune, rival: { hp: this.foe.hp, regen: this.foe.regen } }; this.rng = rng; this.practice = practice; this.events = [];
    this.p = { hp: tune.player.hp, breath: tune.player.breath, downs: 0, landed: 0, thrown: 0, dodged: 0, blocked: 0, perfect: 0, damage: 0, tookLast: 0 };
    this.r = { hp: tune.rival.hp, downs: 0, landed: 0, damage: 0, hurt: 0, openT: 0, strike: null, wait: 2, cover: 0, stunT: 0, combo: [] };
    this.round = 0; this.phase = 'idle'; this.t = 0; this.best = null; this.pending = []; this.habit = { headL: 1, headR: 1, body: 1 }; this.getUp = 0;
  }
  #emit(type, o = {}) { this.events.push({ type, ...o }); }
  #phase(n, t) { this.phase = n; this.t = t; this.#emit('phase', { name: n, round: this.round }); }
  begin() { this.round = 1; this.#phase('countdown', this.T.countdown); }

  // Όλος ο αγώνας, από 0 (αρχή) έως 1 (τέλος).
  get progress() { return clamp((this.round - 1 + (this.phase === 'round' ? 1 - this.t / this.T.round : 0)) / this.T.rounds, 0, 1); }
  get rivalTired() { return clamp(1 - this.r.hp / this.T.rival.hp, 0, 1); }

  // Η γροθιά του παίκτη ξεκίνησε. Το είδος της μπορεί να ξεκαθαρίσει ως την επαφή, γι' αυτό κρατιέται η αναφορά.
  punch(u) {
    if (this.phase !== 'round') return false;
    this.p.thrown++;
    const cost = this.T.breathCost[u.kind], tired = this.p.breath < cost;
    this.p.breath = Math.max(0, this.p.breath - cost);
    this.pending.push({ u, t: this.T.contact[u.kind], tired });
    return true;
  }

  #land({ u, tired }) {
    const T = this.T, r = this.r, body = u.zone === 'body', x = u.side === 'R' ? 1 : -1;
    const key = body ? 'body' : 'head' + u.side; this.habit[key] = Math.min(6, this.habit[key] + 1);
    for (const k in this.habit) if (k !== key) this.habit[k] = Math.max(1, this.habit[k] - 0.35);
    const open = r.openT > 0 || r.stunT > 0 || r.strike?.phase === 'hit', busy = !!r.strike && !open;
    const seen = this.habit[key] / 6, late = 0.6 + 0.4 * this.progress;
    let result = 'clean';
    if (!open && !this.practice) {
      const roll = this.rng(), guard = (busy ? 0.15 : this.foe.guard) * (0.6 + seen) * late, slip = busy ? 0 : this.foe.slip * (0.5 + seen) * late * (body ? 0.3 : 1) * (1 - this.rivalTired * 0.7);
      result = roll < slip ? 'miss' : roll < slip + guard + (r.cover > 0 && !body ? 0.45 : 0) ? 'blocked' : 'clean';
    }
    if (result === 'miss') { this.#emit('hit', { by: 'player', result, u, x, power: 0, dmg: 0 }); r.wait = Math.min(r.wait, 0.25); if (this.rng() < this.foe.counter) r.combo = ['hook']; return; } // αστόχησες: κάποιοι απαντούν αμέσως
    let dmg = T.damage[u.kind] * (0.55 + 0.75 * u.power) * (body ? T.bodyScale : 1);
    if (open) dmg *= T.openBonus; if (result === 'blocked') dmg *= T.guardScale; if (tired) dmg *= T.tiredScale;
    if (this.practice) dmg = 0;
    r.hp = Math.max(0, r.hp - dmg); this.p.damage += dmg; r.hurt += dmg;
    if (result === 'clean') this.p.landed++;
    const power = clamp(dmg / 20, 0.12, 1);
    if (!this.best || dmg > this.best.dmg) this.best = { dmg, kind: u.kind, side: u.side, zone: u.zone, round: this.round };
    this.#emit('hit', { by: 'player', result, u, x, power: this.practice ? 0.4 + 0.5 * u.power : power, dmg, open });
    if (result === 'clean' && r.strike?.phase === 'wind' && power > 0.45) { r.strike = null; this.#emit('interrupt'); r.wait = 0.5; }
    if (result === 'clean' && r.hurt > T.stun && r.stunT <= 0) { r.stunT = 1.1; r.hurt = 0; r.strike = null; this.#emit('stun'); }
    if (r.hp <= 0) this.#down('rival');
  }

  #down(who) {
    const me = who === 'rival' ? this.r : this.p; me.downs++; this.r.strike = null; this.pending = []; this.getUp = 0;
    this.left = this.t; this.who = who; this.#phase('count', 10); this.n = 0; this.#emit('down', { who, final: me.downs >= (who === 'rival' ? 3 : 2) });
  }

  #attack() {
    const r = this.r, late = this.progress, bold = 0.25 + late * 0.35;
    if (!r.combo.length) {
      const w = Object.entries(this.foe.style); let k = this.rng() * w.reduce((s, [, v]) => s + v, 0); const name = (w.find(([, v]) => (k -= v) < 0) ?? w[0])[0], pick = name === 'two' ? ['jab', 'cross'] : [name];
      if (this.rng() < bold && pick.length < 3) pick.push(this.rng() < 0.5 ? 'hook' : 'cross');
      r.combo = pick;
    }
    const kind = r.combo.shift(), side = kind === 'jab' ? 'L' : kind === 'cross' ? 'R' : this.rng() < 0.5 ? 'L' : 'R';
    const zone = kind !== 'upper' && this.rng() < 0.2 ? 'body' : 'head', T = STRIKES[kind], quick = (1 - 0.22 * late + 0.25 * this.rivalTired) * this.foe.quick;
    r.strike = { kind, side, zone, t: 0, phase: 'wind', T: { wind: T.wind * quick, hit: T.hit, back: T.back }, done: false };
    this.#emit('throw', { strike: r.strike });
  }

  // Στιγμή επαφής της δικής του γροθιάς. me: { guard, slip, duck }
  #receive(s, me) {
    const slipped = me.slip !== 0, T = this.T;
    // Το κροσέ έρχεται από το πλάι, άρα το γλιτώνεις σκύβοντας. Το άπερκατ από κάτω, άρα γέρνοντας. Οι ευθείες και με τα δύο.
    const away = s.zone === 'body' ? slipped : s.kind === 'hook' ? me.duck : s.kind === 'upper' ? slipped : slipped || me.duck;
    if (away) { this.p.dodged++; this.p.tookLast = 0; this.r.openT = T.open + 0.25; this.#emit('hit', { by: 'rival', result: 'miss', s }); return; }
    // Γάντια απλά ψηλά κόβουν ένα μέρος. Κολλημένα στο πρόσωπο τη στιγμή της γροθιάς τη σταματούν και τον ανοίγουν.
    const tight = me.tight ?? me.guard, blocked = me.guard > 0.5, perfect = tight > 0.5 && !(s.zone === 'body' && !me.duck); if (perfect) { this.p.perfect++; this.r.openT = T.open + 0.1; }
    const dmg = T.rivalDamage[s.kind] * (0.85 + 0.3 * this.rng()) * (1 - 0.35 * this.rivalTired) * this.foe.hit * (perfect ? T.perfectScale : blocked ? T.guardedScale[s.kind] : 1);
    if (blocked || perfect) { this.p.blocked++; this.p.breath = Math.max(0, this.p.breath - 3); } else { this.p.breath = Math.max(0, this.p.breath - 12); this.r.landed++; }
    this.r.damage += dmg; if (!this.practice) this.p.hp = Math.max(0, this.p.hp - dmg);
    this.#emit('hit', { by: 'rival', result: perfect ? 'perfect' : blocked ? 'blocked' : 'clean', s, dmg }); this.p.tookLast = perfect || blocked ? 0 : this.p.tookLast + 1;
    if (this.p.hp <= 0) this.#down('player');
  }

  update(dt, me) {
    const T = this.T, r = this.r, p = this.p;
    if (this.phase === 'countdown') { this.t -= dt; if (this.t <= 0) this.#phase('round', T.round); }
    else if (this.phase === 'rest') {
      this.t -= dt; p.hp = Math.min(T.player.hp, p.hp + 2.4 * dt); p.breath = Math.min(T.player.breath, p.breath + 20 * dt); r.hp = Math.min(T.rival.hp, r.hp + 1.6 * dt);
      if (this.t <= 0) { this.round++; this.#phase('countdown', T.countdown); }
    } else if (this.phase === 'count') this.#count(dt, me);
    else if (this.phase === 'round') {
      if (!this.practice) this.t -= dt;
      p.breath = Math.min(T.player.breath, p.breath + T.player.breathRegen * dt); p.hp = Math.min(T.player.hp, p.hp + T.player.regen * dt);
      r.hp = Math.min(T.rival.hp, r.hp + T.rival.regen * dt); r.hurt = Math.max(0, r.hurt - 7 * dt);
      for (const k of ['openT', 'stunT', 'cover']) r[k] = Math.max(0, r[k] - dt);
      for (const q of this.pending) q.t -= dt;
      const now = this.pending.filter((q) => q.t <= 0); this.pending = this.pending.filter((q) => q.t > 0);
      for (const q of now) if (this.phase === 'round') this.#land(q);
      if (this.phase !== 'round') return this.#flush();
      if (r.strike) {
        const s = r.strike; s.t += dt; s.phase = s.t < s.T.wind ? 'wind' : s.t < s.T.wind + s.T.hit ? 'hit' : 'back';
        // Κρίνει λίγο μετά την επαφή: η κάμερα δείχνει την αποφυγή σου με μικρή καθυστέρηση.
        if (!s.done && s.t >= s.T.wind + s.T.hit + 0.05) { s.done = true; r.openT = Math.max(r.openT, T.open); this.#receive(s, me); }
        if (r.strike && s.t >= s.T.wind + s.T.hit + s.T.back * (r.combo.length ? 0.45 : 1)) { r.strike = null; r.wait = r.combo.length ? 0.02 : this.foe.think[0] + (this.foe.think[1] - this.foe.think[0]) * this.progress + this.rng() * 0.9; }
      } else if (r.stunT <= 0 && !this.quiet) {
        r.wait -= dt; if (r.wait <= 0) this.#attack();
        if (r.hurt > T.stun * 0.55 && r.cover <= 0) r.cover = 0.9;
      }
      if (this.phase === 'round' && this.t <= 0) { r.strike = null; r.combo = []; this.pending = []; if (this.round >= T.rounds) this.#finish(); else this.#phase('rest', T.rest); }
    }
    return this.#flush();
  }

  #count(dt, me) {
    const rival = this.who === 'rival', final = (rival ? this.r.downs >= 3 : this.p.downs >= 2);
    this.t -= dt; const n = Math.min(10, Math.floor((10 - this.t) / 1) + 1); if (n !== this.n && n <= 10) { this.n = n; this.#emit('count', { n, who: this.who }); }
    if (rival && !final && n >= 8) { this.r.hp = this.T.rival.hp * (this.r.downs === 1 ? 0.45 : 0.3); this.r.wait = 1.6; this.#resume('rival'); }
    else if (!rival && !final) {
      this.getUp = clamp(this.getUp + (me.guard > 0.5 ? dt : -dt * 0.4), 0, 2.2);
      if (this.getUp >= 2.2) { this.p.hp = this.T.player.hp * 0.45; this.p.breath = 60; this.r.wait = 1.8; this.#resume('player'); }
    }
    if (this.phase === 'count' && this.t <= 0) this.#finish(rival ? 'player' : 'rival');
  }
  #resume(who) { const left = this.left; this.#phase('round', left); this.#emit('up', { who }); }
  #finish(ko) {
    const mine = this.p.damage / this.T.rival.hp, his = this.r.damage / this.T.player.hp;
    this.winner = ko ?? (mine >= his * 0.62 ? 'player' : 'rival'); this.ko = !!ko; this.#phase('over', 0);
  }
  #flush() { const e = this.events; this.events = []; return e; }
}
