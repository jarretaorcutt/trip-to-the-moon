// The shopper, and the things that climb out of the film. All fronts face -Z.
import * as THREE from 'three';
import { toon, glow, clock } from './render.js';
import { T, F } from './paint.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDamp = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };

const G = {
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 6, 12),
  sph: (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b),
  cyl: (a, b, h, s = 16, o = false) => new THREE.CylinderGeometry(a, b, h, s, 1, o),
};
function add(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = o.shadow !== false;
  if (o.r) m.rotation.set(...o.r); if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  parent.add(m); return m;
}
const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// ---------- the umbrella ----------
export function makeUmbrella() {
  const g = new THREE.Group();
  add(g, G.cyl(0.016, 0.016, 1.15, 8), toon(0x4a2a1c), 0, -0.45, 0);
  add(g, new THREE.TorusGeometry(0.07, 0.018, 8, 14, Math.PI), toon(0xd9a441, { emissive: 0x3a2404 }), 0.07, 0.12, 0, { r: [0, 0, 0] });
  const canopy = joint(g, 0, -0.98, 0);
  const cg = new THREE.ConeGeometry(0.82, 0.62, 8, 4, true); cg.rotateX(Math.PI); cg.translate(0, 0.31, 0);
  const p = cg.attributes.position; // belly out the ribs
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.35 * Math.sin((y / 0.62) * Math.PI); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  cg.computeVertexNormals();
  const cloth = toon(0x7a2fb0, { side: THREE.DoubleSide, rim: 0xffb0f0, rimPower: 0.6 });
  add(canopy, cg, cloth);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(canopy, G.sph(0.028, 8, 6), toon(0xffd070), Math.cos(a) * 0.82, 0.62, Math.sin(a) * 0.82); }
  const tip = add(g, G.sph(0.04, 10, 8), glow(0x8ff0ff, 2.2), 0, -1.08, 0, { shadow: false });
  g.userData = { canopy, tip, open: 0 };
  canopy.scale.set(0.1, 1.05, 0.1);
  return g;
}

