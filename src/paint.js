// Every picture in the game is painted here, on 2D canvases, at load time.
import * as THREE from 'three';

let seed = 7;
export function reseed(n) { seed = n; }
export function rnd(a = 1, b) {
  seed = (seed * 16807) % 2147483647;
  const v = (seed - 1) / 2147483646;
  return b === undefined ? v * a : a + v * (b - a);
}
export const pick = (arr) => arr[Math.floor(rnd(arr.length)) % arr.length];

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function toTexture(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

const cache = new Map();
export function tex(key, w, h, draw, repeat) {
  const k = key + (repeat ? repeat.join('x') : '');
  if (!cache.has(k)) {
    const c = canvas(w, h);
    let s = 0;
    for (const ch of key) s = (s * 31 + ch.charCodeAt(0)) % 2147483646;
    reseed(s + 1);
    draw(c.getContext('2d'), w, h);
    cache.set(k, toTexture(c, repeat));
  }
  return cache.get(k);
}

// One loaded-brush stroke: a handful of bristles, each slightly off.
export function stroke(g, x, y, len, ang, width, color, alpha = 0.5) {
  g.save();
  g.translate(x, y); g.rotate(ang);
  g.strokeStyle = color;
  const n = Math.max(3, Math.floor(width / 2.5));
  const bend = rnd(-0.18, 0.18) * len;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * rnd(0.35, 1);
    g.lineWidth = rnd(1, 3.4);
    const o = (i / (n - 1) - 0.5) * width;
    g.beginPath();
    g.moveTo(-len / 2 + rnd(-6, 6), o);
    g.quadraticCurveTo(0, o + bend, len / 2 + rnd(-10, 10), o + rnd(-2, 2));
    g.stroke();
  }
  g.restore();
}

export function wash(g, w, h, base, tones, n = 260, len = 70, width = 16, ang = null, alpha = 0.4) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const x = rnd(w), y = rnd(h), a = ang === null ? rnd(Math.PI) : ang + rnd(-0.2, 0.2);
    const c = pick(tones), l = rnd(len * 0.5, len);
    // wrap so textures tile
    for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) {
      if (x + dx > -len && x + dx < w + len && y + dy > -len && y + dy < h + len) stroke(g, x + dx, y + dy, l, a, width, c, alpha);
    }
  }
}

function inkLine(g, pts, width = 4, color = '#1a1020') {
  g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 1;
  g.lineWidth = width;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.stroke();
}

