// Ντύνει έναν αντίπαλο (src/foes.js): δέρμα, μάτια, τρίχες, σατέν, γάντια, και του δίνει πρόσωπο.
import { realSkin, eyes, hairs, braids, mouthguard, cloth, cotton, leather, gloveLeather } from './materials.js';
import { Boxer } from './boxer.js';
import { Face } from './face.js';
export const FILES = ['models/glove.glb', 'moves/boxing.json'];
export const filesOf = (foe) => [`models/${foe.id}.glb`, `models/${foe.id}-skin.webp`, `models/${foe.id}-relief.webp`];
export function dress(foe, model, glove, library, map, relief) {
  const b = foe.body, u = { uSweat: { value: .25 }, uRed: { value: 0 }, uHitL: { value: 0 }, uHitR: { value: 0 }, uBody: { value: 0 } }; let eye;
  model.traverse((o) => {
    if (!o.isMesh) return; const g = o.geometry, n = o.material.name; o.name = n;
    o.material = { Head: () => realSkin(g, map, relief, u, { color: b.skin, userData: { metres: .30, hair: b.hairAt } }), Skin: () => realSkin(g, map, relief, u, { color: b.skinBody, userData: { metres: 1.2, hair: b.hairAt } }), Eyes: () => (eye = eyes(b.eye)), Shorts: () => cloth(g, b.shorts, b.trim), Top: () => cotton(g, b.top), Boots: () => leather(g, b.boots, b.sole, .3), Teeth: () => mouthguard(), Hair: () => braids(g, b.hair, 0x8a5e48) }[n]?.() ?? hairs(b.hair);
  });
  const mine = glove.clone(); if (!glove.userData.keep) mine.material = gloveLeather(mine.geometry, { base: b.glove, cuff: b.cuff, pipe: b.pipe ?? 0x0d0a08, strap: 0x17110d, wear: .7 });
  const boxer = new Boxer(model, mine, library); model.traverse((o) => { if (['Lashes', 'Teeth', 'Eyes'].includes(o.name)) o.castShadow = false; }); boxer.face = new Face(model, eye, u); boxer.look = u; boxer.foe = foe; boxer.root.scale.setScalar(foe.scale); return boxer;
}
