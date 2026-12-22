// The three sets: the shop, the theater, the moon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, glow, flat, skyDome, portalMaterial, clock } from './render.js';
import { T, F, rnd, reseed, pick, canvas, moonFace, starFace, stroke, toTexture, tex } from './paint.js';
import { makeCthulhu, makeUmbrella } from './actors.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class World {
  constructor() { this.scene = new THREE.Scene(); this.solids = []; this.anim = []; this.height = () => 0; this.exp = 1; this.film = 0.5; this.grav = 25; this.jump = 9.2; }
  mesh(geo, mat, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.r) m.rotation.set(...o.r); if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
    m.castShadow = o.cast ?? false; m.receiveShadow = o.recv ?? true; (o.parent ?? this.scene).add(m); return m;
  }
  solid(x0, x1, y0, y1, z0, z1, extra) { const s = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), ...extra }; this.solids.push(s); return s; }
  box(w, h, d, mat, x, y, z, o = {}) { const m = this.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, { cast: true, ...o }); if (o.solid !== false) this.solid(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2); return m; }
  collide(p, r, h, who) {
    let hit = false;
    for (let i = this.solids.length - 1; i >= 0; i--) {
      const s = this.solids[i]; if (p.y >= s.y1 - 0.5 || p.y + h <= s.y0) continue;
      const cx = Math.max(s.x0, Math.min(p.x, s.x1)), cz = Math.max(s.z0, Math.min(p.z, s.z1)); let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
      if (s.seat && who?.big) { this.breakSeat(s); this.solids.splice(i, 1); continue; }
      hit = true;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else { const a = p.x - s.x0, b = s.x1 - p.x, c = p.z - s.z0, e = s.z1 - p.z, m = Math.min(a, b, c, e); if (m === a) p.x = s.x0 - r; else if (m === b) p.x = s.x1 + r; else if (m === c) p.z = s.z0 - r; else p.z = s.z1 + r; }
    }
    // whatever shoved you, nobody leaves the building through a wall
    const B = this.bounds; if (B) { const x = Math.max(B.x0 + r, Math.min(B.x1 - r, p.x)), z = Math.max(B.z0 + r, Math.min(B.z1 - r, p.z)); if (x !== p.x || z !== p.z) { p.x = x; p.z = z; hit = true; } }
    return hit;
  }
  floor(x, z, maxY) { let f = this.height(x, z); for (const s of this.solids) if (s.y1 <= maxY && s.y1 > f && x > s.x0 - 0.12 && x < s.x1 + 0.12 && z > s.z0 - 0.12 && z < s.z1 + 0.12) f = s.y1; return f; }
  ray(o, d, max, noSeats) {
    let best = max;
    for (const s of this.solids) {
      if (noSeats && (s.seat || s.soft)) continue; // the camera sees through these
      let t0 = 0, t1 = best, ok = true;
      for (const [a, lo, hi] of [['x', s.x0, s.x1], ['y', s.y0, s.y1], ['z', s.z0, s.z1]]) {
        if (Math.abs(d[a]) < 1e-7) { if (o[a] < lo || o[a] > hi) { ok = false; break; } continue; }
        let q = (lo - o[a]) / d[a], w = (hi - o[a]) / d[a]; if (q > w) [q, w] = [w, q]; t0 = Math.max(t0, q); t1 = Math.min(t1, w); if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best && t0 > 0) best = t0;
    }
    for (let t = 0.4; t < Math.min(best, 90); t += 0.5) if (o.y + d.y * t < this.height(o.x + d.x * t, o.z + d.z * t)) { best = t; break; }
    return best;
  }
  update(dt, game) { for (const f of this.anim) f(dt, game); }
  sun(color, k, x, y, z, size = 24) {
    const l = new THREE.DirectionalLight(color, k); l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 110; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05;
    this.scene.add(l, l.target); this.key = l; this.keyOff = V(x, y, z); return l;
  }
  hang(map, w, h, x, y, z, o = {}) { // a painted cutout on strings
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = o.ry ?? 0; this.scene.add(g);
    const m = this.mesh(new THREE.PlaneGeometry(w, h), flat(map, { color: o.color ?? 0xffffff }), 0, 0, 0, { parent: g });
    const rope = new THREE.MeshBasicMaterial({ color: 0xcdb98a }); const L = o.rope ?? 9;
    for (const s of w > 3 ? [-0.32, 0.32] : [0]) this.mesh(new THREE.CylinderGeometry(0.015, 0.015, L, 4), rope, s * w, L / 2 + h * 0.2, -0.02, { parent: g });
    const p = rnd(9), a = o.amp ?? 0.25; this.anim.push(() => { const t = clock.value; m.rotation.z = Math.sin(t * 0.7 + p) * 0.05; g.position.y = y + Math.sin(t * 0.5 + p) * a; g.position.x = x + Math.sin(t * 0.23 + p) * a * 1.5; });
    return g;
  }
  halo(x, y, z, color, size, op = 0.5, parent) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: F.glow(), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x, y, z); s.scale.setScalar(size); (parent ?? this.scene).add(s); return s; }
  point(color, k, x, y, z, dist = 14) { const l = new THREE.PointLight(color, k, dist, 1.5); l.position.set(x, y, z); this.scene.add(l); return l; }
}

