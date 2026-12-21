import '@fontsource/limelight';
import '@fontsource/im-fell-english';
import * as THREE from 'three';
import { View, FX, clock, glow } from './render.js';
import { Sound } from './audio.js';
import { Hero, Selenite, PaperStar, MoonBeast, angDamp, flashMat } from './actors.js';
import { makeShop, makeTheater, makeMoon } from './worlds.js';
import { moonFace } from './paint.js';

const $ = (s) => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const query = new URLSearchParams(location.search);

class Game {
  constructor() {
    this.view = new View($('#game')); this.sound = new Sound(); this.fx = new FX(); this.hero = new Hero(); this.keys = new Set();
    this.pos = V(); this.vel = V(); this.enemies = []; this.orbs = []; this.motes = []; this.rings = []; this.timers = [];
    this.cam = this.view.camera.position; this.camYaw = 0; this.camPitch = -0.05; this.yaw = 0; this.hp = 100; this.inv = 0; this.dashT = 0; this.dashCool = 0; this.jumps = 0; this.coyote = 0; this.fireT = 0; this.bloomT = 0; this.aimT = 0; this.camDist = 4; this.recoil = 0;
    this.sens = +(localStorage.getItem('eom-sens') || 1); this.sound.vol = +(localStorage.getItem('eom-vol') ?? 0.7); this.playing = false; this.control = true; this.armed = false; this.slow = 1; this.iris = 0; this.irisTo = 0; this.hurtFx = 0; this.kills = 0; this.time = 0; this.shots = 0; this.hits = 0;
    this.orbGeo = new THREE.SphereGeometry(0.24, 12, 10); this.orbMat = glow(0xffb0ff, 3); this.ringGeo = new THREE.TorusGeometry(1, 0.045, 6, 56); this.ringGeo.rotateX(Math.PI / 2);
    this.input(); this.go('shop');
  }
  // ------------------------------------------------ input
  input() {
    const el = this.view.renderer.domElement; this.mouse = { l: false, r: false };
    addEventListener('keydown', (e) => { if (!this.playing) return; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); if (e.code === 'Space') this.jumpBuf = 0.14; if (e.code.startsWith('Shift')) this.dash(); if (e.code === 'KeyE') this.useBuf = 0.2; if (e.code === 'Escape' && !document.pointerLockElement) this.pause(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.l = this.mouse.r = false; });
    addEventListener('mousedown', (e) => { if (!this.playing) return; if (!document.pointerLockElement && e.target === el) this.lock(); if (e.button === 0) this.mouse.l = true; if (e.button === 2) this.mouse.r = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (!this.playing || !this.control) return; if (!document.pointerLockElement && !this.noLock) return; const k = 0.0021 * this.sens; this.camYaw -= clamp(e.movementX, -160, 160) * k; this.camPitch = clamp(this.camPitch - clamp(e.movementY, -160, 160) * k, -1.15, 1.1); });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { this.hadLock = true; this.noLock = false; } else if (this.hadLock && this.playing) this.pause(); });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    $('#play').onclick = () => this.resume(); $('#vol').value = this.sound.vol; $('#sens').value = this.sens; $('#qual').value = this.view.q;
    $('#vol').oninput = (e) => { this.sound.setVol(+e.target.value); localStorage.setItem('eom-vol', e.target.value); }; $('#sens').oninput = (e) => { this.sens = +e.target.value; localStorage.setItem('eom-sens', e.target.value); }; $('#qual').onchange = (e) => this.view.setQuality(e.target.value);
  }
  lock() { try { const p = this.view.renderer.domElement.requestPointerLock(); p?.catch?.(() => { this.noLock = true; }); } catch { this.noLock = true; } }
  resume() { this.sound.start(); this.sound.fx('bell'); this.playing = true; $('#menu').classList.add('off'); $('#hud').classList.remove('off'); $('#play').textContent = 'Carry on'; $('#play').blur(); this.lock(); if (!this.begun) { this.begun = true; this.card('Christmas Eve', 'One more gift to find, and the shops are closing.', 3.4); } if (this.over) location.reload(); }
  pause() { this.playing = false; this.keys.clear(); this.mouse.l = this.mouse.r = false; $('#menu').classList.remove('off'); $('#hud').classList.add('off'); if (this.sound.ok) this.sound.ctx.suspend(); document.exitPointerLock?.(); }
  // ------------------------------------------------ helpers
  after(t, f) { this.timers.push({ t, f }); }
  card(a, b = '', dur = 2.6, top = false) { const c = $('#card'); c.querySelector('p').textContent = a; c.querySelector('small').textContent = b; c.classList.toggle('top', top); c.classList.remove('off'); this.cardT = dur; }
  goal(text, mark) { $('#goal').textContent = text; this.markAt = mark ?? null; if (text) this.sound.fx('bell'); }
  onKill(e, c) { this.kills++; this.enemies = this.enemies.filter((q) => q !== e); this.fx.stop = e.big ? 0.22 : 0.035; this.fx.shake = Math.max(this.fx.shake, e.big ? 1 : 0.16); const n = e.big ? 14 : this.hp < 45 ? 3 : 2; for (let i = 0; i < n; i++) this.mote(c); if (e.big) { this.slowmo = 1.1; } }
  mote(c) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.moteMap ??= this.fx.sparks[0].material.map, color: new THREE.Color(0.35, 1.5, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(0.5); s.position.copy(c); this.world.scene.add(s); this.motes.push({ s, v: V((Math.random() - 0.5) * 6, 4 + Math.random() * 3, (Math.random() - 0.5) * 6), t: 0 }); }
  shootOrb(p, v) { const m = new THREE.Mesh(this.orbGeo, this.orbMat); m.position.copy(p); this.world.scene.add(m); this.orbs.push({ m, v, t: 0 }); }
  shock(p, R, dmg) { const m = new THREE.Mesh(this.ringGeo, glow(0xffc070, 2.5)); m.material.transparent = true; m.position.copy(p); m.position.y += 0.15; this.world.scene.add(m); this.rings.push({ m, R, dmg, t: 0, hit: false }); this.fx.shake = Math.max(this.fx.shake, 0.75); this.sound.fx('slam'); for (let i = 0; i < 10; i++) { const a = i * 0.628; this.fx.smoke(p.clone().add(V(Math.cos(a) * 2, 0.3, Math.sin(a) * 2)), [0xe8c890, 0xb89ac8], 1, 1.5, 3); } }
  hurt(d, from, force = 8) {
    if (this.inv > 0 || this.dashT > 0 || this.dead || !this.control || this.god) return; this.hp -= d; this.inv = 0.45; this.hurtFx = 1; this.fx.shake = Math.max(this.fx.shake, 0.4); this.sound.fx('hurt');
    if (from) { const k = this.pos.clone().sub(from); k.y = 0; k.normalize().multiplyScalar(force); this.vel.x += k.x; this.vel.z += k.z; this.vel.y = Math.max(this.vel.y, 3); }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.control = false; this.slow = 0.35; this.card('The reel snaps', 'Threading it back up.', 2.4); this.irisTo = 1; this.after(1.1, () => { this.slow = 1; this.go(this.where, this.cp); }); }
  }
  dash() { if (this.dashCool > 0 || !this.control || this.where === 'shop') return; const d = this.wish(); if (d.lengthSq() < 0.1) d.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)); this.dashDir = d.normalize(); this.dashT = 0.2; this.dashCool = 0.75; this.sound.fx('dash'); this.fx.smoke(this.pos.clone().add(V(0, 0.6, 0)), [0x8ff0e0, 0xffc0e0], 5, 0.8, 2); }
  wish() { const k = this.keys, f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), r = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), s = Math.sin(this.camYaw), c = Math.cos(this.camYaw); this.fwd = f; this.right = r; const v = V(-s * f + c * r, 0, -c * f - s * r); if (v.lengthSq() > 1) v.normalize(); return v; }
  aim() { const cp = Math.cos(this.camPitch); return V(-Math.sin(this.camYaw) * cp, Math.sin(this.camPitch), -Math.cos(this.camYaw) * cp); }
  trace(o, d, max, fat = 0.22) {
    let t = this.world.ray(o, d, max), who = null; const skip = this.camDist * 0.75;
    for (const e of this.enemies) for (const k of e.big ? [0.2, 0.45, 0.72] : e.kind === 'star' ? [0.5] : [0.25, 0.6, 0.95]) { const c = e.pos.clone(); c.y += e.h * k; c.sub(o); const q = c.dot(d); if (q < skip || q > t + e.r) continue; const r = (e.big ? 1.15 : e.kind === 'star' ? 0.8 : e.r * 0.9) + fat, m2 = c.lengthSq() - q * q; if (m2 < r * r) { const h = q - Math.sqrt(r * r - m2) * 0.7; if (h < t) { t = h; who = e; } } }
    return { t, who, p: o.clone().addScaledVector(d, t) };
  }
  shoot(dt) {
    this.fireT -= dt; this.bloomT -= dt; if (!this.armed || !this.control) return; const d = this.aim(), o = this.cam.clone(), mz = V();
    if (this.mouse.l && this.fireT <= 0) {
      this.fireT = 0.125; this.aimT = 0.9; this.shots++; d.x += (Math.random() - 0.5) * 0.008; d.y += (Math.random() - 0.5) * 0.008; const h = this.trace(o, d, 120); this.hero.muzzle(mz); this.fx.tracer(mz, h.p, this.shots % 2 ? 0x7ff0ff : 0xffd870, 1.6); this.fx.spark(mz, 0xa0f4ff, 2, 3, 0.3); this.fx.light(mz, 0x80e8ff, 6); this.fx.spark(h.p, h.who ? h.who.smoke[0] : 0xffe0a0, 5, 5); this.hero.kick = 0.6; this.recoil += 0.0035; this.sound.fx('shot');
      if (h.who) this.strike(h.who, 12, d, 2.4);
    }
    if (this.mouse.r && this.bloomT <= 0) {
      this.bloomT = 0.95; this.fireT = 0.25; this.aimT = 0.9; this.hero.umb.userData.open = 1.5; this.hero.kick = 2; this.hero.muzzle(mz); this.recoil += 0.03; this.sound.fx('bloom'); this.fx.shake = Math.max(this.fx.shake, 0.35); this.fx.light(mz, 0xd080ff, 22); this.fx.smoke(mz, [0xc080ff, 0xff90d0, 0x80f0e8], 7, 0.9, 5);
      for (let i = 0; i < 14; i++) { const q = d.clone(), a = i * 2.4, r = 0.012 * Math.sqrt(i) * 3; const rt = V(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)); q.addScaledVector(rt, Math.cos(a) * r); q.y += Math.sin(a) * r; q.normalize(); const h = this.trace(o, q, 22 + this.camDist, 0.3); this.fx.tracer(mz, h.p, [0xd890ff, 0xff90c8, 0x90fff0][i % 3], 2.2, 0.7); if (h.who) this.strike(h.who, 11, d, 3.4); else if (i % 3 === 0) this.fx.spark(h.p, 0xe0a0ff, 2, 4); }
      if (!this.grounded) this.vel.addScaledVector(d, -5);
      for (const b of [...this.orbs]) if (b.m.position.distanceTo(this.pos) < 6) { this.fx.spark(b.m.position, 0xffb0ff, 8, 5); b.t = 99; }
    }
  }
  strike(e, dmg, d, f) { e.hurt(dmg, V(d.x, 0.1, d.z).normalize(), f); this.hits++; this.hitT = 0.09; this.sound.fx('hit'); }
  // ------------------------------------------------ scenes
  go(name, cp = 0) {
    this.where = name; this.cp = cp; const make = { shop: makeShop, theater: makeTheater, moon: makeMoon }[name]; for (const e of this.enemies) e.g.removeFromParent();
    this.enemies = []; this.orbs = []; this.motes = []; this.rings = []; this.timers = []; this.queue = []; this.use = null; this.touch = null; this.step = null; this.markAt = null; $('#goal').textContent = ''; $('#reel').classList.add('off'); $('#boss').classList.add('off');
    const old = this.world; for (const o of [this.fx.group, this.hero.g, this.hero.scarfG]) o.removeFromParent(); old?.scene.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.isLight) o.dispose?.(); });
    const w = this.world = make(); w.scene.add(this.fx.group, this.hero.g, this.hero.scarfG); this.view.setScene(w.scene); this.pos.copy(w.spawn); this.vel.set(0, 0, 0); this.camYaw = this.yaw = w.yaw; this.camPitch = -0.06; this.hp = 100; this.dead = false; this.control = true; this.inv = 1; this.slow = 1; this.hero.fall = 0; this.hero.scarf.forEach((c) => c.p.set(0, 0, 0)); this.warp = 0; this.irisTo = 0; this.iris = 1; this.view.u.uExp.value = w.exp; this.view.u.uFilm.value = w.film; this.sound.play(name);
    this.hero.gift.visible = name === 'shop'; this.armed = name !== 'shop'; this.hero.umb.visible = true; w.onBreak = (p) => { this.fx.smoke(p.clone().add(V(0, 0.7, 0)), [0xd04060, 0xf0c060], 8, 1.3, 5); this.fx.spark(p, 0xffc060, 10, 8); this.sound.fx('slam'); }; this[name](cp); if (name === 'theater') this.warm();
  }
  // draw every monster and effect once behind the closed iris, so nothing stutters the first time it appears
  warm() {
    const vis = [], cam = this.view.camera; cam.position.set(0, 2.5, 12); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld();
    const es = [Selenite, Selenite, PaperStar, MoonBeast].map((C, i) => { const e = new C(this, V(i * 2 - 3, 0.5, 4)); e.g.position.copy(e.pos); return e; }); es[1].meshes.forEach((m) => { m.material = flashMat; });
    const ring = new THREE.Mesh(this.ringGeo, glow(0xffc070, 2.5)); ring.material.transparent = true; const orb = new THREE.Mesh(this.orbGeo, this.orbMat); for (const m of [ring, orb]) { m.position.set(0, 1, 5); this.world.scene.add(m); }
    this.fx.group.traverse((o) => { if (!o.visible) { vis.push(o); o.visible = true; o.position.set(0, 2, 5); } }); this.view.u.uIris.value = 1; this.view.render(); this.view.render();
    for (const o of vis) o.visible = false; for (const e of es) e.g.removeFromParent(); ring.removeFromParent(); orb.removeFromParent();
  }
  shop() {
    const w = this.world; this.goal('Find one more gift', w.goal);
    this.use = { p: V(0, 0, -7.3), r: 2, text: 'Touch the camera', f: () => this.poof() };
    this.step = () => { if (!this.saw && this.pos.z < -1.2) { this.saw = true; this.card('What a camera', 'It would make an amazing gift.', 3, true); } };
  }
  poof() {
    const w = this.world; this.use = null; this.goal(''); this.control = false; this.vel.set(0, 0, 0); this.sound.fx('warp'); this.sound.play(null); const c = V(0, 2.1, -7.8);
    this.fx.boom(c, [0xffe070, 0xff70b0, 0x60e8e0, 0xb080ff], 0.5); this.hero.gift.visible = false; this.fx.smoke(this.pos.clone().add(V(0, 1, 0)), [0xc8283c, 0xffd060], 8, 0.8, 4); let t = 0;
    this.step = (dt) => { t += dt; this.warp = Math.min(1.25, t * 0.42); if (Math.random() < dt * 14) this.fx.smoke(c, [[0xffe070], [0xff70b0], [0x60e8e0], [0xb080ff]][Math.floor(Math.random() * 4)], 2, 1.3, 5); w.camLight.color.setHSL((t * 0.5) % 1, 1, 0.6); w.camLight.intensity = 14 + t * 9; if (t > 1.3) this.hero.fall = Math.min(1, (t - 1.3) * 1.7) ** 2; if (t > 2.7) this.irisTo = 1; if (t > 3.7) { this.step = null; this.go('theater'); } };
  }
  put(kind, x, y, z, o) { const C = { s: Selenite, p: PaperStar, b: MoonBeast }[kind]; const e = new C(this, V(x, y, z), o); this.enemies.push(e); this.fx.smoke(V(x, y + 0.6, z), kind === 'b' ? [0xffa0c8, 0xc0a0ff] : [0xfff0c0, 0xb0d8ff], 6, 1.1, 3); this.sound.fx('spawn'); return e; }
  fromScreen(n, gap = 0.35) { for (let i = 0; i < n; i++) this.queue.push({ t: i * gap, f: () => { const x = (Math.random() - 0.5) * 11; this.put('s', x, 3.2 + Math.random() * 3, -17.4, { leap: V((Math.random() - 0.5) * 5, 5, 9 + Math.random() * 9) }); } }); }
  stars(n) { for (let i = 0; i < n; i++) this.queue.push({ t: 0.3 + i * 0.5, f: () => { const x = (Math.random() - 0.5) * 20, z = -4 + Math.random() * 14; this.put('p', x, 9, z, { home: V(x, 4.4 + Math.random() * 1.8, z) }); } }); }
  get quiet() { return !this.queue.length && !this.enemies.length; }
  theater(cp) {
    const w = this.world, u = w.screenMat.uniforms.uOpen, f = w.film_, pj = w.projector, PJ = V(0, 4.6, 20.4); const S = {};
    const hideUmb = () => { w.bigUmb.visible = false; w.umbHalo.visible = false; }, hideCrank = () => { w.crank.visible = false; };
    S.wake = () => {
      this.armed = false; this.hero.umb.visible = false; this.control = false; this.hero.fall = 1; let t = 0; this.camPitch = 0.12;
      this.step = (dt) => { t += dt; this.hero.fall = clamp(1 - (t - 1.6) / 1.1, 0, 1); if (t > 2.7 && !this.control) { this.control = true; this.card('This is not the shop', '', 2.2, true); this.goal('Get your umbrella', V(0, 2.6, -10.4)); } this.touchAt(V(0, 1.2, -10.4), 1.8, S.umbrella); };
    };
    S.umbrella = () => { hideUmb(); this.cp = 1; this.armed = true; this.hero.umb.visible = true; this.sound.fx('get'); this.fx.burst(this.pos.clone().add(V(0, 1.2, 0)), 12); f.mood = 1; f.zoom = 0.55; this.goal('Clear the house'); this.card('The film objects', '', 1.8, true); this.after(0.8, () => { this.sound.fx('roar', 0.6); this.fx.shake = 0.5; this.fromScreen(5); }); let w2 = 0; this.step = (dt) => { w2 += dt; if (w2 > 3 && this.quiet) { this.step = null; this.fromScreen(4); this.stars(2); let k = 0; this.step = (d) => { k += d; if (k > 3 && this.quiet) S.crank(); }; } }; };
    S.crank = () => { hideUmb(); this.cp = 2; f.mood = 0.3; this.goal('Grab the projector crank', V(11, 2.8, -14.5)); this.stars(1); this.step = () => this.touchAt(V(11, 1.2, -14.5), 2.5, S.carry); };
    S.carry = () => { hideUmb(); hideCrank(); this.cp = 3; this.sound.fx('get'); this.fx.burst(this.pos.clone().add(V(0, 1.4, 0)), 9); f.mood = 1; this.goal('Get it to the projector', PJ); this.fromScreen(5, 0.5); this.stars(2); this.use = { p: V(0, 2.4, 20.4), r: 3, text: 'Start the film', f: S.wind }; this.step = null; };
    S.wind = () => {
      hideUmb(); hideCrank(); this.use = null; this.cp = 3; pj.userData.crank.visible = true; this.sound.fx('lever'); f.run = 2.2; f.mood = 1; this.goal('Keep the film running'); $('#reel').classList.remove('off'); let p = 0, nx = 1.5, jam = false, jammed = false, beast = null, n = 0;
      this.step = (dt) => {
        if (!jammed) p += dt / 46; $('#reel label').textContent = jammed ? 'Jammed' : 'Reel one'; $('#reel span').style.transform = `scaleX(${Math.min(1, p)})`; f.zoom = 0.55 + p * 0.7; u.value = Math.max(0, p - 0.25) * 0.42; nx -= dt;
        if (nx <= 0 && this.enemies.length + this.queue.length < (beast && !beast.dead ? 5 : 8)) { nx = 5.2; n++; this.fromScreen(n > 3 ? 4 : 3); if (n % 2 === 0) this.stars(1 + (n > 3 ? 1 : 0)); }
        if (p > 0.4 && !jam) { jam = jammed = true; f.run = 0; this.sound.fx('slam'); this.fx.spark(V(0, 4, 20), 0xffc060, 24, 9, 0.4); this.goal('It jammed! Give it a whack', PJ); this.use = { p: V(0, 2.4, 20.4), r: 3, text: 'Whack the projector', f: () => { jammed = false; this.use = null; f.run = 2.2; this.sound.fx('lever'); this.fx.shake = 0.3; this.goal('Keep the film running'); } }; }
        if (p > 0.56 && !beast) { this.goal('Moon-beast!'); this.fx.boom(V(0, 6, -17), [0xffa0c8, 0xb080ff, 0xffe080], 1.6); this.sound.fx('boom'); beast = this.beast = this.put('b', 0, 4, -16.4, { leap: V(0, 9, 15) }); }
        if (p >= 1) S.open();
      };
    };
    S.open = () => { hideUmb(); hideCrank(); this.cp = 4; pj.userData.crank.visible = true; f.run = 3; f.mood = 1; $('#reel').classList.add('off'); this.goal('Through the screen!', V(0, 5, -18)); this.sound.fx('warp'); this.fx.shake = 0.8; this.card('The screen is open', '', 1.8, true); let k = 1.5; this.step = (dt) => { u.value = Math.min(1, u.value + dt * 0.6); k -= dt; if (k < 0 && this.enemies.length < 7) { k = 3.4; this.fromScreen(2); } if (u.value > 0.8 && this.pos.z < -15.9 && Math.abs(this.pos.x) < 7.2 && this.pos.y > 1) { this.step = null; this.cross(); } }; };
    if (cp) this.pos.set(...[[0, 1.2, -11], [0, 0, 4], [9, 1.2, -13], [0, 0, 10]][cp - 1]); if (cp === 4) this.camYaw = 0; f.mood = cp ? 1 : 0; [S.wake, S.umbrella, S.crank, S.carry, S.open][cp]();
  }
  cross() { this.goal(''); this.control = false; this.vel.set(0, 2, -6); this.sound.fx('warp'); this.sound.play(null); let t = 0; this.step = (dt) => { t += dt; this.warp = Math.min(1.4, t * 1.1); this.flash = Math.max(this.flash, t * 0.6 - 0.3); if (t > 1.7) { this.step = null; this.go('moon'); this.flash = 1; } }; }
  moon() {
    const w = this.world; this.warp = 1; let s = 0, t = 0; this.card('The moon', '', 2.6, true); this.goal('Follow the lights', V(3, w.height(3, -66) + 3, -66));
    this.step = (dt) => {
      this.warp = Math.max(0, this.warp - dt * 0.8); if (s === 0 && this.pos.z < -46) { s = 1; t = 0; this.goal(''); this.sound.play(null); this.sound.fx('roar', 2.2); w.cthulhu.visible = true; }
      if (s === 1) { t += dt; const k = clamp(t / 7, 0, 1), e = k * k * (3 - 2 * k); w.cthulhu.position.y = -190 + e * 186; this.fx.shake = Math.max(this.fx.shake, 0.32 * (1 - k) + 0.05); this.irisC = null; if (t > 1) { this.camYaw = angDamp(this.camYaw, Math.atan2(-(8 - this.pos.x), 190 + this.pos.z), 1.6, dt); this.camPitch += (0.3 - this.camPitch) * dt * 1.4; } if (t > 4.6 && !this.r2) { this.r2 = true; this.sound.fx('roar', 2.4); this.fx.shake = 1; this.sound.play('boss'); } if (t > 9.2) { s = 2; this.control = false; this.irisTo = 1; this.end(); } }
    };
  }
  end() { this.over = true; const m = Math.floor(this.time / 60), s = String(Math.floor(this.time % 60)).padStart(2, '0'); this.after(1.2, () => { this.card('End of reel one', `Somebody let the moon-beasts out. Now you know who. You sent ${this.kills} back to smoke in ${m}:${s}.`, 9); this.after(8.5, () => { $('#play').textContent = 'Play again'; this.pause(); }); }); }
  touchAt(p, r, f) { if (Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < r && Math.abs(this.pos.y - p.y) < 1.6) { this.step = null; f(); } }
  // ------------------------------------------------ frame
  update(raw) {
    if (this.fx.stop > 0) { this.fx.stop -= raw; raw *= 0.06; } if (this.slowmo > 0) { this.slowmo -= raw; raw *= 0.35; } const dt = raw * this.slow; clock.value += dt; if (this.playing && this.control && !this.over) this.time += dt;
    for (const t of [...this.timers]) { t.t -= dt; if (t.t <= 0) { this.timers = this.timers.filter((q) => q !== t); t.f(); } } for (const q of [...this.queue]) { q.t -= dt; if (q.t <= 0) { this.queue = this.queue.filter((x) => x !== q); q.f(); } }
    this.step?.(dt); const w = this.world, shop = this.where === 'shop';
    // move
    const wish = this.control ? this.wish() : V(), sp = shop ? 5 : 9.6; this.dashT -= dt; this.dashCool -= dt; this.inv -= dt; this.jumpBuf = (this.jumpBuf ?? 0) - dt; this.useBuf = (this.useBuf ?? 0) - dt; this.aimT -= dt;
    if (this.dashT > 0) { this.vel.x = this.dashDir.x * 25; this.vel.z = this.dashDir.z * 25; this.vel.y = Math.max(this.vel.y, 0); if (Math.random() < dt * 60) this.fx.spark(this.pos.clone().add(V(0, 0.9, 0)), 0x90ffe8, 1, 1, 0.4); }
    else { const a = this.grounded ? 14 : 5; const k = 1 - Math.exp(-a * dt); this.vel.x += (wish.x * sp - this.vel.x) * k; this.vel.z += (wish.z * sp - this.vel.z) * k; }
    this.vel.y -= w.grav * dt; this.coyote = this.grounded ? 0.1 : this.coyote - dt; if (this.grounded) this.jumps = 0;
    if (this.jumpBuf > 0 && this.control && (this.coyote > 0 || this.jumps < 2)) { this.jumps = this.coyote > 0 ? 1 : 2; this.coyote = 0; this.jumpBuf = 0; this.vel.y = w.jump * (this.jumps === 2 ? 0.92 : 1); this.grounded = false; this.sound.fx('jump'); if (this.jumps === 2) { this.hero.umb.userData.open = 1.2; this.fx.smoke(this.pos, [0xd0b0ff, 0xffffff], 5, 0.7, 2); } }
    const sub = this.dashT > 0 ? 3 : 1; for (let i = 0; i < sub; i++) { this.pos.addScaledVector(this.vel, dt / sub); w.collide(this.pos, 0.38, 1.75); } const f = w.floor(this.pos.x, this.pos.z, this.pos.y + 0.5);
    if (this.pos.y <= f || (this.grounded && this.vel.y <= 0 && this.pos.y - f < 0.45)) { this.pos.y = f; this.vel.y = 0; this.grounded = true; } else this.grounded = false; if (this.pos.y < -60) this.hurt(999);
    this.shoot(dt);
    const speed = Math.hypot(this.vel.x, this.vel.z), aiming = this.armed && this.aimT > 0; if (aiming) this.yaw = angDamp(this.yaw, this.camYaw, 24, dt); else if (speed > 0.6) this.yaw = angDamp(this.yaw, Math.atan2(-this.vel.x, -this.vel.z), 13, dt);
    this.hero.update(dt, { pos: this.pos, yaw: this.yaw, speed, side: aiming ? this.right : 0, backward: aiming && this.fwd < 0, grounded: this.grounded, vy: this.vel.y, aim: aiming, pitch: this.camPitch + 0.02, dash: this.dashT > 0, armed: this.armed, onStep: () => this.sound.fx('step') });
    // interact
    const u = this.use, near = u && this.control && this.pos.distanceTo(u.p) < u.r + 0.6; $('#prompt').classList.toggle('off', !near); if (near && this.promptText !== u.text) { this.promptText = u.text; $('#prompt').innerHTML = `<b>E</b>${u.text}`; } if (near && this.useBuf > 0) { this.useBuf = 0; u.f(); }
    for (const e of [...this.enemies]) if (!e.dead) e.update(dt);
    for (const e of this.enemies) if (e.big && this.pos.y < e.pos.y + e.h) { const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 0.01, m = e.r + 0.7; if (d < m) { this.pos.x = e.pos.x + dx / d * m; this.pos.z = e.pos.z + dz / d * m; w.collide(this.pos, 0.38, 1.75); } }
    // orbs, rings, starlight
    const chest = this.pos.clone().add(V(0, 1.05, 0)); for (const b of this.orbs) { b.t += dt; b.m.position.addScaledVector(b.v, dt); b.m.scale.setScalar(1 + Math.sin(b.t * 22) * 0.18); if (Math.random() < dt * 22) this.fx.one('sparks', b.m.position, { color: 0xff90f0, k: 1.5, size: 0.4, life: 0.3 }); if (b.m.position.distanceTo(chest) < 0.75) { this.hurt(12, b.m.position, 4); b.t = 99; } if (b.t > 5 || b.m.position.y < w.height(b.m.position.x, b.m.position.z) || w.solids.some((s) => b.m.position.x > s.x0 && b.m.position.x < s.x1 && b.m.position.y > s.y0 && b.m.position.y < s.y1 && b.m.position.z > s.z0 && b.m.position.z < s.z1)) { b.t = 99; this.fx.spark(b.m.position, 0xffa0f0, 5, 4); b.m.removeFromParent(); } } this.orbs = this.orbs.filter((b) => b.t < 99);
    for (const r of this.rings) { r.t += dt; const R = r.R * Math.min(1, r.t / 0.42); r.m.scale.set(R, 3, R); r.m.material.opacity = Math.max(0, 1 - r.t / 0.6); const d = Math.hypot(this.pos.x - r.m.position.x, this.pos.z - r.m.position.z); if (!r.hit && r.t < 0.45 && Math.abs(d - R) < 1 && Math.abs(this.pos.y - r.m.position.y) < 0.8) { r.hit = true; this.hurt(r.dmg, r.m.position, 13); } if (r.t > 0.6) r.m.removeFromParent(); } this.rings = this.rings.filter((r) => r.t <= 0.6);
    for (const m of this.motes) { m.t += dt; const d = chest.distanceTo(m.s.position); if (m.t > 0.45 && d < 7) m.v.lerp(chest.clone().sub(m.s.position).setLength(16), Math.min(1, dt * 9)); else { m.v.y -= 12 * dt; const g = w.floor(m.s.position.x, m.s.position.z, m.s.position.y + 0.3) + 0.35; if (m.s.position.y < g) { m.s.position.y = g; m.v.multiplyScalar(0.5); m.v.y = Math.abs(m.v.y); } } m.s.position.addScaledVector(m.v, dt); if (d < 0.75 && m.t > 0.3) { m.t = 99; this.hp = Math.min(100, this.hp + 4); this.sound.fx('star'); m.s.removeFromParent(); } else if (m.t > 14) { m.t = 99; m.s.removeFromParent(); } } this.motes = this.motes.filter((m) => m.t < 99);
    w.update(dt, this); this.fx.update(dt); this.sound.heat = Math.min(1, this.enemies.length / 6);
    if (w.key) { const p = this.where === 'theater' ? V(0, 0, 3) : this.pos; w.key.target.position.copy(p); w.key.position.copy(p).add(w.keyOff); }
    this.camera(dt); this.hud(dt);
  }
  camera(dt) {
    const c = this.view.camera, sh = this.fx.shake; this.recoil *= Math.exp(-11 * dt); const pv = this.pivot ??= this.pos.clone(); const ty = this.pos.y + 1.62 - this.hero.fall * 1.1; pv.x = this.pos.x; pv.z = this.pos.z; if (Math.abs(pv.y - ty) > 4) pv.y = ty; pv.y += (ty - pv.y) * (1 - Math.exp(-16 * dt)); const pitch = this.camPitch + this.recoil, d = V(-Math.sin(this.camYaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(this.camYaw) * Math.cos(pitch)), r = V(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const side = this.where === 'shop' ? 0.55 : 0.82, so = this.world.ray(pv, r, side + 0.3) - 0.3, o = pv.clone().addScaledVector(r, Math.max(0, so)), want = this.mouse.r || this.aimT > 0 ? 3.5 : 4.3, hit = this.world.ray(o, d.clone().negate(), want + 0.3) - 0.3; this.camDist = hit < this.camDist ? Math.max(0.6, hit) : this.camDist + (Math.min(hit, want) - this.camDist) * (1 - Math.exp(-6 * dt)); o.addScaledVector(d, -this.camDist); const g = this.world.height(o.x, o.z) + 0.3; if (o.y < g) o.y = g; c.position.copy(o);
    const t = clock.value * 40, q = sh * sh; c.rotation.set(pitch + Math.sin(t) * 0.03 * q, this.camYaw + Math.sin(t * 1.3 + 2) * 0.03 * q, Math.sin(t * 0.9) * 0.035 * q - (this.hero.lean || 0) * 0.008, 'YXZ'); const fov = 68 + (this.dashT > 0 ? 9 : 0); c.fov += (fov - c.fov) * Math.min(1, dt * 12); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.hero.g.visible = this.hero.scarfG.visible = this.camDist > 1.1;
    const u = this.view.u; this.iris += clamp(this.irisTo - this.iris, -dt * 1.5, dt * 1.5); u.uIris.value = this.iris; this.hurtFx = Math.max(0, this.hurtFx - dt * 2.2); u.uHurt.value = Math.max(this.hurtFx * 0.8, this.hp < 30 && this.playing ? 0.22 + Math.sin(clock.value * 5) * 0.08 : 0); u.uWarp.value = this.warp ?? 0; this.flash = Math.max(0, (this.flash ?? 0) - dt * 1.3); u.uFlash.value = Math.min(1, this.flash);
  }
  hud(dt) {
    if (this.cardT > 0) { this.cardT -= dt; if (this.cardT <= 0) $('#card').classList.add('off'); } this.hitT = (this.hitT ?? 0) - dt; const X = $('#cross'); X.classList.toggle('hit', this.hitT > 0); X.style.display = this.armed && this.control ? '' : 'none'; X.style.setProperty('--g', 12 + (this.hero.kick || 0) * 7);
    if (this.hpShown !== Math.ceil(this.hp)) { this.hpShown = Math.ceil(this.hp); $('#life .bar span').style.transform = `scaleX(${this.hp / 100})`; const g = $('#life canvas').getContext('2d'); g.clearRect(0, 0, 160, 160); moonFace(g, 80, 80, 72, { grin: this.hp / 110, blink: this.hp < 30 ? 0.6 : 0.1 }); if (this.hp < 100) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(26,10,50,.82)'; g.beginPath(); g.rect(0, 0, 160, 160); g.arc(80 - (1 - this.hp / 100) * 130, 80, 78, 0, 7, true); g.fill(); g.restore(); } }
    $('#life').style.display = this.where === 'shop' ? 'none' : ''; const B = $('#bloom'); B.style.display = this.armed ? '' : 'none'; const k = clamp(1 - this.bloomT / 0.95, 0, 1); B.style.setProperty('--k', k); B.classList.toggle('ready', k >= 1);
    const b = this.beast, on = b && !b.dead && this.enemies.includes(b); $('#boss').classList.toggle('off', !on); if (on) { $('#boss label').textContent = b.name; $('#boss span').style.transform = `scaleX(${Math.max(0, b.hp / b.maxHp)})`; }
    const m = $('#mark'); if (this.markAt && this.control) { const p = this.markAt.clone().project(this.view.camera), W = innerWidth, H = innerHeight; let x = p.x, y = p.y; if (p.z > 1) { x = -x; y = -1; } const e = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.78, 1); x /= e; y /= e; m.style.transform = `translate(${(x * 0.5 + 0.5) * W}px,${(0.5 - y * 0.5) * H}px)`; m.querySelector('em').textContent = Math.round(this.markAt.distanceTo(this.pos)) + ' m'; m.classList.remove('off'); } else m.classList.add('off');
  }
  menuCam() { const c = this.view.camera, t = clock.value * 0.12; c.position.set(3.5 + Math.sin(t) * 1.4, 2.5 + Math.sin(t * 1.7) * 0.25, 13.5); c.lookAt(-1.6, 3.1, 0); this.view.u.uIris.value = 0; }
  frame(now) { requestAnimationFrame((t) => this.frame(t)); const dt = Math.min(0.045, (now - (this.last ?? now)) / 1000); this.last = now; if (this.manual) return; this.tick(dt); }
  tick(dt) { if (this.playing) this.update(dt); else if (!this.begun) { clock.value += dt; this.hero.update(dt, { pos: this.pos, yaw: 0.6, speed: 0, grounded: true, vy: 0 }); this.world.update(dt, this); this.menuCam(); } if (this.playing || !this.begun) this.view.render(); }
}

await document.fonts.load('40px Limelight'); // the painted signs use it
const game = new Game(); if (import.meta.env.DEV) window.game = game;
if (import.meta.env.DEV && query.get('at')) { const [a, b] = query.get('at').split(':'); game.begun = true; game.go(a, +(b ?? 0)); }
requestAnimationFrame((t) => game.frame(t));
