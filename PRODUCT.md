# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primarily a personal showcase: Angel, friends, and people Angel shares the link with. It doubles as an experiment space for web, 3D, and data work rather than a page tuned for recruiter screening.

## Product Purpose

angelnivar.com presents Angel Nivar as a data scientist who ships software: education (BS Data Science), projects, goals, a resume, a contact form, and a live view of an automated trading experiment. Success means the site feels like Angel's own work and gives the projects and experiments a home.

## Positioning

Data-leaning, with software built around it. The data and ML projects (recommendation systems, computer vision, housing-price analysis) are the substance; the site itself (3D globe navigation, live trading feed) shows the engineering side.

## Operating Context

- Single-page React app with client-side routes: `/` (realistic 3D Earth with section markers), `/about`, `/projects`, `/goals`, `/resume`, `/contact`, `/trading`.
- Scrolling is disabled on `/` so the Earth stays the static entry point. Every page shares the orbit navigation: a brass wheel at the left edge whose rings lead to pages and their sections.
- `/trading` reads a live Firestore feed from an automated trading agent built on a separate branch (`robinhood_mcp`).

## Capabilities and Constraints

- Stack: React 19, Vite, Tailwind v4 (`@theme` in `src/index.css`), React Three Fiber / drei, Zustand, Firebase.
- Must preserve: a 3D Earth as the home route's entry point (realistic since December 2026, replacing the cartoon globe), the gold-on-space token palette, the real-sky constellation background, and the Trading page as a live data view.
- Direction (confirmed 2026-12-06): realism and minimalism. Real imagery and real astronomy over decoration; the interface stays minimal.
- The Trading page must keep the "Automated experiment. Not investment advice." disclaimer.
- Reduced-motion handling exists for the globe, the sky and the navigation, and must keep working.

## Brand Commitments

- Name: Angel Nivar.
- Voice: first-person and casual ("I built…", "the coolest part was…") across project write-ups. Keep it.
- Palette commitment: gold on deep space, as defined in `src/index.css`.

## Evidence on Hand

- Real imagery with credits: NASA SVS star maps, NASA Blue Marble and Black Marble Earth, Stellarium constellation art by Johan Meuris (Free Art License), Hevelius 1690 plates (public domain). Sources live in `public/sky/CREDITS.md` and `public/earth/CREDITS.md`.
- Project media: `public/assets/*.mp4` with posters for What's Da Moov and Video Surveillance; other projects use the placeholder `/images/wip.png`.
- Resume PDF expected at `public/resume.pdf`.
- Several project links are still placeholders (`github.com/yourusername/...`, `yourdomain.com/...`). Do not invent replacements; they need real URLs from Angel.
- No testimonials, metrics, or employer claims exist. Do not fabricate any.

## Product Principles

1. The work leads: projects and experiments are the content, chrome stays secondary.
2. Personal over corporate: the casual first-person voice is a feature, not a draft.
3. Show, don't claim: live data and real media beat adjectives.
4. Experiments are welcome, but every one must still work on a phone and with reduced motion.
