/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · script.js  (shared by every page)
   ---------------------------------------------------------------------
   ✏️  EDIT HERE FIRST: the CONFIG object below holds every external
   link, your email, nav labels and feature switches. Colors and fonts
   are in the :root block at the top of style.css.
   No secrets or API keys ever go in this file (it is public).
   ===================================================================== */

const CONFIG = {
  name: "Jeffrey Duong",
  shortName: "JD",
  tagline: "Mechanical / Mechatronics Engineering, UBC",
  status: "Open to robotics and mechanical roles",
  updated: "December 2026",   // ✏️ shown in the footer ("Updated ...")

  links: {
    linkedin: "https://www.linkedin.com/in/jeffrey-duong-ubc/",
    spotify:  "https://open.spotify.com/artist/0BN1T49jfRbf4eMqJtS5R1",
    github:   "https://github.com/Jeffrey-Duong",            // your GitHub profile
    matlabSource: "assets/docs/fem_solver.m",   // ✏️ the original MATLAB script (swap for a GitHub repo link if you make one)
    email:    "jeffrey.duong49@gmail.com",                          // ✏️ shown on the site (no phone number anywhere)
    resumePdf: "assets/docs/Jeffrey_Duong_Resume.pdf",              // ✏️ web resume (no phone number); replace the file, keep the name
    formspree: "",   // ✏️ contact form: paste your Formspree endpoint, e.g. "https://formspree.io/f/abcdwxyz". Empty = the form opens the visitor's email app instead
  },

  // Feature switches. Set to false to turn a feature off site-wide.
  features: {
    bubbleCursor: true,
    submarine: true,
    easterEggs: true,
    seaMission: true,  // Under the sea mode: the AUV follows your cursor, find the drop zone (playground.js)
    tank: true,        // normal mode: a little tank drives around the cards (playground.js)
    realtime: true,    // Stage 6: live cursors, presence, visit counter, guestbook (realtime.js). Stays hidden until the Firebase config below is filled in
  },

  // ✏️ Live features (realtime.js). The Firebase web config is public by design: security comes from the
  // database rules in database.rules.json (see README). Never put admin keys or service accounts here.
  realtime: {
    provider: "firebase",   // "firebase", or "local" to try the features between tabs of one browser (no server)
    firebase: { apiKey: "", authDomain: "", databaseURL: "", projectId: "", appId: "" },
    cursorPages: ["home", "music"],   // live cursors only here (never on Capstone or Resume)
  },

  // Keyboard shortcuts (press "?" on any page to see them)
  shortcuts: {
    h: { href: "index.html",          label: "Home" },
    a: { href: "about.html",          label: "About" },
    c: { href: "capstone-entry.html", label: "Capstone" },
    p: { href: "projects.html",       label: "Projects" },
    m: { href: "music.html",          label: "Music" },
    r: { href: "resume.html",         label: "Resume" },
  },
};

/* Navigation structure. `id` must match <body data-page="..."> on each page. */
const NAV = [
  { id: "home",       label: "Home",       href: "index.html" },
  { id: "about",      label: "About",      href: "about.html" },
  { id: "capstone",   label: "Capstone", children: [
      { id: "capstone-entry",      label: "Project Entry", href: "capstone-entry.html" },
      { id: "capstone-reflection", label: "Reflection",    href: "capstone-reflection.html" } ] },
  { id: "projects-group", label: "Projects", children: [
      { id: "projects", label: "All Projects", href: "projects.html" },
      { id: "solver",   label: "FEM Solver",   href: "solver.html" } ] },
  { id: "music",      label: "Music",      href: "music.html" },
  { id: "resume",     label: "Resume",     href: "resume.html" },
  { id: "contact",    label: "Contact",    href: "contact.html" },
];

/* =====================================================================
   SMALL HELPERS
   ===================================================================== */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// localStorage can throw (private mode, blocked storage), so always wrap it.
let konamiPos = 0; // shared so the Konami code's final "a" doesn't trigger the About shortcut

// Preferences also ride along in window.name, which survives page-to-page navigation in the same tab.
// That keeps dark mode etc. consistent where localStorage is blocked or not shared between pages.
const tabPrefs = {
  read() { try { return (window.name || "").startsWith("jdprefs:") ? JSON.parse(window.name.slice(8)) : {}; } catch { return {}; } },
  write(key, value) {
    try {
      if (window.name && !window.name.startsWith("jdprefs:")) return; // window.name belongs to someone else here
      const p = this.read(); p[key] = value; window.name = "jdprefs:" + JSON.stringify(p);
    } catch { /* ignore */ }
  },
};
const store = {
  get(key, fallback = null) {
    let v = null;
    try { v = localStorage.getItem(key); } catch { /* storage unavailable */ }
    if (v === null) v = tabPrefs.read()[key] ?? null;
    return v === null ? fallback : v;
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* storage unavailable: ignore */ }
    tabPrefs.write(key, value);
  },
};

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const prefersReducedMotion = () => motionQuery.matches;
const isTouch = () => window.matchMedia("(hover: none), (pointer: coarse)").matches;

