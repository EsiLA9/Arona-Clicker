// The save decoder is pure. It cannot advance frames, consume time or mount a rule.
import type { AffectorFlowTarget, AffectorBundle, AffectorSourceKey } from '../contracts/affector';
import type {
  AffectorDuration, QueuedTimedAffector, EffectiveTimedAffector, TimedAffectorRequest,
  TimedAffectorRestorePlan, TimedAffectorEffectValue, TimedAffectorTerms,
} from '../contracts/timed-affector';
import { stableSerialize } from '../core/anonymous-id';
import { DECLARATIVE_EFFECT_OPS } from '../types/expression';
import { validateAffectorBundle } from '../contracts/affector-validation';

export class TimedAffectorDataError extends Error {
  constructor(readonly code: string, readonly path: string) { super(`${code}:${path}`); }
}

export function checkedFrame(value: unknown, path = 'frame'): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new TimedAffectorDataError('InvalidFrame', path);
  return value;
}

function serial(value: unknown, path: string): number {
  if (checkedFrame(value, path) < 1) throw new TimedAffectorDataError('InvalidSerial', path);
  return value as number;
}

function strictObject(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
      || Object.keys(value).length !== keys.length || !keys.every(key => Object.prototype.hasOwnProperty.call(value, key))) {
    throw new TimedAffectorDataError('InvalidRecordFields', path);
  }
  return value as Record<string, unknown>;
}
function id(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 4096) throw new TimedAffectorDataError('InvalidKey', path);
  return value;
}
function elements(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new TimedAffectorDataError('InvalidList', path);
  return value;
}

export function checkedFrameAdd(a: number, b: number, path = 'frame'): number {
  checkedFrame(a, path); checkedFrame(b, path);
  return checkedFrame(a + b, path);
}

function readDuration(value: unknown, path: string): AffectorDuration {
  if ((value as { kind?: unknown } | null)?.kind === 'indefinite') {
    strictObject(value, path, ['kind']);
    return { kind: 'indefinite' };
  }
  const record = strictObject(value, path, ['kind', 'count']);
  if (record.kind !== 'frames') throw new TimedAffectorDataError('InvalidDuration', path);
  return { kind: 'frames', count: serial(record.count, `${path}.count`) };
}

function readSource(value: unknown, initId: string, path: string): AffectorSourceKey {
  const row = strictObject(value, path, ['ownerScope', 'family', 'owner', 'grantKey']);
  const kind = (row.ownerScope as { kind?: unknown } | null)?.kind;
  if (kind !== 'account' && kind !== 'init') throw new TimedAffectorDataError('InvalidGrantScope', path);
  const ownerScope = strictObject(row.ownerScope, `${path}.ownerScope`, kind === 'init' ? ['kind', 'initId'] : ['kind']);
  if (kind === 'init' && ownerScope.initId !== initId) throw new TimedAffectorDataError('WrongGrantWorld', path);
  const owner = elements(row.owner, `${path}.owner`).map((part, index) => id(part, `${path}.owner[${index}]`));
  if (!owner.length) throw new TimedAffectorDataError('EmptyGrantOwner', path);
  return {
    ownerScope: kind === 'init' ? { kind, initId } : { kind },
    family: id(row.family, `${path}.family`), owner,
    grantKey: id(row.grantKey, `${path}.grantKey`),
  };
}

function readTarget(value: unknown, path: string): AffectorFlowTarget {
  if ((value as { kind?: unknown } | null)?.kind === 'root') {
    strictObject(value, path, ['kind']);
    return { kind: 'root' };
  }
  const row = strictObject(value, path, ['kind', 'id']);
  if (row.kind !== 'spot' && row.kind !== 'area' && row.kind !== 'init') throw new TimedAffectorDataError('InvalidGrantTarget', path);
  const key = id(row.id, `${path}.id`);
  if (key === '*') throw new TimedAffectorDataError('WildcardGrantTarget', path);
  return { kind: row.kind, id: key };
}

const REQUEST_FIELDS = ['source', 'rule', 'host', 'target', 'terms'] as const;

function requestFields(value: unknown): readonly string[] {
  return value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'originMod')
    ? [...REQUEST_FIELDS, 'originMod'] : REQUEST_FIELDS;
}

function readRule(value: unknown, path: string): AffectorBundle {
  try {
    validateAffectorBundle(value as AffectorBundle);
  } catch (error) {
    throw new TimedAffectorDataError(error instanceof Error ? error.message : 'InvalidAffectorBundle', path);
  }
  return JSON.parse(JSON.stringify(value)) as AffectorBundle;
}

