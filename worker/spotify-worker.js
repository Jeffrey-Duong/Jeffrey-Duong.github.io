/* =====================================================================
   spotify-worker.js · Cloudflare Worker for the Music page playlist
   Deployed separately from the website (see worker/README.md).

   Endpoints
     GET  /search?q=...      → { tracks: [{ id, name, artists, image, explicit }] }
     POST /add  {trackId, token} → { ok: true } | { error: "<code>" }
     GET  /recent            → { tracks: [{ id, name, artists, added_at }] } (last 10)

   Error codes the site understands
     already_added · rate_limited · blocked · playlist_full · captcha_failed · bad_request · spotify_error

   Secrets (set with `wrangler secret put NAME`, never in code or the repo)
     SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN, TURNSTILE_SECRET (optional)
   Plain variables (wrangler.toml [vars])
     PLAYLIST_ID, ALLOWED_ORIGIN (e.g. https://jeffrey-duong.github.io), BLOCK_EXPLICIT ("true"/"false"),
     MAX_PLAYLIST (default 300), ADDS_PER_HOUR (per visitor, default 5),
     SHOW_LISTENING ("true"/"false", default true: share what I'm playing and played last)
   Optional KV binding
     RATE: stores hourly counters under a SHA-256 hash of the visitor's IP (the IP itself is never stored)
       and the cached access token. Without it, limits are per Worker instance only.

   ⚠️ Refresh tokens can stop working (revoked, app changes, or after long gaps; budget for ~6 months).
      Put a calendar reminder to re-authorize and update SPOTIFY_REFRESH_TOKEN.
   ===================================================================== */

const API = "https://api.spotify.com/v1";
const TRACK_ID = /^[A-Za-z0-9]{22}$/;
let memToken = null;               // { value, exp }
const memRate = new Map();         // fallback rate limit when there's no KV

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "null",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    // Only the site itself may call this Worker from a browser
    if (origin && !allowed.includes(origin)) return json({ error: "blocked" }, 403);

    const url = new URL(request.url);
    try {
      if (url.pathname === "/search" && request.method === "GET") return json(await search(env, url.searchParams.get("q") || ""));
      if (url.pathname === "/recent" && request.method === "GET") return json(await recent(env));
      if (url.pathname === "/listening" && request.method === "GET") return json(await listening(env));
      if (url.pathname === "/add" && request.method === "POST") {
        let body = {};
        try { body = await request.json(); } catch { return json({ error: "bad_request" }, 400); }
        const res = await add(env, request, body);
        return json(res, res.ok ? 200 : res.error === "rate_limited" ? 429 : 400);
      }
      return json({ error: "bad_request" }, 404);
    } catch (e) {
      return json({ error: "spotify_error" }, 502);
    }
  },
};