// ===================================================== the shop
export function makeShop() {
  reseed(11); const w = new World(), S = w.scene; w.film = 0.75; w.exp = 1.1; w.jump = 6.5;
  S.add(skyDome(['#171c52', '#5b4a92', '#7d5aa8', '#e0809a'], 0.18, 1.1)); S.fog = new THREE.Fog(0x4a4488, 26, 95);
  S.add(new THREE.HemisphereLight(0x8a9af0, 0x5a4668, 1.5)); w.sun(0xb8c4ff, 1.5, -14, 26, 16, 22);
  w.mesh(new THREE.PlaneGeometry(90, 60), toon(0xffffff, { map: T.snow([16, 11]) }), 0, 0, 24, { r: [-Math.PI / 2, 0, 0] });
  // shopfront row, painted flats with real depth
  const brick = toon(0xffffff, { map: T.brick([3, 2]) }), green = toon(0x1f6a50), greenD = toon(0x174a3c), gilt = toon(0xffffff, { map: T.gilt(), emissive: 0x2a1a04 }), snow = toon(0xf0f4ff);
  const front = (x, wd, hue, name, signBg) => {
    w.box(wd, 9, 1, toon(hue, { map: T.brick([wd / 3, 3]) }), x, 3.4, -0.5, { solid: false });
    w.box(wd, 0.5, 1.7, snow, x, 12.4, -0.3, { solid: false });
    w.mesh(new THREE.PlaneGeometry(wd * 0.86, 1.15), flat(F.sign(name, name, signBg)), x, 3.75, 0.36);
    for (const s of [-0.27, 0.27]) { w.mesh(new THREE.PlaneGeometry(1.2, 2), glow(0xffc25a, 1.25), x + s * wd, 7.2, 0.03, { recv: false }); w.box(1.6, 0.16, 0.35, snow, x + s * wd, 6.05, 0.1, { solid: false }); w.box(0.07, 2, 0.08, greenD, x + s * wd, 6.2, 0.05, { solid: false }); w.box(1.3, 0.07, 0.08, greenD, x + s * wd, 7.2, 0.05, { solid: false }); }
  };
  front(0, 12, 0xd8c8c8, 'Antiques', '#1f5a48'); front(-12.4, 12, 0xd8b0c0, 'Toys', '#8a2038'); front(12.4, 12, 0xb0c8e0, 'Chocolats', '#5a2e4a'); front(-24.8, 12, 0xe0d0a0, 'Furs', '#2a4478'); front(24.8, 12, 0xd0b0e0, 'Books', '#3a3a2a');
  // neighbours' windows
  for (const x of [-12.4, 12.4, -24.8, 24.8]) {
    w.box(12, 3.4, 1, greenD, x, 0, -0.5); w.mesh(new THREE.PlaneGeometry(8.6, 2.2), glow(0xffb84a, 1.05), x, 1.75, 0.03, { recv: false });
    for (let i = 0; i < 6; i++) { const h = rnd(0.5, 1.5); w.box(rnd(0.5, 1), h, 0.1, toon(pick([0xb02840, 0x2f7a8a, 0x3a8a4a, 0x7a3a8a])), x - 3.4 + i * 1.35, 0.68, 0.1, { solid: false }); }
    w.box(9, 0.16, 0.5, snow, x, 2.95, 0.2, { solid: false }); w.halo(x, 1.8, 0.8, 0xffa040, 9, 0.3);
  }
  // the antique shop: door open, window either side
  for (const s of [-1, 1]) {
    w.box(4.7, 0.75, 1, green, s * 3.65, 0, -0.5); w.box(0.3, 3.4, 1, green, s * 1.45, 0, -0.5); w.box(0.3, 3.4, 1, green, s * 5.85, 0, -0.5); w.solid(s * 1.3, s * 6, 0, 3.4, -1, 0);
    w.mesh(new THREE.PlaneGeometry(4.1, 2.2), new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.16, depthWrite: false }), s * 3.65, 1.85, -0.05, { recv: false }); w.box(5, 0.16, 0.5, snow, s * 3.65, 0.72, 0.25, { solid: false });
  }
  w.box(12, 0.5, 1.2, green, 0, 2.95, -0.5, { solid: false });
  // interior
  const floor = toon(0xffffff, { map: T.planks([3, 3]) }), wall = toon(0xffffff, { map: T.damask([4, 1.5]) });
  w.mesh(new THREE.PlaneGeometry(12, 11), floor, 0, 0.02, -6, { r: [-Math.PI / 2, 0, 0] }); w.mesh(new THREE.PlaneGeometry(3.4, 6), toon(0xffffff, { map: T.carpet([1, 2]) }), 0, 0.035, -6.2, { r: [-Math.PI / 2, 0, 0] });
  w.box(12.6, 4.2, 0.5, wall, 0, 0, -11.6); w.box(0.5, 4.2, 11, wall, -6.2, 0, -6); w.box(0.5, 4.2, 11, wall, 6.2, 0, -6); w.mesh(new THREE.PlaneGeometry(12, 11), toon(0x6a3a30), 0, 4.1, -6, { r: [Math.PI / 2, 0, 0] });
  // shelves of old things
  const wood = toon(0xffffff, { map: T.planks([1, 1]) });
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    const z = -3.6 - k * 4.1; w.solid(s * 4.9, s * 6, 0, 3.4, z - 1.5, z + 1.5);
    for (let j = 0; j < 4; j++) {
      w.box(0.9, 0.08, 3, wood, s * 5.45, 0.5 + j * 0.85, z, { solid: false });
      for (let i = 0; i < 6; i++) {
        const c = toon(pick([0xd9a441, 0x3f8fa0, 0xb8405a, 0x6a4a98, 0x4f9a5a, 0xe0d0b0, 0x8a4a2c])), h = rnd(0.25, 0.6), zz = z - 1.25 + i * 0.5, y = 0.55 + j * 0.85, x = s * rnd(5.25, 5.5), q = Math.floor(rnd(5));
        if (q === 0) w.box(0.24, h, 0.3, c, x, y, zz, { solid: false }); else if (q === 1) w.mesh(new THREE.SphereGeometry(h * 0.42, 14, 10), c, x, y + h * 0.42, zz, { cast: true }); else if (q === 2) w.mesh(new THREE.ConeGeometry(0.17, h, 12), c, x, y + h / 2, zz, { cast: true });
        else if (q === 3) { w.mesh(new THREE.TorusGeometry(h * 0.38, 0.05, 8, 18), c, x, y + h * 0.42, zz, { cast: true, r: [0, Math.PI / 2, 0] }); } else w.mesh(new THREE.LatheGeometry([[0.05, 0], [0.16, 0.08], [0.18, 0.26], [0.07, 0.4], [0.12, 0.5]].map((a) => new THREE.Vector2(a[0], a[1] * h * 1.8)), 14), c, x, y, zz, { cast: true });
      }
    }
    w.box(0.1, 3.5, 0.1, wood, s * 5.02, 0, z - 1.5, { solid: false }); w.box(0.1, 3.5, 0.1, wood, s * 5.02, 0, z + 1.5, { solid: false });
  }
  for (let i = 0; i < 3; i++) w.mesh(new THREE.PlaneGeometry(1.5, 2.2), flat(F.poster(i, ['#e0a04a', '#3f8fa0', '#c0507a'][i], [['Le Voyage', 'dans la Lune'], ['The Man in', 'the Moon'], ['Star Film', 'Paris']][i]), { transparent: false }), -3.2 + i * 3.2, 2.25, -11.32);
  // the camera on its plinth
  const cam = w.camera = makeFilmCamera(); cam.position.set(0, 0.62, -8.4); S.add(cam); w.box(1.5, 0.62, 1.5, toon(0xffffff, { map: T.velvet([0.3, 0.3]) }), 0, 0, -8.4); w.solid(-0.5, 0.5, 0.6, 2.4, -8.9, -7.9);
  w.camHalo = w.halo(0, 1.9, -8.2, 0xffd070, 4.2, 0.55); w.point(0xffb85a, 11, -2.6, 3.0, -4.4, 12); w.camLight = w.point(0xffe0a0, 11, 0, 3.4, -7.4, 8); w.point(0xffa84a, 14, 0, 2.6, 2.2, 11);
  // street furniture
  const iron = toon(0x2a2444, { rim: 0x9fc8ff });
  for (const x of [-7.6, 7.6, -21, 21]) { w.box(0.4, 0.4, 0.4, iron, x, 0, 4.6); w.mesh(new THREE.CylinderGeometry(0.06, 0.1, 4, 10), iron, x, 2.2, 4.6, { cast: true }); w.mesh(new THREE.CylinderGeometry(0.28, 0.17, 0.6, 6), glow(0xffcf70, 2.1), x, 4.5, 4.6, { recv: false }); w.mesh(new THREE.ConeGeometry(0.42, 0.34, 6), iron, x, 4.95, 4.6); w.halo(x, 4.5, 4.6, 0xffa848, 5, 0.55); if (Math.abs(x) < 9) w.point(0xffa84a, 38, x, 4.2, 4.8, 15); }
  // the tree
  const tree = new THREE.Group(); tree.position.set(-5.4, 0, 8.6); S.add(tree); w.solid(-6.5, -4.3, 0, 4, 7.5, 9.7);
  for (let i = 0; i < 5; i++) { w.mesh(new THREE.ConeGeometry(2.1 - i * 0.37, 1.7, 14, 1), toon(0x2a7a4a, { rim: 0xd0ffe0 }), 0, 1.4 + i * 0.95, 0, { parent: tree, cast: true }); w.mesh(new THREE.ConeGeometry(1.45 - i * 0.27, 0.75, 14, 1), snow, 0, 1.92 + i * 0.95, 0, { parent: tree }); }
  for (let i = 0; i < 46; i++) { const h = rnd(0.7, 5.2), R = (5.9 - h) * 0.385, a = i * 2.4; const b = w.mesh(new THREE.SphereGeometry(0.085, 10, 8), glow(pick([0xff4050, 0xffd050, 0x50d0ff, 0x70ff90, 0xff80d0]), 1.8), Math.cos(a) * R, h, Math.sin(a) * R, { parent: tree, recv: false }); w.anim.push(() => { b.scale.setScalar(1 + 0.35 * Math.sin(clock.value * 3 + i)); }); }
  w.mesh(new THREE.PlaneGeometry(1.3, 1.3), flat(F.star(), { color: new THREE.Color(1.8, 1.6, 1.2) }), 0, 6.5, 0, { parent: tree }); w.halo(0, 6.5, 0, 0xffd060, 4, 0.6, tree);
  // behind you: more painted city
  for (const [z, y, c, l] of [[46, 6, '#2b2a5e', '#ffc860'], [60, 10, '#403a80', '#e8a0a0']]) w.mesh(new THREE.PlaneGeometry(110, 27), flat(F.skyline(c, l, 's'), { fog: true }), 0, y, z, { r: [0, Math.PI, 0] });
  for (const s of [-1, 1]) { w.mesh(new THREE.PlaneGeometry(70, 18), flat(F.skyline('#2b2a5e', '#ffc860', 's'), { fog: true }), s * 33, 7, 24, { r: [0, -s * Math.PI / 2, 0] }); w.solid(s * 15, s * 16, 0, 9, 0, 24); }
  w.solid(-20, 20, 0, 9, 21, 22);
  for (const s of [-1, 1]) w.box(0.5, 0.9, 7, snow, s * 12.8, 0, 9, { solid: false });
  // snow
  const n = 1500, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = rnd(-24, 24); pos[i * 3 + 1] = rnd(0, 16); pos[i * 3 + 2] = rnd(0.7, 26); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); S.add(new THREE.Points(sg, new THREE.PointsMaterial({ map: F.glow(), size: 0.17, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.95 })));
  w.anim.push((dt) => { for (let i = 0; i < n; i++) { pos[i * 3 + 1] -= dt * (0.9 + (i % 7) * 0.13); pos[i * 3] += Math.sin(clock.value + i) * dt * 0.35; if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 16; } sg.attributes.position.needsUpdate = true; const k = 1 + 0.12 * Math.sin(clock.value * 2.6); w.camHalo.scale.setScalar(4.2 * k); cam.userData.crank.rotation.x += dt * 0.7; });
  w.spawn = V(1.2, 0, 15); w.yaw = 0; w.goal = V(0, 2.1, -8.4);
  return w;
}

