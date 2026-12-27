import './build-update.css';
import { acceptBuildUpdate, sameBuild, verifiedIdentity, type BuildIdentity, type BuildOffer } from './build-update-core';

type WorkerReply = { identity?: unknown; accepted?: boolean };
const delay = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

function ask(worker: ServiceWorker | null, message: object): Promise<WorkerReply | null> {
  if (!worker) return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    let done = false;
    const finish = (reply: WorkerReply | null) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      channel.port1.close();
      resolve(reply);
    };
    const timer = window.setTimeout(() => finish(null), 3000);
    channel.port1.onmessage = event => finish(event.data as WorkerReply);
    try { worker.postMessage(message, [channel.port2]); }
    catch { finish(null); }
  });
}

/** Only installed after game boot; never reloads by a worker/focus event. */
export function installBuildUpdate(root: HTMLElement, safe: () => boolean, current: BuildIdentity): void {
  if (!('serviceWorker' in navigator)) return;
  void (async () => {
    const registration = await navigator.serviceWorker.register(new URL('sw.js', document.baseURI), {
      scope: './', updateViaCache: 'none',
    });
    // Local/unidentified builds are still offline-capable, but cannot claim a release identity.
    if (!verifiedIdentity(current)) return;
    const banner = document.createElement('aside');
    banner.className = 'build-update-banner'; banner.hidden = true;
    banner.setAttribute('aria-label', 'Game update');
    const label = document.createElement('span'); label.setAttribute('role', 'status');
    const action = document.createElement('button'); action.type = 'button'; action.textContent = 'Update now';
    banner.append(label, action); document.body.append(banner);
    let pending: BuildOffer | null = null, busy = false, checking = false, lastCheck = 0;
    let lastNotice = '';
    const render = () => {
      banner.hidden = !pending || !safe();
      if (banner.hidden || !pending) return;
      label.textContent = lastNotice || `Update ready · v${pending.identity.version}. Saved shifts stay saved.`;
      action.textContent = busy ? 'Updating…' : pending.kind === 'active' ? 'Reload now' : 'Update now';
      action.disabled = busy;
    };
    async function identityOf(worker: ServiceWorker | null): Promise<BuildIdentity | null> {
      const reply = await ask(worker, { type: 'LOADOUT_BUILD_IDENTITY' });
      return verifiedIdentity(reply?.identity) ? reply.identity : null;
    }
    async function serverIdentity(): Promise<BuildIdentity | null> {
      try {
        const response = await fetch(new URL('version.json', document.baseURI), { cache:'no-store' });
        if (!response.ok) return null;
        const value:unknown = await response.json();
        return verifiedIdentity(value) ? value : null;
      } catch { return null; }
    }
    async function inspect(): Promise<BuildOffer | null> {
      const server = await serverIdentity();
      if (!server || sameBuild(server,current)) return null;
      const waiting = registration.waiting;
      const identity = await identityOf(waiting);
      if (waiting && identity && sameBuild(identity, server)) return { kind:'waiting', identity };
      const active = registration.active;
      const activeIdentity = await identityOf(active);
      // For the old page left running after a normal activation. The active worker
      // identity, not server candidate.json, proves which build is ready.
      if (active?.state === 'activated' && activeIdentity && sameBuild(activeIdentity, server)) return { kind:'active', identity:activeIdentity };
      return null;
    }
    async function refresh(checkNetwork = false) {
      if (checking || busy) return;
      checking = true;
      try {
        if (checkNetwork && Date.now() - lastCheck >= 15000) {
          lastCheck = Date.now();
          try { await registration.update(); } catch { /* offline; current game remains playable */ }
        }
        const found = await inspect();
        if (!pending || !found || !sameBuild(pending.identity, found.identity)) lastNotice = '';
        pending = found;
      } finally { checking = false; render(); }
    }
    const observeInstaller = () => {
      registration.installing?.addEventListener('statechange', () => { void refresh(); });
      void refresh();
    };
    registration.addEventListener('updatefound', observeInstaller);
    navigator.serviceWorker.addEventListener('controllerchange', () => { void refresh(); });
    window.addEventListener('focus', () => { void refresh(true); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(true); });
    window.setInterval(() => { render(); if (!document.hidden) void refresh(true); }, 15000);
    window.setInterval(render, 300); // cheap menu-only visibility, no network request here
    action.addEventListener('click', async () => {
      if (!pending || busy || !safe()) return;
      busy = true; lastNotice = ''; render();
      const chosen = pending;
      const priorInert = root.inert;
      const outcome = await acceptBuildUpdate(current, chosen, {
        safe,
        lock: () => { root.inert = true; },
        unlock: () => { root.inert = priorInert; },
        offer: inspect,
        acceptWaiting: async identity => {
          const reply = await ask(registration.waiting, {type:'LOADOUT_ACCEPT_UPDATE', ...identity});
          return reply?.accepted === true && verifiedIdentity(reply.identity) && sameBuild(reply.identity, identity);
        },
        waitActive: async identity => {
          const until = Date.now() + 20000;
          while (Date.now() < until) {
            const active = registration.active;
            if (active?.state === 'activated') {
              const loaded = await identityOf(active);
              if (loaded && sameBuild(loaded, identity)) return true;
            }
            await delay(180);
          }
          return false;
        },
        reload: () => window.location.reload(),
      });
      if (outcome === 'reloading') return;
      busy = false;
      lastNotice = outcome === 'other-tabs'
        ? 'Close other LOAD OUT windows after saving their shifts, then update here.'
        : 'Update not ready. Your game is unchanged; try again from the menu.';
      render();
    });
    observeInstaller(); void refresh(true);
  })().catch(() => { /* registration refusal/offline never blocks the game */ });
}
