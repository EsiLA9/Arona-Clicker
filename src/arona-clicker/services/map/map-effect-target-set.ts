import type { MapEffectActorIdentity, MapEffectHpState, MapEffectPlannerOptions, MapEffectRandomState, MapEffectRandomTrace } from '../../contracts/map/map-effects';
import { GAMEPLAY_MAP_EFFECT_LIMITS, type GameplayMapEffectTargetSetDef } from '../../../data-services/contracts/gameplay-map-effects';
import { MapEffectRandomError, sampleMapEffectRandomSubset } from './gameplay-b-effect-rng';
import { MapEffectPlanError, identityKey, validHp } from './map-effect-planner-shared';

/** Computes the next selected set and detached RNG cursor; only caller can install it. */
export function resolveEffectTargetSet(
  selector: GameplayMapEffectTargetSetDef, path: string,
  input: Pick<MapEffectPlannerOptions['input'], 'actionId' | 'targetOrder'>,
  hp: Readonly<Record<string, MapEffectHpState>>, effectRandomState: MapEffectRandomState | undefined,
): {readonly identities: readonly MapEffectActorIdentity[]; readonly random?: MapEffectRandomTrace; readonly nextRandomState?: MapEffectRandomState} {
  if (selector.order === 'random' && (!Number.isSafeInteger(selector.limit) || selector.limit! < 1
    || selector.limit! > GAMEPLAY_MAP_EFFECT_LIMITS.targetSetSize)) {
    throw new MapEffectPlanError(`Action "${input.actionId}" random TargetSet at ${path} requires limit 1..${GAMEPLAY_MAP_EFFECT_LIMITS.targetSetSize}`);
  }
  const kind = selector.side === 'party' ? 'partyCharacter' : 'enemy';
  const ids = input.targetOrder?.[selector.side] ?? Object.keys(hp)
    .filter(key => key.startsWith(`${kind}:`)).map(key => key.slice(kind.length + 1));
  const seen = new Set<string>();
  const candidates = ids.flatMap(id => {
    const identity: MapEffectActorIdentity = { kind, id };
    const key = identityKey(identity);
    if (seen.has(key)) return [];
    seen.add(key);
    const state = validHp(hp[key], identity, input.actionId);
    if ((selector.filter ?? 'living') === 'living' && state.current === 0) return [];
    return [{ identity, state }];
  });
  if (selector.order === 'hpRatioAscending' || selector.order === 'hpRatioDescending') {
    const direction = selector.order === 'hpRatioAscending' ? 1 : -1;
    candidates.sort((left, right) => {
      const a = BigInt(left.state.current) * BigInt(right.state.cap);
      const b = BigInt(right.state.current) * BigInt(left.state.cap);
      return (a < b ? -1 : a > b ? 1 : 0) * direction;
    });
  }
  if (selector.order !== 'random' && selector.limit === undefined && candidates.length > GAMEPLAY_MAP_EFFECT_LIMITS.targetSetSize) {
    throw new MapEffectPlanError(`Action "${input.actionId}" TargetSet exceeds ${GAMEPLAY_MAP_EFFECT_LIMITS.targetSetSize} members without an explicit limit`);
  }
  if (selector.order === 'random') {
    if (!effectRandomState) {
      throw new MapEffectPlanError(`Action "${input.actionId}" has no Effect Random state for random TargetSet at ${path}`);
    }
    const before = effectRandomState;
    try {
      const sampled = sampleMapEffectRandomSubset(candidates.map(candidate => candidate.identity),
        Math.min(selector.limit!, candidates.length), before);
      return {
        identities: sampled.values,
        nextRandomState: sampled.state,
        random: { algorithm: before.algorithm, seed: before.seed, cursorBefore: before.cursor, cursorAfter: sampled.state.cursor },
      };
    } catch (error) {
      if (error instanceof MapEffectRandomError) {
        throw new MapEffectPlanError(`Action "${input.actionId}" random TargetSet at ${path}: ${error.message}`);
      }
      throw error;
    }
  }
  return { identities: candidates.slice(0, selector.limit ?? GAMEPLAY_MAP_EFFECT_LIMITS.targetSetSize).map(candidate => candidate.identity) };
}
