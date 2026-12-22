// The look: toon light, ink lines, wet paint, bloom, film.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { F } from './paint.js';

const steps = new Uint8Array([70, 130, 200, 255]);
const ramp = new THREE.DataTexture(steps, 4, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;

export function toon(color = 0xffffff, o = {}) {
  const { rim = 0x9fc8ff, rimPower = 0.35, sway = 0, ...rest } = o;
  const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...rest });
  const rc = new THREE.Color(rim);
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = { value: rc }; s.uniforms.uRimP = { value: rimPower };
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform vec3 uRim; uniform float uRimP;\nvoid main() {')
      .replace('#include <opaque_fragment>', `
        float rimV = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += uRim * smoothstep(0.25, 0.7, rimV) * uRimP;
        #include <opaque_fragment>`);
    if (sway) {
      s.uniforms.uTime = clock;
      s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uTime;\nvoid main() {')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z;
          #else
            float ph = 0.0;
          #endif
          float br = 1.0 + ${sway.toFixed(3)} * sin(uTime * 1.7 + ph);
          transformed.xz *= br; transformed.y *= 2.0 - br;`);
    }
  };
  m.customProgramCacheKey = () => 'toon' + sway;
  return m;
}
export const glow = (color, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
export const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, ...o });

export const clock = { value: 0 };

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;

// Painted sky dome. wild=0 is a quiet stage cloth; wild=1 is the cloth coming alive.
export function skyDome(c, wild = 0.2, stars = 1) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTime: clock, uWild: { value: wild }, uStars: { value: stars },
      a: { value: new THREE.Color(c[0]) }, b: { value: new THREE.Color(c[1]) }, d: { value: new THREE.Color(c[2]) }, e: { value: new THREE.Color(c[3]) },
    },
    vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform float uTime,uWild,uStars; uniform vec3 a,b,d,e; ${NOISE}
    void main(){
      vec3 n=normalize(v);
      // seamless octahedral-ish mapping, so there is no seam behind you
      vec2 p=n.xz/(1.0+abs(n.y))*3.0;
      float t=uTime*(.02+.05*uWild);
      vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t));
      vec2 r=vec2(fbm(p+3.*uWild*q+vec2(1.7,9.2)+t*1.4),fbm(p+3.*uWild*q+vec2(8.3,2.8)-t));
      float f=fbm(p+(1.+3.*uWild)*r);
      float up=smoothstep(-.08,.85,n.y);
      vec3 col=mix(b,a,up);
      col=mix(col,d,smoothstep(.42,.75,f)*(.35+.65*uWild));
      col=mix(col,e,smoothstep(.55,.95,r.x*1.15)*(.2+.6*uWild));
      // brush ridges
      col*=.88+.24*smoothstep(.3,.7,fract(f*(7.+9.*uWild)));
      vec2 g=p*16.; vec2 id=floor(g); vec2 o=fract(g)-.5; float h=hash(id);
      float tw=.6+.4*sin(uTime*2.+h*40.);
      float st=smoothstep(.16*h,.0,length(o-(vec2(hash(id+3.),hash(id+7.))-.5)*.6))*step(.72,h)*tw;
      col+=vec3(1.,.93,.7)*st*2.2*uStars*smoothstep(.02,.3,n.y);
      gl_FragColor=vec4(col,1.);
    }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 32), m);
  s.frustumCulled = false; s.renderOrder = -10; s.userData.sky = true;
  return s;
}

// Portal cloth used by the cinema screen: film on one side, vortex on the other.
export function portalMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uOpen: { value: 0 }, uTime: clock },
    vertexShader: 'varying vec2 u; uniform float uOpen,uTime; void main(){ u=uv; vec3 p=position; p.z+=uOpen*.35*sin(uv.x*9.+uTime*3.)*sin(uv.y*7.-uTime*2.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D map; uniform float uOpen,uTime; ${NOISE}
    void main(){
      vec2 c=(u-.5)*vec2(1.6,1.); float r=length(c), a=atan(c.y,c.x);
      vec2 w=u; w+= uOpen*.05*vec2(sin(u.y*18.+uTime*4.),cos(u.x*16.-uTime*3.));
      vec3 film=texture2D(map,w).rgb*.78;
      float s=a+3./(r+.12)+uTime*1.6;
      float f=fbm(vec2(cos(s),sin(s))*1.8+r*4.-uTime*.8);
      vec3 v=mix(vec3(.05,.01,.22),vec3(.03,.5,.52),smoothstep(.3,.55,f));
      v=mix(v,vec3(.85,.14,.4),smoothstep(.5,.68,f)); v=mix(v,vec3(1.,.85,.45)*1.5,smoothstep(.7,.9,f)*.7+smoothstep(.13,.0,r));
      float m=smoothstep(uOpen*1.25,uOpen*1.25-.22,r)*step(.001,uOpen);
      gl_FragColor=vec4(mix(film,v,m)+vec3(1.,.8,.4)*smoothstep(.12,.0,abs(r-uOpen*1.15))*min(1.,uOpen*3.)*1.3,1.);
    }`,
  });
}

