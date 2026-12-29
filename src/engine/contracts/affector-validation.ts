import type { AffectorBundle } from './affector';
import { DECLARATIVE_EFFECT_OPS, describeEffectOperation } from './effect-runtime';

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim();
}

const BUNDLE_FIELDS = ['label', 'entries', 'capabilities', 'extra'];
const ENTRY_LIST_FIELDS = ['perTickEffects', 'flows', 'zoneModifiers', 'areaConnections', 'areaTransitNetworks'] as const;
const ENTRY_FIELDS = ['label', 'condition', 'effects', 'extra', 'capabilities', ...ENTRY_LIST_FIELDS];
function recordFields(value: unknown, fields: readonly string[]): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
    && Object.keys(value).every(key => fields.includes(key));
}

import {functionalityHostKey} from './functionality-identity';
import {isProvidedFunctionality} from './provided-functionality';
import {isWorldInformationRef} from './world-information';

function validateCapabilities(capabilities: AffectorBundle['capabilities']): void {
  if (capabilities !== undefined && !Array.isArray(capabilities)) {
    throw new Error('InvalidAffectorCapabilities');
  }
  for (const [index, capability] of (capabilities ?? []).entries()) {
    if (!capability || typeof capability !== 'object' || capability.mode !== 'enable') {
      throw new Error(`InvalidAffectorCapabilityMode:${index}`);
    }
    if (capability.kind === 'service') {
      if (!nonEmptyString(capability.id)) throw new Error(`InvalidAffectorServiceCapability:${index}`);
    } else if (capability.kind === 'graph') {
      if (!nonEmptyString(capability.graphId) || !nonEmptyString(capability.nodeId)) {
        throw new Error(`InvalidAffectorGraphCapability:${index}`);
      }
    } else if(capability.kind==='functionality'){
      if(!isProvidedFunctionality(capability))throw new Error(`InvalidAffectorProvidedFunctionality:${index}`);
    } else if(capability.kind==='information'){
      if(!isWorldInformationRef(capability.target))throw new Error(`InvalidAffectorInformationTarget:${index}`);
    } else throw new Error(`InvalidAffectorCapabilityKind:${index}`);
  }
}

/** Pure declaration checks. Resolution and ownership of business references belong to the product registry. */
export function validateAffectorBundle(pack: AffectorBundle): void {
  if (!recordFields(pack, BUNDLE_FIELDS) || (pack.label !== undefined && typeof pack.label !== 'string') ||
      !Array.isArray(pack.entries) || !pack.entries.length) throw new Error('InvalidAffectorBundle');
  validateCapabilities(pack.capabilities);
  const providers=new Set<string>();
  for(const cap of [...(pack.capabilities??[]),...pack.entries.flatMap(e=>e?.capabilities??[])])if(cap?.kind==='functionality'){
    if(!isProvidedFunctionality(cap))throw new Error('InvalidAffectorProvidedFunctionality');
    const key=JSON.stringify([functionalityHostKey(cap.host),cap.definition.id]);
    if(providers.has(key))throw new Error('DuplicateAffectorProvidedFunctionality:'+cap.definition.id);
    providers.add(key);
  }
  for (const [index, entry] of pack.entries.entries()) {
    if (!recordFields(entry, ENTRY_FIELDS) || (entry.label !== undefined && typeof entry.label !== 'string') || !Array.isArray(entry.effects)) {
      throw new Error(`InvalidAffectorEntry:${index}`);
    }
    validateCapabilities(entry.capabilities);
    for (const key of ENTRY_LIST_FIELDS) {
      if (entry[key] !== undefined && !Array.isArray(entry[key])) throw new Error(`InvalidAffectorEntryList:${index}:${key}`);
    }
    for (const effect of [...entry.effects, ...(entry.perTickEffects ?? [])]) {
      if (!effect || typeof effect !== 'object' || !describeEffectOperation(effect.op)) {
        throw new Error(`InvalidAffectorEffect:${index}`);
      }
    }
    for (const edge of entry.areaConnections ?? []) {
      if (!edge || !nonEmptyString(edge.fromAreaId) || !nonEmptyString(edge.toAreaId)
        || edge.direction !== undefined && !['oneWay','twoWay'].includes(edge.direction)) throw new Error('InvalidAffectorConnection');
    }
    for (const network of entry.areaTransitNetworks ?? []) {
      if (!network || !nonEmptyString(network.name) || !Array.isArray(network.areaIds)
        || network.areaIds.some(id => !nonEmptyString(id))) throw new Error('InvalidAffectorTransitNetwork');
    }
    for (const flow of entry.flows ?? []) {
      if (!flow || !nonEmptyString(flow.resource) || typeof flow.value === 'number' && !Number.isFinite(flow.value)) {
        throw new Error(`InvalidAffectorFlow:${index}`);
      }
      if (flow.lane !== undefined && flow.lane !== 'product' && flow.lane !== 'extra') throw new Error('InvalidAffectorFlowLane');
      if (flow.target) {
        if (!['root', 'spot', 'area', 'init'].includes(flow.target.kind)) throw new Error('InvalidAffectorFlowTarget');
        if (flow.target.kind !== 'root' && (!nonEmptyString(flow.target.id) || flow.target.id === '*')) throw new Error('InvalidAffectorFlowTarget');
      }
      if (flow.lane === 'product' && flow.target?.kind !== 'spot') throw new Error('AffectorProductRequiresSpot');
    }
    for (const row of entry.zoneModifiers ?? []) {
      if (!row?.target || !['tag', 'entity'].includes(row.target.kind) || !['flat', 'mul', 'custom', 'bound'].includes(row.category)
        || (row.target.kind === 'entity' && !row.target.ref)
        || (row.target.kind === 'tag' && !Array.isArray(row.target.tag))) {
        throw new Error(`InvalidAffectorZoneTarget:${index}`);
      }
      if (row.target.kind === 'entity' && (row.target.ref.kind === 'enhancement'
        || (row.target.ref.kind === 'global' && row.target.ref.id !== '*'))) {
        throw new Error(`InvalidAffectorZoneTarget:${index}`);
      }
      if (typeof row.value === 'number' && !Number.isFinite(row.value)) throw new Error('InvalidAffectorZoneValue');
      if (row.category === 'custom' && !nonEmptyString(row.multiplierId)) throw new Error('AffectorCustomZoneRequiresGroup');
      if (row.min !== undefined && !Number.isFinite(row.min) || row.max !== undefined && !Number.isFinite(row.max)
        || (row.min ?? -Infinity) > (row.max ?? Infinity)) throw new Error('InvalidAffectorZoneBound');
    }
  }
}

export function validateWearableAffectorRule(pack: AffectorBundle): void {
  validateAffectorBundle(pack);
  if (pack.entries.some(entry => entry.effects.some(effect => !DECLARATIVE_EFFECT_OPS.has(effect.op)))) {
    throw new Error(`AffectorWearableHasActivationReward:${pack.label ?? ""}`);
  }
}
