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

- Single-page React app with client-side routes: `/` (3D globe navigation), `/about`, `/projects`, `/goals`, `/resume`, `/contact`, `/trading`.
- Scrolling is disabled on `/` so the globe stays the static entry point; inner pages use a hamburger dropdown nav.
- `/trading` reads a live Firestore feed from an automated trading agent built on a separate branch (`robinhood_mcp`).

## Capabilities and Constraints

- Stack: React 19, Vite, Tailwind v4 (`@theme` in `src/index.css`), React Three Fiber / drei, Zustand, Firebase.
- Must preserve: the 3D globe navigation on the home route, the gold-on-space token palette, and the Trading page as a live data view.
- The Trading page must keep the "Automated experiment. Not investment advice." disclaimer.
- Reduced-motion handling exists for the globe and must keep working.

## Brand Commitments

- Name: Angel Nivar.
- Voice: first-person and casual ("I built…", "the coolest part was…") across project write-ups. Keep it.
- Palette commitment: gold on deep space, as defined in `src/index.css`.

## Evidence on Hand

- Project media: `public/assets/*.mp4` with posters for What's Da Moov and Video Surveillance; other projects use the placeholder `/images/wip.png`.
- Resume PDF expected at `public/resume.pdf`.
- Several project links are still placeholders (`github.com/yourusername/...`, `yourdomain.com/...`). Do not invent replacements; they need real URLs from Angel.
- No testimonials, metrics, or employer claims exist. Do not fabricate any.

## Product Principles

1. The work leads: projects and experiments are the content, chrome stays secondary.
2. Personal over corporate: the casual first-person voice is a feature, not a draft.
3. Show, don't claim: live data and real media beat adjectives.
4. Experiments are welcome, but every one must still work on a phone and with reduced motion.