const ICONS = {
  gear: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1l-.4-2.7h-4l-.4 2.7a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L4.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1l.4 2.7h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"/></svg>`,
  chevron: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m2 4 4 4 4-4"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  doc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm6.5 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.2 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4V9.5Z"/></svg>`,
  spotify: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.6 14.4a.6.6 0 0 1-.9.2c-2.4-1.5-5.4-1.8-8.9-1a.6.6 0 1 1-.3-1.2c3.8-.9 7.1-.5 9.8 1.1.3.2.4.6.3.9Zm1.2-2.7a.8.8 0 0 1-1 .3c-2.7-1.7-6.9-2.2-10.2-1.2a.8.8 0 1 1-.4-1.5c3.7-1.1 8.3-.6 11.4 1.4.3.2.4.7.2 1Zm.1-2.8C14.6 9 9.2 8.8 6.1 9.7a.9.9 0 1 1-.5-1.8c3.6-1.1 9.5-.9 13.2 1.3a.9.9 0 0 1-.9 1.7Z"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>`,
  github: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"/></svg>`,
  keyboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>`,
};

/* =====================================================================
   HEADER, SUB-TABS, FOOTER, RESUME BUTTON (injected so you edit nav once)
   ===================================================================== */
function buildHeader() {
  const page = document.body.dataset.page || "";
  const host = $("#site-header");
  if (!host) return;

  const items = NAV.map((item) => {
    if (item.children) {
      const current = item.children.some((c) => c.id === page);
      return `<li class="has-dd">
        <button class="dd-toggle ${current ? "is-current" : ""}" aria-expanded="false" aria-haspopup="true">${item.label} ${ICONS.chevron}</button>
        <ul class="dropdown">${item.children.map((c) =>
          `<li><a href="${c.href}" ${c.id === page ? 'aria-current="page"' : ""}>${c.label}</a></li>`).join("")}</ul>
      </li>`;
    }
    return `<li><a href="${item.href}" ${item.id === page ? 'aria-current="page"' : ""}>${item.label}</a></li>`;
  }).join("");

  host.outerHTML = `
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="scroll-progress" aria-hidden="true"></div>
  <header class="site-header">
    <nav class="nav container" aria-label="Main">
      <a class="logo" href="index.html" aria-label="${CONFIG.name}, home">
        <span class="logo-gear" id="logo-gear">${ICONS.gear}</span>
        <span class="logo-text">${CONFIG.name.toUpperCase()}</span>
      </a>
      <ul class="nav-links" id="nav-links">${items}</ul>
      <div class="nav-tools">
        <button class="icon-btn" id="help-btn" aria-label="Keyboard shortcuts (?)" title="Keyboard shortcuts (?)">${ICONS.keyboard}</button>
        <button class="icon-btn" id="theme-btn" aria-label="Toggle dark mode" title="Toggle dark mode">${ICONS.moon}</button>
        <button class="icon-btn menu-toggle" id="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav-links">${ICONS.menu}</button>
      </div>
    </nav>
  </header>`;

  // Capstone pages share a sub-tab bar (separate pages, separate URLs)
  if (page.startsWith("capstone")) {
    const header = $(".site-header");
    header.insertAdjacentHTML("afterend", `
      <nav class="subtabs" aria-label="Capstone sections"><div class="container">
        <a class="chip ${page === "capstone-entry" ? "is-active" : ""}" href="capstone-entry.html" ${page === "capstone-entry" ? 'aria-current="page"' : ""}>Project Entry</a>
        <a class="chip ${page === "capstone-reflection" ? "is-active" : ""}" href="capstone-reflection.html" ${page === "capstone-reflection" ? 'aria-current="page"' : ""}>Reflection</a>
      </div></nav>`);
  }

  // Sticky Resume button (hidden on the Resume page itself)
  if (page !== "resume") {
    document.body.insertAdjacentHTML("beforeend",
      `<a class="btn btn-primary resume-fab" href="resume.html">${ICONS.doc} Resume</a>`);
  }
}

function buildFooter() {
  const host = $("#site-footer");
  if (!host) return;
  const year = new Date().getFullYear();
  host.outerHTML = `
  <footer class="site-footer">
    <div class="footer-water" aria-hidden="true">
      ${CONFIG.features.submarine ? `<div class="footer-sub">${submarineSVG()}</div>` : ""}
      <svg class="footer-waves" viewBox="0 0 1200 14" preserveAspectRatio="none"><path d="M0 7 Q 25 0 50 7 T 100 7 T 150 7 T 200 7 T 250 7 T 300 7 T 350 7 T 400 7 T 450 7 T 500 7 T 550 7 T 600 7 T 650 7 T 700 7 T 750 7 T 800 7 T 850 7 T 900 7 T 950 7 T 1000 7 T 1050 7 T 1100 7 T 1150 7 T 1200 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>
    </div>
    <div class="container footer-grid">
      <div>
        <div class="footer-name">${CONFIG.name}</div>
        <div class="muted">${CONFIG.tagline}</div>
        <p style="margin-top:.6rem"><strong>${CONFIG.status}</strong></p>
        <div class="footer-icons">
          <a href="mailto:${CONFIG.links.email}" aria-label="Email">${ICONS.mail}</a>
          <a href="${CONFIG.links.linkedin}" target="_blank" rel="noopener" aria-label="LinkedIn">${ICONS.linkedin}</a>
          <a href="${CONFIG.links.spotify}" target="_blank" rel="noopener" aria-label="Spotify">${ICONS.spotify}</a>
          <a href="${CONFIG.links.github}" target="_blank" rel="noopener" aria-label="GitHub">${ICONS.github}</a>
        </div>
      </div>
      <div class="footer-col">
        <h2 class="footer-h">Explore</h2>
        <ul>
          <li><a href="capstone-entry.html">Capstone</a></li>
          <li><a href="projects.html">Projects</a></li>
          <li><a href="solver.html">FEM Solver</a></li>
          <li><a href="resume.html">Resume</a></li>
          <li><a href="contact.html">Contact</a></li>
        </ul>
      </div>
      <div class="footer-col">
        <h2 class="footer-h">Settings</h2>
        <ul>
          <li><label class="toggle"><input type="checkbox" id="ocean-toggle"> Under the sea mode</label></li>
          <li><label class="toggle"><input type="checkbox" id="fun-toggle"> Playful extras (tank, bubbles)</label></li>
          <!-- Stage 6 (realtime.js) un-hides this toggle when live features are on -->
          <li hidden id="visitors-toggle-row"><label class="toggle"><input type="checkbox" id="visitors-toggle" checked> Show other visitors</label></li>
          <li><button class="toggle" id="footer-help" style="background:none;border:0;padding:0;color:inherit;font:inherit;cursor:pointer;">Keyboard shortcuts <kbd>?</kbd></button></li>
        </ul>
      </div>
    </div>
    <div class="container footer-bottom">
      <span>© ${year} ${CONFIG.name}${CONFIG.updated ? ` · Updated ${CONFIG.updated}` : ""}</span>
      <span class="footer-live">
        <!-- Stage 6 fills and un-hides these two -->
        <span id="online-count" hidden><span class="live-dot"></span><span class="n">0</span> online now</span>
        <span id="visit-count" hidden><span class="n" data-count="0">0</span> visits</span>
        <span>Privacy: no tracking cookies; live features store only an anonymous random ID.</span>
      </span>
    </div>
  </footer>`;
}

function submarineSVG() {
  return `<svg viewBox="0 0 80 32" fill="none" aria-hidden="true">
    <rect x="30" y="4" width="14" height="8" rx="3" fill="currentColor"/>
    <path d="M36 4V0" stroke="currentColor" stroke-width="2"/>
    <ellipse cx="38" cy="18" rx="30" ry="11" fill="currentColor"/>
    <circle cx="28" cy="17" r="3" fill="#F9F8F1"/><circle cx="40" cy="17" r="3" fill="#F9F8F1"/><circle cx="52" cy="17" r="3" fill="#F9F8F1"/>
    <path d="M8 18 L1 11 L1 25 Z" fill="currentColor"/>
  </svg>`;
}

/* =====================================================================
   UNDER THE SEA MODE: creature layer + robotic tug boat on the surface.
   Built once, the first time the mode is switched on. CSS shows or hides it.
   ✏️ Add or remove creatures in the CREATURES list.
   ===================================================================== */
const SEA_SVG = {
  fish: (c) => `<svg viewBox="0 0 60 30"><path d="M8 15 C18 2 40 2 50 15 C40 28 18 28 8 15Z" fill="${c}"/><path d="M8 15 L0 6 L1 24Z" fill="${c}"/><circle cx="42" cy="12" r="2.2" fill="#062033"/><path d="M28 6 C31 10 31 20 28 24" stroke="rgba(255,255,255,.35)" stroke-width="2" fill="none"/></svg>`,
  school: (c) => `<svg viewBox="0 0 130 60">${[[0,10],[40,0],[30,32],[75,20],[90,44]].map(([x,y]) => `<g transform="translate(${x} ${y})"><path d="M6 8 C12 1 24 1 30 8 C24 15 12 15 6 8Z" fill="${c}"/><path d="M6 8 L0 3 L0 13Z" fill="${c}"/><circle cx="25" cy="6.5" r="1.3" fill="#062033"/></g>`).join("")}</svg>`,
  turtle: () => `<svg viewBox="0 0 120 70"><ellipse cx="58" cy="36" rx="34" ry="22" fill="#3E7D5A"/><path d="M34 30 L58 18 L82 30 L74 50 L42 50Z" fill="none" stroke="#2C5E43" stroke-width="2.5"/><ellipse cx="100" cy="34" rx="12" ry="9" fill="#7FB08A"/><circle cx="105" cy="31" r="1.8" fill="#062033"/><path d="M78 18 Q92 2 102 10 Q90 18 80 24Z" fill="#7FB08A"/><path d="M78 54 Q92 70 102 62 Q90 54 80 48Z" fill="#7FB08A"/><path d="M30 22 Q18 10 12 16 Q22 24 32 28Z" fill="#7FB08A"/><path d="M30 50 Q18 62 12 56 Q22 48 32 44Z" fill="#7FB08A"/></svg>`,
  ray: () => `<svg viewBox="0 0 160 70"><path d="M80 10 C100 12 130 22 158 40 C125 42 100 50 80 60 C60 50 35 42 2 40 C30 22 60 12 80 10Z" fill="#0C2E48"/><path d="M80 58 Q78 66 60 70" stroke="#0C2E48" stroke-width="2" fill="none"/></svg>`,
  jelly: () => `<svg viewBox="0 0 70 120"><path d="M5 40 C5 10 65 10 65 40 C55 46 15 46 5 40Z" fill="rgba(255,170,210,.75)"/><path d="M14 30 C20 18 50 18 56 30" stroke="rgba(255,255,255,.5)" stroke-width="2" fill="none"/><g class="tentacles" stroke="rgba(255,190,220,.75)" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M15 44 C10 64 20 80 12 104"/><path d="M27 46 C24 70 32 86 26 116"/><path d="M40 46 C44 70 36 86 42 112"/><path d="M53 44 C58 62 50 80 57 100"/></g></svg>`,
  crab: () => `<svg viewBox="0 0 70 40"><ellipse cx="35" cy="24" rx="18" ry="11" fill="#E0664F"/><circle cx="29" cy="11" r="3" fill="#E0664F"/><circle cx="41" cy="11" r="3" fill="#E0664F"/><circle cx="29" cy="10" r="1.3" fill="#062033"/><circle cx="41" cy="10" r="1.3" fill="#062033"/><path d="M17 20 Q6 14 6 6 M53 20 Q64 14 64 6" stroke="#E0664F" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M20 30 L10 38 M24 33 L18 40 M50 30 L60 38 M46 33 L52 40" stroke="#E0664F" stroke-width="3" stroke-linecap="round"/></svg>`,
  kelp: (h) => `<svg viewBox="0 0 40 ${h}" width="40" height="${h}"><path d="M20 ${h} C8 ${h * .75} 32 ${h * .5} 18 ${h * .25} C10 ${h * .12} 24 6 20 0" stroke="#2F7A5A" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="28" cy="${h * .6}" rx="9" ry="4" fill="#3B8F68" transform="rotate(-30 28 ${h * .6})"/><ellipse cx="11" cy="${h * .38}" rx="9" ry="4" fill="#3B8F68" transform="rotate(30 11 ${h * .38})"/></svg>`,
};