export function makeFilmCamera(k = 1) {
  const g = new THREE.Group(), wood = toon(0xffffff, { map: T.planks([0.5, 0.5]), rim: 0xffe0a0 }), brass = toon(0xffffff, { map: T.gilt(), emissive: 0x3a2404, rim: 0xffffd0 }), blk = toon(0x2a2030);
  const add = (geo, m, x, y, z, r) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); if (r) q.rotation.set(...r); q.castShadow = true; g.add(q); return q; };
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; add(new THREE.CylinderGeometry(0.035, 0.045, 1.15, 8), wood, Math.cos(a) * 0.24, 0.52, Math.sin(a) * 0.24, [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4]); }
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 18), brass, 0, 1.06, 0); add(new THREE.BoxGeometry(0.42, 0.6, 0.62), wood, 0, 1.4, 0); for (const y of [1.11, 1.69]) add(new THREE.BoxGeometry(0.45, 0.035, 0.65), brass, 0, y, 0);
  add(new THREE.CylinderGeometry(0.12, 0.14, 0.3, 20), brass, 0, 1.45, 0.44, [Math.PI / 2, 0, 0]); add(new THREE.CylinderGeometry(0.17, 0.12, 0.09, 20), blk, 0, 1.45, 0.61, [Math.PI / 2, 0, 0]);
  g.userData.lens = add(new THREE.SphereGeometry(0.1, 18, 12), glow(0x70e8ff, 2), 0, 1.45, 0.61); for (const z of [-0.16, 0.16]) add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 24), blk, 0, 1.88, z, [0, 0, Math.PI / 2]);
  const cr = new THREE.Group(); cr.position.set(0.25, 1.36, 0); g.add(cr); g.userData.crank = cr; for (const [geo, x, y, r] of [[new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8), 0, 0, [0, 0, 1.57]], [new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), 0.06, 0.1, [0, 0, 0]], [new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10), 0.11, 0.2, [0, 0, 1.57]]]) { const q = new THREE.Mesh(geo, brass); q.position.set(x, y, 0); q.rotation.set(...r); cr.add(q); }
  g.scale.setScalar(k); return g;
}