/** Display labels never enter a mount descriptor or durable grant fingerprint. */
export function affectorBundleSemantics(rule: AffectorBundle): unknown {
  const { label: _label, entries, ...bundle } = rule;
  const semanticEffect = (effect: AffectorBundle['entries'][number]['effects'][number]) => {
    if (effect.op !== 'applyAffector' || !effect.value || typeof effect.value !== 'object' || !('rule' in effect.value)) return effect;
    const value = effect.value as TimedAffectorEffectValue;
    return { ...effect, value: { ...value, rule: affectorBundleSemantics(value.rule) } };
  };
  return { ...bundle, entries: entries.map(({ label: _entryLabel, effects, perTickEffects, ...entry }) => ({
    ...entry, effects: effects.map(semanticEffect),
    ...(perTickEffects === undefined ? {} : { perTickEffects: perTickEffects.map(semanticEffect) }),
  })) };
}

const AUTHOR_TERM_FIELDS = ['stackGroup', 'policy', 'duration', 'binding'] as const;
const TERM_FIELDS = ['grantKey', ...AUTHOR_TERM_FIELDS] as const;
function readHost(value: unknown, path: string): TimedAffectorEffectValue['host'] {
  const row = strictObject(value, path, ['kind', 'id']);
  return { kind: id(row.kind, `${path}.kind`), id: id(row.id, `${path}.id`) };
}
function readTerms(terms: Record<string, unknown>, path: string): Omit<TimedAffectorTerms, 'grantKey'> {
  if (terms.policy !== 'independent' && terms.policy !== 'replace' && terms.policy !== 'refresh') throw new TimedAffectorDataError('InvalidStackPolicy', path);
  if (terms.binding !== 'independentOfOwner' && terms.binding !== 'requiresOwner') throw new TimedAffectorDataError('InvalidOwnerBinding', path);
  return {
    stackGroup: id(terms.stackGroup, `${path}.stackGroup`),
    policy: terms.policy, binding: terms.binding, duration: readDuration(terms.duration, `${path}.duration`),
  };
}

/** The author supplies an inline bundle, host, target and stacking terms. Actual sources and clocks are never author fields. */
export function decodeTimedAffectorTemplate(raw: unknown): TimedAffectorEffectValue {
  const row = strictObject(raw, 'applyAffector.value', ['rule', 'host', 'target', ...AUTHOR_TERM_FIELDS]);
  return { ...readTerms(row, 'applyAffector.value'), rule: readRule(row.rule, 'applyAffector.value.rule'), host: readHost(row.host, 'applyAffector.value.host'),
    target: readTarget(row.target, 'applyAffector.value.target') };
}

function readRequest(row: Record<string, unknown>, initId: string, path: string): TimedAffectorRequest {
  const source = readSource(row.source, initId, `${path}.source`);
  const rawTerms = strictObject(row.terms, `${path}.terms`, TERM_FIELDS);
  const terms = { ...readTerms(rawTerms, `${path}.terms`), grantKey: id(rawTerms.grantKey, `${path}.terms.grantKey`) };
  if (terms.grantKey !== source.grantKey) throw new TimedAffectorDataError('GrantKeyMismatch', path);
  return { source, rule: readRule(row.rule, `${path}.rule`), ...(row.originMod === undefined ? {} : { originMod: id(row.originMod, `${path}.originMod`) }), host: readHost(row.host, `${path}.host`),
    target: readTarget(row.target, `${path}.target`), terms };
}

export function validateTimedAffectorRequest(request: unknown, initId: string): TimedAffectorRequest {
  return readRequest(strictObject(request, 'grant', requestFields(request)), initId, 'grant');
}

export function endOfGrant(frame: number, duration: AffectorDuration): number | null {
  return duration.kind === 'indefinite' ? null : checkedFrameAdd(frame, duration.count, 'endExclusive');
}

function targetKey(target: AffectorFlowTarget): readonly string[] {
  return target.kind === 'root' ? ['root'] : [target.kind, target.id];
}
export function timedAffectorStackKey(request: TimedAffectorRequest): string {
  const s = request.source;
  return JSON.stringify([
    s.ownerScope.kind, s.ownerScope.kind === 'init' ? s.ownerScope.initId : null, s.family, s.owner, s.grantKey,
    request.host.kind, request.host.id, targetKey(request.target), request.terms.stackGroup,
  ]);
}

export function assertMatchingTimedTerms(previous: QueuedTimedAffector, next: QueuedTimedAffector): void {
  if (previous.terms.policy !== next.terms.policy
      || previous.terms.binding !== next.terms.binding
      || (previous.terms.policy !== 'replace' && previous.terms.duration.kind !== next.terms.duration.kind)
      || (previous.terms.policy === 'refresh' && (previous.ruleSignature !== next.ruleSignature || (previous.originMod ?? 'base') !== (next.originMod ?? 'base')))) {
    throw new TimedAffectorDataError('ConflictingGrantStack', String(next.serial));
  }
}

