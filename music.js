/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · music.js  (music.html only)
   ✏️  EDIT HERE: every ID and endpoint for the Music page.
   No Spotify login, tokens, secrets or API keys live here. Adding songs to
   the playlist goes through the Cloudflare Worker (worker/spotify-worker.js),
   which keeps the secrets on the server side.
   ===================================================================== */
const MUSIC = {
  ARTIST_ID: "0BN1T49jfRbf4eMqJtS5R1",
  LATEST_RELEASE_ID: "0jNHkR9Kw6gpH7ixiJs6kB",        // ✏️ Spotify album or single ID for "Latest release" (the part after /album/ in the link)
  LATEST_RELEASE_TYPE: "track", // "album" (singles are albums on Spotify) or "track"
  TOP_TRACK_ID: "257CiqWhMMUgrYO3xA6w6l",             // ✏️ Spotify track ID for the spotlight card (after /track/ in the link)
  PLAYLIST_ID: "5IbigcxhE7QxFrISlZoNxS",              // ✏️ public playlist visitors can add to
  // Worker endpoints (worker/spotify-worker.js). Leave empty to show only the "suggest a song" form.
  SEARCH_ENDPOINT: "https://spotify-worker.jeffrey-duong49.workers.dev/search",          // e.g. "https://spotify-worker.yourname.workers.dev/search"
  ADD_ENDPOINT: "https://spotify-worker.jeffrey-duong49.workers.dev/add",             // e.g. "https://spotify-worker.yourname.workers.dev/add"
  RECENT_ENDPOINT: "https://spotify-worker.jeffrey-duong49.workers.dev/recent",
  LISTENING_ENDPOINT: "https://spotify-worker.jeffrey-duong49.workers.dev/listening", // "On my headphones" card; empty = hidden          // e.g. "https://spotify-worker.yourname.workers.dev/recent"
  SUGGEST_ENDPOINT: "",         // Formspree URL for song suggestions; empty = opens an email instead
  TURNSTILE_SITE_KEY: "",       // Cloudflare Turnstile site key (public). Empty = no captcha widget
  BLOCK_EXPLICIT: false,        // hide the Add button on explicit songs (the Worker enforces it too)
  COOLDOWN_S: 20, MAX_PER_SESSION: 5,
};

