import type { StoryEntryDef } from '../../../data-services/contracts/story-entry';
import { storyEntryType } from '../../../data-services/contracts/story-entry';
import type { Registry } from '../../../data-services/registry/registry';
import type { EffectEngine } from '../../../engine/effect/effect-engine';
import type { Effect } from '../../../engine/types/expression';
import type { StoryNodePresentationData } from '../../../engine/contracts/story-node-snapshot';
import type { StoryFinishing } from '../../../engine/contracts/story-cursor';
import type { StoryRunFlags } from '../../../engine/contracts/story-run-flags';
import { documentFingerprints } from './story-playback-snapshot';
import type { StoryPlaybackStep, PassiveOrigin } from '../../../engine/contracts/story-playback-state';
import type { StoryAdvanceResult } from '../../contracts/runtime/results';
import type { StoryMutationPort } from '../../contracts/runtime/mutation';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import { ready, detachReceipt, type CommandCommit } from '../../runtime/command-commit';
import type { PlayerState } from '../../types/state';
import type { CompletedStory, StoryEnding, CompletionId, StoryDirectoryPath } from '../../types/story-state';
import type { StoryNodeSession } from './story-node-session';
import { planCompletionReward, recordPassiveFacts, rewardConditionSystem, type RewardConditionReads } from './story-rewards';
import { prepareCompletionEffects, executeCompletionEffects, type CompletionEffectCatalog } from './completion-effect-plan';

export function storyEnding(session: Pick<StoryNodeSession,'entry'|'source'|'continued'|'lastChoiceStoryId'|'lastChoiceIndex'>, terminalStoryId: string): StoryEnding {
  const { source } = session;
  const settlementStoryId = session.entry.kizuna || session.continued || source.parentHistoryId ? source.rootStoryId : terminalStoryId;
  const facts = { entryId:source.entryId, rootStoryId:source.rootStoryId, terminalStoryId, settlementStoryId };
  return storyEntryType(session.entry) === 'active'
    ? { ...facts, type:'active', choiceIndex:session.lastChoiceStoryId === settlementStoryId ? session.lastChoiceIndex : -1 }
    : { ...facts, type:'passive' };
}

export type CompletedAdvance = Extract<StoryAdvanceResult, { success: true; finished: true }>;

export function findStoryCompletion(log: readonly CompletedStory[], id: CompletionId): CompletedStory | undefined {
  return log.find(row => row.completionId[0] === id[0] && row.completionId[1] === id[1]);
}

type PreparedFormalCompletion =
  | { kind:'invalid'; detail:'MissingStoryProgressIdentity'|'CompletionIdentityConflict' }
  | { kind:'existing'; finishing:StoryFinishing }
  | { kind:'terminal'; finishing:StoryFinishing & { phase:'terminal'; completionId:CompletionId; ruleBinding:string } };

/** Determine formal identity and recovery disposition before opening a write transaction. */
export function prepareFormalStoryCompletion(
  session: Pick<StoryNodeSession,'entry'|'source'|'documents'>,
  summary: StoryEnding, localFlags: StoryRunFlags | undefined,
  worldProgressId: string | undefined, log: () => readonly CompletedStory[],
): PreparedFormalCompletion {
  const historyId = session.source.historyId;
  if (!worldProgressId || !historyId) return { kind:'invalid', detail:'MissingStoryProgressIdentity' };
  const completionId: CompletionId = [worldProgressId, historyId];
  const ruleBinding = JSON.stringify([session.entry, documentFingerprints(session.documents, session.source.rootStoryId)]);
  const existing = findStoryCompletion(log(), completionId);
  if (existing && (existing.entryId !== summary.entryId || existing.settlementStoryId !== summary.settlementStoryId
    || existing.terminalStoryId !== summary.terminalStoryId)) {
    return { kind:'invalid', detail:'CompletionIdentityConflict' };
  }
  if (existing) return { kind:'existing', finishing:{
    phase:'committed', ...summary, completionId, operationId:existing.operationId, localFlags,
    pendingPresentation:{steps:[],nextIndex:0},
  } };
  return { kind:'terminal', finishing:{
    phase:'terminal', terminalStoryId:summary.terminalStoryId, settlementStoryId:summary.settlementStoryId,
    completionId, localFlags, ruleBinding,
  } };
}

