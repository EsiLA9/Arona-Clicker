import {validateInformationTargetReference} from '../../data-services/registry/world-reveal-validation';
import {checkAtlasGrant} from '../../data-services/registry/area-map-validation';
import {areaOnly} from '../../data-services/contracts/area-map';
import { spotYieldExpression } from '../services/world/spot-yield-expression';
import type {
  AffectorBindRequest, AffectorHostRef, AffectorOwnerSelector, AffectorBundle,
  AffectorScope, AffectorSourceKey,
} from '../../engine/contracts/affector';
import type { TimedAffectorEffectValue, TimedAffectorRequest } from '../../engine/contracts/timed-affector';
import { stableSerialize } from '../../engine/core/anonymous-id';
import type { Effect, TriggerDef, ConditionGroup } from '../../engine/types';
import { assertTimedRuleTargets, decodeTimedAffectorTemplate, endOfGrant, timedRuleSignature } from '../../engine/effect/timed-affector';
import type { SpotFunctionalityView } from '../../engine/contracts/spot-functionality-query';
import { selectAffectorOwner, type AffectorOwnedSourceProvider } from '../../engine/effect/affector-engine';
import { normalizeOwnedAffectorRules, normalizeWearableAffectorRules, type NormalizedAffectorRule } from '../../engine/contracts/affector-normalize';
import { validateAffectorBundle, validateWearableAffectorRule } from '../../engine/contracts/affector-validation';
import type { ColorEquipmentSystem } from '../services/progression/color-equipment-system';
import type { SpotFunctionalitySystem } from '../services/world/spot-functionality';
import type { Registry } from '../../data-services/registry/registry';
import type { PlayerState } from '../types/state';

const spotHost = (id: string): AffectorHostRef => ({ kind: 'spot', id });
const worldFamilies = ['spotOwn', 'enhancementFn'] as const;

/** Each caller names the facts it is authorized to reconcile, including an empty new slot. */
export function createOwnedAffectorSources(
  registry: Registry,
  functionalities: SpotFunctionalitySystem,
  equipment: ColorEquipmentSystem,
  readState: () => PlayerState,
  validateWearable: (rule: AffectorBundle) => void,
  readTriggers: () => readonly TriggerDef[],
): AffectorOwnedSourceProvider {
  return {
    eventTypes: [
      'itemCollected', 'spotLevelChanged', 'spotDefinitionChanged', 'spotTagChanged',
      'enhancementAdded', 'enhancementRemoved', 'characterProgressChanged', 'equipmentCollected',
    ],
    select(event) {
      switch (event.type) {
        case 'itemCollected': return [{ family: 'inventory', ownerPrefix: [event.itemId] }];
        case 'spotLevelChanged':
        case 'spotDefinitionChanged':
        case 'spotTagChanged': return worldFamilies.map(family => ({ family, host: spotHost(event.spotId) }));
        case 'enhancementAdded':
        case 'enhancementRemoved': return ['enhancementOwn', 'enhancementFn'].map(family =>
          ({ family, ownerPrefix: [event.enhancementId] }));
        case 'characterProgressChanged':
          return event.domain === 'colorEquipment' ? [{ family: 'equipped', ownerPrefix: [event.variantId, 'color'] }] : [];
        case 'equipmentCollected': return [{ family: 'equipped' }];
        default: return [];
      }
    },
    expected(scope, selectors) {
      return expectedOwnedMounts(registry, functionalities, equipment, readState(), scope, selectors, validateWearable);
    },
    flowResources() {
      const out = new Set<string>();
      for (const spot of registry.spots.values()) for (const fn of spot.functionalities ?? []) {
        if ((fn.kind === 'flow' || fn.kind === 'linearYield') && fn.resource) out.add(fn.resource);
      }
      for (const enh of registry.enhancements.values()) for (const fn of enh.addsFunctionalities ?? []) {
        if ((fn.kind === 'flow' || fn.kind === 'linearYield') && fn.resource) out.add(fn.resource);
      }
      return [...out];
    },
    validate(pack) { validateRuleTargets(registry, pack); },
    validateTimedBinding(request, initId) { validateTimedBinding(registry, request, initId, readTriggers()); },
    hasTimedOwner(source) { return timedAffectorOwnerPresent(readState(), source); },
  };
}

export type TimedAffectorHolderFacts = Pick<PlayerState,
  'inventory' | 'unlockedEnhancements' | 'roster' | 'equipmentsOwned' | 'spotLevels'>;

