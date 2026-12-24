import { type RunSlot, OperationRuntimeError } from './operation-run-model';
import type { OperationInterventionCommand } from '../../contracts/operation/operation';
import type { OperationInterventionPreview } from '../../contracts/operation/operation-beat';
import { assertCommandMatchesRun } from './operation-step-command';
import { currentSceneDefinition, eventContentForCurrentScene } from './operation-run-scene';
import { bindTacticalContentToCharacterHands, preparationSnapshot } from './operation-run-tactical';
import { isOperationRecord as isRecord } from './operation-definition-validation';
import { previewOperationIntervention, OperationInterventionPreviewError } from './operation-intervention-preview';

export function previewInterventionForRun(slot: RunSlot, command: OperationInterventionCommand): OperationInterventionPreview {
  if (slot.run.status !== 'inProgress') throw new OperationRuntimeError(['the EventRun is already terminal']);
  assertCommandMatchesRun(command, slot.run);
  if (!slot.rules.tacticalContent || !slot.run.preparedBeat) {
    throw new OperationRuntimeError(['this EventRun has no admitted tactical content']);
  }
  const activeScene = currentSceneDefinition(slot.rules.definition, slot.run);
  if (activeScene?.location.stage === 'scene' && activeScene.scene.autoCharacterActions !== true) {
    throw new OperationRuntimeError(['Scene Intervention requires autoCharacterActions on the active Scene']);
  }
  const eventDefinition = eventContentForCurrentScene(slot.rules.tacticalContent.eventDefinition, slot.run);
  if (!eventDefinition) throw new OperationRuntimeError(['this EventRun has no active Scene']);
  const trustedContent = bindTacticalContentToCharacterHands(slot.run, {
    ...slot.rules.tacticalContent,
    eventDefinition,
  });
  const preparationContent = {
    eventDefinition,
    actors: trustedContent.actorInitializations,
    actionDefinitions: trustedContent.actionDefinitions,
  };
  const candidateDraft = isRecord(command.draft) ? { ...command.draft } : command.draft;
  try {
    return previewOperationIntervention({
      snapshot: preparationSnapshot(slot.run, slot.rules.definition),
      trustedContent: preparationContent,
      preparedBeat: slot.run.preparedBeat,
      currentDraft: slot.run.interventionDraft,
      draft: candidateDraft as OperationInterventionCommand['draft'],
    });
  } catch (error) {
    const details = error instanceof OperationInterventionPreviewError
      ? [error.message]
      : [error instanceof Error ? error.message : 'intervention preview failed'];
    throw new OperationRuntimeError(details);
  }
}
