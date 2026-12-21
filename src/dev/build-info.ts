/**
 * Static identification for the developer diagnostics tooling. Kept separate
 * from the game version (which is injected as `__APP_VERSION__` at build time).
 */
export const BUILD = {
  diagnosticsVersion: '1.0.0',
  reportSchema: 'loadout.device-diagnostics/v1',
  panelTitle: 'LOAD OUT Device Diagnostics',
} as const;
