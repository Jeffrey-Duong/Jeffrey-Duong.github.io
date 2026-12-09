/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · playground.js  (playground.html only)
   Three small demos, all simplified models:
     1. Gear ratio playground (SVG)
     2. Dropper drop (SVG, kinematics with optional drag + buoyancy)
     3. Pilot the AUV (canvas game)
   ✏️  Tunable numbers are in the CONFIG block at the top of each demo.
   ===================================================================== */
(function () {
  "use strict";
  const JD = window.JD || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = JD.store || { get: () => null, set: () => {} };
  const reduced = () => (JD.prefersReducedMotion ? JD.prefersReducedMotion() : matchMedia("(prefers-reduced-motion: reduce)").matches);
  const fmt = (v, dp = 1) => (isFinite(v) ? v.toLocaleString("en-CA", { minimumFractionDigits: dp, maximumFractionDigits: dp }) : "—");
  const NS = "http://www.w3.org/2000/svg";

  // Run a callback every frame only while an element is on screen
  function onScreenLoop(el, frame) {
    let visible = false, raf = 0, last = 0;
    const tick = (t) => { raf = 0; const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; if (frame(dt, t) !== false && visible) raf = requestAnimationFrame(tick); else last = 0; };
    const api = { kick() { if (!raf && visible) { last = 0; raf = requestAnimationFrame(tick); } } };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) api.kick(); }, { threshold: 0.05 }).observe(el);
    return api;
  }
  function bindRange(input, out, format, onChange) {
    const update = () => { const v = parseFloat(input.value); if (out) out.textContent = format(v); onChange(v); };
    input.addEventListener("input", update); update();
  }

  /* ===================================================================
     1 · GEARS
     =================================================================== */
  (function gears() {
    const root = $("#gears"); if (!root) return;
    const CONFIG = { idlerTeeth: 15, maxModule: 9 };
    const svg = $("#gear-svg", root);
    const st = { n1: 12, n2: 36, rpm: 20, torque: 10, idler: false, playing: !reduced(), th1: 0, crank: null, turns1: 0, prev1: 0 };

    function gearPath(N, m) {
      const rp = m * N / 2, ra = rp + m, rr = rp - 1.25 * m, pitch = 2 * Math.PI / N;
      let d = "";
      for (let k = 0; k < N; k++) {
        const c = k * pitch, a = [c - pitch * 0.30, c - pitch * 0.17, c + pitch * 0.17, c + pitch * 0.30, c + pitch * 0.5];
        const pts = [[rr, a[0]], [ra, a[1]], [ra, a[2]], [rr, a[3]], [rr, a[4]]];
        pts.forEach(([r, ang], i) => { d += (k === 0 && i === 0 ? "M" : "L") + (r * Math.cos(ang)).toFixed(2) + " " + (-r * Math.sin(ang)).toFixed(2); });
      }
      return d + "Z";
    }
    let layout = [];
    function build() {
      const chain = st.idler ? [st.n1, CONFIG.idlerTeeth, st.n2] : [st.n1, st.n2];
      const sum = chain.reduce((a, b) => a + b, 0), nmax = Math.max(...chain);
      const m = Math.min(CONFIG.maxModule, 540 / (sum + 4), 280 / (nmax + 2.5));
      let x = 300 - m * sum / 2 + m * chain[0] / 2;
      layout = chain.map((N, i) => { const g = { N, m, x, y: 170, r: m * N / 2 }; if (i < chain.length - 1) x += m * (N + chain[i + 1]) / 2; return g; });
      const names = st.idler ? ["Driver", "Idler", "Output"] : ["Driver", "Output"];
      svg.innerHTML = layout.map((g, i) => `
        <g transform="translate(${g.x} ${g.y})" class="gear gear-${i === 0 ? "in" : i === layout.length - 1 ? "out" : "idle"}">
          <g data-rot="${i}">
            <path d="${gearPath(g.N, m)}"/>
            <circle r="${Math.max(6, g.r * 0.22)}" class="gear-hub"/>
            ${g.r > 26 ? [0, 1, 2, 3, 4, 5].map(s => `<circle class="gear-hole" r="${(g.r * 0.12).toFixed(1)}" cx="${(g.r * 0.55 * Math.cos(s * Math.PI / 3)).toFixed(1)}" cy="${(g.r * 0.55 * Math.sin(s * Math.PI / 3)).toFixed(1)}"/>`).join("") : ""}
            <path class="gear-mark" d="M${(g.r * 0.25).toFixed(1)} 0H${(g.r - 1.25 * m - 2).toFixed(1)}"/>
          </g>
          <text y="${g.r + m + 22}" class="gear-label">${names[i]} · ${g.N}T</text>
        </g>`).join("") + `<text class="gear-hint" x="300" y="22">${reduced() && !st.playing ? "Press play, or drag the driver to turn it" : "Drag the driver to crank it by hand"}</text>`;
      readouts(); draw();
    }
    function angles() {
      const th = [st.th1];
      for (let i = 1; i < layout.length; i++) th.push(Math.PI + Math.PI / layout[i].N - th[i - 1] * layout[i - 1].N / layout[i].N);
      return th;
    }
    function draw() { angles().forEach((a, i) => { const g = svg.querySelector(`[data-rot="${i}"]`); if (g) g.setAttribute("transform", `rotate(${(-a * 180 / Math.PI).toFixed(3)})`); }); }
    function readouts() {
      const ratio = st.n2 / st.n1, outRpm = st.rpm / ratio, outT = st.torque * ratio;
      $("#gear-ratio", root).textContent = ratio >= 1 ? `${fmt(ratio, 2)} : 1` : `1 : ${fmt(1 / ratio, 2)}`;
      $("#gear-out-rpm", root).textContent = `${fmt(outRpm, 1)} rpm`;
      $("#gear-out-t", root).textContent = `${fmt(outT, 1)} N·m`;
      $("#gear-dir", root).textContent = st.idler ? "Same as driver" : "Opposite to driver";
      $("#gear-verdict", root).textContent = Math.abs(ratio - 1) < 1e-9 ? "Same speed, same torque. Just a change of direction." :
        ratio > 1 ? `Slower by ${fmt(ratio, 2)}×, but ${fmt(ratio, 2)}× the torque. Good for lifting and pushing.` :
        `${fmt(1 / ratio, 2)}× faster, but only ${fmt(ratio, 2)}× the torque. Good for spinning things fast.`;
      $("#gear-play", root).textContent = st.playing ? "Pause" : "Play";
      $("#gear-play", root).setAttribute("aria-pressed", String(st.playing));
    }
    const loop = onScreenLoop(root, (dt) => {
      if (st.playing && !st.crank) st.th1 -= st.rpm / 60 * 2 * Math.PI * dt;   // clockwise
      countTurns(); draw();
      return st.playing || !!st.crank;
    });
    function countTurns() {
      const d = st.prev1 - st.th1; st.prev1 = st.th1; st.turns1 += d / (2 * Math.PI);
      $("#gear-turns", root).textContent = `Driver ${fmt(Math.abs(st.turns1), 1)} turns → output ${fmt(Math.abs(st.turns1) * st.n1 / st.n2, 1)}`;
    }
    bindRange($("#gear-n1", root), $("#gear-n1-out", root), v => `${v} teeth`, v => { st.n1 = v; build(); });
    bindRange($("#gear-n2", root), $("#gear-n2-out", root), v => `${v} teeth`, v => { st.n2 = v; build(); });
    bindRange($("#gear-rpm", root), $("#gear-rpm-out", root), v => `${v} rpm`, v => { st.rpm = v; readouts(); });
    bindRange($("#gear-t", root), $("#gear-t-out", root), v => `${v} N·m`, v => { st.torque = v; readouts(); });
    $("#gear-idler", root).addEventListener("change", (e) => { st.idler = e.target.checked; build(); });
    $("#gear-play", root).addEventListener("click", () => { st.playing = !st.playing; readouts(); loop.kick(); });
    $("#gear-reset", root).addEventListener("click", () => { st.turns1 = 0; countTurns(); });
    $$("[data-gear-preset]", root).forEach(b => b.addEventListener("click", () => {
      const [a, c] = b.dataset.gearPreset.split(",").map(Number);
      $("#gear-n1", root).value = a; $("#gear-n2", root).value = c;
      st.n1 = a; st.n2 = c; $("#gear-n1-out", root).textContent = `${a} teeth`; $("#gear-n2-out", root).textContent = `${c} teeth`; build();
    }));
    // Hand crank: drag on the driver gear
    const toLocal = (e) => { const r = svg.getBoundingClientRect(), s = 600 / r.width; return [(e.clientX - r.left) * s - layout[0].x, (e.clientY - r.top) * s - layout[0].y]; };
    svg.addEventListener("pointerdown", (e) => {
      const [x, y] = toLocal(e); if (Math.hypot(x, y) > layout[0].r + layout[0].m) return;
      svg.setPointerCapture(e.pointerId); st.crank = { a: Math.atan2(-y, x), th: st.th1 }; svg.classList.add("is-cranking"); loop.kick();
    });
    svg.addEventListener("pointermove", (e) => {
      const [x, y] = toLocal(e);
      if (!st.crank) { svg.classList.toggle("over-driver", layout[0] && Math.hypot(x, y) <= layout[0].r + layout[0].m); return; }
      st.th1 = st.crank.th + (Math.atan2(-y, x) - st.crank.a);
    });
    const end = () => { st.crank = null; svg.classList.remove("is-cranking"); };
    svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
    build();
  })();

  /* ===================================================================
     2 · DROPPER
     =================================================================== */
  (function dropper() {
    const root = $("#dropper"); if (!root) return;
    const CONFIG = { diameter: 0.04, Cd: 0.47, g: 9.81, rho: { water: 1000, air: 1.2 } };   // 4 cm sphere, smooth-sphere Cd
    const svg = $("#drop-svg", root);
    const st = { h: 2, m: 0.15, drag: true, medium: "water", slow: false, sim: null, t: 0, running: false };
    const V = Math.PI * CONFIG.diameter ** 3 / 6, A = Math.PI * CONFIG.diameter ** 2 / 4;

    function simulate() {
      const rho = CONFIG.rho[st.medium], g = CONFIG.g, m = st.m;
      const ideal = Math.sqrt(2 * st.h / g);
      const res = { ideal, idealV: g * ideal, pts: [], floats: false, t: NaN, v: NaN, vt: NaN };
      if (!st.drag) { res.t = ideal; res.v = res.idealV; for (let i = 0; i <= 60; i++) { const t = ideal * i / 60; res.pts.push([t, 0.5 * g * t * t]); } return res; }
      const B = rho * V * g, W = m * g, k = 0.5 * rho * CONFIG.Cd * A;
      if (B >= W) { res.floats = true; res.density = m / V; return res; }
      res.vt = Math.sqrt((W - B) / k);
      // RK4 on y'' = (W - B - k v|v|) / m   (y measured downward)
      let y = 0, v = 0, t = 0; const dt = 0.0005, acc = (vv) => (W - B - k * vv * Math.abs(vv)) / m;
      res.pts.push([0, 0]);
      while (y < st.h && t < 30) {
        const k1v = acc(v), k1y = v, k2v = acc(v + k1v * dt / 2), k2y = v + k1v * dt / 2, k3v = acc(v + k2v * dt / 2), k3y = v + k2v * dt / 2, k4v = acc(v + k3v * dt), k4y = v + k3v * dt;
        const ny = y + dt / 6 * (k1y + 2 * k2y + 2 * k3y + k4y), nv = v + dt / 6 * (k1v + 2 * k2v + 2 * k3v + k4v);
        if (ny >= st.h) { const f = (st.h - y) / (ny - y); t += f * dt; v += f * (nv - v); y = st.h; res.pts.push([t, y]); break; }
        y = ny; v = nv; t += dt;
        if (Math.round(t / dt) % 40 === 0) res.pts.push([t, y]);
      }
      res.t = t; res.v = v;
      return res;
    }
    const yAt = (pts, t) => { if (t <= 0) return 0; for (let i = 1; i < pts.length; i++) if (pts[i][0] >= t) { const [t0, y0] = pts[i - 1], [t1, y1] = pts[i]; return y0 + (y1 - y0) * (t - t0) / (t1 - t0 || 1); } return pts[pts.length - 1][1]; };

    // Scene geometry (viewBox 600 x 420): left = side view, right = height-time chart
    const top = 104, bottom = 380, sceneX = 150;
    function render() {
      const s = st.sim, scale = (bottom - top) / st.h, water = st.medium === "water";
      const ideal = s.pts.length && !st.drag ? s.pts : null;
      const yReal = s.floats ? -Math.min(st.t, 1.2) * 0.25 : yAt(s.pts, st.t);
      const yIdeal = 0.5 * CONFIG.g * Math.min(st.t, s.ideal) ** 2;
      const ticks = []; const step = st.h <= 1.5 ? 0.25 : st.h <= 3 ? 0.5 : 1;
      for (let v = 0; v <= st.h + 1e-9; v += step) ticks.push(`<path class="drop-tick" d="M44 ${top + v * scale}h10"/><text class="drop-ticktxt" x="40" y="${top + v * scale + 4}">${fmt(st.h - v, step < 1 ? 2 : 0)}</text>`);
      // chart
      const cx0 = 330, cx1 = 585, cy0 = 120, cy1 = 360, tMax = Math.max(s.ideal, isFinite(s.t) ? s.t : 0, 0.1) * 1.05;
      const px = (t) => cx0 + (cx1 - cx0) * t / tMax, py = (y) => cy0 + (cy1 - cy0) * (y / st.h);
      const idealPath = Array.from({ length: 41 }, (_, i) => { const t = s.ideal * i / 40; return `${i ? "L" : "M"}${px(t).toFixed(1)} ${py(0.5 * CONFIG.g * t * t).toFixed(1)}`; }).join("");
      const realPath = st.drag && !s.floats ? s.pts.map((p, i) => `${i ? "L" : "M"}${px(p[0]).toFixed(1)} ${py(p[1]).toFixed(1)}`).join("") : "";
      const cursorT = Math.min(st.t, tMax / 1.05);
      svg.innerHTML = `
        <rect class="${water ? "drop-water" : "drop-air"}" x="60" y="${top - 30}" width="190" height="${bottom - top + 40}" rx="10"/>
        ${water ? `<path class="drop-surface" d="M60 ${top - 30}q24 -8 48 0t48 0t48 0t46 0"/>` : ""}
        <path class="drop-axis" d="M54 ${top}V${bottom}"/>${ticks.join("")}<text class="drop-ticktxt" x="40" y="${top - 16}">m</text>
        <g class="drop-auv" transform="translate(${sceneX} ${top - 22})">
          <rect x="-62" y="-14" width="124" height="28" rx="14"/><rect class="drop-auv-fin" x="-74" y="-6" width="14" height="12" rx="3"/>
          <rect class="drop-auv-tube" x="-8" y="10" width="16" height="16" rx="3"/>
        </g>
        <g class="drop-bin"><path d="M${sceneX - 34} ${bottom - 6}V${bottom + 14}H${sceneX + 34}V${bottom - 6}"/><text x="${sceneX}" y="${bottom + 30}">bin</text></g>
        ${st.drag && !s.floats ? `<circle class="drop-ghost" cx="${sceneX - 22}" cy="${top + Math.min(yIdeal, st.h) * scale}" r="9"/>` : ""}
        <circle class="drop-ball${s.floats ? " is-floating" : ""}" cx="${st.drag && !s.floats ? sceneX + 22 : sceneX}" cy="${top + yReal * scale}" r="10"/>
        <text class="drop-clock" x="${sceneX}" y="34">${fmt(st.t, 2)} s</text>
        <g class="drop-chart">
          <text class="drop-charttitle" x="${cx0}" y="${cy0 - 44}">Distance fallen vs time</text>
          <path class="drop-line-ideal" d="M${cx0} ${cy0 - 24}h22"/><text class="drop-key" x="${cx0 + 28}" y="${cy0 - 20}">no drag (open circle)</text>
          ${st.drag && !s.floats ? `<path class="drop-line-real" d="M${cx0 + 150} ${cy0 - 24}h22"/><text class="drop-key is-real" x="${cx0 + 178}" y="${cy0 - 20}">${st.medium === "water" ? "real, in water" : "real, in air"}</text>` : ""}
          <path class="drop-axis" d="M${cx0} ${cy0}V${cy1}H${cx1}"/>
          <text class="drop-ticktxt" x="${cx0 - 6}" y="${cy0 + 4}">0</text><text class="drop-ticktxt" x="${cx0 - 6}" y="${cy1 + 4}">${fmt(st.h, 1)} m</text>
          <text class="drop-ticktxt is-x" x="${cx1}" y="${cy1 + 18}">${fmt(tMax, 2)} s</text><text class="drop-ticktxt is-x" x="${cx0}" y="${cy1 + 18}">0</text>
          <path class="drop-line-ideal" d="${idealPath}"/>${realPath ? `<path class="drop-line-real" d="${realPath}"/>` : ""}
          <path class="drop-cursor" d="M${px(cursorT)} ${cy0}V${cy1}"/>
        </g>`;
    }
    function results() {
      const s = st.sim, out = $("#drop-results", root);
      if (s.floats) {
        out.innerHTML = `<div class="pg-callout is-warn"><strong>It floats!</strong> A ${fmt(st.m * 1000, 0)} g, 4 cm marker is ${fmt(s.density, 0)} kg/m³, lighter than water, so buoyancy wins. Make it heavier.</div>`;
        return;
      }
      const rows = [["Drop time (no drag)", `${fmt(s.ideal, 2)} s`], ["Impact speed (no drag)", `${fmt(s.idealV, 2)} m/s`]];
      if (st.drag) rows.push(["Drop time (with " + (st.medium === "water" ? "drag + buoyancy" : "drag") + ")", `${fmt(s.t, 2)} s`], ["Impact speed", `${fmt(s.v, 2)} m/s`], ["Terminal speed", `${fmt(s.vt, 2)} m/s`], ["Slower by", `${fmt((s.t / s.ideal - 1) * 100, 0)}%`]);
      out.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    }
    const loop = onScreenLoop(root, (dt) => {
      if (!st.running) return false;
      st.t += dt * (st.slow ? 0.25 : 1);
      const end = st.sim.floats ? 1.5 : Math.max(st.sim.ideal, isFinite(st.sim.t) ? st.sim.t : 0);
      if (st.t >= end) { st.t = end; st.running = false; $("#drop-go", root).textContent = "Drop again"; root.querySelector(".drop-stage").classList.add("is-landed"); setTimeout(() => root.querySelector(".drop-stage").classList.remove("is-landed"), 400); }
      render(); return st.running;
    });
    function recompute() { st.sim = simulate(); st.t = 0; st.running = false; $("#drop-go", root).textContent = "Drop it"; render(); results(); }
    bindRange($("#drop-h", root), $("#drop-h-out", root), v => `${fmt(v, 1)} m`, v => { st.h = v; recompute(); });
    bindRange($("#drop-m", root), $("#drop-m-out", root), v => `${fmt(v * 1000, 0)} g`, v => { st.m = v; recompute(); });
    $("#drop-drag", root).addEventListener("change", (e) => { st.drag = e.target.checked; recompute(); });
    $$('[name="drop-medium"]', root).forEach(r => r.addEventListener("change", (e) => { st.medium = e.target.value; recompute(); }));
    $("#drop-slow", root).addEventListener("change", (e) => { st.slow = e.target.checked; });
    $("#drop-go", root).addEventListener("click", () => { st.t = 0; st.running = true; $("#drop-go", root).textContent = "Dropping…"; loop.kick(); });
    recompute();
  })();

  /* ===================================================================
     3 · PILOT THE AUV
     =================================================================== */
  (function auvGame() {
    const root = $("#auv-game"); if (!root) return;
    const canvas = $("#auv-canvas", root), ctx = canvas.getContext("2d");
    const W = 960, H = 540;
    // ✏️ Course layout (logical 960 x 540 px). Gates: x, centre y, opening height.
    const CONFIG = {
      start: { x: 70, y: 270 },
      gates: [{ x: 230, y: 300, gap: 130 }, { x: 420, y: 170, gap: 120 }, { x: 600, y: 370, gap: 115 }, { x: 790, y: 210, gap: 110 }],
      buoys: [{ x: 320, y: 250, c: "#E2574C" }, { x: 330, y: 440, c: "#3FAE6A" }, { x: 510, y: 300, c: "#F2C14E" }, { x: 515, y: 95, c: "#E2574C" }, { x: 695, y: 290, c: "#3FAE6A" }, { x: 700, y: 470, c: "#E2574C" }, { x: 880, y: 330, c: "#F2C14E" }],
      bin: { x: 885, y: 470, r: 34 },
      penalty: 2, thrust: 700, drag: 1.7, maxSpeed: 280, subR: 15,
    };
    const BEST_KEY = "jd-auv-best";
    let state = "ready", sub, t, penalties, next, keys = new Set(), pointer = null, particles = [], flashes = [], raf = 0, last = 0, lastHit = -9, finishT = 0, dpr = 1, scale = 1, visible = true;
    const overlay = $("#auv-overlay", root), pauseBtn = $("#auv-pause", root);
    const best = () => parseFloat(store.get(BEST_KEY) || "") || null;

    function reset() {
      sub = { x: CONFIG.start.x, y: CONFIG.start.y, vx: 0, vy: 0, a: 0 };
      t = 0; penalties = 0; next = 0; particles = []; flashes = []; lastHit = -9; finishT = 0;
    }
    function resize() {
      const w = canvas.clientWidth; dpr = Math.min(2, window.devicePixelRatio || 1); scale = w / W;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * H / W * dpr);
      draw();
    }
    function show(html) { overlay.innerHTML = html; overlay.hidden = !html; }
    function setState(s) {
      state = s;
      root.classList.toggle("is-playing", s === "playing");
      pauseBtn.textContent = s === "paused" ? "Resume" : "Pause";
      pauseBtn.disabled = !(s === "playing" || s === "paused");
      if (s === "ready") show(`<h3>Pilot the AUV</h3><p>Steer through the 4 gates in order, dodge the buoys (+${CONFIG.penalty} s each bump), then hover over the bin to drop your marker.</p><p class="auv-keys">Mouse or finger: the sub follows your pointer. Keys: arrows or WASD. P to pause.</p><button class="btn btn-primary" type="button" data-auv="start">Start</button>${best() ? `<p class="auv-best">Your best: ${fmt(best(), 2)} s</p>` : ""}`);
      else if (s === "paused") show(`<h3>Paused</h3><button class="btn btn-primary" type="button" data-auv="resume">Resume</button> <button class="btn" type="button" data-auv="restart">Restart</button>`);
      else if (s === "playing") show("");
    }
    function start() { reset(); setState("playing"); canvas.focus({ preventScroll: true }); loopStart(); }
    function finish() {
      const total = t + penalties, prev = best(), isBest = !prev || total < prev;
      if (isBest) store.set(BEST_KEY, total.toFixed(3));
      setState("done");
      show(`<h3>${isBest ? "New best!" : "Marker dropped!"}</h3><p class="auv-time">${fmt(total, 2)} s</p><p>${fmt(t, 2)} s driving${penalties ? ` + ${fmt(penalties, 0)} s in penalties` : ", no bumps. Clean run!"}</p>${!isBest ? `<p class="auv-best">Your best: ${fmt(prev, 2)} s</p>` : ""}<button class="btn btn-primary" type="button" data-auv="restart">Go again</button>`);
    }
    overlay.addEventListener("click", (e) => {
      const a = e.target.closest("[data-auv]")?.dataset.auv;
      if (a === "start" || a === "restart") start();
      if (a === "resume") { setState("playing"); loopStart(); }
    });
    pauseBtn.addEventListener("click", () => { if (state === "playing") pause(); else if (state === "paused") { setState("playing"); loopStart(); } });
    $("#auv-restart", root).addEventListener("click", () => { reset(); setState("ready"); draw(); });
    function pause() { if (state === "playing") { setState("paused"); keys.clear(); } }
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) pause(); }, { threshold: 0.25 }).observe(canvas);

    // Keys: captured on window so the site's one-letter page shortcuts don't fire mid-game
    const GAME_KEYS = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", w: "u", s: "d", a: "l", d: "r", W: "u", S: "d", A: "l", D: "r" };
    window.addEventListener("keydown", (e) => {
      if (state !== "playing" && state !== "paused") return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "p" || e.key === "P" || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); state === "playing" ? pause() : (setState("playing"), loopStart()); return; }
      if (state === "playing" && GAME_KEYS[e.key]) { e.preventDefault(); e.stopPropagation(); keys.add(GAME_KEYS[e.key]); }
    }, true);
    window.addEventListener("keyup", (e) => { if (GAME_KEYS[e.key]) keys.delete(GAME_KEYS[e.key]); }, true);
    const toWorld = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || pointer) pointer = toWorld(e); });
    canvas.addEventListener("pointerdown", (e) => { if (state !== "playing") return; pointer = toWorld(e); if (e.pointerType !== "mouse") canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") pointer = null; });
    canvas.addEventListener("pointerleave", () => { pointer = null; });

    function loopStart() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
    function frame(ts) {
      raf = 0;
      const dt = last ? Math.min(0.04, (ts - last) / 1000) : 0; last = ts;
      if (state === "playing") step(dt);
      draw(ts / 1000);
      if (state === "playing" || (state === "finishing")) raf = requestAnimationFrame(frame);
    }
    function segPush(px, py, x1, y1, x2, y2, R) {
      const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy, tt = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L2));
      const cx = x1 + tt * dx, cy = y1 + tt * dy, d = Math.hypot(px - cx, py - cy);
      return d < R ? { nx: (px - cx) / (d || 1), ny: (py - cy) / (d || 1), depth: R - d } : null;
    }
    function bump(n, px, py) {
      sub.x += n.nx * n.depth; sub.y += n.ny * n.depth;
      const vn = sub.vx * n.nx + sub.vy * n.ny;
      if (vn < 0) { sub.vx -= 1.6 * vn * n.nx; sub.vy -= 1.6 * vn * n.ny; }
      if (t - lastHit > 0.7) { lastHit = t; penalties += CONFIG.penalty; flashes.push({ x: px, y: py, t: 0, txt: `+${CONFIG.penalty} s` }); }
    }
    function step(dt) {
      if (finishT) { finishT += dt; if (finishT > 0.9) { finish(); } return; }
      t += dt;
      let ax = 0, ay = 0;
      if (keys.size) { ax = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0); ay = (keys.has("d") ? 1 : 0) - (keys.has("u") ? 1 : 0); }
      else if (pointer) { const dx = pointer.x - sub.x, dy = pointer.y - sub.y, d = Math.hypot(dx, dy); if (d > 12) { const k = Math.min(1, d / 120); ax = dx / d * k; ay = dy / d * k; } }
      const al = Math.hypot(ax, ay); if (al > 1) { ax /= al; ay /= al; }
      sub.vx += ax * CONFIG.thrust * dt; sub.vy += ay * CONFIG.thrust * dt;
      const damp = Math.exp(-CONFIG.drag * dt); sub.vx *= damp; sub.vy *= damp;
      const sp = Math.hypot(sub.vx, sub.vy); if (sp > CONFIG.maxSpeed) { sub.vx *= CONFIG.maxSpeed / sp; sub.vy *= CONFIG.maxSpeed / sp; }
      const ox = sub.x;
      sub.x += sub.vx * dt; sub.y += sub.vy * dt;
      if (sp > 8) { const target = Math.atan2(sub.vy, sub.vx); let d = target - sub.a; d = Math.atan2(Math.sin(d), Math.cos(d)); sub.a += d * Math.min(1, dt * 8); }
      // walls (surface at y = 40, seabed at y = H - 24)
      const R = CONFIG.subR;
      if (sub.x < R) { sub.x = R; sub.vx = Math.abs(sub.vx) * 0.4; } if (sub.x > W - R) { sub.x = W - R; sub.vx = -Math.abs(sub.vx) * 0.4; }
      if (sub.y < 40 + R) { sub.y = 40 + R; sub.vy = Math.abs(sub.vy) * 0.4; } if (sub.y > H - 24 - R) { sub.y = H - 24 - R; sub.vy = -Math.abs(sub.vy) * 0.4; }
      // gates: two pipes above and below the opening; pass = cross the gate line inside the opening
      CONFIG.gates.forEach((g, i) => {
        const yTop = g.y - g.gap / 2, yBot = g.y + g.gap / 2;
        [[yTop - 70, yTop], [yBot, yBot + 70]].forEach(([a, b]) => { const n = segPush(sub.x, sub.y, g.x, a, g.x, b, R + 5); if (n) bump(n, g.x, sub.y); });
        if (i === next && ox < g.x && sub.x >= g.x && sub.y > yTop && sub.y < yBot) { next++; flashes.push({ x: g.x, y: g.y, t: 0, txt: next === CONFIG.gates.length ? "All gates! Find the bin" : `Gate ${next} ✓`, good: true }); }
      });
      const bob = (b) => reduced() ? 0 : Math.sin(t * 1.6 + b.x) * 5;
      CONFIG.buoys.forEach(b => { const by = b.y + bob(b), d = Math.hypot(sub.x - b.x, sub.y - by), rr = R + 16; if (d < rr) bump({ nx: (sub.x - b.x) / (d || 1), ny: (sub.y - by) / (d || 1), depth: rr - d }, b.x, by); });
      if (next === CONFIG.gates.length && Math.hypot(sub.x - CONFIG.bin.x, sub.y - (CONFIG.bin.y - 50)) < CONFIG.bin.r + 10) { finishT = 0.0001; sub.vx = sub.vy = 0; }
      // bubbles
      if (!reduced() && al > 0.1 && Math.random() < 0.6) particles.push({ x: sub.x - Math.cos(sub.a) * 26, y: sub.y - Math.sin(sub.a) * 26, r: 1.5 + Math.random() * 3, life: 1 });
      particles.forEach(p => { p.y -= 30 * dt; p.x += (Math.random() - 0.5) * 10 * dt; p.life -= dt * 0.9; });
      particles = particles.filter(p => p.life > 0).slice(-80);
      flashes.forEach(f => { f.t += dt; }); flashes = flashes.filter(f => f.t < 1.3);
    }

    function draw(time = 0) {
      if (!ctx) return;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      const grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, "#2E7FA6"); grad.addColorStop(1, "#0C2F45");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      // surface + rays
      ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(0, 0, W, 40);
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 40 + Math.sin(x / 40 + (reduced() ? 0 : time * 1.5)) * 3); ctx.stroke();
      ctx.fillStyle = "#C9B48A"; ctx.fillRect(0, H - 24, W, 24);
      ctx.fillStyle = "rgba(0,0,0,.12)"; for (let x = 10; x < W; x += 46) ctx.fillRect(x, H - 16, 18, 3);
      // bin
      const bn = CONFIG.bin, binReady = next === CONFIG.gates.length;
      ctx.strokeStyle = binReady ? "#F2C14E" : "rgba(255,255,255,.55)"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bn.x - bn.r, H - 70); ctx.lineTo(bn.x - bn.r, H - 26); ctx.lineTo(bn.x + bn.r, H - 26); ctx.lineTo(bn.x + bn.r, H - 70); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.font = "600 13px Outfit, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("BIN", bn.x, H - 40);
      if (binReady && !reduced()) { ctx.strokeStyle = `rgba(242,193,78,${0.4 + 0.3 * Math.sin(time * 5)})`; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(bn.x, bn.y - 50, bn.r + 10, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      // gates
      CONFIG.gates.forEach((g, i) => {
        const yTop = g.y - g.gap / 2, yBot = g.y + g.gap / 2, done = i < next, isNext = i === next;
        ctx.strokeStyle = done ? "rgba(255,255,255,.3)" : isNext ? "#FF8A3D" : "#D9733A"; ctx.lineWidth = 10; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(g.x, yTop - 70); ctx.lineTo(g.x, yTop); ctx.moveTo(g.x, yBot); ctx.lineTo(g.x, yBot + 70); ctx.stroke();
        if (isNext) { ctx.strokeStyle = `rgba(255,138,61,${reduced() ? 0.5 : 0.3 + 0.25 * Math.sin(time * 6)})`; ctx.lineWidth = 2; ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.moveTo(g.x, yTop + 8); ctx.lineTo(g.x, yBot - 8); ctx.stroke(); ctx.setLineDash([]); }
        ctx.fillStyle = done ? "rgba(255,255,255,.45)" : "#fff"; ctx.font = "400 22px 'Bebas Neue', Oswald, sans-serif"; ctx.fillText(done ? "✓" : String(i + 1), g.x, yTop - 80);
      });
      // buoys
      CONFIG.buoys.forEach(b => {
        const by = b.y + (reduced() ? 0 : Math.sin((state === "playing" || state === "paused" ? t : time) * 1.6 + b.x) * 5);
        ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.x, by + 16); ctx.lineTo(b.x, H - 24); ctx.stroke();
        ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, by, 16, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(b.x - 5, by - 5, 5, 0, 7); ctx.fill();
      });
      // particles
      particles.forEach(p => { ctx.strokeStyle = `rgba(255,255,255,${p.life * 0.6})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.stroke(); });
      // marker dropping into the bin
      if (finishT) { const y = sub.y + 12 + 300 * finishT * finishT; ctx.fillStyle = "#F2C14E"; ctx.beginPath(); ctx.arc(sub.x, Math.min(y, H - 34), 6, 0, 7); ctx.fill(); }
      // sub
      if (sub) {
        ctx.save(); ctx.translate(sub.x, sub.y); ctx.rotate(Math.abs(Math.cos(sub.a)) > 0.2 ? Math.atan(Math.tan(sub.a)) * 0.6 : 0);
        const flip = Math.cos(sub.a) < 0 ? -1 : 1; ctx.scale(flip, 1);
        ctx.fillStyle = "#F2C14E"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-26, -11, 52, 22, 11) : ctx.rect(-26, -11, 52, 22); ctx.fill();
        ctx.fillStyle = "#2B2D2C"; ctx.fillRect(-32, -8, 7, 16); ctx.fillRect(-6, -16, 14, 6);
        ctx.fillStyle = "#9ED8F0"; ctx.beginPath(); ctx.arc(16, -2, 5, 0, 7); ctx.fill();
        ctx.restore();
      }
      // flashes
      flashes.forEach(f => { ctx.globalAlpha = Math.max(0, 1 - f.t / 1.3); ctx.fillStyle = f.good ? "#B9F5C8" : "#FFB3A8"; ctx.font = "600 18px Outfit, system-ui, sans-serif"; ctx.fillText(f.txt, f.x, f.y - 24 - f.t * 30); ctx.globalAlpha = 1; });
      // HUD
      ctx.textAlign = "left"; ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(10, 52, 250, 34);
      ctx.fillStyle = "#fff"; ctx.font = "600 16px Outfit, system-ui, sans-serif";
      ctx.fillText(`⏱ ${fmt((t || 0) + (penalties || 0), 1)} s   Gates ${next || 0}/${CONFIG.gates.length}${best() ? `   Best ${fmt(best(), 1)}` : ""}`, 20, 75);
      ctx.textAlign = "center";
    }

    new ResizeObserver(resize).observe(canvas);
    reset(); setState("ready"); resize();
  })();

  /* Caption toggles: "Plain English" / "For engineers" per demo */
  $$(".pg-captions").forEach(box => {
    const btns = $$("[data-cap]", box);
    btns.forEach(b => b.addEventListener("click", () => {
      btns.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      $$("[data-cap-body]", box).forEach(p => { p.hidden = p.dataset.capBody !== b.dataset.cap; });
    }));
  });
})();
