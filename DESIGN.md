---
name: Angel Nivar
description: Gold instruments over deep space; a personal portfolio for data and software work.
colors:
  gold: "#d4af37"
  gold-deep: "#a98c37"
  cream: "#fff8e1"
  emerald: "#00e676"
  coral: "#ff6b6b"
  github: "#2464eb"
  linkedin: "#0077b5"
  ink: "#d4d4d4"
  silver: "#c0c0c0"
  muted: "#a0a0a0"
  faint: "#8a8a8a"
  line: "#333333"
  rule: "#222222"
  space: "#000000"
  night: "#0b1026"
  surface: "#1b1b1b"
  surface-deep: "#0c0c0c"
  panel: "#111111"
  brass: "#c39b48"
typography:
  display:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "4.5rem"
    fontWeight: 700
    lineHeight: normal
  headline:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: normal
  title:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "1.6rem"
    fontWeight: 700
    lineHeight: normal
  title-panel:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "1.1rem"
    fontWeight: 700
    lineHeight: normal
  body-lead:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "1.2rem"
    fontWeight: 400
    lineHeight: 1.8
  body:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  numeral:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: normal
  label:
    fontFamily: "Roboto Mono, monospace"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: normal
    letterSpacing: "0.05em"
rounded:
  hairline: "2px"
  sm: "5px"
  md: "10px"
  lg: "15px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  section: "80px"
components:
  button-primary:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.space}"
    typography: "{typography.title-panel}"
    rounded: "{rounded.sm}"
    padding: "16px 32px"
  button-primary-hover:
    backgroundColor: "{colors.gold-deep}"
    textColor: "{colors.space}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.gold}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  button-outline-hover:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.space}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "16px 24px"
  button-secondary-hover:
    backgroundColor: "{colors.line}"
    textColor: "{colors.ink}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "16px"
    textColor: "#ffffff"
    padding: "12px 15px"
  chip-tech:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
  chip-status-online:
    backgroundColor: "transparent"
    textColor: "{colors.emerald}"
    rounded: "{rounded.full}"
    padding: "0.3rem 12px"
  chip-status-offline:
    backgroundColor: "transparent"
    textColor: "{colors.coral}"
    rounded: "{rounded.full}"
    padding: "0.3rem 12px"
  card-project:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "24px"
  panel-flat:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.md}"
    padding: "48px"
  panel-data:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.md}"
    padding: "20px 24px"
---

# Design System: Angel Nivar

## Overview

**Creative North Star: "The Gilded Observatory"**

The night sky seen through brass instruments. Gold is the instrument, space is the subject. Every surface is a dark field, and gold appears where a hand-made instrument would: the rim of a panel, the title engraved on it, the knob you turn. The content (projects, data, the live trading feed) sits inside those instruments like the stars sit inside the eyepiece. The direction is realism and minimalism. Real imagery does the atmospheric work: NASA's star map and Blue Marble Earth, Hevelius's engravings, the actual sky and sunlight for the visitor's time and place. The interface around it is reduced to what an instrument needs, so decoration added on top of the imagery (glass cards, glows, floating titles, per-link colours) has been retired.