// kind, extra class, top (vh), width (px), duration (s), delay (s), opacity, color
const CREATURES = [
  ["ray",    "swim-right", 18, 150, 95, -20, .45],
  ["school", "swim-right", 34, 110, 38, -5,  .85, "#F2C14E"],
  ["fish",   "swim-left",  52, 54,  30, -12, .9,  "#F28C38"],
  ["turtle", "swim-left",  70, 110, 80, -40, .85],
  ["fish",   "swim-right", 82, 40,  24, -3,  .8,  "#7FD1E8"],
  ["school", "swim-left",  62, 90,  46, -30, .7,  "#C6E8F2"],
];

function tugSVG() {
  return `<svg viewBox="0 0 150 90" aria-hidden="true">
    <g class="sonar-ring"><circle cx="75" cy="62" r="14" fill="none" stroke="#BFF2E9" stroke-width="2"/></g>
    <g class="sonar-ring"><circle cx="75" cy="62" r="14" fill="none" stroke="#BFF2E9" stroke-width="2"/></g>
    <path d="M10 40 H140 L128 60 H24 Z" fill="#E4572E"/>
    <path d="M10 40 H140 L138 44 H12 Z" fill="#2B2D2C"/>
    <rect x="14" y="30" width="14" height="5" rx="2" fill="#2B2D2C"/>
    <rect x="50" y="18" width="48" height="22" rx="5" fill="#F4F1E8"/>
    <rect x="56" y="23" width="36" height="9" rx="4" fill="#163B55"/>
    <circle cx="66" cy="27.5" r="2.6" fill="#6FD3C1"/><circle cx="82" cy="27.5" r="2.6" fill="#6FD3C1"/>
    <rect x="104" y="26" width="18" height="14" rx="3" fill="#F4F1E8"/>
    <circle cx="113" cy="22" r="6" fill="#D6DEE3" stroke="#2B2D2C" stroke-width="1.5"/>
    <path d="M62 18 V6 M86 18 V10" stroke="#2B2D2C" stroke-width="2"/>
    <circle class="led" cx="62" cy="5" r="2.8" fill="#FF5A4E"/>
    <rect x="82" y="7" width="8" height="4" rx="1" fill="#2B2D2C"/>
    <path d="M24 60 H128" stroke="#9E3A1F" stroke-width="2"/>
    <circle cx="122" cy="50" r="3" fill="#F4F1E8"/>
    <text x="34" y="54" font-family="Bebas Neue, sans-serif" font-size="9" fill="#F4F1E8" letter-spacing="1">TUG-01</text>
  </svg>`;
}

function initOcean() {
  if ($(".ocean-layer")) return;
  const layer = document.createElement("div");
  layer.className = "ocean-layer";
  layer.setAttribute("aria-hidden", "true");
  let html = `<div class="ocean-rays"></div>`;
  CREATURES.forEach(([kind, cls, top, w, dur, delay, op, color]) => {
    html += `<div class="creature ${cls}" style="top:${top}vh;width:${w}px;opacity:${op};animation-duration:${dur}s;animation-delay:${delay}s">${SEA_SVG[kind](color)}</div>`;
  });
  html += `<div class="creature jelly" style="top:40vh;left:86vw;width:54px;opacity:.8">${SEA_SVG.jelly()}</div>`;
  html += `<div class="creature jelly" style="top:22vh;left:8vw;width:38px;opacity:.55;animation-delay:-3s">${SEA_SVG.jelly()}</div>`;
  [[3, 170], [6, 120], [93, 190], [96, 130]].forEach(([x, h], i) => {
    html += `<div class="kelp" style="left:${x}vw;opacity:.7;animation-delay:${-i * 1.3}s">${SEA_SVG.kelp(h)}</div>`;
  });
  for (let i = 0; i < 16; i++) {
    const s = 5 + Math.random() * 14;
    html += `<span class="ocean-bubble" style="left:${Math.random() * 100}vw;width:${s}px;height:${s}px;animation-duration:${9 + Math.random() * 12}s;animation-delay:${-Math.random() * 20}s"></span>`;
  }
  layer.innerHTML = html;
  document.body.prepend(layer);

  // Surface band with the robotic tug boat, placed just above the page content
  const surface = document.createElement("div");
  surface.className = "ocean-surface";
  surface.setAttribute("aria-hidden", "true");
  const wave = "M0 10 " + Array.from({ length: 80 }, (_, i) => `Q ${i * 30 + 15} ${i % 2 ? 16 : 4} ${i * 30 + 30} 10`).join(" ") + " L2400 20 L0 20 Z";
  surface.innerHTML = `<div class="tug"><div class="tug-inner">${tugSVG()}</div></div>
    <div class="waves"><svg viewBox="0 0 2400 20" preserveAspectRatio="none"><path d="${wave}" fill="currentColor"/></svg></div>`;
  const main = $("main");
  main?.parentNode.insertBefore(surface, $(".mode-bar") || main);

  // A crab walks along the footer's sea floor
  $(".footer-water")?.insertAdjacentHTML("beforeend", `<div class="creature crab" aria-hidden="true" style="width:46px">${SEA_SVG.crab()}</div>`);
}

/* =====================================================================
   NAV BEHAVIOUR: dropdowns, mobile menu, scroll progress
   ===================================================================== */
function initNav() {
  $$(".has-dd").forEach((li) => {
    const btn = $(".dd-toggle", li);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !li.classList.contains("is-open");
      $$(".has-dd.is-open").forEach((o) => { o.classList.remove("is-open"); $(".dd-toggle", o).setAttribute("aria-expanded", "false"); });
      li.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
    });
  });
  document.addEventListener("click", () => $$(".has-dd.is-open").forEach((o) => { o.classList.remove("is-open"); $(".dd-toggle", o).setAttribute("aria-expanded", "false"); }));

  const menuBtn = $("#menu-btn"), links = $("#nav-links");
  menuBtn?.addEventListener("click", () => {
    const open = !links.classList.contains("is-open");
    links.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.innerHTML = open ? ICONS.close : ICONS.menu;
  });

  const bar = $(".scroll-progress");
  const onScroll = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* =====================================================================
   THEME (dark mode) + BLUEPRINT MODE, remembered in localStorage
   ===================================================================== */