// ---------- hero ----------
export class Hero {
  constructor() {
    const g = this.g = new THREE.Group();
    const coat = toon(0x1f7a68, { rim: 0xffe0a0, rimPower: 0.55, side: THREE.DoubleSide }), coatD = toon(0x155246, { rim: 0xffe0a0, side: THREE.DoubleSide }), skin = toon(0xf0bd98, { rim: 0xffe8d0 }),
      felt = toon(0x2c2438, { rim: 0xc0a0ff, rimPower: 0.5 }), wool = toon(0xd62f45, { rim: 0xffc0a0 }), trou = toon(0x54466e), boot = toon(0x33201c), brass = toon(0xe8b04a, { emissive: 0x3a2404 });
    this.hips = joint(g, 0, 0.95, 0);
    this.body = joint(this.hips, 0, 0, 0);
    const pts = [[0.2, -0.02], [0.23, 0.1], [0.21, 0.25], [0.26, 0.45], [0.25, 0.56], [0.12, 0.64], [0, 0.65]].map((q) => new THREE.Vector2(...q));
    add(this.body, new THREE.LatheGeometry(pts, 18), coat, 0, 0, 0, { s: [1.12, 1, 0.82] });
    for (let i = 0; i < 4; i++) add(this.body, G.sph(0.022, 8, 6), brass, -0.05, 0.12 + i * 0.12, -0.2);
    add(this.body, G.cyl(0.235, 0.235, 0.06, 18), boot, 0, 0.04, 0, { s: [1.1, 1, 0.85] });
    // coat tails: four panels that swing
    this.tails = [];
    for (const [x, z, ry] of [[-0.13, 0.13, 0.35], [0.13, 0.13, -0.35], [-0.2, -0.04, 1.25], [0.2, -0.04, -1.25]]) {
      const j = joint(this.body, x, 0.04, z); j.rotation.order = 'YXZ'; j.rotation.y = ry;
      const pg = new THREE.PlaneGeometry(0.3, 0.62, 3, 5); pg.translate(0, -0.31, 0);
      const pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const k = -pp.getY(i) / 0.62; pp.setX(i, pp.getX(i) * (1 + k * 0.45)); pp.setZ(i, 0.05 * Math.cos(pp.getX(i) * 8)); }
      pg.computeVertexNormals(); add(j, pg, i4(this.tails.length) ? coat : coatD); this.tails.push(j);
    }
    // head
    this.head = joint(this.body, 0, 0.66, 0);
    add(this.head, G.cyl(0.07, 0.08, 0.12, 10), skin, 0, 0.02, 0);
    add(this.head, G.sph(0.155), skin, 0, 0.19, 0, { s: [0.92, 1.08, 0.98] });
    add(this.head, G.sph(0.034, 8, 6), skin, 0, 0.18, -0.16);
    for (const s of [-1, 1]) {
      add(this.head, G.sph(0.022, 8, 6), toon(0x1a1020), s * 0.055, 0.215, -0.142);
      add(this.head, G.cap(0.02, 0.07), toon(0x5a2e1c), s * 0.045, 0.125, -0.152, { r: [0, 0, s * 1.25] });
      add(this.head, G.sph(0.035, 8, 6), skin, s * 0.148, 0.19, 0);
    }
    add(this.head, G.sph(0.152), toon(0x5a2e1c), 0, 0.2, 0.05, { s: [1.0, 0.95, 0.85] });
    add(this.head, G.sph(0.172, 20, 10, 0, 6.3, 0, 1.6), felt, 0, 0.3, 0, { s: [1, 1.0, 1.08] });
    add(this.head, G.cyl(0.255, 0.265, 0.022, 22), felt, 0, 0.292, 0, { s: [0.95, 1, 1.12], r: [0.06, 0, 0] });
    add(this.head, G.cyl(0.176, 0.176, 0.045, 20), toon(0xb02840), 0, 0.325, 0, { s: [1, 1, 1.08] });
    add(this.head, G.cap(0.016, 0.07), toon(0x3f9a4a), 0.17, 0.35, -0.03, { r: [0.4, 0, -0.5] }); // sprig of holly
    add(this.head, G.sph(0.024, 8, 6), toon(0xff3040), 0.185, 0.325, -0.05);
    // scarf
    add(this.body, new THREE.TorusGeometry(0.115, 0.05, 8, 16), wool, 0, 0.64, 0, { r: [Math.PI / 2, 0, 0], s: [1.1, 1, 1.4] });
    this.scarf = []; this.scarfG = new THREE.Group();
    for (let i = 0; i < 8; i++) { const m = add(this.scarfG, new THREE.BoxGeometry(0.15 - i * 0.004, 0.035, 0.2), i % 2 ? wool : toon(0xf4e6c8), 0, 0, 0); this.scarf.push({ m, p: V() }); }
    // arms and legs
    this.arm = {}; this.leg = {};
    for (const [n, s] of [['l', -1], ['r', 1]]) {
      const a = this.arm[n] = joint(this.body, s * 0.29, 0.53, 0); a.rotation.order = 'YXZ';
      add(a, G.sph(0.095, 12, 10), coat); add(a, G.cap(0.075, 0.2), coat, 0, -0.15, 0);
      const f = a.userData.fore = joint(a, 0, -0.29, 0); add(f, G.cap(0.066, 0.17), coat, 0, -0.12, 0); add(f, G.cyl(0.085, 0.085, 0.06, 12), brass, 0, -0.22, 0); add(f, G.sph(0.062, 12, 10), toon(0x6a3a28), 0, -0.29, 0);
      const l = this.leg[n] = joint(this.hips, s * 0.115, 0, 0); add(l, G.cap(0.09, 0.28), trou, 0, -0.22, 0);
      const k = l.userData.shin = joint(l, 0, -0.44, 0); add(k, G.cap(0.072, 0.26), trou, 0, -0.18, 0); add(k, G.cyl(0.085, 0.09, 0.2, 12), boot, 0, -0.34, 0); add(k, G.cap(0.072, 0.14), boot, 0, -0.45, -0.07, { r: [Math.PI / 2, 0, 0] });
    }
    this.umb = makeUmbrella(); this.umb.position.y = -0.29; this.arm.r.userData.fore.add(this.umb);
    this.gift = joint(this.arm.l.userData.fore, -0.02, -0.42, 0);
    add(this.gift, new THREE.BoxGeometry(0.34, 0.26, 0.3), toon(0xc8283c)); add(this.gift, new THREE.BoxGeometry(0.35, 0.27, 0.06), brass); add(this.gift, new THREE.BoxGeometry(0.06, 0.27, 0.31), brass);
    this.phase = 0; this.aimW = 0; this.kick = 0; this.lean = 0; this.fall = 0; this.land = 0; this.air = 0; this.wasAir = false; this.time = 0;
  }
  muzzle(out) { return this.umb.userData.tip.getWorldPosition(out); }
  update(dt, s) { // s: {pos, yaw, speed, side, grounded, vy, aim, pitch, dash, armed, relYaw}
    this.time += dt; const t = this.time, g = this.g;
    g.position.copy(s.pos); g.rotation.y = s.yaw;
    const run = clamp(s.speed / 9, 0, 1.25);
    const prev = this.phase; this.phase += dt * (5 + s.speed * 0.95) * (s.speed > 0.4 ? 1 : 0);
    if (s.grounded && Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI) && run > 0.3) s.onStep?.();
    const ph = this.phase, sw = Math.sin(ph) * run;
    this.air = damp(this.air, s.grounded ? 0 : 1, 14, dt);
    if (s.grounded && this.wasAir) this.land = 1; this.wasAir = !s.grounded; this.land = damp(this.land, 0, 9, dt);
    this.aimW = damp(this.aimW, s.aim ? 1 : 0, 16, dt); this.kick = damp(this.kick, 0, 14, dt);
    this.lean = damp(this.lean, s.side ?? 0, 9, dt);
    const back = s.backward ? -1 : 1;
    for (const [n, k] of [['l', 1], ['r', -1]]) {
      const L = this.leg[n], w = Math.sin(ph) * k * run;
      L.rotation.x = lerp(w * 0.95 * back, k > 0 ? 0.9 : -0.35, this.air) + this.land * 0.6;
      L.userData.shin.rotation.x = lerp(-Math.max(0, Math.cos(ph) * -k * back) * 1.25 * run - 0.06, k > 0 ? -1.2 : -0.7, this.air) - this.land * 1.1;
    }
    this.hips.position.y = 0.95 + Math.abs(Math.cos(ph)) * 0.05 * run - this.land * 0.2 + Math.sin(t * 2) * 0.006;
    this.body.rotation.set(-0.2 * run * back * (1 - this.aimW * 0.6) - (s.dash ? 0.5 : 0), sw * 0.12, -this.lean * 0.05);
    this.hipTurn = damp(this.hipTurn ?? 0, s.aim ? -(s.side ?? 0) * back * 0.8 : 0, 10, dt); this.hips.rotation.y = this.hipTurn; this.body.rotation.y -= this.hipTurn;
    this.head.rotation.set((s.pitch ?? 0) * 0.5 * this.aimW + 0.1 * run, 0, this.lean * 0.1);
    const R = this.arm.r, L = this.arm.l;
    const pitch = s.pitch ?? 0;
    R.rotation.x = lerp(s.armed ? 0.35 - sw * 0.8 : 0.25 - sw * 0.6, Math.PI / 2 + pitch - this.body.rotation.x + this.kick * 0.3, this.aimW);
    R.rotation.y = lerp(0, 0.06, this.aimW); R.rotation.z = lerp(0.1, 0, this.aimW);
    R.userData.fore.rotation.x = lerp(0.25, 0.02, this.aimW);
    // carried like a cane when not in use
    this.umb.rotation.x = lerp(-0.35, 0, this.aimW);
    L.rotation.x = lerp(sw * 0.95 + this.air * 0.6, 0.9 + pitch * 0.5, this.aimW * 0.7); L.rotation.z = lerp(-0.12, 0.15, this.aimW) - this.air * 0.7;
    L.userData.fore.rotation.x = lerp(0.35 + run * 0.7, 1.0, this.aimW);
    if (this.gift.visible) { L.rotation.x = 0.35 + sw * 0.12; L.userData.fore.rotation.x = 1.15; this.gift.rotation.x = -1.5; }
    const u = this.umb.userData; u.open = damp(u.open, 0, 7, dt);
    const o = Math.min(1, u.open); u.canopy.scale.set(0.1 + o * 1.0, 1.05 - o * 0.35, 0.1 + o * 1.0);
    this.tails.forEach((j, i) => { j.rotation.x = 0.12 + run * 0.75 * (i < 2 ? 1 : 0.45) + Math.sin(ph * 2 + i) * 0.13 * run + this.air * clamp(-s.vy * 0.09, -0.3, 1.1) + Math.sin(t * 1.7 + i) * 0.03; });
    // collapse
    g.rotation.x = 0; if (this.fall > 0) { g.rotation.order = 'YXZ'; g.rotation.x = this.fall * 1.5; g.position.y += this.fall * 0.18; }
    // scarf follows through the air
    g.updateMatrixWorld(true);
    const root = this.body.localToWorld(V(0.07, 0.62, 0.17)); let prevP = root;
    const dir = V(Math.sin(s.yaw), -0.55, Math.cos(s.yaw)).normalize();
    this.scarf.forEach((c, i) => {
      if (c.p.lengthSq() === 0 || c.p.distanceTo(root) > 4) c.p.copy(root).addScaledVector(dir, 0.15 * i);
      c.p.y -= dt * (3.2 - run * 2.2); c.p.x += Math.sin(t * 5 + i * 0.8) * 0.006 * (1 + run); c.p.addScaledVector(dir, dt * 0.8);
      const d = c.p.clone().sub(prevP); d.setLength(0.155); c.p.copy(prevP).add(d);
      c.m.position.copy(prevP).addScaledVector(d, 0.5); c.m.lookAt(c.p); prevP = c.p;
    });
  }
}
function i4(n) { return n < 2; }

