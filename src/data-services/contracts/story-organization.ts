import type { InitId } from '../../engine/types/ids';
import type { VariantId } from '../../engine/types/character';
import type { PicId } from './pic';

/** The final organized-directory vocabulary; deliberately independent of the current authoring fields.
 * Only the decided Main and Affection positions are implemented pending the remaining 1048-A rulings.
 * This is not an alternate input format for current packs; schema adoption is an atomic later step. */
export type StoryDirectoryKind = 'Main' | 'Affection';

type RootParent = { readonly kind: 'root' };
type VariantParent = { readonly kind: 'variant'; readonly variantId: VariantId };
type DirectoryParent = { readonly kind: 'directory'; readonly directoryId: string };

interface DirectoryDefinitionBase {
  readonly id: string;
  readonly initId: InitId;
  readonly name: string;
  readonly description?: string;
  readonly coverPicId?: PicId;
  readonly themeDesignId?: string;
  readonly order?: number;
  readonly public?: boolean;
  readonly acceptExternalEntries?: boolean;
}

/** Only actual author folders have IDs and are stored in storyDirectories. */
export type OrganizedStoryDirectory = DirectoryDefinitionBase & (
  | { readonly type: 'Main'; readonly role: 'part'; readonly parent: RootParent }
  | { readonly type: 'Main'; readonly role: 'chapter'; readonly parent: DirectoryParent }
  | { readonly type: 'Affection'; readonly role: 'folder'; readonly parent: VariantParent | DirectoryParent }
);

export type StoryDirectoryPosition =
  | { readonly kind: 'root'; readonly initId: InitId; readonly type: StoryDirectoryKind }
  | { readonly kind: 'variant'; readonly initId: InitId; readonly type: 'Affection'; readonly variantId: VariantId }
  | { readonly kind: 'directory'; readonly initId: InitId; readonly type: StoryDirectoryKind; readonly directoryId: string };