export const T = {
  planks: (r) => tex('planks', 512, 512, (g, w, h) => {
    wash(g, w, h, '#8a4f2c', ['#a8683a', '#6d3a22', '#b97b45', '#59301f'], 320, 160, 14, 0, 0.35);
    for (let i = 0; i < 6; i++) {
      const y = i * h / 6;
      inkLine(g, [[0, y], [w, y + 1]], 5, '#2a1420');
      const x = rnd(w); inkLine(g, [[x, y], [x, y + h / 6]], 4, '#2a1420');
      g.fillStyle = '#e0b060';
      for (const dx of [-12, 12]) { g.beginPath(); g.arc(x + dx, y + 16, 3, 0, 7); g.fill(); }
    }
  }, r),
  carpet: (r) => tex('carpet', 512, 512, (g, w, h) => {
    wash(g, w, h, '#8c1836', ['#a81f42', '#74102c', '#b8284c'], 300, 60, 14);
    g.strokeStyle = '#e6b04a'; g.lineWidth = 7;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = 128 + i * 256, y = 128 + j * 256;
      for (let k = 0; k < 8; k++) {
        g.beginPath(); g.ellipse(x + Math.cos(k * Math.PI / 4) * 48, y + Math.sin(k * Math.PI / 4) * 48, 38, 15, k * Math.PI / 4, 0, 7); g.stroke();
      }
      g.fillStyle = '#2fa7a0'; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill();
    }
  }, r),
  damask: (r) => tex('damask', 512, 512, (g, w, h) => {
    wash(g, w, h, '#1f5e63', ['#2a767a', '#174a52', '#338a86'], 260, 80, 18, Math.PI / 2, 0.35);
    g.fillStyle = '#d9a441';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = i * 256 + (j % 2) * 128 + 64, y = j * 256 + 128;
      for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 4; k++) {
        g.globalAlpha = 0.85;
        g.beginPath(); g.ellipse(x + s * (14 + k * 11), y - 60 + k * 36, 10, 26 - k * 3, s * (0.5 + k * 0.18), 0, 7); g.fill();
      }
      g.beginPath(); g.ellipse(x, y, 9, 84, 0, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }, r),
  velvet: (r) => tex('velvet', 512, 512, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const v = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2 * 6 + Math.sin(x * 0.02) * 0.7);
      g.fillStyle = `rgb(${70 + v * 140},${8 + v * 24},${30 + v * 40})`;
      g.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 160; i++) stroke(g, rnd(w), rnd(h), 120, Math.PI / 2, 10, pick(['#d83c5e', '#5a0820', '#b02244']), 0.22);
  }, r),
  gilt: (r) => tex('gilt', 256, 256, (g, w, h) => {
    wash(g, w, h, '#c98f35', ['#f1c869', '#9b6420', '#ffe29a', '#b57a28'], 170, 60, 12, null, 0.45);
  }, r),
  stone: (r) => tex('stone', 512, 512, (g, w, h) => {
    wash(g, w, h, '#46406e', ['#5b5590', '#332d58', '#6f62a0', '#3a5a80'], 360, 60, 16, null, 0.4);
    for (let j = 0; j < 4; j++) {
      const y = j * 128;
      inkLine(g, [[0, y], [w, y]], 7, '#1a1236');
      for (let i = 0; i < 3; i++) {
        const x = (i * 171 + (j % 2) * 85) % w;
        inkLine(g, [[x, y], [x + rnd(-4, 4), y + 128]], 7, '#1a1236');
        g.globalAlpha = 0.5; stroke(g, x + 85, y + 14, 110, 0, 10, '#a99be0', 0.5); g.globalAlpha = 1;
      }
    }
  }, r),
  moonGround: (r) => tex('moonground', 1024, 1024, (g, w, h) => {
    wash(g, w, h, '#7d74c4', ['#9a8be0', '#5a55a8', '#c09ae0', '#58a0c8', '#e0a8d0'], 900, 120, 22, null, 0.32);
    for (let i = 0; i < 26; i++) {
      const x = rnd(80, w - 80), y = rnd(80, h - 80), R = rnd(14, 60);
      g.globalAlpha = 0.55; g.fillStyle = '#453c86';
      g.beginPath(); g.ellipse(x, y, R, R * 0.8, 0, 0, 7); g.fill();
      g.globalAlpha = 0.9; g.strokeStyle = '#f0d8f4'; g.lineWidth = 5;
      g.beginPath(); g.ellipse(x, y, R, R * 0.8, 0, 2.6, 5.9); g.stroke();
      g.strokeStyle = '#2c2360'; g.beginPath(); g.ellipse(x, y, R, R * 0.8, 0, -0.4, 2.6); g.stroke();
    }
    g.globalAlpha = 1;
  }, r),
  snow: (r) => tex('snow', 512, 512, (g, w, h) => {
    wash(g, w, h, '#cfdcf2', ['#e9f0fb', '#aebfe2', '#f8f4ff', '#c2cdec'], 300, 90, 20, null, 0.4);
  }, r),
  brick: (r) => tex('brick', 512, 512, (g, w, h) => {
    wash(g, w, h, '#8e4038', ['#a8544a', '#74302e', '#b86a58'], 260, 50, 12, 0, 0.4);
    for (let j = 0; j < 12; j++) {
      const y = j * h / 12; inkLine(g, [[0, y], [w, y]], 4, '#3a1a2a');
      for (let i = 0; i < 6; i++) { const x = (i * 86 + (j % 2) * 43); inkLine(g, [[x, y], [x, y + h / 12]], 4, '#3a1a2a'); }
    }
  }, r),
  tiles: (r) => tex('tiles', 512, 512, (g, w, h) => {
    wash(g, w, h, '#3f6f8f', ['#4f8aa8', '#2f5876', '#6aa0b4', '#7a6aa8'], 280, 60, 14, Math.PI / 2, 0.4);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      g.strokeStyle = '#1b2446'; g.lineWidth = 5;
      g.beginPath(); g.arc(i * 64 + (j % 2) * 32, j * 64, 32, 0, Math.PI); g.stroke();
    }
  }, r),
  cap: () => tex('cap', 512, 256, (g, w, h) => {
    wash(g, w, h, '#e0457a', ['#ff6f98', '#b82a62', '#ff9a7a', '#c03a90'], 260, 70, 16, Math.PI / 2, 0.4);
    for (let i = 0; i < 34; i++) {
      const x = rnd(w), y = rnd(20, h - 20), R = rnd(8, 24);
      g.fillStyle = '#fff0c0'; g.globalAlpha = 0.95; g.beginPath(); g.ellipse(x, y, R, R * 0.7, 0, 0, 7); g.fill();
      g.strokeStyle = '#6a1040'; g.lineWidth = 3; g.stroke();
    }
    g.globalAlpha = 1;
  }),
  flesh: () => tex('flesh', 512, 512, (g, w, h) => {
    wash(g, w, h, '#8d86a4', ['#b3aac0', '#665a88', '#a8788e', '#5f7f92', '#cdbfc8'], 420, 70, 16, null, 0.42);
    for (let i = 0; i < 16; i++) { // veins
      let x = rnd(w), y = rnd(h), a = rnd(6); const pts = [[x, y]];
      for (let k = 0; k < 9; k++) { a += rnd(-0.7, 0.7); x += Math.cos(a) * 22; y += Math.sin(a) * 22; pts.push([x, y]); }
      inkLine(g, pts, rnd(2, 5), '#5a2050');
    }
    for (let i = 0; i < 70; i++) { g.fillStyle = pick(['#e0a0b8', '#4a3a68', '#c8d890']); g.globalAlpha = 0.7; g.beginPath(); g.arc(rnd(w), rnd(h), rnd(3, 11), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }),
  chitin: () => tex('chitin', 256, 256, (g, w, h) => {
    wash(g, w, h, '#2f9a7a', ['#4fc79a', '#1c6a5c', '#8ae0a0', '#1f7f8a'], 200, 50, 12, null, 0.45);
  }),
  deep: () => tex('deep', 1024, 1024, (g, w, h) => {
    wash(g, w, h, '#1f6b58', ['#2f9474', '#124238', '#48b48a', '#2a5a80', '#0e3a40'], 900, 100, 22, null, 0.4);
    for (let i = 0; i < 260; i++) {
      const x = rnd(w), y = rnd(h), R = rnd(3, 13);
      g.globalAlpha = 0.6; g.fillStyle = pick(['#7fe0a8', '#0c3030', '#b8f0b0']);
      g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }),
};

// The face everyone knows. Drawn fresh so it can blink, look and scream.
export function moonFace(g, cx, cy, r, o = {}) {
  const { look = 0, blink = 0, grin = 0.4, wound = false, cold = false } = o;
  g.save(); g.translate(cx, cy);
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  const pal = cold ? ['#e6f4ff', '#9fc0e8', '#5a66b0'] : ['#fff6d2', '#f3cf86', '#c98452'];
  gr.addColorStop(0, pal[0]); gr.addColorStop(0.62, pal[1]); gr.addColorStop(1, pal[2]);
  g.fillStyle = gr;
  g.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = i / 64 * Math.PI * 2, R = r * (1 + 0.012 * Math.sin(a * 9) + 0.008 * Math.sin(a * 17));
    i ? g.lineTo(Math.cos(a) * R, Math.sin(a) * R) : g.moveTo(R, 0);
  }
  g.fill();
  g.lineWidth = r * 0.028; g.strokeStyle = '#3a1c30'; g.stroke();
  // icing craters
  g.lineWidth = r * 0.014; g.strokeStyle = '#a86844';
  for (const [x, y, s] of [[-0.62, -0.42, 0.11], [0.6, -0.55, 0.13], [-0.7, 0.3, 0.09], [0.72, 0.22, 0.1], [0.05, -0.8, 0.09], [-0.32, 0.78, 0.08], [0.42, 0.72, 0.09]]) {
    g.beginPath(); g.ellipse(x * r, y * r, s * r, s * r * 0.75, 0, 0, 7); g.stroke();
    g.beginPath(); g.ellipse(x * r, y * r, s * r * 0.55, s * r * 0.4, 0, 0, 7); g.stroke();
  }
  // cheeks
  g.globalAlpha = 0.35; g.fillStyle = '#e8607a';
  g.beginPath(); g.ellipse(-0.46 * r, 0.2 * r, 0.17 * r, 0.12 * r, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(0.46 * r, 0.2 * r, 0.17 * r, 0.12 * r, 0, 0, 7); g.fill();
  g.globalAlpha = 1;
  // eyes
  for (const s of [-1, 1]) {
    const ex = s * 0.32 * r, ey = -0.17 * r, open = Math.max(0.04, 1 - blink);
    if (wound && s === 1) {
      g.fillStyle = '#7a1030'; g.beginPath(); g.ellipse(ex, ey, 0.2 * r, 0.17 * r, 0, 0, 7); g.fill();
      g.fillStyle = '#c02848';
      for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(ex - 0.1 * r + i * 0.05 * r, ey + 0.2 * r + (i % 2) * 0.06 * r, 0.022 * r, 0.11 * r, 0, 0, 7); g.fill(); }
      continue;
    }
    g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(ex, ey, 0.16 * r, 0.1 * r * open, 0, 0, 7); g.fill();
    g.lineWidth = r * 0.022; g.strokeStyle = '#3a1c30'; g.stroke();
    g.save(); g.clip();
    g.fillStyle = '#23607a'; g.beginPath(); g.arc(ex + look * 0.07 * r, ey, 0.075 * r, 0, 7); g.fill();
    g.fillStyle = '#100818'; g.beginPath(); g.arc(ex + look * 0.07 * r, ey, 0.038 * r, 0, 7); g.fill();
    g.restore();
    g.beginPath(); g.lineWidth = r * 0.034; g.moveTo(ex - 0.2 * r, ey - 0.17 * r); g.quadraticCurveTo(ex, ey - 0.28 * r, ex + 0.2 * r, ey - 0.17 * r + s * 0.03 * r); g.stroke();
  }
  // nose and mouth
  g.strokeStyle = '#7a4030'; g.lineWidth = r * 0.024;
  g.beginPath(); g.moveTo(-0.05 * r, -0.12 * r); g.quadraticCurveTo(-0.14 * r, 0.14 * r, -0.07 * r, 0.19 * r); g.quadraticCurveTo(0.02 * r, 0.25 * r, 0.1 * r, 0.17 * r); g.stroke();
  g.fillStyle = '#5a1030'; g.strokeStyle = '#3a1c30';
  g.beginPath(); g.moveTo(-0.33 * r, 0.38 * r);
  g.quadraticCurveTo(0, (0.42 + grin * 0.55) * r, 0.33 * r, 0.38 * r);
  g.quadraticCurveTo(0, (0.44 + grin * 0.1) * r, -0.33 * r, 0.38 * r); g.fill(); g.stroke();
  g.restore();
}

export function starFace(g, w, h, hue = '#ffe28a') {
  g.clearRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2);
  const R = w * 0.47;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? R * 0.5 : R;
    i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  g.closePath(); g.fillStyle = hue; g.fill(); g.lineWidth = w * 0.025; g.strokeStyle = '#3a1838'; g.stroke();
  g.clip();
  for (let i = 0; i < 26; i++) stroke(g, rnd(-R, R), rnd(-R, R), w * 0.25, rnd(3), w * 0.05, pick(['#fff7c8', '#f0a860', '#ffd060']), 0.4);
  g.restore(); g.save(); g.translate(w / 2, h / 2);
  g.fillStyle = '#2a1030';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * w * 0.085, -h * 0.03, w * 0.026, h * 0.045, 0, 0, 7); g.fill(); }
  g.lineWidth = w * 0.018; g.strokeStyle = '#2a1030'; g.beginPath(); g.arc(0, h * 0.05, w * 0.075, 0.2, 2.9); g.stroke();
  g.fillStyle = '#e8607a'; g.globalAlpha = 0.5;
  for (const s of [-1, 1]) { g.beginPath(); g.arc(s * w * 0.14, h * 0.045, w * 0.03, 0, 7); g.fill(); }
  g.restore();
}

