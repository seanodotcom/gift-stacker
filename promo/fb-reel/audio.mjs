// Original synthesized soundtrack for the promo, driven by the scene's cue list.
// Returns a 48 kHz 16-bit stereo WAV buffer.
const SR = 48000;
const TAU = Math.PI * 2;

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(1202);
const midi = m => 440 * Math.pow(2, (m - 69) / 12);

// ---------- generators (mono Float32Array) ----------
function buf(sec) { return new Float32Array(Math.max(1, Math.ceil(sec * SR))); }

function bell(f, dur = 1.2, bright = 1) {
  const b = buf(dur);
  const parts = [[1, 1, 1], [2.0, 0.45, 0.7], [3.0, 0.25 * bright, 0.5], [4.16, 0.18 * bright, 0.35], [5.43, 0.1 * bright, 0.25]];
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    let s = 0;
    for (const [m, a, d] of parts) s += a * Math.sin(TAU * f * m * t) * Math.exp(-t / (dur * 0.35 * d));
    b[i] = s * Math.min(1, t / 0.002);
  }
  return b;
}

function pluck(f, dur = 0.5) { // marimba-ish
  const b = buf(dur);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = (Math.sin(TAU * f * t) * Math.exp(-t / (dur * 0.35)) +
      0.35 * Math.sin(TAU * f * 4 * t) * Math.exp(-t / 0.03) +
      0.12 * Math.sin(TAU * f * 10 * t) * Math.exp(-t / 0.01)) * Math.min(1, t / 0.001);
  }
  return b;
}

function sweep(f0, f1, dur, decay = dur * 0.4, shape = 'sine') {
  const b = buf(dur); let ph = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, k = t / dur;
    const f = f0 * Math.pow(f1 / f0, k);
    ph += TAU * f / SR;
    const o = shape === 'tri' ? (2 / Math.PI) * Math.asin(Math.sin(ph)) : Math.sin(ph);
    b[i] = o * Math.exp(-t / decay) * Math.min(1, t / 0.003);
  }
  return b;
}

// band-passed noise; fc may be a function of normalized time
function noise(dur, fc, q = 1, env = t => Math.exp(-t / 0.05)) {
  const b = buf(dur);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const f = typeof fc === 'function' ? fc(t / dur) : fc;
    const w0 = TAU * Math.min(f, SR * 0.45) / SR, al = Math.sin(w0) / (2 * q), c = Math.cos(w0);
    const a0 = 1 + al;
    const x = rng() * 2 - 1;
    const y = (al * x - al * x2 + 2 * c * y1 - (1 - al) * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    b[i] = y * env(t);
  }
  return b;
}

function jingle(acc = 1) { // one sleigh-bell shake
  const n = noise(0.12, 7500, 1.6, t => Math.exp(-t / 0.035));
  for (let k = 0; k < 5; k++) {
    const f = 4800 + rng() * 5200, off = Math.floor(rng() * 0.02 * SR);
    for (let i = 0; i + off < n.length; i++) n[i + off] += 0.12 * Math.sin(TAU * f * i / SR) * Math.exp(-i / SR / 0.05);
  }
  for (let i = 0; i < n.length; i++) n[i] *= acc;
  return n;
}

function thud(big) {
  const b = sweep(big ? 140 : 120, 45, big ? 0.35 : 0.22, big ? 0.12 : 0.07);
  const c = noise(0.05, 1800, 0.8, t => Math.exp(-t / 0.008));
  for (let i = 0; i < c.length; i++) b[i] += c[i] * 0.6;
  return b;
}

function creak(dur) { // wobbly wooden strain
  const b = buf(dur); let ph = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const f = 85 + 25 * Math.sin(TAU * 1.9 * t) + 8 * Math.sin(TAU * 13 * t);
    ph += TAU * f / SR;
    const saw = ((ph / TAU) % 1) * 2 - 1;
    const env = Math.min(1, t / 0.08) * Math.min(1, (dur - t) / 0.3) * (0.6 + 0.4 * Math.sin(TAU * 1.9 * t + 1));
    b[i] = saw * env * 0.5;
  }
  return b;
}

