// Module aliases
const Engine = Matter.Engine,
    Bodies = Matter.Bodies,
    Composite = Matter.Composite,
    Events = Matter.Events,
    Body = Matter.Body;

// Storage helpers
const DEFAULT_THEMES = {
    christmas: false,
    standard: true, // Default unlocked
    neon: false,
    underwater: false,
    jungle: false,
    circus: false,
    clockwork: false
};

function loadFloat(key, fallback) {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function loadInt(key, fallback) {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function loadUnlockedThemes() {
    try {
        const raw = localStorage.getItem('giftStackerUnlockedThemes');
        if (!raw) return { ...DEFAULT_THEMES };
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            return { ...DEFAULT_THEMES, ...parsed, standard: true };
        }
    } catch (err) {
        console.warn('Corrupted unlocked themes in localStorage; resetting to defaults.', err);
    }
    return { ...DEFAULT_THEMES };
}

// Game Modes
// tower: platform just over one gift wide, one miss ends the run, score = tallest stack reached.
// classic: wide platform, several lives, score = gifts still standing at game over.
const GAME_MODES = ['tower', 'classic'];
const GAME_MODE_LABELS = { tower: 'Tower', classic: 'Classic' };
const savedGameMode = localStorage.getItem('giftStackerMode');
let gameMode = GAME_MODES.includes(savedGameMode) ? savedGameMode : 'tower';

// Difficulty Presets, per mode
// widthPct sizes a classic platform from the screen; platformGifts sizes a tower platform from the gift size.
// sizeVariance is the +/- range applied to each gift side when Randomize Gift Box Sizes is on.
// guide is the aim aid under the held gift: 'outline' (ghost box where it lands), 'midline', or 'none'.
const DIFFICULTIES = {
    classic: {
        easy: { slide: 0.5, drop: 0.8, bounce: 0, lives: 5, widthPct: 0.58, dropTime: null, sizeVariance: 0.05, guide: 'outline' },
        standard: { slide: 1.0, drop: 1.0, bounce: 0.0, lives: 3, widthPct: 0.48, dropTime: 11, sizeVariance: 0.10, guide: 'midline' },
        hard: { slide: 1.5, drop: 1.4, bounce: 0.12, lives: 1, widthPct: 0.42, dropTime: 7, sizeVariance: 0.20, guide: 'none' }
    },
    tower: {
        easy: { slide: 0.5, drop: 0.8, bounce: 0, lives: 1, platformGifts: 1.3, dropTime: null, sizeVariance: 0.03, guide: 'outline' },
        standard: { slide: 0.8, drop: 0.9, bounce: 0.0, lives: 1, platformGifts: 1.2, dropTime: 11, sizeVariance: 0.05, guide: 'midline' },
        hard: { slide: 1.2, drop: 1.2, bounce: 0.04, lives: 1, platformGifts: 1.1, dropTime: 7, sizeVariance: 0.08, guide: 'none' }
    }
};
const GUIDE_MODES = ['outline', 'midline', 'none'];
// Tower speeds before the retune, to move players who never customized them onto the new ones.
const OLD_TOWER_SPEEDS = { standard: { slide: 1.0, drop: 1.0 }, hard: { slide: 1.5, drop: 1.4 } };

function getPreset(mode = gameMode, level = currentDifficulty) {
    const modePresets = DIFFICULTIES[mode] || DIFFICULTIES.tower;
    return modePresets[level] || modePresets.standard;
}

function highScoreKey(mode = gameMode) {
    // Classic keeps the original key so existing players keep their best.
    return mode === 'classic' ? 'giftStackerHighScore' : 'giftStackerHighScoreTower';
}

// Game State
let engine;
let lastTime = 0;
let boxes = [];
let currentBox = null;
let platform = null;
let platformHalfWidth = 0;
let ground = null;
let gameState = 'START';
let score = 0;
let highScore = loadFloat(highScoreKey(), 0);
let totalScoreBank = loadInt('giftStackerTotalBank', 0);
let unlockedThemes = loadUnlockedThemes();

let isPaused = false;
let spawnerX = 0;
let spawnerDirection = 1;
const BASE_SPAWNER_SPEED = 6.25;
const BASE_GRAVITY = 1.4;

const savedDifficulty = localStorage.getItem('giftStackerDifficulty');
let currentDifficulty = DIFFICULTIES.tower[savedDifficulty] ? savedDifficulty : 'standard';
const defaultPreset = getPreset();

let slideSpeedMult = loadFloat('giftStackerSlideSpeed', defaultPreset.slide);
let dropSpeedMult = loadFloat('giftStackerDropSpeed', defaultPreset.drop);
let restitutionVal = loadFloat('giftStackerBounce', defaultPreset.bounce);
const savedGuide = localStorage.getItem('giftStackerGuide');
let guideMode = GUIDE_MODES.includes(savedGuide) ? savedGuide : defaultPreset.guide;
const oldTowerSpeeds = gameMode === 'tower' && OLD_TOWER_SPEEDS[currentDifficulty];
if (oldTowerSpeeds && slideSpeedMult === oldTowerSpeeds.slide && dropSpeedMult === oldTowerSpeeds.drop) {
    slideSpeedMult = defaultPreset.slide;
    dropSpeedMult = defaultPreset.drop;
    localStorage.setItem('giftStackerSlideSpeed', slideSpeedMult);
    localStorage.setItem('giftStackerDropSpeed', dropSpeedMult);
}
let randomSizes = localStorage.getItem('giftStackerRandomSizes') !== 'false'; // Default true
let soundEnabled = localStorage.getItem('giftStackerSound') !== 'false'; // Default true
let musicEnabled = localStorage.getItem('giftStackerMusic') !== 'false'; // Default true
let currentTheme = localStorage.getItem('giftStackerTheme') || 'standard';

// Lives & Arena Dimensions
let lives = defaultPreset.lives;
let maxLives = defaultPreset.lives;
const MIN_BOX_SIZE = 60;
const MIN_PLATFORM_WIDTH = 200;
const MAX_PLATFORM_GIFT_WIDTHS = MIN_PLATFORM_WIDTH / MIN_BOX_SIZE;
let boxSize = MIN_BOX_SIZE;
const PLATFORM_HEIGHT = 20;
let worldWidth = window.innerWidth;
let worldHeight = window.innerHeight;

// Timers & Async Handles
let maxDropTime = defaultPreset.dropTime; // Seconds, null if disabled
let currentDropTimer = maxDropTime || 0;
let timerDelay = 0; // Delay before timer starts dropping (for visual fill)
let spawnDelayTimer = 0; // Frame-driven spawn cooldown after dropping
let collapseElapsedMs = 0;
let collapseQuietMs = 0;
const COLLAPSE_EMPTY_DELAY_MS = 220;
const COLLAPSE_SETTLE_MS = 350;
const COLLAPSE_MAX_MS = 3500;
const COLLAPSE_SKIP_GRACE_MS = 350;
const COLLAPSE_FALL_SPEED = 1.6;
const COLLAPSE_FALL_VY = 1.8;
const COLLAPSE_FALL_SPIN = 0.06;
let scoreAnimTimeoutId = null;
let toastFadeTimeoutId = null;
let toastHideTimeoutId = null;
let welcomeTimeoutId = null;

// Zoom / Camera State
const BASE_SPAWNER_Y = 178;
let spawnerY = BASE_SPAWNER_Y;
let cameraZoom = 1.0;
let cameraOffsetY = 0;
const MIN_SPAWN_GAP = 280; // Minimum gap between highest box and spawner

// Physics Fixed Timestep (prevents Verlet bounce explosions on frame-time spikes or high-Hz displays)
const FIXED_PHYSICS_DT = 1000 / 60;
let physicsAccumulator = 0;

// Performance Vars
let frameCount = 0;
let lastFpsTime = 0;
let lowFpsStreak = 0;
let perfCheckActive = true;
let lastSubmittedScore = 0; // Track for sharing
let isSubmittingScore = false;
let debugMode = false;

const Sound = {
    ctx: null,
    noiseBuffer: null,
    lastLandTime: 0,
    init: function () {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (this.ctx && !this.noiseBuffer) {
            const length = Math.floor(this.ctx.sampleRate * 0.5);
            const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < length; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            this.noiseBuffer = buffer;
        }
    },
    playTone: function (freq, type, duration, vol = 0.1) {
        if (!soundEnabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
    },
    playBell: function (freq, delay = 0, duration = 0.24, vol = 0.11, overtoneMult = 2) {
        if (!soundEnabled) return;
        this.init();
        if (!this.ctx) return;

        const start = this.ctx.currentTime + delay;

        // Warm fundamental
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(vol, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);

        // Soft harmonic sparkle that fades faster
        const over = this.ctx.createOscillator();
        const overGain = this.ctx.createGain();
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * overtoneMult, start);
        overGain.gain.setValueAtTime(0.0001, start);
        overGain.gain.linearRampToValueAtTime(vol * 0.26, start + 0.006);
        overGain.gain.exponentialRampToValueAtTime(0.0008, start + duration * 0.45);
        over.connect(overGain);
        overGain.connect(this.ctx.destination);
        over.start(start);
        over.stop(start + duration * 0.5);
    },
    playWhoosh: function () {
        if (!soundEnabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;

        // Subtle release click
        const clickOsc = this.ctx.createOscillator();
        const clickGain = this.ctx.createGain();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(520, now);
        clickOsc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
        clickGain.gain.setValueAtTime(0.045, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        clickOsc.connect(clickGain);
        clickGain.connect(this.ctx.destination);
        clickOsc.start(now);
        clickOsc.stop(now + 0.045);

        // Soft filtered air whoosh
        if (this.noiseBuffer) {
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffer;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.setValueAtTime(1.8, now);
            filter.frequency.setValueAtTime(950, now);
            filter.frequency.exponentialRampToValueAtTime(260, now + 0.17);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.07, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            noise.start(now);
            noise.stop(now + 0.19);
        }
    },
    playLand: function (impactSpeed = 6) {
        if (!soundEnabled) return;
        const nowMs = performance.now();
        if (nowMs - this.lastLandTime < 85) return; // Debounce rapid wobble collisions
        this.lastLandTime = nowMs;

        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const intensity = Math.min(1, Math.max(0.28, (impactSpeed - 1.2) / 9.5));
        const jitter = 0.94 + Math.random() * 0.12;

        // 1. Low-end gift weight thump
        const bodyOsc = this.ctx.createOscillator();
        const bodyGain = this.ctx.createGain();
        bodyOsc.type = 'sine';
        bodyOsc.frequency.setValueAtTime(155 * jitter, now);
        bodyOsc.frequency.exponentialRampToValueAtTime(46 * jitter, now + 0.095);
        bodyGain.gain.setValueAtTime(0.001, now);
        bodyGain.gain.linearRampToValueAtTime(0.32 * intensity, now + 0.004);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(this.ctx.destination);
        bodyOsc.start(now);
        bodyOsc.stop(now + 0.13);

        // 2. Warm hollow cardboard knock
        const boxOsc = this.ctx.createOscillator();
        const boxFilter = this.ctx.createBiquadFilter();
        const boxGain = this.ctx.createGain();
        boxOsc.type = 'triangle';
        boxOsc.frequency.setValueAtTime(270 * jitter, now);
        boxOsc.frequency.exponentialRampToValueAtTime(125 * jitter, now + 0.055);
        boxFilter.type = 'lowpass';
        boxFilter.frequency.setValueAtTime(580, now);
        boxGain.gain.setValueAtTime(0.001, now);
        boxGain.gain.linearRampToValueAtTime(0.16 * intensity, now + 0.003);
        boxGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        boxOsc.connect(boxFilter);
        boxFilter.connect(boxGain);
        boxGain.connect(this.ctx.destination);
        boxOsc.start(now);
        boxOsc.stop(now + 0.08);

        // 3. Crisp wrapped-paper contact slap
        if (this.noiseBuffer) {
            const slap = this.ctx.createBufferSource();
            slap.buffer = this.noiseBuffer;
            const slapFilter = this.ctx.createBiquadFilter();
            slapFilter.type = 'bandpass';
            slapFilter.frequency.setValueAtTime(980 * jitter, now);
            slapFilter.Q.setValueAtTime(1.35, now);

            const slapGain = this.ctx.createGain();
            slapGain.gain.setValueAtTime(0.001, now);
            slapGain.gain.linearRampToValueAtTime(0.2 * intensity, now + 0.002);
            slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

            slap.connect(slapFilter);
            slapFilter.connect(slapGain);
            slapGain.connect(this.ctx.destination);
            slap.start(now);
            slap.stop(now + 0.065);
        }
    },
    playDrop: function () {
        this.playWhoosh();
    },
    playMiss: function () {
        if (!soundEnabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(230, now);
        osc.frequency.exponentialRampToValueAtTime(105, now + 0.28);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
    },
    playScore: function (quality = 'normal') {
        if (!soundEnabled) return;
        if (quality === 'excellent') {
            // Sparkling dead-center fanfare chord (C5 -> E5 -> G5 -> C6 + E6 shimmer)
            this.playBell(523.25, 0.0, 0.24, 0.12, 2);
            this.playBell(659.25, 0.055, 0.26, 0.12, 2);
            this.playBell(783.99, 0.11, 0.28, 0.13, 2);
            this.playBell(1046.50, 0.165, 0.46, 0.15, 2);
            this.playBell(1318.51, 0.21, 0.42, 0.08, 3);
        } else if (quality === 'nice') {
            // Bright upbeat triad (E5 -> G5 -> C6)
            this.playBell(659.25, 0.0, 0.2, 0.11, 2);
            this.playBell(783.99, 0.075, 0.22, 0.11, 2);
            this.playBell(1046.50, 0.15, 0.3, 0.12, 2);
        } else {
            // Cozy two-tone chime (C5 -> G5)
            this.playBell(523.25, 0.0, 0.18, 0.1, 2);
            this.playBell(783.99, 0.09, 0.24, 0.1, 2);
        }
    },
    playGameOver: function (isHighScore) {
        if (!soundEnabled) return;

        if (isHighScore) {
            // Ta-daa! Warm bell major arpeggio
            this.playBell(523.25, 0.0, 0.28, 0.15, 2); // C5
            this.playBell(659.25, 0.13, 0.28, 0.15, 2); // E5
            this.playBell(783.99, 0.26, 0.3, 0.16, 2); // G5
            this.playBell(1046.50, 0.39, 0.65, 0.2, 2); // C6
        } else {
            // Pleasant descending conclusion
            this.playBell(392.00, 0.0, 0.38, 0.11, 2); // G4
            this.playBell(329.63, 0.19, 0.44, 0.11, 2); // E4
            this.playBell(261.63, 0.38, 0.65, 0.12, 2); // C4
        }
    }
};

const Music = {
    defaultSrc: 'audio/bgm.mp3?v=0.14-1',
    themeTracks: {
        christmas: 'audio/bgm-christmas.mp3?v=0.14-1',
        neon: 'audio/bgm-neon.mp3?v=0.14-1',
        underwater: 'audio/bgm-underwater.mp3?v=0.14-1',
        jungle: 'audio/bgm-jungle.mp3?v=0.14-1',
        circus: 'audio/bgm-circus.mp3?v=0.14-1',
        clockwork: 'audio/bgm-clockwork.mp3?v=0.14-1'
    },
    tracks: {},
    audio: null,
    currentSrc: null,
    hasStarted: false,
    PLAYING_VOL: 0.3,
    DUCKED_VOL: 0.15,

    getSrcForTheme: function (theme) {
        return this.themeTracks[theme] || this.defaultSrc;
    },

    getOrCreateTrack: function (src) {
        let entry = this.tracks[src];
        if (entry) return entry.unavailable ? null : entry;
        entry = { el: null, unavailable: false, fadeTimer: null };
        try {
            const el = new Audio(src);
            el.loop = true;
            el.preload = 'auto';
            el.volume = 0;
            el.addEventListener('error', () => {
                entry.unavailable = true;
            });
            entry.el = el;
        } catch (err) {
            entry.unavailable = true;
        }
        this.tracks[src] = entry;
        return entry.unavailable ? null : entry;
    },

    fadeEntry: function (entry, volume, durationMs = 350, { pauseOnZero = false } = {}) {
        if (!entry || !entry.el) return;
        const el = entry.el;
        if (entry.fadeTimer !== null) {
            clearInterval(entry.fadeTimer);
            entry.fadeTimer = null;
        }
        const target = Math.max(0, Math.min(1, volume));
        const startVol = el.volume;
        const delta = target - startVol;
        if (Math.abs(delta) < 0.005 || durationMs <= 0) {
            el.volume = target;
            if (pauseOnZero && el.volume <= 0.001) el.pause();
            return;
        }
        const steps = Math.max(1, Math.round(durationMs / 25));
        let step = 0;
        entry.fadeTimer = setInterval(() => {
            step++;
            const next = startVol + (delta * step) / steps;
            el.volume = Math.max(0, Math.min(1, next));
            if (step >= steps) {
                clearInterval(entry.fadeTimer);
                entry.fadeTimer = null;
                if (pauseOnZero && el.volume <= 0.001) el.pause();
            }
        }, 25);
    },

    getDesiredVolume: function () {
        if (!musicEnabled || document.hidden) return 0;
        return ((gameState === 'PLAYING' || gameState === 'FALLING') && !isPaused)
            ? this.PLAYING_VOL : this.DUCKED_VOL;
    },

    setTheme: function (theme) {
        const nextSrc = this.getSrcForTheme(theme);
        if (nextSrc === this.currentSrc) return;

        const prevSrc = this.currentSrc;
        const prevEntry = prevSrc ? this.tracks[prevSrc] : null;
        this.currentSrc = nextSrc;

        if (prevEntry && prevEntry.el && !prevEntry.el.paused) {
            this.fadeEntry(prevEntry, 0, 260, { pauseOnZero: true });
        }

        const nextEntry = this.hasStarted ? this.getOrCreateTrack(nextSrc) : null;
        this.audio = nextEntry ? nextEntry.el : null;

        if (nextEntry && musicEnabled && this.hasStarted && !document.hidden) {
            const playPromise = nextEntry.el.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise.then(() => {
                    if (this.currentSrc === nextSrc) {
                        this.fadeEntry(nextEntry, this.getDesiredVolume(), 420);
                    }
                }).catch(() => {});
            } else {
                this.fadeEntry(nextEntry, this.getDesiredVolume(), 420);
            }
        }
    },

    unlockAndSync: function () {
        if (!musicEnabled || document.hidden) return;
        const src = this.currentSrc || this.getSrcForTheme(currentTheme);
        this.currentSrc = src;
        const entry = this.getOrCreateTrack(src);
        if (!entry) return;
        this.audio = entry.el;
        this.hasStarted = true;
        const desired = this.getDesiredVolume();
        if (entry.el.paused) {
            const playPromise = entry.el.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise.then(() => {
                    if (this.currentSrc === src) {
                        this.fadeEntry(entry, this.getDesiredVolume(), 450);
                    }
                }).catch(() => {});
            } else {
                this.fadeEntry(entry, desired, 450);
            }
        } else {
            this.fadeEntry(entry, desired, 300);
        }
    },

    sync: function () {
        const src = this.currentSrc || this.getSrcForTheme(currentTheme);
        const entry = this.tracks[src];
        if (!entry || entry.unavailable) {
            if (musicEnabled && this.hasStarted && !document.hidden) {
                this.unlockAndSync();
            }
            return;
        }
        if (!musicEnabled || document.hidden) {
            Object.values(this.tracks).forEach(t => {
                if (t.el && !t.el.paused) this.fadeEntry(t, 0, 220, { pauseOnZero: true });
            });
            return;
        }
        if (!this.hasStarted) return;
        const desired = this.getDesiredVolume();
        if (entry.el.paused) {
            const playPromise = entry.el.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise.then(() => {
                    if (this.currentSrc === src) {
                        this.fadeEntry(entry, this.getDesiredVolume(), 350);
                    }
                }).catch(() => {});
            } else {
                this.fadeEntry(entry, desired, 350);
            }
        } else {
            this.fadeEntry(entry, desired, 280);
        }
    }
};

// DOM Elements
const menuBtn = document.getElementById('menu-btn');
const pauseMenuModal = document.getElementById('pause-menu-modal');
const pauseSoundEnabledInput = document.getElementById('pause-sound-enabled');
const pauseMusicEnabledInput = document.getElementById('pause-music-enabled');
const resumeBtn = document.getElementById('resume-btn');
const quitGameBtn = document.getElementById('quit-game-btn');
const releaseNotesBtn = document.getElementById('release-notes-btn');
const releaseNotesModal = document.getElementById('release-notes-modal');
const closeNotesBtn = document.getElementById('close-notes-btn');
const homeBtn = document.getElementById('home-btn');

const quitConfirmModal = document.getElementById('quit-confirm-modal');
const confirmQuitBtn = document.getElementById('confirm-quit-btn');
const cancelQuitBtn = document.getElementById('cancel-quit-btn');

const resetScoreModal = document.getElementById('reset-score-modal');
const confirmResetBtn = document.getElementById('confirm-reset-btn');
const cancelResetBtn = document.getElementById('cancel-reset-btn');

const hardResetBtn = document.getElementById('hard-reset-btn');
const hardResetModal = document.getElementById('hard-reset-modal');
const confirmHardResetBtn = document.getElementById('confirm-hard-reset-btn');
const cancelHardResetBtn = document.getElementById('cancel-hard-reset-btn');

// Shop Elements
const shopBtn = document.getElementById('shop-btn');
const gameOverShopBtn = document.getElementById('game-over-shop-btn');
const gameOverShopDot = document.getElementById('game-over-shop-dot');
const shopModal = document.getElementById('shop-modal');
const closeShopBtn = document.getElementById('close-shop-btn');
const shopBankDisplay = document.getElementById('shop-bank-display');
const shopStandardItems = document.getElementById('shop-standard-items');
const shopPremiumItems = document.getElementById('shop-premium-items');

// Settings Elements
const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const slideSpeedInput = document.getElementById('slide-speed');
const dropSpeedInput = document.getElementById('drop-speed');
const slideSpeedVal = document.getElementById('slide-speed-val');
const dropSpeedVal = document.getElementById('drop-speed-val');
const randomSizesInput = document.getElementById('random-sizes');
const soundEnabledInput = document.getElementById('sound-enabled');
const musicEnabledInput = document.getElementById('music-enabled');
const bounceInput = document.getElementById('bounce');
const bounceVal = document.getElementById('bounce-val');
const livesContainer = document.getElementById('lives-container');
const livesIcons = document.getElementById('lives-icons');
const diffBtns = {
    easy: document.getElementById('diff-easy'),
    standard: document.getElementById('diff-standard'),
    hard: document.getElementById('diff-hard')
};
const modeBtns = {
    tower: document.getElementById('mode-tower'),
    classic: document.getElementById('mode-classic')
};
const modeHint = document.getElementById('mode-hint');
const guideBtns = {
    outline: document.getElementById('guide-outline'),
    midline: document.getElementById('guide-midline'),
    none: document.getElementById('guide-none')
};
const resetScoreBtn = document.getElementById('reset-score-btn');
const christmasBg = document.getElementById('christmas-bg');

// Core UI Elements
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const sceneElement = document.getElementById('scene');

// #scene zooms around its own horizontal center (transform-origin: top center). Its width can
// differ from window.innerWidth (e.g. Android Chrome), so the FX canvas must zoom around this
// same point or the claw/sightline drift off the held gift once the camera starts zooming out.
let sceneCenterX = (sceneElement.offsetWidth || window.innerWidth) / 2;
if (window.ResizeObserver) {
    new ResizeObserver((entries) => {
        const w = entries[0].contentRect.width;
        if (w > 0) sceneCenterX = w / 2;
    }).observe(sceneElement);
}
const scoreElement = document.getElementById('score');
const gameOverHighScoreElement = document.getElementById('game-over-high-score');
const finalScoreElement = document.getElementById('final-score');
const newRecordMsg = document.getElementById('new-record-msg');
const toastElement = document.getElementById('toast');
const debugStatsElement = document.getElementById('debug-stats');
const fpsElement = document.getElementById('fps-counter');
const timerContainer = document.getElementById('timer-container');
const timerBar = document.getElementById('timer-bar');

// Leaderboard & Welcome Elements
const leaderboardModal = document.getElementById('leaderboard-modal');
const closeLeaderboardBtn = document.getElementById('close-leaderboard-btn');
const submitScoreModal = document.getElementById('submit-score-modal');
const welcomeModal = document.getElementById('welcome-modal');
const welcomeAckBtn = document.getElementById('welcome-ack-btn');
const playerNameInput = document.getElementById('player-name-input');
const submitScoreBtn = document.getElementById('submit-score-btn');
const skipSubmitBtn = document.getElementById('skip-submit-btn');
const openLeaderboardBtn = document.getElementById('leaderboard-btn');

// Share Elements
const shareModal = document.getElementById('share-modal');
const shareText = document.getElementById('share-text');
const copyShareBtn = document.getElementById('copy-share-btn');
const closeShareBtn = document.getElementById('close-share-btn');
const startShareBtn = document.getElementById('start-share-btn');
const leaderboardShareBtn = document.getElementById('leaderboard-share-btn');

const Shop = {
    themes: {
        standard: { name: 'Standard', price: 0, desc: 'Cozy Papercraft' },
        christmas: { name: 'Christmas', price: 25, desc: 'Cartoon Holiday' },
        neon: { name: 'Neon City', price: 100, desc: '3D Synthwave' },
        underwater: { name: 'Underwater', price: 100, desc: 'Deep Sea Craft' },
        jungle: { name: 'Jungle Nights', price: 250, desc: 'Moonlit Jungle', premium: true },
        circus: { name: 'Sky Circus', price: 250, desc: 'Carnival in the Clouds', premium: true },
        clockwork: { name: 'Like Clockwork', price: 250, desc: 'Brass & Gears', premium: true }
    },

    open: function () {
        if (!shopModal) return;
        shopModal.classList.remove('hidden');
        startScreen.classList.add('hidden');
        gameOverScreen.classList.add('hidden');
        this.updateUI();
        updateVisualState();
        closeShopBtn.focus();
    },

    close: function () {
        shopModal.classList.add('hidden');
        if (gameState === 'GAMEOVER') {
            showGameOverOverlay();
            gameOverShopBtn.focus();
        } else {
            startScreen.classList.remove('hidden');
            shopBtn.focus();
        }
        updateVisualState();
    },

    updateUI: function () {
        shopStandardItems.replaceChildren();
        shopPremiumItems.replaceChildren();
        shopBankDisplay.innerText = totalScoreBank;

        Object.keys(this.themes).forEach(key => {
            const theme = this.themes[key];
            const isUnlocked = Boolean(unlockedThemes[key]);
            const isEquipped = currentTheme === key;

            const el = document.createElement('div');
            el.className = `shop-card ${isEquipped ? 'equipped' : ''}`;

            let actionHtml = '';

            if (isEquipped) {
                actionHtml = `<div class="shop-action-row center"><button class="shop-btn disabled" aria-label="${theme.name} equipped" disabled>Equipped</button></div>`;
            } else if (isUnlocked) {
                actionHtml = `<div class="shop-action-row center"><button class="shop-btn equip-btn" aria-label="Equip ${theme.name}" onclick="Shop.equip('${key}')">Equip</button></div>`;
            } else {
                const canBuy = totalScoreBank >= theme.price;
                const btnClass = canBuy ? 'buy-btn' : 'disabled';
                actionHtml = `
                    <div class="shop-action-row">
                        <div class="shop-price">🍪 ${theme.price}</div>
                        <button class="shop-btn ${btnClass}" aria-label="Buy ${theme.name} for ${theme.price} cookies" ${canBuy ? '' : 'disabled'} onclick="Shop.buy('${key}')">Buy</button>
                    </div>
                `;
            }

            const previewSvg = window.GiftVisuals ? window.GiftVisuals.getShopPreviewSvg(key) : '';
            const heading = theme.premium ? 'h4' : 'h3';
            el.innerHTML = `
                <div class="shop-icon theme-${key}-preview">${previewSvg}</div>
                <div class="shop-info">
                    <${heading}>${theme.name}</${heading}>
                    <p>${theme.desc}</p>
                    ${actionHtml}
                </div>
            `;
            const items = theme.premium ? shopPremiumItems : shopStandardItems;
            items.appendChild(el);
        });
    },

    buy: function (key) {
        const theme = this.themes[key];
        if (!theme) return;
        if (totalScoreBank >= theme.price && !unlockedThemes[key]) {
            totalScoreBank -= theme.price;
            unlockedThemes[key] = true;
            localStorage.setItem('giftStackerTotalBank', totalScoreBank);
            localStorage.setItem('giftStackerUnlockedThemes', JSON.stringify(unlockedThemes));
            this.updateUI();
            updateVisualState();
            showToast(`Purchased ${theme.name}! 🛍️`);

            if (typeof confetti === 'function') {
                let colors = ['#ffffff', '#ff0000'];
                if (key === 'neon') colors = ['#0f0c29', '#3b0066', '#00fff2', '#ff00de'];
                else if (key === 'underwater') colors = ['#0288d1', '#01579b', '#4fc3f7'];
                else if (key === 'christmas') colors = ['#c62828', '#2e7d32', '#ffd700', '#ffffff'];
                else if (key === 'jungle') colors = ['#326951', '#a7d2a5', '#fdcf67', '#94bddb'];
                else if (key === 'circus') colors = ['#d85255', '#f6c46a', '#fcf0d4', '#7dbccc'];
                else if (key === 'clockwork') colors = ['#7b4a2b', '#bc8652', '#eccb8a', '#83a79a'];

                confetti({
                    particleCount: 150,
                    spread: 70,
                    origin: { y: 0.6 },
                    colors: colors,
                    zIndex: 2000
                });
            }
        }
    },

    equip: function (key) {
        if (unlockedThemes[key]) {
            applyTheme(key);
            Music.unlockAndSync();
            this.updateUI();
            updateVisualState();
        }
    }
};
window.Shop = Shop; // Expose for HTML onclick handlers

// Ensure saved theme is valid and unlocked
if (!Shop.themes[currentTheme] || !unlockedThemes[currentTheme]) {
    currentTheme = 'standard';
}

// Visual palette cycling so consecutive gifts always contrast nicely
let boxPaletteCounter = Math.floor(Math.random() * 6);

function isOpen(el) {
    return Boolean(el && !el.classList.contains('hidden'));
}

function handleInput(e) {
    // Only capture gameplay drops when actively playing (or allow skipping collapse after grace)
    if ((gameState !== 'PLAYING' && gameState !== 'FALLING') || isPaused) return;

    // Allow UI interactions (modals, buttons, version Easter egg)
    if (
        e.target.closest('.modal') ||
        e.target.closest('button') ||
        e.target.closest('.shop-card') ||
        e.target.closest('#version-text')
    ) {
        return;
    }

    if (e.cancelable) e.preventDefault();
    if (gameState === 'FALLING') {
        if (collapseElapsedMs >= COLLAPSE_SKIP_GRACE_MS) {
            gameOver();
        }
        return;
    }
    Sound.init();
    Music.unlockAndSync();

    if (currentBox && currentBox.isStatic) {
        dropBox();
    }
}

// Keep horizontal spawner travel focused around the platform/stack so extreme screen
// edges don't add slow dead travel time, while still leaving room to overshoot or
// track a leaning tower.
function getSpawnerBounds(halfW) {
    const screenMin = halfW;
    const screenMax = Math.max(halfW, worldWidth - halfW);
    const centerX = platform ? platform.position.x : worldWidth / 2;
    const margin = gameMode === 'tower' ? boxSize * 1.35 : boxSize * 0.75;
    const halfSpan = (platformHalfWidth || boxSize * 0.6) + margin;

    let minX = centerX - halfSpan;
    let maxX = centerX + halfSpan;

    // If a tower leans toward one side, keep the top gift comfortably reachable
    if (gameMode === 'tower' && boxes.length > 0) {
        let topBox = null;
        for (let i = 0; i < boxes.length; i++) {
            const b = boxes[i];
            if (!b.isStatic && b.hasScored && (!topBox || b.position.y < topBox.position.y)) {
                topBox = b;
            }
        }
        if (topBox) {
            minX = Math.min(minX, topBox.position.x - boxSize * 1.35);
            maxX = Math.max(maxX, topBox.position.x + boxSize * 1.35);
        }
    }

    minX = Math.max(screenMin, minX);
    maxX = Math.min(screenMax, maxX);
    if (minX > maxX) {
        return { minX: centerX, maxX: centerX };
    }
    return { minX, maxX };
}

function handleResize() {
    const newWidth = window.innerWidth;
    const newHeight = window.innerHeight;
    if (newWidth === worldWidth && newHeight === worldHeight) return;

    const deltaX = (newWidth - worldWidth) / 2;
    const deltaY = newHeight - worldHeight;

    worldWidth = newWidth;
    worldHeight = newHeight;

    if (engine && (gameState === 'PLAYING' || gameState === 'FALLING')) {
        Composite.allBodies(engine.world).forEach(body => {
            Body.setPosition(body, {
                x: body.position.x + deltaX,
                y: body.position.y + deltaY
            });
        });
        const halfW = currentBox ? (currentBox.boxWidth || boxSize) / 2 : boxSize / 2;
        const bounds = getSpawnerBounds(halfW);
        spawnerX = Math.max(bounds.minX, Math.min(bounds.maxX, spawnerX + deltaX));
        spawnerY += deltaY;
    }

    if (window.GiftVisuals) {
        window.GiftVisuals.resize();
    }
}

function init() {
    // Create physics engine with higher stability settings
    engine = Engine.create({
        positionIterations: 8,
        velocityIterations: 6
    });

    // Gameplay input
    document.addEventListener('mousedown', handleInput);
    document.addEventListener('touchstart', handleInput, { passive: false });
    window.addEventListener('resize', handleResize);

    // Keyboard controls
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            // Don't hijack Space when typing in an input or textarea
            if (e.target && e.target.matches && e.target.matches('input, textarea')) return;
            if (gameState === 'PLAYING' && !isPaused) {
                e.preventDefault();
                Sound.init();
                Music.unlockAndSync();
                dropBox();
            } else if (gameState === 'FALLING' && collapseElapsedMs >= COLLAPSE_SKIP_GRACE_MS) {
                e.preventDefault();
                gameOver();
            }
        } else if (e.code === 'Escape') {
            handleEscapeKey();
        }
    });

    startBtn.addEventListener('click', startGame);
    restartBtn.addEventListener('click', startGame);

    // Submit score button & Enter key in name input
    const handleScoreSubmit = () => {
        if (isSubmittingScore) return;
        const rawName = playerNameInput.value;
        const safeName = Leaderboard.sanitizeName(rawName);
        if (!safeName) {
            showToast('Please enter a name (letters & numbers).');
            playerNameInput.focus();
            return;
        }

        isSubmittingScore = true;
        submitScoreBtn.disabled = true;
        localStorage.setItem('giftStackerPlayerName', safeName);

        Leaderboard.submitScore(safeName, score, gameMode)
            .then(() => {
                lastSubmittedScore = score;
                leaderboardShareBtn.classList.remove('hidden');
                submitScoreModal.classList.add('hidden');
                leaderboardModal.classList.remove('hidden');
                updateVisualState();
            })
            .catch((err) => {
                showToast(err.message || 'Could not submit score. Please try again.');
            })
            .finally(() => {
                isSubmittingScore = false;
                submitScoreBtn.disabled = false;
            });
    };

    submitScoreBtn.addEventListener('click', handleScoreSubmit);
    playerNameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleScoreSubmit();
        }
    });

    skipSubmitBtn.addEventListener('click', () => {
        submitScoreModal.classList.add('hidden');
        showGameOverOverlay();
        updateVisualState();
    });

    // Menu & Pause Modals
    menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (gameState === 'PLAYING') {
            isPaused = true;
            pauseMenuModal.classList.remove('hidden');
            updateVisualState();
            Music.sync();
        }
    });

    resumeBtn.addEventListener('click', () => {
        isPaused = false;
        physicsAccumulator = 0;
        lastTime = performance.now();
        pauseMenuModal.classList.add('hidden');
        updateVisualState();
        Music.sync();
    });

    quitGameBtn.addEventListener('click', () => {
        pauseMenuModal.classList.add('hidden');
        quitConfirmModal.classList.remove('hidden');
        updateVisualState();
    });

    confirmQuitBtn.addEventListener('click', () => {
        quitConfirmModal.classList.add('hidden');
        quitGame();
    });

    cancelQuitBtn.addEventListener('click', () => {
        quitConfirmModal.classList.add('hidden');
        pauseMenuModal.classList.remove('hidden');
        updateVisualState();
    });

    homeBtn.addEventListener('click', quitGame);

    releaseNotesBtn.addEventListener('click', () => {
        pauseMenuModal.classList.add('hidden');
        releaseNotesModal.classList.remove('hidden');
        updateVisualState();
    });

    closeNotesBtn.addEventListener('click', () => {
        releaseNotesModal.classList.add('hidden');
        pauseMenuModal.classList.remove('hidden');
        updateVisualState();
    });

    // Welcome Modal Acknowledgement
    if (welcomeAckBtn) {
        welcomeAckBtn.addEventListener('click', () => {
            welcomeModal.classList.add('hidden');

            if (gameState === 'GAMEOVER') {
                gameOverShopBtn.classList.remove('hidden');
                const isGlobalHighScore = window.Leaderboard && window.Leaderboard.qualifiesForLeaderboard(score, gameMode);
                if (isGlobalHighScore) {
                    submitScoreModal.classList.remove('hidden');
                    setTimeout(() => playerNameInput.focus(), 100);
                } else {
                    showGameOverOverlay();
                }
            }
            updateVisualState();
        });
    }

    // Shop Listeners
    if (shopBtn) {
        shopBtn.addEventListener('click', () => Shop.open());
    }

    gameOverShopBtn.addEventListener('click', () => {
        gameOverShopDot.classList.add('hidden');
        Shop.open();
    });

    if (closeShopBtn) {
        closeShopBtn.addEventListener('click', () => Shop.close());
    }

    // Leaderboard Listeners
    if (openLeaderboardBtn) {
        openLeaderboardBtn.addEventListener('click', () => {
            leaderboardModal.classList.remove('hidden');
            startScreen.classList.add('hidden');
            leaderboardShareBtn.classList.add('hidden');
            updateVisualState();
            Leaderboard.fetchLeaderboard({ mode: gameMode });
        });
    }

    ['tower', 'classic'].forEach(mode => {
        const tab = document.getElementById(`lb-mode-${mode}`);
        if (tab) tab.addEventListener('click', () => Leaderboard.fetchLeaderboard({ mode }));
    });

    if (closeLeaderboardBtn) {
        closeLeaderboardBtn.addEventListener('click', () => {
            leaderboardModal.classList.add('hidden');

            if (gameState === 'GAMEOVER') {
                showGameOverOverlay();
            } else {
                startScreen.classList.remove('hidden');
            }
            updateVisualState();
        });
    }

    // Settings Listeners
    settingsBtn.addEventListener('click', openSettings);
    closeSettingsBtn.addEventListener('click', saveSettings);
    slideSpeedInput.addEventListener('input', updateSettingsUI);
    dropSpeedInput.addEventListener('input', updateSettingsUI);
    bounceInput.addEventListener('input', updateSettingsUI);

    Object.keys(diffBtns).forEach(key => {
        diffBtns[key].addEventListener('click', () => {
            applyDifficulty(key, { overwriteSliders: true });
            updateSettingsUI();
        });
    });

    Object.keys(modeBtns).forEach(key => {
        if (!modeBtns[key]) return;
        modeBtns[key].addEventListener('click', () => {
            applyGameMode(key, { overwriteSliders: true });
            updateSettingsUI();
        });
    });

    Object.keys(guideBtns).forEach(key => {
        if (!guideBtns[key]) return;
        guideBtns[key].addEventListener('click', () => setGuideMode(key));
    });

    // Reset High Score Logic (from Game Over screen)
    resetScoreBtn.addEventListener('click', () => {
        resetScoreModal.classList.remove('hidden');
        updateVisualState();
    });

    confirmResetBtn.addEventListener('click', () => {
        highScore = 0;
        localStorage.setItem(highScoreKey(), 0);
        updateHighScoreDisplay();
        resetScoreModal.classList.add('hidden');
        updateVisualState();
    });

    cancelResetBtn.addEventListener('click', () => {
        resetScoreModal.classList.add('hidden');
        updateVisualState();
    });

    // Hard Reset Logic (from Settings modal)
    if (hardResetBtn) {
        hardResetBtn.addEventListener('click', () => {
            settingsModal.classList.add('hidden');
            hardResetModal.classList.remove('hidden');
            updateVisualState();
        });
    }

    if (confirmHardResetBtn) {
        confirmHardResetBtn.addEventListener('click', () => {
            Object.keys(localStorage).forEach(key => {
                if (key.startsWith('giftStacker')) {
                    localStorage.removeItem(key);
                }
            });
            sessionStorage.clear();
            window.location.reload();
        });
    }

    if (cancelHardResetBtn) {
        cancelHardResetBtn.addEventListener('click', () => {
            hardResetModal.classList.add('hidden');
            settingsModal.classList.remove('hidden');
            updateVisualState();
        });
    }

    // Share Listeners
    if (startShareBtn) {
        startShareBtn.addEventListener('click', () => openShareModal());
    }

    if (leaderboardShareBtn) {
        leaderboardShareBtn.addEventListener('click', () => openShareModal(lastSubmittedScore));
    }

    if (closeShareBtn) {
        closeShareBtn.addEventListener('click', () => {
            shareModal.classList.add('hidden');
            updateVisualState();
        });
    }

    if (copyShareBtn) {
        copyShareBtn.addEventListener('click', () => {
            if (!shareText) return;
            shareText.select();
            shareText.setSelectionRange(0, 99999);

            const fallbackCopy = () => {
                try {
                    document.execCommand('copy');
                    showToast('Copied to clipboard! 📋');
                } catch (err) {
                    console.error('Fallback copy failed:', err);
                    showToast('Select and copy the message manually.');
                }
            };

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(shareText.value)
                    .then(() => showToast('Copied to clipboard! 📋'))
                    .catch(() => fallbackCopy());
            } else {
                fallbackCopy();
            }
        });
    }

    // Sync Sound & Music Toggles (single set of listeners)
    if (pauseSoundEnabledInput) {
        pauseSoundEnabledInput.checked = soundEnabled;
        pauseSoundEnabledInput.addEventListener('change', () => {
            soundEnabled = pauseSoundEnabledInput.checked;
            if (soundEnabledInput) soundEnabledInput.checked = soundEnabled;
            localStorage.setItem('giftStackerSound', soundEnabled);
            if (soundEnabled) Sound.init();
        });
    }

    if (soundEnabledInput) {
        soundEnabledInput.checked = soundEnabled;
        soundEnabledInput.addEventListener('change', () => {
            if (pauseSoundEnabledInput) pauseSoundEnabledInput.checked = soundEnabledInput.checked;
        });
    }

    if (pauseMusicEnabledInput) {
        pauseMusicEnabledInput.checked = musicEnabled;
        pauseMusicEnabledInput.addEventListener('change', () => {
            musicEnabled = pauseMusicEnabledInput.checked;
            if (musicEnabledInput) musicEnabledInput.checked = musicEnabled;
            localStorage.setItem('giftStackerMusic', musicEnabled);
            if (musicEnabled) Music.unlockAndSync();
            else Music.sync();
        });
    }

    if (musicEnabledInput) {
        musicEnabledInput.checked = musicEnabled;
        musicEnabledInput.addEventListener('change', () => {
            musicEnabled = musicEnabledInput.checked;
            if (pauseMusicEnabledInput) pauseMusicEnabledInput.checked = musicEnabled;
            localStorage.setItem('giftStackerMusic', musicEnabled);
            if (musicEnabled) Music.unlockAndSync();
            else Music.sync();
        });
    }

    document.addEventListener('visibilitychange', () => {
        Music.sync();
    });

    // Physics Gravity & Collision Events
    engine.world.gravity.y = BASE_GRAVITY * dropSpeedMult;

    Events.on(engine, 'collisionStart', (event) => {
        event.pairs.forEach((pair) => {
            const bodyA = pair.bodyA;
            const bodyB = pair.bodyB;

            if (!bodyA.isSensor && !bodyB.isSensor) {
                if (bodyA.label === 'box' || bodyB.label === 'box') {
                    const relVx = bodyA.velocity.x - bodyB.velocity.x;
                    const relVy = bodyA.velocity.y - bodyB.velocity.y;
                    const impactSpeed = Math.hypot(relVx, relVy);

                    if (impactSpeed > 1.5) {
                        Sound.playLand(impactSpeed);
                    }

                    if (bodyA.label === 'box') bodyA.isFalling = false;
                    if (bodyB.label === 'box') bodyB.isFalling = false;
                }
            }

            checkScore(bodyA, bodyB);
            checkScore(bodyB, bodyA);
        });
    });

    // Initialize visuals, theme, and difficulty (preserving custom slider values)
    updateHighScoreDisplay();
    if (window.GiftVisuals) {
        window.GiftVisuals.init();
    }
    applyTheme(currentTheme);
    if (savedGameMode === null) {
        // First load since game modes were added: start in Tower with its own difficulty tuning.
        applyGameMode(gameMode, { overwriteSliders: true });
        localStorage.setItem('giftStackerSlideSpeed', slideSpeedMult);
        localStorage.setItem('giftStackerDropSpeed', dropSpeedMult);
        localStorage.setItem('giftStackerBounce', restitutionVal);
    } else {
        applyGameMode(gameMode, { overwriteSliders: false });
    }

    // Initialize AudioContext & background music on first click
    document.addEventListener('click', () => {
        Sound.init();
        Music.unlockAndSync();
    }, { once: true });

    updateVisualState();
    lastTime = performance.now();
    lastFpsTime = lastTime;
    requestAnimationFrame(update);
}

