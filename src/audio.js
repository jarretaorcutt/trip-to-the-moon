// All sound is synthesised. Silent-film piano on Earth; the same piano, coming apart, on the moon.
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);

// chords as MIDI roots plus intervals; tunes are scale steps per eighth note (null = rest)
const TRACKS = {
  shop: { bpm: 96, swing: 0.12, voice: 'piano', wet: 0.25, chords: [[60, 4, 7], [57, 3, 7], [65, 4, 7], [67, 4, 7], [60, 4, 7], [62, 3, 7], [67, 4, 10], [60, 4, 7]],
    tune: [76, null, 79, 76, 84, null, 83, 79, 81, null, 76, 72, 76, null, 74, 72, 77, 76, 77, 81, 79, null, 77, null, 74, null, 71, 74, 79, null, null, null, 76, null, 79, 84, 88, null, 86, 84, 81, null, 77, 74, 81, null, 77, 74, 79, 77, 74, 71, 77, null, 74, null, 72, null, 76, 79, 84, null, null, null] },
  theater: { bpm: 152, swing: 0.1, voice: 'piano', drums: 1, wet: 0.2, chords: [[57, 3, 7], [57, 3, 7], [62, 3, 7], [64, 4, 7], [57, 3, 7], [65, 4, 7], [64, 4, 10], [57, 3, 7]],
    tune: [69, 72, 76, 72, 81, null, 80, 81, 76, 72, 69, 72, 76, null, null, 75, 74, 77, 81, 77, 86, null, 84, 81, 80, 76, 71, 76, 80, null, 83, null, 81, 80, 81, 84, 88, null, 84, 81, 77, 81, 84, 81, 89, null, 88, 84, 83, 80, 76, 80, 83, 82, 80, 76, 81, null, 76, null, 69, null, null, null] },
  cannon: { bpm: 168, voice: 'calliope', drums: 2, wet: 0.2, chords: [[50, 3, 7], [50, 3, 7], [58, 4, 7], [57, 4, 7], [55, 3, 7], [50, 3, 7], [57, 4, 10], [50, 3, 7]],
    tune: [74, null, 77, 81, null, 81, 82, 81, 74, null, 77, 81, 86, null, 84, 81, 82, null, 86, 82, null, 77, 74, 77, 76, null, 73, 76, 81, null, 79, 76, 79, null, 82, 86, null, 86, 87, 86, 81, 77, 74, 77, 81, null, 77, null, 85, 81, 79, 76, 73, 76, 79, 81, 74, null, null, 74, 74, null, null, null] },
  moon: { bpm: 118, voice: 'glass', drums: 1, wet: 0.6, warp: 1, chords: [[52, 4, 8], [54, 4, 8], [52, 4, 8], [50, 4, 8], [49, 3, 6], [52, 4, 8], [55, 3, 6], [54, 4, 8]],
    tune: [76, null, 80, null, 84, null, 82, null, 78, null, 82, 86, null, 84, null, null, 88, null, 84, null, 80, 76, null, null, 74, null, 78, null, 82, null, 78, null, 73, 76, 79, 82, 85, null, 82, null, 84, null, 80, null, 76, null, null, null, 79, 82, 85, null, 88, null, 85, null, 82, null, 78, null, 74, null, null, null] },
  prison: { bpm: 144, voice: 'calliope', drums: 2, wet: 0.45, warp: 1, chords: [[45, 3, 6], [45, 3, 6], [46, 4, 7], [45, 3, 6], [51, 3, 6], [50, 3, 7], [46, 4, 6], [44, 4, 8]],
    tune: [69, null, 72, 75, null, 72, 69, null, 81, 80, 75, null, 72, null, 69, null, 70, 74, 77, null, 82, null, 80, 77, 75, null, 72, 69, 68, null, null, null, 75, 78, 81, null, 87, null, 84, 81, 86, 81, 77, 74, null, 77, 74, null, 76, 74, 70, null, 82, 80, 76, null, 80, null, 76, null, 72, null, 68, null] },
  boss: { bpm: 172, voice: 'choir', drums: 3, wet: 0.5, warp: 1, chords: [[38, 3, 7], [38, 3, 7], [39, 4, 7], [38, 3, 7], [44, 3, 6], [43, 3, 7], [39, 4, 7], [37, 4, 7]],
    tune: [62, null, 62, 65, null, 68, null, 67, 62, null, 62, 65, 74, null, 72, null, 63, null, 67, 70, null, 75, null, 74, 62, null, null, 61, 62, null, null, null, 68, null, 71, 74, null, 80, null, 77, 67, 70, 74, null, 79, null, 74, 70, 75, 74, 70, 67, 63, null, 67, null, 73, null, 68, null, 61, null, null, null] },
};