// ---------- monsters ----------
export const flashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.95, 0.72) });
let mats;
const M = () => mats ||= {
  shell: toon(0xffffff, { map: T.chitin(), rim: 0xd0ffb0, rimPower: 0.7 }), shellB: toon(0xe8a0ff, { map: T.chitin(), rim: 0xffc0ff, rimPower: 0.7 }), shellC: toon(0xffc070, { map: T.chitin(), rim: 0xffffc0, rimPower: 0.7 }),
  limb: toon(0x1d5a50, { rim: 0x9fffd0 }), claw: toon(0xe04a4a, { rim: 0xffd0a0, rimPower: 0.6 }), eye: glow(0xffe25a, 2.4), eyeHot: glow(0xff3020, 3.5),
  flesh: toon(0xffffff, { map: T.flesh(), rim: 0xc8b0ff, rimPower: 0.6 }), feeler: toon(0xff6f9c, { emissive: 0x501028, rim: 0xffd0e0, rimPower: 0.8 }), nail: toon(0x3a2a48), iron: toon(0x4a4468),
};

class Enemy {
  constructor(game, pos) { this.game = game; this.g = new THREE.Group(); this.pos = pos.clone(); this.vel = V(); this.yaw = 0; this.t = Math.random() * 9; this.state = 'rise'; this.st = 0; this.flash = 0; this.squash = 0; this.dead = false; this.grounded = false; game.world.scene.add(this.g); }
  finish() { this.meshes = []; this.g.traverse((o) => { if (o.isMesh && !o.userData.keep) { this.meshes.push(o); o.userData.mat = o.material; } }); }
  set(s) { this.state = s; this.st = 0; }
  hurt(d, dir, force = 2) {
    if (this.dead || this.state === 'rise' && this.st < 0.15) return;
    this.hp -= d; this.squash = 1; if (this.flash <= 0) for (const m of this.hitMeshes ??= this.meshes.filter((m) => { if (!this.sn) return true; for (let o = m; o; o = o.parent) if (o === this.sn) return true; return false; })) m.material = flashMat; // the big one lights up only at the feelers, or it turns into a white blob
    this.flash = 0.055;
    this.vel.addScaledVector(dir, force * (this.push ?? 1)); if (this.state === 'wind' && this.shove) { this.set('stun'); this.stunFor = 0.35; }
    if (this.hp <= 0) this.die(dir);
  }
  die() {
    this.dead = true; const c = this.pos.clone(); c.y += this.h * 0.55; const G2 = this.game;
    G2.fx.smoke(c, this.smoke, this.big ? 26 : 13, this.big ? 2.6 : 1.35, this.big ? 7 : 4); G2.fx.burst(c, this.big ? 16 : 5); G2.fx.light(c, this.smoke[0], this.big ? 90 : 18); G2.sound.fx(this.big ? 'boom' : 'puff');
    G2.onKill(this, c); this.g.removeFromParent(); this.g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
  base(dt) {
    this.t += dt; this.st += dt; if (this.flash > 0) { this.flash -= dt; if (this.flash <= 0) for (const m of this.meshes) m.material = m.userData.mat; }
    this.squash = damp(this.squash, 0, 12, dt); const q = this.squash; this.g.scale.set(1 + q * 0.16, 1 - q * 0.14, 1 + q * 0.16).multiplyScalar(this.scale ?? 1);
    this.g.position.copy(this.pos); this.g.rotation.y = this.yaw;
  }
  toP() { return this.game.pos.clone().sub(this.pos); }
  walk(dt, grav = 24) {
    this.vel.y -= grav * dt; this.pos.addScaledVector(this.vel, dt);
    this.hitWall = this.game.world.collide(this.pos, this.r, this.h, this);
    const f = this.game.world.floor(this.pos.x, this.pos.z, this.pos.y + 0.5);
    if (this.pos.y <= f) { this.pos.y = f; if (this.vel.y < 0) this.vel.y = 0; this.grounded = true; } else this.grounded = this.pos.y - f < 0.06;
  }
  crowd(dt) { for (const e of this.game.enemies) { if (e === this || e.dead) continue; const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz), m = this.r + e.r + 0.25; if (d < m && d > 0.001) { this.pos.x += dx / d * (m - d) * 6 * dt; this.pos.z += dz / d * (m - d) * 6 * dt; } } }
}

