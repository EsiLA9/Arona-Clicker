import type { OperationEventDef, OperationSceneDef } from '../../contracts/operation/operation';
import {
  getCurrentLocationDefinition,
  getNextOperationSceneId,
  getOperationSceneDefinitions,
  isOperationPredicateSatisfied,
} from './operation-progress-evaluator';
import { OperationRuntimeError, advanceTimelineSequence, type MutableRun } from './operation-run-model';

export function currentSceneDefinition(
  event: OperationEventDef,
  run: Pick<MutableRun, 'currentLocationId' | 'locationProgress'>,
): { readonly location: NonNullable<ReturnType<typeof getCurrentLocationDefinition>>; readonly scene: OperationSceneDef } | null {
  const location = getCurrentLocationDefinition(event, run.currentLocationId);
  const progress = run.locationProgress[run.currentLocationId];
  if (!location || !progress) return null;
  const sceneId = getNextOperationSceneId(location, progress);
  if (!sceneId) return null;
  const scene = getOperationSceneDefinitions(location).find(candidate => candidate.id === sceneId);
  return scene ? { location, scene } : null;
}

export function sceneActionBatchesUsed(
  run: Pick<MutableRun, 'locationProgress'>,
  location: NonNullable<ReturnType<typeof getCurrentLocationDefinition>>,
  scene: OperationSceneDef,
): number {
  const progress = run.locationProgress[location.id];
  if (!progress) return 0;
  return location.scenes !== undefined
    ? progress.sceneActionBatchesUsedByScene?.[scene.id] ?? 0
    : progress.sceneActionBatchesUsed ?? 0;
}

export function setSceneActionBatchesUsed(
  run: MutableRun,
  location: NonNullable<ReturnType<typeof getCurrentLocationDefinition>>,
  scene: OperationSceneDef,
  used: number,
): void {
  const progress = run.locationProgress[location.id];
  if (!progress) throw new OperationRuntimeError(['current Location progress is missing']);
  if (location.scenes !== undefined) {
    if (!progress.sceneActionBatchesUsedByScene) progress.sceneActionBatchesUsedByScene = {};
    progress.sceneActionBatchesUsedByScene[scene.id] = used;
  } else {
    progress.sceneActionBatchesUsed = used;
  }
}

export function eventContentForCurrentScene(
  event: OperationEventDef,
  run: MutableRun,
): OperationEventDef | null {
  const resolved = currentSceneDefinition(event, run);
  if (!resolved) return null;
  if (resolved.location.scenes === undefined) return event;
  const scopedLocation = {
    ...resolved.location,
    enabledActionIds: resolved.scene.enabledActionIds ?? resolved.location.enabledActionIds,
    actionMode: resolved.scene.actionMode,
    sceneActions: resolved.scene.sceneActions,
    sceneActionBatches: resolved.scene.sceneActionBatches,
    sceneActionChoice: resolved.scene.sceneActionChoice,
    purchaseOffers: resolved.scene.purchaseOffers,
  };
  return {
    ...event,
    locations: event.locations.map(location => location.id === scopedLocation.id ? scopedLocation : location),
  };
}

export function completeCurrentSceneAfterCommit(
  run: MutableRun,
  definition: OperationEventDef,
  sceneId: string,
): boolean {
  const location = getCurrentLocationDefinition(definition, run.currentLocationId);
  const progress = run.locationProgress[run.currentLocationId];
  const scene = location?.scenes?.find(candidate => candidate.id === sceneId);
  if (!location?.scenes || !progress || !scene?.completion) return false;
  if (!isOperationPredicateSatisfied(run.eventState, scene.completion)) return false;
  const completed = progress.completedSceneIds ?? (progress.completedSceneIds = []);
  if (completed.includes(scene.id)) return false;
  completed.push(scene.id);
  return true;
}

export function hasLocationEntryCostRules(definition: OperationEventDef): boolean {
  return definition.locations.some(location => location.costGain !== undefined || location.maxCarryCost !== undefined);
}

export function applyLocationEntryCost(run: MutableRun, locationId: string, definition: OperationEventDef): void {
  const location = getCurrentLocationDefinition(definition, locationId);
  const gain = location?.costGain ?? 0;
  if (gain === 0 && !run.locationEntryCostHistory) return;
  const history = run.locationEntryCostHistory ?? (run.locationEntryCostHistory = []);
  const progress = run.locationProgress[locationId];
  if (!progress) throw new OperationRuntimeError(['Location progress is missing while applying entry Cost']);
  const before = run.playerRouteState.playerCost;
  const after = before + gain;
  if (!Number.isFinite(after) || after > Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['Location costGain exceeds the safe PlayerCost range']);
  }
  run.playerRouteState.playerCost = after;
  if (!Number.isSafeInteger(history.length + 1)) throw new OperationRuntimeError(['Location entry Cost history cannot advance safely']);
  history.push({
    timelineSequence: advanceTimelineSequence(run),
    visitSequence: history.length + 1,
    locationId,
    visitCount: progress.visitCount,
    costGain: gain,
    balanceBefore: before,
    balanceAfter: after,
  });
}
