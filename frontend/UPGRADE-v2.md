# Sahana frontend v2: public site + coordinator console

## Install
1. Back up your current `frontend/` folder (or commit it first).
2. Delete these old files in your copy (they moved or were replaced):
   - src/App.tsx
   - src/pages/CommandPage.tsx, FloodLevelsPage.tsx, ImportPage.tsx, RequestHelpPage.tsx, StatsPage.tsx, TrackPage.tsx
3. Copy everything from this zip into `frontend/`, replacing files when asked.
   Your node_modules, components/ui and lib/utils.ts stay as they are.
4. In `frontend/.env` add:  VITE_CONSOLE_PASSCODE=pick-a-team-passcode
5. `npm run dev`, then open http://localhost:5173

## Addresses
Public: /  /request  /sent/:id  /track  /rivers
Coordinators: /console/sign-in  /console  /console/stats  /console/rivers  /console/import
Old addresses (/command, /flood-levels, /stats, /import) redirect to the new ones.

## Hero photo
Replace public/hero-flood.svg with a real photo. If it is a .jpg, change the file
name in src/index.css (.hero-parallax). Use a photo you have the rights to.

## Important
The console sign-in is a demo gate only. The passcode ships inside the frontend and
the backend API is still open. Before deploying or sharing a link: Firebase Auth
plus an ID-token check on every /api/cases call in the backend.
