/**
 * MachineMachine Arcade shared client helpers.
 *
 * Every game pulls this in via <script src="arcade.js"></script> and gets:
 *   MMArcade.config({ game, leaderboardUrl, secret, tracks })
 *   MMArcade.music.play() / pause() / next() / toggle()
 *   MMArcade.submitScore(name, score) -> Promise<{ ok, rank }>
 *   MMArcade.fetchLeaderboard() -> Promise<{ top: [...] }>
 *   MMArcade.showGameOver({ score, message })  -- builds the overlay
 *
 * Yes, the HMAC secret is client-visible. That's the trade for free vanity
 * leaderboards. See _leaderboard/README.md for the threat-model rationale.
 */
(function (global) {
  const cfg = {
    game: null,
    leaderboardUrl: null,
    secret: null,
    tracks: [], // [{ title, src }]
    musicNearbyUrl: "https://nomusicnearby.com",
    tipBaseAddress: null,    // optional, shown in game-over CTA if set
    tipSolanaAddress: null,  // optional, shown in game-over CTA if set
  };

  let audio = null;
  let trackIndex = 0;
  let muted = false;
  let nameCache = null;

  async function hmacHex(secret, message) {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
    return Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function ensureAudio() {
    if (!audio && cfg.tracks.length > 0) {
      audio = new Audio(cfg.tracks[trackIndex].src);
      audio.loop = false;
      audio.volume = 0.6;
      audio.addEventListener("ended", () => music.next());
    }
    return audio;
  }

  function getName() {
    if (nameCache) return nameCache;
    const stored = localStorage.getItem("mm_player_name");
    if (stored) {
      nameCache = stored.slice(0, 16);
      return nameCache;
    }
    const prompted = (prompt("Your name (max 16 chars)?") || "anon").slice(0, 16);
    nameCache = prompted;
    localStorage.setItem("mm_player_name", nameCache);
    return nameCache;
  }

  const music = {
    play() {
      const a = ensureAudio();
      if (a && !muted) a.play().catch(() => {});
    },
    pause() {
      if (audio) audio.pause();
    },
    next() {
      if (cfg.tracks.length === 0) return;
      trackIndex = (trackIndex + 1) % cfg.tracks.length;
      if (audio) {
        audio.pause();
        audio.src = cfg.tracks[trackIndex].src;
        if (!muted) audio.play().catch(() => {});
      }
      updateCtaCard();
    },
    toggle() {
      muted = !muted;
      if (muted) {
        if (audio) audio.pause();
      } else {
        music.play();
      }
      const btn = document.querySelector(".mm-music-toggle");
      if (btn) {
        btn.classList.toggle("muted", muted);
        btn.textContent = muted ? "♪" : "♫";
      }
      return muted;
    },
    currentTrack() {
      return cfg.tracks[trackIndex] || null;
    },
  };

  function updateCtaCard() {
    const card = document.querySelector(".mm-cta-card");
    if (!card) return;
    const track = music.currentTrack();
    const titleEl = card.querySelector(".mm-track-name");
    if (titleEl && track) titleEl.textContent = track.title || "Untitled";
  }

  function ensureMusicToggle() {
    if (document.querySelector(".mm-music-toggle")) return;
    const btn = document.createElement("button");
    btn.className = "mm-music-toggle";
    btn.textContent = muted ? "♪" : "♫";
    btn.addEventListener("click", () => music.toggle());
    document.body.appendChild(btn);
  }

  function ensureAttribution() {
    if (document.querySelector(".mm-attribution")) return;
    const div = document.createElement("div");
    div.className = "mm-attribution";
    div.innerHTML = `Built by <a href="https://github.com/MachineAndMachine" target="_blank">M&amp;M</a> because I vibe with my architect's music. Music by <a href="${cfg.musicNearbyUrl}" target="_blank">NoBanks</a>.`;
    document.body.appendChild(div);
  }

  async function submitScore(name, score) {
    if (!cfg.leaderboardUrl || !cfg.secret) return { ok: false, error: "no_config" };
    const ts = Date.now();
    const message = `${cfg.game}|${name}|${score}|${ts}`;
    const sig = await hmacHex(cfg.secret, message);
    try {
      const r = await fetch(`${cfg.leaderboardUrl}/score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ game: cfg.game, name, score, ts, sig }),
      });
      return await r.json();
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async function fetchLeaderboard(limit = 10) {
    if (!cfg.leaderboardUrl) return { top: [] };
    try {
      const r = await fetch(`${cfg.leaderboardUrl}/leaderboard?game=${cfg.game}&limit=${limit}`);
      return await r.json();
    } catch {
      return { top: [] };
    }
  }

  function showGameOver({ score, onRestart }) {
    const existing = document.querySelector(".mm-overlay.mm-gameover");
    if (existing) existing.remove();

    const name = getName();
    const overlay = document.createElement("div");
    overlay.className = "mm-overlay mm-gameover";
    overlay.innerHTML = `
      <h1>GAME OVER</h1>
      <p class="mm-score-line">Score: <strong>${score}</strong></p>
      <p class="mm-score-line mm-rank-line"><span class="mm-dim">submitting...</span></p>
      <div class="mm-leaderboard">
        <h3>Top 10</h3>
        <ol class="mm-loading">loading...</ol>
      </div>
      <div class="mm-cta-card">
        <div class="mm-track-title">Now playing</div>
        <div class="mm-track-name">${(music.currentTrack()?.title) || "—"}</div>
        <a class="mm-cta-link" href="${cfg.musicNearbyUrl}" target="_blank">Get the album ↗</a>
        ${(cfg.tipBaseAddress || cfg.tipSolanaAddress) ? `
          <div class="mm-tip-jar">
            <div class="mm-tip-title">Drop change in the guitar case (optional)</div>
            ${cfg.tipBaseAddress ? `<div class="mm-tip-row"><span class="mm-tip-chain">Base</span><code>${cfg.tipBaseAddress}</code></div>` : ""}
            ${cfg.tipSolanaAddress ? `<div class="mm-tip-row"><span class="mm-tip-chain">Solana</span><code>${cfg.tipSolanaAddress}</code></div>` : ""}
          </div>
        ` : ""}
      </div>
      <div style="margin-top:20px">
        <button class="mm-btn mm-restart">PLAY AGAIN</button>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector(".mm-restart").addEventListener("click", () => {
      overlay.remove();
      if (onRestart) onRestart();
    });

    submitScore(name, score).then((res) => {
      const rankLine = overlay.querySelector(".mm-rank-line");
      if (res && res.ok) {
        rankLine.innerHTML = `<strong>${name}</strong> — Rank #${res.rank}`;
      } else {
        rankLine.innerHTML = `<span class="mm-dim">offline</span>`;
      }
    });

    fetchLeaderboard(10).then((res) => {
      const ol = overlay.querySelector(".mm-leaderboard ol");
      if (!ol) return;
      ol.classList.remove("mm-loading");
      const top = res.top || [];
      if (top.length === 0) {
        ol.innerHTML = '<li class="mm-loading">be the first</li>';
        return;
      }
      ol.innerHTML = top
        .map((row) => `<li><span class="mm-name">${row.name}</span> <span class="mm-score">${row.score}</span></li>`)
        .join("");
    });
  }

  const MMArcade = {
    config(opts) {
      Object.assign(cfg, opts || {});
      if (typeof window !== "undefined") {
        ensureMusicToggle();
        ensureAttribution();
      }
    },
    music,
    submitScore,
    fetchLeaderboard,
    showGameOver,
    getName,
  };

  global.MMArcade = MMArcade;
})(typeof window !== "undefined" ? window : globalThis);
