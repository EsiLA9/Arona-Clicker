import { type StoryEntryDef } from '../contracts/story-entry';
import type { StoryDef } from '../contracts/story';

export interface StoryDefinitionReferences {
  stories?: ReadonlyMap<string, unknown>;
  areas?: ReadonlyMap<string, unknown>;
  areaMaps?: ReadonlyMap<string, unknown>;
  spots?: ReadonlyMap<string, unknown>;
  enhancements?: ReadonlyMap<string, unknown>;
  items?: ReadonlyMap<string, unknown>;
  inits?: ReadonlyMap<string, unknown>;
  npcs?: ReadonlyMap<string, unknown>;
  characterVariants?: ReadonlyMap<string, unknown>;
  characters?: ReadonlyMap<string, unknown>;
  storyEntries?: ReadonlyMap<string, Pick<StoryEntryDef,'activation'>>;
  colorGroups?: ReadonlyMap<string, unknown>;
  pics?: ReadonlyMap<string, unknown>;
  funclets?: ReadonlyMap<string, unknown>;
  resources?: ReadonlyMap<string, unknown>;
  /** Presentation option ids indexed by their `type:id` entity key. */
  entityPresentationOptions?: ReadonlyMap<string, ReadonlySet<string>>;
}

export type StoryDefinitionProjectionResult =
  | { readonly ok: true; readonly story: StoryDef }
  | { readonly ok: false; readonly issues: readonly { readonly path: string; readonly message: string }[] };