(function () {
  "use strict";
  const JD = window.JD || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduced = () => (JD.prefersReducedMotion ? JD.prefersReducedMotion() : false);
  const email = (JD.CONFIG && JD.CONFIG.links && JD.CONFIG.links.email) || "jeffrey.duong49@gmail.com";
  const ss = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } } };

  /* ---------------- Spotify player (iFrame API, loaded only when it scrolls near) ---------------- */
  let controller = null, apiReady = null;
  const playerHost = $("#spotify-player"), vinyl = $(".vinyl");
  function loadApi() {
    if (apiReady) return apiReady;
    apiReady = new Promise((resolve) => {
      window.onSpotifyIframeApiReady = (api) => resolve(api);
      const s = document.createElement("script"); s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true;
      s.onerror = () => resolve(null);
      document.body.appendChild(s);
    });
    return apiReady;
  }
  async function makePlayer() {
    if (controller || !playerHost) return controller;
    const api = await loadApi();
    if (!api) { // blocked: fall back to a plain embed (still never autoplays)
      playerHost.innerHTML = `<iframe title="Spotify artist player" src="https://open.spotify.com/embed/artist/${MUSIC.ARTIST_ID}?utm_source=generator" width="100%" height="452" loading="lazy" allow="encrypted-media; clipboard-write; fullscreen; picture-in-picture"></iframe>`;
      return null;
    }
    return new Promise((resolve) => {
      const el = document.createElement("div"); playerHost.innerHTML = ""; playerHost.appendChild(el);
      api.createController(el, { uri: `spotify:artist:${MUSIC.ARTIST_ID}`, width: "100%", height: 452 }, (c) => {
        controller = c;
        c.addListener("playback_update", (e) => { const playing = e && e.data && !e.data.isPaused && e.data.position >= 0; vinyl && vinyl.classList.toggle("is-spinning", !!playing && !reduced()); setSpotlight(playing); });
        resolve(c);
      });
    });
  }
  if (playerHost) {
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); makePlayer(); } }, { rootMargin: "300px" });
      io.observe(playerHost);
    } else makePlayer();
  }

  /* ---------------- Latest release ---------------- */
  const latest = $("#latest-release");
  if (latest) {
    if (MUSIC.LATEST_RELEASE_ID) latest.innerHTML = `<iframe title="Latest release" src="https://open.spotify.com/embed/${MUSIC.LATEST_RELEASE_TYPE}/${MUSIC.LATEST_RELEASE_ID}?utm_source=generator" width="100%" height="352" loading="lazy" allow="encrypted-media; clipboard-write; fullscreen; picture-in-picture"></iframe>`;
    else latest.innerHTML = `<div class="embed-placeholder"><p><strong>Latest release goes here.</strong></p><p class="small muted">✏️ Paste the album or single ID into <code>LATEST_RELEASE_ID</code> at the top of music.js.</p></div>`;
  }

  /* ---------------- Stats (hand-updated JSON) ---------------- */
  (async function stats() {
    const band = $("#music-stats"); if (!band) return;
    let s = {};
    try { s = await (await fetch("assets/data/music-stats.json")).json(); } catch { /* keep dashes */ }
    const set = (key, val, fmt) => { const el = band.querySelector(`[data-stat="${key}"]`); if (!el) return; if (val == null || val === "") { el.textContent = "—"; return; } if (typeof val === "number") { el.dataset.count = val; el.textContent = "0"; } else el.textContent = fmt ? fmt(val) : val; };
    set("monthly_listeners", s.monthly_listeners); set("followers", s.followers); set("top_track_streams", s.top_track_streams);
    const tt = band.querySelector('[data-stat="top_track_title"]'); if (tt) tt.textContent = s.top_track_title || "—";
    const asOf = $("#stats-asof");
    if (asOf && s.as_of_date) asOf.textContent = "As of " + new Date(s.as_of_date + "T12:00:00").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
    if (s.top_track_title) $$("[data-top-title]").forEach((el) => { el.textContent = s.top_track_title; });
    if (JD.initCounters) JD.initCounters(band);
  })();

  /* ---------------- Top track spotlight ---------------- */
  const spot = $("#spotlight");
  function setSpotlight(playing) { if (spot) spot.classList.toggle("is-playing", !!playing); }
  if (spot) {
    const art = $(".spot-art", spot), btn = $(".spot-play", spot);
    if (MUSIC.TOP_TRACK_ID) {
      // cover art from Spotify's public oEmbed (no key needed)
      fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${MUSIC.TOP_TRACK_ID}`).then((r) => r.json()).then((o) => {
        if (o.thumbnail_url) art.innerHTML = `<img src="${esc(o.thumbnail_url)}" alt="Cover art" data-no-lightbox>`;
        if (o.title) $$("[data-top-title]").forEach((el) => { el.textContent = o.title; });
      }).catch(() => { /* keep the vinyl art */ });
    } else btn.dataset.fallback = "1";
    btn.addEventListener("click", async () => {
      const c = await makePlayer();
      $("#player-section")?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
      if (!c) return;
      if (MUSIC.TOP_TRACK_ID) c.loadUri(`spotify:track:${MUSIC.TOP_TRACK_ID}`);
      c.play();
    });
  }

  /* ---------------- On my headphones (now playing / last played) ---------------- */
  function ago(iso) {
    const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (sec < 90) return "just now";
    const m = Math.round(sec / 60); if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60); if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
    const d = Math.round(h / 24); return `${d} day${d > 1 ? "s" : ""} ago`;
  }
  const trackLink = (t) => `https://open.spotify.com/track/${encodeURIComponent(t.id)}`;
  async function loadListening() {
    const box = $("#listening"); if (!box) return;
    if (!MUSIC.LISTENING_ENDPOINT) { box.hidden = true; return; }
    try {
      const d = await (await fetch(MUSIC.LISTENING_ENDPOINT)).json();
      const recent = d.recent || [], main = d.now || recent[0];
      if (!main) { box.hidden = true; return; }
      const rest = recent.filter((t) => t !== main).slice(0, 4);
      const when = d.now ? `<span class="live-dot" aria-hidden="true"></span>Playing right now` : `Last played ${esc(ago(main.played_at))}`;
      box.innerHTML = `
        <span class="listen-title">On my headphones</span>
        <a class="listen-main" href="${trackLink(main)}" target="_blank" rel="noopener">
          ${main.image ? `<img src="${esc(main.image)}" alt="" width="64" height="64" loading="lazy">` : ""}
          <span class="listen-text"><span class="listen-when">${when}</span><strong>${esc(main.name)}</strong><span class="muted">${esc((main.artists || []).join(", "))}</span></span>
        </a>
        ${rest.length ? `<ol class="listen-list">${rest.map((t) => `<li><a href="${trackLink(t)}" target="_blank" rel="noopener">${esc(t.name)}</a> <span class="muted">${esc((t.artists || []).join(", "))} · ${esc(ago(t.played_at))}</span></li>`).join("")}</ol>` : ""}`;
      box.classList.toggle("is-live", !!d.now);
      box.hidden = false;
    } catch { box.hidden = true; }
  }
  loadListening();
  setInterval(() => { if (!document.hidden) loadListening(); }, 60000);

  /* ---------------- Add to my playlist ---------------- */
  const pl = $("#playlist-embed");
  if (pl) pl.innerHTML = MUSIC.PLAYLIST_ID
    ? `<iframe title="Visitor playlist" src="https://open.spotify.com/embed/playlist/${MUSIC.PLAYLIST_ID}?utm_source=generator" width="100%" height="452" loading="lazy" allow="encrypted-media; clipboard-write; fullscreen; picture-in-picture"></iframe>`
    : `<div class="embed-placeholder"><p><strong>The visitor playlist goes here.</strong></p><p class="small muted">✏️ Set <code>PLAYLIST_ID</code> in music.js.</p></div>`;

  const live = !!(MUSIC.SEARCH_ENDPOINT && MUSIC.ADD_ENDPOINT);
  const searchBox = $("#song-search"), suggestBox = $("#song-suggest");
  if (live) checkWorker(); else showSuggestOnly();

  async function checkWorker() {
    try { const r = await fetch(MUSIC.SEARCH_ENDPOINT + "?q=ab", { method: "GET" }); if (!r.ok && r.status >= 500) throw 0; setupSearch(); }
    catch { showSuggestOnly(); }
  }
  function showSuggestOnly() { if (searchBox) searchBox.hidden = true; if (suggestBox) suggestBox.hidden = false; $("#suggest-intro") && ($("#suggest-intro").textContent = "Adding straight to my playlist isn't available here right now, but you can still suggest a song and I'll add it myself."); }

  let turnstileToken = "";
  function setupTurnstile() {
    if (!MUSIC.TURNSTILE_SITE_KEY) return;
    const slot = $("#turnstile-slot"); if (!slot) return;
    window.onTurnstileLoad = () => { try { window.turnstile.render(slot, { sitekey: MUSIC.TURNSTILE_SITE_KEY, callback: (t) => { turnstileToken = t; }, "expired-callback": () => { turnstileToken = ""; } }); } catch { /* ignore */ } };
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad"; s.async = true; document.head.appendChild(s);
  }

  function setupSearch() {
    searchBox.hidden = false; suggestBox.hidden = false;
    setupTurnstile();
    const input = $("#song-q"), list = $("#song-results"), status = $("#song-status");
    let timer = 0, lastQ = "", seq = 0;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) { list.innerHTML = ""; status.textContent = q ? "Keep typing…" : ""; return; }
      timer = setTimeout(() => search(q), 400);   // debounce
    });
    async function search(q) {
      if (q === lastQ) return; lastQ = q; const my = ++seq;
      status.textContent = "Searching…";
      try {
        const r = await fetch(`${MUSIC.SEARCH_ENDPOINT}?q=${encodeURIComponent(q)}`);
        const data = await r.json();
        if (my !== seq) return;
        const tracks = (data.tracks || []).slice(0, 10);
        status.textContent = tracks.length ? "" : "No songs found. Try another spelling, or suggest it below.";
        list.innerHTML = tracks.map((t) => `<li class="song" data-id="${esc(t.id)}">
            <img src="${esc(t.image || "")}" alt="" loading="lazy" data-no-lightbox>
            <span class="song-meta"><strong>${esc(t.name)}${t.explicit ? ' <abbr class="e-badge" title="Explicit">E</abbr>' : ""}</strong><span>${esc((t.artists || []).join(", "))}</span></span>
            ${t.explicit && MUSIC.BLOCK_EXPLICIT ? '<span class="song-state">Not allowed</span>' : `<button type="button" class="btn btn-sm song-add">Add</button>`}
          </li>`).join("");
      } catch { status.textContent = "Search isn't working right now. You can suggest a song below instead."; }
    }
    list.addEventListener("click", (e) => { const b = e.target.closest(".song-add"); if (b) add(b.closest(".song"), b); });
  }

  function limits() {
    const now = Date.now(), last = +(ss.get("jd-pl-last") || 0), count = +(ss.get("jd-pl-count") || 0);
    if (count >= MUSIC.MAX_PER_SESSION) return `That's ${MUSIC.MAX_PER_SESSION} songs this visit. Thanks! Come back another time.`;
    if (now - last < MUSIC.COOLDOWN_S * 1000) return `Slow down a bit: wait ${Math.ceil((MUSIC.COOLDOWN_S * 1000 - (now - last)) / 1000)} s.`;
    return "";
  }
  async function add(row, btn) {
    if ($("#song-hp").value) return;                          // honeypot
    const id = row.dataset.id, state = (html, cls) => { btn.outerHTML = `<span class="song-state ${cls || ""}">${html}</span>`; };
    const wait = limits(); if (wait) { flash(row, wait); return; }
    if (MUSIC.TURNSTILE_SITE_KEY && !turnstileToken) { flash(row, "Please complete the check below first."); return; }
    btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Adding';
    try {
      const r = await fetch(MUSIC.ADD_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trackId: id, token: turnstileToken }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        ss.set("jd-pl-last", String(Date.now())); ss.set("jd-pl-count", String(+(ss.get("jd-pl-count") || 0) + 1));
        state("Added!", "is-added"); dropRecord(row); loadRecent();
      } else if (data.error === "already_added") state("Already in the playlist", "is-same");
      else if (data.error === "rate_limited") { btn.disabled = false; btn.textContent = "Add"; flash(row, "Slow down a bit. Try again in a minute."); }
      else throw new Error(data.error || "failed");
      if (window.turnstile && MUSIC.TURNSTILE_SITE_KEY) { try { window.turnstile.reset(); } catch { /* ignore */ } turnstileToken = ""; }
    } catch {
      btn.outerHTML = `<span class="song-state is-fail">Couldn't add <button type="button" class="btn btn-sm song-suggest-it">Suggest it instead</button></span>`;
      $(".song-suggest-it", row).addEventListener("click", () => {
        const f = $("#suggest-form"); f.elements.song.value = `${$("strong", row).textContent.replace(/\s*E$/, "")} — ${$(".song-meta span", row).textContent}`;
        f.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" }); f.elements.song.focus({ preventScroll: true });
      });
    }
  }
  function flash(row, msg) { let n = $(".song-flash", row); if (!n) { n = document.createElement("span"); n.className = "song-flash"; row.appendChild(n); } n.textContent = msg; clearTimeout(n._t); n._t = setTimeout(() => n.remove(), 3500); }
  function dropRecord(row) {
    const stack = $("#record-stack"); if (!stack || reduced()) return;
    const r = row.getBoundingClientRect(), s = stack.getBoundingClientRect();
    const rec = document.createElement("span"); rec.className = "flying-record"; document.body.appendChild(rec);
    rec.animate([{ transform: `translate(${r.right - 60}px, ${r.top}px) rotate(0)` }, { transform: `translate(${s.left + s.width / 2 - 20}px, ${s.top - 10}px) rotate(540deg)` }], { duration: 900, easing: "cubic-bezier(.5,-0.3,.6,1)" }).finished.then(() => {
      rec.remove();
      const d = document.createElement("span"); d.className = "stack-disc"; stack.appendChild(d);
      $$(".stack-disc", stack).slice(0, -6).forEach((x) => x.remove());
    });
  }

  async function loadRecent() {
    const t = $("#recent-ticker"); if (!t || !MUSIC.RECENT_ENDPOINT) { if (t) t.closest(".recent-wrap").hidden = true; return; }
    try {
      const data = await (await fetch(MUSIC.RECENT_ENDPOINT)).json();
      const items = (data.tracks || []).slice(0, 10);
      if (!items.length) { t.closest(".recent-wrap").hidden = true; return; }
      const row = items.map((x) => `<span>${esc(x.name)} <em>${esc((x.artists || []).join(", "))}</em></span>`).join("");
      t.innerHTML = `<div class="ticker-track">${row}${row}</div>`;
      t.closest(".recent-wrap").hidden = false;
    } catch { t.closest(".recent-wrap").hidden = true; }
  }
  loadRecent();

  // Suggest a song (Formspree, or email fallback)
  const sf = $("#suggest-form");
  if (sf) sf.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(sf), song = (f.get("song") || "").trim(), msg = $("#suggest-msg");
    if (f.get("_gotcha")) return;
    if (song.length < 2) { msg.textContent = "Type a song and artist first."; return; }
    const wait = limits(); if (wait) { msg.textContent = wait; return; }
    if (!MUSIC.SUGGEST_ENDPOINT) {
      location.href = `mailto:${email}?subject=${encodeURIComponent("Song suggestion for the playlist")}&body=${encodeURIComponent(song + (f.get("from") ? "\n\nFrom: " + f.get("from") : ""))}`;
      msg.textContent = "Your email app should open with the suggestion ready to send."; return;
    }
    try {
      const r = await fetch(MUSIC.SUGGEST_ENDPOINT, { method: "POST", headers: { Accept: "application/json" }, body: f });
      if (!r.ok) throw 0;
      ss.set("jd-pl-last", String(Date.now()));
      sf.reset(); msg.textContent = "Thanks! I'll give it a listen."; dropRecord(sf);
    } catch { msg.textContent = `Couldn't send that. You can email it to ${email}.`; }
  });
})();
