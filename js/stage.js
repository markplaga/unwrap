// The stage: a photographed-looking setting, light measured from that setting, and soft shadows that ground the gift in it.
import * as T from '../vendor/three.module.min.js';
import { LIGHT } from './scenes.gen.js';

export const SCENES = {
  evening: { name: 'Evening', flames: [[.713, .665, .10], [.642, .628, .085], [.792, .702, .10]], sway: [2, 0] },
  morning: { name: 'Morning', sway: [.62, .0016], motes: 'dust' },
  snow: { name: 'Snow', flames: [[.722, .60, .13]], sway: [2, 0], motes: 'snow' },
  garden: { name: 'Meadow', sway: [.555, .0030], motes: 'pollen' },
  shore: { name: 'Seaside', sway: [.60, .0022] },
};
export const FOV = 32.2, YAW = 24 * Math.PI / 180;

// Blender's AgX with medium-high contrast, fitted, so the gift is developed like the picture around it.
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{\s*return color;\s*\}/, `
vec3 CustomToneMapping( vec3 color ) {
  const mat3 A = mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
  const mat3 O = mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
  const mat3 I = mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956);
  const mat3 R = mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
  vec3 c = A * (I * (color * toneMappingExposure));
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.499999, 0., 1.);
  vec3 y = vec3(74.753);
  y = y*c - 126.39; y = y*c + 11.08; y = y*c + 61.75; y = y*c - 8.41; y = y*c - 19.792; y = y*c + 10.106; y = y*c - 1.5669; y = y*c + .0702;
  c = O * clamp(y, 0., 1.2);
  return clamp(R * pow(max(c, 0.), vec3(2.2)), 0., 1.);
}`);

