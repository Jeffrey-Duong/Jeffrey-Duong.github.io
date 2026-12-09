# Jeffrey Duong · ePortfolio

Personal portfolio site for recruiters (robotics / mechatronics roles) and my UBC capstone ePortfolio.
Plain HTML, CSS and JavaScript. No frameworks, no build step.

> **Build status:** all six stages are built. What changed in the cleanup pass, and what still needs your input,
> is listed in [CHANGELOG.md](CHANGELOG.md).

## Run locally

1. Open this folder in **VS Code**.
2. Install the **Live Server** extension (Ritwick Dey).
3. Right-click `index.html` and choose **Open with Live Server**.

Use Live Server rather than double-clicking the file. Later stages load JSON files, and browsers
block that from `file://`.

## Where to edit things

| What | Where |
|---|---|
| Colors, fonts, spacing, corner radius | `:root` block at the top of `style.css` (`--fill` is the accessible button/pill green) |
| Links, email, resume PDF, Formspree, feature switches, "Updated" date, Firebase config | `CONFIG` at the top of `script.js` |
| Nav menu items | `NAV` in `script.js` (the header and footer are built from it on every page) |
| Home section order and text | `index.html` (move the `<section>` blocks inside `#home-sections`; look for `✏️`) |
| Hero card deck (swipe/click) | `.deck-card` items in `index.html` |
| About text, skills and "where I used it" tooltips | `about.html` |
| Capstone entry and reflection | `capstone-entry.html`, `capstone-reflection.html`, schedule/risks in `assets/data/capstone.json` |
| Projects (cards and detail panels) | `assets/data/projects.json` |
| Resume timeline | `resume.html` (each role's bullets and `data-skills`) |
| Resume PDF | Replace `assets/docs/Jeffrey_Duong_Resume.pdf`, keeping the same filename |
| Music IDs, playlist and Worker endpoints | `MUSIC` at the top of `music.js` |
| Music stats | `assets/data/music-stats.json` (by hand, monthly) |
| FEM solver presets, materials, sections | top of Part 2 in `solver.js` |
| Tank, sub and drop-zone behaviour | `SEA`, `TANK`, `BOX_SEL` in `playground.js` |
| Under the sea mode creatures | `CREATURES` and `SEA_SVG` in `script.js` |
| Share preview image (LinkedIn, iMessage...) | `assets/images/og-card.jpg` (1200×630) and the `og:` tags in each page's `<head>` |
| Search engines | `sitemap.xml`, `robots.txt` (update the dates/URLs if pages change) |

### Swapping images
To replace a photo, save yours **with the same filename** in the same folder and it shows up automatically
(JPG, about 1600 px on the long side, under 400 KB). Images in the HTML have `width`/`height` attributes so the page
doesn't jump while they load: if you swap in a photo with a different shape, update those two numbers too
(or delete them).

Placeholders still waiting for real files:
```
assets/images/capstone/evo-*.jpg, fea-case*.jpg, turntable/frame-###.jpg   Capstone (planned, added as the project progresses)
assets/images/capstone/video-test-1-poster.jpg                           Capstone test video poster
```

## Reusable components (use them on any page)

```html
<!-- Drag-to-compare -->
<div class="compare" data-label-before="CAD" data-label-after="Built">
  <img src="before.jpg" alt="..."><img src="after.jpg" alt="...">
</div>

<!-- Photo hotspots: --x / --y are percentages of the image -->
<div class="hotspots">
  <img src="photo.jpg" alt="...">
  <button class="hotspot" style="--x:30%;--y:40%" data-note="What this shows">1</button>
</div>

<!-- Scrubber through stages -->
<div class="scrubber" data-alt="Design evolution"
     data-frames='[{"src":"a.jpg","label":"Sketch","caption":"...","changed":"..."}]'></div>

<!-- Scrubber through an image sequence (CAD turntable): ### = 001, 002, ... -->
<div class="scrubber" data-alt="CAD model" data-sequence="assets/images/cad/turn-###.jpg" data-frame-count="36"></div>
```

Other helpers: add `class="reveal"` to fade in on scroll, `class="tilt"` to tilt a card,
`data-count="30" data-suffix="%"` to count up a number. Every `<img>` opens in the lightbox
(caption comes from its `<figcaption>`, otherwise its `alt`). Add `data-no-lightbox` to opt out.

## Keyboard shortcuts
`h` Home · `a` About · `c` Capstone · `p` Projects · `m` Music · `r` Resume · `?` help

Under the sea mode: toggle it in the footer (tug boat, fish, jellyfish, bubbles, and the dropper mission sub).

Easter eggs: click the logo gear several times quickly, or type the Konami code (↑ ↑ ↓ ↓ ← → ← → B A).

## Deploy on GitHub Pages

1. Create a repo (for a site at `https://USERNAME.github.io`, name the repo `USERNAME.github.io`).
2. Push this folder to the `main` branch.
3. Repo **Settings → Pages → Build and deployment → Deploy from a branch → main / (root)**.
4. After a minute the site is live. Update `CONFIG.links.github` in `script.js` to your profile.

## FEM solver (solver.html + solver.js)

- **Engine:** the top half of `solver.js` (`femSolve`) is a straight port of the MATLAB script in `assets/docs/fem_solver.m`: same DOF numbering (frame nodes 3 DOFs, truss-only nodes 2), same element matrices, same inclined-support rotation, same sign conventions. Units are kN, m, kN·m.
- **Presets, materials, sections:** edit `PRESETS`, `MATERIALS` and `SECTIONS` near the top of Part 2 in `solver.js`. Coordinates in m, loads in kN, y up.
- **Verification:** `assets/data/solver-reference.json` holds the output of the MATLAB test case (roller at node 3 on flat ground, `alpha = 0`), produced by a numpy port of the same script. The page solves the same case and shows the largest difference. If you run the real `.m` file, you can paste MATLAB's printed numbers into that file (same field names) to compare against MATLAB itself.
- **Mechanisms:** when the stiffness matrix is singular, the solver uses the factorisation it already has to work out the motion the structure is free to make, and animates it.
- **Capacity check / load test:** a simplified extra, not part of the MATLAB version (axial + bending stress vs yield, Euler buckling with K = 1). Numbers are rounded.
- **Share links:** the structure is stored in the URL after `#s=` so any drawing can be shared. `solver.html?preset=challenge` opens a preset directly.
- **Copy as MATLAB input** writes the canvas out as the INPUT DATA block of the original script.

## Projects, Resume, Contact (Stage 3)

- **Projects** (`projects.html` + `projects.js`): every card comes from `assets/data/projects.json`. Add a project by adding one entry (see the `_readme` note at the top of that file). Category chips filter; skill chips highlight matching cards; clicking a card opens a panel with Problem / What I did / Results, photos (click to enlarge), sliders and links. Links: `projects.html?project=auv`, `?skill=SolidWorks`, `?cat=Robotics`.
- **Skill chips** show the list in `SKILL_ORDER` at the top of `projects.js`. The same chips on the Resume page highlight roles (each role's `data-skills` in `resume.html`). About-page skill links land on these filters.
- **Resume** (`resume.html`): edit roles directly in the HTML (title, org, dates, bullets, `data-skills`). Hover, focus or tap a role to expand it. The PDF is `assets/docs/Jeffrey_Duong_Resume.pdf`: a web copy of the Word resume with the phone number replaced by the LinkedIn URL. Replace the file (same name) to update it.
- **Contact** (`contact.html` + `contact.js`): link cards use `CONFIG.links`. The form posts to `CONFIG.links.formspree` once you paste a Formspree endpoint in `script.js`. Until then it opens the visitor's email app with the message filled in. Honeypot field included, no phone number anywhere. The guestbook arrives with Stage 6.

## Playground (playground.js, runs on every page)

There is no separate Playground page. `script.js` loads `playground.js` on every page:
- **Under the sea mode on: Dropper mission.** The AUV follows your cursor (or the arrow keys, which scroll the page when you push against the top or bottom edge). A sonar ping marks a drop zone on one of the page's cards, and an arrow points to it when it's off screen. Dodge the sea creatures, get above the zone and press Space (or Drop). Best time is kept in the browser (`jd-sea-best`). "Park the sub" turns it off until you relaunch it.
- **Under the sea mode off: the tank.** It drives around the outside of cards, jumps down to the next card when it leaves the screen, and near the footer pops a comic speech bubble suggesting Under the sea mode ("Dive in" switches it on).
- The sub keeps its spot in the page when you scroll, then glides back to the cursor. Resting the cursor near the top or bottom edge scrolls the page.
- The tank's gun tracks the cursor. A paper target stands on one of the cards: click it to fire (hits are counted in `jd-tank-hits`).
- Switching modes plays a short wave of water across the screen (`setOcean` in `script.js`), skipped for reduced motion.
- When the tank ends up off screen it parachutes in from under the menu bar and drifts down until it lands on a card, photo, video, button or chip (or the footer). When you switch Under the sea mode on, the sub appears straight away and rides in over the water wave.
- Tune it in the `SEA`, `TANK` and `BOX_SEL` constants at the top of `playground.js`. Switch either off with `CONFIG.features.seaMission` / `CONFIG.features.tank` in `script.js`. The tank is off for reduced motion.
- Any button with `data-dive` switches Under the sea mode on (used on Home).

## Music (Stage 5)

- `music.html` + `music.js`. Every ID and endpoint is in the `MUSIC` block at the top of `music.js`: artist ID, `LATEST_RELEASE_ID`, `TOP_TRACK_ID`, `PLAYLIST_ID`, the Worker endpoints, the Turnstile site key and `BLOCK_EXPLICIT`.
- The Spotify player loads only when it scrolls near and never autoplays. The vinyl spins while something plays. "Play it" on the top-track card loads that track into the player (Spotify iFrame API).
- Stats come from `assets/data/music-stats.json`. **Update it by hand once a month** from Spotify for Artists (no scraping, no API calls); `null` shows a dash, and `as_of_date` is shown on the page.
- "Add to the playlist": search (400 ms debounce, 2+ letters, up to 10 results, E badge), Add with clear states (adding, Added!, already in the playlist, slow down, couldn't add → suggest it instead), a "Recently added" ticker, honeypot, optional Turnstile, and a per-browser limit (one add every 20 s, 5 per visit). With the endpoints empty or unreachable, visitors only see the "Suggest a song" form (Formspree via `SUGGEST_ENDPOINT`, or email).
- The Spotify secrets live only in the Cloudflare Worker: see `worker/README.md` for the full setup (Spotify app, one-time authorization, deploy, paste the URL).

## Live features (Stage 6)

`realtime.js` adds "N online now" and a visit counter to the footer, live cursors on Home and Music (with a "Show other visitors" toggle in the footer, off by default on touch devices and for reduced motion), and the guestbook on the Contact page. Until Firebase is configured, all of it stays hidden.

**Set up Firebase (free tier):**
1. https://console.firebase.google.com → Add project.
2. Build → **Realtime Database** → Create database (locked mode).
3. Build → **Authentication** → Sign-in method → enable **Anonymous**.
4. Project settings → Your apps → Web app → copy the config into `CONFIG.realtime.firebase` in `script.js` (apiKey, authDomain, databaseURL, projectId, appId). This web config is public by design: the rules below are what protect the data.
5. Realtime Database → **Rules** → paste the contents of `database.rules.json` → Publish.

**What the rules enforce:** visitors are anonymous random IDs; each can only write their own presence and cursor entries, with strict field types and sizes; cursors only on the home and music pages; the visit counter can only go up by one; guestbook notes go to `guestbook/pending` (nobody can read it), must be 2 to 140 characters, and each visitor can post at most once every 10 minutes (server-checked through `guestbook/lastPost`). Only `guestbook/approved` is public.

**Approving guestbook notes:** in the Firebase console, open `guestbook/pending`, copy a note's fields (`m`, `n`, `t`) into a new child under `guestbook/approved`, then delete it from pending.

**Privacy:** no IP addresses or names are stored (except what someone chooses to type in the guestbook). Cursor and presence entries are removed when a visitor leaves. The visit counter uses a once-a-day flag in the visitor's own browser.

**Trying it without Firebase:** set `CONFIG.realtime.provider = "local"` and open the site in two tabs: they'll see each other's cursors and count. Switch it back to `"firebase"` before deploying.

## Collaboration
- Work on a branch (`git checkout -b stage-2-capstone`), open a pull request, merge into `main`.
- **Never commit secrets** (Spotify client secret, refresh token, Firebase admin keys). Front-end files are public.
  Secrets live only as Cloudflare Worker environment secrets.