const quadVS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';

// Renders the scene, then repaints it: Kuwahara filter for brushwork, depth for ink.
class PaintPass extends Pass {
  constructor(scene, camera, samples) {
    super();
    this.scene = scene; this.camera = camera;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4);
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        t: { value: this.rt.texture }, d: { value: this.rt.depthTexture }, px: { value: new THREE.Vector2() },
        near: { value: 0.1 }, far: { value: 900 }, uPaint: { value: 1 }, uInk: { value: 1 }, uScale: { value: 1 },
      },
      defines: { R: 3 },
      vertexShader: quadVS,
      fragmentShader: `varying vec2 vUv; uniform sampler2D t,d; uniform vec2 px; uniform float near,far,uPaint,uInk,uScale;
      float dep(vec2 u){ float z=texture2D(d,u).r; return near*far/(far-z*(far-near)); }
      void sect(vec2 a,vec2 b,inout vec3 bm,inout float bv){
        vec3 m=vec3(0.),s=vec3(0.); float n=0.;
        for(int i=0;i<=R;i++) for(int j=0;j<=R;j++){ vec3 c=min(texture2D(t,vUv+(a*float(i)+b*float(j))*px*uScale).rgb,vec3(6.)); m+=c; s+=c*c; n+=1.; }
        m/=n; s=abs(s/n-m*m); float v=s.r+s.g+s.b; if(v<bv){ bv=v; bm=m; }
      }
      void main(){
        vec3 src=texture2D(t,vUv).rgb; vec3 col=src;
        #if R > 0
        vec3 bm=src; float bv=1e9;
        sect(vec2(1,0),vec2(0,1),bm,bv); sect(vec2(-1,0),vec2(0,1),bm,bv); sect(vec2(1,0),vec2(0,-1),bm,bv); sect(vec2(-1,0),vec2(0,-1),bm,bv);
        col=mix(src,bm,uPaint);
        #endif
        float c=dep(vUv); vec2 o=px*uScale*1.1;
        float e=abs(dep(vUv+vec2(o.x,0))+dep(vUv-vec2(o.x,0))-2.*c)+abs(dep(vUv+vec2(0,o.y))+dep(vUv-vec2(0,o.y))-2.*c);
        float ink=smoothstep(.05,.16,e/c)*smoothstep(130.,40.,c)*uInk;
        float bright=smoothstep(1.2,2.2,max(col.r,max(col.g,col.b)));
        col=mix(col,vec3(.055,.02,.1),ink*.88*(1.-bright));
        gl_FragColor=vec4(col,1.);
      }`,
    });
    this.fsq = new FullScreenQuad(this.mat);
  }
  setSize(w, h) {
    this.rt.setSize(w, h); this.mat.uniforms.px.value.set(1 / w, 1 / h);
    this.mat.uniforms.uScale.value = Math.max(0.7, h / 1080);
  }
  render(renderer, writeBuffer) {
    this.mat.uniforms.near.value = this.camera.near; this.mat.uniforms.far.value = this.camera.far;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene.current, this.camera);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsq.render(renderer);
  }
}

