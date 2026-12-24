import type {
  OperationSceneActionBatchCommand,
  OperationSceneActionBatchPreview,
  OperationScenePlan,
} from '../../contracts/operation/operation-scene-action';
import type { OperationResolutionBatch } from '../../contracts/operation/operation-resolution';
import { planOperationResolution, OperationResolutionPlannerError } from './operation-resolution-planner';
import { OperationRuntimeError, frozenCopy, type RunSlot } from './operation-run-model';
import { assertCommandMatchesRun } from './operation-step-command';
import { currentSceneDefinition, eventContentForCurrentScene } from './operation-run-scene';
import { bindTacticalContentToCharacterHands, resolutionPlannerSnapshot } from './operation-run-tactical';

export function planSceneActionBatchForSlot(slot: RunSlot, command: OperationSceneActionBatchCommand): OperationResolutionBatch {
  if (slot.run.status !== 'inProgress') throw new OperationRuntimeError(['the EventRun is already terminal']);
  assertCommandMatchesRun(command, slot.run);
  if (slot.run.locationProgress[slot.run.currentLocationId]?.completed) {
    throw new OperationRuntimeError(['current Location is already complete']);
  }
  const trustedContent = slot.rules.tacticalContent;
  if (!trustedContent) throw new OperationRuntimeError(['this EventRun has no admitted Action definitions']);
  const activeScene = currentSceneDefinition(slot.rules.definition, slot.run);
  if (!activeScene) throw new OperationRuntimeError(['current Location has no active Scene']);
  const eventDefinition = eventContentForCurrentScene(trustedContent.eventDefinition, slot.run);
  if (!eventDefinition) throw new OperationRuntimeError(['current Location has no active Scene']);
  try {
    const sceneAuto = activeScene.location.stage === 'scene' && activeScene.scene.autoCharacterActions === true;
    const boundContent = sceneAuto
      ? bindTacticalContentToCharacterHands(slot.run, { ...trustedContent, eventDefinition })
      : { ...trustedContent, eventDefinition };
    const planned = planOperationResolution({
      snapshot: resolutionPlannerSnapshot(slot.run, slot.rules.definition),
      trustedContent: boundContent,
      preparedBeat: slot.run.preparedBeat!,
      interventionDraft: slot.run.interventionDraft,
      sceneBatch: { selections: command.selections, cards: command.cards, purchases: command.purchases, skip: command.skip },
    });
    const batch: OperationResolutionBatch = { ...planned, sceneId: activeScene.scene.id };
    if (batch.runId !== slot.run.runId || batch.eventId !== slot.run.eventId
      || batch.basePlanVersion !== slot.run.planVersion || batch.locationId !== slot.run.currentLocationId
      || batch.randomCursorBefore !== slot.run.random.tacticalCursor
      || batch.randomCursorAfter !== batch.nextRandomState.tacticalCursor
      || batch.randomCursorAfter !== batch.randomCursorBefore
      || batch.nextRandomState.seed !== slot.run.random.seed
      || batch.nextRandomState.algorithm !== slot.run.random.algorithm) {
      throw new OperationRuntimeError(['SceneAction Resolution does not match its commit-start Run snapshot']);
    }
    return batch;
  } catch (error) {
    const diagnostics = error instanceof OperationResolutionPlannerError
      ? [error.message]
      : [error instanceof Error ? error.message : 'SceneAction planning failed'];
    throw new OperationRuntimeError(diagnostics);
  }
}

export function sceneActionBatchPreview(slot: RunSlot, batch: OperationResolutionBatch): OperationSceneActionBatchPreview {
  const scene = batch.sceneBatch;
  if (!scene) throw new OperationRuntimeError(['SceneAction planner did not produce scene batch details']);
  const activeScene = currentSceneDefinition(slot.rules.definition, slot.run);
  if ((!activeScene?.scene.actionMode && activeScene?.scene.autoCharacterActions !== true)
    || batch.sceneId !== activeScene?.scene.id) {
    throw new OperationRuntimeError(['current Scene does not declare SceneAction batch controls']);
  }
  const plan: OperationScenePlan = {
    runId: batch.runId,
    eventId: batch.eventId,
    planVersion: batch.basePlanVersion,
    locationId: batch.locationId,
    sceneId: activeScene.scene.id,
    selections: scene.selections,
    cards: scene.cards.map(card => ({
      cardInstanceId: card.cardInstanceId,
      ...(card.actorId ? { actorId: card.actorId } : {}),
      targetActorIds: card.targetActorIds,
    })),
    ...(scene.purchases?.length ? { purchases: scene.purchases.map(purchase => ({ offerId: purchase.offerId })) } : {}),
    ...(scene.skip ? { skip: true } : {}),
  };
  return frozenCopy({
    runId: batch.runId,
    eventId: batch.eventId,
    basePlanVersion: batch.basePlanVersion,
    locationId: batch.locationId,
    sceneId: activeScene.scene.id,
    plan,
    ...(activeScene.scene.actionMode ? { actionMode: activeScene.scene.actionMode } : {}),
    selections: scene.selections,
    cards: scene.cards,
    ...(scene.purchases?.length ? { purchases: scene.purchases } : {}),
    ...(scene.skip ? { skip: true } : {}),
    actionCosts: scene.actionCosts.map(payment => ({
      actorId: payment.actorId,
      actionId: payment.actionId,
      scope: payment.cost.scope,
      scopeId: payment.scopeId,
      resourceId: payment.cost.resourceId,
      amount: payment.cost.amount,
    })),
    cost: {
      balanceBefore: scene.playerCostBefore,
      totalCost: scene.playerCostPaid,
      balanceAfter: scene.playerCostAfter,
    },
    sceneActionBatchesUsed: scene.sceneActionBatchesUsed,
    sceneActionBatchesLimit: activeScene.scene.sceneActionBatches ?? null,
    ...(scene.autoCharacterActions ? { actorPlans: batch.actorPlans, intervention: batch.intervention } : {}),
  });
}