function initTheme() {
  const root = document.documentElement;
  const btn = $("#theme-btn");
  const saved = store.get("jd-theme");
  const initial = saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const apply = (t) => {
    root.dataset.jdTheme = t; // own attribute: hosts like the claude.ai viewer set data-theme themselves
    if (btn) { btn.innerHTML = t === "dark" ? ICONS.sun : ICONS.moon; btn.setAttribute("aria-pressed", String(t === "dark")); }
  };
  apply(initial);
  btn?.addEventListener("click", () => { const t = root.dataset.jdTheme === "dark" ? "light" : "dark"; apply(t); store.set("jd-theme", t); });

  // Under the sea mode (footer toggle)
  const oc = $("#ocean-toggle");
  const ocOn = store.get("jd-ocean") === "on";
  root.dataset.ocean = ocOn ? "on" : "off";
  if (ocOn) initOcean();
  if (oc) {
    oc.checked = ocOn;
    oc.addEventListener("change", () => setOcean(oc.checked));
  }

  // Playful extras (the tank and the bubble cursor). On by default; one click turns them off site-wide.
  const fun = $("#fun-toggle");
  root.dataset.fun = store.get("jd-fun") === "off" ? "off" : "on";
  if (fun) {
    fun.checked = root.dataset.fun === "on";
    fun.addEventListener("change", () => {
      root.dataset.fun = fun.checked ? "on" : "off";
      store.set("jd-fun", root.dataset.fun);
      document.dispatchEvent(new CustomEvent("jd:fun", { detail: { on: fun.checked } }));
    });
  }
}
// Switch Under the sea mode on or off from anywhere (the footer toggle, the tank's "Dive in" button, [data-dive] buttons).
// A wave of water sweeps across the screen and the mode changes while it covers the page.
let oceanSwitching = false;
function setOcean(on) {
  const root = document.documentElement;
  const oc = $("#ocean-toggle");
  const apply = () => {
    root.dataset.ocean = on ? "on" : "off";
    store.set("jd-ocean", on ? "on" : "off");
    if (on) initOcean();
    if (oc) oc.checked = on;
    document.dispatchEvent(new CustomEvent("jd:ocean", { detail: { on } }));
  };
  if ((root.dataset.ocean === "on") === on || oceanSwitching) { if (oc) oc.checked = root.dataset.ocean === "on"; return; }
  if (prefersReducedMotion() || !document.body.animate) { apply(); return; }
  oceanSwitching = true;
  const c = document.createElement("div");
  c.className = "dive-curtain";
  c.setAttribute("aria-hidden", "true");
  const wave = `<svg viewBox="0 0 1200 40" preserveAspectRatio="none"><path d="M0 20 Q 75 0 150 20 T 300 20 T 450 20 T 600 20 T 750 20 T 900 20 T 1050 20 T 1200 20 V40 H0Z"/></svg>`;
  c.innerHTML = `<div class="dc-wave dc-top">${wave}</div><div class="dc-wave dc-bottom">${wave}</div>` +
    Array.from({ length: 14 }, () => { const s = 6 + Math.random() * 16; return `<span class="dc-bubble" style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${s}px;height:${s}px"></span>`; }).join("");
  document.body.appendChild(c);
  root.classList.add("ocean-switching");
  document.dispatchEvent(new CustomEvent("jd:ocean-dive", { detail: { on } }));
  // diving: water rises from below; surfacing: it drains away downward
  const enter = on ? "translateY(110%)" : "translateY(-110%)", leave = on ? "translateY(-110%)" : "translateY(110%)";
  c.animate([{ transform: enter }, { transform: "translateY(0)" }], { duration: 430, easing: "cubic-bezier(.55,0,.8,.3)", fill: "forwards" }).finished
    .then(() => { apply(); return new Promise((r) => setTimeout(r, 120)); })
    .then(() => c.animate([{ transform: "translateY(0)" }, { transform: leave }], { duration: 560, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" }).finished)
    .finally(() => { c.remove(); oceanSwitching = false; root.classList.remove("ocean-switching"); });
}

/* =====================================================================
   KEYBOARD SHORTCUTS + "?" HELP POPUP
   ===================================================================== */
function initShortcuts() {
  const rows = Object.entries(CONFIG.shortcuts).map(([k, v]) => `<li><span>${v.label}</span><kbd>${k}</kbd></li>`).join("");
  document.body.insertAdjacentHTML("beforeend", `
    <div class="modal" id="help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title" hidden>
      <div class="modal-panel">
        <h2 id="help-title">Keyboard shortcuts</h2>
        <ul class="kbd-list">${rows}<li><span>This help</span><kbd>?</kbd></li><li><span>Close</span><kbd>Esc</kbd></li></ul>
        <button class="btn" id="help-close">Close</button>
      </div>
    </div>`);
  const modal = $("#help-modal");
  let lastFocus = null;
  const open = () => { lastFocus = document.activeElement; modal.hidden = false; $("#help-close").focus(); };
  const close = () => { modal.hidden = true; lastFocus?.focus?.(); };
  $("#help-btn")?.addEventListener("click", open);
  $("#footer-help")?.addEventListener("click", open);
  $("#help-close").addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) { close(); return; }
    // Ignore shortcuts while typing or when a modifier key is held
    const t = e.target;
    if (e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.key === "?") { e.preventDefault(); modal.hidden ? open() : close(); return; }
    const sc = CONFIG.shortcuts[e.key.toLowerCase()];
    if (sc && modal.hidden && !e.shiftKey && konamiPos < 8) window.location.href = sc.href;
  });
}

/* =====================================================================
   SCROLL REVEAL + COUNT-UP (Intersection Observer)
   Add class="reveal" (optionally from-left / from-right, data-delay="1-3")
   Add data-count="30" (data-prefix, data-suffix, data-decimals) to animate numbers
   ===================================================================== */
function initReveal() {
  const els = $$(".reveal");
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("is-visible")); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); } });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  els.forEach((el) => io.observe(el));
}

function formatCount(el, value) {
  const d = +(el.dataset.decimals || 0);
  const n = value.toLocaleString("en-CA", { minimumFractionDigits: d, maximumFractionDigits: d });
  el.innerHTML = `${el.dataset.prefix || ""}${n}${el.dataset.suffix ? `<small>${el.dataset.suffix}</small>` : ""}`;
}
function countUp(el) {
  const target = parseFloat(el.dataset.count) || 0;
  if (prefersReducedMotion()) { formatCount(el, target); return; }
  const dur = 1400, start = performance.now();
  const tick = (now) => {
    const p = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    formatCount(el, target * eased);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function initCounters(root = document) {
  const els = $$("[data-count]", root).filter((el) => !el.closest("#visit-count"));
  els.forEach((el) => formatCount(el, 0));
  if (!("IntersectionObserver" in window)) { els.forEach(countUp); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { countUp(en.target); io.unobserve(en.target); } });
  }, { threshold: 0.5 });
  els.forEach((el) => io.observe(el));
}

/* =====================================================================
   CARD TILT (add class="tilt" to any card)
   ===================================================================== */