/* ---------------- Spotify auth (refresh token → access token) ---------------- */
async function token(env) {
  const now = Date.now();
  if (memToken && memToken.exp > now + 60000) return memToken.value;
  if (env.RATE) {
    const cached = await env.RATE.get("spotify_token", "json");
    if (cached && cached.exp > now + 60000) { memToken = cached; return cached.value; }
  }
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`) },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: env.SPOTIFY_REFRESH_TOKEN }),
  });
  if (!r.ok) throw new Error("token");
  const d = await r.json();
  memToken = { value: d.access_token, exp: now + (d.expires_in || 3600) * 1000 };
  if (env.RATE) await env.RATE.put("spotify_token", JSON.stringify(memToken), { expirationTtl: Math.max(60, (d.expires_in || 3600) - 120) });
  return memToken.value;
}
async function sp(env, path, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { ...(init.headers || {}), Authorization: "Bearer " + (await token(env)) } });
  if (!r.ok) throw new Error("spotify " + r.status);
  const text = await r.text();               // some write calls reply with an empty body
  return text ? JSON.parse(text) : {};
}
const simplify = (t) => ({ id: t.id, name: t.name, artists: (t.artists || []).map((a) => a.name), image: ((t.album && t.album.images) || []).slice(-1)[0]?.url || "", explicit: !!t.explicit });

/* ---------------- Endpoints ---------------- */
async function search(env, q) {
  q = q.trim().slice(0, 80);
  if (q.length < 2) return { tracks: [] };
  const d = await sp(env, `/search?type=track&limit=10&q=${encodeURIComponent(q)}`);
  return { tracks: (d.tracks?.items || []).map(simplify) };
}

async function playlistItems(env) {
  // Spotify renamed /playlists/{id}/tracks to /items in February 2026 (each entry's song is now under "item")
  const items = []; let next = `/playlists/${env.PLAYLIST_ID}/items?limit=50`;
  while (next && items.length < 2000) {
    const d = await sp(env, next);
    for (const i of d.items || []) items.push({ added_at: i.added_at, track: i.item || i.track || null });
    next = d.next ? d.next.replace(API, "") : null;
  }
  return items;
}
async function recent(env) {
  const items = await playlistItems(env);
  return { tracks: items.filter((i) => i.track).sort((a, b) => (a.added_at < b.added_at ? 1 : -1)).slice(0, 10).map((i) => ({ id: i.track.id, name: i.track.name, artists: (i.track.artists || []).map((a) => a.name), added_at: i.added_at })) };
}

// What I'm playing now and what I played last (needs the user-read-currently-playing and
// user-read-recently-played scopes on the refresh token). Only song, artist, cover and time go out.
async function listening(env) {
  if (String(env.SHOW_LISTENING || "true") !== "true") return { now: null, recent: [] };
  let now = null;
  const recentList = [];
  try {
    const cur = await sp(env, "/me/player/currently-playing");      // empty reply = nothing playing
    if (cur && cur.is_playing && cur.item && cur.currently_playing_type === "track") now = simplify(cur.item);
  } catch { /* missing scope or nothing to show */ }
  try {
    const d = await sp(env, "/me/player/recently-played?limit=10");
    const seen = new Set();
    for (const i of d.items || []) {
      if (!i.track || seen.has(i.track.id) || (now && i.track.id === now.id)) continue;
      seen.add(i.track.id); recentList.push({ ...simplify(i.track), played_at: i.played_at });
      if (recentList.length >= 5) break;
    }
  } catch { /* missing scope */ }
  return { now, recent: recentList };
}

async function add(env, request, body) {
  const id = String(body.trackId || "");
  if (!TRACK_ID.test(id)) return { error: "bad_request" };

  // Captcha (Cloudflare Turnstile), when a secret is configured
  if (env.TURNSTILE_SECRET) {
    const v = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(body.token || ""), remoteip: request.headers.get("CF-Connecting-IP") || "" }) }).then((r) => r.json()).catch(() => ({}));
    if (!v.success) return { error: "captcha_failed" };
  }

  // Per-visitor hourly limit, keyed by a hash of the IP (raw IPs are never stored)
  const limit = +(env.ADDS_PER_HOUR || 5);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const hour = Math.floor(Date.now() / 3600000);
  const key = `rate:${hour}:${await sha256(ip + ":" + (env.PLAYLIST_ID || ""))}`;
  const used = env.RATE ? +(await env.RATE.get(key) || 0) : memRate.get(key) || 0;
  if (used >= limit) return { error: "rate_limited" };

  const track = await sp(env, `/tracks/${id}`);
  if (String(env.BLOCK_EXPLICIT) === "true" && track.explicit) return { error: "blocked" };

  const items = await playlistItems(env);
  if (items.some((i) => i.track && i.track.id === id)) return { error: "already_added" };
  if (items.length >= +(env.MAX_PLAYLIST || 300)) return { error: "playlist_full" };

  await sp(env, `/playlists/${env.PLAYLIST_ID}/items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uris: [`spotify:track:${id}`] }) });
  if (env.RATE) await env.RATE.put(key, String(used + 1), { expirationTtl: 3700 }); else memRate.set(key, used + 1);
  return { ok: true };
}

async function sha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
