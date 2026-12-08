# Sahana frontend: dark theme

## Install
1. Commit or back up your current work first.
2. Delete your `frontend/src` folder completely (old pages and App.tsx are gone in this version).
3. Copy this zip's `frontend/` over yours. Keep your own `frontend/.env`.
4. In `frontend/`:  npm install    (adds clsx and tailwind-merge, drops the "cn" package)
5. npm run dev

## What changed
- Dark "monsoon night" theme everywhere: src/index.css holds every colour.
- Status colours (priority, river levels) retuned for dark: src/lib/labels.ts.
- Map uses CARTO dark tiles (OpenStreetMap data, no key needed for a demo).
- Motion: hero intro, drifting water line, 117 ripple, count-up numbers, gauge bars
  filling in, live dot, new cases sliding into the queue. All off with reduced motion.
- lib/utils.ts: cn() now uses clsx + tailwind-merge (standard shadcn), so a page's
  classes reliably override a button's defaults.
- Hafeel's changes (follow-up question on Track, surge simulator, leaflet deps) kept.