export class Selenite extends Enemy {
  constructor(game, pos, o = {}) {
    super(game, pos); this.hp = 44; this.wait = 0; this.r = 0.42; this.h = 1.75; this.kind = 'selenite'; this.speed = 5 + Math.random() * 1.2; this.ring = 4.8 + Math.random() * 2.4; this.scale = 0.96 + Math.random() * 0.16;
    const v = Math.floor(Math.random() * 3); this.smoke = [[0x58f0b0, 0xc8ffb0, 0x2f9a8a], [0xe080ff, 0xffb0e8, 0x7a4ad0], [0xffb040, 0xffe890, 0xe85a3a]][v];
    const m = M(), sh = [m.shell, m.shellB, m.shellC][v], g = this.g;
    this.b = joint(g, 0, 0.82, 0); this.b.rotation.x = -0.35;
    add(this.b, G.sph(0.25), sh, 0, 0.16, 0, { s: [0.95, 1.35, 0.9] }); add(this.b, G.sph(0.19), m.limb, 0, -0.1, 0.03);
    for (let i = 0; i < 3; i++) add(this.b, new THREE.ConeGeometry(0.065, 0.24, 6), m.claw, 0, 0.34 - i * 0.19, 0.22, { r: [1.9, 0, 0] });
    this.hd = joint(this.b, 0, 0.56, -0.06); add(this.hd, G.sph(0.27), sh, 0, 0.1, 0, { s: [1, 1.05, 0.92] });
    for (const s of [-1, 1]) {
      add(this.hd, G.sph(0.095, 12, 10), m.eye, s * 0.13, 0.13, -0.19, { s: [1, 1.25, 0.6], shadow: false }); add(this.hd, G.sph(0.038, 8, 6), toon(0x180818), s * 0.125, 0.12, -0.25);
      add(this.hd, new THREE.ConeGeometry(0.03, 0.42, 6), m.limb, s * 0.14, 0.43, 0, { r: [-0.25, 0, -s * 0.45] }); add(this.hd, G.sph(0.05, 8, 6), m.claw, s * 0.235, 0.63, 0.05);
      add(this.hd, new THREE.ConeGeometry(0.035, 0.15, 6), m.claw, s * 0.07, -0.09, -0.21, { r: [2.6, 0, s * 0.35] });
    }
    this.A = []; this.L = [];
    for (const s of [-1, 1]) {
      const a = joint(this.b, s * 0.25, 0.32, 0); add(a, G.cap(0.05, 0.3), m.limb, 0, -0.18, 0); const f = joint(a, 0, -0.38, 0); add(f, G.cap(0.045, 0.24), m.limb, 0, -0.13, 0);
      for (const q of [-1, 1]) add(f, new THREE.ConeGeometry(0.075, 0.36, 7), m.claw, q * 0.075, -0.42, 0, { r: [Math.PI, 0, q * 0.3] }); a.userData.f = f; this.A.push(a);
      const l = joint(g, s * 0.16, 0.8, 0); add(l, G.cap(0.06, 0.26), m.limb, 0, -0.17, 0); const k = joint(l, 0, -0.36, 0); add(k, G.cap(0.045, 0.28), m.limb, 0, -0.18, 0); add(k, G.sph(0.09, 8, 6), m.claw, 0, -0.4, -0.05, { s: [0.9, 0.5, 1.5] }); l.userData.k = k; this.L.push(l);
    }
    this.finish(); this.cool = 0.8 + Math.random(); this.side = Math.random() < 0.5 ? -1 : 1;
    if (o.leap) { this.vel.copy(o.leap); this.set('air'); }
  }
  update(dt) {
    const p = this.toP(), d = Math.hypot(p.x, p.z), dir = V(p.x, 0, p.z).normalize(), S = this.state; this.cool -= dt;
    this.yaw = angDamp(this.yaw, Math.atan2(-dir.x, -dir.z), S === 'leap' ? 1 : 11, dt);
    let run = 0, arm = 0.5;
    if (S === 'rise' || S === 'air') { arm = 2.6; if (this.grounded && this.st > 0.12) { this.set('chase'); this.game.fx.smoke(this.pos, [0xd8c8e8], 3, 0.6, 2); } }
    else if (S === 'chase') { // close in to a loose ring, circle there, and take a turn
      run = 1; const sp = this.speed, in_ = clamp((d - this.ring) * 0.8, -1, 1), side = d < this.ring + 3 ? this.side * 0.6 : 0, w = V(dir.x * in_ - dir.z * side, 0, dir.z * in_ + dir.x * side); if (this.cool <= 0) this.wait += dt;
      if (this.grounded) { this.vel.x = damp(this.vel.x, w.x * sp, 8, dt); this.vel.z = damp(this.vel.z, w.z * sp, 8, dt); }
      if (this.grounded && this.hitWall && this.st > 0.25) { if (d > this.ring + 1) this.vel.y = 9.5; else this.side *= -1; this.st = 0; }
      if (d < 7.5 && this.cool <= 0 && this.grounded && Math.abs(p.y) < 3 && this.game.mayAttack(this)) { this.set('wind'); this.game.sound.fx('spit', 0.8); }
    } else if (S === 'wind') { this.vel.x *= 0.8; this.vel.z *= 0.8; arm = 2.9; if (this.st > 0.62) { const k = Math.min(13, d / 0.48); this.vel.set(dir.x * k, 6, dir.z * k); this.set('leap'); this.hitDone = false; } }
    else if (S === 'leap') { arm = 1.7; if (!this.hitDone && d < 1.35 && Math.abs(p.y) < 1.5) { this.hitDone = true; this.game.hurt(10, this.pos); } if (this.grounded && this.st > 0.2) { this.set('rest'); } }
    else if (S === 'rest') { this.vel.x *= 0.86; this.vel.z *= 0.86; if (this.st > 0.9) { this.set('chase'); this.cool = 1.4 + Math.random() * 1.6; this.wait = 0; } }
    else if (S === 'stun') { arm = 2.4; if (this.grounded) { this.vel.x = damp(this.vel.x, 0, 5, dt); this.vel.z = damp(this.vel.z, 0, 5, dt); } if (this.st > this.stunFor) { this.set('chase'); this.cool = 0.8 + Math.random(); } }
    this.walk(dt); this.crowd(dt); this.base(dt);
    const ph = this.t * 13; const hot = S === 'wind';
    for (const i of [1, 6]) { const e = this.hd.children[i]; const want = hot ? M().eyeHot : M().eye; e.userData.mat = want; if (this.flash <= 0) e.material = want; }
    this.b.position.y = 0.82 + Math.abs(Math.sin(ph)) * 0.09 * run - (hot ? 0.25 : 0); this.b.rotation.x = -0.35 - (S === 'leap' ? 0.6 : 0) + (hot ? 0.3 : 0); this.hd.rotation.z = Math.sin(this.t * 3) * 0.16; this.hd.rotation.x = 0.3;
    this.A.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x = damp(a.rotation.x, arm + Math.sin(ph + i * Math.PI) * 0.5 * run, 16, dt); a.rotation.z = s * (0.35 + (hot ? 0.5 : 0)); a.userData.f.rotation.x = 0.7; });
    this.L.forEach((l, i) => { const w = Math.sin(ph + i * Math.PI) * run; l.rotation.x = (this.grounded ? 0.45 + w * 0.9 : 0.9 - i * 1.1) + (hot ? 0.5 : 0); l.userData.k.rotation.x = -0.75 - Math.max(0, -w) * 0.8 - (hot ? 0.7 : 0); });
  }
}