/** A durable fingerprint of compiled rule semantics, never runtime handle or source file path. */
export function timedRuleSignature(rule: AffectorBundle): string {
  // FNV-1a 64 is a deterministic accidental-change detector, not an authenticity proof.
  // Authorization and declaration identity are verified independently by the prepared host.
  let hash = 0xcbf29ce484222325n;
  const text = stableSerialize(JSON.parse(JSON.stringify(affectorBundleSemantics(rule))));
  for (let index = 0; index < text.length; index += 1) {
    hash ^= BigInt(text.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return 'fnv64:' + hash.toString(16).padStart(16, '0');
}

export function assertTimedRuleTargets(rule: AffectorBundle, target: AffectorFlowTarget): void {
  const expected = JSON.stringify(targetKey(target));
  for (const entry of rule.entries) {
    if (entry.effects.some(effect => !DECLARATIVE_EFFECT_OPS.has(effect.op))) {
      throw new TimedAffectorDataError('TimedAffectorActivationReward', rule.label ?? 'inline');
    }
    for (const flow of entry.flows ?? []) {
      if (JSON.stringify(targetKey(flow.target ?? { kind: 'root' })) !== expected) {
        throw new TimedAffectorDataError('GrantTargetNotInRule', rule.label ?? 'inline');
      }
    }
    for (const modifier of entry.zoneModifiers ?? []) {
      const ref = modifier.target.kind === 'entity' ? modifier.target.ref : null;
      const actual = ref && (ref.kind === 'global' && ref.id === '*' ? ['root'] : [ref.kind, ref.id]);
      if (JSON.stringify(actual) !== expected) throw new TimedAffectorDataError('GrantTargetNotInRule', rule.label ?? 'inline');
    }
  }
}

export interface TimedAffectorRestoreContext {
  readonly initId: string;
  readonly totalFrames: number;
  /** Include authority, host, rule target and whether a required owner still exists. */
  readonly validateBinding: (request: TimedAffectorRequest) => void;
}

const acceptedPlans = new WeakSet<object>();
export function isPreparedTimedAffectorRestore(plan: TimedAffectorRestorePlan): boolean {
  return acceptedPlans.has(plan);
}

function deepFreeze<T>(value: T): T {
  if (!value || typeof value !== 'object') return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

export function decodeTimedAffectorEffects(input: unknown, context: TimedAffectorRestoreContext): TimedAffectorRestorePlan {
  const root = strictObject(input, 'effects', ['nextSerial', 'rows', 'pending']);
  const nextSerial = serial(root.nextSerial, 'effects.nextSerial');
  const first = checkedFrameAdd(context.totalFrames, 1, 'effects.fromFrame');
  const seen = new Set<number>();
  const stacks = new Map<string, QueuedTimedAffector>();
  const liveGroups = new Set<string>();
  const read = (value: unknown, path: string, active: boolean): [QueuedTimedAffector, unknown] => {
    const keys = [...requestFields(value), 'serial', 'ruleSignature', ...(active ? ['remainingFrames'] : [])];
    const row = strictObject(value, path, keys);
    const number = serial(row.serial, `${path}.serial`);
    if (number >= nextSerial || seen.has(number)) throw new TimedAffectorDataError('DuplicateOrFutureGrantSerial', path);
    seen.add(number);
    const request = readRequest(row, context.initId, path);
    const rule = request.rule;
    if (row.ruleSignature !== timedRuleSignature(rule)) throw new TimedAffectorDataError('MissingOrChangedTimedRule', path);
    assertTimedRuleTargets(rule, request.target);
    context.validateBinding(request);
    const result: QueuedTimedAffector = { ...request, serial: number, ruleSignature: row.ruleSignature };
    const key = timedAffectorStackKey(result);
    const earlier = stacks.get(key);
    if (earlier) assertMatchingTimedTerms(earlier, result);
    stacks.set(key, result);
    if (active && request.terms.policy !== 'independent' && liveGroups.has(key)) throw new TimedAffectorDataError('DuplicateLiveGrantStack', path);
    if (active) liveGroups.add(key);
    return [result, row.remainingFrames];
  };

  const rows = elements(root.rows, 'effects.rows').map((value, index): EffectiveTimedAffector => {
    const path = `effects.rows[${index}]`;
    const [grant, remaining] = read(value, path, true);
    const duration = grant.terms.duration;
    let endExclusive: number | null;
    if (duration.kind === 'indefinite') {
      if (remaining !== null) throw new TimedAffectorDataError('InvalidRemainingGrant', path);
      endExclusive = null;
    } else {
      const count = checkedFrame(remaining, path);
      if (count > duration.count) throw new TimedAffectorDataError('InvalidRemainingGrant', path);
      endExclusive = checkedFrameAdd(first, count, path);
    }
    return { ...grant, endExclusive };
  });
  const pending = elements(root.pending, 'effects.pending').map((value, index) => {
    const path = `effects.pending[${index}]`;
    const [grant] = read(value, path, false);
    endOfGrant(first, grant.terms.duration);
    return grant;
  });
  const bySerial = (a: QueuedTimedAffector, b: QueuedTimedAffector) => a.serial - b.serial;
  const plan = deepFreeze({ initId: context.initId, totalFrames: context.totalFrames, nextSerial, rows: rows.sort(bySerial), pending: pending.sort(bySerial) });
  acceptedPlans.add(plan);
  return plan;
}
