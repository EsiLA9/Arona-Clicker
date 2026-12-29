import type { Affector, AffectorBundle, AffectorDeclaration, AffectorEffect, AffectorGroup, WearableAffectorDeclaration } from './affector';
import type { ConditionGroup } from './expression';
import { validateAffectorBundle } from './affector-validation';
import { DECLARATIVE_EFFECT_OPS } from './effect-runtime';

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function fields(value: unknown, allowed: readonly string[]): void {
  if (!record(value) || Object.keys(value).some(key => !allowed.includes(key))) throw new Error('InvalidAffectorFields');
}
const metadata = ['label', 'condition', 'extra'] as const;
function validateCondition(group: unknown): void {
  if (group === undefined) return;
  if (!record(group) || (group.type !== 'AND' && group.type !== 'OR') || !Array.isArray(group.conditions)) {
    throw new Error('InvalidAffectorConditionGroup');
  }
  for (const child of group.conditions) {
    if (record(child) && 'conditions' in child) validateCondition(child);
    else if (!record(child) || typeof child.target !== 'string' || typeof child.key !== 'string'
      || !['==', '!=', '>=', '<=', '>', '<'].includes(String(child.comparator))
      || typeof child.value !== 'number' || !Number.isFinite(child.value)) throw new Error('InvalidAffectorCondition');
  }
}
function validateValue(value: unknown): void {
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (!record(value)) throw new Error('InvalidAffectorValue');
  const kind = value.type;
  if (kind === 'const' && typeof value.value === 'number' && Number.isFinite(value.value)) return;
  if (kind === 'value' && record(value.value) && value.value.type === 'value'
    && ['const', 'res', 'spotLevel', 'areaSpotCount', 'funclet', 'data'].includes(String(value.value.source))
    && record(value.value.params) && Object.values(value.value.params).every(v => typeof v === 'string' || typeof v === 'number' && Number.isFinite(v))) return;
  if (['add', 'sub', 'mul', 'div', 'min', 'max', 'pow'].includes(String(kind))) {
    validateValue(value.left); validateValue(value.right); return;
  }
  if (['floor','ceil','round'].includes(String(kind))) { validateValue(value.expr); return; }
  if (kind === 'clamp') { validateValue(value.expr); validateValue(value.min); validateValue(value.max); return; }
  throw new Error('InvalidAffectorValue');
}
function combine(group?: ConditionGroup, item?: ConditionGroup): ConditionGroup | undefined {
  return group && item ? { type: 'AND', conditions: [group, item] } : group ?? item;
}
function entry(item: Affector, group?: ConditionGroup, insideGroup = false): AffectorEffect {
  if (!record(item)) throw new Error('InvalidAffector');
  validateCondition(item.condition);
  const out: AffectorEffect = { effects: [] };
  if (item.label !== undefined) out.label = item.label;
  if (insideGroup && item.extra !== undefined) out.extra = item.extra;
  const condition = combine(group, item.condition);
  if (condition) out.condition = condition;
  switch (item.kind) {
    case 'modifier':
      fields(item, [...metadata, 'kind', 'modifier']); validateValue(item.modifier?.value); out.zoneModifiers = [item.modifier]; break;
    case 'spot-max-level':
      fields(item, [...metadata, 'kind', 'effect']);
      if (!item.effect || !DECLARATIVE_EFFECT_OPS.has(item.effect.op)) throw new Error('InvalidAffectorDeclarativeEffect');
      out.effects = [item.effect]; break;
    case 'flow':
      fields(item, [...metadata, 'kind', 'flow']); validateValue(item.flow?.value); out.flows = [item.flow]; break;
    case 'area-connection':
      fields(item, [...metadata, 'kind', 'connection']); out.areaConnections = [item.connection]; break;
    case 'transit-network':
      fields(item, [...metadata, 'kind', 'network']); out.areaTransitNetworks = [item.network]; break;
    case 'service':
      fields(item, [...metadata, 'kind', 'id']); out.capabilities = [{ kind: 'service', id: item.id, mode: 'enable' }]; break;
    case 'functionality':
      fields(item,[...metadata,'kind','host','definition']);out.capabilities=[{kind:'functionality',mode:'enable',host:item.host,definition:item.definition} as import('./affector').AffectorFunctionalityGrant];break;
    case 'information':
      fields(item,[...metadata,'kind','target']); out.capabilities=[{kind:'information',target:item.target,mode:'enable'}];break;
    case 'graph':
      fields(item, [...metadata, 'kind', 'graphId', 'nodeId']); out.capabilities = [{ kind: 'graph', graphId: item.graphId, nodeId: item.nodeId, mode: 'enable' }]; break;
    default: throw new Error('UnknownAffectorKind');
  }
  return out;
}

/** Compile only at the consumption boundary; never rewrite the authored declaration. */
export function normalizeAffectorRule(input: WearableAffectorDeclaration): AffectorBundle {
  if (!record(input)) throw new Error('InvalidAffector');
  if ('entries' in input) {
    const legacy = input as AffectorBundle;
    validateAffectorBundle(legacy);
    return legacy;
  }
  const rule: AffectorBundle = { entries: [] };
  if (input.label !== undefined) rule.label = input.label;
  if (input.extra !== undefined) rule.extra = input.extra;
  if ('affectors' in input) {
    const group = input as AffectorGroup;
    fields(group, [...metadata, 'description', 'affectors']);
    if (!Array.isArray(group.affectors) || !group.affectors.length
      || group.description !== undefined && typeof group.description !== 'string') throw new Error('InvalidAffectorGroup');
    validateCondition(group.condition);
    rule.entries = group.affectors.map(item => entry(item, group.condition, true));
  } else rule.entries = [entry(input as Affector)];
  validateAffectorBundle(rule);
  return rule;
}
export type OwnedAffectorRules = { affectors?: AffectorDeclaration[]; affectorBundles?: AffectorGroup[] };
export type NormalizedAffectorRule = { grantKey: string; rule: AffectorBundle };
export function normalizeOwnedAffectorRules(owner: OwnedAffectorRules | undefined): readonly NormalizedAffectorRule[] {
  if (!owner) return [];
  return [
    ...(owner.affectors ?? []).map((item, index) => {
      if (record(item) && 'affectors' in item) throw new Error('UnexpectedAffectorGroup');
      return { grantKey: String(index), rule: normalizeAffectorRule(item) };
    }),
    ...(owner.affectorBundles ?? []).map((group, index) => {
      if (!record(group) || !('affectors' in group)) throw new Error('InvalidAffectorGroup');
      return { grantKey: 'bundle:' + index, rule: normalizeAffectorRule(group) };
    }),
  ];
}
export function normalizeWearableAffectorRules(items: readonly WearableAffectorDeclaration[] | undefined): readonly NormalizedAffectorRule[] {
  return (items ?? []).map((item, index) => ({ grantKey: String(index), rule: normalizeAffectorRule(item) }));
}