Selenite.prototype.shove = function (dir, force, secs) { this.vel.set(dir.x * force, 5.5, dir.z * force); this.grounded = false; this.pos.y += 0.08; this.set('stun'); this.stunFor = secs; };

export class PaperStar extends Enemy {
  constructor(game, pos, o = {}) {
    super(game, pos); this.hp = 26; this.r = 0.6; this.h = 1.2; this.kind = 'star'; this.home = o.home ?? pos.clone(); this.smoke = [0xffe070, 0xfff6c0, 0xff9a50];
    const hue = ['#ffe28a', '#ff9ab8', '#8ae8e0'][Math.floor(Math.random() * 3)];
    const mat = new THREE.MeshToonMaterial({ map: F.star(hue), alphaTest: 0.5, side: THREE.DoubleSide, emissiveMap: F.star(hue), emissive: 0x9a9a9a });
    this.pl = add(this.g, new THREE.PlaneGeometry(1.7, 1.7), mat, 0, 0.6, 0); this.pl.rotation.y = Math.PI;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: F.glow(), color: 0xffc860, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); this.halo.scale.setScalar(3); this.halo.position.y = 0.6; this.g.add(this.halo);
    const w = add(this.g, G.cyl(0.01, 0.01, 18, 4), toon(0xe8d8b0), 0, 10.2, 0, { shadow: false }); w.userData.keep = true; this.finish(); this.cool = 1.4 + Math.random() * 1.6; this.sd = Math.random() * 9;
  }
  update(dt) {
    const p = this.toP(); p.y += 0.6; this.cool -= dt; const d = p.length();
    this.yaw = angDamp(this.yaw, Math.atan2(-p.x, -p.z), 7, dt);
    const h = this.home, tx = h.x + Math.sin(this.t * 0.55 + this.sd) * 4.2, tz = h.z + Math.cos(this.t * 0.4 + this.sd) * 2.4, ty = h.y + Math.sin(this.t * 1.3) * 0.5;
    this.vel.multiplyScalar(Math.max(0, 1 - 4 * dt)); this.pos.addScaledVector(this.vel, dt);
    this.pos.x = damp(this.pos.x, tx, 1.7, dt); this.pos.z = damp(this.pos.z, tz, 1.7, dt); this.pos.y = damp(this.pos.y, ty, 1.7, dt);
    if (this.state === 'rise' && this.st > 0.8) this.set('float');
    if (this.state === 'float' && this.cool < 0 && d < 38 && this.game.inView(this)) this.set('wind');
    if (this.state === 'wind' && this.st > 0.65) { const o = this.pos.clone(); o.y += 0.6; const a = this.game.pos.clone(); a.y += 1.1; a.addScaledVector(this.game.vel, Math.min(0.25, d / 40)); this.game.shootOrb(o, a.sub(o).normalize().multiplyScalar(11)); this.game.sound.fx('spit'); this.set('float'); this.cool = 2.8 + Math.random() * 1.6; }
    this.base(dt); const w = this.state === 'wind' ? this.st / 0.65 : 0;
    this.pl.rotation.z = Math.sin(this.t * 2) * 0.2 + w * w * 5; this.halo.material.opacity = 0.35 + w * 0.65; this.halo.scale.setScalar(3 + w * 2.4);
  }
}

