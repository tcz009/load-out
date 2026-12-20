import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig(({ mode }) => ({
  build: { outDir: mode === 'native' ? 'dist-mobile' : 'dist' },
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    {
      name: 'load-out-version-asset',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: `${JSON.stringify({ name: 'LOAD OUT – Event Crew Simulator', version: pkg.version })}\n`,
        });
      },
    },
    ...(mode === 'native' ? [] : [VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'LOAD OUT – Event Crew Simulator',
        short_name: 'LOAD OUT',
        description: 'Pack it. Stack it. Strap it. Send it. A bright 3D puzzle from Cockney Entertainment.',
        theme_color: '#0b63f6',
        background_color: '#0b63f6',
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
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,webmanifest,m4a,mp3,ogg,wav,glb}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // Artwork uses ?v=<manifestVersion> cache tokens from src/assets. Workbox
        // must still match those requests to the unversioned precache entries offline.
        ignoreURLParametersMatching: [/.*/],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      devOptions: {
        enabled: true,
      },
    })]),
  ],
  server: {
    port: 5180,
    strictPort: false,
  },
  preview: {
    port: 4173,
  },
}));
