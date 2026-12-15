import type {
  AffectorBindRequest, AffectorHostRef, AffectorOwnerSelector, AffectorPackDef, AffectorPackRef,
  AffectorScope, AffectorSourceKey,
} from '../../engine/contracts/affector';
import type { TimedAffectorEffectValue, TimedAffectorRequest } from '../../engine/contracts/timed-affector';
import type { Effect, TriggerDef } from '../../engine/types';
import { assertTimedRuleTargets, decodeTimedAffectorTemplate, endOfGrant } from '../../engine/effect/timed-affector';
import type { SpotFunctionalityView } from '../../engine/contracts/spot-functionality-query';
import { selectAffectorOwner, validateAffectorPackDefinition, validateWearableAffectorRule, type AffectorOwnedSourceProvider } from '../../engine/effect/affector-engine';
import { Expr, value } from '../../engine/types';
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
  validateWearable: (rule: AffectorPackRef) => void,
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
    validateTimedBinding(request, initId) { validateTimedBinding(registry, request, initId); },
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

/** This gate is shared by live issuance and the isolated restore adapter. */
export function validateTimedBinding(registry: Registry, request: TimedAffectorRequest, initId: string): void {
  const world = timedGrantWorld(registry, request);
  if (world && world !== initId) throw new Error('TimedAffectorTargetOutsideWorld');
  const [owner, slot, equipment] = request.source.owner;
  switch (request.source.family) {
    case 'trigger':
      if (request.source.ownerScope.kind !== 'init' || request.terms.binding !== 'independentOfOwner'
        || !['global', 'init', 'reaction'].includes(owner) || request.source.owner.length < 2) {
        throw new Error('TimedAffectorUnknownSource');
      }
      break;
    case 'inventory':
      if (request.source.owner.length !== 1 || request.source.ownerScope.kind !== 'init' || !registry.items.has(owner)) throw new Error('TimedAffectorUnknownSource');
      break;
    case 'enhancementOwn': case 'enhancementFn': {
      const definition = registry.enhancements.get(owner);
      if (request.source.owner.length !== 1 || !definition
        || (definition.attachment?.kind === 'global') !== (request.source.ownerScope.kind === 'account')) throw new Error('TimedAffectorUnknownSource');
      break;
    }
    case 'equipped':
      if (request.source.owner.length !== 3 || slot !== 'color' || !registry.characterVariants.has(owner) || !registry.colorEquipments.has(equipment)
        || (registry.characterScopeOf('roster') !== 'init') !== (request.source.ownerScope.kind === 'account')) throw new Error('TimedAffectorUnknownSource');
      break;
    case 'spotOwn': {
      const definition = registry.spots.get(owner);
      if (request.source.owner.length !== 1 || !definition || hostWorld(registry, 'spot', owner) !== initId
        || Boolean(definition.global) !== (request.source.ownerScope.kind === 'account')) throw new Error('TimedAffectorUnknownSource');
      break;
    }
    default: throw new Error('TimedAffectorUnknownSource');
  }
}

/**
 * Check only author-declared grants that can be reached by the prepared Trigger system.
 * Current eligibility, conditional branches, actual Init, stack, serial and frame are determined later.
 */
