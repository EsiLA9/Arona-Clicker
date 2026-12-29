import { interactionAvailability } from '../../../engine/visibility/interaction-availability';
import { storyEntryType, type StoryEntryDef } from '../../../data-services/contracts/story-entry';
import type { StoryDef } from '../../../data-services/contracts/story';
import type { StoryRunFlags } from '../../../engine/contracts/story-run-flags';
import type { StoryError, StoryStartResult } from '../../contracts/runtime/results';
import { isStoryRunFlags } from '../../../data-services/validation/story-run-flags';
import { validateStoryNodeStructure } from '../../../data-services/validation/story-node-structure';
import { validateStoryContinuations } from '../../../data-services/validation/story-continuations';
import { documentFingerprints } from './story-playback-snapshot';
import { availableInInit, repeatableRandomEntry } from './story-entry-facts';

interface StartCatalog {
  entries: ReadonlyMap<string, StoryEntryDef>;
  documents: ReadonlyMap<string, StoryDef>;
  areas: Iterable<string>;
}
type StartFailure = { error: Extract<StoryStartResult, { success: false }> };
type CheckedDocument = { entry: StoryEntryDef; root: StoryDef };
type StartFlags = { initialFlags?: StoryRunFlags; force?: boolean; skipConditions?: boolean; replaceAny?: boolean; };

function fail(storyId: string, error: StoryError, detail?: string): StartFailure {
  return { error: { success: false, storyId, error, ...(detail ? { detail } : {}) } };
}

export function resolveStartDocument(catalog: StartCatalog, storyId: string, expectedType: 'active' | 'passive', initialFlags?: StoryRunFlags): CheckedDocument | StartFailure {
    const suppliedFlags = initialFlags === undefined ? {} : initialFlags;
    if (!isStoryRunFlags(suppliedFlags)) return fail(storyId, 'PlaybackFailed', 'InvalidLocalFlags');
    const entry = catalog.entries.get(storyId);
    if (!entry) return fail(storyId, 'NotFound');
    if (storyEntryType(entry) !== expectedType) return fail(storyId, 'WrongStoryType');
    const root = catalog.documents.get(entry.storyId);
    if (!root) return fail(storyId, 'NotFound');
    const validation = validateStoryNodeStructure(root);
    if (!validation.ok) return fail(storyId, 'PlaybackFailed', `InvalidDocument:${validation.issues[0]?.path}`);
    try {
      documentFingerprints(catalog.documents, root.id);
      validateStoryContinuations([...catalog.entries.values()], [...catalog.documents.values()], new Set(catalog.areas));
    }
    catch (error) { return fail(storyId, 'PlaybackFailed', error instanceof Error ? error.message : String(error)); }
    return { entry, root };
}

/** Travel-to-context and replay resolve an owner from the document, not the request. */
export function startContextOwner(entry: StoryEntryDef, root: StoryDef, owner: string | null, replay: boolean): string | null {
  return replay || entry.travelToStartContext ? root.startContext.type === 'chara' ? root.startContext.characterId : null : owner;
}

interface Occupancy {
  continuationWait: boolean;
  phase?: 'failed' | 'finishing';
  type: 'active' | 'passive';
  blocksInteraction: boolean;
}
export interface StartEligibilityFacts {
  activeInit(): string;
  meetsTrigger(entry: StoryEntryDef): boolean;
  meetsActivation(entry: StoryEntryDef, owner: string | null): boolean;
  completedEntry(id: string): boolean;
  blockedByNestedRun(): boolean;
  isKizunaEntry(id: string): boolean;
  occupancy(owner: string | null): Occupancy | undefined;
  causeHandoffCount(): number;
}

/** The common startup gate is purely a decision. It does not create a session, consume a draw or write flags. */
export function checkStartEligibility(checked: CheckedDocument, expectedType: 'active' | 'passive', owner: string | null,
  options: StartFlags | undefined, replay: boolean, facts: StartEligibilityFacts): { contextOwner: string | null; handoffCount: number } | StartFailure {
  const { entry, root } = checked;
  const storyId = entry.id;
  const contextOwner = startContextOwner(entry, root, owner, replay);
  if (!options?.skipConditions) {
    const inInit=availableInInit(entry,facts.activeInit());
    const availability=interactionAvailability({exists:true,disclosed:true,authorized:inInit,conditionMet:inInit&&facts.meetsTrigger(entry)&&facts.meetsActivation(entry,owner)});
    if(availability.state!=='available')return fail(storyId,'ConditionNotMet');
  }
  if (!replay && !options?.force && !repeatableRandomEntry(entry) && facts.completedEntry(entry.id)) return fail(storyId, 'AlreadyCompleted');
  if (!replay && facts.blockedByNestedRun()) return fail(storyId, 'AlreadyActive');
  if (!replay && facts.isKizunaEntry(storyId)) return fail(storyId, 'AlreadyActive');
  const existing = replay ? undefined : facts.occupancy(contextOwner);
  if (existing?.continuationWait) return fail(storyId, 'AlreadyActive');
  if (existing && existing.phase !== 'failed' && (existing.phase || existing.type === 'passive' && existing.blocksInteraction)) return fail(storyId, 'AlreadyActive');
  if (existing && existing.phase !== 'failed' && !options?.replaceAny && !(existing.type === 'passive' && (expectedType === 'active' || options?.force))) return fail(storyId, 'AlreadyActive');
  const handoffCount = facts.causeHandoffCount();
  if (handoffCount > 64) return fail(storyId, 'PlaybackFailed', 'StoryHandoffLimitExceeded');
  return { contextOwner, handoffCount };
}
