/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · projects.js  (projects.html + resume.html)
   • Projects: cards come from assets/data/projects.json. Category filter,
     skill-chip highlighter and a detail panel (Problem / What I did / Results).
     URL options: ?project=auv opens a project, ?skill=SolidWorks highlights
     a skill, ?cat=Robotics filters.
   • Resume: the same skill chips highlight matching roles in the timeline
     (each role lists its skills in data-skills="A, B, C").
   ✏️  Edit project text in assets/data/projects.json, not here.
   ===================================================================== */
(function () {
  "use strict";
  const JD = window.JD || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const params = new URLSearchParams(location.search);
  const CATEGORIES = ["All", "Robotics", "Manufacturing", "Design", "Co-op", "Analysis/Code", "3D"];
  // ✏️ Skills in the chip row, in this order. Any other skill in projects.json is added after these.
  // Only these appear as chips (a ?skill= link to anything else still works and adds its own chip).
  const SKILL_ORDER = ["SolidWorks", "Creo", "FEA", "Flow analysis", "MATLAB", "JavaScript", "Python", "Arduino", "3D printing", "Lathe", "CNC", "CMM", "Blender", "Power BI", "OpenLCA", "CODESYS", "Ladder Logic", "Structured Text"];
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();

  function setParam(key, value) {
    const u = new URL(location.href);
    if (value) u.searchParams.set(key, value); else u.searchParams.delete(key);
    try { history.replaceState(null, "", u.pathname + u.search + u.hash); } catch { /* ignore */ }
  }

  // Shared skill chip row (both pages)
  function skillRow(host, skills, onPick) {
    host.innerHTML = `<span class="skill-row-label">Highlight a skill:</span>` +
      skills.map((s) => `<button type="button" class="chip chip-sm" data-skill="${esc(s)}" aria-pressed="false">${esc(s)}</button>`).join("") +
      `<button type="button" class="chip chip-sm chip-clear" data-skill="" hidden>Clear ×</button>`;
    host.addEventListener("click", (e) => { const b = e.target.closest("[data-skill]"); if (b) onPick(b.dataset.skill); });
    return (active) => {
      $$("[data-skill]", host).forEach((b) => { if (b.dataset.skill) b.setAttribute("aria-pressed", String(norm(b.dataset.skill) === norm(active || ""))); });
      $(".chip-clear", host).hidden = !active;
    };
  }

  const chipList = (extra) => (extra && !SKILL_ORDER.some((s) => norm(s) === norm(extra)) ? [...SKILL_ORDER, extra] : SKILL_ORDER);

  /* =================================================================== PROJECTS */
  async function projectsPage() {
    const grid = $("#project-grid"); if (!grid) return;
    let data;
    try { data = await (await fetch("assets/data/projects.json")).json(); }
    catch { grid.innerHTML = `<p class="muted">Couldn't load the project list. Open the site through a local server (VS Code Live Server), not straight from the file.</p>`; return; }
    const projects = data.projects || [];
    const skillsOf = (p) => [...(p.skills || []), ...(p.extraSkills || [])];
    let cat = CATEGORIES.includes(params.get("cat")) ? params.get("cat") : "All";
    let skill = params.get("skill") || "";
    const allSkills = chipList(skill);

    // category chips
    const catHost = $("#project-cats");
    catHost.innerHTML = CATEGORIES.map((c) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c)}</button>`).join("");
    catHost.addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (!b) return; cat = b.dataset.cat; setParam("cat", cat === "All" ? "" : cat); apply(); });
    const markSkill = skillRow($("#project-skills"), allSkills, (s) => { skill = norm(s) === norm(skill) ? "" : s; setParam("skill", skill); apply(); });

    // cards
    grid.innerHTML = projects.map((p, i) => {
      const img = p.images && p.images[0];
      const media = p.youtube && p.youtube.length
        ? `<div class="yt-loop" data-yt="${esc(p.youtube[0])}" data-title="${esc(p.title)}"></div>`
        : img ? `<img src="${esc(img.src)}" alt="${esc(img.alt)}" loading="lazy" data-no-lightbox>` : "";
      return `<article class="card proj-card tilt" data-id="${esc(p.id)}" style="--i:${i}">
        <div class="card-media">${media}${p.badge ? `<span class="proj-badge">${esc(p.badge)}</span>` : ""}</div>
        <div class="card-body">
          <div class="meta">${(p.category || []).map((c) => `<span class="tag">${esc(c)}</span>`).join("")}</div>
          <h3>${esc(p.title)}</h3>
          <p class="muted">${esc(p.short)}</p>
          <p class="proj-skills">${skillsOf(p).map((s) => `<span data-s="${esc(norm(s))}">${esc(s)}</span>`).join("")}</p>
          <span class="arrow-link">Details</span>
        </div>
        <button type="button" class="card-link" data-open="${esc(p.id)}"><span>${esc(p.title)} details</span></button>
      </article>`;
    }).join("");
    if (JD.initTilt) JD.initTilt(grid);
    if (JD.initYouTubeLoops) JD.initYouTubeLoops(grid);
    grid.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) openPanel(b.dataset.open, b); });

    const status = $("#project-status");
    function apply() {
      $$("[data-cat]", catHost).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === cat)));
      markSkill(skill);
      let shown = 0, matched = 0;
      $$(".proj-card", grid).forEach((card) => {
        const p = projects.find((q) => q.id === card.dataset.id);
        const inCat = cat === "All" || (p.category || []).includes(cat);
        const hasSkill = !!skill && skillsOf(p).some((s) => norm(s) === norm(skill));
        card.hidden = !inCat;
        card.classList.toggle("is-match", hasSkill);
        card.classList.toggle("is-dim", !!skill && !hasSkill);
        $$(".proj-skills span", card).forEach((s) => s.classList.toggle("is-on", !!skill && s.dataset.s === norm(skill)));
        if (inCat) shown++; if (inCat && hasSkill) matched++;
      });
      const resumeLink = skill ? ` <a href="resume.html?skill=${encodeURIComponent(skill)}">See it on my resume →</a>` : "";
      status.innerHTML = skill
        ? (matched ? `<strong>${matched}</strong> ${matched === 1 ? "project uses" : "projects use"} <strong>${esc(skill)}</strong>.${resumeLink}`
                   : `No project card uses <strong>${esc(skill)}</strong> yet.${resumeLink}`)
        : `Showing <strong>${shown}</strong> ${shown === 1 ? "project" : "projects"}. Click a card for the full story.`;
    }
    apply();

    // detail panel
    const panel = $("#proj-panel"), body = $("#proj-panel-body");
    let current = null, returnFocus = null;
    function openPanel(id, from) {
      const i = projects.findIndex((q) => q.id === id); if (i < 0) return;
      const p = projects[i]; current = i; returnFocus = from || returnFocus;
      const imgs = p.images || [];
      const list = (arr) => `<ul>${(arr || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
      const links = (p.links || []).map((l) => l.dive
        ? `<button type="button" class="btn btn-sm" data-dive-now>${esc(l.label)}</button>`
        : `<a class="btn btn-sm${l.href.startsWith("assets/") ? "" : " btn-primary"}" href="${esc(l.href)}">${esc(l.label)}</a>`).join("");
      body.innerHTML = `
        <header class="pp-head">
          <div class="meta">${(p.category || []).map((c) => `<span class="tag">${esc(c)}</span>`).join("")}${p.badge ? `<span class="tag tag-accent">${esc(p.badge)}</span>` : ""}</div>
          <h2 id="proj-panel-title">${esc(p.title)}</h2>
          <p class="muted">${[p.role, p.org, p.date].filter((x) => x && !String(x).includes("✏️")).map(esc).join(" · ")}</p>
        </header>
        <dl class="pp-glance" aria-label="At a glance">
          ${p.role && !p.role.includes("✏️") ? `<div><dt>My role</dt><dd>${esc(p.role)}</dd></div>` : ""}
          <div><dt>Tools</dt><dd>${skillsOf(p).slice(0, 4).map(esc).join(", ")}</dd></div>
          ${(p.results || [])[0] ? `<div><dt>Result</dt><dd>${esc(p.results[0])}</dd></div>` : ""}
          ${p.date && !p.date.includes("✏️") ? `<div><dt>When</dt><dd>${esc(p.date)}</dd></div>` : ""}
        </dl>
        ${imgs.length ? `<div class="pp-gallery">${imgs.map((m, k) => `<figure class="${k ? "" : "pp-main"}"><img src="${esc(m.src)}" alt="${esc(m.alt)}" loading="lazy"><figcaption class="visually-hidden">${esc(m.alt)}</figcaption></figure>`).join("")}</div>` : ""}
        ${p.video ? `<figure class="pp-video"><video src="${esc(p.video.src)}" poster="${esc(p.video.poster || "")}" muted loop playsinline preload="metadata" ${(JD.prefersReducedMotion && JD.prefersReducedMotion()) ? "controls" : "autoplay"}></video>${p.video.caption ? `<figcaption class="small muted">${esc(p.video.caption)}</figcaption>` : ""}</figure>` : ""}
        ${p.soon ? `<div class="soon-card"><span class="soon-pill">Coming soon</span><h3>${esc(p.soon.title)}</h3>${p.soon.text ? `<p>${esc(p.soon.text)}</p>` : ""}</div>` : ""}
        ${p.youtube ? `<div class="pp-yt">${p.youtube.map((y, k) => `<div class="yt-loop" data-yt="${esc(y)}" data-title="${esc(p.title)} loop ${k + 1}"></div>`).join("")}</div>` : ""}
        <div class="pp-pdr">
          <section><h3>Problem</h3><p>${esc(p.problem)}</p></section>
          <section><h3>What I did</h3>${list(p.did)}</section>
          <section><h3>Results</h3>${list(p.results)}</section>
        </div>
        ${p.compare ? `<div class="pp-extra"><h3>Sketch to reality</h3><div class="compare" data-label-before="${esc(p.compare.labelBefore)}" data-label-after="${esc(p.compare.labelAfter)}"><img src="${esc(p.compare.before)}" alt="${esc(p.compare.labelBefore)}"><img src="${esc(p.compare.after)}" alt="${esc(p.compare.labelAfter)}"></div></div>` : ""}
        ${p.frames ? `<div class="pp-extra"><h3>From prototype to showcase</h3><div class="scrubber" data-alt="${esc(p.title)}" data-frames='${esc(JSON.stringify(p.frames))}'></div></div>` : ""}
        ${p.also ? `<div class="pp-extra"><h3>${esc(p.alsoTitle || "Also")}</h3>${list(p.also)}</div>` : ""}
        <div class="pp-foot">
          <div class="pp-skills">${skillsOf(p).map((s) => `<button type="button" class="chip chip-sm" data-pick="${esc(s)}">${esc(s)}</button>`).join("")}</div>
          ${links ? `<div class="btn-row">${links}</div>` : ""}
        </div>`;
      if (JD.initCompare) JD.initCompare(body);
      if (JD.initScrubbers) JD.initScrubbers(body);
      if (JD.initYouTubeLoops) JD.initYouTubeLoops(body);
      $("#pp-prev").disabled = false; $("#pp-next").disabled = false;
      panel.hidden = false;
      document.documentElement.classList.add("panel-open");
      requestAnimationFrame(() => panel.classList.add("is-open"));
      panel.querySelector(".proj-panel-inner").scrollTop = 0;
      $("#pp-close").focus({ preventScroll: true });
      setParam("project", p.id);
    }
    function closePanel() {
      if (panel.hidden) return;
      panel.classList.remove("is-open"); document.documentElement.classList.remove("panel-open");
      setTimeout(() => { panel.hidden = true; body.innerHTML = ""; }, 250);
      setParam("project", "");
      if (returnFocus) returnFocus.focus({ preventScroll: true });
    }
    const step = (d) => { const visible = projects.filter((q) => !grid.querySelector(`[data-id="${q.id}"]`).hidden); const k = visible.findIndex((q) => q.id === projects[current].id); const n = visible[(k + d + visible.length) % visible.length]; if (n) openPanel(n.id); };
    $("#pp-close").addEventListener("click", closePanel);
    $("#pp-prev").addEventListener("click", () => step(-1));
    $("#pp-next").addEventListener("click", () => step(1));
    panel.addEventListener("click", (e) => {
      if (e.target === panel) closePanel();
      const pick = e.target.closest("[data-pick]");
      if (pick) { skill = pick.dataset.pick; setParam("skill", skill); closePanel(); apply(); $("#project-skills").scrollIntoView({ block: "center" }); }
      if (e.target.closest("[data-dive-now]")) { closePanel(); if (JD.setOcean) JD.setOcean(true); }
    });
    document.addEventListener("keydown", (e) => {
      if (panel.hidden || $("#lightbox")?.classList.contains("is-open")) return;
      if (e.key === "Escape") closePanel();
      if (e.key === "ArrowRight" && !e.target.closest("input")) step(1);
      if (e.key === "ArrowLeft" && !e.target.closest("input")) step(-1);
      if (e.key === "Tab") {   // keep focus inside the panel
        const f = $$("button, a[href], input, [tabindex='0']", panel).filter((el) => el.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    // Print / "Save as PDF": every project on its own page, with photos, role and results
    const pp = $("#print-portfolio");
    if (pp) {
      const site = "jeffrey-duong.github.io";
      pp.innerHTML = `<section class="pp-cover"><p class="pp-cover-name">Jeffrey Duong</p><p>Mechanical / Mechatronics Engineering, UBC · Graduating April 2027</p><p>${esc((JD.CONFIG && JD.CONFIG.links && JD.CONFIG.links.email) || "")} · linkedin.com/in/jeffrey-duong-ubc · ${site}</p><ol>${projects.map((p) => `<li><strong>${esc(p.title)}</strong> · ${esc(p.short)}</li>`).join("")}</ol></section>` +
        projects.map((p) => `<section class="pp-page">
          <header><h2>${esc(p.title)}</h2><p>${[p.role, p.org, p.date].filter((x) => x && !String(x).includes("✏️")).map(esc).join(" · ")}</p></header>
          ${(p.images || []).length ? `<div class="pp-print-imgs">${p.images.slice(0, 3).map((m) => `<img src="${esc(m.src)}" alt="${esc(m.alt)}">`).join("")}</div>` : ""}
          <div class="pp-print-cols"><div><h3>Problem</h3><p>${esc(p.problem)}</p></div><div><h3>What I did</h3><ul>${(p.did || []).filter((t) => !t.includes("✏️")).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div><div><h3>Results</h3><ul>${(p.results || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div></div>
          <p class="pp-print-skills">Skills: ${skillsOf(p).map(esc).join(", ")}</p>
          <footer>${site}/projects.html?project=${esc(p.id)}</footer>
        </section>`).join("");
    }
    $("#print-portfolio-btn")?.addEventListener("click", () => window.print());

    if (params.get("project")) openPanel(params.get("project"));
    else if (skill) $("#project-skills").scrollIntoView({ block: "center" });
  }

  /* =================================================================== RESUME */
  function resumePage() {
    const tl = $("#resume-timeline"); if (!tl) return;
    const roles = $$(".rt-item", tl);
    const skillsOf = (el) => (el.dataset.skills || "").split(",").map((s) => s.trim()).filter(Boolean);
    roles.forEach((el) => {
      const tags = $(".rt-tags", el);
      if (tags) tags.innerHTML = skillsOf(el).map((s) => `<span data-s="${esc(norm(s))}">${esc(s)}</span>`).join("");
      // touch: tap to expand (hover and keyboard focus expand on their own)
      $(".rt-head", el).addEventListener("click", () => {
        const open = !el.classList.contains("is-open");
        roles.forEach((r) => { if (r !== el) { r.classList.remove("is-open"); $(".rt-head", r).setAttribute("aria-expanded", "false"); } });
        el.classList.toggle("is-open", open); $(".rt-head", el).setAttribute("aria-expanded", String(open));
      });
    });
    let skill = params.get("skill") || "";
    const all = chipList(skill);
    const markSkill = skillRow($("#resume-skills"), all, (s) => { skill = norm(s) === norm(skill) ? "" : s; setParam("skill", skill); apply(); });
    const status = $("#resume-status");
    function apply() {
      markSkill(skill);
      let n = 0;
      roles.forEach((el) => {
        const hit = !!skill && skillsOf(el).some((s) => norm(s) === norm(skill));
        el.classList.toggle("is-match", hit); el.classList.toggle("is-dim", !!skill && !hit);
        $$(".rt-tags span", el).forEach((t) => t.classList.toggle("is-on", hit && t.dataset.s === norm(skill)));
        if (hit) n++;
      });
      status.innerHTML = skill
        ? `<strong>${n}</strong> ${n === 1 ? "entry uses" : "entries use"} <strong>${esc(skill)}</strong>. <a href="projects.html?skill=${encodeURIComponent(skill)}">See matching projects →</a>`
        : "Hover or tap a role to see the details.";
    }
    apply();
    if (skill) $("#resume-skills").scrollIntoView({ block: "center" });
  }

  projectsPage();
  resumePage();
})();
