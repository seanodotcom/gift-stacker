// Leaderboard Logic
//
// Every score is stored in the "scores" collection with a `mode` field ("tower" or "classic").
// Scores saved before game modes existed have no `mode` and belong to Classic.
//
// Tagged queries filter on `mode` and order by `score`, which needs a composite index
// (scores: mode ascending, score descending). Until that index exists, Firestore rejects the
// query with "failed-precondition" and a console link to create it; we fall back to an
// unordered query sorted in the browser so the board still works.

const LEADERBOARD_MODES = ['tower', 'classic'];
const LEGACY_SCAN_LIMIT = 40; // How many top untagged scores to scan for legacy Classic entries
const UNINDEXED_FALLBACK_LIMIT = 300;

const Leaderboard = {
    minHighScores: {},
    loadedModes: {},
    topScores: {}, // mode -> [{ name, score }], highest first; Tower draws these as altitude flags
    fetchToken: 0,

    normalizeMode: function (mode) {
        return LEADERBOARD_MODES.includes(mode) ? mode : 'tower';
    },

    sanitizeName: function (name) {
        if (typeof name !== 'string') return '';
        return name.replace(/[^a-zA-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().substring(0, 12);
    },

    // Check whether a score qualifies for the global leaderboard of a mode
    qualifiesForLeaderboard: function (score, mode) {
        const safeMode = this.normalizeMode(mode);
        if (!window.db || !this.loadedModes[safeMode] || score <= 0) return false;
        const minToBeat = Number(this.minHighScores[safeMode]) || 0;
        return score > minToBeat;
    },

    // Submit a score to Firestore
    submitScore: function (name, score, mode) {
        const safeName = this.sanitizeName(name);
        const safeMode = this.normalizeMode(mode);
        if (!safeName || !Number.isFinite(score) || score <= 0) {
            console.error("Invalid score submission data");
            return Promise.reject(new Error("Please enter a valid name using letters or numbers."));
        }

        if (!window.db) {
            console.error("Cannot submit score: database not connected.");
            return Promise.reject(new Error("Leaderboard is currently unavailable."));
        }

        return window.db.collection("scores").add({
            name: safeName,
            score: Math.floor(score),
            mode: safeMode,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        })
            .then((docRef) => {
                console.log("Score submitted with ID: ", docRef.id);
                // Refresh leaderboard and highlight the new score
                this.fetchLeaderboard({ mode: safeMode, highlightId: docRef.id });
                return { id: docRef.id, name: safeName };
            })
            .catch((error) => {
                console.error("Error adding score: ", error);
                throw error;
            });
    },

    // Top scores tagged with a mode, as [{ id, data }]
    queryTagged: function (mode, limit) {
        const scores = window.db.collection("scores");
        return scores.where("mode", "==", mode).orderBy("score", "desc").limit(limit).get()
            .then(snapshot => snapshot.docs.map(doc => ({ id: doc.id, data: doc.data() })))
            .catch(error => {
                if (error && error.code === 'failed-precondition') {
                    console.warn(`Leaderboard index missing for mode "${mode}"; sorting in the browser instead.`, error.message);
                    return scores.where("mode", "==", mode).limit(UNINDEXED_FALLBACK_LIMIT).get()
                        .then(snapshot => snapshot.docs
                            .map(doc => ({ id: doc.id, data: doc.data() }))
                            .sort((a, b) => (Number(b.data.score) || 0) - (Number(a.data.score) || 0))
                            .slice(0, limit));
                }
                throw error;
            });
    },

    // Top scores saved before game modes existed (no `mode` field), as [{ id, data }]
    queryLegacyClassic: function (limit) {
        return window.db.collection("scores").orderBy("score", "desc").limit(LEGACY_SCAN_LIMIT).get()
            .then(snapshot => snapshot.docs
                .map(doc => ({ id: doc.id, data: doc.data() }))
                .filter(entry => !entry.data.mode)
                .slice(0, limit));
    },

    queryTopScores: function (mode, limit) {
        if (mode !== 'classic') return this.queryTagged(mode, limit);

        return Promise.all([this.queryTagged('classic', limit), this.queryLegacyClassic(limit)])
            .then(([tagged, legacy]) => tagged.concat(legacy)
                .sort((a, b) => (Number(b.data.score) || 0) - (Number(a.data.score) || 0))
                .slice(0, limit));
    },

    // Fetch and render top scores for a mode
    fetchLeaderboard: function ({ mode, limit = 10, highlightId = null } = {}) {
        const safeMode = this.normalizeMode(mode);
        const leaderboardList = document.getElementById('leaderboard-list');
        const token = ++this.fetchToken;

        LEADERBOARD_MODES.forEach(key => {
            const tab = document.getElementById(`lb-mode-${key}`);
            if (tab) tab.classList.toggle('active', key === safeMode);
        });

        if (leaderboardList) {
            leaderboardList.innerHTML = '<li class="loading">Loading...</li>';
        }

        if (!window.db) {
            this.loadedModes[safeMode] = false;
            console.error("FATAL: 'window.db' is undefined. Firebase initialization failed.");
            if (leaderboardList) {
                leaderboardList.innerHTML = '<li class="error">Connection Error: Refresh or Check Config</li>';
            }
            return Promise.resolve();
        }

        return this.queryTopScores(safeMode, limit)
            .then((entries) => {
                this.loadedModes[safeMode] = true;
                this.topScores[safeMode] = entries.map(entry => ({
                    name: String(entry.data.name || 'Anonymous'),
                    score: Number(entry.data.score) || 0
                }));
                this.minHighScores[safeMode] = entries.length < limit
                    ? 0
                    : Number(entries[entries.length - 1].data.score) || 0;

                // A newer fetch (another tab) owns the list now
                if (token !== this.fetchToken || !leaderboardList) return;

                leaderboardList.innerHTML = '';
                entries.forEach((entry, index) => {
                    const rank = index + 1;
                    const data = entry.data;
                    const li = document.createElement('li');

                    // Rank Styling
                    let rankClass = 'rank-other';
                    if (rank === 1) rankClass = 'rank-gold';
                    else if (rank === 2) rankClass = 'rank-silver';
                    else if (rank === 3) rankClass = 'rank-bronze';

                    if (highlightId && entry.id === highlightId) {
                        li.classList.add('highlight-score');
                    }

                    const rankEl = document.createElement('span');
                    rankEl.className = `rank ${rankClass}`;
                    rankEl.textContent = `#${rank}`;
                    const nameEl = document.createElement('span');
                    nameEl.className = 'name';
                    nameEl.textContent = String(data.name || 'Anonymous');
                    const scoreEl = document.createElement('span');
                    scoreEl.className = 'score';
                    scoreEl.textContent = String(data.score ?? 0);
                    li.append(rankEl, nameEl, scoreEl);
                    leaderboardList.appendChild(li);
                });

                if (entries.length === 0) {
                    leaderboardList.innerHTML = '<li class="empty">No scores yet!</li>';
                }
            })
            .catch((error) => {
                this.loadedModes[safeMode] = false;
                console.error("Error getting leaderboard: ", error);
                if (token === this.fetchToken && leaderboardList) {
                    leaderboardList.innerHTML = '<li class="error">Error loading scores.</li>';
                }
            });
    }
};

// Expose to window
window.Leaderboard = Leaderboard;