// ===================================================== the theater
export function makeTheater() {
  reseed(23); const w = new World(), S = w.scene; w.film = 0.6; w.exp = 1.12;
  S.background = new THREE.Color(0x140a20); S.fog = new THREE.Fog(0x2a1438, 34, 90);
  S.add(new THREE.HemisphereLight(0xe8c0d8, 0x503078, 0.85)); w.sun(0xffd8a8, 1.15, 9, 24, 13, 25);
  const carpet = toon(0xffffff, { map: T.carpet([5, 6]) }), planks = toon(0xffffff, { map: T.planks([4, 2]) }), damask = toon(0xffffff, { map: T.damask([7, 2.4]) }), gilt = toon(0xffffff, { map: T.gilt([1, 1]), emissive: 0x3a2204, rim: 0xffffc0 }), velvet = toon(0xffffff, { map: T.velvet([1, 1]), side: THREE.DoubleSide, rim: 0xff90a0 }), dark = toon(0x3a1e34), wood = toon(0xffffff, { map: T.planks([1, 0.5]) });
  w.mesh(new THREE.PlaneGeometry(31, 33), carpet, 0, 0, 8.5, { r: [-Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) { w.box(1, 15, 46, damask, s * 16, 0, 3); for (let i = 0; i < 6; i++) { const z = -5.5 + i * 5.8; w.box(0.7, 13.4, 1, gilt, s * 15.3, 0, z, { solid: false }); w.mesh(new THREE.SphereGeometry(0.62, 16, 12), gilt, s * 15.1, 13.5, z); } }
  w.box(33, 15, 1, damask, 0, 0, 25);
  // stage
  w.box(28, 1.2, 13, planks, 0, 0, -14.5); w.box(28.2, 0.16, 0.5, gilt, 0, 1.06, -7.95, { solid: false });
  for (const [x, wd] of [[0, 5], [-9, 3], [9, 3]]) for (let i = 0; i < 2; i++) { w.box(wd, 0.4 + i * 0.4, 0.75, planks, x, 0, -6.5 - i * 0.75); w.box(wd + 0.1, 0.08, 0.1, gilt, x, 0.34 + i * 0.4, -6.1 - i * 0.75, { solid: false }); }
  // proscenium
  for (const s of [-1, 1]) { w.box(3.2, 12, 1.4, gilt, s * 13.6, 0, -8.7); for (let i = 0; i < 4; i++) w.mesh(new THREE.TorusGeometry(1.0, 0.14, 8, 24), gilt, s * 13.6, 2.4 + i * 2.6, -7.95, { cast: true }); }
  w.box(31, 3.6, 1.4, gilt, 0, 11.6, -8.7, { solid: false }); const face = tex('medal', 512, 512, (g) => moonFace(g, 256, 256, 235, { grin: 0.5 })); const med = w.mesh(new THREE.PlaneGeometry(4.4, 4.4), flat(face), 0, 12.6, -7.7);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) w.mesh(new THREE.PlaneGeometry(1.7, 1.7), flat(F.star(['#ffe28a', '#ff9ab8', '#8ae8e0'][i])), s * (4.2 + i * 2.6), 13, -7.8, { r: [0, 0, i * 0.4] });
  // velvet
  const curtain = (wd, h, folds) => { const g = new THREE.PlaneGeometry(wd, h, 60, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / wd + 0.5; p.setZ(i, Math.sin(u * folds * 6.283) * 0.24 + Math.sin(u * 17) * 0.06); } g.computeVertexNormals(); return g; };
  for (const s of [-1, 1]) { const c = w.mesh(curtain(4.6, 11, 7), velvet, s * 10.4, 6.6, -9.7, { cast: true }); w.anim.push(() => { c.scale.x = 1 + Math.sin(clock.value * 0.8 + s) * 0.018; }); }
  for (let i = 0; i < 7; i++) { const q = w.mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.35, 24, 1, false, 0, Math.PI), velvet, -10.5 + i * 3.5, 11.9, -8.2, { r: [Math.PI / 2, Math.PI / 2, 0], s: [0.75, 1, 1] }); w.mesh(new THREE.TorusGeometry(2.1, 0.09, 6, 24, Math.PI), gilt, -10.5 + i * 3.5, 11.9, -8.0, { r: [0, 0, Math.PI], s: [1, 0.75, 1] }); q.castShadow = true; }
  // footlights
  for (let i = 0; i < 13; i++) { const x = -10.8 + i * 1.8; w.mesh(new THREE.SphereGeometry(0.3, 14, 8, 0, 6.3, 0, 1.6), gilt, x, 1.2, -8.0, { r: [-1.1, 0, 0] }); w.mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xffd880, 3), x, 1.38, -8.25, { recv: false }); }
  for (const x of [-7, 0, 7]) w.point(0xffb860, 13, x, 2.6, -9.4, 12);
  // the screen
  const fc = canvas(1024, 590), fg = fc.getContext('2d'); w.filmTex = toTexture(fc); w.screenMat = portalMaterial(w.filmTex);
  w.screen = w.mesh(new THREE.PlaneGeometry(15, 8.6, 60, 34), w.screenMat, 0, 6.05, -18.4, { recv: false }); w.screen.renderOrder = 1;
  for (const [a, b, x, y] of [[15.8, 0.5, 0, 1.55], [15.8, 0.5, 0, 10.55], [0.5, 9.5, -7.75, 6.05], [0.5, 9.5, 7.75, 6.05]]) w.mesh(new THREE.BoxGeometry(a, b, 0.5), gilt, x, y, -18.3, { cast: true });
  w.screenLight = w.point(0xbfd8ff, 60, 0, 6, -14.5, 26); w.film_ = { mood: 0, look: 0, t: 0, run: 0.35, zoom: 0.2, next: 0 };
  w.mesh(new THREE.PlaneGeometry(30, 15), toon(0x2a1a48), 0, 7.5, -20.2); w.solid(-16, 16, 0, 15, -21, -18.7); w.bounds = { x0: -15.5, x1: 15.5, z0: -18.7, z1: 24.5 };
  // scenery flats in the wings
  w.hang(F.cloud(), 7, 2.6, -8.4, 9.2, -15.6, { rope: 6 }); w.hang(F.cloud('#bfe8f0', '#7a90d8'), 6, 2.3, 8.8, 8.6, -14.4, { rope: 6 }); w.hang(F.cloud('#ffd8b0', '#e08aa0'), 5, 1.9, 3.2, 10.6, -12.6, { rope: 4 }); w.hang(F.star('#ff9ab8'), 1.7, 1.7, -4.8, 9.9, -13, { rope: 5 }); w.hang(F.star(), 2.1, 2.1, 5.8, 9.4, -16.6, { rope: 5 });
  for (const s of [-1, 1]) { w.mesh(new THREE.PlaneGeometry(6, 4.4), flat(F.skyline('#5a3a88', '#ffd070', 'st'), {}), s * 10.2, 3.3, -17.2, {}); }
  // painted shell and cannon, stage left: a promise for later
  const shell = new THREE.Group(); shell.position.set(-10.4, 1.2, -14.8); shell.rotation.y = 0.5; S.add(shell);
  w.mesh(new THREE.LatheGeometry([[0, 0], [1.05, 0], [1.15, 0.4], [1.15, 2], [0.9, 2.9], [0.45, 3.6], [0, 3.9]].map((a) => new THREE.Vector2(...a)), 24), toon(0xffffff, { map: T.tiles([2, 1]), rim: 0xd0f0ff }), 0, 0.1, 0, { parent: shell, cast: true }); for (const y of [0.5, 2.05]) w.mesh(new THREE.TorusGeometry(1.17, 0.09, 8, 28), gilt, 0, y, 0, { parent: shell, r: [Math.PI / 2, 0, 0] }); w.mesh(new THREE.TorusGeometry(0.4, 0.09, 8, 20), gilt, 0, 1.4, 1.12, { parent: shell }); w.mesh(new THREE.CircleGeometry(0.38, 20), glow(0xffc850, 1.5), 0, 1.4, 1.13, { parent: shell }); w.solid(-11.6, -9.2, 1.2, 4.8, -16, -13.6);
  // prop table with the crank
  w.box(2, 0.85, 1.2, wood, 11, 1.2, -14.5);
  // seats: four-chair groups that a moon-beast can walk through
  const back = new THREE.BoxGeometry(0.98, 0.78, 0.16); back.translate(0, 0.66, 0.36); const pad = new THREE.BoxGeometry(0.92, 0.17, 0.66); pad.translate(0, 0.44, 0); const top = new THREE.CylinderGeometry(0.49, 0.49, 0.16, 18, 1, false, -Math.PI / 2, Math.PI); top.rotateX(-Math.PI / 2); top.translate(0, 1.03, 0.36); const armG = new THREE.BoxGeometry(0.1, 0.55, 0.7); armG.translate(-0.53, 0.35, 0.03);
  const soft = [], hard = []; for (let i = 0; i < 4; i++) { const x = -1.65 + i * 1.1; for (const g of [back, pad]) soft.push(g.clone().translate(x, 0, 0)); hard.push(armG.clone().translate(x, 0, 0)); const tt = top.clone(); tt.scale(1, 0.55, 1); tt.translate(x, 0.47, 0); soft.push(tt.toNonIndexed().toNonIndexed ? tt : tt); } hard.push(armG.clone().translate(-1.65 + 4.4, 0, 0));
  const sg = mergeGeometries(soft), hg = mergeGeometries(hard), sm = toon(0xc02a4a, { rim: 0xffb0a0, rimPower: 0.5 }); w.seats = [];
  for (let r = 0; r < 4; r++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    const x = s * (5 + k * 5.1), z = -1.6 + r * 4.1, g = new THREE.Group(); g.position.set(x, 0, z); S.add(g); w.mesh(sg, sm, 0, 0, 0, { parent: g, cast: true }); w.mesh(hg, gilt, 0, 0, 0, { parent: g, cast: true });
    w.solid(x - 2.25, x + 2.25, 0, 0.98, z - 0.35, z + 0.46, { seat: g });
  }
  w.breakSeat = (s) => { s.seat.removeFromParent(); w.onBreak?.(s.seat.position); };
  // projector platform. Steps and platform run wall to wall, so there is no nook beside or between them to get trapped in
  const booth = w.solids.length; w.box(31, 2.4, 6.4, planks, 0, 0, 21.3); w.mesh(new THREE.PlaneGeometry(31, 6.4), planks, 0, 2.41, 21.3, { r: [-Math.PI / 2, 0, 0] }); w.lens = (x, z) => Math.max(0, Math.min(1, (z - 13.36) / 4.7)) * 3.3 + 0.4; // the lens rides above the steps
  for (let i = 0; i < 6; i++) { const y = 0.4 * (i + 1) - (i === 5 ? 0.02 : 0), z = 13.75 + i * 0.78; w.box(31, y, 0.78, planks, 0, 0, z); w.mesh(new THREE.BoxGeometry(31, 0.07, 0.08), gilt, 0, y - 0.03, z - 0.4); }
  for (const s of w.solids.slice(booth)) s.soft = true;
  const pj = w.projector = makeProjector(w, gilt, wood); pj.position.set(0, 2.4, 20.6); S.add(pj); w.solid(-0.9, 0.9, 2.4, 4.6, 19.7, 21.8);
  const bg = new THREE.CylinderGeometry(0.16, 5.4, 38.4, 28, 1, true); bg.translate(0, -19.2, 0); bg.rotateX(Math.PI / 2);
  w.beam = w.mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: clock, k: { value: 0.35 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float uTime,k; void main(){ float f=.6+.4*sin(u.x*50.+uTime*2.)*sin(u.x*23.-uTime*1.3); f*=.85+.15*sin(uTime*47.); gl_FragColor=vec4(vec3(1.,.9,.66)*f*k*.075*(.3+u.y),1.);}' }), 0, 4.15, 19.7, { recv: false }); w.beam.lookAt(0, 6.05 , 60); w.beam.rotation.set(0.05, 0, 0); w.beam.frustumCulled = false;
  // boxes with a painted audience
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = 0.2 + i * 5.8; w.mesh(new THREE.CylinderGeometry(2.1, 1.5, 1.5, 22, 1, false, 0, Math.PI), gilt, s * 15.4, 6.3, z, { r: [0, s > 0 ? Math.PI : 0, 0], cast: true }); w.mesh(new THREE.PlaneGeometry(3.4, 3.8), toon(0x3a1238), s * 15.44, 8.9, z, { r: [0, -s * Math.PI / 2, 0] }); w.mesh(curtain(3.8, 1.1, 5), velvet, s * 14.55, 10.6, z, { r: [0, -s * Math.PI / 2, 0] });
    for (const q of [-0.8, 0.7]) { const p = w.hang(F.star(pick(['#ffe28a', '#ff9ab8', '#8ae8e0', '#c8a0ff'])), 1.3, 1.3, s * 14.4, 7.7, z + q, { ry: -s * Math.PI / 2, rope: 0.01, amp: 0.09 }); p.userData.aud = 1; }
  }
  // gaslights and chandelier
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -2.6 + i * 5.8; w.mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.8, 8), gilt, s * 15.0, 3.6, z, { r: [0, 0, s * 0.7] }); w.mesh(new THREE.SphereGeometry(0.24, 14, 10), glow(0xffcf78, 2.2), s * 14.7, 4.1, z, { recv: false }); w.halo(s * 14.6, 4.1, z, 0xffa040, 3.2, 0.5); }
  for (const s of [-1, 1]) for (const z of [3, 14]) w.point(0xffa850, 44, s * 12.6, 4.6, z, 17);
  const ch = new THREE.Group(); ch.position.set(0, 10.8, 7); S.add(ch); w.mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 6), gilt, 0, 2.6, 0, { parent: ch }); for (const [R, y, n] of [[2.5, 0, 14], [1.5, 0.9, 9]]) { w.mesh(new THREE.TorusGeometry(R, 0.1, 8, 40), gilt, 0, y, 0, { parent: ch, r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < n; i++) { const a = i / n * 6.283; w.mesh(new THREE.SphereGeometry(0.13, 8, 6), glow(0xffe0a0, 2.6), Math.cos(a) * R, y + 0.25, Math.sin(a) * R, { parent: ch, recv: false }); w.mesh(new THREE.OctahedronGeometry(0.14), toon(0xbff0ff, { emissive: 0x305060 }), Math.cos(a) * R, y - 0.35, Math.sin(a) * R, { parent: ch, s: [0.7, 1.6, 0.7] }); } } w.halo(0, 0.4, 0, 0xffc070, 9, 0.3, ch); w.point(0xffc880, 60, 0, 10, 7, 24); w.anim.push(() => { ch.rotation.z = Math.sin(clock.value * 0.6) * 0.03; ch.rotation.y = clock.value * 0.05; });
  // painted ceiling
  const ceil = tex('ceil', 1024, 1024, (g, W) => { g.fillStyle = '#20306e'; g.fillRect(0, 0, W, W); for (let i = 0; i < 700; i++) stroke(g, rnd(W), rnd(W), 90, rnd(6), 18, pick(['#2a4a98', '#18245a', '#4a3a98', '#3a6ab0']), 0.4); for (let i = 0; i < 16; i++) { const c = canvas(128, 128); starFace(c.getContext('2d'), 128, 128, pick(['#ffe28a', '#ff9ab8', '#fff0c0'])); const a = i / 16 * 6.283; const R = 250 + (i % 3) * 85; g.drawImage(c, W / 2 + Math.cos(a) * R - 45, W / 2 + Math.sin(a) * R - 45, 90, 90); } moonFace(g, W / 2, W / 2, 120, { grin: 0.3 }); });
  w.mesh(new THREE.PlaneGeometry(33, 34), new THREE.MeshBasicMaterial({ map: ceil, color: 0xb0a8c8 }), 0, 14.9, 8, { r: [Math.PI / 2, 0, 0], recv: false });

  w.bigUmb = makeUmbrella(); w.bigUmb.rotation.z = Math.PI + 0.35; w.bigUmb.position.set(0, 0.8, 3); w.bigUmb.scale.setScalar(1.7); w.bigUmb.userData.canopy.scale.set(0.8, 0.8, 0.8); S.add(w.bigUmb); w.umbHalo = w.halo(0, 1.3, 3, 0xa0f0ff, 4.4, 0.3);
  const crank = w.crank = new THREE.Group(); crank.position.set(11, 2.55, -14.5); S.add(crank); const hot = toon(0xffd060, { emissive: 0xa06a10, rim: 0xffffff }); w.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 10), hot, 0, -0.1, 0, { parent: crank, r: [0, 0, 1.57] }); w.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 10), hot, 0.25, 0.18, 0, { parent: crank }); w.mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 12), hot, 0.42, 0.46, 0, { parent: crank, r: [0, 0, 1.57] }); w.halo(0, 0.1, 0, 0xffc850, 3, 0.6, crank);
  w.anim.push((dt, game) => {
    const t = clock.value, f = w.film_; w.bigUmb.rotation.y = t * 1.6; w.bigUmb.position.y = 0.85 + Math.sin(t * 2) * 0.12; crank.rotation.y = t * 2; crank.position.y = 2.6 + Math.sin(t * 2.4) * 0.1; med.rotation.z = Math.sin(t * 0.5) * 0.06;
    f.t += dt * f.run; f.look += ((game.pos.x / 12) - f.look) * Math.min(1, dt * 4); w.screenLight.intensity = 50 + Math.sin(t * 31) * 7 + Math.sin(t * 13) * 7 + w.screenMat.uniforms.uOpen.value * 25; w.beam.material.uniforms.k.value += ((f.run > 0.4 ? 0.95 : 0.5) - w.beam.material.uniforms.k.value) * dt * 2; pj.userData.spin(dt * f.run);
    f.next -= dt; if (f.next <= 0) { f.next = 1 / 14; drawFilm(fg, 1024, 590, f, t); w.filmTex.needsUpdate = true; }
  });
  w.spawn = V(0, 0, 11.5); w.yaw = 0;
  return w;
}

