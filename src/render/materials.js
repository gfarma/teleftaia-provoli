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

const sizeOf = (geo, metres) => { if (!metres) return 1; geo.computeBoundingBox(); const b = geo.boundingBox; return metres / (b.max.y - b.min.y); };

// Το φως μπαίνει στο δέρμα και βγαίνει λίγο πιο πέρα, πιο κόκκινο. Η διάχυση κρίνεται στην απαλή επιφάνεια, η γυαλάδα στους πόρους.
const SKIN_LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
	float softNL = dot( mix( geometryNormal, gSoft, .55 ), directLight.direction ); vec3 wrapW = vec3( .20, .10, .07 );
	vec3 deep = smoothstep( vec3( 0. ), vec3( 1. ), clamp( ( softNL + wrapW ) / ( 1. + wrapW ), 0., 1. ) * vec3( .92, .97, 1. ) + vec3( .0 ) ); vec3 skinIrradiance = mix( vec3( dotNL ), deep, .75 ) * directLight.color;`)
  .replace('reflectedLight.directDiffuse += irradiance *', 'reflectedLight.directDiffuse += skinIrradiance *');
if (!SKIN_LIGHT.includes('directDiffuse += skinIrradiance')) throw new Error('three.js άλλαξε: δες το SKIN_LIGHT');

// Φωτογραφικό δέρμα (tools/build_skin.py). u: κοινά για κεφάλι και σώμα: uSweat, uRed (κοκκίνισμα από χτυπήματα), uHitL, uHitR (μάγουλα), uBody.
export function realSkin(geo, map, relief, u, params = {}) {
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: .5, specularIntensity: .62, ior: 1.42, ...params }), uv = { uScale: { value: geo ? sizeOf(geo, params.userData?.metres ?? .3) : 1 }, tRelief: { value: relief }, uHair: { value: new THREE.Vector2(...(params.userData?.hair ?? [.20, .07])) }, ...u };
  m.userData.u = uv;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uv);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uScale;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position * uScale;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; uniform sampler2D tRelief; uniform float uSweat, uRed, uHitL, uHitR, uBody; uniform vec2 uHair; vec3 gSoft; ${NOISE}
      vec3 reliefN(vec3 N, vec3 P, vec2 uv, vec3 t){ vec3 q0 = dFdx(P), q1 = dFdy(P); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1,N), b = cross(N,q0); vec3 T = a*s0.x + b*s1.x, B = a*s0.y + b*s1.y; float d = max(dot(T,T), dot(B,B)); float k = d == 0. ? 0. : inversesqrt(d); return normalize(T*t.x*k + B*t.y*k + N*t.z); }`)
      .replace('#include <lights_physical_pars_fragment>', SKIN_LIGHT)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { gSoft = normal; vec4 r = texture2D(tRelief, vMapUv); vec3 t = vec3(r.xy*2.-1., 0.); t.y = -t.y; t.xy *= 1.15; t.z = sqrt(max(.1, 1. - dot(t.xy,t.xy))); vec3 P = -vViewPosition;
        float near = clamp(1.7 - length(P)*.75, 0., 1.), fine = vn(vRest*900.), pore = vn(vRest*1900.), big = fbm(vRest*11.), mid = fbm(vRest*46.);
        bool isHead = vMapUv.x > .635 && vMapUv.y > .14 && vMapUv.y < .83; vec2 c = vMapUv - vec2(.862, .485);
        float cheekL = exp(-dot((vMapUv - vec2(.862,.408))*vec2(1.,.8), (vMapUv - vec2(.862,.408))*vec2(1.,.8))*900.), cheekR = exp(-dot((vMapUv - vec2(.862,.562))*vec2(1.,.8), (vMapUv - vec2(.862,.562))*vec2(1.,.8))*900.), nose = exp(-dot(c-vec2(.016,0.), c-vec2(.016,0.))*2600.);
        float belly = isHead ? 0. : exp(-dot(vMapUv-vec2(.385,.60), vMapUv-vec2(.385,.60))*60.);
        float red = clamp(uRed*(.35 + .5*big) * (isHead ? 1. : .55) + uHitL*cheekL + uHitR*cheekR + max(uHitL,uHitR)*nose*.6 + uBody*belly*.8, 0., 1.);
        diffuseColor.rgb *= mix(vec3(1.), vec3(1.06,.62,.56), red); diffuseColor.rgb *= .95 + .10*mid;
        float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11)), hair = isHead ? (1. - smoothstep(uHair.y,uHair.x,lum)) : 0.;
        float wet = uSweat * smoothstep(.62 - uSweat*.30, .84 - uSweat*.22, mid*.55 + big*.55), bead = smoothstep(.70,.80, vn(vRest*330.)) * wet * near;
        roughnessFactor = mix(.60 - .17*r.b + .08*fine, .20, wet*.72) + hair*.22; normal = reliefN(normal, P, vMapUv, t);
        normal = bumpN(normal, P, ((fine*.00010 + pore*.00006)*(1.-wet*.7) + bead*.00035 + hair*pore*.0006) * near); }`);
  };
  m.customProgramCacheKey = () => 'realSkin'; return m;
}
export function eyes([dark, light] = [[.040, .022, .011], [.135, .080, .036]]) {
  const v = (a) => `vec3(${a.map((x) => x.toFixed(4))})`;
  return painted({ color: 0xa89f95, roughness: 0.10, clearcoat: 1, clearcoatRoughness: 0.02 }, /* glsl */`
    vec3 d = normalize(k.rgb*2.-1.); float lid = smoothstep(.62,.05,d.y + .10) * smoothstep(-.75,-.25,d.y); d.xy -= vec2(uX,uY); float r = length(d.xy) / max(.2, d.z); if (d.z < 0.) r = 9.;
    float a = atan(d.y,d.x), fib = vn(vec3(a*9., r*4., 1.))*.5 + vn(vec3(a*26., r*9., 4.))*.5, vein = smoothstep(.56,.62, vn(vec3(d.xy*vec2(9.,30.), 2.))) * smoothstep(.6,1.3,r);
    vec3 iris = mix(${v(dark)}, ${v(light)}, fib) * (1. - .75*smoothstep(.36,.52,r)) * (1. + .5*smoothstep(.1,-.3,d.y));
    col = mix(col*vec3(.90,.84,.78), col*vec3(.78,.46,.38), smoothstep(.8,1.5,r)*.7 + vein*.30 + uRedEye*.18);
    col = mix(iris, col, smoothstep(.47,.56,r)); col = mix(vec3(.003), col, smoothstep(.15,.20,r)); col *= mix(.34, 1., lid);`, { uX: { value: 0 }, uY: { value: 0 }, uRedEye: { value: 0 } });
}
// Κοτσιδάκια: το σχήμα έρχεται έτοιμο (tools/build_foe.py), εδώ μπαίνουν οι τρίχες και η χωρίστρα.
export const braids = (geo, color, scalp) => { const c = new THREE.Color(scalp); return painted({ color, roughness: .52, specularIntensity: .75 }, /* glsl */`
    float hair = vn(p*vec3(1500.,1500.,420.))*.6 + vn(p*vec3(700.,2600.,700.))*.4; col *= (.55 + .9*hair) * mix(.35, 1.15, k.g); col = mix(col, vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)}), k.r*.42); rough = .46 + .25*hair + .2*k.r; bump = hair*.00035;`, {}, sizeOf(geo, .21)); };
// Μπλουζάκι από ματ βαμβάκι.
export const cotton = (geo, color) => painted({ color, roughness: .92, specularIntensity: .25, side: THREE.DoubleSide }, 'float w = vn(p*vec3(1500.,700.,1500.)); col *= .80 + .25*w + .12*fbm(p*14.); bump = w*.00012 + fbm(p*vec3(16.,7.,16.))*.004;', {}, sizeOf(geo, .5));
export const hairs = (color = 0x17130f) => new THREE.MeshStandardMaterial({ color, roughness: 1, envMapIntensity: .15, side: THREE.DoubleSide });
export const mouthguard = () => new THREE.MeshPhysicalMaterial({ color: 0x57514a, roughness: .42, clearcoat: .25 });
export function cloth(geo, base, trim) {
  const c = new THREE.Color(trim);
  return painted({ color: base, roughness: 0.42, sheen: 0.9, sheenRoughness: 0.3, sheenColor: new THREE.Color(base).lerp(new THREE.Color(0xffffff), 0.4), side: THREE.DoubleSide }, /* glsl */`
    vec3 trim = vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)});
    float weave = vn(p*1100.), rib = .5 + .5*sin(p.y*900.); col = mix(col, trim, smoothstep(.45,.55,k.r)); col *= .86 + .22*fbm(p*18.); col *= mix(1., .72 + .3*rib, k.g);
    rough = mix(.40 + .10*weave, .8, k.g); bump = weave*.00008 + rib*k.g*.0009 + fbm(p*vec3(34.,9.,34.))*.0045*(1.-k.g);`, {}, sizeOf(geo, 0.42));
}
// Το γάντι: δέρμα με κόκκο, ρέλια, διπλές βελονιές, λουρί, επίδεσμος στον καρπό. Οι περιοχές έρχονται από το tools/build_glove.py.
export function gloveLeather(geo, { base, cuff, pipe, strap, wear = .6 }) {
  const v = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
  return painted({ color: base, roughness: .42, clearcoat: .22, clearcoatRoughness: .42, specularIntensity: .8 }, /* glsl */`
    float y = -p.z, bend = max(y-.088,0.), sA = p.y + 3.1*bend*bend + .020 - .10*max(.09-y,0.), sB = y-.047, sD = p.x-.002+.10*(y-.12);
    vec2 cell = vec2(vn(p*620.), vn(p*1250.)); float grain = cell.x*.62 + cell.y*.38, fold = fbm(p*vec3(70.,42.,70.)), old = smoothstep(.46,.74,fbm(p*26.+3.)), hitArea = smoothstep(.13,.19,y)*smoothstep(-.03,.02,p.y+.6*bend);
    bool strapOn = k.g > .25 && k.g < .75, wrapOn = k.g > .75; vec3 leatherC = mix(col, ${v(cuff)}, k.r); leatherC *= .80 + .34*fbm(p*17.); leatherC = mix(leatherC, leatherC*1.35 + .025, old*${wear.toFixed(2)}*.55); leatherC = mix(leatherC, leatherC*.62, hitArea*${wear.toFixed(2)}*smoothstep(.4,.7,fbm(p*48.)));
    col = mix(leatherC, ${v(pipe)}*(.8+.3*grain), smoothstep(.35,.65,k.a)); if (strapOn) col = ${v(strap)}*(.82+.25*grain); if (wrapOn) col = vec3(.62,.58,.50)*(.78+.3*vn(vec3(p.x*40.,p.y*40.,p.z*900.)));
    float arc = atan(p.y, p.x)*.055 + y, a1 = min(y > .056 && (p.x < .028 || y > .168) ? abs(abs(sA)-.0062) : 9., abs(abs(sB)-.0060)); a1 = p.y > .0 && y > .052 && y < .150 ? min(a1, abs(abs(sD)-.0050)) : a1; float line = smoothstep(.00075,.00035,a1) * smoothstep(.30,.42,abs(fract((abs(sB) < .008 ? atan(p.y,p.x)*.05 : arc)*230.)-.5)*-1.+.78) * (1.-smoothstep(.2,.5,k.a)) * (strapOn||wrapOn ? 0. : 1.); float ed = strapOn ? smoothstep(.0009,.0004,min(abs(y+.0245),abs(y+.0615))) * step(.35,fract(atan(p.y,p.x)*14.)) : 0.;
    col = mix(col, vec3(.70,.63,.50), max(line,ed)*.85); col *= k.b; rough = strapOn ? .62 : wrapOn ? .95 : .34 + .20*grain + .18*old; bump = wrapOn ? vn(vec3(p.x*60.,p.y*60.,p.z*1100.))*.0006 : grain*.00026 + smoothstep(.52,.72,fold)*-.00055 + max(line,ed)*.00055;`, {}, 1);
}
// Παπούτσια: δέρμα με κορδόνια (G) και άσπρη σόλα (R).
export function leather(geo, base, cuff, wear = 0.5) {
  const c = new THREE.Color(cuff);
  return painted({ color: base, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35 }, /* glsl */`
    float grain = vn(p*760.)*.6 + vn(p*1500.)*.4, cr = abs(vn(p*vec3(120.,60.,120.))-.5)*2.; float old = smoothstep(.42,.72,fbm(p*30.));
    vec3 cuff = vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)});
    col *= .82 + .3*fbm(p*14.); col = mix(col, col*1.5 + .03, old*${wear.toFixed(2)}*.5); col = mix(col, cuff*(.8+.25*grain), k.r);
    col = mix(col, vec3(.55,.52,.46)*(.8+.3*vn(vec3(p.x*30.,p.y*30.,p.z*500.))), k.g); col *= k.b;
    rough = .36 + .16*grain + .2*old + k.g*.4; bump = grain*.00022 - smoothstep(.10,.0,cr)*.00016*smoothstep(.45,.7,fbm(p*22.))*(1.-k.r) + (1.-k.b)*-.001;`, {}, sizeOf(geo, 0.114));
}
