import type { OfflineWindow, SaveBasis } from '../../contracts/runtime/save-checkpoint';
export type OfflineOwner = OfflineWindow['owner'];
export type OfflinePolicy = Readonly<{ id: string; maxElapsedMs(owner: OfflineOwner): number | null }>;
export type OfflineWindowPlan =
  | Readonly<{ kind: 'none'; owner: OfflineOwner; reason: 'not-eligible' | 'clock-backwards' | 'same-anchor' }>
  | Readonly<{
      kind: 'window'; owner: OfflineOwner; window: OfflineWindow; sampledNow: number;
      ticks: number; elapsedMs: number; effectiveMs: number; consumedThrough: number;
      truncated: boolean; next: OfflineWindow;
    }>;

export function sameOfflineOwner(left: OfflineOwner, right: OfflineOwner): boolean {
  return left.scope === right.scope && left.progressId === right.progressId && left.initId === right.initId
    && left.worldProgressId === right.worldProgressId;
}

export function sameOfflineBasis(left: SaveBasis, right: SaveBasis): boolean {
  return left.ruleVersion === right.ruleVersion && left.effectiveDigest === right.effectiveDigest
    && left.assetDigest === right.assetDigest && left.materialDigest === right.materialDigest;
}

export function checkedOfflineTime(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('InvalidOfflineTime');
  return value;
}

/** Opens only at a successful departure or a proven formal-running save. */
export function openOfflineWindow(
  previous: OfflineWindow | null | undefined, at: number, sample: Pick<OfflineWindow, 'owner' | 'basis' | 'progressRevision' | 'tickMs' | 'rates'>,
): OfflineWindow {
  checkedOfflineTime(at);
  if (previous?.open) throw new Error('OfflineWindowAlreadyOpen');
  if (previous && !sameOfflineOwner(previous.owner, sample.owner)) throw new Error('OfflineWindowOwnerMismatch');
  const through = Math.max(at, previous?.through ?? 0);
  // Preserve provenance for unconsumed segments. A finalized sub-tick carry is time,
  // not a prior rate grant; the next departure still samples its own effective rules.
  if (previous?.eligibleMs) return sameOfflineBasis(previous.basis, sample.basis)
    ? { ...previous, through, open: true }
    : previous; // Keep the proven interval, but do not extend it under different rules.
  return { ...sample, since: through, through, open: true, eligibleMs: 0,
    remainderMs: previous?.remainderMs ?? 0, lastPolicyId: previous?.lastPolicyId ?? null, lastReceipt: previous?.lastReceipt ?? null };
}

/** Freezes elapsed eligible time without consuming it or granting anything. Active gaps never accumulate. */
export function closeOfflineWindow(window: OfflineWindow | null | undefined, at: number): OfflineWindow | null {
  checkedOfflineTime(at);
  if (!window?.open) return window ?? null;
  const through = Math.max(at, window.through);
  const eligibleMs = checkedOfflineTime(window.eligibleMs + (through - window.through));
  return { ...window, open: false, through, eligibleMs };
}

/** A fixed-clock, account-addressed candidate. Application needs a separate atomic commit. */
export function planOfflineWindow(
  owner: OfflineOwner, window: OfflineWindow | null | undefined, sampledNow: number, policy?: OfflinePolicy,
): OfflineWindowPlan {
  checkedOfflineTime(sampledNow);
  if (!window) return { kind: 'none', owner, reason: 'not-eligible' };
  if (!sameOfflineOwner(owner, window.owner)) throw new Error('OfflineWindowOwnerMismatch');
  if (sampledNow < window.through) return { kind: 'none', owner, reason: 'clock-backwards' };
  const elapsedMs = checkedOfflineTime(window.eligibleMs + (window.open ? (sampledNow - window.through) : 0));
  if (elapsedMs === 0) return { kind: 'none', owner, reason: 'same-anchor' };
  if (!Number.isSafeInteger(window.tickMs) || window.tickMs <= 0 || window.remainderMs >= window.tickMs) {
    throw new RangeError('InvalidOfflineTickBasis');
  }
  if (policy && (!policy.id || policy.id.trim() !== policy.id || policy.id.length > 1024)) throw new RangeError('InvalidOfflinePolicy');
  const max = policy?.maxElapsedMs(owner);
  const effectiveMs = max == null ? elapsedMs : Math.min(elapsedMs, checkedOfflineTime(max));
  // Quotient and modulus are exact even near the safe-integer limit.
  const accumulated = BigInt(checkedOfflineTime(effectiveMs + window.remainderMs));
  const tick = BigInt(window.tickMs);
  const consumedThrough = window.open ? sampledNow : window.through;
  return {
    kind: 'window', owner, window, sampledNow, ticks: Number(accumulated / tick), elapsedMs, effectiveMs,
    consumedThrough, truncated: effectiveMs < elapsedMs,
    next: { ...window, since: consumedThrough, through: consumedThrough,
      eligibleMs: 0, remainderMs: Number(accumulated % tick), lastPolicyId: policy?.id ?? null },
  };
}
