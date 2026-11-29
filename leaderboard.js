// Leaderboard Logic

const Leaderboard = {
    minHighScore: null,
    isLoaded: false,

    sanitizeName: function (name) {
        if (typeof name !== 'string') return '';
        return name.replace(/[^a-zA-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().substring(0, 12);
    },

    // Check whether a score qualifies for the global leaderboard
    qualifiesForLeaderboard: function (score) {
        if (!window.db || !this.isLoaded || score <= 0) return false;
        const minToBeat = Number(this.minHighScore) || 0;
        return score > minToBeat;
    },

    // Submit a score to Firestore
    submitScore: function (name, score) {
        const safeName = this.sanitizeName(name);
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
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        })
            .then((docRef) => {
                console.log("Score submitted with ID: ", docRef.id);
                // Refresh leaderboard and highlight the new score
                this.fetchLeaderboard(10, docRef.id);
                return { id: docRef.id, name: safeName };
            })
            .catch((error) => {
                console.error("Error adding score: ", error);
                throw error;
            });
    },

    // Fetch top scores
    fetchLeaderboard: function (limit = 10, highlightId = null) {
        const leaderboardList = document.getElementById('leaderboard-list');

        if (leaderboardList) {
            leaderboardList.innerHTML = '<li class="loading">Loading...</li>';
        }

        if (!window.db) {
            this.isLoaded = false;
            console.error("FATAL: 'window.db' is undefined. Firebase initialization failed.");
            if (leaderboardList) {
                leaderboardList.innerHTML = '<li class="error">Connection Error: Refresh or Check Config</li>';
            }
            return Promise.resolve();
        }

        return window.db.collection("scores")
            .orderBy("score", "desc")
            .limit(limit)
            .get()
            .then((querySnapshot) => {
                this.isLoaded = true;

                if (leaderboardList) {
                    leaderboardList.innerHTML = '';
                    let rank = 1;
                    querySnapshot.forEach((doc) => {
                        const data = doc.data();
                        const li = document.createElement('li');

                        // Rank Styling
                        let rankClass = 'rank-other';
                        if (rank === 1) rankClass = 'rank-gold';
                        else if (rank === 2) rankClass = 'rank-silver';
                        else if (rank === 3) rankClass = 'rank-bronze';

                        if (highlightId && doc.id === highlightId) {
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
                        rank++;
                    });

                    if (querySnapshot.empty) {
                        leaderboardList.innerHTML = '<li class="empty">No scores yet!</li>';
                    }
                }

                if (querySnapshot.empty || querySnapshot.size < limit) {
                    this.minHighScore = 0;
                } else {
                    const lastDoc = querySnapshot.docs[querySnapshot.docs.length - 1];
                    this.minHighScore = Number(lastDoc.data().score) || 0;
                }
            })
            .catch((error) => {
                this.isLoaded = false;
                console.error("Error getting leaderboard: ", error);
                if (leaderboardList) {
                    leaderboardList.innerHTML = '<li class="error">Error loading scores.</li>';
                }
            });
    }
};

// Expose to window
window.Leaderboard = Leaderboard;
