# Jeffrey Duong · ePortfolio

Personal portfolio site for recruiters (robotics / mechatronics roles) and my UBC capstone ePortfolio.
Plain HTML, CSS and JavaScript. No frameworks, no build step.

> **Build status:** Stage 1 of 6 is done (shared design, navigation, Home, About).
> The other pages are placeholder pages, so every nav link already works.

## Run locally

1. Open this folder in **VS Code**.
2. Install the **Live Server** extension (Ritwick Dey).
3. Right-click `index.html` and choose **Open with Live Server**.

Use Live Server rather than double-clicking the file. Later stages load JSON files, and browsers
block that from `file://`.

## Where to edit things

| What | Where |
|---|---|
| Colors, fonts, spacing, corner radius | `:root` block at the top of `style.css` |
| Links (LinkedIn, Spotify, GitHub, email, resume PDF), feature switches, keyboard shortcuts | `CONFIG` at the top of `script.js` |
| Nav menu items | `NAV` in `script.js` (the header and footer are built from it on every page) |
| Home section order | Move the `<section>` blocks inside `#home-sections` in `index.html` |
| Hero card deck (swipe/click) | `.deck-card` items in `index.html` |
| Under the sea mode creatures | `CREATURES` and `SEA_SVG` in `script.js` |
| Home and About text | `index.html`, `about.html` (look for `✏️` comments) |
| Skills and "where I used it" tooltips | `about.html`, skills grid |
| Resume PDF | Replace `assets/docs/Jeffrey_Duong_Resume.pdf`, keeping the same filename |

### Swapping images
Every placeholder image is labelled with its filename and size. To replace one, save your photo
**with the same filename** in the same folder and it shows up automatically (JPG, ~1600px wide max, under 400 KB).

```
assets/images/home/hero-auv-pool.jpg        Home hero (portrait, 1200×1500)
assets/images/home/auv-pool-wide.jpg        Robotics hotspots + compare "after"
assets/images/home/auv-cad-render.jpg       Compare "before" (match the pool photo's framing)
assets/images/home/card-capstone-kaltire.jpg
assets/images/home/card-invista-deflector.jpg
assets/images/projects/*.jpg                More-projects strip
assets/images/about/headshot-1.jpg / -2.jpg About (second one shows on hover)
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
`h` Home · `a` About · `c` Capstone · `p` Projects · `g` Playground · `m` Music · `r` Resume · `?` help

Under the sea mode: toggle it in the footer (tug boat, fish, jellyfish, bubbles).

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

## Playground (playground.html + playground.js)

- Three demos, each with a "Plain English" / "For engineers" caption: gear ratios (drag the driver gear to crank it), the dropper drop (RK4 with drag and buoyancy for a 4 cm sphere, Cd = 0.47), and Pilot the AUV (canvas game).
- Tunable numbers (gate and buoy positions, penalties, idler size, ball size, Cd) sit in a `CONFIG` block at the top of each demo in `playground.js`.
- The game never starts on its own, has a visible Pause button, and pauses itself when scrolled off screen or when the tab is hidden. Best time is kept in the browser (`jd-auv-best`). While a run is active, WASD and arrow keys go to the game, not to the site's page shortcuts.

## Coming in later stages
- Stage 2: Capstone Project Entry and Reflection
- Stage 3: Projects (from `assets/data/projects.json`), Resume and Contact
- Stage 5: Music (`music.js`) and the Spotify Cloudflare Worker (`worker/spotify-worker.js`)
- Stage 6: Live features (`realtime.js`, Firebase), with security rules documented here

## Collaboration
- Work on a branch (`git checkout -b stage-2-capstone`), open a pull request, merge into `main`.
- **Never commit secrets** (Spotify client secret, refresh token, Firebase admin keys). Front-end files are public.
  Secrets live only as Cloudflare Worker environment secrets.
