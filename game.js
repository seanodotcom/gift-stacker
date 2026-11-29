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
    underwater: false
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

// Difficulty Presets
const DIFFICULTIES = {
    easy: { slide: 0.5, drop: 0.8, bounce: 0, lives: 5, widthPct: 0.58, dropTime: null },
    standard: { slide: 1.0, drop: 1.0, bounce: 0.0, lives: 3, widthPct: 0.48, dropTime: 11 },
    hard: { slide: 1.5, drop: 1.4, bounce: 0.12, lives: 1, widthPct: 0.42, dropTime: 7 }
};

// Game State
let engine;
let lastTime = 0;
let boxes = [];
let currentBox = null;
let platform = null;
let ground = null;
let gameState = 'START';
let score = 0;
let highScore = loadFloat('giftStackerHighScore', 0);
let totalScoreBank = loadInt('giftStackerTotalBank', 0);
let unlockedThemes = loadUnlockedThemes();

let isPaused = false;
let spawnerX = 0;
let spawnerDirection = 1;
const BASE_SPAWNER_SPEED = 6.25;
const BASE_GRAVITY = 1.4;

const savedDifficulty = localStorage.getItem('giftStackerDifficulty');
let currentDifficulty = DIFFICULTIES[savedDifficulty] ? savedDifficulty : 'standard';
const defaultPreset = DIFFICULTIES[currentDifficulty];

let slideSpeedMult = loadFloat('giftStackerSlideSpeed', defaultPreset.slide);
let dropSpeedMult = loadFloat('giftStackerDropSpeed', defaultPreset.drop);
let restitutionVal = loadFloat('giftStackerBounce', defaultPreset.bounce);
let randomSizes = localStorage.getItem('giftStackerRandomSizes') !== 'false'; // Default true
let soundEnabled = localStorage.getItem('giftStackerSound') !== 'false'; // Default true
let currentTheme = localStorage.getItem('giftStackerTheme') || 'standard';

// Lives & Arena Dimensions
let lives = defaultPreset.lives;
let maxLives = defaultPreset.lives;
let platformWidthPct = defaultPreset.widthPct;
let boxSize = 60;
let platformWidth = 500;
const PLATFORM_HEIGHT = 20;
let worldWidth = window.innerWidth;
let worldHeight = window.innerHeight;

// Timers & Async Handles
let maxDropTime = defaultPreset.dropTime; // Seconds, null if disabled
let currentDropTimer = maxDropTime || 0;
let timerDelay = 0; // Delay before timer starts dropping (for visual fill)
let spawnDelayTimer = 0; // Frame-driven spawn cooldown after dropping
let scoreAnimTimeoutId = null;
let toastFadeTimeoutId = null;
let toastHideTimeoutId = null;
let welcomeTimeoutId = null;

// Zoom / Camera State
let spawnerY = 100;
let cameraZoom = 1.0;
let cameraOffsetY = 0;
const MIN_SPAWN_GAP = 300; // Minimum gap between highest box and spawner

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
    playWhoosh: function () {
        if (!soundEnabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
    },
    playLand: function () {
        if (!soundEnabled) return;
        const nowMs = performance.now();
        if (nowMs - this.lastLandTime < 100) return; // Debounce rapid wobble collisions
        this.lastLandTime = nowMs;

        this.playTone(80, 'sine', 0.1, 0.2);
        setTimeout(() => {
            this.playTone(60, 'sine', 0.1, 0.2);
        }, 80);
    },
    playDrop: function () {
        this.playWhoosh();
    },
    playScore: function () {
        if (!soundEnabled) return;
        // Happy chime (Two-tone perfect 5th)
        this.playTone(523.25, 'sine', 0.15, 0.1); // C5
        setTimeout(() => this.playTone(783.99, 'sine', 0.2, 0.1), 100); // G5
    },
    playGameOver: function (isHighScore) {
        if (!soundEnabled) return;

        if (isHighScore) {
            // Ta-daa! Major Arpeggio
            this.playTone(523.25, 'triangle', 0.2, 0.2); // C5
            setTimeout(() => this.playTone(659.25, 'triangle', 0.2, 0.2), 150); // E5
            setTimeout(() => this.playTone(783.99, 'triangle', 0.2, 0.2), 300); // G5
            setTimeout(() => this.playTone(1046.50, 'triangle', 0.6, 0.3), 450); // C6
        } else {
            // Pleasant Conclusion (Descending)
            this.playTone(392.00, 'sine', 0.4, 0.1); // G4
            setTimeout(() => this.playTone(329.63, 'sine', 0.5, 0.1), 200); // E4
            setTimeout(() => this.playTone(261.63, 'sine', 0.8, 0.1), 400); // C4
        }
    }
};