const V = (x, y, z) => new T.Vector3(x, y, z);
const quadGeo = new T.PlaneGeometry(2, 2);
const FULL = `varying vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;

/* Soft shadows on a flat face: many hard shadows, one per direction of incoming light, averaged. */
class PlaneShadow {
  constructor(stage, { res, half, layer }) {
    this.stage = stage; this.half = half; this.layer = layer; this.n = 0; this.frame = new T.Matrix4();
    const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    this.acc = new T.WebGLRenderTarget(res, res, { ...o, depthBuffer: false }); this.batch = new T.WebGLRenderTarget(res, res, { ...o, depthBuffer: true });
    this.cam = new T.Camera(); this.cam.layers.set(layer); this.dirs = [];
  }
  get texture() { return this.acc.texture; }
  place(o, u, v, n) { this.o = o; this.u = u; this.v = v; this.nrm = n; }
  /* choose directions from the measured light: compact lights get jittered inside their disc, the rest follows the sky */
  sample(world) {
    const { stage } = this, N = 24, B = 24; this.sets = [];
    const m = world, n = this.nrm.clone().transformDirection(m); const env = stage.env; if (!env) return;
    const lights = stage.lights.map(l => ({ ...l, e: Math.max(0, l.dir.dot(n)) })).filter(l => l.e > .02);
    const tot = [0, 0, 0], cdf = []; let s = 0; const P = env.pix;
    for (let i = 0; i < P.length; i++) { const p = P[i], c = p.x * n.x + p.y * n.y + p.z * n.z; if (c > .02) { const w = c * p.w; tot[0] += p.r * w; tot[1] += p.g * w; tot[2] += p.b * w; s += (p.r * .21 + p.g * .72 + p.b * .07) * w; } cdf.push(s); }
    const eL = lights.map(l => (l.c[0] * .21 + l.c[1] * .72 + l.c[2] * .07) * l.e), sum = s + eL.reduce((a, b) => a + b, 0);
    lights.forEach(l => { for (let k = 0; k < 3; k++) tot[k] += l.c[k] * l.e; });
    const inv = m.clone().invert(); let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const counts = eL.map(e => e / sum > .01 ? Math.max(2, Math.min(10, Math.round(N * .6 * e / sum) + 1)) : 0), nEnv = Math.max(6, N - counts.reduce((a, b) => a + b, 0));
    for (let b = 0; b < B; b++) {
      const set = [], rot = rnd() * 6.283, off = rnd();
      lights.forEach((l, i) => { const k = counts[i]; for (let j = 0; j < k; j++) { const r = l.angle * .5 * Math.sqrt((j + .5) / k), a = rot + j * 2.39996, d = l.dir.clone().addScaledVector(l.t, r * Math.cos(a)).addScaledVector(l.b, r * Math.sin(a)); if (d.dot(n) < .03) continue; set.push({ d: d.normalize().transformDirection(inv), w: l.c.map((c, q) => c * l.e / k / tot[q]) }); } });
      for (let j = 0; j < nEnv; j++) { const x = (j + off) / nEnv * s; let lo = 0, hi = cdf.length - 1; while (lo < hi) { const q = lo + hi >> 1; cdf[q] < x ? lo = q + 1 : hi = q; } const p = P[lo], L = p.r * .21 + p.g * .72 + p.b * .07; if (!(L > 0)) continue; const d = V(p.x + (rnd() - .5) * .06, p.y + (rnd() - .5) * .06, p.z + (rnd() - .5) * .06).normalize(); if (d.dot(n) < .03) continue; set.push({ d: d.transformDirection(inv), w: [p.r, p.g, p.b].map((c, q) => c / L * (s / nEnv) / tot[q]) }); }
      this.sets.push(set);
    }
    this.n = 0;
  }
  dirty() { this.n = 0; }
  step(gift, moving) {
    if (!this.sets || (!moving && this.n >= this.sets.length)) return false;
    const { renderer, caster, mixer } = this.stage, set = this.sets[moving ? 0 : this.n], u = caster.uniforms, old = renderer.getRenderTarget(), ac = renderer.autoClear;
    renderer.autoClear = false; renderer.setRenderTarget(this.batch); renderer.setClearColor(0, 1); renderer.clear(true, true, false);
    u.o.value.copy(this.o); u.u.value.copy(this.u); u.v.value.copy(this.v); u.n.value.copy(this.nrm); u.half.value.copy(this.half); u.inv.value.copy(gift.matrixWorld).invert();
    const over = this.stage.scene.overrideMaterial; this.stage.scene.overrideMaterial = caster; const bg = this.stage.scene.background; this.stage.scene.background = null;
    const sm = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;
    for (const { d, w } of set) { u.L.value.copy(d); u.w.value.set(...w); caster.uniformsNeedUpdate = true; renderer.clearDepth(); renderer.render(this.stage.scene, this.cam); }
    renderer.shadowMap.needsUpdate = sm; this.stage.scene.overrideMaterial = over; this.stage.scene.background = bg;
    mixer.material.uniforms.t.value = this.batch.texture; mixer.material.uniforms.a.value = this.n === 0 ? 1 : moving ? .4 : 1 / (this.n + 1);
    renderer.setRenderTarget(this.acc); renderer.render(this.stage.mixScene, this.cam0 ||= new T.Camera()); renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(0, 0);
    this.n = moving ? 1 : this.n + 1; return true;
  }
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: location.hash === '#shot' });
    r.toneMapping = T.CustomToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0);
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(FOV, 1, .05, 20);
    const el = 18 * Math.PI / 180; this.camera.position.set(0, .115 + 1.35 * Math.sin(el), 1.35 * Math.cos(el)); this.camera.lookAt(0, .115, 0); this.camera.updateMatrixWorld();
    this.view = { x: 0, y: -.02, zoom: 1 }; this.lights = []; this.mode = 'plate';
    this.gift = new T.Group(); this.gift.rotation.y = YAW; this.scene.add(this.gift);

    this.caster = new T.ShaderMaterial({ side: T.DoubleSide, depthFunc: T.LessDepth, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true,
      uniforms: { L: { value: V(0, 1, 0) }, w: { value: V(0, 0, 0) }, o: { value: V(0, 0, 0) }, u: { value: V(1, 0, 0) }, v: { value: V(0, 0, 1) }, n: { value: V(0, 1, 0) }, half: { value: new T.Vector2(1, 1) }, inv: { value: new T.Matrix4() } },
      vertexShader: `uniform vec3 L,o,u,v,n; uniform vec2 half_; uniform mat4 inv; varying float h; void main(){ vec3 p=(inv*modelMatrix*vec4(position,1.)).xyz-o; h=dot(p,n); p-=L*(h/max(dot(L,n),.02)); gl_Position=vec4(dot(p,u)/half_.x,dot(p,v)/half_.y,0.,1.); }`.replace(/half_/g, 'half1'),
      fragmentShader: `uniform vec3 w; varying float h; void main(){ if(h<.0004) discard; gl_FragColor=vec4(w,1.); }` });
    this.caster.uniforms.half1 = this.caster.uniforms.half;
    this.mixScene = new T.Scene(); this.mixer = new T.Mesh(quadGeo, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: FULL, fragmentShader: `varying vec2 q; uniform sampler2D t; uniform float a; void main(){ gl_FragColor=vec4(texture2D(t,q*.5+.5).rgb,a); }`, toneMapped: false })); this.mixer.frustumCulled = false; this.mixScene.add(this.mixer);

    // setting: the picture, drawn behind everything
    this.back = new T.Mesh(quadGeo, new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 }, f: { value: new T.Vector2() }, e: { value: new T.Vector2(1, 1) }, time: { value: 0 }, sway: { value: new T.Vector2(2, 0) }, fl: { value: [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)] }, dim: { value: 1 } },
      vertexShader: FULL, fragmentShader: `varying vec2 q; uniform sampler2D a,b; uniform float k,time,dim; uniform vec2 f,e,sway; uniform vec3 fl[3];
        float hash(float n){return fract(sin(n)*43758.5453);} float ns(float x){float i=floor(x),r=fract(x);r=r*r*(3.-2.*r);return mix(hash(i),hash(i+1.),r);}
        void main(){ vec2 uv=.5+.5*(f+q*e); float m=smoothstep(sway.x,sway.x+.16,uv.y)*sway.y; uv.x+=m*(sin(time*.9+uv.x*9.+uv.y*5.)+.6*sin(time*1.7+uv.x*23.)); uv.y+=m*.35*sin(time*1.3+uv.x*17.);
          vec3 c=mix(texture2D(b,uv).rgb,texture2D(a,uv).rgb,k); float g=0.; for(int i=0;i<3;i++){ if(fl[i].z>0.){ float d=length((uv-fl[i].xy)*vec2(1.,.8))/fl[i].z; g+=exp(-d*d*2.)*(ns(time*(5.+float(i))+float(i)*17.)-.5)*.16; } } c*=1.+g;
          gl_FragColor=vec4(c*dim,1.); }` })); this.back.frustumCulled = false; this.back.renderOrder = -10; this.back.layers.set(0); this.scene.add(this.back);

    this.ground = new PlaneShadow(this, { res: 1024, half: new T.Vector2(.62, .62), layer: 1 }); this.ground.place(V(0, 0, .05), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0));
    this.floor = new T.Mesh(new T.PlaneGeometry(1.24, 1.24).rotateX(-Math.PI / 2).translate(0, 0, .05), new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { ...this.back.material.uniforms, s: { value: this.ground.texture }, solid: { value: 0 }, amount: { value: .92 } },
      vertexShader: `varying vec2 p; varying vec4 c; void main(){ p=uv; c=gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 p; varying vec4 c; uniform sampler2D a,b,s; uniform float k,solid,dim,amount; uniform vec2 f,e; void main(){ vec3 r=clamp(1.-texture2D(s,p).rgb*amount,.02,1.); vec2 d=abs(p-.5)*2.; r=mix(r,vec3(1.),smoothstep(.8,1.,max(d.x,d.y)));
        if(solid>.5){ float o=1.-dot(r,vec3(.3,.55,.15)); gl_FragColor=vec4(0.,0.,0.,o*.62); return; }
        vec2 uv=.5+.5*(f+c.xy/c.w*e); vec3 g=mix(texture2D(b,uv).rgb,texture2D(a,uv).rgb,k); gl_FragColor=vec4(g*pow(r,vec3(.74))*dim,1.); }` })); this.floor.renderOrder = -5; this.gift.add(this.floor);
    this.floor.onBeforeRender = () => { this.floor.material.uniforms.s.value = this.ground.texture; };

    this.suns = [0, 1].map(i => { const l = new T.DirectionalLight(0xffffff, 0); l.castShadow = true; const s = l.shadow; s.mapSize.set(1536, 1536); Object.assign(s.camera, { left: -.3, right: .3, top: .3, bottom: -.3, near: .2, far: 2 }); s.bias = -.0004; s.normalBias = .0012; s.radius = 3.5; this.scene.add(l, l.target); l.target.position.set(0, .05, 0); void i; return l; });
    this.fills = [0, 1].map(() => { const l = new T.DirectionalLight(0xffffff, 0); this.scene.add(l, l.target); return l; });
    this.pmrem = new T.PMREMGenerator(r); this.cache = {};
    this.motes = this.makeMotes(); this.scene.add(this.motes);
  }

  makeMotes() {
    const n = 260, g = new T.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([Math.random(), Math.random(), Math.random()], i * 3); s[i] = Math.random(); }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { time: { value: 0 }, kind: { value: 0 }, px: { value: 1 } },
      vertexShader: `attribute float s; uniform float time,kind,px; varying float o; varying float soft; void main(){ vec3 p=position; float v=kind<1.5?.055:.006; float t=time*v*(.6+s); 
        p.y=fract(p.y-t*(kind<1.5?1.:.5)); p.x=fract(p.x+.03*sin(time*(.3+s)+s*40.)+time*(kind<1.5?.004:.006)); vec3 w=vec3((p.x-.5)*1.5,p.y*.75-.02,(p.z-.62)*1.9); vec4 mv=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv; float z=-mv.z; float blur=abs(z-1.25)*7.; float size=kind<1.5?(1.6+2.2*s):(.7+.8*s); gl_PointSize=px*(size*1.35/z+blur*(kind<1.5?1.:.8)); soft=blur; o=(kind<1.5?.85:.42)/(1.+blur*blur*(kind<1.5?.10:.4)); o*=smoothstep(0.,.08,p.y)*smoothstep(1.,.9,p.y)*(kind<1.5?1.:.5+.5*sin(time*(.5+s)+s*30.)); }`,
      fragmentShader: `varying float o; uniform float kind; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.25,d)*o; gl_FragColor=vec4(kind<1.5?vec3(.93,.95,1.):vec3(1.,.93,.78),a); }` });
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 20; return pts;
  }

  async loadScene(id) {
    if (this.cache[id]) return this.cache[id];
    return this.cache[id] = (async () => {
      const img = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
      const [plate, env] = await Promise.all([img(`img/${id}.webp`), img(`img/${id}-env.webp`)]);
      const t = new T.Texture(plate); t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
      const w = env.width, h = env.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(env, 0, 0); const d = g.getImageData(0, 0, w, h).data;
      const f = new Float32Array(w * h * 4), dec = v => v < 1 ? 0 : 2 ** (v / 255 * 16 - 10), pix = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + (x + w / 4) % w) * 4, o = ((h - 1 - y) * w + x) * 4; f[o] = dec(d[s]); f[o + 1] = dec(d[s + 1]); f[o + 2] = dec(d[s + 2]); f[o + 3] = 1; }
      const S = 8; for (let y = 0; y < h; y += S) for (let x = 0; x < w; x += S) { let r = 0, gg = 0, b = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const q = ((y + j) * w + x + i) * 4; r += dec(d[q]); gg += dec(d[q + 1]); b += dec(d[q + 2]); } const th = (y + S / 2) / h * Math.PI, lon = (x + S / 2) / w * 2 * Math.PI - Math.PI, st = Math.sin(th), k = S * S; pix.push({ x: Math.sin(lon) * st, y: Math.cos(th), z: -Math.cos(lon) * st, r: r / k, g: gg / k, b: b / k, w: st * Math.PI / h * 2 * Math.PI / w * k }); }
      const eq = new T.DataTexture(f, w, h, T.RGBAFormat, T.FloatType); eq.mapping = T.EquirectangularReflectionMapping; eq.magFilter = eq.minFilter = T.NearestFilter; eq.needsUpdate = true;
      const rt = this.pmrem.fromEquirectangular(eq); eq.dispose(); return { id, plate: t, env: rt.texture, pix };
    })();
  }
  async setScene(id, instant) {
    const want = this.want = id, s = await this.loadScene(id); if (this.want !== want) return;
    const u = this.back.material.uniforms, info = SCENES[id], L = LIGHT[id];
    u.b.value = u.a.value || s.plate; u.a.value = s.plate; u.k.value = instant || !this.sceneId ? 1 : 0; this.sceneId = id; this.info = info;
    u.sway.value.set(...info.sway); (info.flames || []).concat([[0, 0, 0], [0, 0, 0], [0, 0, 0]]).slice(0, 3).forEach((f, i) => u.fl.value[i].set(...f));
    this.applyLight(L, s); this.motes.visible = !!info.motes && this.mode === 'plate'; this.motes.material.uniforms.kind.value = { snow: 1, dust: 2, pollen: 3 }[info.motes] || 0;
  }
  applyLight(L, s) {
    this.env = s; this.scene.environment = s.env; this.scene.environmentIntensity = 1.12; this.renderer.toneMappingExposure = 2 ** L.exposure;
    this.lights = L.lights.map(l => { const dir = V(...l.dir).normalize(), t = V(0, 1, 0).cross(dir).normalize(), b = dir.clone().cross(t); return { dir, t, b, c: l.color, angle: l.angle }; });
    const all = [...this.suns, ...this.fills]; all.forEach((d, i) => { const l = this.lights[i]; d.intensity = l ? 1 : 0; if (l) { d.color.setRGB(...l.c); d.position.copy(l.dir).multiplyScalar(1).add(d.target.position); if (d.shadow) d.shadow.radius = 2 + l.angle * 14; } });
    this.relight = true; this.still = 0; this.resample();
  }
  resample() { this.gift.updateMatrixWorld(true); for (const p of this.planes || [this.ground]) p.sample(this.gift.matrixWorld); }
  dirty() { for (const p of this.planes || [this.ground]) p.dirty(); }

  resize(w, h, dpr) {
    this.w = w; this.h = h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.motes.material.uniforms.px.value = dpr * Math.min(w, h) / 390; if (this.mode === 'plate') this.frame();
  }
  /* The picture is square. Show the part of it that fills this screen; the gift is cropped with exactly the same numbers. */
  frame() {
    const a = this.w / this.h, z = this.view.zoom, e = this.back.material.uniforms.e.value, f = this.back.material.uniforms.f.value, base = a < 1 ? [a, 1] : [1, 1 / a];
    e.set(base[0] / z, base[1] / z); const cl = (v, m) => Math.max(-m, Math.min(m, v)); f.set(cl(this.view.x, 1 - e.x), cl(this.view.y, 1 - e.y));
    this.camera.aspect = 1; this.camera.updateProjectionMatrix(); const m = new T.Matrix4().set(1 / e.x, 0, 0, -f.x / e.x, 0, 1 / e.y, 0, -f.y / e.y, 0, 0, 1, 0, 0, 0, 0, 1);
    // clip-space crop: x' = (x - f.x * w) / e.x
    m.elements[8] = 0; const p = this.camera.projectionMatrix, c = new T.Matrix4().set(1 / e.x, 0, 0, -f.x / e.x, 0, 1 / e.y, 0, -f.y / e.y, 0, 0, 1, 0, 0, 0, 0, 1); p.premultiply(c); this.camera.projectionMatrixInverse.copy(p).invert();
  }
  project(v) { const p = v.clone().project(this.camera); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h }; }
  ray(x, y) { const n = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.camera).sub(this.camera.position).normalize(); return new T.Ray(this.camera.position.clone(), n); }
  render(dt, time, moving, xrFrame) {
    const u = this.back.material.uniforms; if (u.k.value < 1) u.k.value = Math.min(1, u.k.value + dt / .7); u.time.value = time; this.motes.material.uniforms.time.value = time;
    this.tick = (this.tick || 0) + 1; const soft = () => this.planes.forEach((p, i) => { if (i && (this.bare || (moving && (this.tick + i) % 3))) return; p.step(this.gift, moving); });
    if (!xrFrame || !this.renderer.xr.isPresenting) soft(); else { const xr = this.renderer.xr; xr.enabled = false; soft(); xr.enabled = true; }
    if (moving || (this.still = (this.still || 0) + 1) < 4 || this.relight) this.renderer.shadowMap.needsUpdate = true; if (moving) this.still = 0; this.relight = false;
    this.renderer.render(this.scene, this.camera);
  }
}
export { PlaneShadow, T };
