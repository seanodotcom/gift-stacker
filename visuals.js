// Gift Stacker Visuals Engine
// Renders themed illustrated backdrops, ambient weather, spawner crane/rig,
// drop sightlines, and impact juice particles synced to Matter.js world coordinates.
(function () {
    'use strict';

    const THEME_STYLES = {
        standard: 'paper',
        christmas: 'cartoon',
        neon: 'toy',
        underwater: 'paper',
        jungle: 'paper',
        circus: 'paper',
        clockwork: 'paper'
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
        jungle: [
            { box: '#c78a2f', light: '#e4ac54', dark: '#835523', ribbon: '#f7dc9f', ribDark: '#c09452' },
            { box: '#e8c692', light: '#f7e2bb', dark: '#b68a51', ribbon: '#ac7636', ribDark: '#755025' },
            { box: '#ad4744', light: '#d27161', dark: '#743632', ribbon: '#f1cc91', ribDark: '#b78854' },
            { box: '#62754b', light: '#849367', dark: '#3c5538', ribbon: '#f9dda3', ribDark: '#bd9159' },
            { box: '#d18d65', light: '#e8b78d', dark: '#93583f', ribbon: '#f5e0ae', ribDark: '#bd955f' },
            { box: '#52777a', light: '#729b97', dark: '#345558', ribbon: '#edc977', ribDark: '#ac8048' }
        ],
        circus: [
            { box: '#577eb4', light: '#90a9cc', dark: '#304f80', ribbon: '#bc4835', ribDark: '#7f3427' },
            { box: '#bb4835', light: '#dc7256', dark: '#812d22', ribbon: '#f8d89a', ribDark: '#ca9b60' },
            { box: '#dda143', light: '#f8c46a', dark: '#a36526', ribbon: '#a15b24', ribDark: '#704120' },
            { box: '#7797be', light: '#a7bed6', dark: '#4d6c9a', ribbon: '#325b8b', ribDark: '#1b3b68' },
            { box: '#cf7769', light: '#e69b87', dark: '#944f49', ribbon: '#ffe0ad', ribDark: '#c49c76' },
            { box: '#51858b', light: '#80a9a8', dark: '#345e68', ribbon: '#f6d896', ribDark: '#c49c58' }
        ],
        clockwork: [
            { box: '#214b54', light: '#386a6e', dark: '#112d34', ribbon: '#f0d091', ribDark: '#b4884b' },
            { box: '#792a24', light: '#9e4634', dark: '#4d1e19', ribbon: '#f2d099', ribDark: '#bd8e56' },
            { box: '#e0bc82', light: '#f6ddb2', dark: '#a17c47', ribbon: '#294e41', ribDark: '#17312c' },
            { box: '#3b5842', light: '#5c775b', dark: '#233a2e', ribbon: '#efce8e', ribDark: '#ab8044' },
            { box: '#876044', light: '#a77d53', dark: '#574030', ribbon: '#ebc88a', ribDark: '#ac7b3c' },
            { box: '#44495d', light: '#636a81', dark: '#282b3f', ribbon: '#e9c17a', ribDark: '#a87e43' }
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
        jungle: `
            <svg viewBox="0 0 120 76" class="shop-preview-svg" aria-hidden="true">
                <path fill="#315765" d="M0 0h120v76H0z"/>
                <path fill="#244651" d="M0 47q13-15 39 1t45-5 36-12v45H0z"/>
                <path fill="#172f31" d="M0 23q20 9 31-23H16Q12 13 0 14zm107-23q-15 16-8 45l-11 31h32V0zM0 67q22-17 58 0t62-4v13H0z"/>
                <path d="M108 71Q125 8 57 13" stroke="#f0ce94" stroke-width="8" fill="none"/>
                <path d="m102 60 8 2m-5-15 7-1m-7-12 6-3m-22-14 2-6m-20 6v-8" stroke="#573d2c" stroke-width="2.5"/>
                <path d="M57 13v13l-13 10m13-10 13 10" stroke="#c09152" stroke-width="1.5" fill="none"/>
                <path d="M42 35h31v22H42z" fill="#d39940" stroke="#815729"/>
                <path d="M57 35v22M42 44h31" stroke="#ffe0a2" stroke-width="3"/>
                <path d="M40 76l4-16h27l4 16" fill="#644838"/>
                <ellipse cx="57.5" cy="61" rx="16" ry="4" fill="#8a8750"/>
                <path fill="#eebb55" d="M28 38h2v2h-2zM25 57h3v3h-3zM87 49h3v3h-3zM108 13h3v3h-3z"/>
            </svg>
        `,
        circus: `
            <svg viewBox="0 0 120 76" class="shop-preview-svg" aria-hidden="true">
                <path fill="#7eb2d0" d="M0 0h120v76H0z"/>
                <path fill="#f1e0bd" d="M0 55q9-9 17-2 8-8 16-2 6 2 9 8Q27 71 0 63zm82 8q4-10 13-7 7-10 16-3 7-4 9 2v13q-23 8-38-5z"/>
                <path fill="#b74836" d="M35 0h50q-7 19-25 19T35 0zm10 23h30l-4 10H49z"/>
                <path fill="#f5ddb1" d="M41 0h7q5 14 10 19-12-1-17-19zm25 0h8q-2 13-10 19h-5q5-6 7-19z"/>
                <path fill="none" stroke="#a8753c" stroke-width="2" d="m46 13 4 10m24-10-4 10M60 33v8"/>
                <path d="M60 40q-14 1-14 12m14-12q14 1 14 12" fill="none" stroke="#ebbd65" stroke-width="3"/>
                <path fill="#547bad" stroke="#334e80" d="M49 48h22v16H49z"/>
                <path fill="#f7ddae" d="m50 50 5 6-5 6zm10 0 5 6-5 6-5-6zm10 0v12l-5-6z"/>
                <path d="M60 48v16" stroke="#b54835" stroke-width="3"/>
                <path d="M5 59V48l11-9 10 9v11M5 48h21" fill="#be6960" stroke="#f4d5a5"/>
                <circle cx="104" cy="49" r="12" fill="none" stroke="#a95549" stroke-width="1.5"/>
                <path d="m104 37v24M92 49h24m-20-8 16 16m0-16-16 16" stroke="#f4d5a5"/>
            </svg>
        `,
        clockwork: `
            <svg viewBox="0 0 120 76" class="shop-preview-svg" aria-hidden="true">
                <path fill="#49605a" d="M0 0h120v76H0z"/>
                <path fill="#e9d5ae" stroke="#af946a" stroke-width="4" d="M20 76V32a40 27 0 0 1 80 0v44z"/>
                <path d="M60 7v69M20 36h80M20 59h80M39 16v60m42-60v60" fill="none" stroke="#ba9e76" stroke-width="2"/>
                <circle cx="94" cy="40" r="14" fill="none" stroke="#ad8d60" stroke-width="4" stroke-dasharray="3 2"/>
                <path d="M0 9h120" stroke="#987140" stroke-width="7"/>
                <path d="M0 8h120" stroke="#efcd87" stroke-width="2"/>
                <path fill="#ba8a48" stroke="#6c4526" d="M46 5h28v10l-10 4v8h-8v-8l-10-4z"/>
                <circle cx="48" cy="11" r="6" fill="#d4a955" stroke="#6c4526"/>
                <circle cx="72" cy="11" r="6" fill="#d4a955" stroke="#6c4526"/>
                <path fill="#254e50" stroke="#382b25" d="M44 28h32v24H44z"/>
                <path d="M60 28v24M44 36h32" stroke="#eac886" stroke-width="3"/>
                <path fill="#74372a" stroke="#b2844b" d="M39 60h42v16H39z"/>
                <circle cx="60" cy="74" r="10" fill="#fae2af" stroke="#ae813e" stroke-width="2"/>
                <path d="m55 69 5 5 4-5" fill="none" stroke="#593921"/>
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

    const TAU = Math.PI * 2;
    const ILLUSTRATED_THEMES = {
        jungle: { sightline: '#ebc68a', impact: ['#eab85c', '#ffe0a6', '#8f9b57', '#bc7849'], particle: 'leaf' },
        circus: { sightline: '#fff0c8', impact: ['#f6ca72', '#a34d45', '#fff0c8', '#507daa'], particle: 'confetti' },
        clockwork: { sightline: '#ad743b', impact: ['#bb7b3e', '#dfb466', '#f9e0a5', '#496662'], particle: 'spark' }
    };

    // Altitude rail colors: ink for ticks and labels, a halo behind text so it reads on any
    // backdrop, accent for progress and the best line, flag for Top 10 ranks below #3.
    const RAIL_INKS = {
        standard: { ink: '#27463c', halo: 'rgba(255, 252, 240, 0.9)', accent: '#c8472f', flag: '#4f7fa6' },
        christmas: { ink: '#f4f1e6', halo: 'rgba(15, 28, 56, 0.9)', accent: '#ffd166', flag: '#7fc8a9' },
        neon: { ink: '#c4fbff', halo: 'rgba(12, 6, 32, 0.9)', accent: '#ff4fd8', flag: '#00fff2' },
        underwater: { ink: '#eef9ff', halo: 'rgba(8, 42, 72, 0.85)', accent: '#ffd166', flag: '#7fe0d0' },
        jungle: { ink: '#f6e3b8', halo: 'rgba(28, 34, 20, 0.85)', accent: '#eab85c', flag: '#a8c27a' },
        circus: { ink: '#4a2c2a', halo: 'rgba(255, 246, 225, 0.9)', accent: '#a34d45', flag: '#507daa' },
        clockwork: { ink: '#3a2a1c', halo: 'rgba(250, 236, 205, 0.9)', accent: '#a5612e', flag: '#496662' }
    };
    const RAIL_RANK_COLORS = ['#f2b33d', '#c3ccd6', '#cf8a4f'];
    const RAIL_MILESTONES = [10, 25, 50, 75, 100, 150, 200, 300, 500];
    const RAIL_LABEL_STEPS = [1, 2, 5, 10, 25, 50, 100];

    function randomSequence(seed) {
        return () => {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
    }

    function gradient(ctx, x1, y1, x2, y2, ...colors) {
        const result = ctx.createLinearGradient(x1, y1, x2, y2);
        colors.forEach((color, i) => result.addColorStop(i / (colors.length - 1), color));
        return result;
    }

    function ellipse(ctx, x, y, rx, ry, color, rotation = 0) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
        ctx.fill();
    }

    function plate(ctx, x, y, w, h, radius, fill, stroke) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radius);
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.25;
            ctx.stroke();
        }
    }

    function polygon(ctx, fill, ...points) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
        ctx.closePath();
        ctx.fill();
    }

    function line(ctx, color, width, ...points) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
        ctx.stroke();
    }

    function drawGrain(ctx, w, h) {
        const rand = randomSequence(2521);
        const flecks = Math.min(15500, Math.ceil(w * h / 40));
        for (const color of ['rgba(38, 31, 18, .065)', 'rgba(255, 235, 187, .12)']) {
            ctx.fillStyle = color;
            for (let i = 0; i < flecks; i++) {
                ctx.fillRect(rand() * w, rand() * h, 0.6 + rand() * 2.8, 0.4 + rand() * 1.35);
            }
        }
    }

    function drawLeaf(ctx, x, y, length, angle, color, vein) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(length * 0.25, -length * 0.39, length * 0.75, -length * 0.29, length, 0);
        ctx.bezierCurveTo(length * 0.75, length * 0.22, length * 0.32, length * 0.31, 0, 0);
        ctx.fill();
        if (vein) {
            line(ctx, vein, Math.max(0.45, length / 54), 0, 0, length * 0.82, 0);
        }
        ctx.restore();
    }

    function drawFern(ctx, x, y, length, lean, color, rand, vein) {
        const reach = length * lean;
        const stemX = (i) => x + reach * i * i;
        line(ctx, color, Math.max(1, length / 40), x, y, stemX(0.35), y - length * 0.35,
            stemX(0.7), y - length * 0.7, stemX(1), y - length);
        for (let i = 0.2; i < 1; i += 0.13) {
            const size = length * (0.46 - i * 0.33);
            drawLeaf(ctx, stemX(i), y - i * length, size * (0.88 + rand() * 0.29), -0.48 + lean * 0.25, color, vein);
            drawLeaf(ctx, stemX(i), y - i * length, size * (0.84 + rand() * 0.25), -2.65 + lean * 0.25, color, vein);
        }
        drawLeaf(ctx, stemX(0.9), y - length * 0.9, length * 0.19, -Math.PI / 2 + lean, color, vein);
    }

    function drawLantern(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 49);
        halo.addColorStop(0, 'rgba(249,181,78,.54)');
        halo.addColorStop(1, 'rgba(249,181,78,0)');
        ellipse(ctx, 0, 0, 49, 49, halo);
        ctx.strokeStyle = '#c18a4e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -18, 7, Math.PI, TAU);
        ctx.stroke();
        ellipse(ctx, 0, 0, 11, 15, '#e5a04b');
        ellipse(ctx, -1, 1, 7, 11, '#ffd58a');
        ellipse(ctx, 1, 4, 3.8, 6, '#ffedaf');
        ellipse(ctx, 0, -13, 11, 3, '#724b2d');
        ellipse(ctx, 0, 13, 10, 3, '#745236');
        line(ctx, '#f3bd68', 1, -6, -9, -8, -2, -7, 6);
        ctx.restore();
    }

    function drawForest(ctx, w, h, parallax) {
        const unit = Math.min(w / 480, h / 700);
        const rand = randomSequence(991);
        const grove = ctx.createRadialGradient(w * 0.48, h * 0.37, 0, w * 0.48, h * 0.37, Math.max(w * 0.65, h * 0.77));
        grove.addColorStop(0, '#47717a');
        grove.addColorStop(0.52, '#315762');
        grove.addColorStop(1, '#162d32');
        ctx.fillStyle = grove;
        ctx.fillRect(0, 0, w, h);

        for (let layer = 0; layer < 3; layer++) {
            const color = ['#2b5058', '#24464b', '#203b3d'][layer];
            const slope = (x) => h * (0.47 + layer * 0.12) - parallax * (0.28 + layer * 0.15)
                + Math.sin(x / w * 7 + layer) * h * 0.055 + Math.cos(x / w * 17 - layer) * 10 * unit;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(0, h);
            for (let x = 0; x <= w + 14; x += 14) ctx.lineTo(x, slope(x));
            ctx.lineTo(w + 14, h);
            ctx.fill();
            for (let i = 0; i < 27; i++) {
                const x = rand() * w;
                drawFern(ctx, x, slope(x) + 16 * unit, (22 + rand() * 52) * unit,
                    rand() - 0.5, color, rand);
            }
        }

        const bark = '#182f32';
        for (const side of [0, 1]) {
            ctx.save();
            ctx.translate(side * w, 0);
            ctx.scale(side ? -1 : 1, 1);
            ctx.fillStyle = bark;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.65);
            ctx.bezierCurveTo(w * 0.027, h * 0.36, w * 0.085, h * 0.12, w * 0.012, 0);
            ctx.lineTo(w * 0.19, 0);
            ctx.bezierCurveTo(w * 0.11, h * 0.2, w * 0.06, h * 0.34, w * 0.089, h * 0.63);
            ctx.lineTo(0, h);
            ctx.closePath();
            ctx.fill();
            for (let branch = 0; branch < 6; branch++) {
                const x = (0.05 + rand() * 0.12) * w;
                const y = (rand() * 0.34 - 0.08) * h;
                ctx.strokeStyle = bark;
                ctx.lineWidth = (6 + rand() * 21) * unit;
                ctx.beginPath();
                ctx.moveTo(0, y + h * 0.13);
                ctx.quadraticCurveTo(x * 0.5, y + h * 0.13, x * 1.65, y);
                ctx.stroke();
                for (let leaf = 0; leaf < 11; leaf++) {
                    drawLeaf(ctx, x * rand() * 1.67, y + rand() * h * 0.095,
                        (21 + rand() * 67) * unit, rand() * TAU, rand() > 0.76 ? '#435b42' : bark, '#243e37');
                }
            }
            ctx.restore();
        }

        ctx.save();
        const cabinY = h * 0.65 - parallax * 0.5;
        ctx.translate(Math.min(w * 0.055, 45), cabinY);
        ctx.scale(unit, unit);
        plate(ctx, -41, -91, 102, 140, 3, '#483d2e');
        for (let i = 0; i < 9; i++) line(ctx, i % 2 ? '#544432' : '#3c382a', 2, -38, -87 + i * 15, 60, -87 + i * 15);
        polygon(ctx, '#352f25', -59, -91, 5, -132, 89, -84, 71, -79, 6, -117, -52, -80);
        line(ctx, '#6f7141', 7.5, -53, -90, 4, -126, 85, -85);
        for (let i = 0; i < 40; i++) {
            const x = -50 + rand() * 137;
            const y = -125 + Math.abs(x - 4) * 0.55;
            ellipse(ctx, x, y + rand() * 4, 2 + rand() * 7, 1 + rand() * 4, i % 2 ? '#7e8248' : '#656b40', rand());
        }
        plate(ctx, -13, -89, 28, 40, [14, 14, 2, 2], gradient(ctx, 0, -89, 0, -49, '#f0b158', '#a96736'), '#6a4d31');
        line(ctx, '#6c4b2d', 2, 1, -88, 1, -49);
        line(ctx, '#865a33', 2, -12, -67, 14, -67);
        line(ctx, '#483b2b', 2, 74, -87, 74, -54);
        drawLantern(ctx, 74, -28, 1);
        ctx.restore();

        for (let i = 0; i < 34; i++) {
            const side = i % 2;
            const x = side * w + (side ? -1 : 1) * rand() * w * 0.30;
            const y = h - rand() * h * 0.2;
            const color = ['#29443b', '#466046', '#657549', '#78844c'][i % 4];
            drawFern(ctx, x, y + rand() * 32 * unit, (44 + rand() * 129) * unit, (rand() - 0.5) * 1.5,
                color, rand, '#344c3a');
        }
    }

    function drawCloudBank(ctx, x, y, s, seed) {
        const rand = randomSequence(seed);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        const bank = [];
        for (let i = 0; i < 15; i++) {
            bank.push({ x: -104 + i * 15, y: rand() * 13, r: 12 + rand() * 21 });
        }
        bank.forEach((p) => ellipse(ctx, p.x, p.y + 6, p.r + 7, p.r * 0.70, '#a9c4cf'));
        bank.forEach((p, i) => {
            const color = gradient(ctx, 0, p.y - p.r, 0, p.y + p.r, '#fff0cb', '#e6dcc6', '#b5c9ce');
            ellipse(ctx, p.x, p.y - (i % 2) * 9, p.r, p.r * 0.77, color);
        });
        ctx.restore();
    }

    function drawBalloon(ctx, x, y, rx, ry, accent, cream) {
        ctx.save();
        ctx.translate(x, y);
        const balloon = new Path2D();
        balloon.moveTo(-rx * 0.32, ry * 0.85);
        balloon.bezierCurveTo(-rx * 0.46, ry * 0.47, -rx, 0, -rx, -ry * 0.26);
        balloon.bezierCurveTo(-rx, -ry * 1.36, rx, -ry * 1.36, rx, -ry * 0.26);
        balloon.bezierCurveTo(rx, 0, rx * 0.46, ry * 0.47, rx * 0.32, ry * 0.85);
        balloon.closePath();
        ctx.fillStyle = accent;
        ctx.fill(balloon);
        ctx.save();
        ctx.clip(balloon);
        for (const side of [-1, 1]) {
            ctx.save();
            ctx.scale(side, 1);
            ctx.fillStyle = cream;
            ctx.beginPath();
            ctx.moveTo(rx * 0.14, ry * 0.85);
            ctx.bezierCurveTo(rx * 0.27, ry * 0.15, rx * 0.37, -ry * 0.56, rx * 0.16, -ry * 1.04);
            ctx.lineTo(rx * 0.74, -ry * 1.04);
            ctx.bezierCurveTo(rx * 0.76, -ry * 0.32, rx * 0.54, ry * 0.12, rx * 0.28, ry * 0.85);
            ctx.fill();
            ctx.restore();
        }
        ctx.fillStyle = gradient(ctx, 0, -ry, 0, ry, 'rgba(255, 241, 193, .22)', 'rgba(162, 79, 35, 0)', 'rgba(83, 35, 29, .47)');
        ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
        ctx.restore();
        ctx.strokeStyle = 'rgba(100, 63, 42, .55)';
        ctx.lineWidth = Math.max(0.8, rx * 0.014);
        ctx.stroke(balloon);
        ctx.restore();
    }

    function drawBunting(ctx, x1, y1, x2, y2, count) {
        ctx.strokeStyle = '#926b46';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 32, x2, y2);
        ctx.stroke();
        for (let i = 1; i <= count; i++) {
            const p = i / (count + 1);
            const x = x1 + (x2 - x1) * p;
            const y = y1 + (y2 - y1) * p + 64 * p * (1 - p);
            polygon(ctx, ['#b3554a', '#d89051', '#6486a0'][i % 3], x - 4, y - 2, x + 6, y + 1, x - 1, y + 10);
        }
    }

    function drawTent(ctx, x, y, s) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        polygon(ctx, '#b75d57', -56, 0, -49, -48, 49, -48, 57, 0);
        polygon(ctx, '#e7c2a2', -35, 0, -26, -48, -12, -48, -14, 0);
        polygon(ctx, '#f4d9ad', 15, 0, 14, -48, 28, -48, 40, 0);
        polygon(ctx, '#815453', -14, 0, -4, -47, 10, -47, 22, 0);
        ctx.fillStyle = '#c0655c';
        ctx.beginPath();
        ctx.moveTo(0, -115);
        ctx.bezierCurveTo(-7, -91, -29, -68, -61, -48);
        ctx.lineTo(61, -48);
        ctx.bezierCurveTo(28, -70, 8, -91, 0, -115);
        ctx.fill();
        for (const side of [-1, 1]) {
            ctx.save();
            ctx.scale(side, 1);
            ctx.fillStyle = '#f8e0b6';
            ctx.beginPath();
            ctx.moveTo(0, -114);
            ctx.quadraticCurveTo(9, -80, 41, -48);
            ctx.lineTo(19, -48);
            ctx.quadraticCurveTo(5, -81, 0, -114);
            ctx.fill();
            ctx.restore();
        }
        for (let i = -3; i <= 3; i++) ellipse(ctx, i * 17, -47, 9, 5, i % 2 ? '#d59558' : '#e7b775');
        line(ctx, '#aa7747', 2, 0, -110, 0, -137);
        polygon(ctx, '#bf614e', 1, -137, 27, -134, 13, -126, 1, -128);
        ellipse(ctx, 0, -137, 2, 2, '#ead093');
        ctx.restore();
    }

    function drawFerrisWheel(ctx, x, y, radius, rotation) {
        ctx.save();
        ctx.translate(x, y);
        const spokes = 8;
        line(ctx, '#a67862', Math.max(1, radius * 0.075), -radius * 0.48, radius * 1.17, 0, 0, radius * 0.48, radius * 1.17);
        for (const [r, color, width] of [[radius, '#a85d53', 2.5], [radius * 0.76, '#d49b70', 1.4]]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, TAU);
            ctx.stroke();
        }
        for (let i = 0; i < spokes; i++) {
            const angle = i * TAU / spokes + rotation;
            const sx = Math.cos(angle) * radius;
            const sy = Math.sin(angle) * radius;
            line(ctx, '#fbe2b4', 1.6, 0, 0, sx, sy);
            line(ctx, '#8f6953', 1.15, sx - 5, sy + 4, sx, sy - 2, sx + 5, sy + 4);
            plate(ctx, sx - 6, sy + 3, 12, 7, [1, 1, 4, 4], i % 2 ? '#ca806d' : '#dfa871', '#9f6d56');
        }
        ellipse(ctx, 0, 0, radius * 0.16, radius * 0.16, '#bc6556');
        drawStar(ctx, 0, 0, 5, radius * 0.113, radius * 0.055, '#f6d59a');
        ctx.restore();
    }

    function drawCircusSky(ctx, w, h, parallax) {
        ctx.fillStyle = gradient(ctx, 0, 0, 0, h, '#619bc5', '#94c3dd', '#b6ced9');
        ctx.fillRect(0, 0, w, h);
        const scale = Math.min(1.6, Math.min(w / 470, h / 650));
        ctx.save();
        ctx.globalAlpha = 0.53;
        for (const [x, y, s, seed] of [[0, .33, .62, 2], [.96, .38, .8, 7], [.23, .50, .54, 1], [.69, .73, .54, 15], [.92, .17, .39, 34]]) {
            drawCloudBank(ctx, x * w, y * h - parallax * .24, s * scale, seed);
        }
        ctx.restore();
        const leftX = w * 0.11;
        const rightX = w * 0.9;
        const fairY = h * 0.66 - parallax * 0.48;
        drawBunting(ctx, leftX - 88 * scale, fairY - 80 * scale, leftX + 105 * scale, fairY - 58 * scale, 10);
        drawTent(ctx, leftX, fairY + 4 * scale, scale);
        drawTent(ctx, leftX + 75 * scale, fairY + 5 * scale, scale * 0.37);
        drawFerrisWheel(ctx, rightX, fairY - 54 * scale, 47 * scale, 0.19);
        drawBunting(ctx, rightX - 117 * scale, fairY - 33 * scale, rightX + 60 * scale, fairY - 16 * scale, 8);
        drawTent(ctx, rightX - 69 * scale, fairY + 3 * scale, scale * 0.55);
        drawTent(ctx, rightX + 39 * scale, fairY + 8 * scale, scale * 0.41);
        drawCloudBank(ctx, leftX - 28 * scale, fairY + 16 * scale, scale * 1.1, 13);
        drawCloudBank(ctx, rightX + 17 * scale, fairY + 16 * scale, scale, 23);

        for (let i = 0; i < 7; i++) {
            const x = (i - 1) * w / 4;
            const y = h * (0.92 + (i % 3) * 0.062);
            drawCloudBank(ctx, x, y, scale * (i % 2 ? 1.22 : 1.5), i + 34);
        }
    }

    function drawGear(ctx, x, y, radius, teeth, color, angle) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        const wheel = new Path2D();
        const pitch = TAU / teeth;
        for (let i = 0; i < teeth * 4; i++) {
            const step = i % 4;
            const a = (Math.floor(i / 4) + [0, 0.13, 0.53, 0.66][step]) * pitch;
            const r = radius * (step === 1 || step === 2 ? 1 : 0.85);
            if (i === 0) wheel.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else wheel.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        wheel.closePath();
        wheel.moveTo(radius * 0.64, 0);
        wheel.arc(0, 0, radius * 0.64, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill(wheel, 'evenodd');
        for (let i = 0; i < 6; i++) {
            const a = i * TAU / 6;
            line(ctx, color, radius * 0.12, 0, 0, Math.cos(a) * radius * 0.69, Math.sin(a) * radius * 0.69);
        }
        ellipse(ctx, 0, 0, radius * 0.19, radius * 0.19, color);
        ctx.restore();
    }

    function drawCabinet(ctx, x, y, scale) {
        const rand = randomSequence(937);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        plate(ctx, -18, 1, 147, 314, 4, gradient(ctx, -18, 0, 129, 0, '#493830', '#7b523d', '#452f29'));
        plate(ctx, -12, 20, 127, 277, 6, '#3e3128', '#825b3e');
        for (let shelf = 0; shelf < 3; shelf++) {
            const bottom = 96 + shelf * 81;
            let bookX = -10 + rand() * 10;
            let book = 0;
            while (bookX < 100) {
                const h = 24 + rand() * 40;
                const w = 7 + rand() * 12;
                plate(ctx, bookX, bottom - h, w, h, 1, ['#7b5841', '#765343', '#545b51', '#946e4c'][book++ % 4]);
                line(ctx, '#ac8657', 1, bookX + 1, bottom - h + 4, bookX + w - 1, bottom - h + 4);
                line(ctx, '#876745', 1, bookX + 1, bottom - 7, bookX + w - 1, bottom - 7);
                bookX += w + 3;
            }
            plate(ctx, -17, bottom, 146, 8, 1, '#795339', '#523c30');
        }
        plate(ctx, -23, -10, 154, 15, 3, gradient(ctx, 0, -10, 0, 5, '#a7744f', '#573d2f'));
        for (let i = 0; i < 3; i++) {
            plate(ctx, -12, 315 + i * 47, 133, 42, 2, '#62402e', '#4b3228');
            plate(ctx, 39, 328 + i * 47, 30, 10, 3, '#b28a52', '#795531');
            line(ctx, '#dec184', 1, 42, 330 + i * 47, 65, 330 + i * 47);
        }
        ctx.restore();
    }

    function drawClockshop(ctx, w, h, parallax) {
        ctx.fillStyle = gradient(ctx, 0, 0, w, h, '#3a514d', '#697467', '#84765c');
        ctx.fillRect(0, 0, w, h);

        const scale = Math.min(w / 480, h / 700);
        const inset = Math.min(w * 0.17, 160);
        const middle = w * 0.5;
        const sill = h * 0.83 - parallax * 0.27;
        const arch = new Path2D();
        arch.moveTo(inset, sill);
        arch.lineTo(inset, h * 0.27);
        arch.bezierCurveTo(inset, -h * 0.04, w - inset, -h * 0.04, w - inset, h * 0.27);
        arch.lineTo(w - inset, sill);
        arch.closePath();
        ctx.strokeStyle = '#81765c';
        ctx.lineWidth = Math.max(5, scale * 37);
        ctx.stroke(arch);
        ctx.strokeStyle = '#bca17b';
        ctx.lineWidth = Math.max(3, scale * 19);
        ctx.stroke(arch);
        ctx.save();
        ctx.clip(arch);
        ctx.fillStyle = gradient(ctx, 0, 0, w * 0.6, h, '#c2c2ad', '#ded4bb', '#f6dfb4', '#cdb28c');
        ctx.fillRect(0, 0, w, h);
        const gearSize = Math.min(w * 0.18, h * 0.22);
        const shadow = 'rgba(119, 91, 58, .26)';
        drawGear(ctx, w * 0.83, h * 0.30 - parallax * 0.32, gearSize * 1.23, 24, shadow, 0.15);
        drawGear(ctx, w * 0.17, h * 0.40 - parallax * 0.32, gearSize * 0.65, 17, shadow, 0.6);
        drawGear(ctx, w * 0.21, h * 0.69 - parallax * 0.32, gearSize * 1.03, 22, shadow, -0.14);
        drawGear(ctx, w * 0.83, h * 0.70 - parallax * 0.32, gearSize * 0.56, 15, shadow, 0.25);
        polygon(ctx, 'rgba(255,238,196,.23)', inset, h * 0.47, w * 0.67, -h * .07, w * .94, h * 0.03, inset, h * 0.59);
        polygon(ctx, 'rgba(255,242,207,.33)', w * 0.27, sill, w - inset, h * 0.31, w - inset, h * 0.46, w * 0.48, sill);
        for (const x of [inset + (middle - inset) / 2, middle, w - inset - (middle - inset) / 2]) {
            line(ctx, '#b8a27f', Math.max(2, scale * 8), x, h * 0.014, x, sill);
            line(ctx, '#d1be96', Math.max(1, scale * 2), x - scale * 2, h * 0.014, x - scale * 2, sill);
        }
        for (const y of [h * 0.24, h * 0.43, h * 0.59, h * 0.73]) {
            line(ctx, '#b6a080', Math.max(2, scale * 7), inset, y, w - inset, y);
            line(ctx, '#d5bd97', Math.max(1, scale * 2), inset, y - scale * 2, w - inset, y - scale * 2);
        }
        ctx.restore();
        plate(ctx, inset - 16 * scale, sill - 3 * scale, w - inset * 2 + 32 * scale, 16 * scale,
            2 * scale, gradient(ctx, 0, sill - 3 * scale, 0, sill + 13 * scale, '#d0bb98', '#89765d'));

        drawCabinet(ctx, Math.max(-22, w * 0.045 - 64 * scale), h * .38 - parallax * 0.45, scale * 1.22);
        const benchX = w - Math.min(w * .16, 145) - 55 * scale;
        const benchY = h * 0.77 - parallax * 0.44;
        ctx.save();
        ctx.translate(benchX, benchY);
        ctx.scale(scale, scale);
        plate(ctx, 0, 0, 200, 180, 3, gradient(ctx, 0, 0, 200, 0, '#553c2c', '#7e573c', '#4c382d'));
        plate(ctx, -8, -2, 213, 14, 2, gradient(ctx, 0, -2, 0, 12, '#906243', '#654531'));
        plate(ctx, 14, 36, 163, 105, 1, '#54483b', '#96664a');
        plate(ctx, 28, -18, 70, 16, 2, '#624b3b', '#a57b55');
        plate(ctx, 33, -15, 64, 9, 1, '#bda187');
        drawGear(ctx, 115, -28, 29, 18, '#b18a50', 0.24);
        ellipse(ctx, 115, -28, 4, 4, '#e7bc72');
        plate(ctx, 127, -57, 38, 50, 2, '#445f59', '#ad8a52');
        for (const [x, dx, color] of [[136, -18, '#ad8251'], [146, 0, '#d1a168'], [155, 15, '#995e41']]) {
            line(ctx, '#856944', 4, x, -56, x + dx, -99);
            line(ctx, color, 6, x + dx * .72, -87, x + dx, -99);
        }
        ctx.restore();

        const lampX = w - Math.max(19, w * 0.085);
        const lampY = h * .47 - parallax * .40;
        ctx.save();
        ctx.translate(lampX, lampY);
        ctx.scale(scale, scale);
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#8a6a41';
        ctx.beginPath();
        ctx.moveTo(3, -31);
        ctx.bezierCurveTo(0, -95, 54, -81, 64, -54);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#d3ac73';
        ctx.stroke();
        const lampGlow = ctx.createRadialGradient(0, 18, 4, 0, 18, 112);
        lampGlow.addColorStop(0, 'rgba(255,226,150,.4)');
        lampGlow.addColorStop(1, 'rgba(255,226,150,0)');
        ellipse(ctx, 0, 18, 112, 112, lampGlow);
        plate(ctx, -12, -42, 25, 24, 3, gradient(ctx, -12, 0, 13, 0, '#80633c', '#d3ae69', '#967344'), '#77623e');
        ctx.fillStyle = gradient(ctx, -50, 0, 50, 0, '#263f3d', '#537467', '#273c37');
        ctx.beginPath();
        ctx.moveTo(-50, 8);
        ctx.bezierCurveTo(-36, -26, 34, -40, 51, 8);
        ctx.closePath();
        ctx.fill();
        ellipse(ctx, 0, 8, 51, 6, '#bc9c61');
        ellipse(ctx, 0, 7, 43, 3.5, '#e7c886');
        ctx.restore();
    }

    function drawBirchRig(ctx, x, boxTop, halfBox, view) {
        const anchorY = Math.min(boxTop - 69, view.top + 40 / view.zoom);
        const sideX = view.right + 5 / view.zoom;
        const floorY = view.bottom + 33 / view.zoom;
        const branch = new Path2D();
        branch.moveTo(sideX - 37 / view.zoom, floorY);
        branch.bezierCurveTo(sideX + 12 / view.zoom, anchorY + 86 / view.zoom, sideX - 27 / view.zoom,
            anchorY - 8 / view.zoom, x - 17, anchorY);
        ctx.lineCap = 'round';
        for (const [width, color] of [[29, '#3d3428'], [23, '#b28c5d'], [18, '#ebcc98']]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width / view.zoom;
            ctx.stroke(branch);
        }
        const rand = randomSequence(336);
        for (let i = 1; i < 40; i++) {
            const t = i / 40;
            const mt = 1 - t;
            const px = mt ** 3 * (sideX - 37 / view.zoom) + 3 * mt * mt * t * (sideX + 12 / view.zoom)
                + 3 * mt * t * t * (sideX - 27 / view.zoom) + t ** 3 * (x - 17);
            const py = mt ** 3 * floorY + 3 * mt * mt * t * (anchorY + 86 / view.zoom)
                + 3 * mt * t * t * (anchorY - 8 / view.zoom) + t ** 3 * anchorY;
            const nx = rand() * 7 / view.zoom;
            const dy = (2 + rand() * 5) / view.zoom;
            const dx = (rand() - 0.35) * 8 / view.zoom;
            polygon(ctx, i % 3 ? '#654f37' : '#a08159', px - nx, py, px + dx, py - dy, px + dx + 4 / view.zoom, py + dx * .46);
        }

        const hub = boxTop - 37;
        line(ctx, '#5d442c', 5.2, x, anchorY, x, hub);
        line(ctx, '#c89858', 3.2, x - 0.8, anchorY, x - 0.8, hub);
        for (let wrap = -1; wrap <= 1; wrap++) {
            line(ctx, '#6f4d2d', 3.8, x + wrap * 4 - 3, anchorY - 12, x + wrap * 4 + 3, anchorY + 12);
            line(ctx, '#cb9f62', 1.45, x + wrap * 4 - 4, anchorY - 12, x + wrap * 4 + 2, anchorY + 12);
        }
        const rigTip = Math.min(26, halfBox * .69);
        line(ctx, '#a77642', 2.6, x - rigTip, boxTop + 1, x, hub + 7, x + rigTip, boxTop + 1);
        line(ctx, '#e0b776', 1, x - rigTip, boxTop, x, hub + 6, x + rigTip, boxTop);
        ellipse(ctx, x, hub + 1.5, 11, 12, '#543f2c');
        ellipse(ctx, x, hub, 10, 10.4, gradient(ctx, x - 8, hub - 8, x + 8, hub + 8, '#d7a65d', '#9c6835'));
        ellipse(ctx, x, hub, 3, 3, '#4d4834');
    }

    function drawCircusRig(ctx, x, boxTop, halfBox) {
        const hub = boxTop - 33;
        const span = Math.max(25, halfBox + 9);
        const basket = hub - 29;
        const balloonOffset = Math.min(62, span * 1.7);
        const balloonHeight = 61;
        drawBalloon(ctx, x, basket - balloonHeight - 9, balloonOffset + 16, balloonHeight, '#b84834', '#ffe0a5');
        for (const side of [-1, 1]) {
            line(ctx, '#845e3d', 2.3, x + side * balloonOffset * .62, basket - 29, x + side * 25, basket - 5);
            line(ctx, '#c89650', 1.15, x + side * balloonOffset * .61, basket - 29, x + side * 24, basket - 5);
            line(ctx, '#9a673d', 1.25, x + side * 12, basket - 22, x + side * 9, basket - 5);
        }
        plate(ctx, x - 28, basket - 6, 56, 18, [3, 3, 12, 12], gradient(ctx, x, basket - 6, x, basket + 12, '#ba5541', '#85382a'), '#74452c');
        for (const side of [-1, 1]) {
            ctx.fillStyle = '#f0d199';
            ctx.beginPath();
            ctx.moveTo(x, basket - 4);
            ctx.quadraticCurveTo(x + side * 13, basket + 6, x + side * 27, basket - 4);
            ctx.quadraticCurveTo(x + side * 24, basket + 18, x, basket - 4);
            ctx.fill();
        }
        plate(ctx, x - 30, basket - 8, 60, 5, 2, '#eac17c', '#9a6639');
        line(ctx, '#996232', 6, x, basket + 12, x, hub);
        line(ctx, '#ebc783', 3, x, basket + 12, x, hub);
        ctx.lineCap = 'round';
        for (const [width, color] of [[7.5, '#995b31'], [5.7, '#edb95d'], [1.5, '#f8db9b']]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            for (const side of [-1, 1]) {
                ctx.moveTo(x + side * 5, hub + 2);
                ctx.bezierCurveTo(x + side * span * .49, hub + 5, x + side * span * 1.24, hub + 11, x + side * span, boxTop + 9);
            }
            ctx.stroke();
        }
        ellipse(ctx, x, hub, 12.5, 12.5, '#81512e');
        ellipse(ctx, x, hub - 1, 10.6, 10.6, '#e4b562');
        ellipse(ctx, x, hub - 1, 8.2, 8.2, '#b34530');
        drawStar(ctx, x, hub - 1.4, 5, 6.5, 2.7, '#f7dc90');
    }

    function drawClockRig(ctx, x, boxTop, view) {
        const rail = Math.min(view.top + 25 / view.zoom, boxTop - 57);
        const brass = gradient(ctx, 0, rail - 9, 0, rail + 12, '#7c4d28', '#e7be6f', '#aa753c', '#58391e');
        const step = 17;
        for (let tx = Math.floor(view.left / step) * step; tx <= view.right + step; tx += step) {
            plate(ctx, tx, rail - 9, 8, 19, 1, brass, '#654127');
        }
        plate(ctx, view.left - 3, rail - 4, view.right - view.left + 6, 10, 1, brass, '#513623');
        line(ctx, '#f1d08a', 1.25, view.left, rail - 3, view.right, rail - 3);
        const drop = boxTop - 20;
        line(ctx, '#6a4629', 5.5, x + 1, rail + 14, x + 1, drop);
        line(ctx, '#d1a558', 2.4, x, rail + 14, x, drop);
        plate(ctx, x - 31, rail - 6, 62, 23, [5, 5, 9, 9], brass, '#634323');
        plate(ctx, x - 20, rail - 4, 40, 12, 3, '#36524b', '#a4814b');
        for (const side of [-1, 1]) {
            const axle = x + side * 27;
            ellipse(ctx, axle, rail + 2, 12, 12, '#765029');
            ellipse(ctx, axle, rail + 1, 10.4, 10.4, '#e2b466');
            ellipse(ctx, axle, rail + 1, 7.8, 7.8, '#46554a');
            drawGear(ctx, axle, rail + 1, 6.4, 8, '#b88b4e', x / 16);
            ellipse(ctx, axle, rail + 1, 2.2, 2.2, '#fae2a1');
        }
        ellipse(ctx, x, drop, 8, 9, '#70482b');
        ellipse(ctx, x, drop - 1, 6.3, 7.2, '#d6a85e');
        ellipse(ctx, x, drop - 1, 3.5, 4, '#4e493b');
        plate(ctx, x - 19, boxTop - 12, 38, 8, [4, 4, 1, 1],
            gradient(ctx, 0, boxTop - 12, 0, boxTop - 4, '#f0cd87', '#a06d39'), '#74512b');
        ellipse(ctx, x - 14, boxTop - 8, 1.4, 1.4, '#865b33');
        ellipse(ctx, x + 14, boxTop - 8, 1.4, 1.4, '#865b33');
    }

    function drawFirefly(ctx, x, y, s, angle, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.rotate(angle);
        ctx.globalAlpha = alpha;
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 27);
        glow.addColorStop(0, 'rgba(252,185,67,.72)');
        glow.addColorStop(.35, 'rgba(252,167,51,.29)');
        glow.addColorStop(1, 'rgba(252,167,51,0)');
        ellipse(ctx, 0, 0, 27, 27, glow);
        ellipse(ctx, -4, -3, 4.6, 1.65, '#c9a364', 0.51);
        ellipse(ctx, 5, -3, 4.6, 1.65, '#c9a364', -0.58);
        ellipse(ctx, 0, -3, 2.2, 3.5, '#503e31');
        ellipse(ctx, 0, 2, 2.2, 3.4, '#ffdf88');
        ellipse(ctx, 0, 2, 0.9, 1.7, '#fff1b2');
        ctx.restore();
    }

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
        spawnLandingJuice: function (worldX, worldY, { quality, isPerfect = false, label = '+1' } = {}) {
            const tier = quality || (isPerfect ? 'nice' : 'normal');
            const isExcellent = tier === 'excellent';
            const isNice = tier === 'nice';
            const isElevated = isExcellent || isNice;

            if (this.reducedMotion) {
                if (label) {
                    this.popups.push({
                        x: worldX,
                        y: worldY - 12,
                        text: label,
                        quality: tier,
                        isPerfect: isElevated,
                        life: 1,
                        maxLife: isExcellent ? 1.25 : 0.9
                    });
                }
                return;
            }

            const style = this.getStyle();
            const count = isExcellent ? 28 : (isNice ? 18 : 11);

            let colors;
            const illustrated = ILLUSTRATED_THEMES[this.theme];
            if (illustrated) {
                colors = illustrated.impact;
            } else if (this.theme === 'neon') {
                colors = ['#00fff2', '#ff2bd6', '#ffe600', '#39ff14', '#ffffff'];
            } else if (this.theme === 'christmas') {
                colors = ['#ffd166', '#ffffff', '#ff595e', '#70e000'];
            } else if (this.theme === 'underwater') {
                colors = ['#f4f1de', '#f2cc8f', '#81b29a', '#f09c86'];
            } else {
                colors = ['#f6d186', '#fff6e8', '#e87e76', '#92c29d'];
            }
            if (isExcellent) {
                colors = ['#ffe066', '#ffffff', ...colors];
            }

            for (let i = 0; i < count; i++) {
                const spread = (Math.PI * (isExcellent ? 1.3 : 1.15)) * (i / Math.max(1, count - 1)) - Math.PI * (isExcellent ? 1.15 : 1.075);
                const angle = spread + (Math.random() - 0.5) * 0.35;
                const speed = (isExcellent ? 4.0 : (isNice ? 3.0 : 2.1)) + Math.random() * 2.8;
                const baseKind = illustrated ? illustrated.particle : (style === 'cartoon' ? 'star' : (style === 'toy' ? 'spark' : 'confetti'));
                this.particles.push({
                    x: worldX + (Math.random() - 0.5) * 28,
                    y: worldY,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - (isExcellent ? 1.8 : 1.2),
                    gravity: style === 'paper' ? 0.08 : 0.14,
                    drag: style === 'paper' ? 0.965 : 0.985,
                    size: (style === 'paper' ? 5 + Math.random() * 4.5 : 4 + Math.random() * 4.5) * (isExcellent ? 1.15 : 1),
                    rot: Math.random() * Math.PI * 2,
                    vrot: (Math.random() - 0.5) * 0.24,
                    color: colors[i % colors.length],
                    life: 1,
                    decay: (isExcellent ? 0.95 : 1.15) + Math.random() * 0.55,
                    kind: (isExcellent && i % 3 === 0) ? 'star' : baseKind
                });
            }

            // Impact shock ring(s)
            const primaryRingColor = isExcellent
                ? '#ffe066'
                : (illustrated ? illustrated.sightline : this.theme === 'neon'
                    ? (isNice ? '#ffe600' : '#00fff2')
                    : (this.theme === 'christmas' ? '#ffd166' : '#ffffff'));
            this.rings.push({
                x: worldX,
                y: worldY,
                radius: 10,
                maxRadius: isExcellent ? 88 : (isNice ? 64 : 44),
                life: 1,
                color: primaryRingColor,
                style
            });
            if (isExcellent) {
                this.rings.push({
                    x: worldX,
                    y: worldY,
                    radius: 6,
                    maxRadius: 56,
                    life: 0.92,
                    color: '#ffffff',
                    style
                });
            }

            if (label) {
                this.popups.push({
                    x: worldX,
                    y: worldY - (isExcellent ? 26 : 22),
                    text: label,
                    quality: tier,
                    isPerfect: isElevated,
                    life: 1,
                    maxLife: isExcellent ? 1.35 : (isNice ? 1.15 : 0.9)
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
            const count = this.theme === 'neon' ? 32 : (ILLUSTRATED_THEMES[this.theme] || this.theme === 'standard' ? 18 : 34);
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
            this.renderAltitudeRail(dt, t, state);
            this.renderWorldFX(t, state);
        },

        updateEntities: function (dt) {
            const motionMult = this.reducedMotion ? 0.15 : 1;

            if (this.ambientEnabled) {
                this.ambient.forEach((a) => {
                    if (ILLUSTRATED_THEMES[this.theme]) {
                        if (!this.reducedMotion) {
                            a.y -= a.speed * dt * 0.018;
                            if (a.y < -0.05) a.y = 1.05;
                        }
                    } else if (this.theme === 'underwater') {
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
            const qParallax = ILLUSTRATED_THEMES[this.theme] ? 0 : Math.round(parallaxY / 2) * 2;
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
            } else if (this.theme === 'underwater') {
                this.drawUnderwaterStatic(sctx, w, h, qParallax);
            } else {
                const draw = { jungle: drawForest, circus: drawCircusSky, clockwork: drawClockshop }[this.theme];
                draw(sctx, w, h, qParallax);
                drawGrain(sctx, w, h);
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
            } else if (this.theme === 'underwater') {
                this.drawUnderwaterAnimated(ctx, w, h, t, parallaxY);
            } else if (this.ambientEnabled) {
                this.drawIllustratedAmbient(ctx, w, h, t);
            }

            ctx.restore();
        },

        drawIllustratedAmbient: function (ctx, w, h, t) {
            const motion = this.reducedMotion ? 0 : t;
            const scale = Math.max(.65, Math.min(1.32, Math.min(w / 470, h / 650)));
            if (this.theme === 'jungle') {
                const fireflies = [[0.14, .31, .88, 0.9], [.88, .18, 1, 3], [.15, .84, 1.02, 2.1], [.87, .83, .95, 4.5], [.67, .59, .43, 2.4]];
                for (const [x, y, size, phase] of fireflies) {
                    drawFirefly(ctx, x * w + Math.sin(motion * .49 + phase) * 14 * scale,
                        y * h + Math.cos(motion * .61 + phase) * 18 * scale,
                        size * scale, Math.sin(motion * .37 + phase) * 1.5, .72 + Math.sin(motion * 1.6 + phase) * .24);
                }
            } else if (this.theme === 'circus') {
                ctx.save();
                ctx.globalAlpha = .7;
                for (const [x, y, size, phase, color] of [[.12, .24, 17, 0, '#be7268'], [.88, .23, 22, 1.8, '#638aab'], [.75, .40, 9, 2.8, '#d19760']]) {
                    const px = x * w + Math.sin(motion * .38 + phase) * 9 * scale;
                    const py = y * h + Math.cos(motion * .46 + phase) * 10 * scale;
                    const r = size * scale;
                    drawBalloon(ctx, px, py, r * .77, r, color, '#f2ddaf');
                    line(ctx, '#977e62', 1, px - r * .22, py + r * .76, px - r * .12, py + r * 1.15,
                        px + r * .12, py + r * 1.15, px + r * .22, py + r * .76);
                    plate(ctx, px - r * .14, py + r * 1.1, r * .28, r * .21, 1, '#8e765c');
                }
                ctx.restore();
            } else {
                this.ambient.forEach((a) => {
                    ctx.save();
                    ctx.globalAlpha = .12 + .22 * (1 + Math.cos(motion * .78 + a.phase)) / 2;
                    const x = w * (.23 + a.x * .54) + Math.sin(motion * .45 + a.phase) * 14;
                    ellipse(ctx, x, a.y * h, a.r * .35, a.r * .24, '#fff0bc', a.phase);
                    ctx.restore();
                });
            }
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

        // ============ TOWER ALTITUDE RAIL ============
        // A ruler beside the stack in Tower mode: a tick per gift, the player's best as a line
        // across the tower, Top 10 flags and milestone stars. Height N sits N gift sizes above
        // the platform (gift sizes vary evenly around boxSize). Positions follow the camera, but
        // text and marks keep a fixed screen size. Drawn on the backdrop canvas, behind the gifts.
        railState: null,

        renderAltitudeRail: function (dt, t, state) {
            const alt = state && state.altitude;
            const ctx = this.bgCtx;
            if (!alt || !ctx) {
                this.railState = null;
                return;
            }
            if (!this.railState || alt.score < this.railState.lastScore) {
                this.railState = { lastScore: 0, shownScore: 0, fade: 0, bursts: [], fitCache: new Map() };
            }
            const rs = this.railState;
            const ink = RAIL_INKS[this.theme] || RAIL_INKS.standard;
            const motion = !this.reducedMotion;

            // Group the Top 10 by score: [{ score, rank, names }]
            const groups = [];
            (alt.flags || []).forEach((entry, index) => {
                const s = Math.floor(Number(entry.score) || 0);
                if (s <= 0) return;
                const last = groups[groups.length - 1];
                if (last && last.score === s) last.names.push(entry.name);
                else groups.push({ score: s, rank: index + 1, names: [entry.name] });
            });

            // Celebrate whatever the stack just climbed past
            if (alt.score > rs.lastScore) {
                const from = rs.lastScore;
                const to = alt.score;
                if (alt.best > 0 && from <= alt.best && to > alt.best) {
                    rs.bursts.push({ height: alt.best, kind: 'best', life: 1, decay: 0.8 });
                }
                groups.forEach((g) => {
                    if (from <= g.score && to > g.score) {
                        rs.bursts.push({ height: g.score, kind: 'flag', life: 1, decay: 1.4, color: RAIL_RANK_COLORS[g.rank - 1] || ink.flag });
                    }
                });
                RAIL_MILESTONES.forEach((m) => {
                    if (from < m && to >= m) rs.bursts.push({ height: m, kind: 'milestone', life: 1, decay: 1.1 });
                });
                rs.lastScore = to;
            }

            const ease = motion ? 1 - Math.exp(-dt * 9) : 1;
            rs.shownScore += (alt.score - rs.shownScore) * ease;
            rs.fade = motion ? Math.min(1, rs.fade + dt * 2.5) : 1;
            rs.bursts.forEach((b) => { b.life -= dt * b.decay; });
            rs.bursts = rs.bursts.filter((b) => b.life > 0);

            // Screen-space geometry (#scene scales around top center, then shifts by cameraOffsetY)
            const zoom = Math.max(0.3, state.cameraZoom);
            const cx = Number.isFinite(state.sceneCenterX) ? state.sceneCenterX : this.width / 2;
            const unitPx = alt.unit * zoom;
            const yAt = (gifts) => (alt.surfaceY - gifts * alt.unit + state.cameraOffsetY) * zoom;
            const baseY = yAt(0);
            const railX = Math.max(56, Math.round(cx - alt.platformHalfWidth * zoom - Math.max(30, alt.unit * 0.7 * zoom)));
            const mirrorX = 2 * cx - railX;
            const labelX = railX - 9;
            const maxLabelW = Math.floor((labelX - 6) / 8) * 8;
            const topVisible = Math.max(0, Math.floor((alt.surfaceY + state.cameraOffsetY) / alt.unit));
            const onScreen = (y) => y > -12 && y < baseY + 1;
            // Fade out toward the top edge so the rail doesn't crowd the score badge and timer
            const RAIL_FADE_TOP = 40;
            const RAIL_FADE_SPAN = 80;
            const fadeAt = (y) => Math.max(0, Math.min(1, (y - RAIL_FADE_TOP) / RAIL_FADE_SPAN));

            ctx.save();
            ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            ctx.globalAlpha = rs.fade;
            ctx.lineCap = 'round';

            const fit = (text, font) => {
                const key = `${font}|${maxLabelW}|${text}`;
                let out = rs.fitCache.get(key);
                if (out === undefined) {
                    if (rs.fitCache.size > 300) rs.fitCache.clear();
                    ctx.font = font;
                    out = text;
                    while (out.length > 1 && ctx.measureText(out).width > maxLabelW) out = out.slice(0, -1);
                    if (out !== text) out = out.replace(/\s+$/, '') + '…';
                    rs.fitCache.set(key, out);
                }
                return out;
            };
            const text = (str, x, y, color, font, align = 'right') => {
                ctx.font = font;
                ctx.textAlign = align;
                ctx.textBaseline = 'middle';
                ctx.lineJoin = 'round';
                ctx.lineWidth = 4;
                ctx.strokeStyle = ink.halo;
                ctx.strokeText(str, x, y);
                ctx.fillStyle = color;
                ctx.fillText(str, x, y);
            };
            const stroke = (color, width, x1, y1, x2, y2) => {
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            };

            // Rail and climbed progress, each fading out toward the top edge
            const progressY = yAt(rs.shownScore);
            const a = rs.fade;
            const railTop = RAIL_FADE_TOP;
            const fadeTo = (color) => {
                const g = ctx.createLinearGradient(0, railTop, 0, railTop + RAIL_FADE_SPAN);
                g.addColorStop(0, 'rgba(0, 0, 0, 0)');
                g.addColorStop(1, color);
                return g;
            };
            if (baseY > railTop) {
                ctx.globalAlpha = a * 0.75;
                stroke(fadeTo(ink.halo), 6, railX, baseY, railX, railTop);
                ctx.globalAlpha = a * 0.55;
                stroke(fadeTo(ink.ink), 2, railX, baseY, railX, railTop);
            }
            ctx.globalAlpha = a;
            if (rs.shownScore > 0.02 && progressY < baseY) {
                const topY = Math.max(railTop, progressY);
                stroke(fadeTo(ink.halo), 8, railX, baseY, railX, topY);
                stroke(fadeTo(ink.accent), 4, railX, baseY, railX, topY);
            }

            // Labels claim space top-down by priority; tick numbers give way to anything nearby
            const taken = [];
            const claim = (y) => {
                if (taken.some((ty) => Math.abs(ty - y) < 14)) return false;
                taken.push(y);
                return true;
            };

            // Best line across the tower
            const best = Math.floor(alt.best || 0);
            if (best > 0) {
                const y = yAt(best);
                if (onScreen(y)) {
                    const beaten = alt.score > best;
                    ctx.globalAlpha = a * fadeAt(y) * (beaten ? 0.35 : 0.8);
                    ctx.setLineDash([7, 7]);
                    stroke(ink.halo, 4, railX, y, mirrorX, y);
                    stroke(ink.accent, 2, railX, y, mirrorX, y);
                    ctx.setLineDash([]);
                    ctx.globalAlpha = a * fadeAt(y) * (beaten ? 0.55 : 1);
                    claim(y);
                    text(fit(`Best ${best}`, "700 13px 'Outfit', sans-serif"), labelX, y, ink.accent, "700 13px 'Outfit', sans-serif");
                }
            }

            // Top 10 pennants, pointing at the tower
            groups.forEach((g) => {
                const y = yAt(g.score);
                if (!onScreen(y)) return;
                const passed = alt.score > g.score;
                const color = RAIL_RANK_COLORS[g.rank - 1] || ink.flag;
                ctx.globalAlpha = a * fadeAt(y) * (passed ? 0.45 : 1);
                stroke(ink.ink, 1.5, railX, y, railX, y - 14);
                ctx.fillStyle = color;
                ctx.strokeStyle = ink.ink;
                ctx.lineWidth = 1.2;
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(railX + 1, y - 14);
                ctx.lineTo(railX + 16, y - 10);
                ctx.lineTo(railX + 1, y - 6);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                if (claim(y)) {
                    const more = g.names.length > 1 ? ` +${g.names.length - 1}` : '';
                    const font = "700 12px 'Outfit', sans-serif";
                    text(fit(`#${g.rank} ${g.names[0]}${more}`, font), labelX, y, ink.ink, font);
                }
            });

            // Milestone stars, filled once reached
            RAIL_MILESTONES.forEach((m) => {
                const y = yAt(m);
                if (!onScreen(y)) return;
                const reached = alt.score >= m;
                const burst = rs.bursts.find((b) => b.kind === 'milestone' && b.height === m);
                const pop = burst && motion ? 1 + 0.7 * Math.sin(Math.PI * (1 - burst.life)) : 1;
                ctx.globalAlpha = a * fadeAt(y);
                drawStar(ctx, railX, y, 5, 7.5 * pop, 3.4 * pop, reached ? '#f2b33d' : ink.halo, ink.ink, 1.4);
                if (claim(y)) text(`${m}`, labelX, y, ink.ink, "700 13px 'Outfit', sans-serif");
            });

            // Gift ticks and numbers
            const minorStep = unitPx >= 7 ? 1 : 5;
            const labelStep = RAIL_LABEL_STEPS.find((s) => s * unitPx >= 26) || 100;
            ctx.globalAlpha = a;
            for (let g = minorStep; g <= topVisible; g += minorStep) {
                const y = yAt(g);
                if (!onScreen(y)) continue;
                const major = g % labelStep === 0;
                ctx.globalAlpha = a * fadeAt(y) * (major ? 0.9 : 0.5);
                stroke(ink.ink, major ? 2 : 1.5, railX + 4, y, railX + (major ? 11 : 8), y);
                if (major && claim(y)) {
                    ctx.globalAlpha = a * fadeAt(y) * 0.85;
                    text(`${g}`, labelX, y, ink.ink, "500 12px 'Outfit', sans-serif");
                }
            }

            // Climb marker: a bead at the current height
            ctx.globalAlpha = a * fadeAt(Math.min(baseY, progressY));
            const beaten = best > 0 && alt.score > best;
            ctx.fillStyle = beaten ? '#f2b33d' : ink.accent;
            ctx.strokeStyle = ink.halo;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(railX, Math.min(baseY, progressY), 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Bursts for passing the best, a flag or a milestone
            rs.bursts.forEach((b) => {
                const y = yAt(b.height);
                const k = 1 - b.life;
                ctx.globalAlpha = a * fadeAt(y) * Math.max(0, b.life);
                if (motion) {
                    ctx.strokeStyle = b.kind === 'flag' ? b.color : (b.kind === 'best' ? ink.accent : '#f2b33d');
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(railX, y, 8 + k * 26, 0, Math.PI * 2);
                    ctx.stroke();
                }
                if (b.kind === 'best') {
                    const font = "400 22px 'Chewy', ui-rounded, system-ui, sans-serif";
                    ctx.font = font;
                    const w = ctx.measureText('New best!').width;
                    const x = Math.max(railX, 8 + w / 2);
                    text('New best!', x, y - 22 - (motion ? k * 22 : 0), ink.accent, font, 'center');
                }
            });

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

            // Apply exact same world camera transform as #scene (transform-origin: top center).
            // Zoom around #scene's real center, which can differ from innerWidth / 2 on some browsers.
            const cx = Number.isFinite(state.sceneCenterX) ? state.sceneCenterX : this.width / 2;
            this.sceneCenterX = cx;
            ctx.translate(cx, 0);
            ctx.scale(state.cameraZoom, state.cameraZoom);
            ctx.translate(-cx, state.cameraOffsetY);

            // 1. Spawner crane/string & drop sightline
            if (state.gameState === 'PLAYING' && state.currentBox && state.currentBox.isStatic) {
                this.drawSpawnerRig(ctx, state.currentBox, state.worldHeight, state.cameraOffsetY, state.cameraZoom,
                    state.guide || 'midline', state.landingY);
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
                } else if (p.kind === 'leaf') {
                    drawLeaf(ctx, -p.size * .65, 0, p.size * 1.3, 0, p.color, '#525841');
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

            // 4. Floating +1 / NICE! / EXCELLENT! popups
            this.popups.forEach((pop) => {
                ctx.save();
                const alpha = Math.min(1, pop.life * 1.8);
                ctx.globalAlpha = Math.max(0, alpha);
                const isExcellent = pop.quality === 'excellent';
                const isNice = pop.quality === 'nice' || (!pop.quality && pop.isPerfect);
                const fontSize = isExcellent ? 31 : (isNice ? 26 : 22);
                const elapsed = 1 - pop.life;
                const popScale = (isExcellent && !this.reducedMotion && elapsed < 0.24)
                    ? 1 + 0.28 * Math.sin((elapsed / 0.24) * Math.PI)
                    : 1;
                ctx.translate(pop.x, pop.y);
                if (popScale !== 1) ctx.scale(popScale, popScale);
                ctx.font = `700 ${fontSize}px 'Chewy', ui-rounded, system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.lineJoin = 'round';
                ctx.lineWidth = isExcellent ? 5.5 : 4.5;
                if (isExcellent) {
                    ctx.shadowColor = 'rgba(255, 209, 102, 0.85)';
                    ctx.shadowBlur = 14;
                }
                ctx.strokeStyle = this.theme === 'christmas' ? '#1e1b2e' : 'rgba(15, 23, 42, 0.78)';
                ctx.strokeText(pop.text, 0, 0);
                ctx.fillStyle = isExcellent
                    ? '#fff1a8'
                    : (isNice ? '#ffd166' : (this.theme === 'neon' ? '#00fff2' : '#ffffff'));
                ctx.fillText(pop.text, 0, 0);
                ctx.restore();
            });

            ctx.restore();
        },

        drawSpawnerRig: function (ctx, box, worldHeight, cameraOffsetY, cameraZoom, guide, landingY) {
            const x = box.position.x;
            const boxTop = box.position.y - (box.boxHeight || 60) / 2;
            const boxBottom = box.position.y + (box.boxHeight || 60) / 2;
            const topAnchorY = -cameraOffsetY - 80 / Math.max(0.3, cameraZoom);
            const guideEndY = worldHeight - 55;

            ctx.save();

            // Aim guide below the gift: dashed midline, or a ghost outline where it will land
            const illustrated = ILLUSTRATED_THEMES[this.theme];
            const guideColor = illustrated ? illustrated.sightline + 'aa' : this.theme === 'neon'
                ? 'rgba(0, 255, 242, 0.25)'
                : (this.theme === 'standard' ? 'rgba(42, 65, 58, 0.22)' : 'rgba(255, 255, 255, 0.26)');
            ctx.strokeStyle = guideColor;
            ctx.lineWidth = 2;
            ctx.setLineDash(this.theme === 'clockwork' ? [2, 8] : [6, 8]);
            if (illustrated) ctx.lineCap = 'round';
            if (guide === 'midline') {
                ctx.beginPath();
                ctx.moveTo(x, boxBottom + 8);
                ctx.lineTo(x, guideEndY);
                ctx.stroke();
            } else if (guide === 'outline' && Number.isFinite(landingY)) {
                const w = box.boxWidth || 60;
                const h = box.boxHeight || 60;
                ctx.lineWidth = 2.5;
                ctx.setLineDash(this.theme === 'clockwork' ? [2, 6] : [7, 6]);
                ctx.fillStyle = guideColor;
                ctx.globalAlpha = 0.35;
                ctx.fillRect(x - w / 2, landingY - h, w, h);
                ctx.globalAlpha = 1;
                ctx.strokeRect(x - w / 2, landingY - h, w, h);
                ctx.lineWidth = 2;
            }
            ctx.setLineDash([]);

            const zoom = Math.max(0.3, cameraZoom);
            const cx = Number.isFinite(this.sceneCenterX) ? this.sceneCenterX : this.width / 2;
            const view = { zoom, top: -cameraOffsetY, bottom: this.height / zoom - cameraOffsetY,
                left: cx - cx / zoom, right: cx + (this.width - cx) / zoom };
            const halfBox = (box.boxWidth || 60) / 2;
            if (this.theme === 'jungle') {
                drawBirchRig(ctx, x, boxTop, halfBox, view);
            } else if (this.theme === 'circus') {
                drawCircusRig(ctx, x, boxTop, halfBox);
            } else if (this.theme === 'clockwork') {
                drawClockRig(ctx, x, boxTop, view);
            } else if (this.theme === 'standard') {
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
