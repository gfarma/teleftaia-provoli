// Το τελευταίο πέρασμα: λάμψη, χρώμα, κόκκος, και το φιλμ που καίγεται από τις άκρες όσο τρως ξύλο.
import * as THREE from 'three';
export class Picture {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.rt = null;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, time: { value: 0 }, burn: { value: 0 }, flash: { value: 0 }, daze: { value: 0 }, aspect: { value: 1 }, grain: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */`varying vec2 v; uniform sampler2D t; uniform float time, burn, flash, daze, aspect, grain;
        float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
        void main(){ vec2 c = v - .5, u = v + c * daze * .03 * sin(time*3.); float d = dot(c, c), ca = .0012 + daze*.010 + flash*.004;
          vec3 col = vec3(texture2D(t, u + c*ca).r, texture2D(t, u).g, texture2D(t, u - c*ca).b);
          if (daze > .01) col = mix(col, textureLod(t, u + vec2(.012*sin(time*2.3), .006), 1.5).rgb, daze*.5);
          vec3 b = textureLod(t, v, 4.).rgb*.45 + textureLod(t, v, 5.5).rgb*.35 + textureLod(t, v, 7.).rgb*.2; col += max(b - .18, 0.) * .30 + b * .035;
          col *= 1. - d*.95; col = aces(col*1.02); col = pow(col, vec3(1./2.2));
          col = mix(col, col*col*(3.-2.*col), .22); col *= vec3(1.015, 1., .965);
          vec2 e = min(v, 1.-v); e.x *= aspect; float edge = min(e.x, e.y), w = n(v*vec2(aspect,1.)*6.+7.)*.6 + n(v*vec2(aspect,1.)*21.)*.3 + n(v*vec2(aspect,1.)*60.+time*.6)*.1;
          float f = burn*.42 - edge + (w-.5)*.26*burn, on = smoothstep(.0, .02, burn);
          col = mix(col, vec3(1.,.42,.08)*(1.1-.4*n(v*30.+time)), on*smoothstep(-.035,-.004,f)); col = mix(col, vec3(.10,.035,.012), on*smoothstep(-.006,.012,f)); col = mix(col, vec3(.012,.008,.006), on*smoothstep(.01,.05,f));
          col += flash*vec3(.9,.72,.5)*.12*(1.-d); col += (h(gl_FragCoord.xy + fract(time)*911.) - .5) * .055 * grain; gl_FragColor = vec4(col, 1.); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.scene.add(q);
  }
  size(w, h, samples) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.m.uniforms.t.value = this.rt.texture; this.m.uniforms.aspect.value = w / h; }
  render(scene, cam, dt) { this.m.uniforms.time.value = (this.m.uniforms.time.value + dt) % 100; this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.render(this.scene, this.cam); }
}