export const F = {
  star: (hue = '#ffe28a') => tex('star' + hue, 256, 256, (g, w, h) => starFace(g, w, h, hue)),
  cloud: (a = '#f6d6e6', b = '#a890d8') => tex('cloud' + a + b, 1024, 384, (g, w, h) => {
    const lobes = []; for (let i = 0; i < 11; i++) lobes.push([110 + i * 80, h * 0.62 - Math.sin(i / 10 * Math.PI) * 95 + rnd(-24, 24), rnd(62, 104)]);
    g.fillStyle = '#3a2458'; for (const [x, y, R] of lobes) { g.beginPath(); g.arc(x, y, R + 9, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    for (const [x, y, R] of lobes) {
      const gr = g.createRadialGradient(x - R * 0.3, y - R * 0.5, 4, x, y, R);
      gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.5, a); gr.addColorStop(1, b);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 120; i++) stroke(g, rnd(w), rnd(h), 90, rnd(-0.4, 0.4), 14, pick([a, b, '#ffffff', '#f0b0a0']), 0.22);
  }),
  skyline: (dark = '#2b2a5e', lit = '#ffc860', key = '') => tex('sky' + dark + lit + key, 2048, 512, (g, w, h) => {
    let x = -20;
    while (x < w) {
      const bw = rnd(60, 150), bh = rnd(120, 340), y = h - bh;
      g.fillStyle = dark; g.fillRect(x, y, bw, bh);
      g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + bw * 0.2, y - 40); g.lineTo(x + bw * 0.8, y - 40); g.lineTo(x + bw + 8, y); g.fill();
      g.fillRect(x + bw * 0.65, y - 74, 14, 44);
      g.globalAlpha = 0.25; g.fillStyle = '#c090e0'; g.fillRect(x, y, 8, bh); g.globalAlpha = 1;
      for (let i = 0; i < bw / 26 - 1; i++) for (let j = 0; j < bh / 44 - 1; j++) if (rnd() > 0.5) {
        g.fillStyle = lit; g.fillRect(x + 14 + i * 26, y + 16 + j * 44, 11, 20);
      }
      x += bw + rnd(-6, 16);
    }
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 260; i++) stroke(g, rnd(w), rnd(h), 70, Math.PI / 2, 12, pick([dark, '#6a4a98', '#1c1c48']), 0.2);
  }),
  poster: (n, hue, words) => tex('poster' + n, 512, 768, (g, w, h) => {
    wash(g, w, h, hue, ['#ffe6b0', hue, '#e8804a'], 160, 90, 18, null, 0.25);
    g.lineWidth = 16; g.strokeStyle = '#2a1030'; g.strokeRect(14, 14, w - 28, h - 28);
    if (n % 2) moonFace(g, w / 2, h * 0.42, 165, { look: 0.6, grin: 0.8 }); else { g.save(); g.translate(w / 2 - 170, h * 0.18); g.scale(1.33, 1.33); const c = canvas(256, 256); starFace(c.getContext('2d'), 256, 256); g.drawImage(c, 0, 0); g.restore(); }
    g.fillStyle = '#2a1030'; g.textAlign = 'center'; g.font = '56px Limelight, serif';
    words.forEach((t, i) => g.fillText(t, w / 2, h * 0.78 + i * 62, w - 70));
  }),
  sign: (key, words, bg = '#1f5a48', fg = '#ffd98a') => tex('sign' + key, 1024, 256, (g, w, h) => {
    wash(g, w, h, bg, [bg, '#2f7a60', '#163f38'], 90, 120, 18, 0, 0.3);
    g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '110px Limelight, serif';
    g.fillText(words, w / 2, h / 2 + 8, w - 90);
  }),
  earth: () => tex('earth', 1024, 1024, (g, w, h) => {
    g.save(); g.beginPath(); g.arc(w / 2, h / 2, w * 0.47, 0, 7); g.clip();
    wash(g, w, h, '#2f8fc0', ['#58c0e0', '#1c5a9a', '#7ae0d8', '#2a70b0'], 420, 150, 26, 0.2, 0.4);
    for (let k = 0; k < 8; k++) {
      const x = rnd(200, 820), y = rnd(200, 820);
      for (let i = 0; i < 46; i++) stroke(g, x + rnd(-120, 120), y + rnd(-80, 80), 80, rnd(3), 20, pick(['#4fae5a', '#e0b85a', '#2f8a50', '#d88a4a']), 0.55);
    }
    for (let i = 0; i < 60; i++) stroke(g, rnd(w), rnd(h), 260, 0.15 * Math.sin(i), 16, '#ffffff', 0.35);
    const gr = g.createRadialGradient(w * 0.36, h * 0.34, 60, w / 2, h / 2, w * 0.5);
    gr.addColorStop(0, 'rgba(255,250,220,.35)'); gr.addColorStop(0.6, 'rgba(20,10,60,0)'); gr.addColorStop(1, 'rgba(20,8,60,.85)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.restore();
    g.lineWidth = 9; g.strokeStyle = '#241440'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.47, 0, 7); g.stroke();
  }),
  puff: () => tex('puff', 256, 256, (g, w, h) => {
    for (let i = 0; i < 26; i++) {
      const a = rnd(7), d = rnd(70), x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, R = rnd(22, 48);
      const gr = g.createRadialGradient(x - 8, y - 12, 2, x, y, R);
      gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(0.7, 'rgba(200,190,215,.5)'); gr.addColorStop(1, 'rgba(160,140,190,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    }
  }),
  glow: () => tex('glow', 128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }),
};
