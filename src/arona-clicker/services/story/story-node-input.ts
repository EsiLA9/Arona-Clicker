import { storyNodeDisplay } from '../../../data-services/authoring/story-content-display';
import type { StoryAdvanceResult } from '../../contracts/runtime/results';
import type { StoryNodeCommandResult, StoryNodePlaybackView } from '../../contracts/runtime/story-node-playback';
import type { StoryOutputContent } from '../../../engine/contracts/story-playback-state';
import type { StoryNodeSession } from './story-node-session';

interface StoryNodeInputPorts {
  isContinuationWait(session: StoryNodeSession): boolean;
  acceptContinuation(session: StoryNodeSession): StoryAdvanceResult;
  outputOwner(session: StoryNodeSession): string | null;
  appendChoice(owner: string | null, id: string, historyId: string, content: StoryOutputContent, replayId?: string): void;
  precedingTalkletOrdinal(session: StoryNodeSession, storyId: string, nodeId: string): number | null;
  recordStoryRead(storyId: string, ordinal: number, choiceIndex: number): void;
  syncPresentation(session: StoryNodeSession, view: StoryNodePlaybackView): void;
  advanceResult(session: StoryNodeSession, owner: string | null, command: StoryNodeCommandResult): StoryAdvanceResult;
}

/** Consumes precisely one active player input; output publication follows accepted command. */
export function advanceStoryNode(
  session: StoryNodeSession, choiceIndex: number | string | undefined,
  token: string | undefined, allowClickInput: boolean,
  causalChainId: string | undefined, replayId: string | undefined, ports: StoryNodeInputPorts,
): StoryAdvanceResult {
  if (session.source.replayId && !replayId) return { success: false, error: 'PresentationPending' };
  const current = session.player.getView();
  if (current.status === 'input' && ports.isContinuationWait(session)) return ports.acceptContinuation(session);
  const commandToken = token ?? ('token' in current ? current.token : undefined);
  if (!commandToken || current.status !== 'delivery' && current.status !== 'operation' && current.status !== 'result' && current.status !== 'input') return { success: false, error: 'NoActiveStory' };
  if (current.status === 'input' && current.node.interaction.kind !== 'choice' && !allowClickInput) {
    return { success: false, storyId: session.source.entryId, error: 'ClickRequired' };
  }

  session.denialMessage = undefined;
  let command;
  let selectedOptionIndex: number | undefined;
  if (current.status === 'delivery' || current.status === 'operation' || current.status === 'result') {
    if (choiceIndex !== undefined) return { success: false, storyId: session.source.entryId, error: 'InvalidChoice' };
    command = session.player.ackDelivery(commandToken, causalChainId);
  } else {
    let optionId: string | undefined;
    if (current.node.interaction.kind === 'choice') {
      if (choiceIndex === undefined) {
        if (current.availableOptionIds.length > 0) return { success: false, storyId: session.source.entryId, error: 'ChoiceRequired' };
      } else {
        const options = current.node.interaction.options;
        selectedOptionIndex = typeof choiceIndex === 'number'
          ? choiceIndex
          : options.findIndex(option => option.id === choiceIndex);
        if (!Number.isSafeInteger(selectedOptionIndex) || selectedOptionIndex! < 0 || selectedOptionIndex! >= options.length) {
          return { success: false, storyId: session.source.entryId, error: 'InvalidChoice' };
        }
        optionId = options[selectedOptionIndex!]!.id;
        if (!current.availableOptionIds.includes(optionId)) {
          return { success: false, storyId: session.source.entryId, error: 'ChoiceConditionNotMet' };
        }
      }
    } else if (choiceIndex !== undefined) {
      return { success: false, storyId: session.source.entryId, error: 'InvalidChoice' };
    }
    command = session.player.submit(commandToken, optionId, causalChainId);
    if (command.ok && selectedOptionIndex !== undefined) {
      if (current.node.interaction.kind === 'choice') {
        const performance = storyNodeDisplay(current.node);
        ports.appendChoice(ports.outputOwner(session), `${session.source.historyId}:${current.sequence}:choice`, session.source.historyId!, {
          kind: 'narration', text: '', align: 'right',
          node:{storyId:current.storyId,nodeId:current.node.id},
          ...(performance ? { performance } : {}),
          choice: {
            options: current.node.interaction.options.filter(option => current.availableOptionIds.includes(option.id)).map(option => ({ id: option.id, text: option.text })),
            selectedOptionId: current.node.interaction.options[selectedOptionIndex]!.id,
          },
        }, session.replay ? replayId : undefined);
      }
      session.lastChoiceIndex = selectedOptionIndex;
      session.lastChoiceStoryId = current.storyId;
      const talkletOrdinal = ports.precedingTalkletOrdinal(session, current.storyId, current.node.id);
      if (talkletOrdinal !== null && !session.replay) {
        ports.recordStoryRead(current.storyId, talkletOrdinal, selectedOptionIndex);
      }
    }
  }

  if (command.ok && causalChainId) Object.assign(session.source, { causalChainId, handoffCount: 0 });
  ports.syncPresentation(session, command.view);
  return ports.advanceResult(session, session.source.owner, command);
}