export class MoonBeast extends Enemy {
  constructor(game, pos, o = {}) {
    super(game, pos); this.hp = this.maxHp = 1200; this.r = 1.6; this.h = 4.4; this.scale = 1.3; this.big = true; this.kind = 'beast'; this.push = 0.05; this.smoke = [0xffa0c8, 0xe8e0f4, 0x9a7ad8]; this.name = 'The Moon-Beast';
    const m = M(), g = this.g; this.b = joint(g, 0, 1.55, 0);
    const pts = [[0, -1.25], [0.75, -1.2], [1.25, -0.8], [1.42, -0.15], [1.25, 0.5], [0.95, 1.0], [0.72, 1.35], [0.4, 1.62], [0, 1.7]].map((q) => new THREE.Vector2(...q));
    add(this.b, new THREE.LatheGeometry(pts, 26), m.flesh, 0, 0, 0, { s: [1, 1, 0.94] });
    for (let i = 0; i < 15; i++) { const a = i * 2.4, y = -0.6 + (i % 5) * 0.42, R = 1.36 - Math.max(0, y) * 0.42; add(this.b, G.sph(0.1 + (i % 3) * 0.05, 10, 8), m.flesh, Math.cos(a) * R, y, Math.abs(Math.sin(a)) * R * 0.9, { s: [1, 0.8, 1] }); }
    this.sn = joint(this.b, 0, 0.95, -0.72); add(this.sn, G.sph(0.5), m.flesh, 0, 0, -0.1, { s: [1.05, 0.9, 1] });
    this.core = add(this.sn, G.sph(0.24), m.feeler, 0, 0, -0.52);
    // a ribbed maw under the feelers, a spined back, no eyes at all
    add(this.b, G.sph(0.52, 20, 14), toon(0x3a0a2a, { rim: 0xff70a0 }), 0, 0.28, -1.0, { s: [1.25, 0.62, 0.62] });
    for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const a = (i / 8 - 0.5) * 2; add(this.b, new THREE.ConeGeometry(0.06, 0.27, 6), toon(0xf0e4c0), Math.sin(a) * 0.62, 0.28 + q * 0.23 * Math.cos(a * 0.9), -1.08 - Math.cos(a) * 0.22, { r: [q > 0 ? Math.PI : 0, 0, 0] }); }
    for (let i = 0; i < 6; i++) add(this.b, new THREE.ConeGeometry(0.17 - i * 0.012, 0.75 - i * 0.06, 7), m.nail, 0, 1.55 - i * 0.42, 0.62 + Math.sin(i * 0.55 + 0.3) * 0.72, { r: [0.9 + i * 0.2, 0, 0] });
    this.fe = [];
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, R = i % 2 ? 0.33 : 0.2; let j = joint(this.sn, Math.cos(a) * R, Math.sin(a) * R, -0.46); j.rotation.set(-Math.PI / 2 + Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); const ch = [j];
      for (let k = 0; k < 5; k++) { const r1 = 0.115 - k * 0.018; add(j, G.cap(r1, 0.26), m.feeler, 0, 0.15, 0); if (k === 4) add(j, G.sph(0.055, 8, 6), glow(0xff9ac0, 1.6), 0, 0.36, 0, { shadow: false }); else { const n = joint(j, 0, 0.31, 0); ch.push(n); j = n; } }
      this.fe.push({ ch, a });
    }
    // broken manacles: it was a prisoner
    this.A = []; this.L = [];
    for (const s of [-1, 1]) {
      const a = joint(this.b, s * 1.12, 0.45, -0.15); add(a, G.sph(0.42), m.flesh); add(a, G.cap(0.31, 0.75), m.flesh, 0, -0.6, 0); const f = joint(a, 0, -1.1, 0); add(f, G.cap(0.27, 0.5), m.flesh, 0, -0.3, 0); add(f, new THREE.TorusGeometry(0.33, 0.085, 8, 18), m.iron, 0, -0.42, 0, { r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 4; i++) add(f, new THREE.TorusGeometry(0.1, 0.03, 6, 10), m.iron, s * 0.35, -0.55 - i * 0.16, 0, { r: [0, i % 2 ? 1.57 : 0, 0], s: [0.8, 1.2, 1] });
      add(f, G.sph(0.36), m.flesh, 0, -0.75, 0, { s: [1, 0.8, 1.2] }); for (let i = -1; i <= 1; i++) add(f, new THREE.ConeGeometry(0.085, 0.36, 7), m.nail, i * 0.2, -0.98, -0.22, { r: [Math.PI + 0.5, 0, 0] }); a.userData.f = f; this.A.push(a);
      const l = joint(g, s * 0.62, 0.85, 0); add(l, G.sph(0.52), m.flesh, 0, -0.1, 0, { s: [0.9, 1.15, 1] }); add(l, G.sph(0.42), m.flesh, 0, -0.62, -0.16, { s: [0.95, 0.55, 1.45] }); this.L.push(l);
    }
    this.finish(); this.cool = 1; if (o.leap) this.vel.copy(o.leap); this.set('air');
  }
  update(dt) {
    const G2 = this.game, p = this.toP(), d = Math.hypot(p.x, p.z), dir = V(p.x, 0, p.z).normalize(), S = this.state; this.cool -= dt; let run = 0, arm = 0.25, flare = 0.25, crouch = 0;
    const face = (k) => { this.yaw = angDamp(this.yaw, Math.atan2(-dir.x, -dir.z), k, dt); };
    if (S === 'air') { arm = 2.6; if (this.grounded && this.st > 0.2) { this.stomp(5.5, 14); this.set('roar'); G2.sound.fx('roar'); } }
    else if (S === 'roar') { flare = 1; arm = 1.2; face(3); this.vel.x = this.vel.z = 0; if (this.st > 2) { this.set('walk'); this.cool = 1.6; } }
    else if (S === 'walk') { run = 0.55; face(4); const go = clamp((d - 6.2) * 0.8, -0.8, 1) * 4.6; this.vel.x = damp(this.vel.x, dir.x * go, 5, dt); this.vel.z = damp(this.vel.z, dir.z * go, 5, dt); if (this.hitWall && this.grounded) this.vel.y = 13; if (this.cool < 0 && this.grounded) this.set(d < 7 && Math.random() < 0.65 ? 'raise' : 'aim'); }
    else if (S === 'raise') { arm = 3; crouch = -0.2; flare = 0.8; this.vel.x *= 0.85; this.vel.z *= 0.85; face(4); if (this.st > 0.72) { this.set('slam'); this.stomp(6.5, 18); } }
    else if (S === 'slam') { arm = 0.9; crouch = 0.5; this.vel.x = this.vel.z = 0; if (this.st > 0.75) { this.set('walk'); this.cool = 0.9; } }
    else if (S === 'aim') { crouch = 0.35; flare = 1; face(6); this.vel.x = -dir.x; this.vel.z = -dir.z; this.g.position.x += Math.sin(this.t * 60) * 0.04; if (this.st > 0.85) { this.cd = dir.clone(); this.hitDone = false; this.set('charge'); G2.sound.fx('roar', 0.4); } }
    else if (S === 'charge') {
      run = 1.7; arm = 1.5; flare = 0.6; this.vel.x = this.cd.x * 18; this.vel.z = this.cd.z * 18; this.yaw = Math.atan2(-this.cd.x, -this.cd.z); G2.fx.shake = Math.max(G2.fx.shake, 0.12);
      if (Math.random() < dt * 30) G2.fx.smoke(this.pos, [0xd8b890, 0xb89ac8], 1, 1.4, 2);
      if (!this.hitDone && d < 2.7 && p.y < 3.2) { this.hitDone = true; G2.hurt(20, this.pos, 13); }
      if (this.st > 1.25) { this.set('walk'); this.cool = 1.2; } else if (this.hitWall && this.st > 0.12) { this.set('stun'); G2.fx.shake = 0.7; G2.sound.fx('slam'); G2.fx.smoke(this.pos.clone().add(V(0, 1.5, 0)), [0xe8c890, 0xa090b8], 8, 1.7, 5); }
    } else if (S === 'stun') { crouch = 0.45; this.vel.x = this.vel.z = 0; this.b.rotation.z = Math.sin(this.t * 5) * 0.12; if (this.st > 1.6) { this.b.rotation.z = 0; this.set('walk'); this.cool = 0.6; } }
    else if (S === 'reel') { flare = 1; arm = 2.2; const k = Math.max(0, 1 - this.st * 2); this.vel.x = this.rv.x * k; this.vel.z = this.rv.z * k; if (this.st > 0.8) { this.set('walk'); this.cool = 0.7; } }
    this.walk(dt, 30); this.base(dt);
    const ph = this.t * 7; this.b.position.y = damp(this.b.position.y, 1.55 - crouch + Math.abs(Math.sin(ph)) * 0.13 * run, 12, dt); this.b.rotation.x = damp(this.b.rotation.x, -0.08 - crouch * 0.4 - (S === 'charge' ? 0.35 : 0), 9, dt); if (S !== 'stun') this.b.rotation.z = Math.sin(ph) * 0.09 * run;
    this.A.forEach((a, i) => { a.rotation.x = damp(a.rotation.x, arm + Math.sin(ph + i * Math.PI) * 0.45 * run, 13, dt); a.rotation.z = (i ? 1 : -1) * 0.24; a.userData.f.rotation.x = 0.35; });
    this.L.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * 0.65 * run; });
    for (const f of this.fe) f.ch.forEach((j, k) => { if (!k) return; j.rotation.x = Math.sin(this.t * 3.4 + f.a * 2 + k * 0.8) * 0.27 - Math.sin(f.a) * flare * 0.3; j.rotation.z = Math.cos(this.t * 2.9 + f.a * 3 + k * 0.7) * 0.27 - Math.cos(f.a) * flare * 0.3 * -1; });
    this.core.scale.setScalar(1 + flare * 0.7 + Math.sin(this.t * 9) * 0.06);
  }
  // the umbrella rocks it back and breaks its windup, but not twice in a row
  shove(dir) { if (this.t < (this.shoveAt ?? 0) || !['walk', 'raise', 'aim'].includes(this.state)) return; this.shoveAt = this.t + 5; this.set('reel'); this.rv = dir.clone().multiplyScalar(11); }
  stomp(R, dmg) { this.game.shock(this.pos, R, dmg); }
}