export function projectStoryCompletion(session: Parameters<typeof storyEnding>[0] & Pick<StoryNodeSession,'finishing'>, log: readonly CompletedStory[], outcome?: CommandOutcome<CompletedStory>): CompletedAdvance {
  const finish = session.finishing!;
  const saved = finish.completionId && findStoryCompletion(log, finish.completionId);
  const settlement = outcome ?? (saved ? Object.freeze({
    status:'committed', operationId:saved.operationId, result:detachReceipt(saved), replayed:true, notificationWarnings:[],
  } as const) : undefined);
  return {
    success:true, finished:true, storyId:finish.settlementStoryId,
    completed: storyEnding(session, finish.terminalStoryId),
    ...(settlement ? {settlement} : {}),
  };
}

/** The use case owns exactly one formal story.finish transaction. Presentation queues are not installed here. */
interface StoryCompletionPorts {
  getState(): PlayerState;
  command: Pick<CommandCommit,'execute'>;
  mutations: Pick<StoryMutationPort,'commitStoryCompletion'|'writeCompletionFacts'|'setPassiveCooldowns'|'setStudentBlock'>;
  registry: CompletionEffectCatalog & Pick<Registry,'passivePools'>;
  conditions: RewardConditionReads;
  effects: Pick<EffectEngine,'prepareNumericEffect'|'applyEffectsWithReceipts'>;
  isCurrent(): boolean;
  prepareEffectStart(effect: Effect): { requestId: string } | { error: string };
  prepareTailStart(operationId: string): void;
  captureDirectoryPath(): StoryDirectoryPath | undefined;
  presentationSteps(data: StoryNodePresentationData): StoryPlaybackStep[];
}

interface StoryCompletionFacts {
  entry: StoryEntryDef;
  visitedStoryIds: ReadonlySet<string>;
  passiveOrigin?: PassiveOrigin;
  areaDelivery?: Readonly<{ entryId:string; areaId:string; sourceId:string }>;
  summary: StoryEnding;
  completionId: CompletionId;
  ruleBinding: string;
}

export function commitStoryEnding(ports: StoryCompletionPorts, facts: StoryCompletionFacts): {
  outcome: CommandOutcome<CompletedStory>; steps: StoryPlaybackStep[];
} {
  let steps: StoryPlaybackStep[] = [];
  const { entry, visitedStoryIds, passiveOrigin, areaDelivery, summary, completionId, ruleBinding } = facts;
  const outcome = ports.command.execute<CompletedStory>('story.finish', ctx => {
    const state = ports.getState();
    if (state.worldProgressId !== completionId[0] || findStoryCompletion(state.storyLog, completionId) || !ports.isCurrent()) {
      return rejected('conflict', 'StoryCompletionMoved');
    }
    const plan = planCompletionReward(entry, summary.settlementStoryId, ports.getState(), rewardConditionSystem(ports.conditions, visitedStoryIds));
    const values = prepareCompletionEffects(plan.items, ports.registry, effect => ports.effects.prepareNumericEffect(effect));
    const { awards, data } = executeCompletionEffects(values, completionId[1], {
      apply: effect => ports.effects.applyEffectsWithReceipts([effect]),
      requestStart: effect => ports.prepareEffectStart(effect),
    });
    steps = ports.presentationSteps(data);
    recordPassiveFacts(ports.mutations, ports.registry, ports.getState(), entry, passiveOrigin);
    ports.mutations.commitStoryCompletion({
      ...summary, completionId, operationId:ctx.operationId, ruleBinding, wasFirst:plan.wasFirst,
      committedAtFrame:ports.getState().totalFrames, matchedConditions:plan.matched, awards, facts:[],
    }, ports.captureDirectoryPath(), areaDelivery);
    ports.prepareTailStart(ctx.operationId);
    return ready(ports.mutations.writeCompletionFacts(completionId, ctx.facts()));
  });
  return { outcome, steps };
}