function handleEscapeKey() {
    if (gameState === 'PLAYING') {
        if (isOpen(releaseNotesModal)) {
            releaseNotesModal.classList.add('hidden');
            pauseMenuModal.classList.remove('hidden');
        } else if (isOpen(quitConfirmModal)) {
            quitConfirmModal.classList.add('hidden');
            pauseMenuModal.classList.remove('hidden');
        } else {
            isPaused = !isPaused;
            if (isPaused) {
                pauseMenuModal.classList.remove('hidden');
            } else {
                physicsAccumulator = 0;
                lastTime = performance.now();
                pauseMenuModal.classList.add('hidden');
            }
            Music.sync();
        }
        updateVisualState();
    } else if (gameState === 'FALLING') {
        gameOver();
    } else if (gameState === 'GAMEOVER') {
        if (isOpen(shopModal)) {
            Shop.close();
        } else if (isOpen(resetScoreModal)) {
            resetScoreModal.classList.add('hidden');
            updateVisualState();
        } else if (isOpen(shareModal)) {
            shareModal.classList.add('hidden');
            updateVisualState();
        } else if (isOpen(leaderboardModal)) {
            closeLeaderboardBtn.click();
        } else if (isOpen(submitScoreModal)) {
            skipSubmitBtn.click();
        } else if (isOpen(welcomeModal)) {
            if (welcomeAckBtn) welcomeAckBtn.click();
        } else {
            quitGame();
        }
    } else if (gameState === 'START') {
        if (isOpen(hardResetModal)) {
            hardResetModal.classList.add('hidden');
            settingsModal.classList.remove('hidden');
        } else if (isOpen(settingsModal)) {
            settingsModal.classList.add('hidden');
            startScreen.classList.remove('hidden');
        } else if (isOpen(shopModal)) {
            Shop.close();
            return;
        } else if (isOpen(shareModal)) {
            shareModal.classList.add('hidden');
        } else if (isOpen(leaderboardModal)) {
            leaderboardModal.classList.add('hidden');
            startScreen.classList.remove('hidden');
        }
        updateVisualState();
    }
}