export class Sound {
  constructor() { this.ok = false; this.vol = 0.7; this.heat = 0; }
  start() {
    if (this.ok) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.out = c.createGain(); this.out.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = 0.34; this.mus.connect(this.out);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.75; this.sfx.connect(this.out);
    const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = c.createGain(); this.revG.gain.value = 0.5; this.rev.connect(this.revG).connect(this.out);
    this.wet = c.createGain(); this.wet.gain.value = 0.3; this.mus.connect(this.wet).connect(this.rev);
    this.sfxWet = c.createGain(); this.sfxWet.gain.value = 0.18; this.sfx.connect(this.sfxWet).connect(this.rev);
    const nb = this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.ok = true; this.step = 0; this.next = c.currentTime + 0.1;
    setInterval(() => this.tick(), 60);
  }
  setVol(v) { this.vol = v; if (this.ok) this.out.gain.value = v; }
  play(name) { if (this.name === name) return; this.name = name; this.step = 0; if (this.ok) { this.next = this.ctx.currentTime + 0.25; this.wet.gain.value = TRACKS[name]?.wet ?? 0.3; } }
  tone(type, f, t, dur, g, dest = this.sfx, o = {}) {
    const c = this.ctx, os = c.createOscillator(), a = c.createGain();
    os.type = type; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    if (o.det) os.detune.value = o.det;
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + (o.att ?? 0.005)); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = os; if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; n.connect(f2); n = f2; }
    n.connect(a).connect(dest); os.start(t); os.stop(t + dur + 0.02);
  }
  noise(t, dur, g, freq, type = 'bandpass', dest = this.sfx, to, q = 0.8) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const a = c.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(a).connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  note(voice, m, t, dur, v, warp) {
    const det = warp ? Math.sin(t * 0.9 + m) * 28 : (m % 3) * 3 - 3, d = this.mus, f = N(m);
    if (voice === 'piano') { this.tone('triangle', f, t, dur * 1.5, v, d, { det }); this.tone('sine', f * 2, t, dur * 0.8, v * 0.4, d, { det: det + 7 }); this.tone('square', f, t, 0.12, v * 0.14, d, { det: -6, lp: 2600 }); }
    else if (voice === 'calliope') { this.tone('square', f, t, dur, v * 0.32, d, { det, lp: 2200, att: 0.02 }); this.tone('triangle', f * 2, t, dur, v * 0.5, d, { det: det + 9, att: 0.02 }); this.noise(t, 0.05, v * 0.1, 3000, 'bandpass', d); }
    else if (voice === 'glass') { this.tone('sine', f, t, dur * 3, v * 0.8, d, { det }); this.tone('sine', f * 2.76, t, dur * 1.4, v * 0.22, d, { det }); this.tone('triangle', f * 0.5, t, dur * 2, v * 0.25, d, { det: -det, att: 0.05 }); }
    else { for (const k of [-11, 0, 12]) this.tone('sawtooth', f, t, dur * 1.8, v * 0.2, d, { det: det + k, lp: 900, att: 0.06 }); this.tone('square', f * 2, t, dur, v * 0.12, d, { lp: 1800 }); }
  }
  tick() {
    const tr = TRACKS[this.name]; if (!tr || this.ctx.state !== 'running') return;
    const c = this.ctx; if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.22) {
      const e = 30 / tr.bpm, i = this.step, t = this.next + (i % 2 ? e * (tr.swing ?? 0) : 0), n = tr.tune[i % tr.tune.length], ch = tr.chords[Math.floor(i / 8) % tr.chords.length], w = tr.warp, b = i % 8;
      if (n !== null) this.note(tr.voice, n, t, e * 1.4, 0.26, w);
      if (b % 4 === 0) this.tone('triangle', N(ch[0] - 12 + (b === 4 ? 7 : 0)), t, e * 1.8, 0.5, this.mus, { lp: 700 });
      if (b % 2 === 0 && b % 4 !== 0) for (const k of [0, 1, 2]) this.note(tr.voice === 'choir' ? 'choir' : 'piano', ch[0] + (k ? ch[k] : 0) + (ch[0] < 50 ? 12 : 0), t, e * 0.8, 0.1, w);
      const lv = (tr.drums ?? 0) + (this.heat > 0.5 && tr.drums ? 1 : 0);
      if (lv > 0 && b % 4 === 0) this.tone('sine', 120, t, 0.16, 0.7, this.mus, { to: 42 });
      if (lv > 1 && b % 4 === 2) this.noise(t, 0.13, 0.32, 1900, 'bandpass', this.mus);
      if (lv > 1 && b % 2 === 1) this.noise(t, 0.04, 0.14, 7000, 'highpass', this.mus);
      if (lv > 2) this.tone('sawtooth', N(ch[0] - 12), t, e * 0.7, 0.2, this.mus, { lp: 420 });
      this.step++; this.next += e;
    }
  }
  fx(n, p = 1) {
    if (!this.ok || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, r = 0.94 + Math.random() * 0.12;
    const S = {
      shot: () => { this.tone('square', 980 * r, t, 0.11, 0.2, this.sfx, { to: 190, lp: 3800 }); this.tone('sine', 2100 * r, t, 0.2, 0.12, this.sfx, { to: 1300 }); this.noise(t, 0.06, 0.3, 2600); },
      bloom: () => { this.noise(t, 0.34, 1, 1400, 'lowpass', this.sfx, 180); this.tone('sine', 170, t, 0.3, 0.9, this.sfx, { to: 38 }); this.tone('triangle', 620 * r, t, 0.2, 0.2, this.sfx, { to: 1500 }); },
      comet: () => { this.tone('sawtooth', 210, t, 0.4, 0.3, this.sfx, { to: 720, lp: 1600 }); this.noise(t, 0.4, 0.4, 700, 'bandpass', this.sfx, 2600); },
      boom: () => { this.noise(t, 0.9 * p, 1.1, 900, 'lowpass', this.sfx, 60); this.tone('sine', 95, t, 0.8 * p, 1.1, this.sfx, { to: 24 }); },
      hit: () => { this.noise(t, 0.05, 0.35, 1700 * r); this.tone('triangle', 420 * r, t, 0.06, 0.22, this.sfx, { to: 210 }); },
      puff: () => { this.noise(t, 0.3, 0.6, 700 * r, 'bandpass', this.sfx, 2400); this.tone('sine', 300 * r, t, 0.24, 0.3, this.sfx, { to: 960 }); },
      hurt: () => { this.tone('sawtooth', 190, t, 0.2, 0.4, this.sfx, { to: 80, lp: 900 }); this.noise(t, 0.12, 0.5, 500); },
      jump: () => this.tone('sine', 260 * r, t, 0.16, 0.2, this.sfx, { to: 560 }),
      dash: () => this.noise(t, 0.2, 0.5, 600, 'bandpass', this.sfx, 2600, 1.4),
      step: () => this.noise(t, 0.05, 0.1, 380 * r, 'lowpass'),
      get: () => [76, 80, 83, 88].forEach((m, i) => this.tone('triangle', N(m), t + i * 0.06, 0.3, 0.3)),
      star: () => this.tone('sine', N(88 + Math.floor(Math.random() * 3) * 4), t, 0.2, 0.16),
      lever: () => { for (let i = 0; i < 5; i++) this.noise(t + i * 0.07, 0.05, 0.6, 1200 + i * 150, 'bandpass', this.sfx, null, 4); this.tone('sine', 80, t + 0.36, 0.5, 0.9, this.sfx, { to: 40 }); },
      spawn: () => { this.tone('triangle', 130 * r, t, 0.35, 0.25, this.sfx, { to: 700 }); this.noise(t, 0.25, 0.25, 900, 'bandpass', this.sfx, 3000); },
      spit: () => this.tone('triangle', 1250 * r, t, 0.2, 0.18, this.sfx, { to: 480 }),
      roar: () => { for (const d of [0, 14, -19]) this.tone('sawtooth', 74, t, 1.7 * p, 0.5, this.sfx, { to: 33, det: d * 4, lp: 480, att: 0.15 }); this.noise(t, 1.5 * p, 0.7, 260, 'lowpass', this.sfx, 90); },
      warp: () => { for (let i = 0; i < 9; i++) this.tone('sine', N(60 + i * 4), t + i * 0.13, 1.6, 0.14, this.sfx, { to: N(48 + i * 5) }); this.noise(t, 2.4, 0.4, 300, 'bandpass', this.sfx, 5200, 2); },
      bell: () => { for (const k of [1, 2.76, 5.4]) this.tone('sine', 880 * k, t, 1.2 / k, 0.25 / k); },
      slam: () => { this.tone('sine', 110, t, 0.5, 1.1, this.sfx, { to: 28 }); this.noise(t, 0.35, 0.8, 420, 'lowpass'); },
      ui: () => this.tone('triangle', 660, t, 0.08, 0.2),
    };
    S[n]?.();
  }
}