const Finish = {
  uniforms: {
    tDiffuse: { value: null }, uTime: clock, uIris: { value: 0 }, uIrisC: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1.6 },
    uFilm: { value: 0.5 }, uHurt: { value: 0 }, uWarp: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSat: { value: 0.98 },
    uExp: { value: 1 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime,uIris,uAspect,uFilm,uHurt,uWarp,uFlash,uSat,uExp; uniform vec2 uIrisC; uniform vec3 uTint;
  ${NOISE}
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    float fr=floor(uTime*18.);
    vec2 u=vUv; u+=uFilm*.0011*vec2(hash(vec2(fr,1.))-.5,hash(vec2(fr,2.))-.5);
    vec2 c=vUv-.5; float r2=dot(c,c);
    if(uWarp>0.){ float a=uWarp*(2.2*(.5-length(c))+.35*sin(uTime*3.+length(c)*18.)); mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); u=.5+m*c*(1.-.25*uWarp); }
    // hand-tinting never quite lined up with the picture
    vec2 off=c*(.0016*uFilm+.02*uWarp+.007*uHurt);
    vec3 col=vec3(texture2D(tDiffuse,u+off).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-off).b);
    if(uWarp>0.){ float h=uTime*1.5+length(c)*6.; vec3 k=vec3(.577); float cs=cos(h*uWarp),sn=sin(h*uWarp); col=mix(col,abs(col*cs+cross(k,col)*sn+k*dot(k,col)*(1.-cs)),min(1.,uWarp)); }
    col=mix(col,vec3(dot(col,vec3(.3,.55,.15))),.10); col=aces(col*uExp*uTint*.92)+vec3(.006,.002,.014);
    float l=dot(col,vec3(.299,.587,.114)); col=max(vec3(0.),mix(vec3(l),col,uSat));
    col*=1.-1.15*r2*(1.+uFilm*.5);
    col*=1.-uFilm*.07*hash(vec2(fr,9.));
    col+=(hash(vUv*vec2(913.,717.)+fr)-.5)*.055*uFilm;
    float sx=hash(vec2(floor(fr/5.),4.)); col+=uFilm*.09*smoothstep(.0011,0.,abs(vUv.x-sx))*step(.72,hash(vec2(fr,6.)));
    col=mix(col,vec3(.75,.05,.12),uHurt*smoothstep(.12,.5,r2)*1.2);
    col=mix(col,vec3(1.,.96,.86),uFlash);
    float ir=length((vUv-uIrisC)*vec2(uAspect,1.)); float R=(1.-uIris)*1.25;
    col*=smoothstep(R,R-.012,ir)*step(uIris,.999);
    col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));
    gl_FragColor=vec4(col,1.);
  }`,
};

export class View {
  constructor(el) {
    this.q = new URLSearchParams(location.search).get('q') || localStorage.getItem('eom-q') || 'high';
    this.chosen = this.q !== 'high' || !!localStorage.getItem('eom-q');
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    el.prepend(r.domElement);
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.1, 900);
    this.holder = { current: new THREE.Scene() };
    this.build();
    addEventListener('resize', () => this.resize());
  }
  build() {
    const hi = this.q === 'high', lo = this.q === 'low';
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
    this.paint = new PaintPass(this.holder, this.camera, lo ? 0 : 4);
    this.paint.mat.defines.R = lo ? 0 : hi ? 3 : 2;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.55, 0.6, 0.95);
    this.finish = new ShaderPass(Finish);
    this.composer.addPass(this.paint); this.composer.addPass(this.bloom); this.composer.addPass(this.finish);
    this.u = this.finish.uniforms;
    this.resize();
  }
  setQuality(q, chosen = true) { this.q = q; if (chosen) { this.chosen = true; localStorage.setItem('eom-q', q); } const old = this.u; this.build(); for (const k of ['uFilm', 'uIris', 'uExp', 'uSat']) this.u[k].value = old[k].value; }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight);
    const cap = this.q === 'high' ? 1.25 : this.q === 'low' ? 0.75 : 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio * (this.q === 'low' ? 0.75 : 1), cap));
    this.renderer.setSize(w, h); this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.u.uAspect.value = w / h; this.stale = true;
  }
  setScene(s) { this.holder.current = s; }
  render() { this.composer.render(); }
}

// Coloured smoke, sparks and tracers, all pooled.
export class FX {
  constructor() {
    this.group = new THREE.Group();
    this.p = [];
    const mk = (map, add) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.visible = false; s.userData.life = 0; this.group.add(s); return s; };
    this.puffs = Array.from({ length: 130 }, () => mk(F.puff(), false));
    this.sparks = Array.from({ length: 240 }, () => mk(F.glow(), true));
    this.stars = Array.from({ length: 40 }, () => mk(F.star(), false));
    this.i = { puffs: 0, sparks: 0, stars: 0, tr: 0, li: 0 };
    const tg = new THREE.CylinderGeometry(0.035, 0.012, 1, 6, 1, true); tg.rotateX(Math.PI / 2); tg.translate(0, 0, 0.5);
    this.tracers = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.userData.life = 0; this.group.add(m); return m; });
    this.lights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.6); l.userData.k = 0; this.group.add(l); return l; });
    this.shake = 0; this.stop = 0;
  }
  one(kind, pos, o) {
    const a = this[kind], s = a[this.i[kind]++ % a.length];
    s.position.copy(pos); s.material.color.set(o.color ?? 0xffffff); if (o.k) s.material.color.multiplyScalar(o.k);
    s.visible = true; s.material.rotation = Math.random() * 6.3; s.scale.setScalar(o.size);
    Object.assign(s.userData, { life: o.life, max: o.life, size: o.size, grow: o.grow ?? 0, vel: o.vel ?? new THREE.Vector3(), g: o.g ?? 0, drag: o.drag ?? 2, a: o.a ?? 1, spin: (Math.random() - 0.5) * (o.spin ?? 1) });
    return s;
  }
  smoke(pos, colors, n = 9, size = 1.1, spd = 3) {
    for (let i = 0; i < n; i++) this.one('puffs', pos, { color: colors[i % colors.length], size: size * (0.6 + Math.random() * 0.7), life: 0.7 + Math.random() * 0.6, grow: 1.6, a: 0.95, drag: 2.8, vel: new THREE.Vector3((Math.random() - 0.5) * spd * 2, Math.random() * spd * 1.3, (Math.random() - 0.5) * spd * 2) });
  }
  spark(pos, color, n = 8, spd = 7, size = 0.22) {
    for (let i = 0; i < n; i++) this.one('sparks', pos, { color, k: 2.5, size: size * (0.5 + Math.random()), life: 0.25 + Math.random() * 0.35, g: 14, drag: 1, vel: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5).multiplyScalar(spd * 2) });
  }
  burst(pos, n = 6) { for (let i = 0; i < n; i++) this.one('stars', pos, { color: 0xffffff, size: 0.35, life: 0.9, g: 9, drag: 0.6, spin: 9, vel: new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 5, (Math.random() - 0.5) * 8) }); }
  tracer(a, b, color, w = 1, k = 2.5) {
    const t = this.tracers[this.i.tr++ % this.tracers.length];
    t.position.copy(a); t.lookAt(b); t.scale.set(w, w, a.distanceTo(b)); t.material.color.set(color).multiplyScalar(k); t.visible = true; t.userData.life = t.userData.max = 0.09;
  }
  light(pos, color, k = 40) { const l = this.lights[this.i.li++ % this.lights.length]; l.position.copy(pos); l.color.set(color); l.intensity = l.userData.k = k; }
  boom(pos, colors, size = 1) {
    this.smoke(pos, colors, 16, 2.2 * size, 6 * size); this.spark(pos, colors[0], 26, 13 * size, 0.4); this.burst(pos, 9); this.light(pos, colors[0], 160 * size); this.shake = Math.max(this.shake, 0.5 * size);
  }
  update(dt) {
    for (const k of ['puffs', 'sparks', 'stars']) for (const s of this[k]) {
      const u = s.userData; if (u.life <= 0) continue;
      u.life -= dt; if (u.life <= 0) { s.visible = false; continue; }
      const f = u.life / u.max; u.vel.multiplyScalar(Math.max(0, 1 - u.drag * dt)); u.vel.y -= u.g * dt;
      s.position.addScaledVector(u.vel, dt); s.scale.setScalar(u.size * (1 + u.grow * (1 - f))); s.material.opacity = u.a * Math.min(1, f * 2); s.material.rotation += u.spin * dt;
    }
    for (const t of this.tracers) { if (t.userData.life <= 0) continue; t.userData.life -= dt; t.visible = t.userData.life > 0; t.material.opacity = Math.max(0, t.userData.life / t.userData.max); }
    for (const l of this.lights) { l.userData.k *= Math.max(0, 1 - 9 * dt); l.intensity = l.userData.k < 0.2 ? 0 : l.userData.k; }
    this.shake = Math.max(0, this.shake - dt * 1.8);
  }
}
