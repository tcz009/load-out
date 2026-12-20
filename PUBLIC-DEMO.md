# LOAD OUT public browser demo

The `public-demo` branch uses the same renderer and puzzle rules as the production game. The demo plays First Day, First Deck (Transit) and Let There Be Bass (Luton). Only those jobs are offered, job 2 unlocks after job 1, and demo saves live in a separate browser namespace. The demo does not install a service worker or use the NAS.

Build with `npm ci`, then `npx vite build --mode demo --outDir demo-dist`. Test the compiled output under `/load-out/` with `npx playwright test -c demo.playwright.config.ts`; set `DEMO_URL` to override the local URL. Deployment publishes only the contents of `demo-dist` (plus `.nojekyll` and the license) to the root of `gh-pages`, never to `main`. Publish a fresh build only after both browsers pass the demo flow.