/** Accepts proposed/parked facts; it has no reference to the live state owner. */
export function timedAffectorOwnerPresent(state: TimedAffectorHolderFacts, source: AffectorSourceKey): boolean {
  const [owner, , item] = source.owner;
  switch (source.family) {
    case 'inventory': return (state.inventory[owner] ?? 0) > 0;
    case 'enhancementOwn': case 'enhancementFn': return state.unlockedEnhancements.includes(owner);
    case 'equipped': return state.roster?.[owner]?.colorEquipment === item && state.equipmentsOwned?.includes(item) === true;
    case 'spotOwn': return (state.spotLevels[owner] ?? 0) > 0;
    default: return false;
  }
}

function hostWorld(registry: Registry, kind: 'spot' | 'area' | 'init', id: string): string | undefined {
  if (kind === 'init') return registry.inits.has(id) ? id : undefined;
  if (kind === 'area') return registry.areas.get(id)?.initId;
  const spot = registry.spots.get(id);
  return spot ? registry.areas.get(spot.areaId)?.initId : undefined;
}

/** Material-only check used before binding as well as at issuance and restore. */
function timedGrantWorld(registry: Registry, spec: Pick<TimedAffectorEffectValue, 'host' | 'target'>): string | undefined {
  const { kind, id } = spec.host;
  const world = kind === 'spot' || kind === 'area' || kind === 'init' ? hostWorld(registry, kind, id) : undefined;
  const validHost = kind === 'item' ? registry.items.has(id)
    : kind === 'character' ? registry.characterVariants.has(id)
    : kind === 'enhancement' ? registry.enhancements.has(id) : world !== undefined;
  if (!validHost) throw new Error('TimedAffectorUnknownHost');
  if (spec.target.kind === 'root') return world;
  const targetWorld = hostWorld(registry, spec.target.kind, spec.target.id);
  if (!targetWorld) throw new Error('TimedAffectorUnknownTarget');
  if (world && targetWorld !== world) throw new Error('TimedAffectorTargetOutsideWorld');
  return targetWorld;
}

/**
 * A migration proof for continuous bundled data. Old entries may contain several
 * independent contributions; moving each into its own entry must not alter the
 * order, condition, data or top-level extra. Complex legacy any-entry capabilities
 * and entry activation/periodic operations deliberately have no migration proof.
 */
function continuousRuleShape(rule: AffectorBundle): string | undefined {
  if ((rule.capabilities?.length ?? 0) > 0 && rule.entries.length !== 1) return undefined;
  const rows: unknown[] = [];
  for (const entry of rule.entries) {
    if (entry.perTickEffects?.length || entry.effects.some(effect => !['setSpotMaxLevel', 'removeSpotMaxLevel'].includes(effect.op))) return undefined;
    for (const [kind, values] of [
      ['effect', entry.effects], ['flow', entry.flows], ['modifier', entry.zoneModifiers],
      ['connection', entry.areaConnections], ['network', entry.areaTransitNetworks],
      ['capability', [...(entry.capabilities ?? []), ...(rule.capabilities ?? [])]],
    ] as const) {
      for (const value of values ?? []) rows.push([entry.condition ?? null, entry.extra ?? null, kind, value]);
    }
  }
  return stableSerialize([rule.extra ?? null, rows]);
}

/** This gate is shared by live issuance and the isolated restore adapter. */
export function timedTriggerDeclaration(registry: Registry, triggers: readonly TriggerDef[], origin: readonly string[]): {
  effects: readonly Effect[]; originMod: string; availableInits?: readonly string[];
} {
  const [family, owner, id] = origin;
  if (family === 'global' && origin.length === 2) {
    const trigger = triggers.find(row => row.id === owner);
    const originMod = registry.triggerOwnerOf(owner);
    if (trigger && originMod) return { effects: trigger.effects, originMod };
  } else if (family === 'init' && origin.length === 3) {
    const trigger = registry.inits.get(owner)?.triggers?.find(row => row.id === id);
    if (trigger) return { effects: trigger.effects, originMod: registry.initOwnerOf(owner) ?? 'base', availableInits: [owner] };
  } else if (family === 'reaction' && origin.length === 3) {
    const entry = registry.storyEntries.get(owner);
    const reaction = entry?.reactions?.find(row => row.id === id);
    if (reaction) return { effects: reaction.effects, originMod: registry.storyEntryOwnerOf(owner) ?? 'base', availableInits: entry?.availableInits };
  }
  throw new Error('TimedAffectorUnknownSource');
}