Density is moderate and calm. Pages are single centered columns with generous vertical air, a gold headline at the top, and dark translucent panels carrying the content. Type is entirely monospace, which keeps the instrument-readout feel and makes numbers align without effort. Motion comes from the real world (the sky's orientation, the Earth's turn, the sun's terminator) and from one authored moment per interaction; nothing loops for decoration.

The backdrop is a site-wide 3D celestial sphere: NASA SVS star imagery, d3-celestial stick figures and Stellarium constellation art in faint gold, with Johannes Hevelius's 1690 engravings for Orion, Ursa Major, Cygnus, Scorpius and Leo. It is oriented to the visitor's real sky for their time and an approximate location, with gentle pointer and scroll parallax. Pages sit on a 50% black scrim over it. It is the subject the instruments look at, so it stays dim and never competes with content.

**Key Characteristics:**
- Gold on near-black; gold is an accent and an edge, never a fill for large areas.
- One typeface family (Roboto Mono) for every role.
- Real imagery for atmosphere; flat dark surfaces with a gold hairline for content.
- Two signal colors (emerald, coral) reserved for state and data direction.
- Gently rounded corners (5px controls, 10px containers).
- Decelerating motion; nothing bounces or loops for decoration.

## Colors

A single warm metallic accent family on a cold, near-black field, with a green/red signal pair for data.

### Primary
- **Observatory Gold** (gold): The instrument color. Section and page headlines, card titles, primary button fill, outline-button stroke, panel hairline borders (at 10-50% opacity), the current page in the orbit navigation, globe markers, and the inline link color.
- **Tarnished Brass** (gold-deep): The pressed or hovered state of gold fills (primary button hover).
- **Parchment Cream** (cream): Warm near-white for labels drawn in the 3D scene (globe marker labels and orbit navigation labels). Reserve it for text that sits directly over imagery or 3D.

### Secondary
- **Signal Emerald** (emerald): Positive values, gains, buy side, "Agent online", and the hover tint for the Goals, Resume and Trading menu items.
- **Signal Coral** (coral): Negative values, losses, sell side, "Agent offline", and the hover tint for the Contact menu item.

### Tertiary
- **Borrowed GitHub Blue** (github) and **Borrowed LinkedIn Blue** (linkedin): Used only as the hover tint on the outbound GitHub and LinkedIn menu links. They identify the destination, not the brand of this site.

### Neutral
- **Moonlit Ink** (ink): Default body text color, set on `body`. Paragraphs, table cells, tech-chip text, secondary button text and stroke.
- **Sextant Silver** (silver): Subtitle and lead-in lines under headlines (Hero subtitle, About section intros).
- **Dusk Gray** (muted): Secondary text: placeholders, footer copyright, "Technologies used" lines, modal hint text. Meets 4.5:1 on every surface in the system.
- **Faint Star Gray** (faint): Tertiary text inside data panels: stat labels, table headers, empty states, run timestamps, the trading disclaimer. Still meets 4.5:1 on surface and panel.
- **Graphite Hairline** (line): Neutral borders on data panels and the About skills panel; hover fill for the secondary button; scrollbar thumb.
- **Ledger Rule** (rule): Table row dividers and list separators inside data panels.
- **Void Black** (space): Page background and the text color on gold fills.
- **Observatory Night** (night): The home globe scene's full-bleed background and its page-departure fade.
- **Instrument Case** (surface): The main raised surface: cards, menus, the hero and contact panels (usually at 80-95% opacity), skill tiles.
- **Vault Black** (surface-deep): Section background for About, Goals, Resume, Contact and Trading.
- **Chart Table** (panel): Data panel fill on Trading, the About skills panel, the image lightbox.

### Named Rules

**The Instrument Rule.** Gold marks edges, titles and the one primary action. If gold covers more than a thin border, a headline, or a single button on a screen, it has stopped being an instrument and become wallpaper.

**The Signal Pair Rule.** Emerald and coral mean up/down, on/off, buy/sell. Don't use them for decoration or category color; their meaning depends on scarcity.

**The Legible Dark Rule.** Secondary and placeholder text uses `muted` or `faint`, which both clear 4.5:1 on the dark surfaces. Don't reach for an ad hoc gray.

## Typography

**Display Font:** Roboto Mono (with monospace)
**Body Font:** Roboto Mono (with monospace)
**Label/Mono Font:** Roboto Mono (with monospace)

**Character:** One monospace family across all roles reads as an instrument readout: precise, technical, a little engraved. Hierarchy comes from size, weight (400 and 700 only are loaded) and gold versus ink, not from a second face.

### Hierarchy
- **Display** (700, 3.5rem; 2.25rem under 768px; normal line height): The name on the globe page. Solid gold, no shadow, no animation.
- **Headline** (700, 3rem; 2.5rem under 768px): One per page, centered, gold. Trading uses 2.5rem at all sizes.
- **Title** (700, 1.6rem): Project card and education card titles, gold. Project card titles carry a short gold underline bar (40px by 3px) below.
- **Title, panel** (700, 1.1rem): Titles inside data panels and the primary button label.
- **Body, lead** (400, 1.2rem, 1.8 line height): About and Resume prose; keep to the 800px reading column (roughly 60-70 characters).
- **Body** (400, 1rem, 1.6 line height): Card descriptions, form fields, general copy.
- **Numeral** (400, 1.5rem): Stat values on the Trading page, colored by sign.
- **Label** (400, 0.8rem, 0.05em tracking, uppercase): Stat labels in data panels only, in `faint`.

### Named Rules

**The Single Typeface Rule.** Everything is Roboto Mono. Don't introduce a sans or serif, and don't use the default sans stack on controls.

**The Quiet Tracking Rule.** Letter-spacing is reserved for the tiny uppercase label (0.05em). Body and headline text keep default tracking.

## Layout

Every inner page is a full-viewport section (`min-height: 100vh`) with 80px vertical padding (100px top where the fixed nav needs clearance) and 20px side padding, containing one centered column. Column widths are fixed steps: 800px for prose and forms, 900px for the resume viewer and project dialog, 1100px for Trading, 1200px for About and Projects.

Grids are fluid auto-fill: project cards at a 350px minimum with 30px gaps, trading stats at 180px minimum with 16px gaps, the About split at two equal columns from 768px up with a 48px gap. There is one breakpoint, 768px; below it headlines step down, grids collapse to one column, and panel padding shrinks (48px to 32px).

The home route is different: a fixed, non-scrolling full-screen realistic Earth over the sky, the name at the top, one faint instruction line and the tagline near the bottom, and a one-line sky credit. Navigation on every page is the orbit navigation: a small brass wheel fixed at the left edge, vertically centred.

Spacing rhythm in use: 8, 12, 16, 24, 32, 48px, then the 80px section pad. Headline to content is 32-48px; stacked panels sit 32px apart.

## Elevation & Depth

Real depth comes from the 3D scenes: the celestial sphere, the lit Earth and the brass orbit wheel, which use physically based light and reflections. Interface depth is minimal: a flat dark surface and a hairline separate content from the sky.

### Shadow Vocabulary
None. Interface elements carry no box shadows; separation comes from the surface and a hairline. Text shadow appears only on orbit-navigation labels, as a tight dark edge that keeps them legible over the 3D scene, never as a glow.

### Named Rules

**The Real Light Rule.** Light, shadow and reflection belong to things that exist in 3D (the Earth, the sky, the brass instrument). Flat interface elements get a surface and a hairline, not glows, halos or decorative blur. The one sanctioned glow is the light behind the orbit navigation's half-wheel: warm light from beyond the screen edge with faint rays, still under reduced motion, which the brass catches as rim light.

## Shapes

Corners are gently curved, in two main steps: 5px for controls (buttons, inputs, menus, status banners) and 10px for containers (cards, data panels, dialogs, image tiles). The status pill is fully round. Borders are 1px hairlines, gold at 10-50% opacity on anything that floats and `line` graphite on data panels; dividers inside cards are white at 10% or `rule`.

**The Two Radii Rule.** Controls take 5px, containers take 10px. A new radius needs a reason the existing ones can't cover.

## Components

### Buttons
Engraved brass plates: solid gold for the one action that matters, outlines for everything else.
- **Shape:** Gently curved (5px).
- **Primary:** Gold fill, Void Black text, bold, 16px by 32px padding (Send Message, Download Resume).
- **Hover / Active:** Fill shifts to Tarnished Brass over 200ms; nothing moves. Disabled drops to a dim brass fill with a not-allowed cursor. Keyboard focus shows a gold outline.
- **Outline (gold):** Transparent with a 1px gold stroke and gold bold text, 8px by 12px. On hover and keyboard focus it fills gold with black text (project Live Demo / GitHub links).
- **Secondary (ink):** Transparent with a 1px ink stroke and ink text, 16px by 24px; hover fills with `line` (Save Draft, Clear Form). A compact variant runs 4px by 8px at 0.8rem.

### Chips
- **Tech chip:** Transparent with a `line` hairline, ink text, 5px radius, 4px by 10px. Static, never interactive; overflow collapses into a "+N more" chip.
- **Status pill:** Fully round, 1px stroke and text in emerald ("Agent online") or coral ("Agent offline"), transparent fill, 0.85rem.

### Cards / Containers
- **Corner Style:** 10px.
- **Project card:** Surface fill, 15% gold hairline, no shadow; media on top at 220px tall, 24px body padding, links pinned to the bottom above a `line` divider. Hover strengthens the border to 40% gold over 200ms; nothing lifts or zooms.
- **Flat panel:** Panel fill at 85-90%, 20-30% gold hairline, no blur or shadow, 48px padding (32px on mobile). Contact form, resume viewer, education card.
- **Data panel:** Panel fill, 1px `line` border, 10px radius, 20px by 24px padding, no shadow. Title in gold title-panel style.

### Inputs / Fields
- **Style:** Surface fill, 1px `line` border, ink text, 16px padding, 5px radius, 1rem. Labels sit above in bold ink at 1.1rem with an 8px gap. Placeholders use `muted`.
- **Focus:** The border turns gold with a 1px gold ring.
- **Error / Success:** Full-width banners above the form (5px radius, 16px padding): coral or emerald text on the same colour at 10% with a 50% hairline; success is `role="status"`, error `role="alert"`.

### Navigation
- **Orbit navigation (signature):** Closed, it is a plain gold three-line icon (44px target) at the left edge, vertically centred; under 768px it sits at top centre. Hovering (after a short dwell) or clicking opens a brass half-wheel whose hub, Home, is cut in half by the screen edge; the visible half carries the eight pages on its spokes. Choosing a page turns its spoke to the middle and a larger outer arc fans out with that page's sections. On phones the wheel hangs down from the top edge, and the first tap on a page previews its sections. Labels are plain light text with gold for the current page; the links underneath are real, keyboard-reachable elements.
- **Globe markers:** On the home Earth, sections are small gold dots with short labels; they are buttons, and they fade out on the far side of the globe.

### Trading Readout (signature)
The live trading view is the system's clearest instrument. A grid of stat tiles (data panels with an uppercase faint label over a 1.5rem numeral colored by sign), followed by stacked panels for the equity sparkline, positions table, trades table and run log. Tables are 0.9rem, right-aligned except the first column, with faint normal-weight headers and `rule` row dividers; they scroll horizontally rather than wrap. The sparkline is a single 2px stroke in emerald or coral by overall direction. The disclaimer sits centered below in faint 0.85rem.

## Do's and Don'ts

### Do:
- **Do** keep gold to edges, titles and the single primary action (The Instrument Rule).
- **Do** use the `ease-out-quart` token (cubic-bezier(0.25, 1, 0.5, 1)) for interactive transitions, 200-300ms for controls and 500ms for media.
- **Do** use `muted` for placeholders and secondary text and `faint` for labels inside data panels; both meet 4.5:1 contrast on the dark surfaces.
- **Do** reserve emerald and coral for state and sign (The Signal Pair Rule).
- **Do** let real imagery carry the atmosphere, and keep interface elements flat: a dark surface and a hairline (The Real Light Rule).
- **Do** keep every new color and radius inside the `@theme` tokens in `src/index.css`, extending the theme when something is missing.
- **Do** keep the constellation sky dim and behind content; it is the subject, not a layer that competes with panels.
- **Do** credit every piece of real imagery where it appears (NASA, Stellarium/Johan Meuris, Hevelius via Wikimedia Commons).

### Don't:
- **Don't** use gradient text; headlines are solid gold.
- **Don't** add letter-spacing to body or headline text; only the 0.8rem uppercase label is tracked.
- **Don't** use bounce or elastic easing, or overshooting springs; motion decelerates and settles.
- **Don't** use ad hoc grays for secondary or placeholder text.
- **Don't** introduce a second typeface or fall back to the default sans on controls.
- **Don't** use gold as a large background fill.
- **Don't** add glass cards, glows, box shadows, decorative text shadows or looping decorative animation; they are the retired look.
- **Don't** give links or controls their own colours; gold marks the current or primary item and everything else stays neutral.