export function validateAuthoredTimedTriggerGrants(registry: Registry, affectors: readonly AffectorPackDef[], triggers: readonly TriggerDef[]): void {
  const named = new Map(affectors.map(rule => [rule.id, rule]));
  function check(owner: string, effects: readonly Effect[], allowedInits?: readonly string[]): void {
    for (const [index, effect] of effects.entries()) {
      if (effect.op !== 'applyAffector') continue;
      try {
        const template = decodeTimedAffectorTemplate(effect.value);
        if (template.binding !== 'independentOfOwner') throw new Error('TimedTriggerCannotProveARequiredHolder');
        const rule = named.get(effect.target);
        if (!rule) throw new Error(`UnboundAffectorRule:${effect.target}`);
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
export function validateOwnedAffectorContent(registry: Registry, effectiveRules: readonly AffectorPackDef[]): void {
  const rules = new Map(effectiveRules.map(rule => [rule.id, rule]));
  function resolve(ref: AffectorPackRef): AffectorPackDef {
    const rule = typeof ref === 'string' ? rules.get(ref) : ref;
    if (!rule) throw new Error(`UnboundAffectorRule:${ref}`);
    validateAffectorPackDefinition(rule);
    validateRuleTargets(registry, rule);
    return rule;
  }
  for (const rule of rules.values()) resolve(rule);
  for (const item of registry.items.values()) for (const ref of item.affectorPackIds ?? []) resolve(ref);
  for (const enhancement of registry.enhancements.values()) {
    for (const ref of enhancement.affectorPackIds ?? []) resolve(ref);
    validateFunctions(registry, enhancement.id, enhancement.addsFunctionalities ?? []);
  }
  for (const spot of registry.spots.values()) validateFunctions(registry, spot.id, spot.functionalities ?? []);
  for (const equipment of registry.colorEquipments.values()) {
    if ('effects' in equipment) throw new Error(`ObsoleteColorEquipmentEffects:${equipment.id}`);
    const grants = new Set<string>();
    for (const grant of equipment.whileEquipped ?? []) {
      if (!grant.grantKey?.trim() || grants.has(grant.grantKey)) throw new Error(`DuplicateOrEmptyWearableGrant:${equipment.id}`);
      grants.add(grant.grantKey);
      validateWearableAffectorRule(resolve(grant.rule));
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
      validateAffectorPackDefinition(rule);
      for (const entry of rule.entries) for (const flow of entry.flows ?? []) requireResource(registry, flow.resource);
    }
  }
}

function requireResource(registry: Registry, id: string): void {
  if (registry.resourceDisplays.size && !registry.resourceDisplays.has(id)) throw new Error(`UnknownAffectorResource:${id}`);
}

function validateRuleTargets(registry: Registry, pack: AffectorPackDef): void {
  function requireTarget(kind: string, id: string): void {
    const table = kind === 'spot' ? registry.spots : kind === 'area' ? registry.areas : kind === 'init' ? registry.inits : undefined;
    if (id !== '*' && table && !table.has(id)) throw new Error(`UnknownAffectorTarget:${kind}:${id}`);
  }
  for (const entry of pack.entries) {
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
  validateWearable: (rule: AffectorPackRef) => void,
): AffectorBindRequest[] {
  const wanted = (family: string) => selectors.some(selector => !selector.family || selector.family === family);
  const out: AffectorBindRequest[] = [];
  const append = (source: AffectorSourceKey, rule: AffectorPackRef, host: AffectorHostRef) => {
    if (selectAffectorOwner(selectors, source, host)) out.push({ host, source, rule });
  };
  const appendRefs = (family: string, id: string, refs: readonly AffectorPackRef[] | undefined, ownerScope: AffectorSourceKey['ownerScope'],
    hostKind: string) => {
    for (const rule of refs ?? []) {
      append({ ownerScope, family, owner: [id], grantKey: typeof rule === 'string' ? rule : rule.id }, rule, { kind: hostKind, id });
    }
  };
  if (wanted('inventory')) {
    for (const id of keysFor(selectors, 'inventory', Object.keys(state.inventory))) {
      if ((state.inventory[id] ?? 0) > 0) appendRefs('inventory', id, registry.items.get(id)?.affectorPackIds, scope.world, 'item');
    }
  }
  if (wanted('enhancementOwn')) {
    const unlocked = new Set(state.unlockedEnhancements);
    for (const id of keysFor(selectors, 'enhancementOwn', state.unlockedEnhancements)) {
      if (!unlocked.has(id)) continue;
      const def = registry.enhancements.get(id);
      appendRefs('enhancementOwn', id, def?.affectorPackIds, def?.attachment?.kind === 'global' ? { kind: 'account' } : scope.world, 'enhancement');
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
          family, owner: [owner], grantKey: fn.id,
        };
        if (selectAffectorOwner(selectors, source, spotHost(id))) append(source, spotRule(id, owner, fn), spotHost(id));
      }
    }
  }

  if (wanted('equipped')) {
    const account = registry.characterScopeOf('roster') !== 'init';
    for (const id of keysFor(selectors, 'equipped', Object.keys(state.roster ?? {}))) {
      const passive = equipment.passivesOf(state, id);
      if (!passive?.active || !registry.characterVariants.has(id)) continue;
      const seen = new Set<string>();
      for (const grant of passive.grants) {
        if (!grant.grantKey?.trim() || seen.has(grant.grantKey)) throw new Error(`DuplicateOrEmptyWearableGrant:${passive.equipmentId}`);
        seen.add(grant.grantKey);
        validateWearable(grant.rule);
        append({ ownerScope: account ? { kind: 'account' } : scope.world, family: 'equipped',
          owner: [id, 'color', passive.equipmentId], grantKey: grant.grantKey }, grant.rule, { kind: 'character', id });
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

function spotRule(spotId: string, ownerId: string, fn: SpotFunctionalityView): AffectorPackDef {
  if (!fn.resource || !fn.id?.trim()) throw new Error(`InvalidSpotFunctionality:${ownerId}:${fn.id}`);
  const start = fn.startLevel ?? 0;
  if (!Number.isSafeInteger(start) || start < 0) throw new Error(`InvalidSpotFunctionalityStartLevel:${ownerId}:${fn.id}`);
  if (fn.kind === 'linearYield' && (fn.amountPerLevel === undefined || !Number.isFinite(fn.amountPerLevel))) {
    throw new Error(`InvalidSpotFunctionalityAmount:${ownerId}:${fn.id}`);
  }
  if (fn.kind === 'flow' && fn.amount === undefined) throw new Error(`InvalidSpotFunctionalityAmount:${ownerId}:${fn.id}`);
  const amount = fn.kind === 'flow' ? fn.amount! : Expr.mul(
    Expr.max(Expr.sub(Expr.val(value('spotLevel', { spot: spotId })), Expr.const(start)), Expr.const(0)),
    Expr.const(fn.amountPerLevel!),
  );
  return {
    id: JSON.stringify(['spotFunctionality', ownerId, fn.id]),
    entries: [{
      id: fn.id, condition: fn.condition, effects: [],
      flows: [{ resource: fn.resource, value: amount, target: { kind: 'spot', id: spotId }, lane: fn.productionLane ?? 'extra' }],
    }],
  };
}
