/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · playground.js  (loaded on every page by script.js)
   The playground lives inside the site instead of on its own page:
     • Under the sea mode ON  → "Dropper mission": the AUV follows your cursor
       (or arrow keys). Follow the sonar ping to the drop zone, dodge the sea
       creatures, and press Space (or Drop) to release the marker straight down.
     • Under the sea mode OFF → a little tank drives around the outside of the
       cards. When it leaves the screen it jumps down to the next one, and near
       the bottom of the page it suggests trying Under the sea mode.
   ✏️  Tunable numbers are in SEA and TANK below. Switch either feature off in
       CONFIG.features (script.js): seaMission, tank.
   ===================================================================== */
(function () {
  "use strict";
  const JD = window.JD || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = JD.store || { get: () => null, set: () => {} };
  const features = (JD.CONFIG && JD.CONFIG.features) || {};
  const html = document.documentElement;
  const reduced = () => (JD.prefersReducedMotion ? JD.prefersReducedMotion() : matchMedia("(prefers-reduced-motion: reduce)").matches);
  const oceanOn = () => html.dataset.ocean === "on";
  const navH = () => ($(".site-header")?.getBoundingClientRect().bottom || 68);
  const fmt = (v, dp = 1) => v.toLocaleString("en-CA", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const nudge = (dy) => scrollBy({ top: dy, behavior: "instant" });   // the site uses smooth scrolling; game scrolling must not queue animations
  const INTERACTIVE = "a, button, input, textarea, select, label, summary, [contenteditable], [role='button'], .fem-stage, canvas";

  // ✏️ Cards and boxes the tank drives around (and the drop zone can sit on)
  const BOX_SEL = [".card", ".stat", ".summary-card", ".wrap-card", ".skill-group", ".itl-card", ".refl-q", ".depth-demo",
    ".resume-snap", ".looking-box", ".code-band", ".photo-card", ".compare", ".hotspots", ".option-card", ".reveal-card",
    ".fem-app", ".fem-details", ".fem-verify", ".fem-eq", ".gantt", ".risk-matrix", ".life-photo", ".clip", ".stub .container",
    // photos, videos, buttons and chips are landing spots too
    "main img", "main video", ".yt-loop", ".photo-deck", ".headshot", ".sketch", ".btn", ".chip", ".footer-icons a", ".hotspot"].join(",");
  const SKIP = ".site-header, .subtabs, .modal, [hidden], .is-extra, .fun-layer, .resume-fab, .sea-hud, .deck-card, .lightbox";

  const layer = document.createElement("div");
  layer.className = "fun-layer";
  document.body.appendChild(layer);

  // minW/minH: small things (buttons, chips) are fine to land on; the drop zone and target ask for bigger ones
  function boxes(filter, minW = 56, minH = 24) {
    const vw = innerWidth;
    return $$(BOX_SEL).filter(el => {
      if (el.closest(SKIP)) return false;
      const r = el.getBoundingClientRect();
      return r.width >= minW && r.height >= minH && r.width <= vw + 2 && (!filter || filter(r, el));
    });
  }

  /* ===================================================================
     DROPPER MISSION (Under the sea mode)
     =================================================================== */
  const SEA = {
    subW: 66,             // px, sprite width
    hitR: 18,             // sub collision radius
    zoneR: 46,            // a drop counts if the marker lands within this many px of the zone centre
    maxFall: 340,         // px the marker can fall; deeper than that is a miss
    maxSpeed: 430, keyAccel: 1500, follow: 3.2, damping: 3.3,   // gentle glide toward the cursor
    edge: 80, edgeSpeed: 900,   // cursor this close to the top/bottom edge scrolls the page (px, px/s)
    bestKey: "jd-sea-best", parkedKey: "jd-sea-parked",
  };
  const sea = { built: false, active: false, sub: null, el: {}, keys: new Set(), mode: "mouse", target: null, zone: null, t: 0, bumps: 0, lastBump: -9, drops: 0, marker: null, raf: 0, last: 0 };

  const subSVG = `<svg viewBox="0 0 80 40" aria-hidden="true">
      <rect x="10" y="10" width="60" height="22" rx="11" fill="#F2C14E" stroke="#2B2D2C" stroke-width="2"/>
      <rect x="2" y="14" width="10" height="14" rx="3" fill="#2B2D2C"/>
      <rect x="34" y="3" width="16" height="9" rx="3" fill="#2B2D2C"/>
      <circle cx="60" cy="20" r="5" fill="#9ED8F0" stroke="#2B2D2C" stroke-width="1.5"/>
      <rect x="30" y="31" width="12" height="6" rx="2" fill="#2B2D2C"/>
    </svg>`;

  function buildSea() {
    if (sea.built) return;
    sea.built = true;
    layer.insertAdjacentHTML("beforeend", `
      <div class="sea-zone" hidden><span class="sea-sweep"></span><span class="sea-ring"></span><span class="sea-ring"></span><span class="sea-dot"></span><em>DROP ZONE</em></div>
      <div class="sea-arrow" hidden><svg viewBox="0 0 24 24"><path d="M12 3 20 19 12 15 4 19Z"/></svg><span></span></div>
      <div class="sea-sub" hidden><div class="sea-sub-inner">${subSVG}</div><span class="sea-say" hidden></span></div>
      <div class="sea-hud" role="region" aria-label="Dropper mission" hidden>
        <div class="sea-hud-main">
          <strong>Dropper mission</strong>
          <p class="sea-msg" aria-live="polite"></p>
          <p class="sea-stats"></p>
          <div class="sea-btns"><button type="button" class="sea-drop">Drop <kbd>Space</kbd></button><button type="button" class="sea-park">Park the sub</button></div>
        </div>
        <button type="button" class="sea-launch" hidden>Launch the sub</button>
      </div>`);
    sea.el = { zone: $(".sea-zone", layer), arrow: $(".sea-arrow", layer), sub: $(".sea-sub", layer), say: $(".sea-say", layer), hud: $(".sea-hud", layer), msg: $(".sea-msg", layer), stats: $(".sea-stats", layer), launch: $(".sea-launch", layer), main: $(".sea-hud-main", layer) };
    $(".sea-drop", layer).addEventListener("click", drop);
    $(".sea-park", layer).addEventListener("click", () => { store.set(SEA.parkedKey, "1"); stopSea(); showLaunch(true); });
    sea.el.launch.addEventListener("click", () => { store.set(SEA.parkedKey, "0"); startSea(); });

    addEventListener("pointermove", (e) => {
      if (!sea.active || e.pointerType !== "mouse") return;
      sea.target = { x: e.clientX, y: e.clientY }; sea.mode = "mouse"; sea.pointerIn = true;
      sea.overUI = !!(e.target.closest && e.target.closest(".sea-hud, .resume-fab, .site-header, .subtabs, a, button, input, select, textarea, label, .fem-app"));
    }, { passive: true });
    document.addEventListener("mouseout", (e) => { if (!e.relatedTarget) sea.pointerIn = false; });
    // Scrolling moves the page under the sub: it keeps its spot in the page, then glides back to the cursor
    let lastY = scrollY;
    addEventListener("scroll", () => { const dy = scrollY - lastY; lastY = scrollY; if (sea.active && sea.sub && !sea.edgeScrolling) sea.sub.y -= dy; }, { passive: true });
    addEventListener("pointerdown", (e) => {
      if (!sea.active || e.pointerType === "mouse" || e.target.closest(INTERACTIVE)) return;
      sea.target = { x: e.clientX, y: e.clientY }; sea.mode = "mouse";
    }, { passive: true });
    const DIRS = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r" };
    addEventListener("keydown", (e) => {
      if (!sea.active || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t.closest && t.closest("input, textarea, select, [contenteditable], .fem-app")) return;
      if (e.key === " " && !(t.closest && t.closest("a, button, summary"))) { e.preventDefault(); drop(); return; }
      if (DIRS[e.key]) { e.preventDefault(); sea.keys.add(DIRS[e.key]); sea.mode = "keys"; }
    }, true);
    addEventListener("keyup", (e) => { if (DIRS[e.key]) sea.keys.delete(DIRS[e.key]); }, true);
    addEventListener("blur", () => sea.keys.clear());
    document.addEventListener("visibilitychange", () => { sea.last = 0; sea.keys.clear(); });
  }
  function showLaunch(on) { sea.el.main.hidden = on; sea.el.launch.hidden = !on; }
  function say(text, ms = 1400) {
    const s = sea.el.say; s.textContent = text; s.hidden = false;
    clearTimeout(say.t); say.t = setTimeout(() => { s.hidden = true; }, ms);
  }
  function message(text) { sea.el.msg.textContent = text; }
  function stats() {
    const best = parseFloat(store.get(SEA.bestKey) || "") || null;
    sea.el.stats.textContent = `Drops ${sea.drops} · bumps ${sea.bumps}${best ? ` · best ${fmt(best, 1)} s` : ""}`;
  }

  const lastPointer = { x: null, y: null };
  addEventListener("pointermove", (e) => { lastPointer.x = e.clientX; lastPointer.y = e.clientY; }, { passive: true });
  function startSea() {
    if (features.seaMission === false) return;
    buildSea();
    sea.el.hud.hidden = false;
    if (store.get(SEA.parkedKey) === "1") { showLaunch(true); return; }
    showLaunch(false);
    if (sea.active) return;
    sea.active = true;
    // spawn where the cursor is (or mid-screen), so it's right there as the water comes up
    const x = lastPointer.x != null ? Math.min(Math.max(lastPointer.x, 40), innerWidth - 40) : innerWidth * 0.5;
    const y = lastPointer.y != null ? Math.min(Math.max(lastPointer.y, navH() + 40), innerHeight - 40) : Math.max(navH() + 80, innerHeight * 0.35);
    sea.sub = { x, y, vx: 0, vy: 0, face: 1, tilt: 0 };
    sea.target = { x, y }; sea.mode = "mouse"; sea.grace = 1.5;   // no bumps while it's launching
    sea.el.sub.hidden = false;
    html.classList.add("sea-playing");
    placeZone();
    message("Follow the sonar ping to the drop zone. Get right above it, then press Space (or Drop). Mind the sea life!");
    say("Let's dive!", 1600);
    stats();
    loopSea();
  }
  function stopSea() {
    sea.active = false; sea.keys.clear();
    if (!sea.built) return;
    sea.el.sub.hidden = true; sea.el.zone.hidden = true; sea.el.arrow.hidden = true;
    html.classList.remove("sea-playing");
    if (sea.marker) { sea.marker.remove(); sea.marker = null; }
  }
  function hideSea() { stopSea(); if (sea.built) sea.el.hud.hidden = true; }

  function placeZone() {
    const prev = sea.zone && sea.zone.el;
    const top = navH() + 40;
    let cands = boxes((r, el) => el !== prev && r.top + scrollY > top + 60, 120, 50);
    // prefer something at least half a screen away from the sub, so you have to go looking
    const far = cands.filter(el => { const r = el.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - (sea.sub ? sea.sub.y : 0)) > innerHeight * 0.5; });
    if (far.length) cands = far;
    if (!cands.length) cands = [$("main") || document.body];
    const el = cands[Math.floor(Math.random() * cands.length)];
    sea.zone = { el, fx: 0.25 + Math.random() * 0.5, fy: 0.3 + Math.random() * 0.4, done: false };
    sea.t = 0; sea.el.zone.classList.remove("is-hit");
  }
  function zonePos() {
    const z = sea.zone; if (!z || !z.el.isConnected) return null;
    const r = z.el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return { x: r.left + r.width * z.fx, y: r.top + Math.min(r.height * z.fy, Math.max(60, r.height - 30)) };
  }

  function drop() {
    if (!sea.active || sea.marker || !sea.sub) return;
    const s = sea.sub, z = zonePos();
    const m = document.createElement("span"); m.className = "sea-marker"; layer.appendChild(m);
    let hit = false, fall = SEA.maxFall, miss = null;
    if (z && !sea.zone.done) {
      const dx = z.x - s.x, dy = z.y - (s.y + 16);
      if (dy > 0 && dy < SEA.maxFall && Math.abs(dx) <= SEA.zoneR) { hit = true; fall = dy; }
      else if (dy > -20 && dy < SEA.maxFall + 200) miss = Math.round(Math.hypot(Math.max(0, Math.abs(dx) - SEA.zoneR), dy < 0 ? -dy : Math.max(0, dy - SEA.maxFall)));
    }
    sea.marker = m;
    const x0 = s.x, y0 = s.y + 16, start = performance.now(), dur = reduced() ? 1 : Math.max(250, Math.sqrt(fall / 1500) * 1000);
    const anim = (now) => {
      const p = Math.min(1, (now - start) / dur);
      m.style.transform = `translate(${x0 - 7}px, ${y0 + fall * p * p}px)`;
      m.style.opacity = hit ? "1" : String(1 - p * 0.8);
      if (p < 1) { requestAnimationFrame(anim); return; }
      if (hit) { success(); setTimeout(() => { m.remove(); sea.marker = null; }, 900); return; }
      say(miss != null ? "Missed!" : "Nothing down there…", 1300);
      message(miss != null ? `Missed by about ${miss} px. Get right above the ping (not too high) and try again.` : "That fell into open water. The drop zone is wherever the sonar is pinging.");
      m.remove(); sea.marker = null;
    };
    requestAnimationFrame(anim);
  }
  function success() {
    sea.zone.done = true; sea.drops++;
    sea.el.zone.classList.add("is-hit");
    const time = sea.t, best = parseFloat(store.get(SEA.bestKey) || "") || null, isBest = !best || time < best;
    if (isBest) store.set(SEA.bestKey, time.toFixed(2));
    say(isBest ? "New record!" : "Bullseye!", 1800);
    message(`Bullseye in ${fmt(time, 1)} s${isBest ? " (your best)" : ""}. A new drop zone is pinging somewhere else on the page.`);
    stats();
    setTimeout(() => { if (sea.active) placeZone(); }, 1400);
  }

  function obstacles() {
    return $$(".ocean-layer .creature, .ocean-layer .kelp").map(el => {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) return null;
      const kelp = el.classList.contains("kelp");
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, rx: r.width * (kelp ? 0.25 : 0.38), ry: r.height * (kelp ? 0.48 : 0.32) };
    }).filter(Boolean);
  }

  function loopSea() { if (!sea.raf) { sea.last = 0; sea.raf = requestAnimationFrame(frameSea); } }
  function frameSea(now) {
    sea.raf = 0;
    if (!sea.active) return;
    const dt = sea.last ? Math.min(0.04, (now - sea.last) / 1000) : 0; sea.last = now;
    const s = sea.sub, top = navH() + 26, bottom = innerHeight - 22, left = 34, right = innerWidth - 34;
    if (!sea.zone || !sea.zone.done) sea.t += dt;

    // steering: spring toward the cursor, or thrust from the arrow keys
    let ax, ay;
    if (sea.mode === "keys") {
      ax = ((sea.keys.has("r") ? 1 : 0) - (sea.keys.has("l") ? 1 : 0)) * SEA.keyAccel - s.vx * 2.6;
      ay = ((sea.keys.has("d") ? 1 : 0) - (sea.keys.has("u") ? 1 : 0)) * SEA.keyAccel - s.vy * 2.6;
    } else { const tg = sea.target || s; ax = (tg.x - s.x) * SEA.follow - s.vx * SEA.damping; ay = (tg.y - s.y) * SEA.follow - s.vy * SEA.damping; }
    s.vx += ax * dt; s.vy += ay * dt;
    const sp = Math.hypot(s.vx, s.vy); if (sp > SEA.maxSpeed) { s.vx *= SEA.maxSpeed / sp; s.vy *= SEA.maxSpeed / sp; }
    s.x += s.vx * dt; s.y += s.vy * dt;

    // arrow keys at the top/bottom edge scroll the page, so the whole site is reachable by keyboard
    sea.edgeScrolling = false;
    if (sea.mode === "keys") {
      if (s.y > bottom - 30 && sea.keys.has("d")) { sea.edgeScrolling = true; nudge(560 * dt); }
      if (s.y < top + 30 && sea.keys.has("u")) { sea.edgeScrolling = true; nudge(-560 * dt); }
    } else if (sea.pointerIn && !sea.overUI && sea.target) {
      // cursor resting near the top or bottom edge scrolls the page (speeds up the closer you get)
      const my = sea.target.y, nh = navH();
      let v = 0;
      if (my > innerHeight - SEA.edge) v = (my - (innerHeight - SEA.edge)) / SEA.edge;
      else if (my < nh + SEA.edge && my > nh) v = -(nh + SEA.edge - my) / SEA.edge;
      if (v) { sea.edgeScrolling = true; nudge(Math.sign(v) * Math.min(1, v * v) * SEA.edgeSpeed * dt); }
    }
    if (s.x < left) { s.x = left; s.vx = Math.abs(s.vx) * 0.3; } if (s.x > right) { s.x = right; s.vx = -Math.abs(s.vx) * 0.3; }
    if (s.y < top) { s.y = top; s.vy = Math.abs(s.vy) * 0.3; } if (s.y > bottom) { s.y = bottom; s.vy = -Math.abs(s.vy) * 0.3; }

    // sea creatures are obstacles
    sea.grace = Math.max(0, (sea.grace || 0) - dt);
    for (const o of (sea.grace ? [] : obstacles())) {
      const nx = (s.x - o.cx) / (o.rx + SEA.hitR), ny = (s.y - o.cy) / (o.ry + SEA.hitR), d = Math.hypot(nx, ny);
      if (d < 1) {
        const ux = nx / (d || 1), uy = ny / (d || 1);
        s.x = o.cx + nx / (d || 1) * (o.rx + SEA.hitR) * 1.02; s.y = o.cy + ny / (d || 1) * (o.ry + SEA.hitR) * 1.02;
        s.vx = ux * 260; s.vy = uy * 260;
        if (sea.t - sea.lastBump > 0.9) {
          sea.lastBump = sea.t; sea.bumps++; stats();
          say(["Oof!", "Sorry, fish!", "Watch it!", "Bonk!"][sea.bumps % 4]);
          sea.el.sub.classList.remove("is-bumped"); void sea.el.sub.offsetWidth; sea.el.sub.classList.add("is-bumped");
        }
        if (sea.mode === "mouse" && sea.target) sea.target = { x: s.x + ux * 30, y: s.y + uy * 30 };
      }
    }

    if (Math.abs(s.vx) > 25) s.face = s.vx > 0 ? 1 : -1;
    s.tilt += ((Math.max(-1, Math.min(1, s.vy / 400)) * 14 * s.face) - s.tilt) * Math.min(1, dt * 6);
    sea.el.sub.style.transform = `translate(${s.x - SEA.subW / 2}px, ${s.y - SEA.subW * 0.25}px)`;
    sea.el.sub.firstElementChild.style.transform = `scaleX(${s.face}) rotate(${s.tilt}deg)`;

    // drop zone + edge pointer when it's off screen
    const z = zonePos(), zEl = sea.el.zone, arrow = sea.el.arrow;
    if (z) {
      const on = z.y > top - 20 && z.y < innerHeight + 20 && z.x > -20 && z.x < innerWidth + 20;
      zEl.hidden = false;
      zEl.style.transform = `translate(${z.x}px, ${z.y}px)`;
      zEl.style.visibility = on ? "visible" : "hidden";
      arrow.hidden = on || sea.zone.done;
      if (!on) {
        const cx = innerWidth / 2, cy = (top + innerHeight) / 2, dx = z.x - cx, dy = z.y - cy;
        const k = Math.min((innerWidth / 2 - 50) / Math.abs(dx || 1e-6), ((innerHeight - top) / 2 - 50) / Math.abs(dy || 1e-6));
        arrow.style.transform = `translate(${cx + dx * k}px, ${cy + dy * k}px)`;
        arrow.firstElementChild.style.transform = `rotate(${Math.atan2(dy, dx) * 180 / Math.PI + 90}deg)`;
        arrow.classList.toggle("is-down", dy > 0);
        arrow.lastElementChild.textContent = dy > 0 ? "Drop zone below: scroll down" : "Drop zone above: scroll up";
      }
    } else { zEl.hidden = true; arrow.hidden = true; }

    // thruster bubbles
    if (!reduced() && sp > 120 && Math.random() < 0.35) {
      const b = document.createElement("span"); b.className = "sea-bubble";
      b.style.left = (s.x - s.face * 34) + "px"; b.style.top = (s.y + 2) + "px";
      layer.appendChild(b); setTimeout(() => b.remove(), 1200);
    }
    sea.raf = requestAnimationFrame(frameSea);
  }

  /* ===================================================================
     TANK (normal mode)
     =================================================================== */
  const TANK = { speed: 52, w: 46, h: 28, shotSpeed: 1400, hitsKey: "jd-tank-hits", fall: 80 };   // fall: parachute descent speed (px/s)
  const tank = { built: false, on: false, el: null, svg: null, barrel: null, bubble: null, target: null, box: null, s: 0, lap: 0, ang: 0, flip: 1,
    jump: null, chute: null, raf: 0, last: 0, footer: false, footerVisible: false, dir: 1, told: false, idle: 0, pos: { x: -100, y: -100 }, mouse: null, lastScroll: 0, shots: [] };
  const tankSVG = `<svg viewBox="0 0 46 28" aria-hidden="true">
      <g class="tk-barrel"><rect x="21" y="5.4" width="21" height="3.2" rx="1.6" fill="#2B2D2C"/><rect x="38" y="4.6" width="5" height="4.8" rx="1.2" fill="#2B2D2C"/></g>
      <rect x="12" y="2" width="18" height="10" rx="4.5" class="tk-turret"/>
      <rect x="4" y="10" width="38" height="8" rx="3" class="tk-hull"/>
      <rect x="2" y="17" width="42" height="10" rx="5" fill="#2B2D2C"/>
      <path class="tk-tread" d="M7 22H39" stroke="#8C928E" stroke-width="5" stroke-dasharray="2 3"/>
      <circle cx="8" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="16" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="23" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="30" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="38" cy="22" r="2.6" fill="#C9D4CC"/>
    </svg>`;
  const targetSVG = `<svg viewBox="0 0 36 52" aria-hidden="true"><path d="M18 30V52M10 52h16" stroke="#6B5640" stroke-width="3" stroke-linecap="round"/>
      <circle cx="18" cy="16" r="15" fill="#fff" stroke="#2B2D2C" stroke-width="1.5"/><circle cx="18" cy="16" r="11" fill="#D23B2F"/><circle cx="18" cy="16" r="7" fill="#fff"/><circle cx="18" cy="16" r="3.4" fill="#D23B2F"/></svg>`;

  function buildTank() {
    if (tank.built) return;
    tank.built = true;
    const chuteSVG = `<svg class="tank-chute" viewBox="0 0 70 62" aria-hidden="true"><path d="M3 26 C3 6 67 6 67 26 C60 21 52 21 46 26 C40 21 30 21 24 26 C18 21 10 21 3 26Z" fill="#E4572E"/><path d="M24 26C26 14 30 9 35 8M46 26C44 14 40 9 35 8" stroke="#F4F1E8" stroke-width="3" fill="none"/><path d="M4 26 27 60M24 26 31 60M46 26 39 60M66 26 43 60" stroke="#2B2D2C" stroke-width="1" fill="none"/></svg>`;
    layer.insertAdjacentHTML("beforeend", `<div class="tank is-gone" title="Pick me up!">${chuteSVG}${tankSVG}</div><span class="tank-say" hidden></span>
      <button type="button" class="tank-target" hidden aria-label="Target: click to fire the tank">${targetSVG}</button>
      <div class="tank-bubble" role="note" hidden><button type="button" class="tank-bubble-x" aria-label="Close">×</button><p>Psst! Try <strong>Under the sea mode</strong>. There's a sub down there that needs a pilot.</p><button type="button" class="tank-dive">Dive in</button></div>`);
    tank.el = $(".tank", layer); tank.svg = $("svg:not(.tank-chute)", tank.el); tank.say = $(".tank-say", layer);
    // Grab the tank and drag it anywhere. It complains, then parachutes down when you let go.
    tank.el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      tank.el.setPointerCapture(e.pointerId);
      tank.held = { x: tank.pos.x, y: tank.pos.y, vx: 0, lastX: e.clientX, gx: e.clientX, gy: e.clientY, swing: 0, moved: false };
      tank.chute = null; tank.jump = null; tank.box = null; tank.footer = false; tank.ang = 0;
      tank.el.classList.remove("is-chuting", "is-landed", "is-gone"); tank.el.classList.add("is-held");
      tankSay(PICKUP[Math.floor(Math.random() * PICKUP.length)], 99999);
    });
    tank.el.addEventListener("pointermove", (e) => {
      const h = tank.held; if (!h) return;
      h.vx = e.clientX - h.lastX; h.lastX = e.clientX;
      if (Math.hypot(e.clientX - h.gx, e.clientY - h.gy) > 4) h.moved = true;
      h.x = e.clientX; h.y = e.clientY + TANK.h - 4;      // hang from the cursor by the turret
      tank.mouse = { x: e.clientX, y: e.clientY };
    });
    const letGo = () => {
      const h = tank.held; if (!h) return;
      tank.held = null; tank.el.classList.remove("is-held");
      startChute(h.x, h.y);
      tankSay(DROP[Math.floor(Math.random() * DROP.length)], 1600);
    };
    tank.el.addEventListener("pointerup", letGo);
    tank.el.addEventListener("pointercancel", letGo); tank.barrel = $(".tk-barrel", tank.el);
    tank.bubble = $(".tank-bubble", layer); tank.target = { el: $(".tank-target", layer), box: null, fx: 0.5, down: false, away: 0 };
    $(".tank-dive", layer).addEventListener("click", () => { hideBubble(); if (JD.setOcean) JD.setOcean(true); });
    $(".tank-bubble-x", layer).addEventListener("click", hideBubble);
    tank.target.el.addEventListener("click", (e) => { e.preventDefault(); fire(); });
    const foot = $(".site-footer");
    if (foot) new IntersectionObserver(([e]) => { tank.footerVisible = e.isIntersecting; }, { rootMargin: "0px 0px -25% 0px" }).observe(foot);
    addEventListener("pointermove", (e) => { tank.mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") tank.mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    addEventListener("scroll", () => { tank.lastScroll = performance.now(); }, { passive: true });
    document.addEventListener("visibilitychange", () => { tank.last = 0; });
  }
  function hideBubble() { tank.bubble.hidden = true; tank.told = true; }
  const PICKUP = ["Ahh!", "Put me down!", "Whoa, whoa!", "Not the treads!", "I'm scared of heights!", "Hey!"];
  const DROP = ["Wheee!", "Chute out!", "Geronimo!", "Aaaah!"];
  function tankSay(text, ms = 1400) {
    if (!tank.say) return;
    tank.say.textContent = text; tank.say.hidden = false;
    clearTimeout(tankSay.t); tankSay.t = setTimeout(() => { tank.say.hidden = true; }, ms);
  }
  // Parachute down from wherever the tank is (after you drop it)
  function startChute(x, y) {
    const spots = landingSpots(false);
    // steer toward the closest box top below the drop point, so letting go over empty space still lands somewhere
    let tx = null, best = Infinity;
    for (const el of spots) {
      const r = el.getBoundingClientRect(), rad = Math.min(radOf(el), r.width / 2, r.height / 2), m = Math.max(20, rad + 8);
      if (r.top < y + 10 || r.width < 2 * m) continue;
      const cx = Math.min(Math.max(x, r.left + m), r.right - m), d = Math.hypot(cx - x, (r.top - y) * 0.6);
      if (d < best) { best = d; tx = cx; }
    }
    tank.chute = { x0: Math.min(Math.max(x, 30), innerWidth - 30), tx, y, t: -Math.PI / 2.8, spots, last: new Map(), refresh: 0, wantFooter: false, fast: 1.6 };
    tank.box = null; tank.jump = null; tank.ang = 0;
    tank.el.classList.add("is-chuting"); tank.el.classList.remove("is-landed", "is-gone");
  }
  function startTank() {
    if (features.tank === false || reduced()) return;
    buildTank();
    tank.on = true; tank.box = null; tank.jump = null; tank.chute = null; tank.idle = 0.6;
    if (!tank.raf) { tank.last = 0; tank.raf = requestAnimationFrame(frameTank); }
  }
  function stopTank() { tank.on = false; if (tank.built) { tank.chute = null; tank.held = null; tank.say.hidden = true; tank.el.classList.remove("is-chuting"); tank.el.classList.add("is-gone"); tank.bubble.hidden = true; tank.target.el.hidden = true; } }

  // Point on the outside of a box's perimeter, clockwise from the top-left corner (a = which way is "up" for the tank)
  // The card's corner radius, so the tank rounds the corners instead of cutting them
  const radii = new WeakMap();
  function radOf(el) {
    if (!el) return 0;
    if (!radii.has(el)) { const v = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; radii.set(el, v); }
    return radii.get(el);
  }
  const perimLen = (r, rad) => { rad = Math.max(0, Math.min(rad, r.width / 2, r.height / 2)); return 2 * (r.width + r.height) - 8 * rad + 2 * Math.PI * rad; };
  // Point on the outside of a box's perimeter, clockwise from the start of the top edge, following rounded corners
  // (a = which way is "up" for the tank, in degrees)
  // Perimeter distance of the point on a box's top edge (flat part or upper corner arcs) closest to screen x
  function topSpot(r, rad, x) {
    rad = Math.max(0, Math.min(rad, r.width / 2, r.height / 2));
    const P = perimLen(r, rad), q = Math.PI * rad / 2, w = r.width - 2 * rad;
    if (x >= r.left + rad && x <= r.right - rad) return x - r.left - rad;      // flat part: exact
    const from = x < r.left + rad ? -q : w;                                     // top-left or top-right corner arc
    let best = from, bd = Infinity;
    for (let i = 0; i <= 24; i++) {
      const sv = from + q * i / 24, d = Math.abs(perim(r, sv, rad).x - x);
      if (d < bd) { bd = d; best = sv; }
    }
    return ((best % P) + P) % P;
  }
  function perim(r, s, rad = 0) {
    rad = Math.max(0, Math.min(rad, r.width / 2, r.height / 2));
    const w = r.width - 2 * rad, h = r.height - 2 * rad, q = Math.PI * rad / 2, P = 2 * (w + h) + 4 * q;
    s = ((s % P) + P) % P;
    const arc = (cx, cy, from, t) => { const th = (from + 90 * t) * Math.PI / 180; return { x: cx + rad * Math.cos(th), y: cy + rad * Math.sin(th), a: from + 90 + 90 * t }; };
    if (s < w) return { x: r.left + rad + s, y: r.top, a: 0 };
    s -= w; if (s < q) return arc(r.right - rad, r.top + rad, -90, s / q);
    s -= q; if (s < h) return { x: r.right, y: r.top + rad + s, a: 90 };
    s -= h; if (s < q) return arc(r.right - rad, r.bottom - rad, 0, s / q);
    s -= q; if (s < w) return { x: r.right - rad - s, y: r.bottom, a: 180 };
    s -= w; if (s < q) return arc(r.left + rad, r.bottom - rad, 90, s / q);
    s -= q; if (s < h) return { x: r.left, y: r.bottom - rad - s, a: 270 };
    s -= h; return arc(r.left + rad, r.top + rad, 180, s / q);
  }
  const onScreen = (p, pad = 10) => p.x > -pad && p.x < innerWidth + pad && p.y > navH() - pad && p.y < innerHeight + pad;
  const scrolling = () => performance.now() - tank.lastScroll < 220;
  const ease = (p) => p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;

  function pickBox(fromY, not) {
    const top = navH();
    // top edge visible, below where the tank is (it "jumps down"); otherwise anything visible
    const vis = boxes((r, el) => el !== not && r.top > top + 30 && r.top < innerHeight - 40 && r.left > -5);
    const below = vis.filter(el => el.getBoundingClientRect().top > fromY + 20).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    if (below.length) return below[Math.floor(Math.random() * Math.min(3, below.length))];
    return vis.length ? vis[Math.floor(Math.random() * vis.length)] : null;
  }
  function jumpTo(el, footer = false) {
    const r = el.getBoundingClientRect();
    const s = footer ? Math.min(Math.max(tank.pos.x - r.left, 60), r.width - 60) : Math.max(10, Math.min(24 + Math.random() * r.width * 0.4, r.width - 30));
    // jump in from wherever the tank is, kept on screen so you can see it leave
    const from = { x: Math.min(Math.max(tank.pos.x, 20), innerWidth - 20), y: Math.min(Math.max(tank.pos.y, navH() + 10), innerHeight - 10) };
    const gone = tank.el.classList.contains("is-gone");
    const to = footer ? { x: r.left + s, y: r.top } : perim(r, s, radOf(el));
    const dist = gone ? 200 : Math.hypot(to.x - from.x, to.y - from.y);
    tank.jump = { from: gone ? { x: to.x - 90, y: Math.max(navH() + 10, to.y - 140) } : from, el, s, t: 0, footer, dur: Math.min(1.1, Math.max(0.6, dist / 700)) };
    tank.el.classList.remove("is-gone");
  }

  // Off screen? The tank parachutes in from the top and drifts down until it lands on a card (or the footer)
  function landingSpots(wantFooter) {
    const nh = navH(), list = boxes((r) => r.top > nh + 70 && r.top < innerHeight - 20);
    const foot = $(".site-footer");
    if (wantFooter && foot) { const r = foot.getBoundingClientRect(); if (r.top < innerHeight - 20) list.push(foot); }
    return list;
  }
  function dropIn(wantFooter) {
    const spots = landingSpots(wantFooter);
    if (!spots.length) return false;
    const foot = $(".site-footer");
    const aim = wantFooter && spots.includes(foot) ? foot : spots[Math.floor(Math.random() * spots.length)];
    const r = aim.getBoundingClientRect(), pad = aim === foot ? 70 : 30;
    const x = r.left + pad + Math.random() * Math.max(1, r.width - 2 * pad);
    tank.chute = { x0: Math.min(Math.max(x, 40), innerWidth - 40), y: navH() - 24, t: Math.random() * 6, spots, last: new Map(), refresh: 0, wantFooter };
    tank.box = null; tank.jump = null; tank.ang = 0;
    tank.el.classList.add("is-chuting"); tank.el.classList.remove("is-landed", "is-gone");
    return true;
  }
  function stepChute(dt) {
    const c = tank.chute;
    c.t += dt; c.y += TANK.fall * (c.fast || 1) * dt;
    if (c.tx != null) c.x0 += Math.max(-110 * dt, Math.min(110 * dt, c.tx - c.x0));
    const x = c.x0 + Math.sin(c.t * 1.4) * 16, sway = Math.sin(c.t * 1.4 + 0.8) * 7;
    if ((c.refresh -= dt) <= 0) { c.refresh = 0.25; c.spots = landingSpots(c.wantFooter); }
    const foot = $(".site-footer");
    for (const el of c.spots) {
      const r = el.getBoundingClientRect(), d = c.y - r.top, prev = c.last.get(el);
      c.last.set(el, d);
      const rad = el === foot ? 0 : Math.min(radOf(el), r.width / 2, r.height / 2);
      if (prev !== undefined && prev < 0 && d >= 0 && x > r.left + 4 && x < r.right - 4) {   // touched down
        // a treads-width overlap is enough; then settle onto the flat part of the top so it never sits on a rounded corner
        // land exactly where it touched: on the flat top, or partway round a rounded corner
        let s0 = x - r.left, p0 = { x, y: r.top, a: 0 };
        if (el !== foot) { s0 = topSpot(r, rad, x); p0 = perim(r, s0, rad); }
        tank.chute = null; tank.box = el; tank.footer = el === foot; tank.s = s0; tank.lap = 0; tank.dir = 1; tank.ang = p0.a;
        tank.el.classList.remove("is-chuting"); tank.el.classList.remove("is-landed"); void tank.el.offsetWidth; tank.el.classList.add("is-landed");
        draw(p0.x, p0.y, p0.a, 1);
        return;
      }
    }
    draw(x, c.y, sway, 1);
    if (c.y > innerHeight + 40) { if (!dropIn(c.wantFooter)) { tank.chute = null; tank.el.classList.remove("is-chuting"); tank.el.classList.add("is-gone"); } }
  }

  function frameTank(now) {
    tank.raf = 0;
    if (!tank.on) return;
    const dt = tank.last ? Math.min(0.05, (now - tank.last) / 1000) : 0; tank.last = now;
    const foot = $(".site-footer");
    const wantFooter = tank.footerVisible && foot && !tank.told;

    if (tank.held) {
      const h = tank.held;
      h.swing += ((-h.vx * 2.2) - h.swing) * Math.min(1, dt * 6); h.vx *= 0.8;
      const wiggle = reduced() ? 0 : Math.sin(now / 90) * 4;
      draw(h.x, h.y, Math.max(-40, Math.min(40, h.swing)) + wiggle, 1);
      if (tank.say.hidden) tankSay(PICKUP[Math.floor(Math.random() * PICKUP.length)], 99999);
    } else if (tank.chute) stepChute(dt);
    else if (tank.jump) {
      const j = tank.jump; j.t += dt / j.dur;
      const r = j.el.getBoundingClientRect(), to = j.footer ? { x: r.left + j.s, y: r.top } : perim(r, j.s, radOf(j.el)), p = Math.min(1, j.t), e = ease(p);
      const x = j.from.x + (to.x - j.from.x) * e, y = j.from.y + (to.y - j.from.y) * e - Math.sin(Math.PI * p) * 80;
      const dir = to.x < j.from.x ? -1 : 1;
      tank.ang += (0 - tank.ang) * Math.min(1, dt * 10);
      draw(x, y, tank.ang - 14 * Math.sin(Math.PI * p) * dir, dir);
      if (p >= 1) { tank.box = j.el; tank.s = j.s; tank.lap = 0; tank.footer = j.footer; tank.dir = 1; tank.jump = null; }
    } else if (tank.box && tank.box.isConnected) {
      const r = tank.box.getBoundingClientRect();
      if (tank.footer) {
        tank.s += tank.dir * TANK.speed * dt;
        if (tank.s > r.width - 50) tank.dir = -1; if (tank.s < 50) tank.dir = 1;
        const p = { x: r.left + tank.s, y: r.top };
        draw(p.x, p.y, 0, tank.dir);
        if (tank.footerVisible && !tank.told) showBubble();
        if (!onScreen(p, 40) && !scrolling()) { tank.box = null; tank.footer = false; tank.bubble.hidden = true; if (!dropIn(false)) tank.el.classList.add("is-gone"); }
      } else {
        tank.s += TANK.speed * dt; tank.lap += TANK.speed * dt;
        const p = perim(r, tank.s, radOf(tank.box));
        let d = p.a - tank.ang; d = ((d + 540) % 360) - 180; tank.ang += d * Math.min(1, dt * 14);
        draw(p.x, p.y, tank.ang, 1);
        const P = perimLen(r, radOf(tank.box));
        // while you're scrolling the tank just rides along with its card; it only jumps once the page settles
        if (!scrolling()) {
          if (wantFooter) jumpTo(foot, true);
          else if (!onScreen(p)) { tank.box = null; if (!dropIn(false)) tank.el.classList.add("is-gone"); }
          else if (tank.lap > Math.max(P, 700)) { const nb = pickBox(r.top, tank.box); if (nb) jumpTo(nb); else tank.lap = 0; }
        }
      }
    } else if (!scrolling()) {
      tank.idle -= dt;
      if (tank.idle <= 0) {
        tank.idle = 0.5;
        dropIn(!!wantFooter);
      }
    }
    updateTarget(dt);
    stepShots(dt);
    tank.raf = requestAnimationFrame(frameTank);
  }

  // Where the turret pivot is on screen, given the tank's position, rotation and facing
  function pivot() {
    const a = tank.ang * Math.PI / 180, lx = (tank.flip === 1 ? 21 : 25) - TANK.w / 2, ly = 7 - TANK.h + 1;
    return { x: tank.pos.x + lx * Math.cos(a) - ly * Math.sin(a), y: tank.pos.y + lx * Math.sin(a) + ly * Math.cos(a) };
  }
  function aimAngle() {   // screen angle (deg) from the turret to the cursor, or to the target if there's no cursor yet
    const pv = pivot(), m = tank.mouse || targetCentre();
    return m ? Math.atan2(m.y - pv.y, m.x - pv.x) * 180 / Math.PI : (tank.flip === 1 ? 0 : 180);
  }
  function draw(x, y, ang, flip) {
    tank.pos = { x, y }; tank.drawAng = ang; tank.flip = flip;
    tank.el.style.transform = `translate(${x}px, ${y}px) rotate(${ang}deg) translate(${-TANK.w / 2}px, ${-TANK.h + 1}px)`;
    tank.svg.style.transform = flip === -1 ? "scaleX(-1)" : "";
    // the gun follows the cursor: convert the screen angle into the tank's own frame
    let local = aimAngle() - ang;
    if (flip === -1) local = 180 - local;
    tank.barrel.setAttribute("transform", `rotate(${local.toFixed(1)} 21 7)`);
    if (tank.say && !tank.say.hidden) tank.say.style.transform = `translate(${x}px, ${y - TANK.h - (tank.chute ? 70 : 14)}px) translate(-50%, -100%)`;
    if (!tank.bubble.hidden) tank.bubble.style.transform = `translate(${Math.min(Math.max(x - 40, 8), innerWidth - 268)}px, ${y - TANK.h - 10}px) translateY(-100%)`;
  }
  function showBubble() {
    if (!tank.bubble.hidden || tank.told) return;
    tank.bubble.hidden = false;
    clearTimeout(showBubble.t); showBubble.t = setTimeout(hideBubble, 14000);
  }

  // ---- target practice: a paper target stands on another card; click it and the tank fires
  function targetCentre() {
    const t = tank.target; if (!t || !t.box || t.el.hidden) return null;
    const r = t.box.getBoundingClientRect();
    return { x: r.left + r.width * t.fx, y: r.top - 36 };
  }
  function placeTarget() {
    const t = tank.target, top = navH();
    let vis = boxes((r, el) => el !== tank.box && r.top > top + 58 && r.top < innerHeight - 30, 180, 50);
    // only one card on screen? share it with the tank, at the far end from it
    if (!vis.length && tank.box && !tank.footer) { const r = tank.box.getBoundingClientRect(); if (r.top > top + 58 && r.top < innerHeight - 30 && r.width > 260) vis = [tank.box]; }
    if (!vis.length) { t.el.hidden = true; t.box = null; return; }
    t.box = vis[Math.floor(Math.random() * vis.length)];
    if (t.box === tank.box) { const r = t.box.getBoundingClientRect(); t.fx = tank.pos.x - r.left < r.width / 2 ? 0.82 : 0.18; }
    else t.fx = 0.2 + Math.random() * 0.6;
    t.down = false; t.away = 0;
    t.el.classList.remove("is-down"); t.el.hidden = false;
    t.el.classList.remove("is-new"); void t.el.offsetWidth; t.el.classList.add("is-new");
  }
  function updateTarget(dt) {
    const t = tank.target, visibleTank = !tank.el.classList.contains("is-gone");
    if (!visibleTank || tank.footer || (tank.chute && !t.box)) { if (!t.el.hidden && !t.down) t.el.hidden = true; return; }
    if (!t.box || t.el.hidden) { if (!scrolling() && !t.down) placeTarget(); return; }
    const c = targetCentre();
    t.el.style.transform = `translate(${c.x - 18}px, ${c.y - 16}px)`;
    const off = c.y < navH() || c.y > innerHeight || c.x < 0 || c.x > innerWidth;
    t.away = off ? t.away + dt : 0;
    if (t.away > 0.6 && !scrolling() && !t.down) placeTarget();
  }
  function fire() {
    const t = tank.target, c = targetCentre(); if (!c || t.down || tank.el.classList.contains("is-gone")) return;
    tank.mouse = { ...c };
    const pv = pivot(), a = Math.atan2(c.y - pv.y, c.x - pv.x), mx = pv.x + Math.cos(a) * 22, my = pv.y + Math.sin(a) * 22;
    const shell = document.createElement("span"); shell.className = "tank-shell"; layer.appendChild(shell);
    const flash = document.createElement("span"); flash.className = "tank-flash"; flash.style.transform = `translate(${mx}px, ${my}px)`; layer.appendChild(flash); setTimeout(() => flash.remove(), 250);
    tank.el.classList.remove("is-firing"); void tank.el.offsetWidth; tank.el.classList.add("is-firing");
    tank.shots.push({ el: shell, x: mx, y: my, t: 0, dur: Math.max(0.12, Math.hypot(c.x - mx, c.y - my) / TANK.shotSpeed) , from: { x: mx, y: my } });
  }
  function stepShots(dt) {
    tank.shots = tank.shots.filter(sh => {
      sh.t += dt / sh.dur;
      const c = targetCentre() || sh.from, p = Math.min(1, sh.t);
      const x = sh.from.x + (c.x - sh.from.x) * p, y = sh.from.y + (c.y - sh.from.y) * p - Math.sin(Math.PI * p) * 18;
      sh.el.style.transform = `translate(${x - 4}px, ${y - 4}px)`;
      if (p < 1) return true;
      sh.el.remove(); hit(c); return false;
    });
  }
  function hit(c) {
    const t = tank.target; if (t.down) return;
    t.down = true; t.el.classList.add("is-down");
    const hits = (parseInt(store.get(TANK.hitsKey) || "0", 10) || 0) + 1; store.set(TANK.hitsKey, String(hits));
    const boom = document.createElement("span"); boom.className = "tank-boom"; boom.style.transform = `translate(${c.x}px, ${c.y}px)`;
    boom.innerHTML = `<i></i><i></i><i></i><i></i><i></i><i></i><b>+1 · ${hits} ${hits === 1 ? "hit" : "hits"}</b>`;
    layer.appendChild(boom); setTimeout(() => boom.remove(), 1100);
    setTimeout(() => { t.el.hidden = true; t.down = false; t.box = null; }, 900);
  }

  /* ===================================================================
     MODE SWITCHING
     =================================================================== */
  const funOn = () => html.dataset.fun !== "off";
  function sync() {
    if (oceanOn()) { stopTank(); startSea(); }
    else { hideSea(); if (funOn()) startTank(); else stopTank(); }
  }
  document.addEventListener("jd:ocean", sync);
  document.addEventListener("jd:fun", sync);
  // the dive starts: the tank leaves and the sub is already there, riding in over the wave
  document.addEventListener("jd:ocean-dive", (e) => {
    if (!e.detail.on) return;
    stopTank(); store.set(SEA.parkedKey, "0"); startSea();
  });
  $$("[data-dive]").forEach(b => b.addEventListener("click", (e) => { e.preventDefault(); if (JD.setOcean) JD.setOcean(true); }));
  sync();
})();