function showGameOverOverlay() {
    gameOverScreen.classList.remove('hidden');
    gameOverScreen.style.display = '';
    if (restartBtn) restartBtn.disabled = false;
}

function applyGameMode(mode, { overwriteSliders = true } = {}) {
    gameMode = GAME_MODES.includes(mode) ? mode : 'tower';
    localStorage.setItem('giftStackerMode', gameMode);

    Object.keys(modeBtns).forEach(key => {
        if (modeBtns[key]) {
            modeBtns[key].classList.toggle('active', key === gameMode);
        }
    });

    highScore = loadFloat(highScoreKey(), 0);
    updateHighScoreDisplay();

    applyDifficulty(currentDifficulty, { overwriteSliders });

    // Fetch this mode's Top 10 so its qualifying score is ready by game over
    if (window.Leaderboard) {
        window.Leaderboard.fetchLeaderboard({ mode: gameMode });
    }
}

function applyDifficulty(level, { overwriteSliders = true } = {}) {
    const validLevel = DIFFICULTIES.tower[level] ? level : 'standard';
    currentDifficulty = validLevel;
    const settings = getPreset(gameMode, validLevel);

    if (overwriteSliders) {
        slideSpeedMult = settings.slide;
        dropSpeedMult = settings.drop;
        restitutionVal = settings.bounce;
        setGuideMode(settings.guide);
    } else {
        setGuideMode(guideMode);
    }

    maxLives = settings.lives;

    if (slideSpeedInput) {
        slideSpeedInput.value = slideSpeedMult;
        dropSpeedInput.value = dropSpeedMult;
        bounceInput.value = restitutionVal;
    }

    Object.keys(diffBtns).forEach(key => {
        if (diffBtns[key]) {
            diffBtns[key].classList.toggle('active', key === validLevel);
        }
    });

    localStorage.setItem('giftStackerDifficulty', validLevel);

    maxDropTime = settings.dropTime;
    currentDropTimer = maxDropTime || 0;

    if (timerContainer && maxDropTime === null) {
        timerContainer.classList.add('hidden');
    }
}

