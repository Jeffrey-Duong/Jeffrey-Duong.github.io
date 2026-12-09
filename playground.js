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
  const INTERACTIVE = "a, button, input, textarea, select, label, summary, [contenteditable], [role='button'], .fem-stage, canvas";

  // ✏️ Cards and boxes the tank drives around (and the drop zone can sit on)
  const BOX_SEL = [".card", ".stat", ".summary-card", ".wrap-card", ".skill-group", ".itl-card", ".refl-q", ".depth-demo",
    ".resume-snap", ".looking-box", ".code-band", ".photo-card", ".compare", ".hotspots", ".option-card", ".reveal-card",
    ".fem-app", ".fem-details", ".fem-verify", ".fem-eq", ".gantt", ".risk-matrix", ".life-photo", ".clip", ".stub .container"].join(",");

  const layer = document.createElement("div");
  layer.className = "fun-layer";
  document.body.appendChild(layer);

  function boxes(filter) {
    const vw = innerWidth;
    return $$(BOX_SEL).filter(el => {
      if (el.closest(".site-header, .modal, [hidden], .is-extra")) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 120 && r.height >= 50 && r.width <= vw + 2 && (!filter || filter(r, el));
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
    maxSpeed: 560, keyAccel: 1500, follow: 9, damping: 5,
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
      sea.target = { x: e.clientX, y: e.clientY }; sea.mode = "mouse";
    }, { passive: true });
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

  function startSea() {
    if (features.seaMission === false) return;
    buildSea();
    sea.el.hud.hidden = false;
    if (store.get(SEA.parkedKey) === "1") { showLaunch(true); return; }
    showLaunch(false);
    if (sea.active) return;
    sea.active = true;
    const x = innerWidth * 0.5, y = Math.max(navH() + 80, innerHeight * 0.35);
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
    let cands = boxes((r, el) => el !== prev && r.top + scrollY > top + 60);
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
    if (sea.mode === "keys") {
      if (s.y > bottom - 30 && sea.keys.has("d")) scrollBy(0, 560 * dt);
      if (s.y < top + 30 && sea.keys.has("u")) scrollBy(0, -560 * dt);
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
  const TANK = { speed: 52, w: 46, h: 28, jumpTime: 0.8 };
  const tank = { built: false, on: false, el: null, bubble: null, box: null, s: 0, lap: 0, ang: 0, jump: null, raf: 0, last: 0, footer: false, footerVisible: false, dir: 1, told: false, idle: 0, pos: { x: -100, y: -100 } };
  const tankSVG = `<svg viewBox="0 0 46 28" aria-hidden="true">
      <rect x="26" y="6" width="19" height="3.2" rx="1.6" fill="#2B2D2C"/>
      <rect x="12" y="2" width="18" height="10" rx="4.5" class="tk-turret"/>
      <rect x="4" y="10" width="38" height="8" rx="3" class="tk-hull"/>
      <rect x="2" y="17" width="42" height="10" rx="5" fill="#2B2D2C"/>
      <path class="tk-tread" d="M7 22H39" stroke="#8C928E" stroke-width="5" stroke-dasharray="2 3"/>
      <circle cx="8" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="16" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="23" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="30" cy="22" r="2.6" fill="#C9D4CC"/><circle cx="38" cy="22" r="2.6" fill="#C9D4CC"/>
    </svg>`;

  function buildTank() {
    if (tank.built) return;
    tank.built = true;
    layer.insertAdjacentHTML("beforeend", `<div class="tank" hidden>${tankSVG}</div>
      <div class="tank-bubble" role="note" hidden><button type="button" class="tank-bubble-x" aria-label="Close">×</button><p>Psst! Try <strong>Under the sea mode</strong>. There's a sub down there that needs a pilot.</p><button type="button" class="tank-dive">Dive in</button></div>`);
    tank.el = $(".tank", layer); tank.bubble = $(".tank-bubble", layer);
    $(".tank-dive", layer).addEventListener("click", () => { hideBubble(); if (JD.setOcean) JD.setOcean(true); });
    $(".tank-bubble-x", layer).addEventListener("click", hideBubble);
    const foot = $(".site-footer");
    if (foot) new IntersectionObserver(([e]) => { tank.footerVisible = e.isIntersecting; }, { rootMargin: "0px 0px -25% 0px" }).observe(foot);
    document.addEventListener("visibilitychange", () => { tank.last = 0; });
  }
  function hideBubble() { tank.bubble.hidden = true; tank.told = true; }
  function startTank() {
    if (features.tank === false || reduced()) return;
    buildTank();
    tank.on = true; tank.box = null; tank.jump = null; tank.idle = 0.6;
    if (!tank.raf) { tank.last = 0; tank.raf = requestAnimationFrame(frameTank); }
  }
  function stopTank() { tank.on = false; if (tank.built) { tank.el.hidden = true; tank.bubble.hidden = true; } }

  // Point on the outside of a box's perimeter, clockwise from the top-left corner (a = which way is "up" for the tank)
  function perim(r, s) {
    const w = r.width, h = r.height, P = 2 * (w + h); s = ((s % P) + P) % P;
    if (s < w) return { x: r.left + s, y: r.top, a: 0 };
    if (s < w + h) return { x: r.right, y: r.top + (s - w), a: 90 };
    if (s < 2 * w + h) return { x: r.right - (s - w - h), y: r.bottom, a: 180 };
    return { x: r.left, y: r.bottom - (s - 2 * w - h), a: 270 };
  }
  const onScreen = (p, pad = 10) => p.x > -pad && p.x < innerWidth + pad && p.y > navH() - pad && p.y < innerHeight + pad;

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
    tank.jump = { from: { ...tank.pos }, el, s, t: 0, footer, fresh: tank.el.hidden };
    tank.el.hidden = false;
  }

  function frameTank(now) {
    tank.raf = 0;
    if (!tank.on) return;
    const dt = tank.last ? Math.min(0.05, (now - tank.last) / 1000) : 0; tank.last = now;
    const foot = $(".site-footer");
    const wantFooter = tank.footerVisible && foot && !tank.told;

    if (tank.jump) {
      const j = tank.jump; j.t += dt / TANK.jumpTime;
      const r = j.el.getBoundingClientRect(), to = j.footer ? { x: r.left + j.s, y: r.top } : perim(r, j.s), p = Math.min(1, j.t);
      const from = j.fresh ? { x: to.x - 90, y: Math.max(navH(), to.y - 140) } : j.from;
      const x = from.x + (to.x - from.x) * p, y = from.y + (to.y - from.y) * p - Math.sin(Math.PI * p) * 90;
      tank.ang = 0;
      draw(x, y, -18 * Math.sin(Math.PI * p) * (to.x < from.x ? -1 : 1), to.x < from.x ? -1 : 1);
      if (p >= 1) { tank.box = j.el; tank.s = j.s; tank.lap = 0; tank.footer = j.footer; tank.dir = 1; tank.jump = null; }
    } else if (tank.box && tank.box.isConnected) {
      const r = tank.box.getBoundingClientRect();
      if (tank.footer) {
        tank.s += tank.dir * TANK.speed * dt;
        if (tank.s > r.width - 50) tank.dir = -1; if (tank.s < 50) tank.dir = 1;
        const p = { x: r.left + tank.s, y: r.top };
        draw(p.x, p.y, 0, tank.dir);
        if (tank.footerVisible && !tank.told) showBubble();
        if (!onScreen(p, 40)) { tank.box = null; tank.footer = false; tank.bubble.hidden = true; }
      } else {
        tank.s += TANK.speed * dt; tank.lap += TANK.speed * dt;
        const p = perim(r, tank.s);
        let d = p.a - tank.ang; d = ((d + 540) % 360) - 180; tank.ang += d * Math.min(1, dt * 12);
        draw(p.x, p.y, tank.ang, 1);
        const P = 2 * (r.width + r.height);
        if (wantFooter) jumpTo(foot, true);
        else if (!onScreen(p)) { const nb = pickBox(Math.min(Math.max(p.y, navH()), innerHeight), tank.box); if (nb) jumpTo(nb); else { tank.el.hidden = true; tank.box = null; } }
        else if (tank.lap > P) { const nb = pickBox(r.top, tank.box); if (nb) jumpTo(nb); else tank.lap = 0; }
      }
    } else {
      tank.idle -= dt;
      if (tank.idle <= 0) {
        tank.idle = 0.5;
        if (wantFooter) jumpTo(foot, true);
        else { const nb = pickBox(navH()); if (nb) jumpTo(nb); }
      }
    }
    tank.raf = requestAnimationFrame(frameTank);
  }
  function draw(x, y, ang, flip) {
    tank.pos = { x, y };
    tank.el.style.transform = `translate(${x}px, ${y}px) rotate(${ang}deg) translate(${-TANK.w / 2}px, ${-TANK.h + 1}px) scaleX(${flip})`;
    if (!tank.bubble.hidden) tank.bubble.style.transform = `translate(${Math.min(Math.max(x - 40, 8), innerWidth - 268)}px, ${y - TANK.h - 10}px) translateY(-100%)`;
  }
  function showBubble() {
    if (!tank.bubble.hidden || tank.told) return;
    tank.bubble.hidden = false;
    clearTimeout(showBubble.t); showBubble.t = setTimeout(hideBubble, 14000);
  }

  /* ===================================================================
     MODE SWITCHING
     =================================================================== */
  function sync() {
    if (oceanOn()) { stopTank(); startSea(); }
    else { hideSea(); startTank(); }
  }
  document.addEventListener("jd:ocean", sync);
  $$("[data-dive]").forEach(b => b.addEventListener("click", (e) => { e.preventDefault(); if (JD.setOcean) JD.setOcean(true); }));
  sync();
})();
