import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
// supplied by the release owner from the exact verified tracked source tree
const suppliedBuildId = process.env.LOADOUT_BUILD_ID?.trim();
if (suppliedBuildId && !/^[0-9a-f]{40}$/.test(suppliedBuildId)) throw new Error('LOADOUT_BUILD_ID must be the exact 40-character source tree hash');
const buildId = suppliedBuildId || 'unverified';
const buildIdentity = { version: pkg.version, buildId };

// The free browser demo keeps only its own jobs: every other job the menu can open is left out of the files.
const DEMO_KEEPS = /\/(?:barrier\/pit-team-only|toilets\/toilet-job|truss\/kit-models)$/;

export default defineConfig(({ mode }) => ({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD_ID__: JSON.stringify(buildId),
    __PUBLIC_DEMO__: JSON.stringify(mode === 'demo'),
  },
  plugins: [
    {
      name: 'load-out-version-asset',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: `${JSON.stringify({ name: 'LOAD OUT – Event Crew Simulator', ...buildIdentity, ...(mode === 'demo' ? { edition: 'demo' } : {}) })}\n`,
        });
        if (mode !== 'demo') this.emitFile({
          type: 'asset',
          fileName: 'pwa-build-identity.js',
          source: `self.__LOADOUT_BUILD_IDENTITY__=Object.freeze(${JSON.stringify(buildIdentity)});\n`,
        });
      },
    },
    mode === 'demo' && {
      name: 'load-out-demo-jobs-only',
      enforce: 'pre' as const,
      resolveDynamicImport(specifier: unknown, importer: string) {
        if (typeof specifier === 'string' && importer.endsWith('/src/ui/app.ts') && !DEMO_KEEPS.test(specifier)) return '\0demo-absent';
        return null;
      },
      load(id: string) { return id === '\0demo-absent' ? 'export default null;' : null; },
    },
    mode !== 'demo' && VitePWA({
      // Explicit app-controlled registration and safe-menu update acceptance.
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'LOAD OUT – Event Crew Simulator',
        short_name: 'LOAD OUT',
        description: 'Pack it. Stack it. Strap it. Send it. A bright 3D puzzle from Cockney Entertainment.',
        theme_color: '#0d1a39',
        background_color: '#0d1a39',
        display: 'standalone',
        orientation: 'any',
        start_url: '.',
        scope: '.',
        categories: ['games', 'puzzle'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: ['pwa-build-identity.js', 'pwa-update-guard.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,webmanifest,m4a,mp3,ogg,wav,glb}'],
        // The 23 supplied fleet GLBs (~12 MB) are lazy on-demand art, not app shell.
        // Keep them out of install-time precache; fetch them through the versioned
        // runtime cache below. Before a vehicle is cached, offline use keeps the
        // procedural rig fallback. The one V3 Jim is precached; his retired rigs are not.
        // The developer diagnostics panel is a lazy, opt-in chunk (?diag=1) and must
        // not be install-time precached: normal players never fetch or execute it.
        // The 11 tiny Help posters are app art, while full films stream only on selection.
        globIgnores: ['pwa-build-identity.js','pwa-update-guard.js','help-videos/*.mp4', 'assets/models/vehicles/**', 'assets/models/forklifts/**', 'assets/models/flatbeds/**', 'assets/models/telehandlers/**', 'assets/models/gaffer/gaffer-cinematics.glb', 'assets/gaffer-rig-*.glb', 'audio/packs/**', 'audio/voice/**', 'assets/festival-kit/**', 'assets/blueprint-kit/models/**','assets/blueprint-kit/images/pit-*.png','assets/blueprint-kit/images/queue-belt-*.png','assets/prolight-kit/**', 'assets/models/venues/**','assets/venue-previews/**','assets/medical-kit/**','assets/site-service-kit/**','assets/security-kit/**','assets/festival-entrance-kit/**','assets/touring-transport/**', '**/diagnostics-*'],
        runtimeCaching: [
          {
            // Venue exteriors, festival welfare/entrance art and thumbnails are on-demand.
            urlPattern: ({url}) => /\/assets\/(?:models\/venues|venue-previews|(?:medical-kit|security-kit|festival-entrance-kit|touring-transport|site-service-kit)\/(?:models|images))\/[^/]+\.(?:glb|png)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {cacheName:'loadout-venue-exteriors-v1', cacheableResponse:{statuses:[200]},expiration:{maxEntries:32,maxAgeSeconds:30*24*60*60}},
          },
          {
            // New barrier and effects packs are optional visual stock: fetch only
            // assets players inspect/place, then retain for offline reopen.
            urlPattern: ({ url }) => /\/assets\/(?:prolight-kit\/(?:models|images)\/[^/]+|blueprint-kit\/(?:models|images)\/(?:pit-|queue-belt-)[^/]+)\.(?:glb|png)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-barrier-effects-kit-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            // Precache only cinematic posters. Fetch the chosen supported codec
            // as a complete response on playback; keep it for later offline use.
            urlPattern: ({ url }) => /\/assets\/characters\/fullframe\/(intro|approval|overtime|depart)\.(?:mp4|webm)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-gaffer-fullframe-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 8, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            // Packed inspection-only cases are not required by any playable shift.
            // Fetch on first opening, retain for subsequent offline inspection.
            urlPattern: ({ url }) => /\/assets\/blueprint-kit\/models\/[^/]+-(case|rack|trunk)-open\.glb$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'loadout-kit-inspection-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 12, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            // More than 50 MB of Blueprint GLBs used to block PWA installation
            // and updates. Use actual requested catalog models, cache them for
            // repeat/offline use; unvisited kit keeps the existing fallback.
            urlPattern: ({ url }) => /\/assets\/blueprint-kit\/models\/[^/]+\.glb$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-blueprint-glb-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 210, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            urlPattern: ({ url }) => /\/assets\/models\/(vehicles|forklifts|flatbeds|telehandlers)\/[^/]+\.glb$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-fleet-glb-v2.1.0',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 24, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            urlPattern: ({ url }) => /\/assets\/models\/gaffer\/[^/]+\.glb$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-gaffer-cinematics-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 2, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            urlPattern: ({ url }) => /\/assets\/festival-kit\/(models|images)\/[^/]+\.(glb|png)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-festival-kit-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            // Sound-polish foley replaces existing bytes; keep previously cached
            // Jim voice and music untouched.
            urlPattern: ({ url }) => /\/audio\/packs\/yard\/.+\.(?:mp3|wav)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-yard-foley-v2',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 80, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            // Remastered newer Jim clips use a separate cache so an existing
            // installed PWA cannot keep playing the pre-v4 / pre-level masters.
            urlPattern: ({ url }) => /\/audio\/packs\/gaffer\/(?:crew|v3|ops|reactions)\/.+\.mp3$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-jim-v4-20261225',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 140, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            // Supplied Gaffer (200 takes), remaining audio packs and music (3 cues)
            // are on-demand. First play caches the file for offline reuse; untouched
            // clips are never downloaded or decoded. Old voice clips are archival only.
            urlPattern: ({ url }) => /\/audio\/packs\/.+\.(?:mp3|m4a|wav)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'loadout-audio-packs-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 360, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
        ],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Never activate a waiting update from a running shift; the guard decides.
        clientsClaim: false,
        skipWaiting: false,
        // Artwork uses ?v=<manifestVersion> cache tokens from src/assets. Workbox
        // must still match those requests to the unversioned precache entries offline.
        ignoreURLParametersMatching: [/.*/],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
  server: {
    port: 5180,
    strictPort: false,
  },
  preview: {
    port: 4173,
  },
}));