function initTilt(root = document) {
  if (prefersReducedMotion() || isTouch()) return;
  $$(".tilt", root).forEach((card) => {
    if (card.dataset.tiltReady) return;
    card.dataset.tiltReady = "1";
    const max = 5; // degrees
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${-y * max}deg) rotateY(${x * max}deg) translateY(-4px)`;
      card.classList.add("is-lifted");
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; card.classList.remove("is-lifted"); });
  });
}

/* =====================================================================
   LIGHTBOX: every <img> opens with its caption (figcaption, else alt).
   Opt out with data-no-lightbox on the image.
   ===================================================================== */
function initLightbox() {
  document.body.insertAdjacentHTML("beforeend", `
    <div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="Image viewer">
      <button class="icon-btn lb-close" aria-label="Close image">${ICONS.close}</button>
      <figure><img alt=""><figcaption></figcaption></figure>
    </div>`);
  const lb = $("#lightbox"), img = $("img", lb), cap = $("figcaption", lb), closeBtn = $(".lb-close", lb);
  let lastFocus = null;
  const close = () => { lb.classList.remove("is-open"); lastFocus?.focus?.(); };
  const eligible = (el) => el.tagName === "IMG" && !el.closest("[data-no-lightbox], .compare, .scrubber, .lightbox, a, button, .headshot, [data-deck], .yt-loop");

  $$("img").forEach((el) => { if (eligible(el)) { el.classList.add("zoomable"); el.tabIndex = 0; } });

  const open = (el) => {
    lastFocus = el;
    img.src = el.currentSrc || el.src;
    img.alt = el.alt;
    const fig = el.closest("figure");
    cap.textContent = (fig && $("figcaption", fig)?.textContent) || el.alt || "";
    lb.classList.add("is-open");
    closeBtn.focus();
  };
  document.addEventListener("click", (e) => { if (eligible(e.target)) open(e.target); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lb.classList.contains("is-open")) close();
    if (e.key === "Enter" && eligible(document.activeElement)) open(document.activeElement);
  });
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target.closest(".lb-close")) close(); });
}

/* =====================================================================
   COMPONENT 1: DRAG-TO-COMPARE SLIDER  (.compare with two <img>)
   ===================================================================== */
function initCompare(root = document) {
  $$(".compare", root).forEach((box) => {
    if (box.dataset.ready) return;
    box.dataset.ready = "1";
    const before = box.dataset.labelBefore || "Before", after = box.dataset.labelAfter || "After";
    box.insertAdjacentHTML("beforeend", `
      <span class="cmp-label before">${before}</span><span class="cmp-label after">${after}</span>
      <div class="cmp-handle" aria-hidden="true"></div>
      <input type="range" min="0" max="100" value="50" aria-label="Drag to compare ${before} and ${after}">`);
    const range = $("input", box);
    range.addEventListener("input", () => box.style.setProperty("--pos", range.value + "%"));
  });
}

/* =====================================================================
   COMPONENT 2: ANNOTATED HOTSPOTS  (.hotspots > .hotspot[data-note])
   Hover or tap a numbered dot to read the note.
   ===================================================================== */
function initHotspots(root = document) {
  $$(".hotspot", root).forEach((dot) => {
    if (dot.dataset.ready) return;
    dot.dataset.ready = "1";
    dot.setAttribute("aria-label", `Note ${dot.textContent.trim()}: ${dot.dataset.note}`);
    dot.insertAdjacentHTML("beforeend", `<span class="hotspot-note" role="tooltip">${dot.dataset.note}</span>`);
    if (parseFloat(getComputedStyle(dot).getPropertyValue("--y")) < 25) dot.classList.add("note-below");
    dot.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !dot.classList.contains("is-open");
      $$(".hotspot.is-open").forEach((d) => d.classList.remove("is-open"));
      dot.classList.toggle("is-open", open);
    });
  });
  document.addEventListener("click", () => $$(".hotspot.is-open").forEach((d) => d.classList.remove("is-open")));
}

/* =====================================================================
   COMPONENT 3: SCRUBBER  (drag to step through frames or stages)
   Mode A, stages:  data-frames='[{"src","label","caption","changed"}]'
   Mode B, image sequence (CAD turntable):
       data-sequence="assets/images/cad/turntable-###.jpg" data-frame-count="36"
       (### is replaced by the zero-padded frame number, 001..036)
   ===================================================================== */
function initScrubbers(root = document) {
  $$(".scrubber", root).forEach((box) => {
    if (box.dataset.ready) return;
    box.dataset.ready = "1";
    let frames = [];
    if (box.dataset.sequence) {
      const n = +box.dataset.frameCount || 36, pat = box.dataset.sequence;
      const pad = (pat.match(/#+/) || ["###"])[0].length;
      for (let i = 1; i <= n; i++) frames.push({ src: pat.replace(/#+/, String(i).padStart(pad, "0")) });
    } else {
      try { frames = JSON.parse(box.dataset.frames || "[]"); } catch { frames = []; }
    }
    if (!frames.length) return;
    const isSeq = !!box.dataset.sequence;
    const alt = box.dataset.alt || "Frame";
    box.innerHTML = `
      <div class="scr-stage"><img src="${frames[0].src}" alt="${alt}" draggable="false"></div>
      <input type="range" min="0" max="${frames.length - 1}" value="0" step="1" aria-label="${isSeq ? "Rotate model" : "Step through stages"}">
      ${isSeq ? "" : `<div class="scr-ticks">${frames.map((f, i) => `<button type="button" data-i="${i}">${f.label || i + 1}</button>`).join("")}</div>
      <div class="scr-caption" aria-live="polite"></div>`}`;
    const img = $("img", box), range = $("input", box), cap = $(".scr-caption", box);
    // Preload so dragging is smooth
    frames.forEach((f) => { const p = new Image(); p.src = f.src; });
    const show = (i) => {
      i = Math.max(0, Math.min(frames.length - 1, i));
      range.value = i;
      const f = frames[i];
      img.src = f.src;
      img.alt = f.label ? `${alt}: ${f.label}` : `${alt} ${i + 1} of ${frames.length}`;
      if (cap) cap.innerHTML = `<strong>${f.label || ""}</strong>${f.caption ? `<p class="muted" style="margin:.2rem 0">${f.caption}</p>` : ""}${f.changed ? `<div class="scr-changed">What changed: ${f.changed}</div>` : ""}`;
      $$(".scr-ticks button", box).forEach((b) => b.classList.toggle("is-active", +b.dataset.i === i));
    };
    range.addEventListener("input", () => show(+range.value));
    $$(".scr-ticks button", box).forEach((b) => b.addEventListener("click", () => show(+b.dataset.i)));
    if (isSeq) {
      // Drag on the image itself to rotate
      const stage = $(".scr-stage", box);
      let startX = 0, startI = 0, dragging = false;
      stage.addEventListener("pointerdown", (e) => { dragging = true; startX = e.clientX; startI = +range.value; stage.setPointerCapture(e.pointerId); });
      stage.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const step = stage.clientWidth / frames.length;
        let i = startI + Math.round((e.clientX - startX) / step);
        i = ((i % frames.length) + frames.length) % frames.length; // wrap around
        show(i);
      });
      ["pointerup", "pointercancel"].forEach((ev) => stage.addEventListener(ev, () => (dragging = false)));
    }
    show(0);
  });
}

/* =====================================================================
   PLAYFUL: bubble cursor, gear easter egg, Konami sonar ping
   ===================================================================== */
function initBubbles() {
  if (!CONFIG.features.bubbleCursor || prefersReducedMotion() || isTouch()) return;
  let last = 0;
  document.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - last < 70) return; // throttle: ~14 bubbles per second max
    if (e.target.closest && e.target.closest(".fem-stage")) return; // keep the solver canvas clean
    if (document.documentElement.dataset.fun === "off") return;        // playful extras switched off
    last = now;
    const b = document.createElement("span");
    const s = 6 + Math.random() * 8;
    b.className = "bubble";
    b.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;width:${s}px;height:${s}px`;
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 1000);
  }, { passive: true });
}

function initEasterEggs() {
  if (!CONFIG.features.easterEggs) return;
  // 1) Click the logo gear repeatedly: it spins faster each time
  const gear = $("#logo-gear");
  if (gear) {
    let speed = 0, angle = 0, raf = null, lastClick = 0;
    const spin = () => {
      angle = (angle + speed) % 360;
      gear.style.transform = `rotate(${angle}deg)`;
      speed *= 0.985; // friction
      if (speed > 0.05) raf = requestAnimationFrame(spin); else { raf = null; speed = 0; }
    };
    gear.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation(); // the gear spins, the text still links home
      const now = Date.now();
      speed = Math.min((now - lastClick < 800 ? speed : 0) + 4, 40);
      lastClick = now;
      if (prefersReducedMotion()) { angle += 30; gear.style.transform = `rotate(${angle}deg)`; return; }
      if (!raf) raf = requestAnimationFrame(spin);
    });
  }
  // 2) Konami code → sonar ping
  const code = ["ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"];
  document.addEventListener("keydown", (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    konamiPos = k === code[konamiPos] ? konamiPos + 1 : (k === code[0] ? 1 : 0);
    if (konamiPos === code.length) {
      setTimeout(() => (konamiPos = 0), 0); // reset after the shortcut handler has seen it
      const s = document.createElement("div");
      s.className = "sonar";
      s.setAttribute("aria-hidden", "true");
      s.innerHTML = "<span></span><span></span><span></span><b>PING</b>";
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 3200);
    }
  });
}

/* =====================================================================
   HOME ONLY: hero card deck, hero parallax, journey drag
   ===================================================================== */
/* Card deck (Home hero): click or swipe the front card and it goes to the back.
   Works on any element with data-deck that holds .deck-card children. */
