import {
  AffectorInstance,
} from '../../engine/types';
import type { StatsSnapshot } from '../../engine/contracts/stats';
import type { VisibilitySnapshot } from '../../engine/contracts/reveal';
import { readResourceAmount, type ResourceWalletDefinitions } from '../state/resource-balances';
import type { PlayerState } from '../types/state';
import type { GameView, StoryView } from '../contracts';

export interface ViewBuildContext {
  state: Readonly<PlayerState>;
  resourceDefinitions: ResourceWalletDefinitions;
  visibility: Readonly<VisibilitySnapshot>;
  currentStory: StoryView | null;
  activeAffectors: AffectorInstance[];
  stats: StatsSnapshot;
}

export function buildGameView(ctx: ViewBuildContext): GameView {
  const { state, visibility, currentStory, activeAffectors, stats } = ctx;
  return {
    activeInit: state.activeInit,
    currentAreaId: state.currentAreaId ?? null,
    visitedAreas: state.visitedAreas ? [...state.visitedAreas] : [],
    totalFrames: state.totalFrames,
    resources: Object.fromEntries([...new Set([...Object.keys(state.globalResources ?? {}), ...Object.keys(state.resources)])]
      .filter(id => ctx.resourceDefinitions.resourceWalletOf(id) !== undefined)
      .map(id => [id, readResourceAmount(ctx.resourceDefinitions, id, state)])),
    spotLevels: { ...state.spotLevels },
    spotManagers: { ...state.spotManagers },
    unlockedEnhancements: [...state.unlockedEnhancements],
    inventory: { ...state.inventory },
    unlockedInits: [...state.unlockedInits],
    storyLog: state.storyLog.map(story => {
      const { entryId, rootStoryId, terminalStoryId, settlementStoryId } = story;
      return story.type === 'active'
        ? { type: 'active', entryId, rootStoryId, terminalStoryId, settlementStoryId, choiceIndex: story.choiceIndex }
        : { type: 'passive', entryId, rootStoryId, terminalStoryId, settlementStoryId };
    }),
    flags: { ...state.flags },
    visibility: {
      inits: { ...visibility.inits },
      areas: { ...visibility.areas },
      spots: { ...visibility.spots },
      enhancements: { ...visibility.enhancements },
      items: { ...visibility.items },
      stories: { ...visibility.stories },
    },
    currentStory,
    activeAffectors: activeAffectors.map(instance => ({
      ...instance,
      activeEntryIds: [...instance.activeEntryIds],
    })),
    stats,
  };
}
