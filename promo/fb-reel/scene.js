// Gift Stacker – vertical promo (1080x1920).
// Three games played by the real game's rules: a gift slides on the rope,
// drops on tap, lands on the pedestal; fallen gifts cost lives.
// Everything is a pure function of time t, so any frame can be rendered
// exactly and repeatedly: window.renderAt(t). Audio cues are exported in
// window.SCENE.events so the soundtrack lines up with the picture.
(() => {
  'use strict';

  const W = 1080, H = 1920, FPS = 30, DURATION = 15.0;
  const params = new URLSearchParams(location.search);
  const CTA_URL = (params.get('cta') || '').trim();

  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');

  // ---------- helpers ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (t, start, dur) => clamp((t - start) / dur);
  const easeInOutCubic = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
  const easeInCubic = x => x * x * x;
  const easeOutBack = (x, s = 1.70158) => { const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
  const TAU = Math.PI * 2;

  function curve(keys, x) { // Catmull-Rom through [time, value] keys
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
    let i = 0;
    while (keys[i + 1][0] < x) i++;
    const p0 = keys[Math.max(0, i - 1)][1], p1 = keys[i][1], p2 = keys[i + 1][1], p3 = keys[Math.min(keys.length - 1, i + 2)][1];
    const u = (x - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
    const u2 = u * u, u3 = u2 * u;
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  }
  // y-up rotation where positive angle leans the top to the right
  const rot = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];

  // ---------- palette (the game's Christmas theme) ----------
  const PAL = [
    { box: '#ef233c', light: '#ff5c70', dark: '#c1121f', ribbon: '#ffd166', ribDark: '#e0a422' },
    { box: '#2a9d8f', light: '#57c4b6', dark: '#1d7368', ribbon: '#ff595e', ribDark: '#c92a2a' },
    { box: '#f4a261', light: '#ffc08c', dark: '#d47935', ribbon: '#264653', ribDark: '#172d36' },
    { box: '#38b000', light: '#70e000', dark: '#008000', ribbon: '#ffffff', ribDark: '#cdeac0' },
    { box: '#3a86ff', light: '#6ca6ff', dark: '#1d5fd6', ribbon: '#ffd166', ribDark: '#d9a429' },
    { box: '#e63946', light: '#ff6b76', dark: '#a81c27', ribbon: '#f1faee', ribDark: '#c9e4ca' }
  ];
  const PATS = ['stripes', 'dots', 'stars', 'gingham', 'none'];

  // ---------- world constants ----------
  const GROUND_SY = 1640;   // screen y of the pedestal top when camera is at rest
  const TOP_SCREEN = 1010;  // the camera keeps the stack top here
  const GAP = 330;          // spawner clearance above the stack (game: MIN_SPAWN_GAP 280)
  const GRAV = 4600;        // falling gifts, world px/s^2
  const BOX = 210;          // base gift size (gifts are near-square, ±10%)
  const PED_W = 600;        // pedestal width
  const SLIDE_V = 820;      // spawner slide speed, screen px/s
  const MAX_DROP_TIME = 11; // standard difficulty timer

  // ---------- the three games ----------
  const WIPE1 = 3.25, WIPE2 = 6.75, WIPE_DUR = 0.5;
  const ROUND_CFG = [
    { seed: 11, start: -1, end: WIPE1, pre: 4,
      drops: [{ t: 0.42, dx: 18 }, { t: 0.98, dx: -20 }, { t: 1.5, dx: 92 }],
      fail: { breakIdx: 3, dir: 1, text: 'NOOO!', tx: 300 } },
    { seed: 23, start: WIPE1, end: WIPE2, pre: 7,
      drops: [{ t: 3.5, dx: -16 }, { t: 4.0, dx: 22 }, { t: 4.5, dx: -12 }, { t: 4.98, dx: -122 }],
      fail: { breakIdx: 8, dir: -1, text: 'SO CLOSE!', tx: 740 } },
    { seed: 37, start: WIPE2, end: 99, pre: 10,
      drops: [{ t: 7.0, dx: 20 }, { t: 7.55, dx: -18 }, { t: 8.1, dx: 104 }, { t: 10.2, dx: -70, appear: 8.95 }],
      whoaIdx: 12, saveIdx: 13 }
  ];

  const WHOA_KEYS = [[0, 0], [0.3, 0.9], [0.44, 1.0], [0.58, 0.88], [0.72, 1.04], [0.85, 0.96],
    [1.2, -0.5], [1.52, 0.24], [1.8, -0.1], [2.02, 0.03], [2.2, 0]];
  const TOPPLE_RATE = 4.2, TOPPLE_K = 0.035, SEP_PHI = 0.55;
  const T_SEP = Math.log(SEP_PHI / TOPPLE_K + 1) / TOPPLE_RATE; // time from bad landing to break-up

  const zoomFor = T => clamp(1400 / (T + 500), 0.55, 1);
  const camFor = (T, z) => Math.max(0, T - (GROUND_SY - TOP_SCREEN) / z);

  function fold(u, R) { // bounce back and forth inside [-R, R]
    const p = 4 * R, m = ((u + R) % p + p) % p;
    return m < 2 * R ? -R + m : 3 * R - m;
  }

  const ROUNDS = ROUND_CFG.map(cfg => {
    const r = mulberry32(cfg.seed);
    const n = cfg.pre + cfg.drops.length;
    const gifts = [];
    let cx = 0, ch = 0, prevP = -1;
    for (let i = 0; i < n; i++) {
      const d = i >= cfg.pre ? cfg.drops[i - cfg.pre] : null;
      let p = Math.floor(r() * 6); if (p === prevP) p = (p + 1) % 6; prevP = p;
      const g = {
        w: Math.round(BOX * (0.92 + r() * 0.16)), h: Math.round(BOX * (0.9 + r() * 0.16)),
        p, pat: PATS[Math.floor(r() * PATS.length)],
        dx: i === 0 ? 0 : (d ? d.dx : Math.round((r() - 0.5) * 40)),
        drop: d ? d.t : null, appearCfg: d ? d.appear : undefined,
        land: d ? null : -100
      };
      g.x = i ? cx + g.dx : 0; cx = g.x;
      g.base = ch; ch += g.h; g.top = ch;
      gifts.push(g);
    }
    const R = { ...cfg, gifts, n, topAll: ch };

    // smoothed followed height
    R.follow = t => {
      let T = gifts[cfg.pre - 1].top;
      for (let i = cfg.pre; i < n; i++) {
        const g = gifts[i];
        if (g.land == null) break;
        if (cfg.fail && i === n - 1) break; // the bad gift doesn't raise the camera
        T += g.h * easeInOutCubic(prog(t, g.land + 0.03, 0.5));
      }
      return T;
    };
    // landing times, in order (each depends on the camera at its drop)
    for (let i = cfg.pre; i < n; i++) {
      const g = gifts[i];
      g.spawn = R.follow(g.drop) + GAP;
      g.fall = Math.sqrt(2 * (g.spawn - g.base) / GRAV);
      g.land = g.drop + g.fall;
      g.appear = g.appearCfg ?? (i === cfg.pre ? cfg.start + 0.05 : gifts[i - 1].land + 0.12);
      g.dir = i % 2 ? 1 : -1;
      const zA = zoomFor(R.follow(g.appear));
      g.R = (W / 2) / zA - g.w / 2 - 30;
      g.V = SLIDE_V / zA;
    }
    if (cfg.fail) {
      R.bad = n - 1;
      R.tBad = gifts[R.bad].land;
      R.tSep = R.tBad + T_SEP;
      // fall order: top first
      R.fallTimes = [];
      for (let i = n - 1, j = 0; i >= cfg.fail.breakIdx; i--, j++) R.fallTimes.push(R.tSep + 0.22 + 0.1 * j);
    }
    return R;
  });

  const R3 = ROUNDS[2];
  const T_WHOA = R3.gifts[R3.whoaIdx].land + 0.04;
  const T_PERFECT = R3.gifts[R3.saveIdx].land + 0.02;
  const T_ZOOM = T_PERFECT + 0.35, ZOOM_DUR = 1.1;
  const T_IRIS = 12.05, IRIS_DUR = 0.45;
  const T_LOGO = 12.25, T_TITLE = 12.52, T_SUB = 12.78, T_CTA = 13.05;
  const ZOOM_END = (GROUND_SY - 600) / R3.topAll;
  const HOOK_WORDS = [0.1, 0.32];

  function roundAt(t) { return t < WIPE1 ? ROUNDS[0] : t < WIPE2 ? ROUNDS[1] : ROUNDS[2]; }

  function lean(R, t) {
    let th = 0;
    for (let i = R.pre; i < R.n; i++) {
      const g = R.gifts[i], tau = t - g.land;
      if (tau <= 0) continue;
      if (i === R.whoaIdx) th += 0.11 * curve(WHOA_KEYS, tau);
      else if (i === R.saveIdx) th += -0.025 * Math.exp(-tau / 0.3) * Math.sin(TAU * 2.2 * tau);
      else if (R.fail && i === R.bad) th += 0.012 * R.fail.dir * Math.exp(-tau / 0.3) * Math.sin(TAU * 2.4 * tau);
      else th += g.dx * 0.0006 * Math.exp(-tau / 0.3) * Math.sin(TAU * 2.4 * tau);
    }
    return th;
  }

  // positions of every landed gift (world, y up) incl. topple motion
  function stackPose(R, t) {
    const th = lean(R, t);
    const out = [];
    let px = 0, py = 0, prevPhi = 0, prevH = 0;
    for (let i = 0; i < R.n; i++) {
      const g = R.gifts[i];
      if (t < g.land) break;
      const phi = th * (0.15 + 0.85 * (g.base + g.h / 2) / R.topAll);
      if (i === 0) { px = g.x; py = 0; }
      else { const [ax, ay] = rot(g.dx, prevH, prevPhi); px += ax; py += ay; }
      out.push({ x: px, y: py, a: phi });
      prevPhi = phi; prevH = g.h;
    }
    if (R.fail && t >= R.tBad && out.length === R.n) {
      const { breakIdx, dir } = R.fail;
      const tau = t - R.tBad;
      const raw = TOPPLE_K * (Math.exp(TOPPLE_RATE * tau) - 1);
      const PHI = dir * 1.5 * Math.tanh(raw / 1.5);
      const b = out[breakIdx], gb = R.gifts[breakIdx];
      const [ox, oy] = rot(dir * gb.w / 2, 0, b.a);
      const P = { x: b.x + ox, y: b.y + oy };
      const u = Math.max(0, tau - T_SEP);
      for (let i = breakIdx; i < R.n; i++) {
        const k = i - breakIdx, s = out[i];
        const [rx, ry] = rot(s.x - P.x, s.y - P.y, PHI);
        s.x = P.x + rx + dir * (140 + 110 * k) * u;
        s.y = P.y + ry - 0.5 * 4200 * u * u;
        s.a += PHI + dir * (1.4 + 0.9 * k) * u;
      }
    }
    return out;
  }

  function scoreAt(R, t) {
    let s = 0;
    for (const g of R.gifts) if (t >= g.land) s++;
    if (R.fail) for (const ft of R.fallTimes) if (t >= ft) s--;
    return s;
  }
  function livesAt(R, t) {
    if (!R.fail) return 3;
    return Math.max(0, 3 - R.fallTimes.filter(ft => t >= ft).length);
  }
  function scoreChangeAt(R, t) { // time of the latest score change
    let last = -1;
    for (const g of R.gifts) if (g.land <= t && g.land > last) last = g.land;
    if (R.fail) for (const ft of R.fallTimes) if (ft <= t && ft > last) last = ft;
    return last;
  }

  // ---------- particles (precomputed, deterministic) ----------
  const rng = mulberry32(20261204);
  ROUNDS.forEach(R => {
    R.puffs = [];
    for (let i = R.pre; i < R.n; i++) {
      const g = R.gifts[i], big = i === R.whoaIdx || i === R.saveIdx;
      for (let k = 0; k < (big ? 26 : 16); k++) {
        const side = k % 2 ? 1 : -1;
        R.puffs.push({
          t0: g.land, i, side,
          vx: side * (180 + rng() * (big ? 520 : 380)), vy: 120 + rng() * (big ? 520 : 360),
          life: 0.55 + rng() * 0.45, r: 5 + rng() * 10,
          kind: rng() < 0.45 ? 'spark' : 'puff', hue: rng()
        });
      }
    }
  });
  const confetti = [];
  {
    const cols = ['#ffd166', '#ef233c', '#2a9d8f', '#ffffff', '#3a86ff', '#70e000', '#ff595e'];
    for (let k = 0; k < 150; k++) {
      const left = k % 2 === 0, ang = 0.12 + rng() * 0.5, sp = 1500 + rng() * 1500;
      confetti.push({
        x: left ? 30 : W - 30, y: 1350, vx: (left ? 1 : -1) * Math.sin(ang) * sp, vy: -Math.cos(ang) * sp,
        w: 14 + rng() * 14, h: 8 + rng() * 10, rot: rng() * TAU, vr: (rng() - .5) * 18,
        ph: rng() * TAU, col: cols[k % cols.length], delay: rng() * 0.12
      });
    }
  }
  const flakes = [];
  for (let k = 0; k < 150; k++) {
    const depth = 0.3 + rng() * 0.9;
    flakes.push({ x: rng() * W, y: rng() * H, depth, r: 1.5 + depth * 4.2 * (0.6 + rng() * 0.6), sp: 40 + depth * 120, ph: rng() * TAU, sw: 10 + rng() * 30 });
  }
  const stars = [];
  for (let k = 0; k < 90; k++) stars.push({ x: rng() * W, y: rng() * 1400, r: 0.8 + rng() * 2.2, ph: rng() * TAU, f: 0.5 + rng() * 1.5 });
  const bokeh = [];
  const bokehCols = ['#ffd166', '#ef233c', '#57c4b6', '#ff595e', '#ffffff'];
  for (let k = 0; k < 16; k++) bokeh.push({ x: rng() * W, y: 300 + rng() * 1100, r: 30 + rng() * 70, col: bokehCols[k % bokehCols.length], ph: rng() * TAU, d: 0.15 + rng() * 0.3 });
  const trees = [];
  for (let k = 0; k < 16; k++) trees.push({ x: -40 + k * 75 + rng() * 40, s: 0.6 + rng() * 0.8, layer: k % 2 });
  const endSparkles = [];
  for (let k = 0; k < 26; k++) endSparkles.push({ x: 80 + rng() * (W - 160), y: 240 + rng() * 1150, r: 6 + rng() * 12, ph: rng() * TAU, f: 0.7 + rng() * 1.2 });

  // ---------- audio cue list ----------
  const events = [];
  HOOK_WORDS.forEach((t, k) => events.push({ t, type: 'pop', k }));
  ROUNDS.forEach((R, ri) => {
    for (let i = R.pre; i < R.n; i++) {
      const g = R.gifts[i];
      events.push({ t: g.appear, type: 'spawn' });
      events.push({ t: g.drop, type: 'drop' });
      events.push({ t: g.land, type: 'land', i: i - R.pre + ri * 2, big: i === R.whoaIdx || i === R.saveIdx, whoa: i === R.whoaIdx, save: i === R.saveIdx });
    }
    if (R.fail) {
      events.push({ t: R.tBad + 0.1, type: 'creak' });
      events.push({ t: R.tSep, type: 'tumble' });
      R.fallTimes.forEach((ft, k) => { if (k < 3) events.push({ t: ft, type: 'life', k }); });
      events.push({ t: R.tSep + 0.3, type: 'fail' });
    }
  });
  [WIPE1, WIPE2].forEach(w => { events.push({ t: w - WIPE_DUR / 2, type: 'wipe' }); events.push({ t: w - 0.05, type: 'pop', k: 2 }); });
  events.push({ t: T_WHOA, type: 'whoa' });
  events.push({ t: T_PERFECT, type: 'perfect' });
  events.push({ t: T_ZOOM, type: 'rise' });
  events.push({ t: T_IRIS - 0.05, type: 'whoosh' });
  events.push({ t: T_LOGO, type: 'logo' });
  events.push({ t: T_TITLE, type: 'pop', k: 3 });
  events.push({ t: T_SUB, type: 'pop', k: 4 });
  events.push({ t: T_CTA, type: 'cta' });
  events.sort((a, b) => a.t - b.t);

  // ---------- drawing primitives ----------
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function star5(x, y, r, inner = 0.45) {
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * inner : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function sparkle(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.closePath();
  }

  // Gift with origin at bottom-centre, drawn upward (negative y).
  function drawGift(g, squash = 0) {
    const pal = PAL[g.p];
    const w = g.w, h = g.h, lidH = h * 0.24, lidW = w + 18, rw = Math.max(24, w * 0.14);
    const bodyTop = -h + lidH * 0.8;
    ctx.save();
    ctx.scale(1 + squash, 1 - squash);

    const bg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    bg.addColorStop(0, pal.light); bg.addColorStop(0.22, pal.box); bg.addColorStop(0.78, pal.box); bg.addColorStop(1, pal.dark);
    rrect(-w / 2, bodyTop, w, -bodyTop, 10);
    ctx.fillStyle = bg; ctx.fill();

    ctx.save();
    rrect(-w / 2, bodyTop, w, -bodyTop, 10); ctx.clip();
    ctx.globalAlpha = 0.2; ctx.fillStyle = '#ffffff';
    if (g.pat === 'stripes') {
      for (let x = -w; x < w; x += 46) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 20, 0); ctx.lineTo(x + 20 + h, -h); ctx.lineTo(x + h, -h); ctx.fill(); }
    } else if (g.pat === 'dots') {
      for (let y = bodyTop + 22, r = 0; y < 0; y += 38, r++) for (let x = -w / 2 + (r % 2 ? 36 : 17); x < w / 2; x += 38) { ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill(); }
    } else if (g.pat === 'stars') {
      ctx.globalAlpha = 0.28;
      for (let y = bodyTop + 30, r = 0; y < 0; y += 52, r++) for (let x = -w / 2 + (r % 2 ? 52 : 24); x < w / 2; x += 56) { star5(x, y, 11); ctx.fill(); }
    } else if (g.pat === 'gingham') {
      ctx.globalAlpha = 0.13;
      for (let x = -w / 2 + 12; x < w / 2; x += 44) ctx.fillRect(x, bodyTop, 22, -bodyTop);
      for (let y = bodyTop + 12; y < 0; y += 44) ctx.fillRect(-w / 2, y, w, 22);
    }
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#000';
    ctx.fillRect(-w / 2, -12, w, 12);
    ctx.restore();

    ctx.fillStyle = pal.ribbon; ctx.fillRect(-rw / 2, bodyTop, rw, -bodyTop);
    ctx.fillStyle = pal.ribDark; ctx.fillRect(-rw / 2, bodyTop, 4, -bodyTop); ctx.fillRect(rw / 2 - 4, bodyTop, 4, -bodyTop);
    ctx.fillStyle = pal.ribbon; ctx.fillRect(-w / 2, bodyTop + (-bodyTop) * 0.42, w, rw * 0.8);
    ctx.fillStyle = pal.ribDark; ctx.fillRect(-w / 2, bodyTop + (-bodyTop) * 0.42, w, 4); ctx.fillRect(-w / 2, bodyTop + (-bodyTop) * 0.42 + rw * 0.8 - 4, w, 4);
    ctx.fillStyle = pal.ribbon; ctx.fillRect(-rw / 2 + 4, bodyTop + (-bodyTop) * 0.42 + 4, rw - 8, rw * 0.8 - 8);

    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-w / 2, -h + lidH - 2, w, 12);
    const lg = ctx.createLinearGradient(0, -h, 0, -h + lidH);
    lg.addColorStop(0, pal.light); lg.addColorStop(1, pal.box);
    rrect(-lidW / 2, -h, lidW, lidH, 9);
    ctx.fillStyle = lg; ctx.fill();
    ctx.fillStyle = pal.ribbon; ctx.fillRect(-rw / 2, -h, rw, lidH);
    ctx.fillStyle = pal.ribDark; ctx.fillRect(-rw / 2, -h, 4, lidH); ctx.fillRect(rw / 2 - 4, -h, 4, lidH);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-lidW / 2 + 8, -h + 5, lidW - 16, 5);

    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    rrect(-w / 2, bodyTop, w, -bodyTop, 10); ctx.stroke();
    rrect(-lidW / 2, -h, lidW, lidH, 9); ctx.stroke();

    const s = Math.min(1.1, w / 260);
    ctx.save(); ctx.translate(0, -h + 2); ctx.scale(s, s);
    ctx.fillStyle = pal.ribbon; ctx.strokeStyle = pal.ribDark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(-30, 26); ctx.lineTo(-18, 22); ctx.lineTo(-12, 30); ctx.lineTo(2, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(30, 26); ctx.lineTo(18, 22); ctx.lineTo(12, 30); ctx.lineTo(-2, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(sd * 34, -20, 36, 22, sd * -0.38, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.fillStyle = pal.ribDark; ctx.beginPath(); ctx.ellipse(sd * 30, -18, 16, 8, sd * -0.38, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, -14, 14, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(-4, -19, 4.5, 0, TAU); ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function goldGrad(y, size) {
    const gr = ctx.createLinearGradient(0, y - size * 0.55, 0, y + size * 0.4);
    gr.addColorStop(0, '#fff6c2'); gr.addColorStop(0.45, '#ffd166'); gr.addColorStop(1, '#f2a100');
    return gr;
  }

  function text(str, x, y, o = {}) {
    const size = o.size || 100;
    const sc = o.scale ?? 1;
    if (sc <= 0.001 || (o.alpha ?? 1) <= 0.001) return;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(sc, sc);
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.font = `${o.weight || ''} ${size}px ${o.font || 'Chewy'}`;
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (o.shadow !== false) {
      ctx.save();
      ctx.lineWidth = o.strokeW || size * 0.16; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeText(str, 0, size * 0.07); ctx.restore();
    }
    if (o.stroke) { ctx.lineWidth = o.strokeW || size * 0.16; ctx.strokeStyle = o.stroke; ctx.strokeText(str, 0, 0); }
    ctx.fillStyle = o.fill === 'gold' ? goldGrad(0, size) : (o.fill || '#fff');
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }

  // ---------- scene layers ----------
  function drawSky(t, shift) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#081129'); g.addColorStop(0.55, '#14295a'); g.addColorStop(1, '#2d4f8a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.f * TAU + s.ph));
      ctx.globalAlpha = a; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(s.x, s.y + shift * 0.25, s.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const my = 330 + shift * 0.2;
    const mg = ctx.createRadialGradient(850, my, 40, 850, my, 300);
    mg.addColorStop(0, 'rgba(255,246,214,0.45)'); mg.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = mg; ctx.fillRect(500, my - 320, 640, 640);
    ctx.fillStyle = '#fff6d6'; ctx.beginPath(); ctx.arc(850, my, 78, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(214,200,160,0.35)';
    ctx.beginPath(); ctx.arc(825, my - 18, 15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(872, my + 22, 10, 0, TAU); ctx.fill();
    for (const b of bokeh) {
      const y = b.y + shift * b.d;
      const rg = ctx.createRadialGradient(b.x, y, 0, b.x, y, b.r);
      rg.addColorStop(0, b.col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.08 + 0.06 * Math.sin(t * 1.3 + b.ph); ctx.fillStyle = rg; ctx.fillRect(b.x - b.r, y - b.r, b.r * 2, b.r * 2);
    }
    ctx.globalAlpha = 1;
    const hy = 1560 + shift * 0.55;
    if (hy < H + 260) {
      ctx.fillStyle = '#28457a';
      ctx.beginPath(); ctx.moveTo(0, hy - 40);
      ctx.bezierCurveTo(260, hy - 180, 520, hy - 20, 760, hy - 120);
      ctx.bezierCurveTo(900, hy - 170, 1000, hy - 120, W, hy - 150);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
      for (const tr of trees) {
        const ty = hy - 60 - tr.layer * 30 + Math.sin(tr.x * 0.01) * 40;
        ctx.fillStyle = tr.layer ? '#1a3462' : '#14294f';
        const s = tr.s * 70;
        ctx.beginPath(); ctx.moveTo(tr.x, ty - s * 2.2); ctx.lineTo(tr.x - s * 0.7, ty); ctx.lineTo(tr.x + s * 0.7, ty); ctx.fill();
        ctx.fillStyle = 'rgba(235,244,255,0.55)';
        ctx.beginPath(); ctx.moveTo(tr.x, ty - s * 2.2); ctx.lineTo(tr.x - s * 0.25, ty - s * 1.4); ctx.lineTo(tr.x + s * 0.25, ty - s * 1.4); ctx.fill();
      }
      const sg = ctx.createLinearGradient(0, hy, 0, hy + 400);
      sg.addColorStop(0, '#d9e6f7'); sg.addColorStop(1, '#9fb8d9');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(0, hy + 60);
      ctx.bezierCurveTo(300, hy - 30, 700, hy + 90, W, hy + 20);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    }
  }

  function drawPedestal() { // world coords, top surface at y = 0
    const pw = PED_W, post = 420;
    const wg = ctx.createLinearGradient(-post / 2, 0, post / 2, 0);
    wg.addColorStop(0, '#8a5a3c'); wg.addColorStop(0.5, '#6f4630'); wg.addColorStop(1, '#4e3021');
    ctx.fillStyle = wg; ctx.fillRect(-post / 2, 30, post, 2600);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = -post / 2 + 50; x < post / 2; x += 80) ctx.fillRect(x, 30, 6, 2600);
    // slab
    rrect(-pw / 2, 14, pw, 34, 14); ctx.fillStyle = '#e08a3c'; ctx.fill();
    rrect(-pw / 2, -4, pw, 34, 16); ctx.fillStyle = '#fbf3e4'; ctx.fill();
    // snow cap
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-pw / 2 + 6, 4);
    for (let x = -pw / 2 + 6; x <= pw / 2 - 6; x += 40) ctx.quadraticCurveTo(x + 20, -14, x + 40, 2);
    ctx.lineTo(pw / 2 - 6, 8); ctx.lineTo(-pw / 2 + 6, 8); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-pw / 2 + 10, 30, pw - 20, 6);
  }

  function drawSnow(t, shift, alphaMul = 1) {
    ctx.fillStyle = '#fff';
    for (const f of flakes) {
      const y = ((f.y + f.sp * t + shift * f.depth * 0.6) % (H + 40) + H + 40) % (H + 40) - 20;
      const x = f.x + Math.sin(t * 1.2 + f.ph) * f.sw;
      ctx.globalAlpha = (0.35 + f.depth * 0.5) * alphaMul;
      ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD(t, R) {
    const appear = easeOutBack(prog(t, 0.1, 0.45));
    if (appear <= 0) return;
    const n = scoreAt(R, t);
    const pop = 1 + 0.24 * (1 - easeOutCubic(prog(t, scoreChangeAt(R, t), 0.32)));
    const yIn = (1 - appear) * -320;

    // score gift box
    ctx.save();
    ctx.translate(190, 300 + yIn); ctx.scale(pop * 0.9, pop * 0.9);
    rrect(-125, -20, 250, 130, 16);
    const bg = ctx.createLinearGradient(-125, 0, 125, 0);
    bg.addColorStop(0, '#ff5c70'); bg.addColorStop(0.3, '#ef233c'); bg.addColorStop(1, '#c1121f');
    ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(-18, -20, 36, 130);
    rrect(-140, -70, 280, 56, 12); ctx.fillStyle = '#c1121f'; ctx.fill(); ctx.stroke();
    ctx.font = '800 30px Outfit'; ctx.letterSpacing = '6px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe9b0'; ctx.fillText('SCORE', 3, -41);
    ctx.letterSpacing = '0px';
    ctx.font = '96px Chewy'; ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = '#7a0f1a';
    ctx.strokeText(String(n), 0, 48); ctx.fillStyle = '#fff'; ctx.fillText(String(n), 0, 48);
    ctx.translate(0, -70);
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#e0a422'; ctx.lineWidth = 4;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 30, -14, 32, 18, sd * -0.35, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, -8, 13, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();

    // timer bar (drains while a gift hangs)
    ctx.save(); ctx.translate(0, yIn);
    let pct = 1;
    for (let i = R.pre; i < R.n; i++) {
      const g = R.gifts[i];
      if (t >= g.appear && t < g.drop) pct = 1 - (t - g.appear) / MAX_DROP_TIME;
    }
    rrect(340, 176, 580, 22, 11); ctx.fillStyle = 'rgba(10,20,50,0.55)'; ctx.fill();
    rrect(343, 179, 574 * pct, 16, 8); ctx.fillStyle = '#5cc27a'; ctx.fill();

    // lives pill
    const lives = livesAt(R, t);
    rrect(340, 262, 330, 78, 39); ctx.fillStyle = 'rgba(10,20,50,0.6)'; ctx.fill();
    ctx.font = '800 34px Outfit'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText('Lives:', 372, 302);
    for (let k = 0; k < 3; k++) {
      const lost = k >= lives;
      const lostAt = R.fail && lost ? R.fallTimes[2 - k] : null;
      const sp = lostAt != null ? 1 + 0.6 * Math.exp(-(t - lostAt) / 0.08) * Math.sin((t - lostAt) * 40) : 1;
      ctx.save(); ctx.translate(510 + k * 52, 302); ctx.scale(sp, sp);
      ctx.globalAlpha = lost ? 0.35 : 1;
      rrect(-19, -15, 38, 34, 6); ctx.fillStyle = lost ? '#7d879c' : '#ef233c'; ctx.fill();
      ctx.fillStyle = lost ? '#aab2c4' : '#ffd166'; ctx.fillRect(-4, -15, 8, 34); ctx.fillRect(-19, -2, 38, 7);
      rrect(-22, -21, 44, 10, 4); ctx.fillStyle = lost ? '#8f99ad' : '#ff5c70'; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- frame ----------
  let logoImg = null;

  function renderAt(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    const R = roundAt(t);
    const T = R.follow(t);
    const ez = R === R3 ? easeInOutCubic(prog(t, T_ZOOM, ZOOM_DUR)) : 0;
    const zPlay = zoomFor(T);
    const z = lerp(zPlay, ZOOM_END, ez);
    const cam = camFor(T, zPlay) * (1 - ez);
    const meanX = R.gifts.reduce((s, g) => s + g.x, 0) / R.n;
    const camX = lerp(0, meanX * 0.6, ez);

    let shx = 0, shy = 0;
    const shakes = R.gifts.slice(R.pre).map((g, k) => ({ t: g.land, amp: (R.pre + k === R.whoaIdx || R.pre + k === R.saveIdx) ? 16 : 6 }));
    if (R.fail) shakes.push({ t: R.tSep, amp: 14 });
    shakes.forEach((s, i) => {
      const tau = t - s.t;
      if (tau < 0 || tau > 0.5) return;
      const amp = s.amp * Math.exp(-tau / 0.07);
      shx += amp * Math.sin(tau * 95 + i); shy += amp * Math.cos(tau * 120 + i * 2);
    });

    const shift = cam * z;
    drawSky(t, shift);

    // ---- world ----
    ctx.setTransform(z, 0, 0, z, W / 2 - camX * z + shx, GROUND_SY + cam * z + shy);
    drawPedestal();

    const pose = stackPose(R, t);
    pose.forEach((s, i) => {
      const g = R.gifts[i], tau = t - g.land;
      const sq = tau >= 0 && tau < 0.6 ? 0.15 * Math.exp(-tau / 0.09) * Math.cos(TAU * 4.5 * tau) : 0;
      ctx.save(); ctx.translate(s.x, -s.y); ctx.rotate(s.a); drawGift(g, sq); ctx.restore();
    });

    // hanging + falling gift
    const screenTopW = cam + GROUND_SY / z; // world height at the top edge of the screen
    for (let i = R.pre; i < R.n; i++) {
      const g = R.gifts[i];
      if (t < g.appear || t >= g.land) continue;
      let x, yb, scale = 1;
      if (t < g.drop) {
        x = fold(g.x + g.dir * g.V * (t - g.drop), g.R);
        yb = T + GAP;
        scale = easeOutBack(prog(t, g.appear, 0.25));
        // dashed drop sightline
        ctx.save();
        ctx.setLineDash([14 / z * 0.8, 16 / z * 0.8]); ctx.lineWidth = 3 / z; ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.moveTo(x, -yb); ctx.lineTo(x, 0); ctx.stroke();
        ctx.restore();
        // rope + knob
        ctx.strokeStyle = '#d9c3a0'; ctx.lineWidth = 5 / z;
        ctx.beginPath(); ctx.moveTo(x, -screenTopW - 20); ctx.lineTo(x, -(yb + g.h + 26)); ctx.stroke();
        ctx.fillStyle = '#e0912f';
        ctx.beginPath(); ctx.arc(x, -(yb + g.h + 30), 13, 0, TAU); ctx.fill();
      } else {
        const tau = t - g.drop;
        x = g.x; yb = g.spawn - 0.5 * GRAV * tau * tau;
        ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff';
        const len = Math.min(200, GRAV * tau * 0.06);
        for (const sx of [-g.w * 0.3, 0, g.w * 0.3]) ctx.fillRect(x + sx - 2, -(yb + g.h + len + 16), 4, len);
        ctx.globalAlpha = 1;
      }
      ctx.save(); ctx.translate(x, -yb); ctx.scale(scale, scale); drawGift(g, 0); ctx.restore();
    }

    // landing particles
    for (const p of R.puffs) {
      const tau = t - p.t0;
      if (tau < 0 || tau > p.life || !pose[p.i]) continue;
      const g = R.gifts[p.i];
      const k = tau / p.life;
      const x = g.x + p.side * (g.w / 2 - 10) + p.vx * tau;
      const y = g.base + p.vy * tau - 0.5 * 1500 * tau * tau;
      ctx.globalAlpha = 1 - k;
      if (p.kind === 'puff') { ctx.fillStyle = '#f4f8ff'; ctx.beginPath(); ctx.arc(x, -y, p.r * (1 + k), 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = p.hue < 0.5 ? '#ffd166' : '#ffffff'; sparkle(x, -y, p.r * 1.6 * (1 - k * 0.5)); ctx.fill(); }
    }
    ctx.globalAlpha = 1;

    // "+1" popups
    for (let i = R.pre; i < R.n; i++) {
      const g = R.gifts[i], tau = t - g.land, s = pose[i];
      if (!s || tau > 0.85) continue;
      const a = 1 - easeInCubic(clamp((tau - 0.35) / 0.5));
      const side = s.x > meanX + 30 ? -1 : 1;
      ctx.save(); ctx.translate(s.x + side * (g.w / 2 + 70), -(s.y + g.h * 0.6 + tau * 140)); ctx.scale(1 / z, 1 / z);
      text('+1', 0, 0, { size: 76, stroke: '#7a0f1a', fill: 'gold', alpha: a, scale: easeOutBack(clamp(tau / 0.2)) });
      ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    drawSnow(t, shift);

    // ---- hook ----
    if (t < 2.0) {
      const out = easeInCubic(prog(t, 1.6, 0.35));
      const a = 1 - out, grow = 1 + out * 0.15;
      text("Don't let them", W / 2, 1190, { size: 104, stroke: '#5c0a15', scale: easeOutBack(prog(t, HOOK_WORDS[0], 0.38)) * grow, alpha: a, rot: -0.03 });
      text('FALL!', W / 2, 1320, { size: 170, stroke: '#5c0a15', fill: 'gold', strokeW: 26, scale: easeOutBack(prog(t, HOOK_WORDS[1], 0.45), 2.4) * grow, alpha: a, rot: 0.03 });
    }

    // ---- fail reaction ----
    if (R.fail) {
      const tau = t - (R.tSep - 0.15);
      if (tau >= 0) {
        const shake = Math.max(0, 1 - tau / 0.8);
        text(R.fail.text, R.fail.tx + Math.sin(tau * 55) * 8 * shake, 760,
          { size: R.fail.text.length > 6 ? 130 : 170, stroke: '#c1121f', strokeW: 26, fill: '#fff', scale: easeOutBack(clamp(tau / 0.25), 2.6), rot: R.fail.dir > 0 ? -0.1 : 0.08 });
      }
    }

    // ---- WHOA ----
    if (R === R3) {
      const tau = t - T_WHOA;
      if (tau >= 0 && tau < 2.1) {
        const a = 1 - easeInCubic(clamp((tau - 1.7) / 0.4));
        const shake = tau < 1.0 ? 1 : Math.max(0, 1 - (tau - 1.0) / 0.6);
        text('WHOA!', 300 + Math.sin(tau * 55) * 9 * shake, 800 + Math.cos(tau * 47) * 6 * shake,
          { size: 180, stroke: '#c1121f', strokeW: 28, fill: '#fff', scale: easeOutBack(clamp(tau / 0.25), 2.6), alpha: a, rot: -0.1 + 0.05 * Math.sin(tau * 23) * shake });
      }
      const tp = t - T_PERFECT;
      if (tp >= 0) {
        for (const c of confetti) {
          const u = tp - c.delay;
          if (u < 0 || u > 3.2) continue;
          const k = 1.5, gy = 1700, e = (1 - Math.exp(-k * u)) / k;
          const x = c.x + c.vx * e + Math.sin(u * 6 + c.ph) * 24;
          const y = c.y + (c.vy - gy / k) * e + gy * u / k;
          ctx.save(); ctx.translate(x, y); ctx.rotate(c.rot + c.vr * u);
          ctx.scale(1, Math.abs(Math.cos(u * 9 + c.ph)) * 0.8 + 0.2);
          ctx.globalAlpha = 1 - clamp((u - 2.6) / 0.6);
          ctx.fillStyle = c.col; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
          ctx.restore();
        }
        text('PERFECT!', W / 2, lerp(700, 480, ez), { size: 165, stroke: '#7a0f1a', strokeW: 28, fill: 'gold', scale: easeOutBack(clamp(tp / 0.3), 2.4) * lerp(1, 0.82, ez), rot: -0.04 });
      }
    }

    drawHUD(t, R);

    // ---- wipes between games ----
    for (const [wt, label] of [[WIPE1, 'TRY #2'], [WIPE2, 'TRY #3']]) {
      const p = prog(t, wt - WIPE_DUR / 2, WIPE_DUR);
      if (p <= 0 || p >= 1) continue;
      const L = lerp(W + 160, -W * 1.8 - 160, easeInOutCubic(p));
      const PW = W * 1.8, sk = 260;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(L + sk, 0); ctx.lineTo(L + PW + sk, 0); ctx.lineTo(L + PW, H); ctx.lineTo(L, H); ctx.closePath();
      ctx.fillStyle = '#b3122a'; ctx.fill();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let x = L - H; x < L + PW + sk; x += 120) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 50, H); ctx.lineTo(x + 50 + H, 0); ctx.lineTo(x + H, 0); ctx.fill(); }
      ctx.fillStyle = '#ffd166'; ctx.fillRect(L + PW * 0.5 - 40, 0, 80, H);
      ctx.restore();
      ctx.save(); ctx.lineWidth = 18; ctx.strokeStyle = '#ffd166';
      ctx.beginPath(); ctx.moveTo(L + sk, 0); ctx.lineTo(L, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L + PW + sk, 0); ctx.lineTo(L + PW, H); ctx.stroke();
      ctx.restore();
      text(label, L + PW / 2 + sk / 2, H * 0.42, { size: 190, stroke: '#5c0a15', strokeW: 30, fill: 'gold', rot: -0.06 });
    }

    // ---- end card via iris ----
    const ip = prog(t, T_IRIS, IRIS_DUR);
    if (ip > 0) {
      const topY = GROUND_SY - R3.topAll * ZOOM_END;
      const r = easeInOutCubic(ip) * 2300;
      ctx.save();
      ctx.beginPath(); ctx.arc(W / 2, topY, r, 0, TAU); ctx.clip();
      drawEndCard(t);
      ctx.restore();
      if (ip < 1) { ctx.lineWidth = 34; ctx.strokeStyle = '#ffd166'; ctx.beginPath(); ctx.arc(W / 2, topY, r, 0, TAU); ctx.stroke(); }
    }
  }

  function drawEndCard(t) {
    const g = ctx.createRadialGradient(W / 2, 760, 80, W / 2, 900, 1300);
    g.addColorStop(0, '#d61f3a'); g.addColorStop(0.55, '#9b0f24'); g.addColorStop(1, '#4f0712');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#fff';
    const off = (t * 40) % 120;
    for (let x = -H; x < W + H; x += 120) { ctx.beginPath(); ctx.moveTo(x + off, H); ctx.lineTo(x + off + 50, H); ctx.lineTo(x + off + 50 + H, 0); ctx.lineTo(x + off + H, 0); ctx.fill(); }
    ctx.restore();
    drawSnow(t, 0, 0.8);
    for (const s of endSparkles) {
      const a = Math.max(0, Math.sin(t * s.f * TAU + s.ph));
      ctx.globalAlpha = a * 0.9; ctx.fillStyle = '#ffe9a8';
      sparkle(s.x, s.y, s.r * (0.6 + a * 0.6)); ctx.fill();
    }
    ctx.globalAlpha = 1;

    const lp = prog(t, T_LOGO, 0.6);
    if (lp > 0 && logoImg) {
      const s = easeOutBack(lp, 2.0);
      const bob = Math.sin((t - T_LOGO) * TAU * 0.55) * 12;
      const size = 580;
      const glow = ctx.createRadialGradient(W / 2, 620, 40, W / 2, 620, 420);
      glow.addColorStop(0, 'rgba(255,220,150,0.45)'); glow.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.globalAlpha = clamp(lp * 2); ctx.fillStyle = glow; ctx.fillRect(W / 2 - 420, 200, 840, 840); ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(W / 2, 630 + bob); ctx.rotate((1 - lp) * -0.35 + Math.sin(t * 1.7) * 0.02); ctx.scale(s, s);
      ctx.shadowColor = 'rgba(40,0,8,0.5)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
      ctx.drawImage(logoImg, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    text('Gift Stacker', W / 2, 1005, { size: 156, stroke: '#4f0712', strokeW: 26, fill: '#fff', scale: easeOutBack(prog(t, T_TITLE, 0.4), 2.2) });
    // "How high can YOU stack?" with YOU emphasised
    {
      const sc = easeOutBack(prog(t, T_SUB, 0.4), 2.0);
      if (sc > 0.001) {
        ctx.save(); ctx.translate(W / 2, 1135); ctx.rotate(-0.02); ctx.scale(sc, sc);
        const parts = [['How high can ', '800 76px Outfit', '#ffd166'], ['YOU', '112px Chewy', '#ffffff'], [' stack?', '800 76px Outfit', '#ffd166']];
        let total = 0;
        for (const p of parts) { ctx.font = p[1]; p.w = ctx.measureText(p[0]).width; total += p.w; }
        let x = -total / 2;
        ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
        for (const p of parts) {
          ctx.font = p[1];
          const big = p[0] === 'YOU';
          const yo = big ? -4 : 0;
          ctx.lineWidth = big ? 16 : 12; ctx.strokeStyle = '#4f0712'; ctx.strokeText(p[0], x, yo);
          ctx.fillStyle = big ? goldGrad(0, 96) : p[2];
          if (big) ctx.fillStyle = '#fff';
          ctx.fillText(p[0], x, yo);
          x += p.w;
        }
        ctx.restore();
      }
    }

    const cp = prog(t, T_CTA, 0.45);
    if (cp > 0) {
      const label = CTA_URL ? `Play free → ${CTA_URL}` : 'Play free · link in comments';
      ctx.save();
      ctx.font = '800 50px Outfit';
      const tw = ctx.measureText(label).width;
      const pw = Math.min(W - 80, tw + 110), ph = 116;
      const pulse = t > T_CTA + 0.5 ? 1 + 0.035 * Math.sin((t - T_CTA - 0.5) * TAU * 1.4) : 1;
      ctx.translate(W / 2, 1300); ctx.scale(easeOutBack(cp, 2.2) * pulse, easeOutBack(cp, 2.2) * pulse);
      const fit = Math.min(1, (W - 190) / tw);
      ctx.fillStyle = 'rgba(40,0,8,0.4)'; rrect(-pw / 2, -ph / 2 + 10, pw, ph, ph / 2); ctx.fill();
      const pg = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
      pg.addColorStop(0, '#fff1b8'); pg.addColorStop(0.5, '#ffd166'); pg.addColorStop(1, '#f2a100');
      rrect(-pw / 2, -ph / 2, pw, ph, ph / 2); ctx.fillStyle = pg; ctx.fill();
      ctx.save(); rrect(-pw / 2, -ph / 2, pw, ph, ph / 2); ctx.clip();
      if (t > T_CTA + 0.6) {
        const sp = ((t - T_CTA - 0.6) % 1.6) / 1.6;
        const sx = lerp(-pw / 2 - 120, pw / 2 + 120, sp);
        ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(sx, -ph); ctx.lineTo(sx + 50, -ph); ctx.lineTo(sx + 10, ph); ctx.lineTo(sx - 40, ph); ctx.fill();
      }
      ctx.restore();
      ctx.scale(fit, fit);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7a0f1a'; ctx.fillText(label, 0, 4);
      ctx.restore();
    }
  }

  // ---------- boot ----------
  const ready = (async () => {
    await Promise.all([
      document.fonts.load('100px Chewy'),
      document.fonts.load('800 50px Outfit'),
      document.fonts.load('700 50px Outfit')
    ]);
    logoImg = new Image();
    logoImg.src = '../../logo.png';
    await logoImg.decode();
  })();

  window.SCENE = { W, H, FPS, DURATION, events };
  window.renderAt = renderAt;
  window.sceneReady = ready;

  ready.then(() => {
    if (params.has('render')) { document.body.classList.add('render'); renderAt(0); return; }
    if (params.has('t')) { renderAt(parseFloat(params.get('t'))); return; }
    let start = performance.now();
    canvas.addEventListener('click', () => { start = performance.now(); });
    const loop = now => {
      const t = ((now - start) / 1000) % (DURATION + 0.8);
      renderAt(Math.min(t, DURATION));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
})();