function setGuideMode(mode) {
    guideMode = GUIDE_MODES.includes(mode) ? mode : 'midline';
    localStorage.setItem('giftStackerGuide', guideMode);
    Object.keys(guideBtns).forEach(key => {
        if (guideBtns[key]) guideBtns[key].classList.toggle('active', key === guideMode);
    });
}

// Top of the highest settled surface under the held gift's span, for the outline guide.
// Returns null when nothing is under it (the gift would miss).
function getLandingSurfaceY(box) {
    const half = (box.boxWidth || boxSize) / 2;
    const left = box.position.x - half;
    const right = box.position.x + half;
    let top = null;
    Composite.allBodies(engine.world).forEach(body => {
        if (body === box || body.isSensor) return;
        if (body.label === 'box' && body.isFalling) return;
        if (body.label !== 'box' && body.label !== 'platform') return;
        const b = body.bounds;
        if (b.max.x <= left || b.min.x >= right || b.min.y <= box.position.y) return;
        if (top === null || b.min.y < top) top = b.min.y;
    });
    return top;
}

function loseLife() {
    lives--;
    updateLivesUI();

    if (lives > 0) {
        Sound.playMiss();
    }

    if (lives <= 0) {
        beginCollapse();
    }
}

// Let any collapsing stack finish tumbling off-screen before showing Game Over.
function beginCollapse() {
    if (gameState !== 'PLAYING') return;
    gameState = 'FALLING';
    spawnDelayTimer = 0;
    collapseElapsedMs = 0;
    collapseQuietMs = 0;
    Sound.playMiss();

    if (timerContainer) timerContainer.classList.add('hidden');

    // Clear any un-dropped gift waiting in the claw so the view stays on the falling stack
    if (currentBox) {
        if (currentBox.render && currentBox.render.element) {
            currentBox.render.element.remove();
        }
        Composite.remove(engine.world, currentBox);
        currentBox = null;
    }
}

