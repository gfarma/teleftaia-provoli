// Κάθε νούμερο του παιχνιδιού ζει εδώ. Χρόνοι σε δευτερόλεπτα, μήκη σε μέτρα, εκτός αν γράφει αλλιώς.

// ---------- Αναγνώριση κινήσεων (src/input/moves.js) ----------
// Μονάδα μήκους: το πλάτος των ώμων του παίκτη (SW), ώστε να μη μετρά πόσο μακριά στέκεται.
export const MOVES = {
  calibrate: 0.9,          // τόσο χρόνο μένεις ακίνητος στην αρχή
  minVis: 0.35,
  smoothing: 0.5,          // 0 έως 1: πόσο εμπιστεύεται το νέο καρέ στο σχήμα του χεριού
  punch: {
    speed: 2.7,            // SW ανά δευτερόλεπτο: ταχύτητα γροθιάς που ξεκινά χτύπημα
    reach: 0.36,           // πόσο πρέπει να έχει φύγει το χέρι από εκεί που ήταν
    taxSide: 1.1, taxDown: 0.25, freeHead: 3.6, together: 0.33, // πόσο πιο γρήγορο από το κεφάλι πρέπει να είναι το χέρι, όταν γέρνεις ή σκύβεις
    rising: 8.5,           // το χέρι που ανεβαίνει ίσια πάνω πρέπει να είναι γρήγορο, αλλιώς ξύνεις το κεφάλι σου
    fromLow: 9,            // το ίδιο όταν ξεκινά από κάτω, αλλιώς απλά σηκώνεις τα χέρια
    window: 0.17,          // σε πόσο χρόνο
    cooldown: 0.24,        // ελάχιστο κενό ανάμεσα σε δύο γροθιές του ίδιου χεριού
    settle: 1.6,           // κάτω από αυτή την ταχύτητα το χέρι θεωρείται ότι γύρισε
    strong: 11,            // ταχύτητα για γροθιά με όλη τη δύναμη
    bodyBelow: 0.27,       // πόσο κάτω από το ύψος της γροθιάς στο κεφάλι αρχίζει το σώμα
  },
  slip: { on: 0.42, off: 0.24 },
  duck: { on: 0.42, off: 0.25 },
  guard: { below: 0.75, wide: 0.95, on: 0.09 },
  lead: 0.045,             // πόσο μπροστά προβλέπει τη θέση των χεριών, για να κρύψει την καθυστέρηση
};

// ---------- Αγώνας (src/game/fight.js) ----------
export const FIGHT = {
  rounds: 3, round: 90, rest: 12, countdown: 3,
  player: { hp: 100, regen: 0.6, breath: 100, breathRegen: 10 },
  rival: { hp: 480, regen: 1.5 },
  contact: { jab: 0.075, cross: 0.085, hook: 0.095, upper: 0.10 }, // από την αναγνώριση ως την επαφή
  damage: { jab: 6, cross: 10, hook: 11, upper: 12 },
  bodyScale: 0.8, openBonus: 1.6, guardScale: 0.18, tiredScale: 0.3,
  breathCost: { jab: 6, cross: 9, hook: 10, upper: 11 },
  rivalDamage: { jab: 7, cross: 12, hook: 13, upper: 14 },
  blockedScale: 0.15,
  open: 0.55,              // πόσο μένει ανοιχτός μετά από δική του γροθιά
  think: [1.4, 0.75],       // κενό ανάμεσα στις επιθέσεις του: αρχή και τέλος αγώνα
  guardChance: 0.35, slipChance: 0.12,
  stun: 24,                // ζημιά σε λίγα δευτερόλεπτα που τον ζαλίζει
  count: 8,
};

// ---------- Κινήσεις αντιπάλου (src/render/boxer.js) ----------
// wind: πόσο προειδοποιεί, hit: πόσο κρατά ως την επαφή, back: επιστροφή
export const STRIKES = {
  jab:   { wind: 0.34, hit: 0.13, back: 0.30 },
  cross: { wind: 0.46, hit: 0.15, back: 0.42 },
  hook:  { wind: 0.52, hit: 0.17, back: 0.45 },
  upper: { wind: 0.55, hit: 0.17, back: 0.48 },
};

// ---------- Ποιότητα εικόνας (src/render/quality.js) ----------
export const QUALITY = {
  target: 1 / 57, slow: 1 / 50, phoneSlow: 1 / 32,
  steps: [ // από το καλύτερο στο ελαφρύτερο
    { dpr: 2, shadow: 2048, post: true, dust: 900 },
    { dpr: 1.5, shadow: 2048, post: true, dust: 600 },
    { dpr: 1.25, shadow: 1024, post: true, dust: 400 },
    { dpr: 1, shadow: 1024, post: false, dust: 200 },
    { dpr: 0.75, shadow: 512, post: false, dust: 0 },
  ],
};
