import type { StoryDirectoryDef, RegisteredStoryDirectory } from '../../../data-services/contracts/story-directory';
import type { StoryDef } from '../../../data-services/contracts/story';
import type { StoryEntryDef } from '../../../data-services/contracts/story-entry';
import type { StoryEntryReadProgress } from '../../types/story-state';
import type { StoryContentItem } from './story-hierarchy';

export type StoryDirectoryDocument = Pick<StoryDef, 'id' | 'initId' | 'name' | 'directoryId' | 'hierarchyString' | 'publicDescription'>;

export interface StoryDirectoryCatalog {
  readonly storyDirectories: ReadonlyMap<string, RegisteredStoryDirectory>;
  readonly characters: ReadonlyMap<string, { displayName: string }>;
  readonly stories: ReadonlyMap<string, StoryDirectoryDocument>;
  readonly storyEntries: ReadonlyMap<string, StoryEntryDef>;
  storyDirectoryCharacterOwner(id: string): string | undefined;
  storyDirectoryContentOwner(id: string, kind?: 'story' | 'entry'): string | undefined;
}

export interface StoryDirectoryEntry {
  readonly id: string;
  readonly order?: number;
  readonly title?: string;
  readonly legacy?: StoryContentItem;
  readonly historical?: true;
  readonly progress?: StoryEntryReadProgress;
  readonly canReplay?: boolean;
}

export interface StoryDirectoryNode {
  readonly id: string;
  readonly initId: string;
  hierarchyString: string;
  readonly parentId?: string;
  readonly title: string;
  readonly source: 'Manual' | 'AutoCreated' | 'History' | 'Unfiled' | 'Path';
  readonly modName?: string;
  readonly definition?: StoryDirectoryDef;
  readonly hierarchyPrimary?: RegisteredStoryDirectory;
  readonly order?: number;
  readonly children: StoryDirectoryNode[];
  readonly stories: StoryDirectoryDocument[];
  readonly entries: StoryDirectoryEntry[];
  read?: number;
  completed?: number;
}