function getOffscreenBottomY() {
    const visibleBottom = (worldHeight / Math.max(0.3, cameraZoom)) - cameraOffsetY;
    return Math.max(worldHeight + 100, visibleBottom + boxSize * 0.6);
}

function updateCollapse(dtMs) {
    collapseElapsedMs += dtMs;

    if (boxes.length === 0) {
        collapseQuietMs += dtMs;
        if (collapseQuietMs >= COLLAPSE_EMPTY_DELAY_MS) {
            gameOver();
        }
        return;
    }

    const platformSurfaceY = worldHeight - 50 - (PLATFORM_HEIGHT / 2);
    const stillFalling = boxes.some(b =>
        b.position.y > platformSurfaceY ||
        b.velocity.y >= COLLAPSE_FALL_VY ||
        b.speed >= COLLAPSE_FALL_SPEED ||
        Math.abs(b.angularVelocity) >= COLLAPSE_FALL_SPIN
    );

    if (stillFalling) {
        collapseQuietMs = 0;
    } else {
        collapseQuietMs += dtMs;
    }

    if (collapseQuietMs >= COLLAPSE_SETTLE_MS || collapseElapsedMs >= COLLAPSE_MAX_MS) {
        gameOver();
    }
}

function updateLivesUI() {
    if (!livesIcons) return;
    livesIcons.innerHTML = '';
    for (let i = 0; i < maxLives; i++) {
        const icon = document.createElement('div');
        icon.className = 'life-icon';
        if (i >= lives) {
            icon.classList.add('lost');
        }
        livesIcons.appendChild(icon);
    }
}

function updateVisualState() {
    checkNotificationDot();

    const isPausedModal = isOpen(pauseMenuModal);
    const isGameOver = isOpen(gameOverScreen);
    const isQuitConfirm = isOpen(quitConfirmModal);
    const isResetConfirm = isOpen(resetScoreModal);
    const isHardReset = isOpen(hardResetModal);
    const isReleaseNotes = isOpen(releaseNotesModal);
    const isLeaderboard = isOpen(leaderboardModal);
    const isSubmitScore = isOpen(submitScoreModal);
    const isShop = isOpen(shopModal);
    const isWelcome = isOpen(welcomeModal);

    const shouldBlur =
        isPausedModal ||
        isGameOver ||
        isQuitConfirm ||
        isResetConfirm ||
        isHardReset ||
        isReleaseNotes ||
        isLeaderboard ||
        isSubmitScore ||
        isShop ||
        isWelcome;

    document.body.classList.toggle('bg-blurred', shouldBlur);

    const isStartScreen = isOpen(startScreen);
    const isSettings = isOpen(settingsModal);
    const isShare = isOpen(shareModal);
    const shouldHideUI = isStartScreen || isSettings || isHardReset || isShop || isLeaderboard || isShare;

    document.body.classList.toggle('ui-hidden', shouldHideUI);
}

