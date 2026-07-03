# Fernweh — Campervan Rental Concept

A premium, interactive concept for a campervan rental brand: a homepage, three van detail pages,
and a four-step booking flow, sharing one design system (the "field manual / night route"
direction).

No build step, no framework, no dependencies — plain HTML, CSS and JS. Fonts are self-hosted
`.woff2` files, so the site works fully offline and needs no external requests at runtime.

## Structure

```
index.html                  Homepage
fleet-atlas.html             Van detail page — The Atlas (4x4 flagship, off-grid solar)
fleet-scout.html             Van detail page — The Scout (compact, narrow-lane)
fleet-longhaul.html          Van detail page — The Longhaul (4-berth family build)
booking.html                 4-step booking flow with live pricing sidebar; reads ?van= (see below)

assets/
  css/
    base.css                 Shared tokens, reset, nav/footer shell, buttons, calendar, van cards
    home.css                 Homepage-only styles (hero, gauges, routes, logbook)
    fleet-detail.css          Shared by all 3 van pages (blueprint, floor plan, spec table, sticky bar)
    booking.css               Booking flow-only styles (progress rail, steps, sidebar, confirmation)
  js/
    base.js                   Shared helpers: reveal-on-scroll, van icon canvas, date-range calendar
    home.js                   Hero contour animation, count-up stats
    fleet-detail.js           Blueprint canvas (per-van silhouette), calendar, add-ons, sticky bar
    booking.js                Step state machine, validation, pricing, confirmation
  fonts/                     Oswald, IBM Plex Sans, IBM Plex Mono (self-hosted .woff2)
  favicon.svg
robots.txt                   Disallows indexing of booking.html (checkout pages shouldn't be indexed)
```

## How the 3 van pages share one script

`fleet-atlas.html` / `fleet-scout.html` / `fleet-longhaul.html` all load the same
`fleet-detail.css` / `fleet-detail.js`. Each page's `<body>` carries the van's identity and rate:

```html
<body data-van="scout" data-base-price="6400">
```

`fleet-detail.js` reads those two attributes to pick the right elevation-drawing silhouette
(`ELEVATIONS` map) and nightly rate — the floor-plan diagram itself is plain HTML/CSS per page
(`.fp-diagram.plan-atlas` / `.plan-scout` / `.plan-longhaul` in `fleet-detail.css`), since each
van's layout is genuinely different content, not just a data swap.

`booking.html` is similarly generic: it reads `?van=scout|longhaul|atlas` from the URL
(defaulting to `atlas` if missing or unrecognized) and looks up the name, subtitle, icon, and
nightly rate from a small `VAN_CONFIGS` table in `booking.js`. Each fleet page's "Continue to
booking" link passes its own van, e.g. `booking.html?van=scout`.

## Running locally

Because the pages use relative paths only (no absolute `/` roots, no fetch calls), you can just
open `index.html` directly in a browser, or serve the folder with any static server:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploying

This is a static site — any static host works with zero configuration. Point the host at the
repository root (no build command, no output directory needed).

- **Netlify**: drag-and-drop the folder in the dashboard, or connect the repo with build command
  left blank and publish directory set to `/`.
- **Vercel**: `vercel --prod` from this folder, or import the repo with framework preset "Other".
- **GitHub Pages**: Settings → Pages → deploy from the `main` branch, root folder.
- **Cloudflare Pages**: connect the repo, no build command, output directory `/`.

## Known limitations (by design, given the current scope)

- The availability calendar and pricing are client-side demo data (hardcoded booked dates,
  hardcoded nightly rates per van) — wiring to a real backend/inventory system is the next step.
- The three van pages currently share one demo "booked dates" calendar; a real backend would
  give each van its own inventory.
- `booking.html` doesn't process real payments; the "Confirm & pay" step only simulates success.