export function validateTimedBinding(registry: Registry, request: TimedAffectorRequest, initId: string, triggers: readonly TriggerDef[]): void {
  const world = timedGrantWorld(registry, request);
  if (world && world !== initId) throw new Error('TimedAffectorTargetOutsideWorld');
  const [owner, slot, equipment] = request.source.owner;
  const index = Number(request.source.grantKey);
  const numericIndex = Number.isSafeInteger(index) && index >= 0 && String(index) === request.source.grantKey;
  if (!numericIndex && !/^bundle:(0|[1-9][0-9]*)$/.test(request.source.grantKey)) throw new Error('TimedAffectorUnknownDeclaration');
  let declaration: AffectorBundle | undefined, originMod: string | undefined;
  const locate = (rules: readonly NormalizedAffectorRule[]): AffectorBundle | undefined => {
    const exact = rules.find(row => row.grantKey === request.source.grantKey);
    if (exact && timedRuleSignature(exact.rule) === timedRuleSignature(request.rule)) return exact.rule;
    // An old array address can have moved to the grouped field during format migration.
    // Only an unambiguous equivalent declaration of the same authenticated owner can verify it.
    if (!numericIndex) return undefined;
    const signature = continuousRuleShape(request.rule);
    if (!signature) return undefined;
    const matches = rules.filter(row => continuousRuleShape(row.rule) === signature);
    return matches.length === 1 ? request.rule : undefined;
  };
  switch (request.source.family) {
    case 'trigger': {
      if (!numericIndex) throw new Error('TimedAffectorUnknownDeclaration');
      if (request.source.ownerScope.kind !== 'init' || request.terms.binding !== 'independentOfOwner') throw new Error('TimedAffectorUnknownSource');
      const source = timedTriggerDeclaration(registry, triggers, request.source.owner);
      if (source.availableInits?.length && !source.availableInits.includes(initId)) throw new Error('TimedAffectorTargetOutsideWorld');
      const effect = source.effects[index];
      if (effect?.op !== 'applyAffector' || effect.target) throw new Error('TimedAffectorUnknownDeclaration');
      const { host, target, rule, ...terms } = decodeTimedAffectorTemplate(effect.value);
      if (stableSerialize({ host, target, terms }) !== stableSerialize({ host: request.host, target: request.target,
          terms: { stackGroup: request.terms.stackGroup, policy: request.terms.policy, duration: request.terms.duration, binding: request.terms.binding } })) {
        throw new Error('TimedAffectorDeclarationChanged');
      }
      declaration = rule; originMod = source.originMod;
      break;
    }
    case 'inventory':
      if (request.source.owner.length !== 1 || request.source.ownerScope.kind !== 'init' || request.host.kind !== 'item' || request.host.id !== owner) throw new Error('TimedAffectorUnknownSource');
      declaration = locate(normalizeOwnedAffectorRules(registry.items.get(owner))); originMod = registry.itemOwnerOf(owner); break;
    case 'enhancementOwn': {
      const definition = registry.enhancements.get(owner);
      if (request.source.owner.length !== 1 || !definition || request.host.kind !== 'enhancement' || request.host.id !== owner
        || (definition.attachment?.kind === 'global') !== (request.source.ownerScope.kind === 'account')) throw new Error('TimedAffectorUnknownSource');
      declaration = locate(normalizeOwnedAffectorRules(definition)); originMod = registry.enhancementOwnerOf(owner); break;
    }
    case 'equipped':
      if (request.source.owner.length !== 3 || slot !== 'color' || !registry.characterVariants.has(owner) || request.host.kind !== 'character' || request.host.id !== owner
        || (registry.characterScopeOf('roster') !== 'init') !== (request.source.ownerScope.kind === 'account')) throw new Error('TimedAffectorUnknownSource');
      declaration = locate(normalizeWearableAffectorRules(registry.colorEquipments.get(equipment)?.whileEquipped)); originMod = registry.colorEquipmentOwnerOf(equipment); break;
    case 'spotOwn': case 'enhancementFn': {
      if (!numericIndex) throw new Error('TimedAffectorUnknownDeclaration');
      const spot = registry.spots.get(request.host.id);
      const own = request.source.family === 'spotOwn';
      const definition = registry.enhancements.get(owner);
      const account = own ? Boolean(spot?.global) : definition?.attachment?.kind === 'global';
      if (request.source.owner.length !== 1 || request.host.kind !== 'spot' || !spot || (own && owner !== spot.id) || (!own && !definition)
        || hostWorld(registry, 'spot', spot.id) !== initId || account !== (request.source.ownerScope.kind === 'account')) throw new Error('TimedAffectorUnknownSource');
      const fn = (own ? spot.functionalities : definition?.addsFunctionalities)?.[index];
      if (fn?.kind === 'flow' || fn?.kind === 'linearYield') declaration = spotRule(spot.id, owner, fn);
      originMod = own ? registry.spotOwnerOf(owner) : registry.enhancementOwnerOf(owner); break;
    }
    default: throw new Error('TimedAffectorUnknownSource');
  }
  if (!declaration || (originMod ?? 'base') !== (request.originMod ?? 'base')
    || timedRuleSignature(declaration) !== timedRuleSignature(request.rule)) throw new Error('TimedAffectorDeclarationChanged');
  validateRuleTargets(registry,request.rule,originMod??'base');
}