function makeProjector(w, gilt, wood) {
  const g = new THREE.Group(), blk = toon(0x2c2440, { rim: 0xffd0a0, rimPower: 0.6 }), film = toon(0x5a3a2a); const p = (geo, m, x, y, z, r) => w.mesh(geo, m, x, y, z, { parent: g, cast: true, r });
  p(new THREE.BoxGeometry(1.5, 0.7, 1.7), wood, 0, 0.35, 0); p(new THREE.BoxGeometry(0.8, 1.1, 1.4), blk, 0, 1.25, 0.1); p(new THREE.CylinderGeometry(0.2, 0.27, 0.7, 20), gilt, 0, 1.6, -0.9, [Math.PI / 2, 0, 0]); p(new THREE.SphereGeometry(0.17, 14, 10), glow(0xfff0c0, 4), 0, 1.6, -1.2); p(new THREE.CylinderGeometry(0.13, 0.2, 0.9, 12), blk, 0, 2.2, 0.5);
  const reels = []; for (const [y, z] of [[2.45, -0.45], [0.95, -0.95]]) { const r = new THREE.Group(); r.position.set(0.5, y, z); g.add(r); w.mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 32), gilt, 0, 0, 0, { parent: r, r: [0, Math.PI / 2, 0], cast: true }); w.mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.09, 28), film, 0, 0, 0, { parent: r, r: [0, 0, Math.PI / 2] }); for (let i = 0; i < 3; i++) w.mesh(new THREE.BoxGeometry(0.13, 1.22, 0.09), gilt, 0, 0, 0, { parent: r, r: [i * Math.PI / 3, 0, 0] }); reels.push(r); }
  const cr = new THREE.Group(); cr.position.set(-0.45, 1.2, 0.1); g.add(cr); cr.visible = false; w.mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), gilt, -0.1, 0, 0, { parent: cr, r: [0, 0, 1.57] }); w.mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), gilt, -0.24, 0.22, 0, { parent: cr }); w.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.25, 10), gilt, -0.35, 0.45, 0, { parent: cr, r: [0, 0, 1.57] });
  g.userData = { crank: cr, spin: (d) => { reels.forEach((r) => { r.rotation.x -= d * 5; }); cr.rotation.x -= d * 6; } }; return g;
}

