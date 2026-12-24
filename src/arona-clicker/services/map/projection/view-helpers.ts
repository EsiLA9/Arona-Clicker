import type { MapWorkspaceNodeView } from '../../../contracts/runtime/map-run-query';
import type { GameplayMapActionDef, GameplayMapActivityDef, GameplayMapNodeDef } from '../../../../data-services/contracts/gameplay-map';
import { normalizeMapActionEffects } from '../../../../data-services/normalization/gameplay-map-effect-program';
import type { MapRunEncounterSourceTarget } from '../../../contracts/map/map-run';
import { summarizeMapActionEffects, type MapEffectSummaryContext } from '../map-effect-summary';
import type { MapRelationScope, MapTargetRef, MapUnitRef } from '../../../contracts/map/map-relations';
import type { MapRunCardRef } from '../../../contracts/map/map-cards';

export function mapActivityTitle(activity: GameplayMapActivityDef): string {
  return activity.title ?? activity.encounter?.title ?? activity.shop?.title ?? activity.id;
}

export function mapNodeActivityTitles(node: GameplayMapNodeDef): readonly string[] {
  return Object.freeze((node.activities ?? []).map(mapActivityTitle));
}

export function projectMapNode(node: GameplayMapNodeDef): MapWorkspaceNodeView {
  const activityTitles = mapNodeActivityTitles(node);
  return Object.freeze({
    id: node.id, title: node.title,
    ...(node.description === undefined ? {} : { description: node.description }),
    hasEncounter: node.encounter !== undefined || (node.activities?.length ?? 0) > 0,
    ...(activityTitles.length ? { activityTitles } : {}),
  });
}

export function relationTarget(
  scope: MapRelationScope,
  target: MapRunEncounterSourceTarget | null | undefined,
  targetCard?: MapRunCardRef | null,
): MapTargetRef | null {
  if (targetCard) return targetCard;
  if (!target) return null;
  return target.kind === 'partyCharacter'
    ? relationUnit(scope, 'partyCharacter', target.characterId)
    : relationUnit(scope, 'enemy', target.enemyId);
}

export function summarizeProgramAction(
  action: GameplayMapActionDef,
  context: MapEffectSummaryContext,
) {
  if (action.effectProgram === undefined) return undefined;
  try {
    return summarizeMapActionEffects(normalizeMapActionEffects(action), context);
  } catch {
    return undefined;
  }
}

export function relationUnit(scope: MapRelationScope, kind: MapUnitRef['kind'], id: string): MapUnitRef {
  return Object.freeze({ scope, kind, id });
}