function initDeck() {
  $$("[data-deck]").forEach((deck) => {
    const cards = $$(".deck-card", deck);
    const wrap = deck.parentElement;
    const count = $(".deck-count", wrap);
    if (cards.length < 2) return;
    let order = cards.map((_, i) => i), busy = false;
    const layout = () => {
      order.forEach((ci, pos) => {
        const c = cards[ci];
        c.style.setProperty("--i", pos);
        c.style.zIndex = String(cards.length - pos);
        c.style.opacity = pos < 3 ? "1" : "0";
        c.setAttribute("aria-hidden", String(pos !== 0));
        $$("a", c).forEach((a) => (a.tabIndex = pos === 0 ? 0 : -1));
      });
      if (count) count.textContent = `${order[0] + 1} / ${cards.length}`;
    };
    const next = (dir = 1) => {
      if (busy) return;
      const front = cards[order[0]];
      if (prefersReducedMotion()) { order.push(order.shift()); front.style.transform = ""; layout(); return; }
      busy = true;
      front.classList.remove("is-dragging");
      front.style.transform = `translateX(${dir * 115}%) rotate(${dir * 14}deg)`;
      front.style.opacity = "0";
      setTimeout(() => {
        order.push(order.shift());
        front.style.transform = "";
        layout();
        busy = false;
      }, 340);
    };
    const prev = () => { if (busy) return; order.unshift(order.pop()); layout(); };

    // Drag / swipe the front card (links inside the caption still work)
    let startX = 0, dx = 0, down = false;
    deck.addEventListener("pointerdown", (e) => {
      if (e.target.closest("a") || busy) return;
      down = true; startX = e.clientX; dx = 0;
      deck.setPointerCapture(e.pointerId);
    });
    deck.addEventListener("pointermove", (e) => {
      if (!down) return;
      dx = e.clientX - startX;
      const front = cards[order[0]];
      front.classList.add("is-dragging");
      front.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
    });
    deck.addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      const front = cards[order[0]];
      front.classList.remove("is-dragging");
      if (Math.abs(dx) > 60) next(Math.sign(dx));
      else if (Math.abs(dx) < 6) next(1);            // a tap or click
      else front.style.transform = "";               // not far enough: snap back
    });
    deck.addEventListener("pointercancel", () => { down = false; const f = cards[order[0]]; f.classList.remove("is-dragging"); f.style.transform = ""; });
    deck.addEventListener("keydown", (e) => {
      if (e.target.closest("a")) return;
      if (["ArrowRight", "Enter", " "].includes(e.key)) { e.preventDefault(); e.stopPropagation(); next(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); prev(); }
    });
    $("[data-deck-next]", wrap)?.addEventListener("click", () => next(1));
    $("[data-deck-prev]", wrap)?.addEventListener("click", prev);
    layout();
  });
}

/* About: filter the Off the clock photo wall */
function initLifeFilter() {
  const btns = $$("[data-life]"), more = $("#life-more");
  if (!btns.length) return;
  let filter = "all", expanded = false;
  const apply = () => {
    $$(".life-photo").forEach((p) => {
      const match = filter === "all" || p.dataset.tag === filter;
      p.hidden = !match || (filter === "all" && !expanded && p.classList.contains("is-extra"));
    });
    if (more) more.parentElement.hidden = filter !== "all" || expanded;
  };
  btns.forEach((b) => b.addEventListener("click", () => {
    filter = b.dataset.life;
    btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    apply();
  }));
  more?.addEventListener("click", () => { expanded = true; apply(); initReveal(); });
  apply();
}

/* YouTube loops (Blender): thumbnail first, then a muted looping player while on screen.
   <div class="yt-loop" data-yt="VIDEO_ID" data-title="..."></div>  (reduced motion: click to play) */
function initYouTubeLoops(root = document) {
  const boxes = $$(".yt-loop", root).filter((b) => !b.dataset.ready);
  boxes.forEach((b) => { b.dataset.ready = "1"; });
  if (!boxes.length) return;
  const src = (id, auto) => `https://www.youtube-nocookie.com/embed/${id}?${auto ? "autoplay=1&mute=1&controls=0" : "autoplay=1&controls=1"}&loop=1&playlist=${id}&rel=0&playsinline=1&modestbranding=1&enablejsapi=1`;
  const cmd = (f, func) => { try { f.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*"); } catch { /* ignore */ } };
  boxes.forEach((box) => {
    const id = box.dataset.yt, title = box.dataset.title || "Animation";
    box.innerHTML = `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="${title}" loading="lazy" data-no-lightbox><span class="yt-play" aria-hidden="true">▶</span>`;
    const load = (auto) => {
      if ($("iframe", box)) return $("iframe", box);
      box.insertAdjacentHTML("beforeend", `<iframe src="${src(id, auto)}" title="${title}" allow="autoplay; encrypted-media; picture-in-picture" loading="lazy"></iframe>`);
      box.classList.add("is-playing");
      return $("iframe", box);
    };
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      box.tabIndex = 0; box.setAttribute("role", "button"); box.setAttribute("aria-label", `Play ${title}`);
      const go = (e) => { e.preventDefault(); load(false); };
      box.addEventListener("click", go);
      box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
      return;
    }
    new IntersectionObserver((entries) => entries.forEach((en) => {
      const f = $("iframe", box);
      if (en.isIntersecting) { if (f) cmd(f, "playVideo"); else load(true); }
      else if (f) cmd(f, "pauseVideo");
    }), { threshold: 0.5 }).observe(box);
  });
}

/* Short silent clips: <video muted loop playsinline data-inview-play> plays while on screen, pauses off screen.
   With reduced motion it shows the poster and normal controls instead. */
function initInViewVideos() {
  const vids = $$("video[data-inview-play]");
  if (!vids.length) return;
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) { vids.forEach((v) => (v.controls = true)); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    const v = en.target;
    if (en.isIntersecting) { v.preload = "auto"; v.play().catch(() => (v.controls = true)); }
    else v.pause();
  }), { threshold: 0.4 });
  vids.forEach((v) => io.observe(v));
}

function initParallax() {
  const el = $("[data-parallax]");
  if (!el || prefersReducedMotion() || isTouch()) return;
  const hero = el.closest("section") || document;
  hero.addEventListener("pointermove", (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * 16;
    const y = (e.clientY / window.innerHeight - 0.5) * 16;
    el.style.transform = `translate(${-x}px, ${-y}px)`;
  });
  hero.addEventListener("pointerleave", () => (el.style.transform = ""));
}

function initJourney() {
  const track = $("#journey");
  if (!track) return;
  $("#j-prev")?.addEventListener("click", () => track.scrollBy({ left: -320, behavior: "smooth" }));
  $("#j-next")?.addEventListener("click", () => track.scrollBy({ left: 320, behavior: "smooth" }));
  // Mouse drag-to-scroll (touch already scrolls natively)
  let down = false, startX = 0, startLeft = 0, moved = false;
  track.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft; });
  window.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 4) { moved = true; track.classList.add("is-dragging"); }
    track.scrollLeft = startLeft - dx;
  });
  window.addEventListener("pointerup", () => { down = false; track.classList.remove("is-dragging"); });
  track.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
}

/* Animated truss in the "Try it: FEM Solver" card: a simple Warren truss
   sagging under a load, members colored by sign (blue tension, red compression). */
function initTrussAnim() {
  const svg = $("#truss-anim");
  if (!svg) return;
  const base = [[30,130],[100,130],[170,130],[240,130],[65,70],[135,70],[205,70]];
  const members = [[0,1],[1,2],[2,3],[4,5],[5,6],[0,4],[4,1],[1,5],[5,2],[2,6],[6,3]];
  // sign: + tension (bottom chord, some diagonals), - compression (top chord)
  const sign = [1,1,1,-1,-1,-1,1,-1,1,-1,1];
  const ns = "http://www.w3.org/2000/svg";
  const ghosts = members.map(([a,b]) => { const l = document.createElementNS(ns, "line"); l.setAttribute("class","ghost"); l.setAttribute("x1",base[a][0]); l.setAttribute("y1",base[a][1]); l.setAttribute("x2",base[b][0]); l.setAttribute("y2",base[b][1]); svg.appendChild(l); return l; });
  const lines = members.map((_, i) => { const l = document.createElementNS(ns, "line"); l.setAttribute("class","member"); l.setAttribute("stroke", sign[i] > 0 ? "var(--tension)" : "var(--compression)"); svg.appendChild(l); return l; });
  const nodes = base.map(() => { const c = document.createElementNS(ns, "circle"); c.setAttribute("r","5"); c.setAttribute("class","node"); svg.appendChild(c); return c; });
  // supports
  svg.insertAdjacentHTML("beforeend", `<path d="M30 135 l-10 14 h20 Z M240 135 l-10 14 h20 Z" fill="none" stroke="currentColor" stroke-width="2"/><g id="truss-load"><path d="M135 18 v40" stroke="var(--accent-strong)" stroke-width="3"/><path d="M128 50 l7 10 l7 -10" fill="var(--accent-strong)"/></g>`);
  void ghosts;
  const draw = (amp) => {
    const pts = base.map(([x,y]) => { const s = Math.sin(Math.PI * (x - 30) / 210); return [x, y + amp * s]; });
    members.forEach(([a,b], i) => { const l = lines[i]; l.setAttribute("x1",pts[a][0]); l.setAttribute("y1",pts[a][1]); l.setAttribute("x2",pts[b][0]); l.setAttribute("y2",pts[b][1]); l.style.opacity = 0.35 + Math.min(1, amp / 14) * 0.65; });
    nodes.forEach((c, i) => { c.setAttribute("cx", pts[i][0]); c.setAttribute("cy", pts[i][1]); });
    $("#truss-load").setAttribute("transform", `translate(0 ${amp})`);
  };
  if (prefersReducedMotion()) { draw(12); return; }
  const t0 = performance.now();
  const loop = (now) => { const t = ((now - t0) / 2600) % 1; draw(14 * (0.5 - 0.5 * Math.cos(2 * Math.PI * t))); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}


/* =====================================================================
   CAPSTONE ENTRY (Stage 2). Everything below only runs on pages that
   contain the matching elements. Data: assets/data/capstone.json
   ===================================================================== */
function initModeSwitch() {
  const btns = $$("[data-set-mode]");
  if (!btns.length) return;
  const root = document.documentElement;
  const apply = (m) => {
    root.dataset.mode = m;
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setMode === m)));
  };
  apply(root.dataset.mode === "eng" ? "eng" : "plain");
  btns.forEach((b) => b.addEventListener("click", () => { apply(b.dataset.setMode); store.set("jd-cap-mode", b.dataset.setMode); }));
}

