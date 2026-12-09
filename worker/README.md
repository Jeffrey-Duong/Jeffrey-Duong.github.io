# Spotify Worker (Music page "Add to the playlist")

A small Cloudflare Worker that searches Spotify and adds songs to your public playlist.
It holds the Spotify secrets so the website never does. The site works without it:
with the endpoints left empty in `music.js`, visitors only see the "Suggest a song" form.

## 1. Create a Spotify app (once)
1. Go to https://developer.spotify.com/dashboard → **Create app**.
2. Redirect URI: `http://127.0.0.1:8888/callback` (only used once, below).
3. Note the **Client ID** and **Client secret**. Never put these in the website or the repo.

## 2. Authorize once to get a refresh token
1. In a browser, open (replace `CLIENT_ID`):
   `https://accounts.spotify.com/authorize?client_id=CLIENT_ID&response_type=code&redirect_uri=http%3A%2F%2F127.0.0.1%3A8888%2Fcallback&scope=playlist-modify-public%20playlist-read-private%20user-read-recently-played%20user-read-currently-playing`
   (The last two let the Music page show "On my headphones": what you're playing now and played last. Set `SHOW_LISTENING` to `false` to turn that off.)
2. Log in with the account that owns the playlist and approve.
3. Copy only the part after `code=` and before any `&`. The browser goes to `http://127.0.0.1:8888/callback?code=...` (the page won't load, that's fine). Copy the `code`.
4. Swap it for tokens in a terminal (replace the three values):
   ```bash
   curl -X POST https://accounts.spotify.com/api/token \
     -u CLIENT_ID:CLIENT_SECRET \
     -d grant_type=authorization_code -d code=THE_CODE \
     -d redirect_uri=http://127.0.0.1:8888/callback
   ```
5. Copy `refresh_token` from the reply.
   ⚠️ Refresh tokens can stop working. Set a calendar reminder (about every 6 months) to repeat this step.

## 3. Deploy the Worker
```bash
cd worker
cp wrangler.toml.example wrangler.toml      # then fill in PLAYLIST_ID and ALLOWED_ORIGIN
npx wrangler login
npx wrangler secret put SPOTIFY_CLIENT_ID
npx wrangler secret put SPOTIFY_CLIENT_SECRET
npx wrangler secret put SPOTIFY_REFRESH_TOKEN
npx wrangler secret put TURNSTILE_SECRET     # optional, only if you use Turnstile
npx wrangler deploy
```
Optional but recommended: create a KV namespace (`npx wrangler kv namespace create RATE`) and add it to
`wrangler.toml` so rate limits work across all Worker instances.

## 4. Connect the site
At the top of `music.js`, paste your Worker URL into the endpoints:
```js
SEARCH_ENDPOINT: "https://spotify-worker.<you>.workers.dev/search",
ADD_ENDPOINT:    "https://spotify-worker.<you>.workers.dev/add",
RECENT_ENDPOINT: "https://spotify-worker.<you>.workers.dev/recent",
PLAYLIST_ID:     "<the same playlist id>",
```
Optional: a Cloudflare Turnstile **site key** (public) in `TURNSTILE_SITE_KEY`, with its secret in the Worker.

## What it protects against
- Only your site's origin can call it from a browser (CORS + origin check).
- Track IDs are validated; duplicates are rejected (`already_added`); the playlist is capped (`playlist_full`).
- Each visitor gets a few adds per hour (`rate_limited`), keyed by a hash of their IP. Raw IPs are never stored.
- Optional captcha (`captcha_failed`) and explicit-song blocking (`blocked`).
- The site adds its own limits too: one add every 20 s and 5 per visit.
