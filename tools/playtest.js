// A clumsy scripted player for checking difficulty. In the dev build's console at /play/:
//   const { play } = await import('/tools/playtest.js'); play(game, { react: 0.35, wobble: 0.07, turn: 3.5 })
// basic: only move, look, click and E, no jump or dash.
// react: seconds before noticing something. wobble: aim error in radians. turn: fastest turn, radians a second.
export function play(game, { react = 0.35, wobble = 0.07, turn = 3.5, limit = 420, basic = false } = {}) {
  game.lock = () => {}; game.manual = true; document.querySelector('#play').click();
  const DT = 1 / 60, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), log = [], n = { deaths: 0, hurt: 0, crowded: 0, fight: 0, blasts: 0, dashes: 0 };
  let T = 0, key = '', dead = false, hp = 100, ex = 0, ey = 0, tgt = null, seen = 0, near = 0, side = 1, stuck = 0, lp = game.pos.clone();
  const look = (yaw, pitch) => { const m = turn * DT, a = wrap(yaw - game.camYaw), b = pitch - game.camPitch; game.camYaw += Math.max(-m, Math.min(m, a * 0.14)); game.camPitch += Math.max(-m, Math.min(m, b * 0.12)); return Math.abs(a); };
  while (!game.over && T < limit) {
    T += DT; const P = game.pos, K = game.keys; K.clear(); game.mouse.l = game.mouse.r = false;
    if (game.dead && !dead) { n.deaths++; log.push(`${T | 0}s DIED`); } dead = game.dead; if (game.hp < hp) n.hurt++; hp = game.hp;
    const k = `${game.where}:${game.cp}:${document.querySelector('#goal').innerText}`; if (k !== key) { log.push(`${T | 0}s hp${Math.round(hp)} ${k}`); key = k; }
    const walk = (x, z) => { const off = look(Math.atan2(-(x - P.x), -(z - P.z)), -0.06); if (off < 1) K.add('KeyW'); };
    const foes = game.enemies.filter((e) => !e.dead).sort((a, b) => a.pos.distanceTo(P) - b.pos.distanceTo(P)), e = foes[0], M = game.markAt, close = foes.filter((q) => q.kind === 'selenite' && q.pos.distanceTo(P) < 3.4).length;
    if (foes.length) { n.fight += DT; if (foes.some((q) => !q.big && q.pos.distanceTo(P) < 1.6)) n.crowded += DT; }
    if (game.use && P.distanceTo(game.use.p) < game.use.r) game.useBuf = 0.1;
    if (game.where === 'shop') P.z > 1 && Math.abs(P.x) > 0.4 ? walk(0, 1) : walk(0, -8.4);
    else if (game.where === 'moon') walk(Math.sin((P.z - 8) * 0.045) * 5, P.z - 8);
    else if (e && (!M || e.pos.distanceTo(P) < 8) && game.cp !== 4) {
      if (tgt !== e) { tgt = e; seen = 0; } seen += DT; near = close ? near + DT : 0; if (Math.random() < 0.06) { ex = (Math.random() - 0.5) * 2 * wobble; ey = (Math.random() - 0.5) * wobble; }
      const d = e.pos.clone(); d.y += e.h * 0.55; d.sub(game.cam); if (seen > react) { const off = look(Math.atan2(-d.x, -d.z) + ex, Math.atan2(d.y, Math.hypot(d.x, d.z)) + ey); game.mouse.l = off < 0.25; }
      if (near > react && game.bloomT <= 0) { game.mouse.r = true; n.blasts++; near = 0; } if (Math.random() < 0.012) side *= -1; K.add(side > 0 ? 'KeyD' : 'KeyA'); if (e.pos.distanceTo(P) < 4) K.add('KeyS');
      if (!basic && foes.some((q) => (q.state === 'wind' || q.state === 'charge' || q.state === 'raise') && q.st > react) && game.dashCool <= 0 && Math.random() < 0.05) { game.dash(); n.dashes++; }
    } else if (M) {
      let x = M.x, z = M.z; if (z > 10) { if (P.z < -6) [x, z] = [0, -3]; else if (P.y < 2.3) { if (P.z > 16 && Math.abs(P.x) < 4.2) [x, z] = [P.x, 14]; else if (P.z < 11) [x, z] = [0, 13.4]; else if (P.x < 4.2) [x, z] = [5, 14.2]; else [x, z] = [4.6, 19.4]; } else [x, z] = [2, 20.4]; }
      else if (P.z > 18 && P.y > 2) [x, z] = [3, 14]; else if (P.z > 12 && P.x > 1) [x, z] = [0, 14]; else if (P.z > -7 && z < -8) [x, z] = [0, -9.5]; walk(x, z);
    }
    const moved = Math.hypot(P.x - lp.x, P.z - lp.z); lp.copy(P); stuck = K.has('KeyW') && game.control && moved < 0.02 ? stuck + 1 : Math.max(0, stuck - 0.2); if (!basic && stuck > 12 && game.where === 'theater') { game.jumpBuf = 0.14; stuck = -12; } game.update(DT);
  }
  for (const k in n) n[k] = Math.round(n[k] * 10) / 10; return { seconds: Math.round(T), finished: !!game.over, kills: game.kills, ...n, log };
}