// What is showing. The moon knows you are there.
function drawFilm(g, W, H, f, t) {
  const angry = f.mood, gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, angry > 0.5 ? '#3a0a4a' : '#142a6a'); gr.addColorStop(0.6, angry > 0.5 ? '#9a2050' : '#3a6aa8'); gr.addColorStop(1, angry > 0.5 ? '#ff8040' : '#e8a0b0'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff2c0'; for (let i = 0; i < 60; i++) { const x = (i * 173.3 + f.t * 6) % W, y = (i * 97.7) % (H * 0.8), s = 1.5 + (i % 4) + Math.sin(t * 5 + i); g.beginPath(); g.arc(x, y, Math.max(0.5, s), 0, 7); g.fill(); }
  const blink = Math.max(0, 1 - Math.abs(((t * 0.35) % 1) - 0.5) * 34), R = 150 + f.zoom * 130 + Math.sin(t * 1.4) * 5; moonFace(g, W / 2 + Math.sin(t * 0.4) * 14, H * 0.5 + Math.sin(t * 7) * 1.5, R, { look: f.look, blink, grin: 0.15 + angry * 0.85 });
  const c1 = F.cloud().image, c2 = F.cloud('#bfe8f0', '#7a90d8').image, sp = 0.6 + f.zoom; for (const s of [-1, 1]) { g.drawImage(c1, W / 2 + s * (330 + f.zoom * 170) - 300 + Math.sin(t * 0.5 + s) * 12, H - 215, 600, 225); g.drawImage(c2, W / 2 + s * (470 + f.zoom * 110) - 280, 10 + Math.sin(t * 0.4) * 8 * sp, 560, 200); }
}

