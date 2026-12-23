// Ντύνει τον Στάθη: δέρμα, μάτια, τρίχες, σατέν, και του δίνει πρόσωπο.
import { realSkin, eyes, hairs, mouthguard, cloth, leather } from './materials.js';
import { Boxer } from './boxer.js';
import { Face } from './face.js';
export const FILES = ['models/stathis.glb', 'models/glove.glb', 'moves/boxing.json', 'models/stathis-skin.webp', 'models/stathis-relief.webp'];
export function dress(model, glove, library, map, relief) {
  const u = { uSweat: { value: .25 }, uRed: { value: 0 }, uHitL: { value: 0 }, uHitR: { value: 0 }, uBody: { value: 0 } }; let eye;
  model.traverse((o) => {
    if (!o.isMesh) return; const g = o.geometry, n = o.material.name; o.name = n;
    o.material = n === 'Head' ? realSkin(g, map, relief, u, { color: 0xe2d3c8, userData: { metres: .30 } }) : n === 'Skin' ? realSkin(g, map, relief, u, { color: 0xcfb9a9, userData: { metres: 1.2 } }) : n === 'Eyes' ? (eye = eyes()) : n === 'Shorts' ? cloth(g, 0x101c2a, 0xa8977a) : n === 'Boots' ? leather(g, 0x15130f, 0xcfc6b0, .3) : n === 'Teeth' ? mouthguard() : hairs();
  });
  const boxer = new Boxer(model, glove, library); model.traverse((o) => { if (['Lashes', 'Teeth', 'Eyes'].includes(o.name)) o.castShadow = false; }); boxer.face = new Face(model, eye, u); boxer.look = u; boxer.root.scale.setScalar(1.12); return boxer;
}