// DOM Elements
const menuBtn = document.getElementById('menu-btn');
const pauseMenuModal = document.getElementById('pause-menu-modal');
const pauseSoundEnabledInput = document.getElementById('pause-sound-enabled');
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
const shopModal = document.getElementById('shop-modal');
const closeShopBtn = document.getElementById('close-shop-btn');
const shopBankDisplay = document.getElementById('shop-bank-display');
const shopItemsContainer = document.getElementById('shop-items-container');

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
const bounceInput = document.getElementById('bounce');
const bounceVal = document.getElementById('bounce-val');
const livesContainer = document.getElementById('lives-container');
const livesIcons = document.getElementById('lives-icons');
const diffBtns = {
    easy: document.getElementById('diff-easy'),
    standard: document.getElementById('diff-standard'),
    hard: document.getElementById('diff-hard')
};
const resetScoreBtn = document.getElementById('reset-score-btn');
const christmasBg = document.getElementById('christmas-bg');

// Core UI Elements
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const sceneElement = document.getElementById('scene');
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
        standard: { name: 'Standard', price: 0, desc: 'Classic Blue' },
        christmas: { name: 'Christmas', price: 25, desc: 'Festive Holiday' },
        neon: { name: 'Neon City', price: 100, desc: 'Cyberpunk Vibes' },
        underwater: { name: 'Underwater', price: 100, desc: 'Deep Sea' }
    },

    open: function () {
        if (!shopModal) return;
        shopModal.classList.remove('hidden');
        startScreen.classList.add('hidden');
        this.updateUI();
        updateVisualState();
    },

    updateUI: function () {
        if (!shopItemsContainer) return;
        shopItemsContainer.innerHTML = '';
        shopBankDisplay.innerText = totalScoreBank;

        Object.keys(this.themes).forEach(key => {
            const theme = this.themes[key];
            const isUnlocked = Boolean(unlockedThemes[key]);
            const isEquipped = currentTheme === key;

            const el = document.createElement('div');
            el.className = `shop-card ${isEquipped ? 'equipped' : ''}`;

            let actionHtml = '';

            if (isEquipped) {
                actionHtml = `<div class="shop-action-row center"><button class="shop-btn disabled" disabled>Equipped</button></div>`;
            } else if (isUnlocked) {
                actionHtml = `<div class="shop-action-row center"><button class="shop-btn equip-btn" onclick="Shop.equip('${key}')">Equip</button></div>`;
            } else {
                const canBuy = totalScoreBank >= theme.price;
                const btnClass = canBuy ? 'buy-btn' : 'disabled';
                actionHtml = `
                    <div class="shop-action-row">
                        <div class="shop-price">🍪 ${theme.price}</div>
                        <button class="shop-btn ${btnClass}" ${canBuy ? '' : 'disabled'} onclick="Shop.buy('${key}')">Buy</button>
                    </div>
                `;
            }

            el.innerHTML = `
                <div class="shop-icon theme-${key}-preview"></div>
                <div class="shop-info">
                    <h3>${theme.name}</h3>
                    <p>${theme.desc}</p>
                    ${actionHtml}
                </div>
            `;
            shopItemsContainer.appendChild(el);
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

// Particle System (Snow, Bubbles, Neon Rain)
class ParticleSystem {
    constructor(container) {
        this.container = container;
        this.particles = [];
        this.active = false;
        this.spawnInterval = null;
        this.rafId = null;
        this.lastTime = 0;
        this.maxParticles = 50;
        this.config = {
            type: 'snow', // snow, bubbles, neon
            symbol: '❄',
            speedMin: 1,
            speedMax: 3,
            sizeMin: 10,
            sizeMax: 25,
            directionY: 1, // 1 = down, -1 = up
            directionX: 0,
            rotation: 0,
            wiggle: true
        };
    }

    configure(cfg) {
        this.config = {
            type: 'snow',
            symbol: '❄',
            speedMin: 1,
            speedMax: 3,
            sizeMin: 10,
            sizeMax: 25,
            directionY: 1,
            directionX: 0,
            rotation: 0,
            wiggle: true,
            ...cfg
        };
        this.clear();
    }

    start() {
        if (this.active) return;
        this.active = true;
        this.lastTime = performance.now();
        this.spawnInterval = setInterval(() => this.spawn(), 200);
        this.rafId = requestAnimationFrame((ts) => this.updateLoop(ts));
    }

    stop() {
        this.active = false;
        if (this.spawnInterval !== null) {
            clearInterval(this.spawnInterval);
            this.spawnInterval = null;
        }
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    clear() {
        this.particles.forEach(p => p.element.remove());
        this.particles = [];
    }

    spawn() {
        if (!this.active || this.particles.length >= this.maxParticles) return;

        const p = document.createElement('div');

        let content = this.config.symbol || '';
        if (this.config.type === 'snow') {
            content = Math.random() > 0.5 ? '❅' : '❆';
        } else if (this.config.type === 'bubbles') {
            content = '';
        }

        p.textContent = content;
        p.className = 'snowflake-js';
        if (this.config.type === 'bubbles') p.classList.add('bubble');
        if (this.config.type === 'neon') p.classList.add('neon-rain');

        const size = this.config.sizeMin + Math.random() * (this.config.sizeMax - this.config.sizeMin);
        let x = Math.random() * window.innerWidth;
        const speed = this.config.speedMin + Math.random() * (this.config.speedMax - this.config.speedMin);

        let startY = -40;
        if (this.config.directionY === -1) startY = window.innerHeight + 20;

        if (this.config.directionX !== 0) {
            x = Math.random() * (window.innerWidth + 200) - 100;
        }

        let colorStyle = this.config.type === 'neon' ? '#00e5ff' : 'white';
        let extraStyle = '';
        let dirX = this.config.directionX || 0;
        let rot = this.config.rotation || 0;

        if (this.config.type === 'neon') {
            const neonColors = ['#00fff2', '#ff00ff', '#bc13fe', '#39ff14', '#ffd700'];
            const randColor = neonColors[Math.floor(Math.random() * neonColors.length)];
            colorStyle = randColor;
            extraStyle = `background: linear-gradient(to bottom, transparent, ${randColor}); box-shadow: 0 0 5px ${randColor};`;

            if (Math.random() > 0.5) {
                dirX = -dirX;
                rot = -rot;
            }
        }

        p.style.cssText = `
            font-size: ${size}px;
            opacity: 0.8;
            color: ${colorStyle};
            transform: translate3d(${x}px, ${startY}px, 0) rotate(${rot}deg);
            ${extraStyle}
        `;

        if (this.config.type === 'bubbles') {
            p.style.width = `${size}px`;
            p.style.height = `${size}px`;
        }

        this.container.appendChild(p);

        this.particles.push({
            element: p,
            x: x,
            y: startY,
            phase: Math.random() * Math.PI * 2,
            speed: speed,
            config: this.config,
            directionX: dirX,
            rotation: rot
        });
    }

    updateLoop(now) {
        if (!this.active) return;

        const dt = Math.min(Math.max(now - this.lastTime, 0), 50);
        this.lastTime = now;
        const timeScale = dt / 16.67;

        const width = window.innerWidth;
        const height = window.innerHeight;
        const t = now / 1000;

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.y += p.speed * p.config.directionY * timeScale;

            const dx = p.directionX !== undefined ? p.directionX : (p.config.directionX || 0);
            p.x += (p.speed * 1.5) * dx * timeScale;

            let renderX = p.x;
            if (p.config.wiggle) {
                renderX += Math.sin(t + p.phase) * (p.config.type === 'bubbles' ? 6 : 2);
            }

            const rotation = p.rotation !== undefined ? p.rotation : (p.config.rotation || 0);
            p.element.style.transform = `translate3d(${renderX}px, ${p.y}px, 0) rotate(${rotation}deg)`;

            const offBottom = p.config.directionY === 1 && p.y > height + 40;
            const offTop = p.config.directionY === -1 && p.y < -50;
            const offSides = p.x > width + 120 || p.x < -120;

            if (offBottom || offTop || offSides) {
                p.element.remove();
                this.particles.splice(i, 1);
            }
        }

        this.rafId = requestAnimationFrame((ts) => this.updateLoop(ts));
    }
}

let snowSystem;

function isOpen(el) {
    return Boolean(el && !el.classList.contains('hidden'));
}

function handleInput(e) {
    // Only capture gameplay drops when actively playing
    if (gameState !== 'PLAYING' || isPaused) return;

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
    Sound.init();

    if (currentBox && currentBox.isStatic) {
        dropBox();
    }
}

function handleResize() {
    const newWidth = window.innerWidth;
    const newHeight = window.innerHeight;
    if (newWidth === worldWidth && newHeight === worldHeight) return;

    const deltaX = (newWidth - worldWidth) / 2;
    const deltaY = newHeight - worldHeight;

    if (engine && gameState === 'PLAYING') {
        Composite.allBodies(engine.world).forEach(body => {
            Body.setPosition(body, {
                x: body.position.x + deltaX,
                y: body.position.y + deltaY
            });
        });
        spawnerX = Math.max(boxSize / 2, Math.min(newWidth - boxSize / 2, spawnerX + deltaX));
        spawnerY += deltaY;
    }

    worldWidth = newWidth;
    worldHeight = newHeight;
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
                dropBox();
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

        Leaderboard.submitScore(safeName, score)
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
        }
    });

    resumeBtn.addEventListener('click', () => {
        isPaused = false;
        pauseMenuModal.classList.add('hidden');
        updateVisualState();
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

            setTimeout(() => {
                showToast("Check out the Christmas Theme in the Shop! 🎄");
            }, 300);

            if (gameState === 'GAMEOVER') {
                const isGlobalHighScore = window.Leaderboard && window.Leaderboard.qualifiesForLeaderboard(score);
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

    if (closeShopBtn) {
        closeShopBtn.addEventListener('click', () => {
            shopModal.classList.add('hidden');
            startScreen.classList.remove('hidden');
            updateVisualState();
        });
    }

    // Leaderboard Listeners
    if (openLeaderboardBtn) {
        openLeaderboardBtn.addEventListener('click', () => {
            leaderboardModal.classList.remove('hidden');
            startScreen.classList.add('hidden');
            leaderboardShareBtn.classList.add('hidden');
            updateVisualState();
            Leaderboard.fetchLeaderboard();
        });
    }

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

    // Reset High Score Logic (from Game Over screen)
    resetScoreBtn.addEventListener('click', () => {
        resetScoreModal.classList.remove('hidden');
        updateVisualState();
    });

    confirmResetBtn.addEventListener('click', () => {
        highScore = 0;
        localStorage.setItem('giftStackerHighScore', 0);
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

    // Sync Sound Toggles (single set of listeners)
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
                        Sound.playLand();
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
    snowSystem = new ParticleSystem(christmasBg);
    applyTheme(currentTheme);
    applyDifficulty(currentDifficulty, { overwriteSliders: false });

    // Initialize AudioContext on first click
    document.addEventListener('click', () => Sound.init(), { once: true });

    // Fetch Top 10 so minHighScore is ready
    if (window.Leaderboard) {
        window.Leaderboard.fetchLeaderboard();
    }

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
                pauseMenuModal.classList.add('hidden');
            }
        }
        updateVisualState();
    } else if (gameState === 'GAMEOVER') {
        if (isOpen(resetScoreModal)) {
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
            shopModal.classList.add('hidden');
            startScreen.classList.remove('hidden');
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

function applyDifficulty(level, { overwriteSliders = true } = {}) {
    const validLevel = DIFFICULTIES[level] ? level : 'standard';
    currentDifficulty = validLevel;
    const settings = DIFFICULTIES[validLevel];

    if (overwriteSliders) {
        slideSpeedMult = settings.slide;
        dropSpeedMult = settings.drop;
        restitutionVal = settings.bounce;
    }

    maxLives = settings.lives;
    platformWidthPct = settings.widthPct;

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

function loseLife() {
    lives--;
    updateLivesUI();

    if (lives > 0) {
        Sound.playTone(150, 'sawtooth', 0.3, 0.1);
    }

    if (lives <= 0) {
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
    Composite.clear(engine.world);
    Engine.clear(engine);

    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.style.display = '';
    newRecordMsg.classList.add('hidden');

    // Reset Zoom & Camera
    cameraZoom = 1.0;
    cameraOffsetY = 0;
    spawnerY = 100;
    sceneElement.style.transform = 'scale(1)';

    updateVisualState();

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
    platformWidth = Math.max(worldWidth * platformWidthPct, 200);
    boxSize = Math.min(Math.max(worldWidth * 0.15, 60), 120);

    // Create Platform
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
}

function spawnBox() {
    spawnerX = worldWidth / 2;

    let currentWidth = boxSize;
    let currentHeight = boxSize;

    if (randomSizes) {
        let variance = 0.10;
        if (currentDifficulty === 'easy') variance = 0.05;
        else if (currentDifficulty === 'hard') variance = 0.20;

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
        friction: 0.8,
        frictionStatic: 1.0,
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

    Body.setStatic(currentBox, false);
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
        const colors = ['#d32f2f', '#1976d2', '#388e3c', '#f57c00', '#7b1fa2', '#0097a7'];
        const randomColor = colors[Math.floor(Math.random() * colors.length)];

        const lightColor = adjustColor(randomColor, 80);
        const midColor = adjustColor(randomColor, 20);
        // Use CSS custom properties so theme selectors (e.g. Neon City) can override cleanly
        div.style.setProperty('--box-bg', `linear-gradient(135deg, ${lightColor}, ${midColor})`);
        div.style.setProperty('--box-border', adjustColor(randomColor, -20));

        const ribbonColors = ['ribbon-yellow', 'ribbon-white', 'ribbon-gray', 'ribbon-blue', 'ribbon-green', 'ribbon-purple'];
        const randomRibbon = ribbonColors[Math.floor(Math.random() * ribbonColors.length)];
        div.classList.add(randomRibbon);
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

        if (gameState === 'PLAYING' && !isPaused) {
            updateCamera(clampedDt);

            const timeScale = clampedDt / 16.67;

            // Handle post-drop spawn cooldown (pauses cleanly when game is paused)
            if (spawnDelayTimer > 0) {
                spawnDelayTimer -= clampedDt / 1000;
                if (spawnDelayTimer <= 0) {
                    spawnDelayTimer = 0;
                    if (!currentBox) {
                        spawnBox();
                    }
                }
            }

            // Update Drop Timer
            if (currentBox && currentBox.isStatic && maxDropTime !== null) {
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
            if (currentBox && currentBox.isStatic) {
                const halfW = (currentBox.boxWidth || boxSize) / 2;
                spawnerX += spawnerDirection * (BASE_SPAWNER_SPEED * slideSpeedMult * timeScale);

                if ((spawnerX > worldWidth - halfW && spawnerDirection > 0) ||
                    (spawnerX < halfW && spawnerDirection < 0)) {
                    spawnerDirection *= -1;
                }

                spawnerX = Math.max(halfW, Math.min(worldWidth - halfW, spawnerX));
                Body.setPosition(currentBox, { x: spawnerX, y: spawnerY });
                Body.setVelocity(currentBox, { x: 0, y: 0 });
            }

            Engine.update(engine, clampedDt);

            // Check fallen boxes (iterate backwards so removal is safe)
            for (let i = boxes.length - 1; i >= 0; i--) {
                const box = boxes[i];
                if (box.position.y > worldHeight + 100) {
                    if (box.hasScored) {
                        box.hasScored = false;
                        const oldScore = score;
                        score = Math.max(0, score - 1);
                        animateScoreUI(oldScore, score);
                    }

                    // Clean up fallen box from physics world, DOM, and tracking array
                    if (box.render && box.render.element) {
                        box.render.element.remove();
                    }
                    Composite.remove(engine.world, box);
                    boxes.splice(i, 1);

                    loseLife();
                    if (gameState !== 'PLAYING') break;
                }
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

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }

    if (restartBtn) restartBtn.disabled = true;

    // Recalculate stable score from boxes still above the bottom edge
    const validBoxes = boxes.filter(b => b.hasScored && b.position.y < worldHeight);
    score = validBoxes.length;

    scoreElement.innerText = `${score}`;
    finalScoreElement.innerText = score;

    const savedTop = loadFloat('giftStackerHighScore', 0);
    const isGlobalHighScore = Boolean(window.Leaderboard && window.Leaderboard.qualifiesForLeaderboard(score));

    if (score > savedTop || isGlobalHighScore) {
        if (score > savedTop) {
            highScore = score;
            localStorage.setItem('giftStackerHighScore', highScore);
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
    if (gameOverHighScoreElement) gameOverHighScoreElement.innerText = `High Score: ${highScore}`;
    localStorage.setItem('giftStackerHighScore', highScore);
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
    bounceInput.value = restitutionVal;
    updateSettingsUI();
}

function applyTheme(theme) {
    const validTheme = Shop.themes[theme] ? theme : 'standard';
    document.body.setAttribute('data-theme', validTheme);

    if (!snowSystem) return;

    snowSystem.stop();
    const bgTree = document.getElementById('bg-tree');

    if (validTheme === 'christmas') {
        christmasBg.style.display = 'block';
        if (bgTree) bgTree.style.display = 'block';
        snowSystem.configure({ type: 'snow', directionY: 1, speedMin: 1, speedMax: 3, symbol: null });
        snowSystem.start();
    } else if (validTheme === 'underwater') {
        christmasBg.style.display = 'block';
        if (bgTree) bgTree.style.display = 'none';
        snowSystem.configure({ type: 'bubbles', directionY: -1, speedMin: 1, speedMax: 2, symbol: '' });
        snowSystem.start();
    } else if (validTheme === 'neon') {
        christmasBg.style.display = 'block';
        if (bgTree) bgTree.style.display = 'none';
        snowSystem.configure({
            type: 'neon',
            symbol: '',
            directionY: 1,
            directionX: 0.15,
            speedMin: 6,
            speedMax: 11,
            rotation: -10,
            wiggle: false
        });
        snowSystem.start();
    } else {
        christmasBg.style.display = 'none';
        snowSystem.clear();
    }

    currentTheme = validTheme;
    localStorage.setItem('giftStackerTheme', validTheme);
}

function saveSettings() {
    slideSpeedMult = parseFloat(slideSpeedInput.value);
    dropSpeedMult = parseFloat(dropSpeedInput.value);
    randomSizes = randomSizesInput.checked;
    soundEnabled = soundEnabledInput.checked;
    restitutionVal = parseFloat(bounceInput.value);

    localStorage.setItem('giftStackerSlideSpeed', slideSpeedMult);
    localStorage.setItem('giftStackerDropSpeed', dropSpeedMult);
    localStorage.setItem('giftStackerRandomSizes', randomSizes);
    localStorage.setItem('giftStackerSound', soundEnabled);
    localStorage.setItem('giftStackerTheme', currentTheme);
    localStorage.setItem('giftStackerBounce', restitutionVal);

    if (pauseSoundEnabledInput) {
        pauseSoundEnabledInput.checked = soundEnabled;
    }

    if (soundEnabled) Sound.init();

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
}

function adjustColor(color, amount) {
    if (!color) return '#000000';
    return '#' + color.replace(/^#/, '').replace(/../g, c =>
        ('0' + Math.min(255, Math.max(0, parseInt(c, 16) + amount)).toString(16)).slice(-2)
    );
}

function updateCamera(dt) {
    let highestY = worldHeight - 50;

    const stackedBoxes = boxes.filter(b => !b.isStatic && b.hasScored);
    if (stackedBoxes.length > 0) {
        const topBox = stackedBoxes.reduce((min, b) => (b.position.y < min.position.y ? b : min), stackedBoxes[0]);
        const halfH = (topBox.boxHeight || boxSize) / 2;
        highestY = topBox.position.y - halfH;
    }

    const targetSpawnerY = Math.min(100, highestY - MIN_SPAWN_GAP);
    const lerpSpeed = 1 - Math.pow(1 - 0.05, dt / 16.67);
    spawnerY = spawnerY + (targetSpawnerY - spawnerY) * lerpSpeed;

    const visibleTop = spawnerY - 100;
    const visibleBottom = worldHeight - 20;
    const requiredHeight = visibleBottom - visibleTop;
    const availableHeight = worldHeight;

    let targetZoom = Math.max(0.3, Math.min(1.0, availableHeight / requiredHeight));

    // Delay zoom-out until stack height exceeds ~4 boxes
    const platformSurfaceY = worldHeight - 50 - (PLATFORM_HEIGHT / 2);
    const currentStackHeight = platformSurfaceY - highestY;
    const thresh = boxSize * 4;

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

function checkScore(body, otherBody) {
    if (body.label === 'box' && !body.hasScored && !body.isStatic) {
        if (otherBody.label === 'platform' || otherBody.label === 'box') {
            body.hasScored = true;
            const newScore = boxes.filter(b => b.hasScored).length;

            if (newScore > score) {
                const oldScore = score;
                score = newScore;
                animateScoreUI(oldScore, score);
                Sound.playScore();
            }
        }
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
    if (!snowSystem || !snowSystem.active) return;

    if (fps < 30) {
        lowFpsStreak++;
    } else {
        lowFpsStreak = 0;
    }

    if (lowFpsStreak >= 3) {
        snowSystem.stop();
        if (christmasBg) christmasBg.style.display = 'none';
        showToast('Low performance detected. Snow disabled.');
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
