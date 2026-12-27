/** Build identity is compiled independently of mutable server metadata. */
export interface BuildIdentity { version: string; buildId: string }
export interface BuildOffer { kind: 'waiting' | 'active'; identity: BuildIdentity }
export function verifiedIdentity(x: unknown): x is BuildIdentity {
  const v = x as Partial<BuildIdentity> | null;
  return !!v && typeof v.version === 'string' && /^\d+\.\d+\.\d+$/.test(v.version) &&
    typeof v.buildId === 'string' && /^[0-9a-f]{40}$/.test(v.buildId);
}
export function sameBuild(a: BuildIdentity, b: BuildIdentity): boolean {
  return a.version === b.version && a.buildId === b.buildId;
}
export interface BuildUpdatePort {
  safe(): boolean;
  lock(): void;
  unlock(): void;
  offer(): Promise<BuildOffer | null>;
  acceptWaiting(identity: BuildIdentity): Promise<boolean>;
  waitActive(identity: BuildIdentity): Promise<boolean>;
  reload(): void;
}
export type UpdateOutcome = 'deferred' | 'other-tabs' | 'not-ready' | 'reloading';

/** Called only by a deliberate button click. Never auto-reloads or clears saves. */
export async function acceptBuildUpdate(
  current: BuildIdentity, selected: BuildOffer, port: BuildUpdatePort,
): Promise<UpdateOutcome> {
  if (!verifiedIdentity(selected.identity) || sameBuild(current, selected.identity) || !port.safe()) return 'deferred';
  let reloading = false;
  port.lock();
  try {
    const fresh = await port.offer();
    if (!port.safe() || !fresh || !sameBuild(fresh.identity, selected.identity)) return 'not-ready';
    if (fresh.kind === 'waiting' && !await port.acceptWaiting(fresh.identity)) return 'other-tabs';
    if (!await port.waitActive(fresh.identity) || !port.safe()) return 'not-ready';
    // Only after the explicitly selected build is activated and safe state remains.
    port.reload();
    reloading = true;
    return 'reloading';
  } catch {
    return 'not-ready';
  } finally {
    if (!reloading) port.unlock();
  }
}