/* Interactive tread cross-section: blade depth vs steel belts, with ±5% band */
function initDepthDemo() {
  const box = $("#depth-demo");
  if (!box) return;
  const tIn = $("#dd-t"), dIn = $("#dd-d");
  const top = 40, bottom = 240, px = (bottom - top) / 8; // 8 in max tread → px per inch
  const draw = () => {
    const T = +tIn.value;
    let d = +dIn.value;
    dIn.max = 8;
    const treadTop = bottom - T * px;
    $("#dd-tread").setAttribute("y", treadTop);
    $("#dd-tread").setAttribute("height", bottom - treadTop + 6);
    // lugs on top of tread
    $("#dd-lugs").innerHTML = [20, 140, 260, 380].map((x, i) => `<rect x="${x + 8}" y="${treadTop - 14}" width="${100}" height="16" rx="4" opacity="${i === 2 ? 0 : 1}"/>`).join("");
    $("#dd-belts").innerHTML = [0, 1, 2].map((i) => `<line x1="24" x2="496" y1="${bottom + 4 + i * 7}" y2="${bottom + 4 + i * 7}"/>`).join("");
    const bladeTip = treadTop + d * px;
    $("#dd-blade").setAttribute("y", 12);
    $("#dd-blade").setAttribute("height", Math.max(0, bladeTip - 12));
    const lo = treadTop + 0.95 * d * px, hi = treadTop + 1.05 * d * px;
    $("#dd-band").setAttribute("y", lo);
    $("#dd-band").setAttribute("height", Math.max(2, hi - lo));
    const lab = $("#dd-label");
    lab.setAttribute("y", Math.min(bladeTip + 5, 236));
    lab.textContent = `${d.toFixed(1)} in`;
    $("#dd-t-out").textContent = T.toFixed(1) + " in";
    $("#dd-d-out").textContent = d.toFixed(1) + " in";
    const st = $("#dd-status");
    if (d >= T) { st.className = "depth-status bad"; st.textContent = "✕ Blade reaches the steel belts. This is the failure we're designing out."; }
    else if (1.05 * d >= T) { st.className = "depth-status warn"; st.textContent = "! Set depth is above the steel, but the ±5% band could touch it."; }
    else { st.className = "depth-status ok"; st.textContent = `✓ Safe: worst case ${(1.05 * d).toFixed(2)} in, still ${(T - 1.05 * d).toFixed(2)} in above the steel.`; }
  };
  tIn.addEventListener("input", draw);
  dIn.addEventListener("input", draw);
  draw();
}

/* Scroll-driven progress line for the iteration timeline */
function initIterationTimeline() {
  const list = $("#itl");
  if (!list) return;
  const items = $$(".itl-item", list);
  const update = () => {
    const r = list.getBoundingClientRect();
    const mid = window.innerHeight * 0.55;
    const p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
    list.style.setProperty("--progress", p.toFixed(3));
    items.forEach((it) => it.classList.toggle("is-reached", !it.classList.contains("is-planned") && it.getBoundingClientRect().top < mid));
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
}

/* Animated criteria bars */
function initBars() {
  const bars = $$(".bars");
  if (!bars.length) return;
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) { bars.forEach((b) => b.classList.add("is-visible")); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); } }), { threshold: 0.4 });
  bars.forEach((b) => io.observe(b));
}

/* FEA viewer: load case slider + displacement/stress layer */
function initFeaViewer() {
  const v = $("#fea-viewer");
  if (!v) return;
  const names = { 1: "Cutting force at full depth", 2: "Operator push on the handle", 3: "Drop onto the tread (handling)" }; // ✏️ edit load cases
  let layer = "displacement";
  const range = $("#fea-case"), img = $("#fea-img");
  const show = () => {
    const n = range.value;
    img.src = `assets/images/capstone/fea-case${n}-${layer}.jpg`;
    img.alt = `FEA load case ${n}, ${layer}: ${names[n]}`;
    $("#fea-case-n").textContent = n;
    $("#fea-case-name").textContent = names[n];
  };
  $$("[data-layer]", v).forEach((b) => b.addEventListener("click", () => {
    layer = b.dataset.layer;
    $$("[data-layer]", v).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    show();
  }));
  range.addEventListener("input", show);
}

const parseDay = (s) => new Date(s + "T12:00:00");
const fmtDay = (s) => parseDay(s).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });

function renderCutTime(cfg) {
  const card = $("#cut-card");
  if (!card || !cfg) return;
  const bars = $("#cut-bars"), note = $("#cut-note");
  const ok = cfg.approved && cfg.currentMethod > 0 && cfg.newMethod > 0;
  if (!ok) {
    bars.innerHTML = ["Current method", "Our tool"].map((l) => `<div class="bar-row"><span class="label">${l}</span><div class="bar-track" style="border-style:dashed"></div><span class="pct">–</span></div>`).join("");
    note.textContent = `Waiting for client-approved numbers. ${cfg.note || ""}`;
    return;
  }
  const max = Math.max(cfg.currentMethod, cfg.newMethod);
  const pct = Math.round((1 - cfg.newMethod / cfg.currentMethod) * 100);
  card.classList.add("is-live");
  bars.classList.add("bars");
  bars.innerHTML = [["Current method", cfg.currentMethod], ["Our tool", cfg.newMethod]].map(([l, v]) =>
    `<div class="bar-row"><span class="label">${l}<small>${v} ${cfg.unit}</small></span><div class="bar-track"><div class="bar-fill" style="--w:${(v / max) * 100}%"></div></div><span class="pct">${v}</span></div>`).join("");
  note.innerHTML = `<strong>${pct}% faster</strong> per lug (client-approved).`;
  initBars();
}

