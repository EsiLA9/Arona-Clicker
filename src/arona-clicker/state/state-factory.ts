import type { AronaClickerState } from '../types/state';
import { extra } from '../../engine/extra/index';

export function createDefaultState(): AronaClickerState {
  return {
    progressId: globalThis.crypto.randomUUID(),
    gachaSeed: globalThis.crypto.getRandomValues(new Uint32Array(1))[0]!,
    resources: {},
    globalResources: {},
    spotLevels: {},
    spotManagers: {},
    unlockedEnhancements: [],
    activeInit: '',
    totalFrames: 0,
    tagEffects: {},
    entityEffects: {},
    storyLog: [],
    areaStoryDeliveries: [],
    inventory: {},
    flags: {},
    triggersCompleted: [],
    unlockedInits: [],
    activeTheme: { kind: 'system' },
    visitedAreas: [],
    initSnapshots: {},
    extras: extra.dict({}),
    initExtras: extra.dict({}),
    entityPresentationSelections: {},
    globalShopPurchaseRecords: {},
    shopPurchaseRecords: {},
    informationRevealProgress: { revealed: [] },
    collectedAreaMapIds: [],
    milestoneProgress: { completed: [] },
  };
}
