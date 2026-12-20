/**
 * Truss Master + Blueprint Studio — public module entry point.
 *
 * App integration:
 *   import { TrussMaster } from './truss';
 *   const truss = new TrussMaster(hostEl, { audio, voice, onExit });
 *   // in the existing rAF loop:
 *   truss.update(dt);          // while active
 *   // on close:
 *   truss.destroy();
 *
 * Pure engine / levels / modes / drawings / studio utilities are re-exported
 * for tests and other modules. Nothing here touches the existing LOAD OUT save
 * keys: progression lives under `loadout.truss.v1` and designs under
 * `loadout.truss.studio.v1`.
 */
export { TrussMaster } from './truss-master';
export type { TrussMasterOptions, TrussMasterDebugState } from './truss-master';

export * from './types';
export * from './components';
export * from './placement';
export * from './engine';
export * from './levels';
export * from './modes';
export * from './progress';
export * from './drawings';
export * from './studio';
export { TRUSS_SAVE_KEY } from './progress';
export { TRUSS_STUDIO_KEY } from './progress';
