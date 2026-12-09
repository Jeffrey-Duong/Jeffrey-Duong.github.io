/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · contact.js  (contact.html only)
   • Link cards pick up their URLs from CONFIG.links (script.js).
   • Contact form: posts to CONFIG.links.formspree when it's set.
     If it's empty, it opens the visitor's email app with the message filled in.
   • The little dropper drops its payload into the card when it scrolls into view.
   No phone number anywhere, and no secrets: a Formspree endpoint is public by design.
   ===================================================================== */
(function () {
  "use strict";
  const JD = window.JD || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const links = (JD.CONFIG && JD.CONFIG.links) || {};

  // Link cards: URLs and icons from CONFIG
  const href = { email: links.email && "mailto:" + links.email, linkedin: links.linkedin, github: links.github, spotify: links.spotify };
  $$("[data-cfg]").forEach((a) => { const u = href[a.dataset.cfg]; if (u) a.href = u; if (a.dataset.cfg === "email" && links.email) $(".lc-line", a).textContent = links.email; });
  const ICON = {
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm6.5 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.2 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4V9.5Z"/></svg>',
    github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"/></svg>',
    spotify: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.6 14.4a.6.6 0 0 1-.9.2c-2.4-1.5-5.4-1.8-8.9-1a.6.6 0 1 1-.3-1.2c3.8-.9 7.1-.5 9.8 1.1.3.2.4.6.3.9Zm1.2-2.7a.8.8 0 0 1-1 .3c-2.7-1.7-6.9-2.2-10.2-1.2a.8.8 0 1 1-.4-1.5c3.7-1.1 8.3-.6 11.4 1.4.3.2.4.7.2 1Zm.1-2.8C14.6 9 9.2 8.8 6.1 9.7a.9.9 0 1 1-.5-1.8c3.6-1.1 9.5-.9 13.2 1.3a.9.9 0 0 1-.9 1.7Z"/></svg>',
  };
  $$("[data-icon]").forEach((el) => { el.innerHTML = ICON[el.dataset.icon] || ""; });

  // The dropper drops its payload into the card once, when the card comes into view
  const wrap = $(".contact-card-wrap");
  if (wrap) {
    const go = () => wrap.classList.add("is-dropped");
    if ((JD.prefersReducedMotion && JD.prefersReducedMotion()) || !("IntersectionObserver" in window)) go();
    else { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setTimeout(go, 350); io.disconnect(); } }, { threshold: 0.5 }); io.observe(wrap); }
  }

  // Contact form
  const form = $("#contact-form"); if (!form) return;
  const err = $("#form-error"), note = $("#form-note"), ok = $("#form-success"), btn = $('button[type="submit"]', form);
  const endpoint = (links.formspree || "").trim();
  note.textContent = endpoint ? "Sent securely through Formspree. Your email is only used to reply." : "This opens your email app with the message filled in.";
  const showError = (m) => { err.textContent = m; err.hidden = !m; };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(form), name = (f.get("name") || "").trim(), email = (f.get("email") || "").trim(), msg = (f.get("message") || "").trim();
    if (f.get("_gotcha")) return;                       // bot
    if (!name || !email || !msg) { showError("Please fill in your name, email and a message."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError("That email address doesn't look right."); return; }
    showError("");
    if (!endpoint) {
      const to = links.email || "jeffrey.duong49@gmail.com";
      location.href = `mailto:${to}?subject=${encodeURIComponent("Hello from your portfolio: " + name)}&body=${encodeURIComponent(msg + "\n\n" + name + " (" + email + ")")}`;
      success("Your email app should open with the message ready to send.");
      return;
    }
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { Accept: "application/json" }, body: f });
      if (!r.ok) throw new Error(String(r.status));
      success();
    } catch {
      showError("Couldn't send right now. You can email me directly at " + (links.email || "jeffrey.duong49@gmail.com") + ".");
    } finally { btn.disabled = false; btn.textContent = "Send"; }
  });
  function success(line) {
    $("h3", ok).textContent = line ? "Almost there!" : "Message sent!";
    $("p", ok).textContent = line || "Thanks. I'll get back to you soon.";
    ok.hidden = false; form.classList.add("is-sent");
    $("#form-again").focus({ preventScroll: true });
  }
  $("#form-again").addEventListener("click", () => { form.reset(); ok.hidden = true; form.classList.remove("is-sent"); $('input[name="name"]', form).focus(); });
})();
