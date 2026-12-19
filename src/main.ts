import './style.css';
import { LoadOutApp } from './ui/app';
import { preloadGafferTemplate } from './render/gaffer-model';

declare global {
  interface Window {
    __loadout?: LoadOutApp;
    __loadoutReady?: boolean;
  }
}

const appRoot = document.getElementById('app');

try {
  if (!appRoot) throw new Error('Missing #app root');
  await preloadGafferTemplate();
  const app = new LoadOutApp(appRoot);
  window.__loadout = app;
  window.__loadoutReady = true;
  document.documentElement.classList.add('loadout-ready');
} catch (error) {
  console.error('LOAD OUT failed to start', error);
  const message =
    error instanceof Error && /WebGL|context/i.test(error.message)
      ? 'LOAD OUT needs WebGL to draw the 3D truck. Try enabling WebGL or using a current version of Safari or Chrome.'
      : 'LOAD OUT could not start on this device. Try reloading the page, or open it in a current version of Safari or Chrome.';
  if (appRoot) {
    appRoot.innerHTML = `<main class="fatal-error"><div class="fatal-badge">LOAD OUT</div><h1>Oh crumbs.</h1><p>${message}</p><button type="button" id="fatal-retry">Try again</button></main>`;
    appRoot.querySelector('#fatal-retry')?.addEventListener('click', () => location.reload());
  }
  window.__loadoutReady = false;
}
