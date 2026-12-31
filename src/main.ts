import './style.css';
import './ui/menu.css';
import { LoadOutApp } from './ui/app';
import { installBuildUpdate } from './ui/build-update';

declare global {
  interface Window {
    __loadout?: LoadOutApp;
    __loadoutReady?: boolean;
    __loadoutBuild?: Readonly<{version:string;buildId:string}>;
  }
}

const appRoot = document.getElementById('app');
const GL_START_RETRY='loadout.gl-start-retry.v1';

// ---------------------------------------------------------------------------
// Developer diagnostics — strictly hidden / off by default.
//
// The panel lives in its own lazy chunk (src/dev/diagnostics-panel.ts) and is
// imported ONLY when one of these opt-ins is present:
//   • ?diag=1            opens the panel for this page load
//   • ?diag=1&soak=<2..120>  opens it and starts a short debug soak
//   • 7 taps on the version pill within 2.5 s → sets a tab-only session flag
//                        (sessionStorage 'loadout.diag' = '1') and opens it
// Normal players see no extra DOM, no dev tools and never fetch that chunk.
// ---------------------------------------------------------------------------

let diagBooted = false;
let diagImportFailed = false;

interface DiagnosticsRequest {
  enabled: boolean;
  soakSeconds: number | null;
}

function readDiagnosticsRequest(): DiagnosticsRequest {
  try {
    const params = new URLSearchParams(location.search);
    const flag = params.get('diag');
    let enabled = false;
    if (flag !== null) {
      enabled = flag === '1';
    } else {
      try {
        enabled = sessionStorage.getItem('loadout.diag') === '1';
      } catch {
        enabled = false;
      }
    }
    let soakSeconds: number | null = null;
    if (enabled) {
      const raw = params.get('soak');
      if (raw !== null && /^\d{1,3}$/.test(raw)) {
        const value = Number(raw);
        if (Number.isInteger(value) && value >= 2 && value <= 120) soakSeconds = value;
      }
    }
    return { enabled, soakSeconds };
  } catch {
    return { enabled: false, soakSeconds: null };
  }
}

function enableDiagnostics(autoSoakSeconds: number | null = null): void {
  if (diagBooted || diagImportFailed || !window.__loadout) return;
  diagBooted = true;
  void import('./dev/diagnostics-panel')
    .then(({ mountDiagnostics }) => {
      mountDiagnostics({ autoOpen: true, autoSoakSeconds });
    })
    .catch((error) => {
      // Never break the game because an optional dev tool failed to load.
      diagBooted = false;
      diagImportFailed = true;
      console.warn('LOAD OUT diagnostics could not load', error);
    });
}

// 7-tap version gesture: hidden, lazy, opt-in only. The tiny listener below is
// the only code normal players execute; the panel chunk is fetched on the 7th tap.
if (typeof document !== 'undefined') {
  let versionTaps: number[] = [];
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !target.closest('#version-pill')) return;
      const now = Date.now();
      versionTaps = versionTaps.filter((at) => now - at < 2500);
      versionTaps.push(now);
      if (versionTaps.length < 7) return;
      versionTaps = [];
      try {
        sessionStorage.setItem('loadout.diag', '1');
      } catch {
        // sessionStorage may be blocked; the panel still opens for this page
      }
      enableDiagnostics();
    },
    true,
  );
}

try {
  if (!appRoot) throw new Error('Missing #app root');
  const app = new LoadOutApp(appRoot);
  // Dispatch jobs load their actual manifest models before entering or resuming. Home does not start unrelated GLB requests.
  window.__loadout = app;
  window.__loadoutReady = true;
  window.__loadoutBuild = Object.freeze({version:__APP_VERSION__,buildId:__APP_BUILD_ID__});
  // A registration failure must never affect the game or its saved shift.
  installBuildUpdate(appRoot, () => app.isSafeForBuildUpdate(), window.__loadoutBuild);

  try { sessionStorage.removeItem(GL_START_RETRY); } catch { /* storage unavailable */ }
  document.documentElement.classList.add('loadout-ready');

  const openPreviewJob = (): void => {
    if (appRoot.inert) return;
    if (location.hash === '#my-first-rig' || location.hash === '#my-first-stage') { const stage = location.hash === '#my-first-stage'; history.replaceState(history.state, '', location.pathname + location.search); void (stage ? app.openFirstStage() : app.openFirstRig()); return; }
    const action = location.hash === '#barrier-crew' ? 'open-barrier-shift' : location.hash === '#cable-crew' ? 'open-cable-crew' : location.hash === '#led-technician' ? 'open-led-technician' : null;
    if (!action) return;
    const button = appRoot.querySelector<HTMLButtonElement>('[data-action="'+action+'"]');
    if (!button) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    button.click();
  };
  window.addEventListener('hashchange', openPreviewJob);
  openPreviewJob();

  // Only after the game is ready: honour the opt-in and lazy-load the dev panel.
  const request = readDiagnosticsRequest();
  if (request.enabled) enableDiagnostics(request.soakSeconds);
} catch (error) {
  console.error('LOAD OUT failed to start', error);
  // WebKit can transiently lose a context before Three can query shader
  // precision. A fresh page releases partially constructed GPU resources.
  // Retry once per tab: never loop, clear no saves and keep a manual fallback.
  const details=error instanceof Error?error.message:String(error);
  const gpuFailure=/WebGL|context|getShaderPrecisionFormat/i.test(details);
  let recovering=false;
  if(gpuFailure){
    try{if(sessionStorage.getItem(GL_START_RETRY)!=='1'){sessionStorage.setItem(GL_START_RETRY,'1');recovering=true;}}catch{/* manual restart below */}
  }
  const message = recovering
    ? 'The 3D view disconnected while starting. Reconnecting once…'
    : gpuFailure
      ? 'The 3D view could not start. Close other graphics-heavy tabs and try again, or use a current version of Safari or Chrome.'
      : 'LOAD OUT could not start on this device. Try reloading the page, or open it in a current version of Safari or Chrome.';
  if (appRoot) {
    appRoot.innerHTML = `<main class="fatal-error"><div class="fatal-badge">LOAD OUT</div><h1>${recovering?'Reconnecting…':'Oh crumbs.'}</h1><p>${message}</p><button type="button" id="fatal-retry">Try again</button></main>`;
    appRoot.querySelector('#fatal-retry')?.addEventListener('click', () => {
      try { sessionStorage.removeItem(GL_START_RETRY); } catch {}
      location.reload();
    });
  }
  if(recovering)window.setTimeout(()=>location.reload(),700);
  window.__loadoutReady = false;
}