function clearPendingGameTimers() {
    spawnDelayTimer = 0;
    collapseElapsedMs = 0;
    collapseQuietMs = 0;
    if (scoreAnimTimeoutId !== null) {
        clearTimeout(scoreAnimTimeoutId);
        scoreAnimTimeoutId = null;
    }
    if (welcomeTimeoutId !== null) {
        clearTimeout(welcomeTimeoutId);
        welcomeTimeoutId = null;
    }
}

function startGame() {
    // Guard against starting while any modal is open
    if (
        isOpen(submitScoreModal) ||
        isOpen(leaderboardModal) ||
        isOpen(shopModal) ||
        isOpen(settingsModal) ||
        isOpen(releaseNotesModal) ||
        isOpen(welcomeModal) ||
        isOpen(hardResetModal) ||
        isOpen(resetScoreModal)
    ) {
        return;
    }

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }

    clearPendingGameTimers();

    gameState = 'PLAYING';
    isPaused = false;
    score = 0;
    scoreElement.innerText = `${score}`;

    // Reset Lives
    lives = maxLives;
    updateLivesUI();
    if (livesContainer) livesContainer.classList.remove('hidden');

    boxes = [];
    currentBox = null;
    sceneElement.innerHTML = '';
    if (window.GiftVisuals) {
        window.GiftVisuals.particles = [];
        window.GiftVisuals.rings = [];
        window.GiftVisuals.popups = [];
    }
    Composite.clear(engine.world);
    Engine.clear(engine);

    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.style.display = '';
    gameOverShopBtn.classList.add('hidden');
    newRecordMsg.classList.add('hidden');

    // Reset Zoom & Camera
    cameraZoom = 1.0;
    cameraOffsetY = 0;
    spawnerY = BASE_SPAWNER_Y;
    physicsAccumulator = 0;
    sceneElement.style.transform = 'scale(1)';

    updateVisualState();
    Sound.init();
    Music.unlockAndSync();

    // Tutorial Toast (Once per session)
    if (!sessionStorage.getItem('giftStackerTutorialShown')) {
        const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        const msg = isTouch ? 'Tap the screen to drop a gift' : 'Click the screen or press [Space] to drop a gift';
        setTimeout(() => showToast(msg), 500);
        sessionStorage.setItem('giftStackerTutorialShown', 'true');
    }

    // Set gravity again in case Engine.clear reset it
    engine.world.gravity.y = BASE_GRAVITY * dropSpeedMult;

    worldWidth = window.innerWidth;
    worldHeight = window.innerHeight;
    boxSize = Math.min(Math.max(worldWidth * 0.15, MIN_BOX_SIZE), 120);
    const preset = getPreset();
    const platformWidth = preset.platformGifts
        ? boxSize * preset.platformGifts
        : Math.min(
            Math.max(worldWidth * preset.widthPct, MIN_PLATFORM_WIDTH),
            boxSize * MAX_PLATFORM_GIFT_WIDTHS
        );

    // Create Platform
    platformHalfWidth = platformWidth / 2;
    platform = Bodies.rectangle(worldWidth / 2, worldHeight - 50, platformWidth, PLATFORM_HEIGHT, {
        isStatic: true,
        label: 'platform',
        restitution: 0,
        friction: 1.0
    });
    Composite.add(engine.world, platform);
    createDomElement(platform, 'platform');

    // Create Ground (invisible sensor below screen)
    ground = Bodies.rectangle(worldWidth / 2, worldHeight + 100, worldWidth * 2, 50, {
        isStatic: true,
        label: 'ground',
        isSensor: true
    });
    Composite.add(engine.world, ground);

    lastTime = performance.now();
    spawnBox();
}

function quitGame() {
    clearPendingGameTimers();

    gameState = 'START';
    isPaused = false;
    boxes = [];
    currentBox = null;
    sceneElement.innerHTML = '';
    if (window.GiftVisuals) {
        window.GiftVisuals.particles = [];
        window.GiftVisuals.rings = [];
        window.GiftVisuals.popups = [];
    }
    Composite.clear(engine.world);
    Engine.clear(engine);

    startScreen.classList.remove('hidden');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.style.display = '';
    pauseMenuModal.classList.add('hidden');
    quitConfirmModal.classList.add('hidden');
    releaseNotesModal.classList.add('hidden');
    resetScoreModal.classList.add('hidden');
    submitScoreModal.classList.add('hidden');
    leaderboardModal.classList.add('hidden');
    welcomeModal.classList.add('hidden');
    if (livesContainer) livesContainer.classList.add('hidden');
    if (timerContainer) timerContainer.classList.add('hidden');

    updateVisualState();
    Music.sync();
}

function spawnBox() {
    spawnerX = worldWidth / 2;

    let currentWidth = boxSize;
    let currentHeight = boxSize;

    if (randomSizes) {
        const variance = getPreset().sizeVariance;

        const widthFactor = 1 + (Math.random() * variance * 2 - variance);
        const heightFactor = 1 + (Math.random() * variance * 2 - variance);
        currentWidth = boxSize * widthFactor;
        currentHeight = boxSize * heightFactor;
    }

    let boxRestitution = restitutionVal;
    if (randomSizes) {
        boxRestitution = Math.random() * restitutionVal;
    }

    currentBox = Bodies.rectangle(spawnerX, spawnerY, currentWidth, currentHeight, {
        isStatic: true,
        label: 'box',
        restitution: boxRestitution,
        friction: 0.85,
        frictionStatic: 1.0,
        frictionAir: 0.012,
        slop: 0.02,
        density: 0.005
    });

    currentBox.hasScored = false;
    currentBox.isFalling = true;
    currentBox.boxWidth = currentWidth;
    currentBox.boxHeight = currentHeight;

    Composite.add(engine.world, currentBox);
    createDomElement(currentBox, 'box');

    if (maxDropTime !== null) {
        currentDropTimer = maxDropTime;
        timerDelay = 0.25;
        if (timerContainer) {
            timerContainer.classList.remove('hidden');
            timerBar.style.width = '100%';
            timerBar.className = '';
        }
    } else if (timerContainer) {
        timerContainer.classList.add('hidden');
    }
}

function dropBox() {
    if (!currentBox) return;

    currentBox.render.element.classList.remove('drop-timer-danger');
    Body.setStatic(currentBox, false);
    Body.setVelocity(currentBox, { x: 0, y: 0 });
    Body.setAngularVelocity(currentBox, 0);
    Sound.playDrop();

    boxes.push(currentBox);
    currentBox = null;
    spawnDelayTimer = 1.0; // Spawn next box after 1 second of active gameplay
}

function createDomElement(body, className) {
    const div = document.createElement('div');
    div.classList.add(className);
    div.id = `body-${body.id}`;

    const bounds = body.bounds;
    const width = bounds.max.x - bounds.min.x;
    const height = bounds.max.y - bounds.min.y;

    div.style.width = `${width}px`;
    div.style.height = `${height}px`;

    if (className === 'box') {
        if (window.GiftVisuals) {
            const paletteIdx = boxPaletteCounter++;
            const patternIdx = Math.floor(Math.random() * 5);
            window.GiftVisuals.decorateBoxElement(div, paletteIdx, patternIdx);
        }
    } else if (className === 'platform') {
        if (window.GiftVisuals) {
            window.GiftVisuals.decoratePlatformElement(div);
        }
    }

    sceneElement.appendChild(div);
    body.render = { element: div };
}

