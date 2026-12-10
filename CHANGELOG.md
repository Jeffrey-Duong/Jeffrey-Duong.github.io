# Changelog

## Float plane and confirmations (December 9, 2026)
- **Float plane project filled in** from the APSC 171 team video (2022, team of six, "Surrey Jack Airlines" passenger float jet). My part: the floats and landing gear (stepped float hull, retractable bow and main wheels, pivoting water rudder, scissor-style strut frame). New: a silent 40-second loop of my section of the video (`assets/videos/float-plane-floats.mp4`, cropped to the render, no audio or captions), the full-assembly still, a "My float / Full assembly" slider, and project panels can now show a looping video (`"video"` in `projects.json`).
- **Kal Tire confirmed** the site-visit photos, clips and team names are OK to show publicly.
- **Confirmed wording:** "extendable floats" stays, and the course is listed as "APSC 171 team project".

## LinkedIn sync and RoboSub result fix (December 10, 2026)
- **RoboSub result corrected** from the official RoboSub 2025 score sheet: UBC Okanagan placed **2nd in Canada and 11th of 58 teams** (was "3rd in Canada, 15th internationally"). Updated on Home, the AUV project, the resume page and the resume PDF.
- AUV project: now lists the thruster mounts, marker dropper and battery pod as Jeffrey's parts; skills add FEA and 3D printing; the technical design report ranked 4th of 58.
- About page skills synced with LinkedIn: risk & hazard analysis, 3D printing, welding & fabrication, C++ / Raspberry Pi, HMI design, PID control, AVEVA PI System, SQL / SAP, plus a certifications line (AVEVA PI Vision Basics and Expert, DELF B2, lifesaving).
- INVISTA project skills: PI System, Power BI, SQL, risk assessment (so the skill filters find it).
- Resume PDF: new header line with the portfolio and LinkedIn, AUV bullets updated, AVEVA PI Vision: Basics & Expert added. Still one page, still no phone number.

## Coming soon cards (December 9, 2026)
- Capstone placeholders that showed developer notes ("PLACEHOLDER · replace ...") are now clean "Coming soon" cards with expected dates: design evolution stages, sketch vs prototype, CAD turntable, FEA results and the test video.
- The real markup for each is kept in an HTML comment right under its card, ready to switch back when the media exists.
- AUV project: "Pool-test video, coming soon" card (`soon` field in projects.json).
- Removed the fake FEA, turntable and video-poster images.

## Music goes live (December 9, 2026)
- Latest release (3AM), top track (TEXT2STAY, 17,124 streams), 73 followers, and a playlist visitors can add to.
- The Spotify Worker is deployed and connected. It uses Spotify's renamed `/playlists/{id}/items` endpoints (February 2026 change).
- New "On my headphones" card: what I'm playing right now, or what I played last and when, plus the few songs before it. Refreshes every minute.
- "Add to the playlist" is now "Add a song to my playlist". Stat numbers fit on phones.

## Tank: rounded corners and pick-up (December 9, 2026)
- The tank now follows each card's corner radius, curving around corners instead of cutting across them.
- You can grab the tank and drag it anywhere. It complains while held ("Ahh!", "Put me down!") and swings with your motion; let go and it opens its parachute ("Wheee!"), steers toward the nearest card below and lands on its flat top.

## Cleanup pass (December 9, 2026)

A full audit of every page at desktop and phone sizes, in light, dark and Under the sea mode, followed by fixes and finishing details.
Before and after this pass there were **no JavaScript errors** on any page.

### Fixed
- **Photos not loading on phones (About page).** In the "Off the clock" wall, several photos never loaded on mobile and showed up as empty caption cards. Every image now has its real `width`/`height`, so the browser reserves the space and loads it properly. This also stops the page from jumping around while photos load on every page (64 images).
- **Colour contrast.** White text on the sage green was 3.17:1, below the 4.5:1 accessibility minimum. Filled buttons, active filters, the current nav item and tags now use the deeper sage (`--fill`, 4.96:1). Dark mode and Under the sea mode use dark text on their lighter accents.
- **Heading order** (screen readers and search engines): footer headings, Projects, Resume, Solver and the capstone option cards no longer skip levels.
- **Placeholder code on Home.** The "Mechatronics & code" band showed made-up Arduino code. It now shows the real core of the MATLAB solver (inclined supports, solve, reactions), and the SuperComposter side shows a photo of the Lego prototype until a real code snippet is added.
- **Home capstone card** used a placeholder image; it now shows the real site-visit photo.
- **Solver output** no longer prints `-0.0000` in the MATLAB-style console.
- **Wording:** "PowerBI / PowerApps" → "Power BI / Power Apps"; the Resume page no longer says "Resume" twice; outdated "Stage 3/6" notes in comments updated.
- Removed two unused placeholder images; two real SuperComposter Lego photos that weren't shown anywhere now appear in its project gallery.

### Added
- **"Save as a PDF portfolio"** on the Projects page: printing produces a cover page with an index, then one project per page with photos, role, Problem / What I did / Results, skills and a link back. (Some hiring managers prefer a PDF they can attach to the resume.)
- **Print-friendly resume page** (every role expanded, no buttons or chips) and cleaner printing on every page (no nav, footer, tank or sea creatures; web links printed in full).
- **"At a glance" row** at the top of every project panel: my role, tools, key result, when. Reviewers often give a project 30 to 60 seconds.
- **"Playful extras" switch** in the footer: turns off the tank and bubble cursor site-wide (remembered), for anyone who just wants the content.
- **Share previews:** an `og-card.jpg` (1200×630) and Open Graph / Twitter tags on every page, so links pasted into LinkedIn, iMessage, Slack or Discord show a proper card. Also canonical URLs and light/dark `theme-color`.
- **Structured data** (schema.org `Person`) on Home: name, UBC, skills and profile links, for search engines.
- **404 page** ("This page sank"), `robots.txt` and `sitemap.xml`.
- **"Updated December 2026"** in the footer (`CONFIG.updated` in `script.js`).

### Documentation
- README "Where to edit things" rewritten for the finished site (every data file and config block), image-swapping notes, and the remaining placeholders.

### Still needs you
- Music: top track, latest release, followers/streams, playlist ID (`music.js`, `assets/data/music-stats.json`).
- Formspree endpoint(s), Firebase config, and optionally the Spotify Worker (see README).
- A real SuperComposter code snippet (optional).
- Confirmation: MATLAB source OK to be public.
- AUV pool-test video (coming).
- If you swap a photo for one with a different shape, update its `width`/`height` in the HTML (or remove them).

## Earlier

- Stage 1: shared design, navigation, Home, About.
- Stage 2: Capstone Project Entry and Reflection.
- Stage 3: Projects, Resume, Contact.
- Stage 4: interactive FEM solver; playground built into the site (dropper mission in Under the sea mode, parachuting tank in normal mode).
- Stage 5: Music page and the Spotify Worker.
- Stage 6: live features (presence, visit counter, live cursors, guestbook) with Firebase security rules.
