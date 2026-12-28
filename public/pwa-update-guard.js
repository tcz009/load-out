/* Imported by the Workbox worker. No storage/cache deletion and no autonomous skipWaiting. */
// A brand new player has no older game open, so the first worker may look after
// the page straight away and keep its sounds and vehicles for offline play. An
// update never does this: it waits for the guarded acceptance below.
let firstInstall = false;
self.addEventListener('install', () => { firstInstall = !self.registration.active; });
self.addEventListener('activate', event => {
  if (firstInstall) event.waitUntil(self.clients.claim());
});
self.addEventListener('message', event => {
  const message = event.data;
  if (!message || typeof message !== 'object') return;
  // Workbox inserts a generic SKIP_WAITING listener after these imported scripts.
  // This earlier listener blocks that unguarded shortcut; only our exact single-
  // window acceptance protocol can deliberately activate an update.
  if (message.type === 'SKIP_WAITING') {
    event.stopImmediatePropagation();
    return;
  }
  const port = event.ports && event.ports[0];
  if (!port) return;
  const identity = self.__LOADOUT_BUILD_IDENTITY__;
  if (message.type === 'LOADOUT_BUILD_IDENTITY') {
    port.postMessage({ identity });
    return;
  }
  if (message.type !== 'LOADOUT_ACCEPT_UPDATE') return;
  event.waitUntil((async () => {
    const reply = accepted => port.postMessage({ accepted, identity });
    try {
      if (!identity || !/^[0-9a-f]{40}$/.test(identity.buildId) ||
          message.buildId !== identity.buildId || message.version !== identity.version ||
          !event.source || typeof event.source.id !== 'string') return reply(false);
      const scope = new URL(self.registration.scope);
      const inScope = client => {
        const url = new URL(client.url);
        return url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
      };
      const windows = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(inScope);
      // Fail closed: don't strand another tab's old lazy chunks; even another idle
      // tab must be closed after saving before applying this update.
      if (windows.length !== 1 || windows[0].id !== event.source.id) return reply(false);
      await self.skipWaiting();
      return reply(true);
    } catch {
      return reply(false);
    }
  })());
});