function update() {
    try {
        const now = performance.now();
        const dt = now - lastTime;
        lastTime = now;
        const clampedDt = Math.min(Math.max(dt, 0), 50);

        // FPS Calculation
        frameCount++;
        if (now - lastFpsTime >= 1000) {
            const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
            if (fpsElement) fpsElement.innerText = fps;
            checkPerformance(fps);
            frameCount = 0;
            lastFpsTime = now;
        }

        if (debugMode) {
            updateDebugDisplay();
        }

        if ((gameState === 'PLAYING' || gameState === 'FALLING') && !isPaused) {
            const isPlaying = gameState === 'PLAYING';
            if (isPlaying) {
                updateCamera(clampedDt);
            }

            const timeScale = clampedDt / 16.67;

            // Handle post-drop spawn cooldown (pauses cleanly when game is paused)
            if (isPlaying && spawnDelayTimer > 0) {
                spawnDelayTimer -= clampedDt / 1000;
                if (spawnDelayTimer <= 0) {
                    spawnDelayTimer = 0;
                    if (!currentBox) {
                        spawnBox();
                    }
                }
            }

            // Update Drop Timer
            if (isPlaying && currentBox && currentBox.isStatic && maxDropTime !== null) {
                if (timerDelay > 0) {
                    timerDelay -= clampedDt / 1000;
                    if (timerBar) timerBar.style.width = '100%';
                } else {
                    currentDropTimer = Math.max(0, currentDropTimer - clampedDt / 1000);
                }

                if (timerBar) {
                    const pct = (currentDropTimer / maxDropTime) * 100;
                    timerBar.style.width = `${pct}%`;

                    if (pct < 20) {
                        timerBar.className = 'danger';
                        currentBox.render.element.classList.add('drop-timer-danger');
                    } else if (pct < 50) {
                        timerBar.className = 'warning';
                    } else {
                        timerBar.className = '';
                    }
                }

                if (currentDropTimer <= 0) {
                    dropBox();
                    currentDropTimer = 0;
                }
            }

            // Move Spawner / Current Box
            if (isPlaying && currentBox && currentBox.isStatic) {
                const halfW = (currentBox.boxWidth || boxSize) / 2;
                const { minX, maxX } = getSpawnerBounds(halfW);
                spawnerX += spawnerDirection * (BASE_SPAWNER_SPEED * slideSpeedMult * timeScale);

                if ((spawnerX >= maxX && spawnerDirection > 0) ||
                    (spawnerX <= minX && spawnerDirection < 0)) {
                    spawnerDirection *= -1;
                }

                spawnerX = Math.max(minX, Math.min(maxX, spawnerX));
                Body.setPosition(currentBox, { x: spawnerX, y: spawnerY });
                Body.setVelocity(currentBox, { x: 0, y: 0 });
            }

            // Step Matter.js with a constant 60Hz delta so Verlet physics never bounces wildly on frame jitter
            physicsAccumulator = Math.min(physicsAccumulator + clampedDt, FIXED_PHYSICS_DT * 4);
            while (physicsAccumulator >= FIXED_PHYSICS_DT) {
                Engine.update(engine, FIXED_PHYSICS_DT);
                physicsAccumulator -= FIXED_PHYSICS_DT;
            }

            if (isPlaying && gameMode === 'tower') {
                updateTowerScore(clampedDt);
            }

            // Check fallen boxes (iterate backwards so removal is safe)
            const offscreenBottomY = getOffscreenBottomY();
            for (let i = boxes.length - 1; i >= 0; i--) {
                const box = boxes[i];
                if (!box.hasMissed && box.position.y > worldHeight + 100) {
                    box.hasMissed = true;

                    // Tower keeps its best stack; Classic loses the gift's point
                    if (box.hasScored && gameMode === 'classic') {
                        box.hasScored = false;
                        const oldScore = score;
                        score = Math.max(0, score - 1);
                        animateScoreUI(oldScore, score);
                    }

                    if (gameState === 'PLAYING') {
                        loseLife();
                    }
                }

                // Wait until the box actually clears the visible bottom edge (even when zoomed out)
                if (box.position.y > offscreenBottomY) {
                    if (box.render && box.render.element) {
                        box.render.element.remove();
                    }
                    Composite.remove(engine.world, box);
                    boxes.splice(i, 1);
                }
            }

            if (gameState === 'FALLING') {
                updateCollapse(clampedDt);
            }
        }

        // Sync DOM transforms with physics bodies
        Composite.allBodies(engine.world).forEach(body => {
            if (body.render && body.render.element) {
                const { x, y } = body.position;
                const angle = body.angle;
                const div = body.render.element;
                const w = parseFloat(div.style.width);
                const h = parseFloat(div.style.height);
                div.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) rotate(${angle}rad)`;
            }
        });

        // Apply Camera Transform
        sceneElement.style.transform = `scale(${cameraZoom}) translateY(${cameraOffsetY}px)`;

        // Render themed canvas backdrop, spawner rig & landing VFX
        if (window.GiftVisuals) {
            window.GiftVisuals.render(clampedDt, now, {
                gameState,
                currentBox,
                cameraZoom,
                cameraOffsetY,
                sceneCenterX,
                worldHeight,
                guide: guideMode,
                landingY: guideMode === 'outline' && currentBox && currentBox.isStatic
                    ? getLandingSurfaceY(currentBox) : null,
                altitude: getAltitudeRailState()
            });
        }

        requestAnimationFrame(update);
    } catch (e) {
        console.error('Game Loop Error:', e);
        requestAnimationFrame(update);
    }
}

function gameOver() {
    if (gameState === 'GAMEOVER') return;
    gameState = 'GAMEOVER';
    clearPendingGameTimers();
    Music.sync();

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }

    if (restartBtn) restartBtn.disabled = true;

    if (gameMode === 'classic') {
        // Classic: score is the gifts still above the bottom edge
        const validBoxes = boxes.filter(b => b.hasScored && b.position.y < worldHeight);
        score = validBoxes.length;
    }
    // Tower: score is already the most settled gifts reached (updateTowerScore).

    scoreElement.innerText = `${score}`;
    finalScoreElement.innerText = score;

    const savedTop = loadFloat(highScoreKey(), 0);
    const isGlobalHighScore = Boolean(window.Leaderboard && window.Leaderboard.qualifiesForLeaderboard(score, gameMode));

    if (score > savedTop || isGlobalHighScore) {
        if (score > savedTop) {
            highScore = score;
            localStorage.setItem(highScoreKey(), highScore);
            updateHighScoreDisplay();
            newRecordMsg.classList.remove('hidden');
        }

        if (typeof confetti === 'function') {
            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#d32f2f', '#ffd700', '#ffffff', '#388e3c']
            });
        }

        Sound.playGameOver(true);
    } else {
        highScore = savedTop;
        updateHighScoreDisplay();
        newRecordMsg.classList.add('hidden');
        Sound.playGameOver(false);
    }

    // Accumulate cookies
    if (score > 0) {
        totalScoreBank += score;
        localStorage.setItem('giftStackerTotalBank', totalScoreBank);
    }

    const cookieMsg = document.getElementById('game-over-cookie-msg');
    if (cookieMsg) cookieMsg.innerText = '';

    if (isGlobalHighScore) {
        const savedName = localStorage.getItem('giftStackerPlayerName') || '';
        playerNameInput.value = savedName;

        const submitMsg = document.getElementById('submit-score-msg');
        if (submitMsg) {
            const currencyName = score === 1 ? 'Cookie' : 'Cookies';
            submitMsg.innerHTML = `
                <div>Your Score: <span id="submit-score-val" style="font-weight:900;">${score}</span></div>
                <div style="color: #4caf50; font-weight: bold; margin-top: 5px;">+${score} ${currencyName} earned 🍪</div>`;
        }

        const modalHeader = submitScoreModal.querySelector('h2');
        if (modalHeader) modalHeader.innerText = '🏆 New High Score!';

        playerNameInput.classList.remove('hidden');
        setTimeout(() => {
            if (isOpen(submitScoreModal)) playerNameInput.focus();
        }, 100);
        if (submitScoreBtn) submitScoreBtn.classList.remove('hidden');
        if (skipSubmitBtn) skipSubmitBtn.innerText = 'Skip';

        submitScoreModal.classList.remove('hidden');
        gameOverScreen.classList.add('hidden');
        gameOverScreen.style.display = 'none';
    } else {
        if (score > 0 && cookieMsg) {
            const currencyName = score === 1 ? 'Cookie' : 'Cookies';
            cookieMsg.innerText = `+${score} ${currencyName} earned 🍪`;
        }

        submitScoreModal.classList.add('hidden');
        showGameOverOverlay();
    }

    if (startScreen) startScreen.classList.add('hidden');
    updateVisualState();

    // First-game onboarding bonus
    const hasPlayed = localStorage.getItem('giftStackerHasPlayed');
    if (!hasPlayed) {
        localStorage.setItem('giftStackerHasPlayed', 'true');
        totalScoreBank += 25;
        localStorage.setItem('giftStackerTotalBank', totalScoreBank);

        welcomeTimeoutId = setTimeout(() => {
            welcomeTimeoutId = null;
            if (gameState !== 'GAMEOVER') return;
            gameOverScreen.classList.add('hidden');
            submitScoreModal.classList.add('hidden');
            welcomeModal.classList.remove('hidden');
            updateVisualState();
        }, 500);
    }
}

function updateHighScoreDisplay() {
    if (gameOverHighScoreElement) gameOverHighScoreElement.innerText = `${GAME_MODE_LABELS[gameMode]} High Score: ${highScore}`;
    localStorage.setItem(highScoreKey(), highScore);
}

function updateDebugDisplay() {
    if (!debugStatsElement) return;

    if (gameState !== 'PLAYING') {
        debugStatsElement.classList.add('hidden');
        return;
    }
    debugStatsElement.classList.remove('hidden');

    let targetBox = currentBox;
    let state = 'SPAWNING';

    if (!targetBox && boxes.length > 0) {
        targetBox = boxes[boxes.length - 1];
        state = 'DROPPED';
    }

    if (!targetBox) {
        debugStatsElement.innerText = 'No Box';
        return;
    }

    const restitution = targetBox.restitution.toFixed(2);
    const friction = targetBox.friction.toFixed(2);
    const density = targetBox.density.toFixed(4);
    const velocityY = targetBox.velocity ? targetBox.velocity.y.toFixed(2) : '0.00';
    const isStatic = targetBox.isStatic ? 'YES' : 'NO';

    debugStatsElement.innerText =
        `State: ${state}\nBounce: ${restitution}\nFriction: ${friction}\nDensity: ${density}\nVel Y: ${velocityY}\nStatic: ${isStatic}`;
}

function openSettings() {
    settingsModal.classList.remove('hidden');
    startScreen.classList.add('hidden');
    updateVisualState();
    slideSpeedInput.value = slideSpeedMult;
    dropSpeedInput.value = dropSpeedMult;
    randomSizesInput.checked = randomSizes;
    soundEnabledInput.checked = soundEnabled;
    if (musicEnabledInput) musicEnabledInput.checked = musicEnabled;
    bounceInput.value = restitutionVal;
    updateSettingsUI();
}

function applyTheme(theme) {
    const validTheme = Shop.themes[theme] ? theme : 'standard';
    document.body.setAttribute('data-theme', validTheme);

    if (christmasBg) {
        christmasBg.style.display = 'block';
    }

    if (window.GiftVisuals) {
        window.GiftVisuals.setTheme(validTheme);
        window.GiftVisuals.setAmbientEnabled(true);
    }

    currentTheme = validTheme;
    localStorage.setItem('giftStackerTheme', validTheme);
    Music.setTheme(validTheme);
}

function saveSettings() {
    slideSpeedMult = parseFloat(slideSpeedInput.value);
    dropSpeedMult = parseFloat(dropSpeedInput.value);
    randomSizes = randomSizesInput.checked;
    soundEnabled = soundEnabledInput.checked;
    musicEnabled = musicEnabledInput ? musicEnabledInput.checked : musicEnabled;
    restitutionVal = parseFloat(bounceInput.value);

    localStorage.setItem('giftStackerSlideSpeed', slideSpeedMult);
    localStorage.setItem('giftStackerDropSpeed', dropSpeedMult);
    localStorage.setItem('giftStackerRandomSizes', randomSizes);
    localStorage.setItem('giftStackerSound', soundEnabled);
    localStorage.setItem('giftStackerMusic', musicEnabled);
    localStorage.setItem('giftStackerTheme', currentTheme);
    localStorage.setItem('giftStackerBounce', restitutionVal);

    if (pauseSoundEnabledInput) {
        pauseSoundEnabledInput.checked = soundEnabled;
    }
    if (pauseMusicEnabledInput) {
        pauseMusicEnabledInput.checked = musicEnabled;
    }

    if (soundEnabled) Sound.init();
    if (musicEnabled) Music.unlockAndSync();
    else Music.sync();

    settingsModal.classList.add('hidden');
    startScreen.classList.remove('hidden');
    updateVisualState();
}

function updateSettingsUI() {
    slideSpeedVal.innerText = slideSpeedInput.value + 'x';
    dropSpeedVal.innerText = dropSpeedInput.value + 'x';

    const b = parseFloat(bounceInput.value);
    let text = 'Normal';
    if (b === 0) text = 'None';
    else if (b <= 0.15) text = 'Low';
    else if (b > 0.35) text = 'High';
    bounceVal.innerText = `${text} (${b})`;

    if (modeHint) {
        modeHint.innerText = gameMode === 'tower'
            ? 'A narrow platform and one miss. Score is your tallest stack.'
            : 'A wide platform and several lives. Score is the gifts left standing.';
    }
}

function adjustColor(color, amount) {
    if (!color) return '#000000';
    return '#' + color.replace(/^#/, '').replace(/../g, c =>
        ('0' + Math.min(255, Math.max(0, parseInt(c, 16) + amount)).toString(16)).slice(-2)
    );
}

// Tower: data for the altitude rail beside the stack (drawn by GiftVisuals).
// highScore only changes at game over, so during a run it is the best to beat.
function getAltitudeRailState() {
    if (gameMode !== 'tower' || !platform || (gameState !== 'PLAYING' && gameState !== 'FALLING' && gameState !== 'GAMEOVER')) return null;
    const board = window.Leaderboard && window.Leaderboard.topScores;
    return {
        surfaceY: worldHeight - 50 - (PLATFORM_HEIGHT / 2),
        unit: boxSize,
        platformHalfWidth,
        score,
        best: highScore,
        flags: (board && board.tower) || []
    };
}

function updateCamera(dt) {
    let highestY = worldHeight - 50;

    const stackedBoxes = boxes.filter(b => !b.isStatic && b.hasScored);
    if (stackedBoxes.length > 0) {
        const topBox = stackedBoxes.reduce((min, b) => (b.position.y < min.position.y ? b : min), stackedBoxes[0]);
        const halfH = (topBox.boxHeight || boxSize) / 2;
        highestY = topBox.position.y - halfH;
    }

    const targetSpawnerY = Math.min(BASE_SPAWNER_Y, highestY - MIN_SPAWN_GAP);
    const lerpSpeed = 1 - Math.pow(1 - 0.05, dt / 16.67);
    spawnerY = spawnerY + (targetSpawnerY - spawnerY) * lerpSpeed;

    const visibleTop = spawnerY - 150;
    const visibleBottom = worldHeight - 20;
    const requiredHeight = visibleBottom - visibleTop;
    const availableHeight = worldHeight;

    let targetZoom = Math.max(0.3, Math.min(1.0, availableHeight / requiredHeight));

    // Begin zooming out smoothly as soon as the spawner would otherwise creep into the top HUD
    const platformSurfaceY = worldHeight - 50 - (PLATFORM_HEIGHT / 2);
    const currentStackHeight = platformSurfaceY - highestY;
    const thresh = boxSize * 2.5;

    if (currentStackHeight < thresh) {
        targetZoom = 1.0;
    }

    cameraZoom = cameraZoom + (targetZoom - cameraZoom) * lerpSpeed;

    const midWorld = (visibleTop + visibleBottom) / 2;
    const midScreen = worldHeight / 2;
    const targetOffset = (midScreen / cameraZoom) - midWorld;

    cameraOffsetY = cameraOffsetY + (targetOffset - cameraOffsetY) * lerpSpeed;

    if (cameraZoom > 0.99 && currentStackHeight < thresh) {
        const decay = Math.pow(0.9, dt / 16.67);
        cameraOffsetY *= decay;
        if (Math.abs(cameraOffsetY) < 1) cameraOffsetY = 0;
    }
}

// Drop alignment thresholds (fraction of box width, with small pixel floors so a moving
// spawner never skips over the dead-center window between frames on narrow screens).
const EXCELLENT_ALIGN_RATIO = 0.035;
const EXCELLENT_MIN_PX = 3;
const NICE_ALIGN_RATIO = 0.08;
const NICE_MIN_PX = 6;

function evaluateDropQuality(body, otherBody) {
    const canGrade = otherBody.label === 'box' || (gameMode === 'tower' && otherBody.label === 'platform');
    if (!canGrade) return 'normal';
    const w = body.boxWidth || boxSize;
    const offset = Math.abs(body.position.x - otherBody.position.x);
    const excellentTol = Math.max(EXCELLENT_MIN_PX, w * EXCELLENT_ALIGN_RATIO);
    if (offset <= excellentTol) return 'excellent';
    const niceTol = Math.max(NICE_MIN_PX, w * NICE_ALIGN_RATIO);
    if (offset <= niceTol) return 'nice';
    return 'normal';
}

function checkScore(body, otherBody) {
    if (gameState !== 'PLAYING') return;
    if (body.label === 'box' && !body.hasScored && !body.isStatic) {
        if (otherBody.label === 'platform' || otherBody.label === 'box') {
            body.hasScored = true;
            body.dropQuality = evaluateDropQuality(body, otherBody);

            if (gameMode === 'tower') {
                // Tower scores a gift once it settles (see updateTowerScore), so a gift
                // that lands and slides straight off never counts.
                if (window.GiftVisuals) window.GiftVisuals.triggerBoxLandAnim(body);
                return;
            }

            const newScore = boxes.filter(b => b.hasScored).length;

            if (newScore > score) {
                const oldScore = score;
                score = newScore;
                animateScoreUI(oldScore, score);
                Sound.playScore(body.dropQuality);

                if (window.GiftVisuals) {
                    window.GiftVisuals.triggerBoxLandAnim(body);
                    celebrateScoredBox(body);
                }
            }
        }
    }
}

function celebrateScoredBox(body) {
    if (!window.GiftVisuals) return;
    const halfH = (body.boxHeight || boxSize) / 2;
    const quality = body.dropQuality || 'normal';
    const label = quality === 'excellent'
        ? 'EXCELLENT! +1'
        : (quality === 'nice' ? 'NICE! +1' : '+1');
    window.GiftVisuals.spawnLandingJuice(body.position.x, body.position.y + halfH * 0.85, {
        quality,
        isPerfect: quality !== 'normal',
        label
    });
}

// Tower: a landed gift is "settled" once it has stayed nearly still for TOWER_SETTLE_MS.
// The score is the most settled gifts on the stack at any one time, so gifts knocked
// off later never lower it.
const TOWER_SETTLE_MS = 250;
const TOWER_SETTLE_SPEED = 0.35;
const TOWER_SETTLE_SPIN = 0.02;

function updateTowerScore(dtMs) {
    let newlySettled = null;

    boxes.forEach(box => {
        if (!box.hasScored || box.isSettled || box.isStatic) return;
        const still = box.speed < TOWER_SETTLE_SPEED && Math.abs(box.angularVelocity) < TOWER_SETTLE_SPIN;
        box.stillMs = still ? (box.stillMs || 0) + dtMs : 0;
        if (box.stillMs >= TOWER_SETTLE_MS) {
            box.isSettled = true;
            newlySettled = box;
        }
    });

    if (!newlySettled) return;

    const settledOnStack = boxes.filter(b => b.isSettled && b.position.y < worldHeight).length;
    if (settledOnStack > score) {
        const oldScore = score;
        score = settledOnStack;
        animateScoreUI(oldScore, score);
        Sound.playScore(newlySettled.dropQuality);
        celebrateScoredBox(newlySettled);
    }
}

function animateScoreUI(oldVal, newVal) {
    if (!scoreElement) return;

    if (scoreAnimTimeoutId !== null) {
        clearTimeout(scoreAnimTimeoutId);
    }

    const isUp = newVal > oldVal;
    scoreElement.innerHTML = '';

    const oldSpan = document.createElement('span');
    oldSpan.textContent = oldVal;
    oldSpan.className = isUp ? 'score-digit slide-out' : 'score-digit slide-out-down';

    const newSpan = document.createElement('span');
    newSpan.textContent = newVal;
    newSpan.className = isUp ? 'score-digit slide-in' : 'score-digit slide-in-down';

    scoreElement.appendChild(oldSpan);
    scoreElement.appendChild(newSpan);

    scoreAnimTimeoutId = setTimeout(() => {
        scoreAnimTimeoutId = null;
        if (scoreElement) scoreElement.innerText = `${newVal}`;
    }, 500);
}

function checkPerformance(fps) {
    if (!perfCheckActive) return;
    if (!window.GiftVisuals || !window.GiftVisuals.ambientEnabled) return;

    if (fps < 30) {
        lowFpsStreak++;
    } else {
        lowFpsStreak = 0;
    }

    if (lowFpsStreak >= 3) {
        window.GiftVisuals.setAmbientEnabled(false);
        showToast('Low performance detected. Ambient effects reduced.');
        perfCheckActive = false;
    }
}

function showToast(msg) {
    if (!toastElement) return;

    if (toastFadeTimeoutId !== null) clearTimeout(toastFadeTimeoutId);
    if (toastHideTimeoutId !== null) clearTimeout(toastHideTimeoutId);

    toastElement.innerText = msg;
    toastElement.classList.remove('hidden');
    // Force reflow so rapid repeated toasts re-trigger fade-in smoothly
    void toastElement.offsetWidth;
    toastElement.classList.add('show');

    toastFadeTimeoutId = setTimeout(() => {
        toastFadeTimeoutId = null;
        toastElement.classList.remove('show');
        toastHideTimeoutId = setTimeout(() => {
            toastHideTimeoutId = null;
            toastElement.classList.add('hidden');
        }, 2100);
    }, 4500);
}

function checkNotificationDot() {
    const dot = document.getElementById('christmas-dot');
    if (!dot) return;

    const hasChristmas = Boolean(unlockedThemes && unlockedThemes.christmas);
    const hasPlayed = localStorage.getItem('giftStackerHasPlayed') === 'true';

    if (!hasChristmas && hasPlayed) {
        dot.classList.remove('hidden');
    } else {
        dot.classList.add('hidden');
    }
}

function openShareModal(scoreVal = 0) {
    shareModal.classList.remove('hidden');
    updateVisualState();

    const appUrl = window.location.href;
    let msg = `How many gifts can YOU stack? 🎁\nPlay Gift Stacker & find out! ${appUrl}`;

    if (scoreVal > 0) {
        msg = `I just stacked ${scoreVal} gifts! How many can YOU stack? 🎁\nPlay Gift Stacker & find out! ${appUrl}`;
    }

    if (shareText) {
        shareText.value = msg;
    }
}

// EASTER EGG: v0.6.7 "Six Seven" Animation
(function () {
    const versionText = document.getElementById('version-text');
    if (!versionText) return;

    versionText.style.cursor = 'pointer';
    versionText.addEventListener('click', () => {
        if (versionText.dataset.playing === 'true') return;
        versionText.dataset.playing = 'true';
        Sound.init();

        const playSequence = () => {
            versionText.classList.remove('six-seven-anim');
            void versionText.offsetWidth;
            versionText.classList.add('six-seven-anim');

            const uiLayer = document.getElementById('ui-layer');

            // Step 1: "6" (Red)
            Sound.playTone(880, 'square', 0.1, 0.2);
            const six = document.createElement('div');
            six.className = 'floating-number fn-6';
            six.innerText = '6';
            if (uiLayer) uiLayer.appendChild(six);
            setTimeout(() => six.remove(), 1000);

            // Step 2: "7" (Green)
            setTimeout(() => {
                Sound.playTone(830.6, 'square', 0.1, 0.2);
                const seven = document.createElement('div');
                seven.className = 'floating-number fn-7';
                seven.innerText = '7';
                seven.style.right = '50px';
                if (uiLayer) uiLayer.appendChild(seven);
                setTimeout(() => seven.remove(), 1000);
            }, 400);

            // Step 3: "!" (Blue)
            setTimeout(() => {
                Sound.playTone(880, 'square', 0.1, 0.4);
                const excl = document.createElement('div');
                excl.className = 'floating-number fn-excl';
                excl.innerText = '!';
                excl.style.right = '70px';
                if (uiLayer) uiLayer.appendChild(excl);
                setTimeout(() => excl.remove(), 1000);
            }, 800);
        };

        playSequence();
        setTimeout(playSequence, 1400);
        setTimeout(() => {
            versionText.dataset.playing = 'false';
        }, 2600);
    });
})();

init();
