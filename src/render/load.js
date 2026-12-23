// Φέρνει αρχεία με αληθινή πρόοδο. Τα μεγέθη τα δίνει το build (public/manifest.json), αφού ο server τα στέλνει συμπιεσμένα.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const BASE = new URL(import.meta.env.BASE_URL, location.href).href;

export async function fetchBytes(path, onBytes = () => {}) {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  const parts = []; let n = 0;
  for (const r = res.body.getReader(); ;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const all = new Uint8Array(n); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
  return all.buffer;
}
// Εικόνα από bytes, ώστε να μετρά κι αυτή στη μπάρα προόδου.
export async function parseTexture(buf, srgb) {
  const blob = new Blob([buf], { type: 'image/webp' }), img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(blob)), t = new THREE.Texture(img); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Γυρίζει το πλέγμα στα αληθινά του μέτρα, ώστε το υλικό να ξέρει πού βρίσκεται κάθε σημείο. Η συμπίεση το είχε μετακινήσει.
export function plain(root) {
  root.updateMatrixWorld(true); let out; root.traverse((o) => { if (!o.isMesh) return; const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(o.geometry.attributes)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k); g.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); } g.setIndex(o.geometry.index); g.applyMatrix4(o.matrixWorld); out = new THREE.Mesh(g, o.material); }); return out;
}
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const parseModel = async (buf) => (await gltf.parseAsync(buf, '')).scene;
