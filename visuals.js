// Gift Stacker Visuals Engine
// Renders themed illustrated backdrops, ambient weather, spawner crane/rig,
// drop sightlines, and impact juice particles synced to Matter.js world coordinates.
(function () {
    'use strict';

    const THEME_STYLES = {
        standard: 'paper',
        christmas: 'cartoon',
        neon: 'toy',
        underwater: 'paper'
    };

    // Harmonious curated box + ribbon palettes per theme
    const GIFT_PALETTES = {
        standard: [
            { box: '#d95d54', light: '#e87e76', dark: '#b34139', ribbon: '#f6ebd4', ribDark: '#d6c198' },
            { box: '#5b8fb9', light: '#7eb0d9', dark: '#3e6d94', ribbon: '#f6d186', ribDark: '#d4ac5d' },
            { box: '#6fa37b', light: '#92c29d', dark: '#4e7d59', ribbon: '#f4ebd9', ribDark: '#d4c6a3' },
            { box: '#d99b52', light: '#ebb678', dark: '#b37934', ribbon: '#fff6e8', ribDark: '#decbb0' },
            { box: '#8f6d9e', light: '#b191bf', dark: '#6a4b78', ribbon: '#f7df9e', ribDark: '#cfb46b' },
            { box: '#4d9a9b', light: '#72bcbd', dark: '#347475', ribbon: '#fbe9d0', ribDark: '#d8be9e' }
        ],
        christmas: [
            { box: '#ef233c', light: '#ff5c70', dark: '#c1121f', ribbon: '#ffd166', ribDark: '#e0a422' },
            { box: '#2a9d8f', light: '#57c4b6', dark: '#1d7368', ribbon: '#ff595e', ribDark: '#c92a2a' },
            { box: '#f4a261', light: '#ffc08c', dark: '#d47935', ribbon: '#264653', ribDark: '#172d36' },
            { box: '#38b000', light: '#70e000', dark: '#008000', ribbon: '#ffffff', ribDark: '#cdeac0' },
            { box: '#3a86ff', light: '#6ca6ff', dark: '#1d5fd6', ribbon: '#ffd166', ribDark: '#d9a429' },
            { box: '#e63946', light: '#ff6b76', dark: '#a81c27', ribbon: '#f1faee', ribDark: '#c9e4ca' }
        ],
        neon: [
            { box: '#1b1038', light: '#35206b', dark: '#0c061f', ribbon: '#00fff2', ribDark: '#00a8a0', glow: '#00fff2' },
            { box: '#260c38', light: '#4a1b6b', dark: '#14051f', ribbon: '#ff2bd6', ribDark: '#a60088', glow: '#ff2bd6' },
            { box: '#0c2338', light: '#1a496e', dark: '#06121f', ribbon: '#ffe600', ribDark: '#a89600', glow: '#ffe600' },
            { box: '#161b38', light: '#2d3770', dark: '#0a0c1f', ribbon: '#39ff14', ribDark: '#1b9e00', glow: '#39ff14' },
            { box: '#29123b', light: '#4e2470', dark: '#150721', ribbon: '#ff6b35', ribDark: '#b34117', glow: '#ff6b35' },
            { box: '#102438', light: '#1f4970', dark: '#07121f', ribbon: '#a78bfa', ribDark: '#6b47d6', glow: '#a78bfa' }
        ],
        underwater: [
            { box: '#e07a5f', light: '#f09c86', dark: '#b85a42', ribbon: '#f4f1de', ribDark: '#d6d1b6' },
            { box: '#3d9996', light: '#5eb8b5', dark: '#287370', ribbon: '#f2cc8f', ribDark: '#c9a365' },
            { box: '#81b29a', light: '#a3cfba', dark: '#5e8c76', ribbon: '#f4f1de', ribDark: '#d1ccb2' },
            { box: '#706993', light: '#928bb5', dark: '#4f486e', ribbon: '#f2cc8f', ribDark: '#c7a063' },
            { box: '#d98c5f', light: '#edad87', dark: '#b0683e', ribbon: '#eef5db', ribDark: '#c8d6a9' },
            { box: '#4c86a8', light: '#73accf', dark: '#30617e', ribbon: '#f7d683', ribDark: '#cfa953' }
        ]
    };

    const PATTERNS = ['pattern-stripes', 'pattern-dots', 'pattern-stars', 'pattern-gingham', 'pattern-none'];

    // Inline SVG bow template (uses CSS custom properties --g-rib and --g-rib-dark)
    const BOW_SVG = `
        <svg class="box-bow-svg" viewBox="0 0 64 26" aria-hidden="true" focusable="false">
            <g class="bow-group">
                <ellipse class="bow-loop" cx="19" cy="14" rx="13" ry="8" transform="rotate(-18 19 14)" />
                <ellipse class="bow-loop" cx="45" cy="14" rx="13" ry="8" transform="rotate(18 45 14)" />
                <ellipse class="bow-inner" cx="20" cy="15" rx="6.5" ry="3.4" transform="rotate(-18 20 15)" />
                <ellipse class="bow-inner" cx="44" cy="15" rx="6.5" ry="3.4" transform="rotate(18 44 15)" />
                <circle class="bow-knot" cx="32" cy="17" r="6" />
            </g>
        </svg>
    `;

    // Rich illustrated miniature SVG theme thumbnails for the Gift Shop
    const SHOP_PREVIEWS = {
        standard: `
            <svg viewBox="0 0 120 76" preserveAspectRatio="xMidYMid slice" class="shop-preview-svg" aria-hidden="true">
                <defs>
                    <linearGradient id="sp-std-sky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#9ad0e2"/>
                        <stop offset="65%" stop-color="#e7efe8"/>
                        <stop offset="100%" stop-color="#f5ecd9"/>
                    </linearGradient>
                    <filter id="sp-paper-sh" x="-15%" y="-15%" width="130%" height="130%">
                        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#1b3128" flood-opacity="0.18"/>
                    </filter>
                </defs>
                <rect width="120" height="76" fill="url(#sp-std-sky)"/>
                <circle cx="96" cy="20" r="10" fill="#f6d186" filter="url(#sp-paper-sh)"/>
                <g fill="#fffdf7" filter="url(#sp-paper-sh)">
                    <circle cx="24" cy="22" r="7"/><circle cx="33" cy="19" r="9"/><circle cx="42" cy="22" r="7"/>
                </g>
                <path d="M0 54 Q30 42 62 52 T120 48 L120 76 L0 76 Z" fill="#9bc1a8" filter="url(#sp-paper-sh)"/>
                <path d="M0 64 Q40 54 78 62 T120 58 L120 76 L0 76 Z" fill="#6fa37b" filter="url(#sp-paper-sh)"/>
                <g filter="url(#sp-paper-sh)">
                    <rect x="44" y="42" width="32" height="24" rx="2" fill="#d95d54"/>
                    <rect x="42" y="36" width="36" height="8" rx="2" fill="#e87e76"/>
                    <rect x="57" y="36" width="6" height="30" fill="#f6ebd4"/>
                    <ellipse cx="55" cy="34" rx="6" ry="3.5" transform="rotate(-18 55 34)" fill="#f6ebd4"/>
                    <ellipse cx="65" cy="34" rx="6" ry="3.5" transform="rotate(18 65 34)" fill="#f6ebd4"/>
                    <rect x="64" y="44" width="6" height="8" rx="1" transform="rotate(16 64 44)" fill="#fff9ec"/>
                </g>
            </svg>
        `,
        christmas: `
            <svg viewBox="0 0 120 76" preserveAspectRatio="xMidYMid slice" class="shop-preview-svg" aria-hidden="true">
                <defs>
                    <linearGradient id="sp-xmas-sky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#14213d"/>
                        <stop offset="100%" stop-color="#274c77"/>
                    </linearGradient>
                </defs>
                <rect width="120" height="76" fill="url(#sp-xmas-sky)"/>
                <circle cx="96" cy="18" r="9" fill="#fff5cc" stroke="#1e1b2e" stroke-width="2"/>
                <circle cx="24" cy="16" r="1.8" fill="#fff5cc"/><circle cx="58" cy="12" r="1.5" fill="#fff5cc"/>
                <circle cx="76" cy="24" r="1.5" fill="#fff5cc"/><circle cx="40" cy="24" r="1.4" fill="#ffffff"/>
                <path d="M0 58 Q35 48 70 57 T120 53 L120 76 L0 76 Z" fill="#ffffff" stroke="#1e1b2e" stroke-width="2"/>
                <g stroke="#1e1b2e" stroke-width="2" stroke-linejoin="round">
                    <polygon points="22,22 10,44 34,44" fill="#2a9d8f"/>
                    <polygon points="22,34 6,58 38,58" fill="#21867a"/>
                    <circle cx="22" cy="19" r="3.5" fill="#ffd166"/>
                </g>
                <circle cx="18" cy="46" r="2" fill="#ff595e"/><circle cx="26" cy="50" r="2" fill="#ffd166"/>
                <g stroke="#1e1b2e" stroke-width="2.2" stroke-linejoin="round">
                    <rect x="52" y="42" width="32" height="24" rx="3" fill="#ef233c"/>
                    <rect x="50" y="35" width="36" height="9" rx="3" fill="#ff5c70"/>
                    <rect x="65" y="35" width="6" height="31" fill="#ffd166"/>
                    <ellipse cx="62" cy="32" rx="6" ry="3.8" transform="rotate(-18 62 32)" fill="#ffd166"/>
                    <ellipse cx="74" cy="32" rx="6" ry="3.8" transform="rotate(18 74 32)" fill="#ffd166"/>
                    <circle cx="68" cy="34" r="3" fill="#ffd166"/>
                </g>
            </svg>
        `,
        neon: `
            <svg viewBox="0 0 120 76" preserveAspectRatio="xMidYMid slice" class="shop-preview-svg" aria-hidden="true">
                <defs>
                    <linearGradient id="sp-neon-sky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#090418"/>
                        <stop offset="55%" stop-color="#240b42"/>
                        <stop offset="100%" stop-color="#4c0f5c"/>
                    </linearGradient>
                    <linearGradient id="sp-neon-sun" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#ffe600"/>
                        <stop offset="55%" stop-color="#ff4d94"/>
                        <stop offset="100%" stop-color="#9d00ff"/>
                    </linearGradient>
                </defs>
                <rect width="120" height="76" fill="url(#sp-neon-sky)"/>
                <circle cx="60" cy="38" r="20" fill="url(#sp-neon-sun)"/>
                <rect x="38" y="41" width="44" height="2" fill="#240b42"/>
                <rect x="38" y="46" width="44" height="2.6" fill="#240b42"/>
                <rect x="0" y="54" width="120" height="22" fill="#120524"/>
                <g stroke="#00fff2" stroke-opacity="0.45" stroke-width="1">
                    <line x1="0" y1="54" x2="120" y2="54"/><line x1="0" y1="62" x2="120" y2="62"/><line x1="0" y1="71" x2="120" y2="71"/>
                    <line x1="35" y1="54" x2="10" y2="76"/><line x1="60" y1="54" x2="60" y2="76"/><line x1="85" y1="54" x2="110" y2="76"/>
                </g>
                <rect x="4" y="24" width="16" height="30" fill="#0f0821"/>
                <rect x="98" y="20" width="18" height="34" fill="#0f0821"/>
                <rect x="8" y="29" width="3" height="3" fill="#00fff2"/><rect x="13" y="36" width="3" height="3" fill="#ff2bd6"/>
                <rect x="103" y="26" width="3" height="3" fill="#ff2bd6"/><rect x="109" y="34" width="3" height="3" fill="#00fff2"/>
                <g>
                    <rect x="44" y="40" width="32" height="24" rx="4" fill="#1b1038" stroke="#00fff2" stroke-width="1.6"/>
                    <rect x="42" y="34" width="36" height="8" rx="3" fill="#35206b" stroke="#00fff2" stroke-width="1.5"/>
                    <rect x="57" y="34" width="6" height="30" fill="#ff2bd6"/>
                    <ellipse cx="55" cy="31" rx="6" ry="3.5" transform="rotate(-18 55 31)" fill="#ff2bd6"/>
                    <ellipse cx="65" cy="31" rx="6" ry="3.5" transform="rotate(18 65 31)" fill="#ff2bd6"/>
                </g>
            </svg>
        `,
        underwater: `
            <svg viewBox="0 0 120 76" preserveAspectRatio="xMidYMid slice" class="shop-preview-svg" aria-hidden="true">
                <defs>
                    <linearGradient id="sp-sea-bg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#4ca6a8"/>
                        <stop offset="55%" stop-color="#28667a"/>
                        <stop offset="100%" stop-color="#163c52"/>
                    </linearGradient>
                </defs>
                <rect width="120" height="76" fill="url(#sp-sea-bg)"/>
                <polygon points="18,0 38,0 56,64 28,64" fill="rgba(255,255,255,0.16)"/>
                <polygon points="68,0 86,0 102,64 78,64" fill="rgba(255,255,255,0.12)"/>
                <path d="M16 76 Q22 58 14 42" stroke="#2a736c" stroke-width="5" stroke-linecap="round" fill="none"/>
                <path d="M104 76 Q98 56 106 38" stroke="#2a736c" stroke-width="5" stroke-linecap="round" fill="none"/>
                <path d="M0 60 Q32 52 64 59 T120 55 L120 76 L0 76 Z" fill="#1e5266"/>
                <circle cx="28" cy="24" r="3.5" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="1.2"/>
                <circle cx="92" cy="18" r="2.5" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="1.2"/>
                <rect x="44" y="42" width="32" height="23" rx="3" fill="#e07a5f"/>
                <rect x="42" y="36" width="36" height="8" rx="3" fill="#f09c86"/>
                <rect x="57" y="36" width="6" height="29" fill="#f4f1de"/>
                <ellipse cx="55" cy="34" rx="6" ry="3.5" transform="rotate(-18 55 34)" fill="#f4f1de"/>
                <ellipse cx="65" cy="34" rx="6" ry="3.5" transform="rotate(18 65 34)" fill="#f4f1de"/>
                <rect x="64" y="44" width="6" height="8" rx="1" transform="rotate(16 64 44)" fill="#fff9ec"/>
            </svg>
        `
    };

    function drawStar(ctx, cx, cy, spikes, outerR, innerR, fill, stroke, lineWidth = 1.6) {
        ctx.save();
        ctx.beginPath();
        let rot = -Math.PI / 2;
        const step = Math.PI / spikes;
        ctx.moveTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        for (let i = 0; i < spikes; i++) {
            ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
            rot += step;
            ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
            rot += step;
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = lineWidth;
            ctx.lineJoin = 'round';
            ctx.stroke();
        }
        ctx.restore();
    }

    const GiftVisuals = {
        bgCanvas: null,
        bgCtx: null,
        staticBgCanvas: null,
        staticBgCtx: null,
        cachedStaticKey: '',
        fxCanvas: null,
        fxCtx: null,
        width: window.innerWidth,
        height: window.innerHeight,
        dpr: Math.min(window.devicePixelRatio || 1, 1.5),
        theme: 'standard',
        reducedMotion: false,
        ambientEnabled: true,

        // Ambient particles & scenery entities
        ambient: [],
        fish: [],
        buildings: [],
        stars: [],

        // Impact VFX & popups (in Matter.js world coordinates)
        particles: [],
        rings: [],
        popups: [],

        init: function () {
            this.bgCanvas = document.getElementById('bg-canvas');
            this.fxCanvas = document.getElementById('fx-canvas');
            if (this.bgCanvas) this.bgCtx = this.bgCanvas.getContext('2d');
            if (this.fxCanvas) this.fxCtx = this.fxCanvas.getContext('2d');
            this.staticBgCanvas = document.createElement('canvas');
            this.staticBgCtx = this.staticBgCanvas.getContext('2d');

            const motionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
            if (motionQuery) {
                this.reducedMotion = motionQuery.matches;
                const onMotionChange = (e) => { this.reducedMotion = e.matches; };
                if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
                else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
            }

            this.resize();
            this.seedScenery();
            this.seedAmbient();
        },

        resize: function () {
            this.width = window.innerWidth;
            this.height = window.innerHeight;
            this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            this.cachedStaticKey = '';

            [this.bgCanvas, this.fxCanvas].forEach((canvas) => {
                if (!canvas) return;
                canvas.width = Math.round(this.width * this.dpr);
                canvas.height = Math.round(this.height * this.dpr);
                canvas.style.width = `${this.width}px`;
                canvas.style.height = `${this.height}px`;
            });

            if (this.staticBgCanvas) {
                this.staticBgCanvas.width = Math.round(this.width * this.dpr);
                this.staticBgCanvas.height = Math.round(this.height * this.dpr);
            }

            this.seedScenery();
        },

        setTheme: function (theme) {
            this.theme = THEME_STYLES[theme] ? theme : 'standard';
            this.cachedStaticKey = '';
            this.seedAmbient();
            this.particles = [];
            this.rings = [];
            this.popups = [];
            this.restyleBoxes();
        },

        setAmbientEnabled: function (enabled) {
            this.ambientEnabled = Boolean(enabled);
        },

        getStyle: function (theme = this.theme) {
            return THEME_STYLES[theme] || 'paper';
        },

        getPalette: function (index, theme = this.theme) {
            const list = GIFT_PALETTES[theme] || GIFT_PALETTES.standard;
            return list[Math.abs(index) % list.length];
        },

        getShopPreviewSvg: function (key) {
            return SHOP_PREVIEWS[key] || '';
        },

        // Apply curated gift styling to a DOM .box element
        decorateBoxElement: function (div, paletteIndex, patternIndex) {
            const pIdx = Number.isFinite(paletteIndex)
                ? paletteIndex
                : Math.floor(Math.random() * 6);
            const patIdx = Number.isFinite(patternIndex)
                ? patternIndex
                : Math.floor(Math.random() * PATTERNS.length);

            div.dataset.paletteIndex = String(pIdx);
            div.dataset.patternIndex = String(patIdx);

            const patternClass = PATTERNS[patIdx % PATTERNS.length];

            div.innerHTML = `
                <div class="box-visual ${patternClass}">
                    <div class="box-bow">${BOW_SVG}</div>
                    <div class="box-lid">
                        <div class="box-lid-ribbon"></div>
                    </div>
                    <div class="box-body">
                        <div class="box-pattern"></div>
                        <div class="box-ribbon-v"></div>
                        <div class="box-ribbon-h"></div>
                    </div>
                    <div class="box-tag" aria-hidden="true"></div>
                </div>
            `;

            this.applyPaletteVars(div, pIdx);
        },

        applyPaletteVars: function (div, paletteIndex) {
            const pal = this.getPalette(paletteIndex, this.theme);
            div.style.setProperty('--g-box', pal.box);
            div.style.setProperty('--g-light', pal.light);
            div.style.setProperty('--g-dark', pal.dark);
            div.style.setProperty('--g-rib', pal.ribbon);
            div.style.setProperty('--g-rib-dark', pal.ribDark);
            div.style.setProperty('--g-glow', pal.glow || 'transparent');
        },

        restyleBoxes: function () {
            document.querySelectorAll('#scene .box').forEach((div) => {
                const idx = parseInt(div.dataset.paletteIndex || '0', 10);
                this.applyPaletteVars(div, idx);
            });
        },

        // Decorate the platform DOM element so Underwater porthole & Christmas snowcap look crisp
        decoratePlatformElement: function (div) {
            div.innerHTML = `
                <div class="platform-top"></div>
                <div class="platform-pillar">
                    <div class="platform-porthole" aria-hidden="true"></div>
                </div>
            `;
        },

        // Trigger squash-and-stretch on a landed box (deferred to rAF so we never force reflow mid-physics!)
        triggerBoxLandAnim: function (body) {
            if (this.reducedMotion) return;
            const el = body && body.render && body.render.element;
            if (!el) return;
            const visual = el.querySelector('.box-visual');
            if (!visual) return;
            requestAnimationFrame(() => {
                visual.classList.add('is-landed');
            });
        },

        // Spawn themed landing impact particles & floating score popup in world space
        spawnLandingJuice: function (worldX, worldY, { isPerfect = false, label = '+1' } = {}) {
            if (this.reducedMotion) {
                if (label) {
                    this.popups.push({ x: worldX, y: worldY - 12, text: label, isPerfect, life: 1, maxLife: 0.9 });
                }
                return;
            }

            const style = this.getStyle();
            const count = isPerfect ? 18 : 11;

            let colors;
            if (this.theme === 'neon') {
                colors = ['#00fff2', '#ff2bd6', '#ffe600', '#39ff14', '#ffffff'];
            } else if (this.theme === 'christmas') {
                colors = ['#ffd166', '#ffffff', '#ff595e', '#70e000'];
            } else if (this.theme === 'underwater') {
                colors = ['#f4f1de', '#f2cc8f', '#81b29a', '#f09c86'];
            } else {
                colors = ['#f6d186', '#fff6e8', '#e87e76', '#92c29d'];
            }

            for (let i = 0; i < count; i++) {
                const spread = (Math.PI * 1.15) * (i / Math.max(1, count - 1)) - Math.PI * 1.075;
                const angle = spread + (Math.random() - 0.5) * 0.35;
                const speed = (isPerfect ? 3.2 : 2.1) + Math.random() * 2.8;
                this.particles.push({
                    x: worldX + (Math.random() - 0.5) * 28,
                    y: worldY,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 1.2,
                    gravity: style === 'paper' ? 0.08 : 0.14,
                    drag: style === 'paper' ? 0.965 : 0.985,
                    size: style === 'paper' ? 5 + Math.random() * 4.5 : 4 + Math.random() * 4.5,
                    rot: Math.random() * Math.PI * 2,
                    vrot: (Math.random() - 0.5) * 0.24,
                    color: colors[i % colors.length],
                    life: 1,
                    decay: 1.15 + Math.random() * 0.55,
                    kind: style === 'cartoon' ? 'star' : (style === 'toy' ? 'spark' : 'confetti')
                });
            }

            // Impact shock ring
            this.rings.push({
                x: worldX,
                y: worldY,
                radius: 10,
                maxRadius: isPerfect ? 68 : 44,
                life: 1,
                color: this.theme === 'neon'
                    ? (isPerfect ? '#ffe600' : '#00fff2')
                    : (this.theme === 'christmas' ? '#ffd166' : '#ffffff'),
                style
            });

            if (label) {
                this.popups.push({
                    x: worldX,
                    y: worldY - 22,
                    text: label,
                    isPerfect,
                    life: 1,
                    maxLife: isPerfect ? 1.15 : 0.9
                });
            }
        },

        seedScenery: function () {
            // Deterministic-looking stars for Christmas & Neon
            this.stars = [];
            for (let i = 0; i < 42; i++) {
                this.stars.push({
                    x: Math.random(),
                    y: Math.random() * 0.58,
                    r: 1 + Math.random() * 2.2,
                    phase: Math.random() * Math.PI * 2,
                    speed: 1.2 + Math.random() * 2.2
                });
            }

            // Skyline buildings for Neon City
            this.buildings = [];
            let cursor = -10;
            const totalW = Math.max(this.width, 400);
            while (cursor < totalW + 40) {
                const bw = 36 + Math.random() * 48;
                const bh = 90 + Math.random() * 190;
                const accent = Math.random() > 0.5 ? '#00fff2' : '#ff2bd6';
                const cols = Math.max(2, Math.floor((bw - 12) / 14));
                const rows = Math.max(3, Math.floor((bh - 20) / 18));
                const windows = [];
                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        if (Math.random() > 0.42) {
                            windows.push({ r, c, warm: Math.random() > 0.72 });
                        }
                    }
                }
                this.buildings.push({ x: cursor, w: bw, h: bh, accent, windows });
                cursor += bw - 4;
            }

            // Gentle paper-cut fish silhouettes for Underwater
            this.fish = [];
            for (let i = 0; i < 4; i++) {
                const dir = i % 2 === 0 ? 1 : -1;
                this.fish.push({
                    x: Math.random() * this.width,
                    y: this.height * (0.24 + i * 0.14),
                    size: 10 + Math.random() * 8,
                    speed: (14 + Math.random() * 16) * dir,
                    phase: Math.random() * Math.PI * 2
                });
            }
        },

        seedAmbient: function () {
            this.ambient = [];
            const count = this.theme === 'neon' ? 32 : (this.theme === 'standard' ? 18 : 34);
            for (let i = 0; i < count; i++) {
                this.ambient.push({
                    x: Math.random(),
                    y: Math.random(),
                    r: 1.8 + Math.random() * 4.5,
                    speed: 0.25 + Math.random() * 0.65,
                    phase: Math.random() * Math.PI * 2,
                    colorIdx: i % 5
                });
            }
        },

        // Main per-frame render called from game.js update loop
        render: function (dtMs, nowMs, state) {
            const dt = Math.min(Math.max(dtMs, 0), 50) / 1000;
            const t = nowMs / 1000;

            this.updateEntities(dt);
            this.renderBackground(t, state);
            this.renderWorldFX(t, state);
        },

        updateEntities: function (dt) {
            const motionMult = this.reducedMotion ? 0.15 : 1;

            if (this.ambientEnabled) {
                this.ambient.forEach((a) => {
                    if (this.theme === 'underwater') {
                        a.y -= a.speed * dt * 0.14 * motionMult;
                        if (a.y < -0.05) { a.y = 1.05; a.x = Math.random(); }
                    } else if (this.theme === 'neon') {
                        a.y += a.speed * dt * 1.15 * motionMult;
                        a.x += a.speed * dt * 0.12 * motionMult;
                        if (a.y > 1.12 || a.x > 1.12) {
                            a.y = -0.15;
                            a.x = Math.random() * 1.1 - 0.1;
                        }
                    } else if (this.theme === 'christmas') {
                        a.y += a.speed * dt * 0.16 * motionMult;
                        if (a.y > 1.05) { a.y = -0.05; a.x = Math.random(); }
                    } else {
                        // Standard warm daylight paper motes drift gently up & sideways
                        a.y -= a.speed * dt * 0.04 * motionMult;
                        a.x += a.speed * dt * 0.015 * motionMult;
                        if (a.y < -0.05) { a.y = 1.05; a.x = Math.random(); }
                        if (a.x > 1.05) a.x = -0.05;
                    }
                });
            }

            if (this.theme === 'underwater' && !this.reducedMotion) {
                this.fish.forEach((f) => {
                    f.x += f.speed * dt;
                    if (f.speed > 0 && f.x > this.width + 40) f.x = -40;
                    if (f.speed < 0 && f.x < -40) f.x = this.width + 40;
                });
            }

            // Update impact particles
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.vx *= p.drag;
                p.vy = p.vy * p.drag + p.gravity * (dt * 60);
                p.x += p.vx * (dt * 60);
                p.y += p.vy * (dt * 60);
                p.rot += p.vrot * (dt * 60);
                p.life -= p.decay * dt;
                if (p.life <= 0) this.particles.splice(i, 1);
            }

            // Update impact rings
            for (let i = this.rings.length - 1; i >= 0; i--) {
                const ring = this.rings[i];
                ring.life -= dt * 2.6;
                ring.radius = 10 + (1 - Math.max(0, ring.life)) * (ring.maxRadius - 10);
                if (ring.life <= 0) this.rings.splice(i, 1);
            }

            // Update popups
            for (let i = this.popups.length - 1; i >= 0; i--) {
                const pop = this.popups[i];
                pop.y -= 48 * dt;
                pop.life -= dt / pop.maxLife;
                if (pop.life <= 0) this.popups.splice(i, 1);
            }
        },

        // ============ BACKGROUND RENDERERS (Offscreen Static Cache + Live Layer) ============
        ensureStaticBackdrop: function (parallaxY) {
            if (!this.staticBgCanvas || !this.staticBgCtx) return false;
            const qParallax = Math.round(parallaxY / 2) * 2;
            const key = `${this.theme}|${this.width}|${this.height}|${this.dpr}|${qParallax}`;
            if (key === this.cachedStaticKey) return true;

            this.cachedStaticKey = key;
            const sctx = this.staticBgCtx;
            const w = this.width;
            const h = this.height;

            sctx.save();
            sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            sctx.clearRect(0, 0, w, h);

            if (this.theme === 'standard') {
                this.drawStandardStatic(sctx, w, h, qParallax);
            } else if (this.theme === 'christmas') {
                this.drawChristmasStatic(sctx, w, h, qParallax);
            } else if (this.theme === 'neon') {
                this.drawNeonStatic(sctx, w, h, qParallax);
            } else {
                this.drawUnderwaterStatic(sctx, w, h, qParallax);
            }
            sctx.restore();
            return true;
        },

        renderBackground: function (t, state) {
            const ctx = this.bgCtx;
            if (!ctx) return;

            const w = this.width;
            const h = this.height;
            const parallaxY = state ? Math.min(60, Math.max(0, (1 - state.cameraZoom) * 90)) : 0;

            ctx.save();
            ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

            if (this.ensureStaticBackdrop(parallaxY)) {
                ctx.drawImage(this.staticBgCanvas, 0, 0, w, h);
            } else {
                ctx.clearRect(0, 0, w, h);
            }

            if (this.theme === 'standard') {
                this.drawStandardAnimated(ctx, w, h, t, parallaxY);
            } else if (this.theme === 'christmas') {
                this.drawChristmasAnimated(ctx, w, h, t, parallaxY);
            } else if (this.theme === 'neon') {
                this.drawNeonAnimated(ctx, w, h, t, parallaxY);
            } else {
                this.drawUnderwaterAnimated(ctx, w, h, t, parallaxY);
            }

            ctx.restore();
        },

        drawStandardStatic: function (ctx, w, h, parallaxY) {
            const sky = ctx.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, '#8cc8dc');
            sky.addColorStop(0.55, '#dcece5');
            sky.addColorStop(1, '#f4ebd9');
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, w, h);

            const sunX = w * 0.82;
            const sunY = Math.min(h * 0.18, 130) + parallaxY * 0.2;
            ctx.save();
            ctx.fillStyle = 'rgba(246, 209, 134, 0.25)';
            ctx.beginPath(); ctx.arc(sunX, sunY, 64, 0, Math.PI * 2); ctx.fill();
            ctx.shadowColor = 'rgba(72, 54, 30, 0.16)';
            ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
            ctx.fillStyle = '#f6d186';
            ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
            ctx.restore();

            this.drawHill(ctx, w, h, h * 0.72 + parallaxY * 0.35, '#b6d4be', 'paper', 0.4, 24);
            this.drawHill(ctx, w, h, h * 0.80 + parallaxY * 0.55, '#8cb89b', 'paper', 1.7, 22);
            this.drawHill(ctx, w, h, h * 0.88 + parallaxY * 0.75, '#649477', 'paper', 3.1, 18);
        },

        drawStandardAnimated: function (ctx, w, h, t, parallaxY) {
            const cloudDrift = this.reducedMotion ? 0 : (t * 10);
            this.drawPaperCloud(ctx, ((w * 0.15 + cloudDrift) % (w + 180)) - 90, h * 0.18 + parallaxY * 0.25, 1.15);
            this.drawPaperCloud(ctx, ((w * 0.58 + cloudDrift * 0.65) % (w + 180)) - 90, h * 0.28 + parallaxY * 0.18, 0.85);
            this.drawPaperCloud(ctx, ((w * 0.85 + cloudDrift * 0.4) % (w + 180)) - 90, h * 0.12 + parallaxY * 0.12, 0.7);

            if (this.ambientEnabled) {
                ctx.fillStyle = 'rgba(255, 248, 226, 0.52)';
                this.ambient.forEach((a) => {
                    const px = a.x * w + Math.sin(t * 0.9 + a.phase) * 10;
                    const py = a.y * h;
                    ctx.beginPath();
                    ctx.arc(px, py, a.r * 0.6, 0, Math.PI * 2);
                    ctx.fill();
                });
            }
        },

        drawPaperCloud: function (ctx, x, y, s) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(s, s);
            ctx.shadowColor = 'rgba(42, 65, 76, 0.12)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 4;
            ctx.fillStyle = '#fffdf7';
            ctx.beginPath();
            ctx.arc(-22, 6, 17, 0, Math.PI * 2);
            ctx.arc(0, -4, 24, 0, Math.PI * 2);
            ctx.arc(24, 4, 18, 0, Math.PI * 2);
            ctx.arc(6, 10, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },

        drawChristmasStatic: function (ctx, w, h, parallaxY) {
            const sky = ctx.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, '#0f1c38');
            sky.addColorStop(0.55, '#1d3557');
            sky.addColorStop(1, '#2e5984');
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, w, h);

            // Bold Cartoon Moon with ink outline & soft halo
            const moonX = w * 0.82;
            const moonY = Math.min(h * 0.17, 125) + parallaxY * 0.18;
            ctx.save();
            ctx.fillStyle = 'rgba(255, 245, 204, 0.14)';
            ctx.beginPath(); ctx.arc(moonX, moonY, 54, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff5cc';
            ctx.strokeStyle = '#1e1b2e';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(moonX, moonY, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = 'rgba(224, 198, 124, 0.45)';
            ctx.beginPath(); ctx.arc(moonX - 8, moonY - 5, 5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(moonX + 10, moonY + 7, 7, 0, Math.PI * 2); ctx.fill();
            ctx.restore();

            // Distant snowy cartoon hills
            this.drawHill(ctx, w, h, h * 0.76 + parallaxY * 0.4, '#d9ecfa', 'cartoon', 0.5, 24);

            // Cozy glowing cabin nestled into the snowy hill
            if (w > 460) {
                const cabinX = w * 0.85;
                const hillAtCabin = h * 0.76 + parallaxY * 0.4 + Math.sin(cabinX * 0.008 + 0.5) * 24 + Math.cos(cabinX * 0.004 + 0.85) * 12;
                this.drawCartoonCabin(ctx, cabinX, hillAtCabin + 10);
            }

            // Foreground snowdrifts
            this.drawHill(ctx, w, h, h * 0.86 + parallaxY * 0.65, '#ffffff', 'cartoon', 2.2, 18);

            // Graphic Cartoon Pine Trees (cached once!)
            const treeScale = Math.min(1.25, Math.max(0.75, w / 900));
            this.drawCartoonPine(ctx, Math.max(46, w * 0.08), h * 0.88 + parallaxY * 0.65, treeScale * 1.15, 0);
            if (w > 520) {
                this.drawCartoonPine(ctx, w * 0.17, h * 0.90 + parallaxY * 0.65, treeScale * 0.82, 1.1);
                this.drawCartoonPine(ctx, w - Math.max(48, w * 0.09), h * 0.89 + parallaxY * 0.65, treeScale * 1.0, 2.2);
            }
        },

        drawChristmasAnimated: function (ctx, w, h, t) {
            // Twinkling cartoon stars
            this.stars.forEach((st, idx) => {
                const alpha = this.reducedMotion ? 0.8 : (0.45 + 0.55 * Math.sin(t * st.speed + st.phase));
                ctx.fillStyle = `rgba(255, 245, 204, ${alpha.toFixed(2)})`;
                if (idx % 5 === 0) {
                    drawStar(ctx, st.x * w, st.y * h, 4, st.r * 2.2, st.r * 0.8, ctx.fillStyle, null);
                } else {
                    ctx.beginPath();
                    ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
                    ctx.fill();
                }
            });

            // Crisp graphic snowfall
            if (this.ambientEnabled) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
                this.ambient.forEach((a) => {
                    const px = a.x * w + Math.sin(t * 1.2 + a.phase) * 14;
                    const py = a.y * h;
                    ctx.beginPath();
                    ctx.arc(px, py, a.r * 0.82, 0, Math.PI * 2);
                    ctx.fill();
                });
            }
        },

        drawCartoonCabin: function (ctx, x, y) {
            ctx.save();
            ctx.translate(x, y);
            ctx.lineWidth = 2.4;
            ctx.strokeStyle = '#1e1b2e';
            ctx.lineJoin = 'round';
            // Cabin body
            ctx.fillStyle = '#8d5b4c';
            ctx.fillRect(-26, -24, 52, 26);
            ctx.strokeRect(-26, -24, 52, 26);
            // Snowy roof
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(-34, -22); ctx.lineTo(0, -44); ctx.lineTo(34, -22); ctx.closePath();
            ctx.fill(); ctx.stroke();
            // Warm glowing window
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(-10, -16, 12, 11);
            ctx.strokeRect(-10, -16, 12, 11);
            ctx.restore();
        },

        drawCartoonPine: function (ctx, x, baseY, s, t) {
            ctx.save();
            ctx.translate(x, baseY);
            ctx.scale(s, s);
            ctx.strokeStyle = '#1e1b2e';
            ctx.lineWidth = 2.6;
            ctx.lineJoin = 'round';

            // Trunk
            ctx.fillStyle = '#6d4c41';
            ctx.fillRect(-9, -16, 18, 22);
            ctx.strokeRect(-9, -16, 18, 22);

            // 3 Bold graphic tiers
            const tiers = [
                { y: -115, w: 30, h: 42, fill: '#2ec4b6' },
                { y: -85, w: 44, h: 48, fill: '#2a9d8f' },
                { y: -52, w: 56, h: 52, fill: '#21867a' }
            ];
            tiers.forEach((tier) => {
                ctx.fillStyle = tier.fill;
                ctx.beginPath();
                ctx.moveTo(0, tier.y);
                ctx.lineTo(-tier.w, tier.y + tier.h);
                ctx.lineTo(tier.w, tier.y + tier.h);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            });

            // Twinkling ornament dots
            const ornaments = [
                [-12, -82, '#ffd166'], [11, -76, '#ff595e'],
                [-20, -48, '#ff595e'], [6, -54, '#ffffff'], [22, -44, '#ffd166'],
                [-26, -16, '#ffd166'], [-4, -22, '#ff595e'], [24, -14, '#70e000']
            ];
            ornaments.forEach(([ox, oy, col], idx) => {
                ctx.fillStyle = col;
                ctx.globalAlpha = this.reducedMotion ? 0.95 : (0.65 + 0.35 * Math.sin(t * 2.4 + idx * 1.1));
                ctx.beginPath(); ctx.arc(ox, oy, 4.2, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 1.6; ctx.stroke();
            });
            ctx.globalAlpha = 1;

            // Outlined gold star topper
            drawStar(ctx, 0, -122, 5, 11, 5.2, '#ffd166', '#1e1b2e', 2.2);
            ctx.restore();
        },

        drawNeonStatic: function (ctx, w, h, parallaxY) {
            const sky = ctx.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, '#070312');
            sky.addColorStop(0.5, '#1e083b');
            sky.addColorStop(0.76, '#480f5e');
            sky.addColorStop(1, '#120524');
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, w, h);

            const horizonY = h * 0.76 + parallaxY * 0.3;
            const sunR = Math.min(110, Math.max(64, w * 0.12));
            const sunY = horizonY - sunR * 0.35;
            ctx.save();
            const halo = ctx.createRadialGradient(w / 2, sunY, sunR * 0.4, w / 2, sunY, sunR * 2.1);
            halo.addColorStop(0, 'rgba(255, 43, 214, 0.38)');
            halo.addColorStop(0.6, 'rgba(157, 0, 255, 0.14)');
            halo.addColorStop(1, 'rgba(157, 0, 255, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath(); ctx.arc(w / 2, sunY, sunR * 2.1, 0, Math.PI * 2); ctx.fill();

            const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
            sunGrad.addColorStop(0, '#ffe600');
            sunGrad.addColorStop(0.48, '#ff4d94');
            sunGrad.addColorStop(1, '#9d00ff');
            ctx.fillStyle = sunGrad;
            ctx.beginPath(); ctx.arc(w / 2, sunY, sunR, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = '#2e0a4a';
            for (let i = 0; i < 6; i++) {
                const sy = sunY + sunR * 0.08 + i * (sunR * 0.14);
                ctx.fillRect(w / 2 - sunR - 4, sy, sunR * 2 + 8, 2 + i * 1.4);
            }
            ctx.restore();

            ctx.save();
            this.buildings.forEach((b) => {
                const distFromCenter = Math.abs((b.x + b.w / 2) - w / 2);
                const heightScale = distFromCenter < sunR * 1.1 ? 0.45 : 1.0;
                const bh = b.h * heightScale;
                const by = horizonY - bh;

                ctx.fillStyle = '#0d061f';
                ctx.fillRect(b.x, by, b.w, bh + 4);
                ctx.strokeStyle = b.accent;
                ctx.globalAlpha = 0.28;
                ctx.lineWidth = 1.2;
                ctx.strokeRect(b.x + 0.5, by + 0.5, b.w - 1, bh);
                ctx.globalAlpha = 1;

                b.windows.forEach((win) => {
                    const wy = by + 12 + win.r * 18;
                    if (wy > horizonY - 12) return;
                    ctx.fillStyle = win.warm ? 'rgba(255, 230, 0, 0.55)' : (b.accent === '#00fff2' ? 'rgba(0, 255, 242, 0.45)' : 'rgba(255, 43, 214, 0.45)');
                    ctx.fillRect(b.x + 8 + win.c * 14, wy, 6, 8);
                });
            });
            ctx.restore();

            ctx.save();
            const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
            floorGrad.addColorStop(0, '#18052e');
            floorGrad.addColorStop(1, '#090214');
            ctx.fillStyle = floorGrad;
            ctx.fillRect(0, horizonY, w, h - horizonY);

            ctx.shadowColor = '#ff2bd6';
            ctx.shadowBlur = 14;
            ctx.strokeStyle = '#ff2bd6';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(0, horizonY); ctx.lineTo(w, horizonY); ctx.stroke();
            ctx.shadowBlur = 0;

            ctx.strokeStyle = 'rgba(0, 255, 242, 0.3)';
            ctx.lineWidth = 1.1;
            const cols = Math.ceil(w / 70) + 2;
            for (let i = -cols; i <= cols; i++) {
                ctx.beginPath();
                ctx.moveTo(w / 2 + i * 36, horizonY);
                ctx.lineTo(w / 2 + i * 165, h);
                ctx.stroke();
            }
            ctx.restore();
        },

        drawNeonAnimated: function (ctx, w, h, t, parallaxY) {
            const horizonY = h * 0.76 + parallaxY * 0.3;

            this.stars.forEach((st) => {
                const alpha = this.reducedMotion ? 0.55 : (0.25 + 0.5 * Math.sin(t * st.speed + st.phase));
                ctx.fillStyle = `rgba(180, 240, 255, ${alpha.toFixed(2)})`;
                ctx.beginPath(); ctx.arc(st.x * w, st.y * h * 0.72, st.r * 0.75, 0, Math.PI * 2); ctx.fill();
            });

            ctx.strokeStyle = 'rgba(0, 255, 242, 0.3)';
            ctx.lineWidth = 1.1;
            const scrollOffset = this.reducedMotion ? 0 : (t * 0.45) % 1;
            for (let i = 0; i < 8; i++) {
                const frac = Math.pow((i + scrollOffset) / 8, 1.85);
                const gy = horizonY + frac * (h - horizonY);
                ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
            }

            if (this.ambientEnabled) {
                const rainColors = ['#00fff2', '#ff2bd6', '#ffe600', '#39ff14', '#a78bfa'];
                this.ambient.forEach((a) => {
                    const col = rainColors[a.colorIdx % rainColors.length];
                    const px = a.x * w;
                    const py = a.y * h;
                    const len = 36 + a.r * 10;
                    const rg = ctx.createLinearGradient(px, py, px + len * 0.14, py + len);
                    rg.addColorStop(0, 'rgba(0,0,0,0)');
                    rg.addColorStop(1, col);
                    ctx.strokeStyle = rg;
                    ctx.globalAlpha = 0.65;
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(px, py);
                    ctx.lineTo(px + len * 0.14, py + len);
                    ctx.stroke();
                });
                ctx.globalAlpha = 1;
            }
        },

        drawUnderwaterStatic: function (ctx, w, h, parallaxY) {
            const sea = ctx.createLinearGradient(0, 0, 0, h);
            sea.addColorStop(0, '#54b2b5');
            sea.addColorStop(0.45, '#2b7085');
            sea.addColorStop(1, '#15384d');
            ctx.fillStyle = sea;
            ctx.fillRect(0, 0, w, h);

            this.drawHill(ctx, w, h, h * 0.78 + parallaxY * 0.35, '#22596e', 'paper', 0.8, 20);
            this.drawHill(ctx, w, h, h * 0.88 + parallaxY * 0.65, '#194559', 'paper', 2.4, 16);
        },

        drawUnderwaterAnimated: function (ctx, w, h, t, parallaxY) {
            ctx.save();
            for (let i = 0; i < 4; i++) {
                const sway = this.reducedMotion ? 0 : Math.sin(t * 0.55 + i * 1.3) * 18;
                const rx = w * (0.14 + i * 0.24) + sway;
                const rayGrad = ctx.createLinearGradient(rx, 0, rx + 55, h * 0.8);
                rayGrad.addColorStop(0, 'rgba(244, 241, 222, 0.2)');
                rayGrad.addColorStop(1, 'rgba(244, 241, 222, 0)');
                ctx.fillStyle = rayGrad;
                ctx.beginPath();
                ctx.moveTo(rx - 22, 0);
                ctx.lineTo(rx + 28, 0);
                ctx.lineTo(rx + 105, h * 0.82);
                ctx.lineTo(rx + 12, h * 0.82);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();

            ctx.save();
            this.fish.forEach((f) => {
                const bob = this.reducedMotion ? 0 : Math.sin(t * 2 + f.phase) * 5;
                ctx.save();
                ctx.translate(f.x, f.y + bob + parallaxY * 0.2);
                if (f.speed < 0) ctx.scale(-1, 1);
                ctx.fillStyle = 'rgba(244, 241, 222, 0.18)';
                ctx.beginPath();
                ctx.ellipse(0, 0, f.size, f.size * 0.52, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(-f.size * 0.75, 0);
                ctx.lineTo(-f.size * 1.45, -f.size * 0.45);
                ctx.lineTo(-f.size * 1.45, f.size * 0.45);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            });
            ctx.restore();

            this.drawPaperKelp(ctx, 28, h, Math.min(220, h * 0.32), t, '#2f7a72');
            this.drawPaperKelp(ctx, 56, h, Math.min(160, h * 0.24), t + 1.1, '#3d9996');
            this.drawPaperKelp(ctx, w - 34, h, Math.min(200, h * 0.30), t + 2.0, '#2f7a72');
            if (w > 540) {
                this.drawPaperKelp(ctx, w - 66, h, Math.min(140, h * 0.22), t + 0.5, '#3d9996');
            }

            if (this.ambientEnabled) {
                this.ambient.forEach((a) => {
                    const px = a.x * w + Math.sin(t * 1.4 + a.phase) * 10;
                    const py = a.y * h;
                    const r = a.r * 1.5;
                    ctx.save();
                    ctx.strokeStyle = 'rgba(244, 241, 222, 0.55)';
                    ctx.lineWidth = 1.25;
                    ctx.fillStyle = 'rgba(244, 241, 222, 0.08)';
                    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
                    ctx.beginPath(); ctx.arc(px - r * 0.32, py - r * 0.32, r * 0.26, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();
                });
            }
        },

        drawPaperKelp: function (ctx, x, h, len, t, color) {
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
            ctx.shadowBlur = 8;
            ctx.shadowOffsetY = 2;
            ctx.strokeStyle = color;
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            const sway = this.reducedMotion ? 4 : Math.sin(t * 1.4 + x * 0.05) * 14;
            ctx.beginPath();
            ctx.moveTo(x, h + 10);
            ctx.bezierCurveTo(x + sway, h - len * 0.35, x - sway, h - len * 0.7, x + sway * 0.5, h - len);
            ctx.stroke();
            ctx.restore();
        },

        drawHill: function (ctx, w, h, baseY, color, style, seed, amp) {
            ctx.save();
            if (style === 'paper') {
                ctx.shadowColor = 'rgba(18, 36, 30, 0.18)';
                ctx.shadowBlur = 12;
                ctx.shadowOffsetY = -3;
            }
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(0, h + 10);
            for (let x = 0; x <= w + 24; x += 24) {
                const y = baseY + Math.sin(x * 0.008 + seed) * amp + Math.cos(x * 0.004 + seed * 1.7) * (amp * 0.5);
                ctx.lineTo(x, y);
            }
            ctx.lineTo(w + 24, h + 10);
            ctx.closePath();
            ctx.fill();

            if (style === 'cartoon') {
                ctx.strokeStyle = '#1e1b2e';
                ctx.lineWidth = 3;
                ctx.stroke();
            }
            ctx.restore();
        },

        // ============ WORLD-SPACE FX & SPAWNER RIG ============
        renderWorldFX: function (t, state) {
            const ctx = this.fxCtx;
            if (!ctx) return;

            ctx.save();
            ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            ctx.clearRect(0, 0, this.width, this.height);

            if (!state) {
                ctx.restore();
                return;
            }

            // Apply exact same world camera transform as #scene (transform-origin: top center)
            ctx.translate(this.width / 2, 0);
            ctx.scale(state.cameraZoom, state.cameraZoom);
            ctx.translate(-this.width / 2, state.cameraOffsetY);

            // 1. Spawner crane/string & drop sightline
            if (state.gameState === 'PLAYING' && state.currentBox && state.currentBox.isStatic) {
                this.drawSpawnerRig(ctx, state.currentBox, state.worldHeight, state.cameraOffsetY, state.cameraZoom, t);
            }

            // 2. Impact shock rings
            this.rings.forEach((ring) => {
                ctx.save();
                ctx.globalAlpha = Math.max(0, ring.life * 0.7);
                ctx.strokeStyle = ring.color;
                ctx.lineWidth = ring.style === 'cartoon' ? 3.5 : 2.5;
                if (this.theme === 'neon') {
                    ctx.shadowColor = ring.color;
                    ctx.shadowBlur = 10;
                }
                ctx.beginPath();
                ctx.ellipse(ring.x, ring.y, ring.radius, ring.radius * 0.35, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            });

            // 3. Landing burst particles
            this.particles.forEach((p) => {
                ctx.save();
                ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                if (p.kind === 'star') {
                    drawStar(ctx, 0, 0, 5, p.size, p.size * 0.45, p.color, '#1e1b2e', 1.6);
                } else if (p.kind === 'confetti') {
                    ctx.fillStyle = p.color;
                    ctx.fillRect(-p.size * 0.55, -p.size * 0.32, p.size * 1.1, p.size * 0.64);
                } else {
                    ctx.shadowColor = p.color;
                    ctx.shadowBlur = 8;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            });

            // 4. Floating +1 / PERFECT! popups
            this.popups.forEach((pop) => {
                ctx.save();
                const alpha = Math.min(1, pop.life * 1.8);
                ctx.globalAlpha = Math.max(0, alpha);
                const fontSize = pop.isPerfect ? 26 : 22;
                ctx.font = `700 ${fontSize}px 'Chewy', ui-rounded, system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.lineJoin = 'round';
                ctx.lineWidth = 4.5;
                ctx.strokeStyle = this.theme === 'christmas' ? '#1e1b2e' : 'rgba(15, 23, 42, 0.72)';
                ctx.strokeText(pop.text, pop.x, pop.y);
                ctx.fillStyle = pop.isPerfect ? '#ffd166' : (this.theme === 'neon' ? '#00fff2' : '#ffffff');
                ctx.fillText(pop.text, pop.x, pop.y);
                ctx.restore();
            });

            ctx.restore();
        },

        drawSpawnerRig: function (ctx, box, worldHeight, cameraOffsetY, cameraZoom) {
            const x = box.position.x;
            const boxTop = box.position.y - (box.boxHeight || 60) / 2;
            const boxBottom = box.position.y + (box.boxHeight || 60) / 2;
            const topAnchorY = -cameraOffsetY - 80 / Math.max(0.3, cameraZoom);
            const guideEndY = worldHeight - 55;

            ctx.save();

            // Subtle dashed drop sightline below the gift
            ctx.strokeStyle = this.theme === 'neon'
                ? 'rgba(0, 255, 242, 0.25)'
                : (this.theme === 'standard' ? 'rgba(42, 65, 58, 0.22)' : 'rgba(255, 255, 255, 0.26)');
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 8]);
            ctx.beginPath();
            ctx.moveTo(x, boxBottom + 8);
            ctx.lineTo(x, guideEndY);
            ctx.stroke();
            ctx.setLineDash([]);

            if (this.theme === 'standard') {
                // Cozy Papercraft: warm twine string + wooden pulley bead
                ctx.strokeStyle = '#d6be96';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(x, topAnchorY);
                ctx.lineTo(x, boxTop - 8);
                ctx.stroke();

                ctx.shadowColor = 'rgba(0,0,0,0.2)';
                ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
                ctx.fillStyle = '#d99b52';
                ctx.beginPath(); ctx.arc(x, boxTop - 16, 7.5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#f6ebd4';
                ctx.beginPath(); ctx.arc(x - 2, boxTop - 18, 2.4, 0, Math.PI * 2); ctx.fill();
            } else if (this.theme === 'underwater') {
                // Underwater Papercraft: braided fishing line + cork bobber & brass clip
                ctx.strokeStyle = 'rgba(244, 241, 222, 0.78)';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(x, topAnchorY);
                ctx.lineTo(x, boxTop - 8);
                ctx.stroke();

                ctx.fillStyle = '#e07a5f';
                ctx.beginPath(); ctx.arc(x, boxTop - 22, 7.5, Math.PI, 0); ctx.fill();
                ctx.fillStyle = '#f4f1de';
                ctx.beginPath(); ctx.arc(x, boxTop - 22, 7.5, 0, Math.PI); ctx.fill();
                ctx.strokeStyle = '#c9a365';
                ctx.lineWidth = 2.4;
                ctx.beginPath(); ctx.arc(x, boxTop - 11, 4, 0, Math.PI * 1.4); ctx.stroke();
            } else if (this.theme === 'christmas') {
                // Christmas Cartoon Sticker: bold arcade claw framing the gift bow!
                const hubY = boxTop - 32;
                ctx.strokeStyle = '#1e1b2e';
                ctx.lineWidth = 6;
                ctx.beginPath(); ctx.moveTo(x, topAnchorY); ctx.lineTo(x, hubY); ctx.stroke();
                ctx.strokeStyle = '#ffd166';
                ctx.lineWidth = 2.4;
                ctx.beginPath(); ctx.moveTo(x, topAnchorY); ctx.lineTo(x, hubY); ctx.stroke();

                // Articulated bold cartoon claw arms (outer ink + inner metallic highlight)
                const drawClawArms = (strokeColor, width) => {
                    ctx.strokeStyle = strokeColor;
                    ctx.lineWidth = width;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    ctx.beginPath();
                    ctx.moveTo(x - 7, hubY + 3);
                    ctx.lineTo(x - 28, hubY + 14);
                    ctx.lineTo(x - 22, boxTop + 2);
                    ctx.moveTo(x + 7, hubY + 3);
                    ctx.lineTo(x + 28, hubY + 14);
                    ctx.lineTo(x + 22, boxTop + 2);
                    ctx.stroke();
                };
                drawClawArms('#1e1b2e', 8);
                drawClawArms('#ffd166', 3.4);

                // Central cartoon rivet hub
                ctx.fillStyle = '#ef233c';
                ctx.strokeStyle = '#1e1b2e';
                ctx.lineWidth = 2.8;
                ctx.beginPath(); ctx.arc(x, hubY, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#ffd166';
                ctx.beginPath(); ctx.arc(x, hubY, 3.6, 0, Math.PI * 2); ctx.fill();
            } else {
                // Neon City Tactile 3D Toy: glowing cyber energy tether & articulated neon claw
                const hubY = boxTop - 32;
                ctx.shadowColor = '#00fff2';
                ctx.shadowBlur = 12;
                ctx.strokeStyle = '#00fff2';
                ctx.lineWidth = 2.6;
                ctx.beginPath(); ctx.moveTo(x, topAnchorY); ctx.lineTo(x, hubY); ctx.stroke();

                // Glowing mechanical prongs framing the bow
                ctx.strokeStyle = '#00fff2';
                ctx.lineWidth = 3.2;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(x - 8, hubY + 3);
                ctx.lineTo(x - 27, hubY + 14);
                ctx.lineTo(x - 21, boxTop + 1);
                ctx.moveTo(x + 8, hubY + 3);
                ctx.lineTo(x + 27, hubY + 14);
                ctx.lineTo(x + 21, boxTop + 1);
                ctx.stroke();

                ctx.fillStyle = '#1b1038';
                ctx.strokeStyle = '#ff2bd6';
                ctx.lineWidth = 2.6;
                ctx.beginPath(); ctx.arc(x, hubY, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#00fff2';
                ctx.beginPath(); ctx.arc(x, hubY, 3.2, 0, Math.PI * 2); ctx.fill();
            }

            ctx.restore();
        }
    };

    window.GiftVisuals = GiftVisuals;
})();
