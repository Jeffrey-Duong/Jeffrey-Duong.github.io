/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · realtime.js  (Stage 6, loaded by script.js
   only when CONFIG.features.realtime is true)
   • Presence: "N online now" in the footer
   • Visit counter: counted once per browser per day
   • Live cursors: other visitors as small labelled dots (Home + Music only)
   • Guestbook (Contact page): notes go to "pending" and only show once approved
   Everything goes through a tiny adapter, so Firebase can be swapped later.
   Privacy: anonymous random IDs only, no IPs or names stored (except what
   someone types in the guestbook). Cursor and presence data is deleted when
   a visitor leaves. If anything fails, these features stay hidden.
   ✏️  Setup and security rules: README.md → "Live features" and database.rules.json
   ===================================================================== */
(function () {
  "use strict";
  const JD = window.JD || {};
  const CFG = (JD.CONFIG && JD.CONFIG.realtime) || {};
  const $ = (s, r = document) => r.querySelector(s);
  const store = JD.store || { get: () => null, set: () => {} };
  const reduced = () => (JD.prefersReducedMotion ? JD.prefersReducedMotion() : false);
  const touch = () => (JD.isTouch ? JD.isTouch() : false);
  const page = document.body.dataset.page || "other";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* =================================================================== ADAPTERS
     Every provider offers: init() → uid, set, remove, push, update (multi-path), incr,
     on(path, cb) → off, onDisconnectRemove(path), now (server timestamp value). */
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

  const firebaseAdapter = {
    async init() {
      const fc = CFG.firebase || {};
      if (!fc.apiKey || !fc.databaseURL) throw new Error("not configured");
      const v = "10.12.2", base = `https://www.gstatic.com/firebasejs/${v}/`;
      await loadScript(base + "firebase-app-compat.js");
      await Promise.all([loadScript(base + "firebase-auth-compat.js"), loadScript(base + "firebase-database-compat.js")]);
      const app = window.firebase.initializeApp(fc);
      const cred = await app.auth().signInAnonymously();   // anonymous random ID, no account
      this.db = app.database();
      this.now = window.firebase.database.ServerValue.TIMESTAMP;
      return cred.user.uid;
    },
    ref(p) { return this.db.ref(p); },
    set(p, v) { return this.ref(p).set(v); },
    remove(p) { return this.ref(p).remove(); },
    update(map) { return this.db.ref().update(map); },
    key(p) { return this.ref(p).push().key; },
    incr(p) { return this.ref(p).transaction((n) => (n || 0) + 1); },
    on(p, cb, opts = {}) {
      let q = this.ref(p);
      if (opts.orderBy) q = q.orderByChild(opts.orderBy);
      if (opts.last) q = q.limitToLast(opts.last);
      const h = (snap) => cb(snap.val());
      q.on("value", h, () => cb(null));
      return () => q.off("value", h);
    },
    onDisconnectRemove(p) { return this.ref(p).onDisconnect().remove(); },
  };

  // "local": a pretend database shared between tabs of the same browser (localStorage + BroadcastChannel).
  // Handy for trying the features before Firebase is set up. Not used in production.
  const localAdapter = {
    async init() {
      this.ch = "BroadcastChannel" in window ? new BroadcastChannel("jd-rt") : null;
      this.subs = [];
      if (this.ch) this.ch.onmessage = () => this.emit();
      addEventListener("storage", (e) => { if (e.key === "jd-rt-db") this.emit(); });
      this.now = Date.now();
      let id = null; try { id = sessionStorage.getItem("jd-rt-uid"); } catch { /* ignore */ }
      if (!id) { id = "local-" + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem("jd-rt-uid", id); } catch { /* ignore */ } }
      this.leave = []; addEventListener("pagehide", () => this.leave.forEach((p) => this.remove(p)));
      return id;
    },
    read() { try { return JSON.parse(localStorage.getItem("jd-rt-db") || "{}"); } catch { return {}; } },
    write(db) { try { localStorage.setItem("jd-rt-db", JSON.stringify(db)); } catch { /* ignore */ } if (this.ch) this.ch.postMessage(1); this.emit(); },
    get(db, p) { return p.split("/").reduce((o, k) => (o == null ? undefined : o[k]), db); },
    put(db, p, v) { const ks = p.split("/"), last = ks.pop(); let o = db; ks.forEach((k) => { if (typeof o[k] !== "object" || o[k] === null) o[k] = {}; o = o[k]; }); if (v === null) delete o[last]; else o[last] = v; },
    fix(v) { return JSON.parse(JSON.stringify(v, (k, x) => (x === this.now ? Date.now() : x))); },
    set(p, v) { const db = this.read(); this.put(db, p, this.fix(v)); this.write(db); return Promise.resolve(); },
    remove(p) { return this.set(p, null); },
    update(map) { const db = this.read(); Object.entries(map).forEach(([p, v]) => this.put(db, p, this.fix(v))); this.write(db); return Promise.resolve(); },
    key() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
    incr(p) { const db = this.read(); this.put(db, p, (this.get(db, p) || 0) + 1); this.write(db); return Promise.resolve(); },
    on(p, cb, opts = {}) {
      const sub = { p, cb, opts }; this.subs.push(sub);
      setTimeout(() => this.emitOne(sub), 0);
      return () => { this.subs = this.subs.filter((s) => s !== sub); };
    },
    emitOne(s) {
      let v = this.get(this.read(), s.p);
      if (v && s.opts.last) { const e = Object.entries(v).sort((a, b) => (a[1][s.opts.orderBy] || 0) - (b[1][s.opts.orderBy] || 0)).slice(-s.opts.last); v = Object.fromEntries(e); }
      s.cb(v ?? null);
    },
    emit() { this.subs.forEach((s) => this.emitOne(s)); },
    onDisconnectRemove(p) { this.leave.push(p); return Promise.resolve(); },
  };

  const db = CFG.provider === "local" ? localAdapter : firebaseAdapter;

  /* =================================================================== START */
  db.init().then((uid) => {
    presence(uid);
    visits();
    cursors(uid);
    guestbook(uid);
  }).catch(() => { /* not configured or offline: features stay hidden */ });

  /* ---------------- Presence ---------------- */
  function presence(uid) {
    const path = `presence/${uid}`;
    const beat = () => db.set(path, { t: db.now, p: page.slice(0, 30) });
    db.onDisconnectRemove(path); beat();
    setInterval(beat, 60000);
    addEventListener("pagehide", () => db.remove(path));
    const el = $("#online-count");
    db.on("presence", (all) => {
      if (!el) return;
      const cutoff = Date.now() - 3 * 60000;
      const n = Object.values(all || {}).filter((x) => x && (typeof x.t !== "number" || x.t > cutoff)).length;
      $(".n", el).textContent = Math.max(1, n);
      el.hidden = false;
    });
  }

  /* ---------------- Visit counter (once per browser per day) ---------------- */
  function visits() {
    const today = new Date().toISOString().slice(0, 10);
    let seen = null; try { seen = localStorage.getItem("jd-visit-day"); } catch { /* storage blocked: don't count */ seen = today; }
    if (seen !== today) { db.incr("stats/visits").then(() => { try { localStorage.setItem("jd-visit-day", today); } catch { /* ignore */ } }).catch(() => {}); }
    const el = $("#visit-count"); let shown = false;
    db.on("stats/visits", (n) => {
      if (!el || typeof n !== "number") return;
      el.hidden = false;
      const span = $(".n", el), fmt = (v) => Math.round(v).toLocaleString("en-CA");
      if (shown || reduced()) { span.textContent = fmt(n); return; }
      shown = true; const t0 = performance.now();
      const step = (t) => { const p = Math.min(1, (t - t0) / 1400); span.textContent = fmt(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }

  /* ---------------- Live cursors ---------------- */
  const ADJ = ["Curious", "Sneaky", "Bubbly", "Brave", "Sleepy", "Speedy", "Chill", "Shiny", "Deep", "Lucky", "Tiny", "Mighty"];
  const NOUN = ["Sub", "Otter", "Crab", "Narwhal", "Squid", "Turtle", "Seal", "Puffer", "Ray", "Shrimp", "Whale", "Orca"];
  const COLORS = ["#E4572E", "#3B6EA8", "#3E8E5A", "#C9772B", "#8E5BB5", "#D23B6F", "#1D9AA0", "#7F9688"];
  function cursors(uid) {
    const row = $("#visitors-toggle-row"), toggle = $("#visitors-toggle");
    const allowedPage = (CFG.cursorPages || ["home", "music"]).includes(page) && document.body.dataset.liveCursors === "on";
    if (!allowedPage || !toggle) return;
    row.hidden = false;
    const saved = store.get("jd-visitors");
    toggle.checked = saved ? saved === "on" : !(touch() || reduced());
    const me = { n: `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${NOUN[Math.floor(Math.random() * NOUN.length)]}`, c: Math.floor(Math.random() * COLORS.length) };
    const path = `cursors/${page}/${uid}`;
    const layer = document.createElement("div"); layer.className = "live-cursors"; layer.setAttribute("aria-hidden", "true"); document.body.appendChild(layer);
    const dots = new Map();
    let off = null, last = 0, pending = null, others = {};

    function draw() {
      const cutoff = Date.now() - 20000;
      const seen = new Set();
      Object.entries(others || {}).forEach(([id, c]) => {
        if (id === uid || !c || typeof c.x !== "number") return;
        if (typeof c.t === "number" && c.t < cutoff) return;
        seen.add(id);
        let d = dots.get(id);
        if (!d) { d = document.createElement("span"); d.className = "live-cursor"; d.innerHTML = `<i></i><b></b>`; layer.appendChild(d); dots.set(id, d); }
        d.style.setProperty("--c", COLORS[c.c % COLORS.length] || COLORS[0]);
        d.lastElementChild.textContent = String(c.n || "Visitor").slice(0, 24);
        d.style.transform = `translate(${c.x * innerWidth}px, ${c.y - scrollY}px)`;
      });
      dots.forEach((d, id) => { if (!seen.has(id)) { d.remove(); dots.delete(id); } });
    }
    function start() {
      db.onDisconnectRemove(path);
      off = db.on(`cursors/${page}`, (v) => { others = v || {}; draw(); });
      addEventListener("scroll", draw, { passive: true });
      addEventListener("resize", draw);
    }
    function stop() {
      if (off) { off(); off = null; }
      db.remove(path); others = {}; draw();
      removeEventListener("scroll", draw); removeEventListener("resize", draw);
    }
    // send my cursor, ~10 times per second at most
    addEventListener("pointermove", (e) => {
      if (!toggle.checked || e.pointerType !== "mouse") return;
      pending = { x: Math.min(1, Math.max(0, e.clientX / innerWidth)), y: Math.round(e.clientY + scrollY), n: me.n, c: me.c, t: db.now };
      const now = performance.now();
      if (now - last >= 100) { last = now; db.set(path, pending); pending = null; }
      else if (!flush.t) flush.t = setTimeout(flush, 100 - (now - last));
    }, { passive: true });
    function flush() { flush.t = 0; if (pending && toggle.checked) { last = performance.now(); db.set(path, pending); pending = null; } }
    addEventListener("pagehide", () => db.remove(path));
    document.addEventListener("visibilitychange", () => { if (document.hidden) db.remove(path); });
    toggle.addEventListener("change", () => { store.set("jd-visitors", toggle.checked ? "on" : "off"); toggle.checked ? start() : stop(); });
    if (toggle.checked) start();
  }

  /* ---------------- Guestbook (Contact page) ---------------- */
  // ✏️ Basic filter: notes containing these are refused (add words as needed)
  const BLOCKED = ["fuck", "shit", "bitch", "cunt", "nigg", "fag", "slut", "whore", "retard", "dick", "pussy", "kys"];
  const COOLDOWN_MIN = 10;
  function guestbook(uid) {
    const anchor = $("main .contact-hero"); if (!anchor) return;
    anchor.insertAdjacentHTML("afterend", `
      <section class="section split-alt guestbook" aria-labelledby="gb-h">
        <div class="container gb-grid">
          <div>
            <span class="eyebrow">Guestbook</span>
            <h2 id="gb-h">Leave a note</h2>
            <p class="muted">Say hi, leave a tip for a song, or tell me what you're building. Notes show up here after I approve them.</p>
            <form class="gb-form" id="gb-form" novalidate>
              <label>First name (optional) <input name="n" maxlength="30" autocomplete="given-name"></label>
              <label>Note <span class="gb-count" id="gb-count">0 / 140</span><textarea name="m" maxlength="140" rows="3" required></textarea></label>
              <label class="hp" aria-hidden="true">Leave empty <input name="website" tabindex="-1" autocomplete="off"></label>
              <button class="btn btn-primary" type="submit">Post note</button>
              <p class="small" id="gb-msg" aria-live="polite"></p>
            </form>
          </div>
          <ol class="gb-list" id="gb-list" aria-label="Approved notes"><li class="muted small">No notes yet. Be the first!</li></ol>
        </div>
      </section>`);
    const form = $("#gb-form"), msg = $("#gb-msg"), count = $("#gb-count"), list = $("#gb-list");
    const ta = form.elements.m;
    ta.addEventListener("input", () => { count.textContent = `${ta.value.length} / 140`; });
    db.on("guestbook/approved", (v) => {
      const items = Object.values(v || {}).filter((x) => x && x.m).sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 30);
      list.innerHTML = items.length ? items.map((x) => `<li><p>${esc(x.m)}</p><span>${esc(x.n || "Anonymous")}${x.t ? " · " + new Date(x.t).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : ""}</span></li>`).join("")
        : `<li class="muted small">No notes yet. Be the first!</li>`;
    }, { orderBy: "t", last: 30 });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.elements.website.value) return;   // honeypot
      const m = ta.value.trim(), n = form.elements.n.value.trim();
      if (m.length < 2) { msg.textContent = "Write a short note first."; return; }
      const clean = (m + " " + n).toLowerCase().replace(/[^a-z]/g, "");
      if (BLOCKED.some((w) => clean.includes(w))) { msg.textContent = "Let's keep it friendly. Try rewording that."; return; }
      let last = 0; try { last = +(localStorage.getItem("jd-gb-last") || 0); } catch { /* ignore */ }
      const wait = COOLDOWN_MIN * 60000 - (Date.now() - last);
      if (wait > 0) { msg.textContent = `Thanks! You can post another note in ${Math.ceil(wait / 60000)} min.`; return; }
      const key = db.key("guestbook/pending");
      try {
        await db.update({ [`guestbook/pending/${key}`]: { m, ...(n ? { n } : {}), t: db.now, u: uid }, [`guestbook/lastPost/${uid}`]: db.now });
        try { localStorage.setItem("jd-gb-last", String(Date.now())); } catch { /* ignore */ }
        form.reset(); count.textContent = "0 / 140";
        msg.textContent = "Thanks! Your note will appear once I've approved it.";
      } catch { msg.textContent = `Couldn't post right now. Try again in a few minutes.`; }
    });
  }
})();