// ===================================================== the moon
export function makeMoon() {
  reseed(41); const w = new World(), S = w.scene; w.film = 0.25; w.exp = 1.12; w.grav = 11; w.jump = 9;
  S.add(skyDome(['#1a1060', '#ff6fa8', '#28c8c0', '#ffb85a'], 1, 1.3)); S.fog = new THREE.Fog(0xb060c0, 50, 260);
  S.add(new THREE.HemisphereLight(0xb0a0ff, 0xe070a0, 1.7)); w.sun(0xfff0c8, 2.1, 20, 30, 14, 34);
  const H = w.height = (x, z) => { const path = Math.exp(-((x - Math.sin(z * 0.045) * 5) ** 2) / 60); return (Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) * 2.6 + Math.sin(x * 0.05 + z * 0.07) * 2.8 + Math.abs(x) * 0.09) * (1 - path * 0.75) + Math.max(0, -z - 30) * 0.13 - Math.max(0, -z - 72) * 0.33; };
  const geo = new THREE.PlaneGeometry(240, 240, 180, 180); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i) - 50)); geo.computeVertexNormals(); w.mesh(geo, toon(0xffffff, { map: T.moonGround([18, 18]), rim: 0xffb0f0, rimPower: 0.3 }), 0, 0, -50);
  // mushrooms that breathe
  const capG = new THREE.LatheGeometry([[0, 1], [0.35, 0.96], [0.72, 0.76], [0.97, 0.42], [1.05, 0.1], [0.95, 0], [0.5, 0.1], [0.12, 0.14]].map((a) => new THREE.Vector2(...a)), 24), stemG = new THREE.LatheGeometry([[0.3, 0], [0.2, 0.3], [0.14, 0.7], [0.17, 1.02]].map((a) => new THREE.Vector2(...a)), 14);
  const N = 190, cols = [0xffffff, 0x80e8ff, 0xffd070, 0xc890ff, 0x90ffb0].map((c) => new THREE.Color(c)), caps = new THREE.InstancedMesh(capG, toon(0xffffff, { map: T.cap(), emissive: 0x7a2a5a, emissiveMap: T.cap(), side: THREE.DoubleSide, sway: 0.045, rim: 0xffe0ff, rimPower: 0.8 }), N), stems = new THREE.InstancedMesh(stemG, toon(0xffeeda, { emissive: 0x6a3a5a, rim: 0xffffff }), N), m4 = new THREE.Matrix4(); caps.castShadow = stems.castShadow = true; caps.frustumCulled = stems.frustumCulled = false;
  for (let i = 0; i < N; i++) {
    let x, z; do { x = rnd(-62, 62); z = rnd(-125, 22); } while (Math.abs(x - Math.sin(z * 0.045) * 5) < 4.6 || (z < -74 && Math.abs(x) < 30)); const near = Math.abs(x) < 16, h = near ? rnd(1.2, 7) : rnd(4, 15), r = h * rnd(0.32, 0.55), y = H(x, z) - 0.15;
    m4.makeScale(h * 0.62, h, h * 0.62); m4.setPosition(x, y, z); stems.setMatrixAt(i, m4); m4.makeScale(r, r * 0.85, r); m4.setPosition(x, y + h * 0.92, z); caps.setMatrixAt(i, m4); caps.setColorAt(i, cols[i % 5]); if (near) w.solid(x - h * 0.12, x + h * 0.12, y, y + h, z - h * 0.12, z + h * 0.12);
  } S.add(caps, stems);
  // crystals
  const cr = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 2.6, 5), toon(0x9ff4ff, { emissive: 0x1a7a90, rim: 0xffffff, rimPower: 1 }), 130), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < 130; i++) { const c = Math.floor(i / 5); reseed(900 + c * 77); const z = rnd(-100, 16), s = rnd() > 0.5 ? 1 : -1, x = Math.sin(z * 0.045) * 5 + s * rnd(5.5, 22); reseed(3000 + i * 13); const xx = x + rnd(-1.2, 1.2), zz = z + rnd(-1.2, 1.2), k = rnd(0.5, 1.7); e.set(rnd(-0.6, 0.6), rnd(3), rnd(-0.6, 0.6)); q.setFromEuler(e); m4.compose(V(xx, H(xx, zz) + 0.6 * k, zz), q, V(k, k, k)); cr.setMatrixAt(i, m4); } cr.castShadow = true; cr.frustumCulled = false; S.add(cr);
  // lamps along the way: tiny moons on stalks
  const lampF = tex('lamp', 256, 256, (g) => moonFace(g, 128, 128, 118, { grin: 0.7 })); for (let i = 0; i < 13; i++) { const z = 8 - i * 7, s = i % 2 ? 1 : -1, x = Math.sin(z * 0.045) * 5 + s * 3.4, y = H(x, z); w.mesh(new THREE.CylinderGeometry(0.05, 0.12, 2.6, 8), toon(0x6a3a90), x, y + 1.3, z, { cast: true }); const f = w.mesh(new THREE.PlaneGeometry(1.3, 1.3), flat(lampF, { color: new THREE.Color(0.95, 0.92, 0.85) }), x, y + 3, z); w.halo(x, y + 3, z, 0xffd080, 5, 0.26); w.anim.push((dt, G) => { f.rotation.y = Math.atan2(G.cam.x - x, G.cam.z - z); f.rotation.z = Math.sin(clock.value * 1.5 + i) * 0.16; f.position.y = y + 3 + Math.sin(clock.value * 1.2 + i) * 0.12; }); if (i % 3 === 0 && i < 10) w.point(0xffc070, 9, x, y + 3, z, 14); }
  // sky furniture: on wires that go up forever
  reseed(77); for (let i = 0; i < 26; i++) { const a = rnd(-1.5, 1.5), R = rnd(50, 130), s = rnd(3, 11); w.hang(F.star(pick(['#ffe28a', '#ff9ab8', '#8ae8e0', '#c8a0ff'])), s, s, Math.sin(a) * R, rnd(20, 62), -20 - Math.cos(a) * R, { rope: 120, amp: 1.4, color: new THREE.Color(1.3, 1.25, 1.15) }); } for (let i = 0; i < 9; i++) w.hang(F.cloud(...pick([['#f6d6e6', '#a890d8'], ['#bfe8f0', '#7a90d8'], ['#ffd8b0', '#e08aa0']])), rnd(34, 60), rnd(13, 20), rnd(-120, 120), rnd(10, 34), rnd(-170, -120), { rope: 120, amp: 2.4 });
  const ea = w.mesh(new THREE.PlaneGeometry(76, 76), flat(F.earth(), { fog: false, color: new THREE.Color(1.15, 1.15, 1.2) }), -74, 74, -205, { recv: false }); ea.lookAt(0, 6, 0); w.halo(-74, 74, -208, 0x60c0ff, 150, 0.35); w.anim.push(() => { ea.rotation.z = Math.sin(clock.value * 0.05) * 0.2; });
  // drifting dream-dust
  const n = 700, dp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { dp[i * 3] = rnd(-40, 40); dp[i * 3 + 1] = rnd(0, 18); dp[i * 3 + 2] = rnd(-95, 20); } const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); S.add(new THREE.Points(dg, new THREE.PointsMaterial({ map: F.glow(), size: 0.3, color: new THREE.Color(2, 1.6, 1.1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); w.anim.push((dt) => { for (let i = 0; i < n; i++) { dp[i * 3 + 1] += dt * 0.5; dp[i * 3] += Math.sin(clock.value * 0.5 + i) * dt * 0.6; if (dp[i * 3 + 1] > 18) dp[i * 3 + 1] = 0; } dg.attributes.position.needsUpdate = true; });
  const c = w.cthulhu = makeCthulhu(); c.scale.setScalar(4.3); c.position.set(8, -190, -200); c.rotation.y = Math.PI; c.visible = false; S.add(c); w.anim.push(() => c.visible && c.userData.update());
  for (const s of [-1, 1]) w.solid(s * 24, s * 26, -20, 60, -130, 30); w.solid(-30, 30, -20, 60, 14, 16); w.solid(-30, 30, -20, 60, -80, -78);
  w.spawn = V(0, H(0, 8) + 0.1, 8); w.yaw = 0;
  return w;
}
