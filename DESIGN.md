---
name: Angel Nivar
description: Gold instruments over deep space; a personal portfolio for data and software work.
colors:
  gold: "#d4af37"
  gold-bright: "#ffd700"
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
  space-deep: "#050510"
  night: "#0b1026"
  surface: "#1b1b1b"
  surface-deep: "#0c0c0c"
  panel: "#111111"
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
  button-menu:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.gold}"
    rounded: "{rounded.sm}"
    padding: "10px 15px"
  input-field:
    backgroundColor: "rgba(61, 61, 61, 0.8)"
    textColor: "#f0f0f0"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "16px"
  dropdown-menu:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    width: "150px"
  dropdown-item:
    backgroundColor: "transparent"
    textColor: "#ffffff"
    padding: "12px 15px"
  chip-tech:
    backgroundColor: "rgba(212, 175, 55, 0.1)"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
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
  panel-glass:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "48px"
  panel-data:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.md}"
    padding: "20px 24px"
---

# Design System: Angel Nivar

## Overview

**Creative North Star: "The Gilded Observatory"**

The night sky seen through brass instruments. Gold is the instrument, space is the subject. Every surface is a dark field, and gold appears where a hand-made instrument would: the rim of a panel, the title engraved on it, the knob you turn. The content (projects, data, the live trading feed) sits inside those instruments like the stars sit inside the eyepiece. The direction is realism and minimalism. Real imagery does the atmospheric work: NASA's star map and Blue Marble Earth, Hevelius's engravings, the actual sky and sunlight for the visitor's time and place. The interface around it is reduced to what an instrument needs, so decoration added on top of the imagery (glass cards, glows, floating titles, per-link colours) is being retired page by page.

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
- **Lens Flare Gold** (gold-bright): Brief highlights only: the institution name on the education card. Never body text, never a fill.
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
- **Deep Space** (space-deep): Bottom stop of the star-field background gradient (from space to space-deep).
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

Real depth comes from the 3D scenes: the celestial sphere, the lit Earth and the brass orbit wheel, which use physically based light and reflections. Interface depth is minimal: a flat dark surface and a hairline separate content from the sky. The shadows and blur below are the incumbent vocabulary; new work does not add to it, and glows and decorative blur are being removed as pages are revisited.

### Shadow Vocabulary
- **Floating panel** (`box-shadow: 0 10px 30px rgba(0,0,0,0.3)`): Contact panel, resume viewer, project dialog.
- **Card at rest** (`box-shadow: 0 10px 20px rgba(0,0,0,0.3)`): Project cards.
- **Card lifted, gold** (`box-shadow: 0 15px 30px rgba(212,175,55,0.2)`): Project card hover, paired with a 10px upward lift and a stronger gold border.

### Named Rules

**The Real Light Rule.** Light, shadow and reflection belong to things that exist in 3D (the Earth, the sky, the brass instrument). Flat interface elements get a surface and a hairline, not glows, halos or decorative blur.

## Shapes

Corners are gently curved, in two main steps: 5px for controls (buttons, inputs, menus, status banners) and 10px for containers (cards, data panels, dialogs, image tiles). The large glass contact panel and the tech chips use 15px; the status pill is fully round. Borders are 1px hairlines, gold at 10-50% opacity on anything that floats and `line` graphite on data panels; dividers inside cards are white at 10% or `rule`. The education card is the only element with a 2px solid gold border.

**The Two Radii Rule.** Controls take 5px, containers take 10px. A new radius needs a reason the existing ones can't cover.

## Components

### Buttons
Engraved brass plates: solid gold for the one action that matters, outlines for everything else.
- **Shape:** Gently curved (5px).
- **Primary:** Gold fill, Void Black text, bold, 16px by 32px padding (Send Message, Download Resume).
- **Hover / Active:** Fill shifts to Tarnished Brass and the button lifts 3px; on press it settles 1px below rest. Disabled drops to a dim brass fill with a not-allowed cursor and no lift.
- **Outline (gold):** Transparent with a 1px gold stroke and gold bold text, 8px by 12px. On hover and keyboard focus it fills gold with black text (project Live Demo / GitHub links).
- **Secondary (ink):** Transparent with a 1px ink stroke and ink text, 16px by 24px; hover fills with `line` (Save Draft, Clear Form). A compact variant runs 4px by 8px at 0.8rem.
- **Menu trigger:** Surface at 80% with blur, gold text and a 50% gold hairline, 10px by 15px, with a caret that rotates 180 degrees when open.

### Chips
- **Tech chip:** Gold at 10% fill, gold at 20% hairline, ink text, 15px radius, 4px by 10px. Static, never interactive; overflow collapses into a "+N more" chip.
- **Status pill:** Fully round, 1px stroke and text in emerald ("Agent online") or coral ("Agent offline"), transparent fill, 0.85rem.

### Cards / Containers
- **Corner Style:** 10px (15px for the contact glass panel).
- **Project card:** Surface fill, 10% gold hairline, card-at-rest shadow; media on top at 220px tall with a bottom-fade scrim, 24px body padding, links pinned to the bottom above a 10% white divider. Hover lifts 10px, strengthens the border to 30% gold, adds the gold shadow and zooms the media to 105%.
- **Glass panel:** Surface at 80% with 10px blur and the floating-panel shadow, 48px padding (32px on mobile).
- **Data panel:** Panel fill, 1px `line` border, 10px radius, 20px by 24px padding, no shadow. Title in gold title-panel style.

### Inputs / Fields
- **Style:** Borderless, translucent graphite fill, light text, 16px padding, 5px radius, 1rem. Labels sit above in bold ink at 1.1rem with an 8px gap. Placeholders use `muted`.
- **Focus:** A 2px gold ring drawn as a box shadow; no outline, no border shift.
- **Error / Success:** Full-width banners above the form (5px radius, 16px padding, bold white text) in translucent red or green. These use ad hoc colors today, not the signal pair.

### Navigation
- **Orbit navigation (signature):** A small brass wheel (hub, ring, eight spokes, eight orbs) fixed at the left edge, vertically centred, on every page and screen size. At rest it turns very slowly like a clock mechanism and stays still under reduced motion. Opening it expands the wheel into a large tilted orbit: the hub is Home and ring 1 holds About, Projects, Goals, Resume, Contact, Trading, GitHub and LinkedIn. Raising a page orb brings up a deeper ring 2 with that page's sections. Labels are plain text in the theme's light tokens with gold for the current page; the links underneath are real, keyboard-reachable elements.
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
- **Do** keep every new color, radius and shadow inside the `@theme` tokens in `src/index.css`, extending the theme when something is missing.
- **Do** keep the constellation sky dim and behind content; it is the subject, not a layer that competes with panels.
- **Do** credit every piece of real imagery where it appears (NASA, Stellarium/Johan Meuris, Hevelius via Wikimedia Commons).

### Don't:
- **Don't** use gradient text; headlines are solid gold.
- **Don't** add letter-spacing to body or headline text; only the 0.8rem uppercase label is tracked.
- **Don't** use bounce or elastic easing, or overshooting springs; motion decelerates and settles.
- **Don't** use ad hoc grays for secondary or placeholder text.
- **Don't** introduce a second typeface or fall back to the default sans on controls.
- **Don't** use gold as a large background fill.
- **Don't** add glass cards, glows, text shadows or looping decorative animation; they are the old look being retired.
- **Don't** give links or controls their own colours; gold marks the current or primary item and everything else stays neutral.