// ---------- mixer ----------
export function synthSoundtrack(events, duration) {
  const n = Math.ceil((duration + 0.05) * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const place = (t, b, gain = 1, pan = 0) => {
    const s = Math.round(t * SR);
    const gl = gain * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2;
    const gr = gain * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let i = 0; i < b.length; i++) {
      const j = s + i; if (j < 0 || j >= n) continue;
      L[j] += b[i] * gl; R[j] += b[i] * gr;
    }
  };
  const at = type => (events.find(e => e.type === type) || {}).t;
  const tWhoa = at('whoa'), tPerfect = at('perfect'), tIris = at('whoosh');

  // --- music bed: C – Am – F – G at 128 bpm ---
  const beat = 60 / 128, bar = beat * 4;
  const prog = [[48, 52, 55, 60], [45, 52, 57, 60], [41, 53, 57, 60], [43, 55, 59, 62]];
  const inBed = t => t < tWhoa - 0.05 || (t >= tPerfect && t < duration);
  for (let b8 = 0; b8 * beat / 2 < duration; b8++) {
    const t = b8 * beat / 2;
    if (!inBed(t)) continue;
    const endCard = t >= tIris;
    const chord = prog[Math.floor(t / bar) % 4];
    place(t, jingle(b8 % 2 ? 0.45 : 0.85), endCard ? 0.22 : 0.18, b8 % 2 ? 0.35 : -0.25);
    const beatIdx = b8 / 2;
    if (b8 % 2 === 0 && (beatIdx % 2 === 0)) place(t, pluck(midi(chord[0]), 0.5), 0.34, 0);
    if (b8 % 2 === 1 && !endCard) chord.slice(1).forEach((m, k) => place(t, pluck(midi(m + 12), 0.25), 0.07, -0.4 + k * 0.4));
  }
  // end card: held bell chords
  for (let k = 0; k * bar + tIris < duration; k++) {
    const chord = prog[(Math.floor((tIris + k * bar) / bar)) % 4];
    chord.slice(1).forEach((m, i) => place(tIris + 0.2 + k * bar, bell(midi(m + 12), 2.2, 0.6), 0.05, -0.4 + i * 0.4));
  }
  // tension drone during the wobble
  if (tWhoa && tPerfect) {
    const d = tPerfect - tWhoa;
    place(tWhoa, creak(d), 0.16, 0.2);
    const drone = sweep(midi(36), midi(36), d, d * 2);
    for (let i = 0; i < drone.length; i++) drone[i] *= Math.min(1, i / SR / 0.2) * Math.min(1, (drone.length - i) / SR / 0.15);
    place(tWhoa, drone, 0.2);
    // heartbeat
    for (let t = tWhoa + 0.3; t < tPerfect - 0.2; t += 0.55) { place(t, thud(false), 0.25); place(t + 0.16, thud(false), 0.16); }
  }

  // --- cues ---
  const scale = [72, 74, 76, 77, 79, 81, 83, 84, 86, 88];
  for (const e of events) {
    switch (e.type) {
      case 'pop': place(e.t, sweep(420 + e.k * 90, 1100 + e.k * 120, 0.09, 0.05, 'tri'), 0.35); break;
      case 'drop': place(e.t, noise(0.28, k => 3200 - 2400 * k, 1.2, t => Math.sin(Math.PI * Math.min(1, t / 0.28))), 0.22, 0); break;
      case 'land': {
        place(e.t, thud(e.big), e.big ? 0.95 : 0.7);
        if (e.whoa) { // uh-oh
          place(e.t + 0.02, sweep(midi(76), midi(70), 0.35, 0.25, 'tri'), 0.22, -0.2);
          place(e.t + 0.32, sweep(midi(70), midi(63), 0.55, 0.35, 'tri'), 0.22, 0.2);
        } else if (e.save) {
          [84, 88, 91].forEach(m => place(e.t, pluck(midi(m), 0.7), 0.22));
        } else {
          place(e.t, pluck(midi(scale[Math.min(e.i, scale.length - 1)]), 0.55), 0.32, (e.i % 2 ? 0.25 : -0.25));
        }
        break;
      }
      case 'spawn': place(e.t, sweep(900, 1400, 0.06, 0.03, 'tri'), 0.08, 0); break;
      case 'creak': place(e.t, creak(0.9), 0.2, 0.3); break;
      case 'tumble':
        for (let k = 0; k < 5; k++) place(e.t + k * 0.09 + rng() * 0.04, thud(k % 2 === 0), 0.5, (rng() - 0.5));
        place(e.t, noise(0.6, k => 2500 - 1800 * k, 1.2, t => Math.sin(Math.PI * Math.min(1, t / 0.6))), 0.35);
        break;
      case 'life': place(e.t, sweep(midi(79 - e.k * 3), midi(72 - e.k * 3), 0.16, 0.1, 'tri'), 0.2, 0.3); break;
      case 'fail': // wah-wah
        [[67, 66], [66, 65], [65, 58]].forEach(([a, b], k) => place(e.t + k * 0.3, sweep(midi(a - 12), midi(b - 12), k === 2 ? 0.7 : 0.28, k === 2 ? 0.45 : 0.2, 'tri'), 0.28));
        break;
      case 'wipe': place(e.t, noise(0.5, k => 900 + 4000 * k, 1.4, t => Math.sin(Math.PI * Math.min(1, t / 0.5))), 0.45); break;
      case 'praise': [0, 0.07, 0.14].forEach((d, k) => place(e.t + d, bell(midi([84, 88, 91][k]), 0.6), 0.09, -0.3 + k * 0.3)); break;
      case 'perfect':
        [0, 0.08, 0.16, 0.24].forEach((d, k) => place(e.t + d, bell(midi([84, 88, 91, 96][k]), 1.4), 0.13, -0.45 + k * 0.3));
        place(e.t, noise(1.4, 9000, 0.7, t => Math.exp(-t / 0.4)), 0.12, 0);
        place(e.t, noise(0.12, 2500, 0.6, t => Math.exp(-t / 0.03)), 0.5, -0.8); // party poppers
        place(e.t + 0.03, noise(0.12, 2700, 0.6, t => Math.exp(-t / 0.03)), 0.5, 0.8);
        break;
      case 'rise': place(e.t, noise(1.1, k => 500 + 5000 * k * k, 2.5, t => Math.min(1, t / 1.0) * Math.exp(-Math.max(0, t - 1.0) / 0.05)), 0.32); break;
      case 'whoosh': place(e.t, noise(0.55, k => 4500 - 3800 * k, 1.5, t => Math.sin(Math.PI * Math.min(1, t / 0.55))), 0.5); break;
      case 'logo':
        [60, 64, 67, 72].forEach((m, k) => place(e.t, bell(midi(m + 12), 2.6, 0.8), 0.12, -0.3 + k * 0.2));
        for (let k = 0; k < 6; k++) place(e.t + k * 0.045, jingle(0.9), 0.3, (k % 2 ? 0.4 : -0.4));
        break;
      case 'cta': place(e.t, bell(midi(91), 1.0), 0.16, -0.15); place(e.t + 0.12, bell(midi(96), 1.2), 0.16, 0.15); break;
    }
  }

  // --- master: fade tail, soft clip, normalize to -1 dBFS ---
  const fade = Math.round(0.45 * SR);
  for (let i = n - fade; i < n; i++) { const g = (n - i) / fade; L[i] *= g; R[i] *= g; }
  for (let i = 0; i < 240; i++) { const g = i / 240; L[i] *= g; R[i] *= g; }
  let peak = 0;
  for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * 1.1); R[i] = Math.tanh(R[i] * 1.1); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const norm = peak > 0 ? 0.89 / peak : 1;

  const out = Buffer.alloc(44 + n * 4);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 4, 4); out.write('WAVE', 8);
  out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
  out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * norm)) * 32767), 44 + i * 4);
    out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * norm)) * 32767), 46 + i * 4);
  }
  return out;
}