function renderGantt(g) {
  const host = $("#gantt");
  if (!host || !g) return;
  const t0 = parseDay(g.start).getTime(), t1 = parseDay(g.end).getTime();
  const pos = (s) => ((parseDay(s).getTime() - t0) / (t1 - t0)) * 100;
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const todayPos = ((today.getTime() - t0) / (t1 - t0)) * 100;
  const isPlanned = (t) => parseDay(t.end || t.start).getTime() > today.getTime();

  // month labels
  const months = [];
  const m = parseDay(g.start); m.setDate(1);
  while (m.getTime() < t1) {
    const s = m.toISOString().slice(0, 10);
    if (m.getTime() >= t0) months.push(`<span style="left:${pos(s)}%">${m.toLocaleDateString("en-CA", { month: "short" })}${m.getMonth() === 0 ? " ’" + String(m.getFullYear()).slice(2) : ""}</span>`);
    m.setMonth(m.getMonth() + 1);
  }
  const rows = g.tasks.map((t, i) => {
    const c = g.categories[t.cat]?.color || "#888";
    const planned = isPlanned(t);
    const dates = t.milestone ? fmtDay(t.start) : `${fmtDay(t.start)} → ${fmtDay(t.end)}`;
    const tip = `${t.name}|${dates}|${g.categories[t.cat]?.label}${planned ? " · planned" : " · done"}`;
    const mark = t.milestone
      ? `<span class="g-ms ${planned ? "is-planned" : ""}" style="left:${pos(t.start)}%;--c:${c}" tabindex="0" data-tip="${tip}" aria-label="${t.name}, ${dates}"></span>`
      : `<span class="g-bar ${planned ? "is-planned" : ""}" style="left:${pos(t.start)}%;width:${Math.max(0.6, pos(t.end) - pos(t.start))}%;--c:${c}" tabindex="0" data-tip="${tip}" aria-label="${t.name}, ${dates}"></span>`;
    return `<div class="g-row" data-cat="${t.cat}" data-i="${i}"><div class="g-label" title="${t.name}">${t.milestone ? "◆ " : ""}${t.name}</div><div class="g-track">${mark}</div></div>`;
  }).join("");
  const breaks = (g.breaks || []).map((b) => `<div class="g-break" style="left:${pos(b.start)}%;width:${pos(b.end) - pos(b.start)}%" title="${b.label}"></div>`).join("");
  host.innerHTML = `
    <div class="g-head"><div class="g-label">Task</div><div class="g-track"><div class="g-months">${months.join("")}</div></div></div>
    ${rows}
    <div class="g-overlay">${breaks}${todayPos > 0 && todayPos < 100 ? `<div class="g-today" style="left:${todayPos}%"></div>` : ""}</div>`;

  // tooltip
  let tipEl = $(".g-tip");
  if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "g-tip"; tipEl.setAttribute("role", "tooltip"); document.body.appendChild(tipEl); }
  const showTip = (el, x, y) => {
    const [n, d, c] = el.dataset.tip.split("|");
    tipEl.innerHTML = `<strong>${n}</strong><br>${d}<br><span style="opacity:.75">${c}</span>`;
    tipEl.style.left = Math.min(x + 14, window.innerWidth - 270) + "px";
    tipEl.style.top = y + 14 + "px";
    tipEl.classList.add("is-on");
  };
  $$("[data-tip]", host).forEach((el) => {
    el.addEventListener("pointermove", (e) => showTip(el, e.clientX, e.clientY));
    el.addEventListener("pointerleave", () => tipEl.classList.remove("is-on"));
    el.addEventListener("focus", () => { const r = el.getBoundingClientRect(); showTip(el, r.left, r.bottom); });
    el.addEventListener("blur", () => tipEl.classList.remove("is-on"));
  });

  // filters + legend
  const tools = $("#gantt-tools");
  const cats = Object.entries(g.categories).filter(([k]) => g.tasks.some((t) => t.cat === k));
  tools.innerHTML = `<button class="chip" data-f="all" aria-pressed="true">All</button>` +
    cats.map(([k, v]) => `<button class="chip" data-f="${k}" aria-pressed="false">${k === "client" ? "Client meetings" : v.label}</button>`).join("");
  $$("button", tools).forEach((b) => b.addEventListener("click", () => {
    const f = b.dataset.f;
    $$("button", tools).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $$(".g-row", host).forEach((r) => r.classList.toggle("is-dim", f !== "all" && r.dataset.cat !== f));
  }));
  $("#gantt-legend").innerHTML = cats.map(([, v]) => `<span><i style="background:${v.color}"></i>${v.label}</span>`).join("") +
    `<span><i style="background:repeating-linear-gradient(135deg,#888 0 3px,#ddd 3px 6px)"></i>Planned</span><span>◆ Milestone</span>`;
}

function renderRisks(risks) {
  const mx = $("#risk-matrix");
  if (!mx || !risks) return;
  const color = (sc) => sc >= 15 ? "#E07A6F" : sc >= 10 ? "#F0B067" : sc >= 5 ? "#F3DD7A" : "#A9D4A2";
  const scColor = (sc) => color(sc);
  let set = "project", active = -1;
  const detail = $("#risk-detail"), list = $("#risk-list");
  const select = (i) => {
    active = i;
    const r = risks[set][i];
    $$(".rm-dot", mx).forEach((d) => d.classList.toggle("is-active", +d.dataset.i === i));
    $$("button", list).forEach((b) => b.classList.toggle("is-active", +b.dataset.i === i));
    detail.innerHTML = `<h4>${i + 1}. ${r.name} · score ${r.p * r.s}</h4><p class="muted small">Likelihood ${r.p} × severity ${r.s}</p><p>${r.desc}</p><p><strong>Mitigation:</strong> ${r.mitigation}</p>`;
  };
  const draw = () => {
    const rs = risks[set];
    let cells = "";
    for (let p = 5; p >= 1; p--) {
      cells += `<div class="rm-axis">${p}</div>`;
      for (let s = 1; s <= 5; s++) {
        const dots = rs.map((r, i) => (r.p === p && r.s === s ? `<button class="rm-dot" data-i="${i}" aria-label="${r.name}">${i + 1}</button>` : "")).join("");
        cells += `<div class="rm-cell" style="background:${color(p * s)}"><span class="score">${p * s}</span>${dots}</div>`;
      }
    }
    cells += `<div></div>` + [1, 2, 3, 4, 5].map((s) => `<div class="rm-axis">${s}</div>`).join("");
    mx.innerHTML = cells;
    list.innerHTML = rs.map((r, i) => `<li><button type="button" data-i="${i}"><span class="n">${i + 1}</span><span>${r.name}</span><span class="sc" style="background:${scColor(r.p * r.s)};color:#2B2D2C">${r.p * r.s}</span></button></li>`).join("");
    $$(".rm-dot, #risk-list button").forEach((el) => {
      const i = +el.dataset.i;
      el.addEventListener("mouseenter", () => select(i));
      el.addEventListener("focus", () => select(i));
      el.addEventListener("click", () => select(i));
    });
    detail.innerHTML = `<p class="muted">Hover or tap a risk to see its mitigation. Rows: likelihood (1–5). Columns: severity (1–5).</p>`;
  };
  $$("[data-risk-set]").forEach((b) => b.addEventListener("click", () => {
    set = b.dataset.riskSet;
    $$("[data-risk-set]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    draw();
  }));
  draw();
}

function initCapstone() {
  initModeSwitch();
  initDepthDemo();
  initIterationTimeline();
  initBars();
  initFeaViewer();
  if (!$("#gantt")) return;
  fetch("assets/data/capstone.json")
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => { renderGantt(data.gantt); renderRisks(data.risks); renderCutTime(data.cutTime); })
    .catch(() => {
      $("#gantt").innerHTML = `<p class="muted" style="padding:1rem">Couldn't load assets/data/capstone.json. Open the site with Live Server (not by double-clicking the file).</p>`;
    });
}

/* =====================================================================
   BOOT
   ===================================================================== */
document.documentElement.classList.remove("no-js");
function boot() {
  buildHeader();
  buildFooter();
  initNav();
  initTheme();
  initShortcuts();
  initReveal();
  initCounters();
  initTilt();
  initCompare();
  initHotspots();
  initScrubbers();
  initLightbox();
  initBubbles();
  initEasterEggs();
  initDeck();
  initLifeFilter();
  initYouTubeLoops();
  initInViewVideos();
  initParallax();
  initJourney();
  initTrussAnim();
  initCapstone();
  if (prefersReducedMotion()) document.documentElement.classList.add("reduce-motion");
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();

// Shared helpers for page scripts (solver.js, music.js, playground.js, realtime.js)
window.JD = { CONFIG, store, $, $$, prefersReducedMotion, isTouch, setOcean, initYouTubeLoops, initTilt, initCompare, initHotspots, initScrubbers, initCounters, initReveal };

// Live features (Stage 6): only when switched on; anything missing just hides them
if (CONFIG.features.realtime) {
  const loadRt = () => { const s = document.createElement("script"); s.src = "realtime.js"; s.defer = true; document.body.appendChild(s); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadRt); else loadRt();
}

// The playground (dropper mission in Under the sea mode, the tank in normal mode) runs on every page
if (CONFIG.features.seaMission || CONFIG.features.tank) {
  const loadFun = () => { const s = document.createElement("script"); s.src = "playground.js"; s.defer = true; document.body.appendChild(s); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadFun); else loadFun();
}