/**
 * Check only author-declared grants that can be reached by the prepared Trigger system.
 * Current eligibility, conditional branches, actual Init, stack, serial and frame are determined later.
 */
export function validateAuthoredTimedTriggerGrants(registry: Registry, triggers: readonly TriggerDef[]): void {
  function check(owner: string, effects: readonly Effect[], allowedInits?: readonly string[]): void {
    for (const [index, effect] of effects.entries()) {
      if (effect.op !== 'applyAffector') continue;
      try {
        if (effect.target) throw new Error('ObsoleteTimedAffectorRuleReference');
        const template = decodeTimedAffectorTemplate(effect.value);
        if (template.binding !== 'independentOfOwner') throw new Error('TimedTriggerCannotProveARequiredHolder');
        const rule = template.rule;
        validateAffectorBundle(rule);
        validateRuleTargets(registry, rule,owner.split(':')[0]);
        assertTimedRuleTargets(rule, template.target);
        endOfGrant(1, template.duration);
        const world = timedGrantWorld(registry, template);
        if (world && allowedInits?.length && !allowedInits.includes(world)) throw new Error('TimedAffectorTargetOutsideWorld');
      } catch (error) {
        throw new Error(`TimedGrantBinding:${owner}/effects/${index}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
  for (const trigger of triggers) check(trigger.id, trigger.effects);
  for (const init of registry.inits.values()) {
    for (const trigger of init.triggers ?? []) check(`${init.id}/${trigger.id}`, trigger.effects, [init.id]);
  }
  for (const entry of registry.storyEntries.values()) {
    for (const reaction of entry.reactions ?? []) check(`${entry.id}/${reaction.id}`, reaction.effects, entry.availableInits);
  }
}

/** Candidate-only linker. It checks the winning definitions before any ownership is activated. */
export function validateOwnedAffectorContent(registry: Registry): void {
  function validate(rule: AffectorBundle): void {
    validateAffectorBundle(rule);
    validateRuleTargets(registry, rule);
  }
  for (const item of registry.items.values()) for (const { rule } of normalizeOwnedAffectorRules(item)) validate(rule);
  for (const enhancement of registry.enhancements.values()) {
    for (const { rule } of normalizeOwnedAffectorRules(enhancement)) validate(rule);
    validateFunctions(registry, enhancement.id, enhancement.addsFunctionalities ?? []);
  }
  for (const spot of registry.spots.values()) validateFunctions(registry, spot.id, spot.functionalities ?? []);
  for (const equipment of registry.colorEquipments.values()) {
    if ('effects' in equipment) throw new Error(`ObsoleteColorEquipmentEffects:${equipment.id}`);
    for (const { rule } of normalizeWearableAffectorRules(equipment.whileEquipped)) {
      validate(rule);
      validateWearableAffectorRule(rule);
    }
  }
}

function validateFunctions(registry: Registry, id: string, definitions: readonly SpotFunctionalityView[]): void {
  const keys = new Set<string>();
  for (const def of definitions) {
    if (!def.id?.trim() || keys.has(def.id)) throw new Error(`DuplicateOrEmptySpotFunctionality:${id}:${def.id}`);
    keys.add(def.id);
    if (def.kind === 'flow' || def.kind === 'linearYield') {
      const rule = spotRule(id, id, def);
      validateAffectorBundle(rule);
      validateRuleTargets(registry, rule);
    }
  }
}

function requireResource(registry: Registry, id: string): void {
  if (!registry.resourceDefinitions.has(id)) throw new Error(`UnknownAffectorResource:${id}`);
}

function validateRuleTargets(registry: Registry, pack: AffectorBundle,sourceMod?:string): void {
  for(const [i,grant] of [...(pack.capabilities??[]), ...pack.entries.flatMap(entry => entry.capabilities ?? [])].entries()){
    if(grant.kind==='graph')checkAtlasGrant(registry.areaMaps,grant,'capabilities['+i+']',m=>{throw Error(m)});
    if(grant.kind==='functionality')registry.validateProvidedFunctionality(grant,sourceMod);
    if(grant.kind==='information')validateInformationTargetReference(grant.target,registry.areaMaps,registry.areas,'capabilities['+i+'].target',m=>{throw Error(m)});
  }
  function requireTarget(kind: string, id: string): void {
    const table = kind === 'spot' ? registry.spots : kind === 'area' ? registry.areas : kind === 'init' ? registry.inits : undefined;
    if (id !== '*' && table && !table.has(id)) throw new Error(`UnknownAffectorTarget:${kind}:${id}`);
  }
  function requireCondition(group: ConditionGroup): void {
    if ((group.type !== 'AND' && group.type !== 'OR') || !Array.isArray(group.conditions)) throw new Error('InvalidAffectorConditionGroup');
    for (const condition of group.conditions) {
      if ('conditions' in condition) { requireCondition(condition); continue; }
      if (!['==','!=','>=','<=','>','<'].includes(condition.comparator) || !Number.isFinite(condition.value)) throw new Error('InvalidAffectorCondition');
      switch (condition.target) {
        case 'resource': requireResource(registry, condition.key); break;
        case 'spotLevel': requireTarget('spot', condition.key); break;
        case 'area': requireTarget('area', condition.key); break;
        case 'hasEnh': if (!registry.enhancements.has(condition.key)) throw new Error(`UnknownAffectorConditionEnhancement:${condition.key}`); break;
        case 'hasReadStory': case 'hasReadStoryInRun': case 'visitedStoryInChain':
          if (!registry.stories.has(condition.key)) throw new Error(`UnknownAffectorConditionStory:${condition.key}`); break;
        case 'affectionLevel': if (!registry.characterVariants.has(condition.key)) throw new Error(`UnknownAffectorConditionCharacter:${condition.key}`); break;
        case 'hasAreaMap': if (!areaOnly(registry.areaMaps.get(condition.key))) throw new Error(`UnknownAffectorConditionMap:${condition.key}`); break;
        case 'alwaysTrue': case 'flag': case 'hasTag': case 'countTags': case 'tagCount': case 'stat': case 'extra': break;
        default: throw new Error('InvalidAffectorConditionTarget');
      }
    }
  }
  for (const entry of pack.entries) {
    if (entry.condition) requireCondition(entry.condition);
    for (const edge of entry.areaConnections ?? []) { requireTarget('area', edge.fromAreaId); requireTarget('area', edge.toAreaId); }
    for (const network of entry.areaTransitNetworks ?? []) for (const area of network.areaIds) requireTarget('area', area);
    for (const flow of entry.flows ?? []) {
      requireResource(registry, flow.resource);
      if (flow.target && flow.target.kind !== 'root') requireTarget(flow.target.kind, flow.target.id);
    }
    for (const row of entry.zoneModifiers ?? []) {
      if (row.target.kind === 'entity') requireTarget(row.target.ref.kind, row.target.ref.id);
      if (row.resource) requireResource(registry, row.resource);
    }
  }
}

function expectedOwnedMounts(
  registry: Registry, functionalities: SpotFunctionalitySystem, equipment: ColorEquipmentSystem,
  state: PlayerState, scope: AffectorScope, selectors: readonly AffectorOwnerSelector[],
  validateWearable: (rule: AffectorBundle) => void,
): AffectorBindRequest[] {
  const wanted = (family: string) => selectors.some(selector => !selector.family || selector.family === family);
  const out: AffectorBindRequest[] = [];
  const append = (source: AffectorSourceKey, rule: AffectorBundle, host: AffectorHostRef, originMod: string | undefined) => {
    if (selectAffectorOwner(selectors, source, host)) out.push({ host, source, rule, originMod });
  };
  const appendRefs = (family: string, id: string, refs: readonly NormalizedAffectorRule[], ownerScope: AffectorSourceKey['ownerScope'],
    hostKind: string, originMod: string | undefined) => {
    for (const { grantKey, rule } of refs) {
      append({ ownerScope, family, owner: [id], grantKey }, rule, { kind: hostKind, id }, originMod);
    }
  };
  if (wanted('inventory')) {
    for (const id of keysFor(selectors, 'inventory', Object.keys(state.inventory))) {
      if ((state.inventory[id] ?? 0) > 0) appendRefs('inventory', id, normalizeOwnedAffectorRules(registry.items.get(id)), scope.world, 'item', registry.itemOwnerOf(id));
    }
  }
  if (wanted('enhancementOwn')) {
    const unlocked = new Set(state.unlockedEnhancements);
    for (const id of keysFor(selectors, 'enhancementOwn', state.unlockedEnhancements)) {
      if (!unlocked.has(id)) continue;
      const def = registry.enhancements.get(id);
      appendRefs('enhancementOwn', id, normalizeOwnedAffectorRules(def), def?.attachment?.kind === 'global' ? { kind: 'account' } : scope.world, 'enhancement', registry.enhancementOwnerOf(id));
    }
  }

  if (scope.world.kind === 'init' && worldFamilies.some(wanted)) {
    const ids = selectors.every(selector => selector.host)
      ? new Set(selectors.flatMap(selector => selector.host?.kind === 'spot' ? [selector.host.id] : []))
      : registry.spots.keys();
    for (const id of ids) {
      const spot = registry.spots.get(id);
      // Holding a global spot is an account fact. Its local production still occurs in its own world.
      if (!spot || registry.areas.get(spot.areaId)?.initId !== scope.world.initId) continue;
      for (const row of functionalities.sourcedDefinitionsOf(spot, state)) {
        const fn = row.definition;
        if (fn.kind !== 'flow' && fn.kind !== 'linearYield') continue;
        const family = row.source.kind === 'spot' ? 'spotOwn' : 'enhancementFn';
        const owner = row.source.id;
        const account = row.source.kind === 'spot' ? spot.global : registry.enhancements.get(owner)?.attachment?.kind === 'global';
        const source: AffectorSourceKey = {
          ownerScope: account ? { kind: 'account' } : scope.world,
          family, owner: [owner], grantKey: String((row.source.kind === 'spot' ? spot.functionalities : registry.enhancements.get(owner)?.addsFunctionalities)?.findIndex(def => def.id === fn.id)),
        };
        if (selectAffectorOwner(selectors, source, spotHost(id))) append(source, spotRule(id, owner, fn), spotHost(id), row.source.kind === 'spot' ? registry.spotOwnerOf(owner) : registry.enhancementOwnerOf(owner));
      }
    }
  }

  if (wanted('equipped')) {
    const account = registry.characterScopeOf('roster') !== 'init';
    for (const id of keysFor(selectors, 'equipped', Object.keys(state.roster ?? {}))) {
      const passive = equipment.passivesOf(state, id);
      if (!passive?.active || !registry.characterVariants.has(id)) continue;
      for (const { grantKey, rule } of normalizeWearableAffectorRules(passive.grants)) {
        validateWearable(rule);
        append({ ownerScope: account ? { kind: 'account' } : scope.world, family: 'equipped',
          owner: [id, 'color', passive.equipmentId], grantKey }, rule, { kind: 'character', id }, registry.colorEquipmentOwnerOf(passive.equipmentId));
      }
    }
  }
  return out;
}

function keysFor(selectors: readonly AffectorOwnerSelector[], family: string, fallback: readonly string[]): Iterable<string> {
  const matching = selectors.filter(selector => !selector.family || selector.family === family);
  if (matching.every(selector => selector.ownerPrefix?.length)) return new Set(matching.map(selector => selector.ownerPrefix![0]));
  return new Set(fallback);
}

function spotRule(spotId: string, ownerId: string, fn: SpotFunctionalityView): AffectorBundle {
  if (!fn.resource || !fn.id?.trim()) throw new Error(`InvalidSpotFunctionality:${ownerId}:${fn.id}`);
  const amount = spotYieldExpression(spotId, fn, ownerId);
  return {
    label: fn.id,
    entries: [{
      label: fn.id, condition: fn.condition, effects: [],
      flows: [{ resource: fn.resource, value: amount, target: { kind: 'spot', id: spotId }, lane: fn.productionLane ?? 'extra' }],
    }],
  };
}
