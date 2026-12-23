// Υλικά που ζωγραφίζονται με μαθηματικά, χωρίς εικόνες: μικρό κατέβασμα και καμία άδεια.
import * as THREE from 'three';

const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.5 + vn(p*2.1+7.)*.27 + vn(p*4.3+3.)*.15 + vn(p*8.7)*.08; }
vec3 bumpN(vec3 N, vec3 P, float h){ vec3 a = dFdx(P), b = dFdy(P); vec3 r1 = cross(b,N), r2 = cross(N,a); float d = dot(a,r1);
  return normalize(abs(d)*N - sign(d)*(dFdx(h)*r1 + dFdy(h)*r2)); }`;

// paint: κώδικας που βλέπει p (θέση σε μέτρα), k (χρώμα κορυφής) και αλλάζει col, rough, bump.
function painted(params, paint, uniforms = {}, scale = 1) {
  const m = new THREE.MeshPhysicalMaterial(params);
  m.userData.u = { uScale: { value: scale }, ...uniforms };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; varying vec4 vK; varying vec3 vRest; uniform float uScale;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = color; vRest = position * uScale;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vK; varying vec3 vRest;\n${Object.keys(uniforms).map((n) => `uniform float ${n};`).join('')}${NOISE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 p = vRest; vec4 k = vK; vec3 col = diffuseColor.rgb; float rough = roughnessFactor, bump = 0.; ${paint}\n diffuseColor.rgb = col; roughnessFactor = clamp(rough,.05,1.); float fade = clamp(1.6 - length(vViewPosition) * .35, 0., 1.); normal = bumpN(normal, -vViewPosition, bump * fade); }`)
      // το χρώμα αλλάζει πριν υπολογιστεί το φως
      ;
  };
  m.customProgramCacheKey = () => paint;
  return m;
}

const sizeOf = (geo, metres) => { geo.computeBoundingBox(); const b = geo.boundingBox; return metres / (b.max.y - b.min.y); };

export function skin(geo) {
  return painted({ color: 0xa8775f, roughness: 0.56, specularIntensity: 0.55, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x8a3a26) }, /* glsl */`
    float big = fbm(p*9.), mid = fbm(p*38.), fine = vn(p*420.), pore = vn(p*900.);
    col *= .84 + .30*big; col = mix(col, col*vec3(1.16,.80,.74), smoothstep(.45,.75,mid)*.35 + k.g*.40);
    col *= mix(1., .90, smoothstep(.62,.70,vn(p*140.)) * .6);
    float hair = clamp(k.r*1.25 - fine*.42*(1.-k.r), 0., 1.);
    col = mix(col, vec3(.020,.015,.012)*(.7+.6*pore), hair*.93);
    float wet = smoothstep(.58 - uSweat*.34, .80 - uSweat*.25, mid*.6 + big*.5) * uSweat;
    rough = mix(.60 + .12*fine - .10*big, .24, wet*.75); rough = mix(rough, .78, hair);
    bump = (fine*.00016 + pore*.00010) * (1.-wet*.6) + hair*pore*.0007;`, { uSweat: { value: 0.25 } }, sizeOf(geo, 1.69));
}
export function eyes() {
  return painted({ color: 0xd8cfc4, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }, /* glsl */`
    vec3 d = normalize(k.rgb*2.-1.); d.xy -= vec2(uX,uY); float r = length(d.xy) / max(.2, d.z + .0); if (d.z < 0.) r = 9.;
    float a = atan(d.y,d.x), fib = vn(vec3(a*9., r*4., 1.))*.5 + vn(vec3(a*24., r*9., 4.))*.5;
    vec3 iris = mix(vec3(.10,.050,.020), vec3(.26,.14,.055), fib) * (1. - .7*smoothstep(.36,.50,r));
    col = mix(col*vec3(.92,.84,.80), col*vec3(.75,.42,.36), smoothstep(.75,1.25,r)*.6);
    col = mix(iris, col, smoothstep(.47,.54,r)); col = mix(vec3(.004), col, smoothstep(.17,.21,r));`, { uX: { value: 0 }, uY: { value: 0 } });
}
export function cloth(geo, base, trim) {
  const c = new THREE.Color(trim);
  return painted({ color: base, roughness: 0.6, sheen: 0.5, sheenRoughness: 0.35, sheenColor: new THREE.Color(base).lerp(new THREE.Color(0xffffff), 0.4), side: THREE.DoubleSide }, /* glsl */`
    vec3 trim = vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)});
    float weave = vn(vec3(p.xy*900.,p.z*900.)); col = mix(col, trim, smoothstep(.45,.55,k.r)); col *= .88 + .2*fbm(p*20.);
    rough = .60 + .1*weave; bump = weave*.00012 + fbm(p*26.)*.004;`, {}, sizeOf(geo, 0.42));
}
export function leather(geo, base, cuff, wear = 0.5) {
  const c = new THREE.Color(cuff);
  return painted({ color: base, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35 }, /* glsl */`
    float grain = vn(p*760.)*.6 + vn(p*1500.)*.4, cr = abs(vn(p*vec3(120.,60.,120.))-.5)*2.; float old = smoothstep(.42,.72,fbm(p*30.));
    vec3 cuff = vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)});
    col *= .82 + .3*fbm(p*14.); col = mix(col, col*1.5 + .03, old*${wear.toFixed(2)}*.5); col = mix(col, cuff*(.8+.25*grain), k.r);
    col = mix(col, vec3(.55,.52,.46)*(.8+.3*vn(vec3(p.x*30.,p.y*30.,p.z*500.))), k.g); col *= k.b;
    rough = .36 + .16*grain + .2*old + k.g*.4; bump = grain*.00022 - smoothstep(.10,.0,cr)*.00016*smoothstep(.45,.7,fbm(p*22.))*(1.-k.r) + (1.-k.b)*-.001;`, {}, sizeOf(geo, 0.114));
}
