# LOAD OUT — project rules

- **What:** LOAD OUT – Event Crew Simulator, a static Three.js PWA (Vite + TypeScript); 100 career levels, 8 loading modes plus Split Load, Forklift Frenzy and Truss Master, 5 career vehicles plus an 18-vehicle showroom, 86 truck equipment types (forty-one catalog-only) and 199 truss/Blueprint components, procedural 3D art/music, local saves.
- **Run:** `npm ci`, `npm run dev` (Vite), `npm run build` then `npm run preview`; browser tests use the built preview on port 4173.
- **Test:** `npm run check` (typecheck + Vitest tests + 100-level replay validation + audio/asset manifest validation, ~20s), `npm run version:check`, `npm run test:e2e` (Chromium + WebKit). Check docs/QA-REPORT.md for what is *not* verified (physical iPhone etc.).
- **Deploy:** `HOST=<nas> SSH_KEY=<key> ./scripts/deploy.sh`; optional env `INSTALL_UPDATER=1 ENABLE_TAILSCALE=1`. NAS `/opt/load-out` is pulled every two minutes by `load-out-updater.timer`; rollback with `./deploy/rollback.sh load-out:v<previous>`. Details in docs/DEPLOYMENT.md.
- **Secrets:** none in the repo. Never commit SSH keys, `.env`, tokens or NAS details. Deployment headers come from env variables only. The game has no backend or external requests at runtime.
- **v2.3 diagnostics:** hidden by default; open with `?diag=1` or seven taps on the version pill. Never precache the lazy diagnostics chunk; see docs/DEVICE-DIAGNOSTICS.md.
- **Gotchas:** never hand-edit `src/game/levels/career.ts` or `nightmare.ts` — regenerate with `npm run levels` / `npx tsx scripts/generate-nightmare.ts` and validate. Gameplay is simplified for fun and is not professional load-planning advice. Follow the workspace rules: English only; no Kodi/Shield changes. Existing apps and containers are read-only and out of scope.

### Event-job changes

**Read the owner's rule book first: [docs/RULE-BOOK.md](docs/RULE-BOOK.md). Every job is checked against it, and rules are named by number.** Read [docs/LIVE-EVENT-SIM-RULES.md](docs/LIVE-EVENT-SIM-RULES.md) and [docs/GAME-WORLD-RULES.md](docs/GAME-WORLD-RULES.md). Reuse game-state contracts instead of adding scenery-only shortcuts for crew-built kit. Demonstrate actual ordered success and blocked-out-of-order cases with tests.

Read [docs/LIVE-EVENT-SIM-RULES.md](docs/LIVE-EVENT-SIM-RULES.md) and [docs/GAME-WORLD-RULES.md](docs/GAME-WORLD-RULES.md). Reuse game-state contracts instead of adding scenery-only shortcuts for crew-built kit. Demonstrate actual ordered success and blocked-out-of-order cases with tests.

### People never walk through solid things

- `tests/solid-people.test.ts` plays whole jobs and compares every drawn person with every drawn solid and every other person. Main Stage and the Pit Team are in it. Add a job to `JOBS` in `tests/solid/jobs.ts` (one line), then to `CLEAN` once nothing is found. Measure one with `JOB='^main-stage$' OUT=<file> npx vitest run tests/solid-probe.test.ts`.
- Allowed contact is written beside the job in `tests/solid/jobs.ts`, with the reason. Never allow something just to make a test pass.
- New scenery: use `drawnSolids(root,{id})` from `src/render/drawn-solids.ts`, so what is solid is what is drawn. People moving round people: `stepAside` in `src/render/step-aside.ts`.
- Not done yet (28 December 2026): most other jobs. The probe finds overlaps in some of them, and its player cannot finish others, so they are not proved clean.