// Far-off giant for the last shot. Sculpted once, moved slowly.
export function makeCthulhu() {
  const g = new THREE.Group(), m = toon(0xffffff, { map: T.deep(), rim: 0x9fffd8, rimPower: 1.1 }), wing = toon(0x3a8a78, { map: T.deep(), side: THREE.DoubleSide, rim: 0x9fffd8, rimPower: 0.8 });
  add(g, G.sph(9, 32, 24), m, 0, 0, 0, { s: [1.5, 1.5, 1] });
  for (const s of [-1, 1]) { add(g, G.sph(6, 24, 18), m, s * 12, 5.5, 0); add(g, G.cap(3.6, 11), m, s * 16.5, -4, -2, { r: [0.3, 0, s * 0.35] }); }
  add(g, G.cyl(4, 6, 6), m, 0, 12, 0);
  const head = joint(g, 0, 18, -1.5); add(head, G.sph(6.4, 32, 24), m, 0, 2.6, 1, { s: [1, 1.25, 1.12] });
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { add(head, G.sph(0.85 - i * 0.2, 16, 12), glow(0xffb020, 5), s * (2.5 + i * 1.4), 2.4 + i * 1.9, -5.2 + i * 1.0, { s: [1.35, 0.6, 0.6], r: [0, 0, s * 0.35] }); add(head, G.cap(0.6, 2.4), m, s * (2.7 + i * 1.3), 3.6 + i * 1.9, -5.3 + i, { r: [0, 0, s * 1.15] }); }
  const T2 = [];
  for (let i = 0; i < 13; i++) {
    const a = (i / 12 - 0.5) * 2.1; let j = joint(head, Math.sin(a) * 4.4, -1.6, -Math.cos(a) * 4.6), ch = [j]; const L = 6 + (i % 3);
    for (let k = 0; k < L; k++) { const r = 1.05 * (1 - k / (L + 1)); add(j, G.cap(r, 1.7), m, 0, -1, 0); const n = joint(j, 0, -2, 0); ch.push(n); j = n; } T2.push(ch);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(13, 22); sh.quadraticCurveTo(20, 19, 34, 21); sh.quadraticCurveTo(27, 12, 31, 3); sh.quadraticCurveTo(22, 4, 21, -8); sh.quadraticCurveTo(12, -3, 5, -13); sh.lineTo(0, 0);
    const w = joint(g, s * 7, 8, 6); add(w, new THREE.ShapeGeometry(sh, 10), wing, 0, 0, 0, { s: [s, 1, 1] }); for (const [x, y] of [[13, 22], [34, 21], [31, 3], [21, -8]]) { const l = Math.hypot(x, y); add(w, G.cyl(0.18, 0.75, l, 8), m, s * x / 2, y / 2, -0.2, { r: [0, 0, -s * Math.atan2(x, y)] }); } wings.push([w, s]);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  g.userData.update = () => { const t = clock.value; T2.forEach((c, i) => c.forEach((j, k) => { j.rotation.x = 0.1 + Math.sin(t * 0.9 + i + k * 0.6) * 0.15; j.rotation.z = Math.cos(t * 0.7 + i * 1.7 + k * 0.5) * 0.15; })); head.rotation.x = 0.12 + Math.sin(t * 0.4) * 0.05; wings.forEach(([w, s]) => { w.rotation.y = s * (0.3 + Math.sin(t * 0.6) * 0.22); }); };
  return g;
}
