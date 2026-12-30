import type { ContentId } from '../../data-services/authoring/content-id';
import type { AuthorContentChoice } from '../../data-services/authoring/author-content-session';
import type { AuthorContentMode, AuthorContentSource } from '../../data-services/authoring/author-content-sources';
import type { AuthorEditorFileSource } from '../../arona-clicker/contracts/runtime/author-file-version';

export interface AuthorDeclarationView {
  readonly key: ContentId;
  readonly mode: AuthorContentMode;
  readonly choice?: AuthorContentChoice;
  readonly value?: unknown;
  readonly source?: AuthorContentSource;
  /** No mode is safe to show until package metadata has been read. */
  readonly blocked?: boolean;
  readonly unavailable?: { readonly message: string };
}
export type AuthorSemanticReferenceResolution = { readonly kind: 'one'; readonly content: ContentId; readonly owner: string; readonly label?:string;
  readonly revision?:number; readonly path?:string; readonly occurrence?:string }
  | { readonly kind: 'missing' | 'ambiguous' };

export type AuthorVersionDocument = { path: string; text?: string; truncated: boolean; scope?: string };

export type AuthorRelationReference = ReturnType<import('../../data-services/authoring/authoring-project-index').AuthoringProjectIndex['references']>['incoming'][number];
export interface AuthorRelationOpen {
  readonly content: ContentId;
  readonly owner: string;
  readonly revision: number;
  readonly path: string;
  readonly packageRef: string;
  readonly occurrenceId: string;
  readonly fieldPath?: string;
}
export interface AuthorRelationRow {
  readonly reference: AuthorRelationReference;
  readonly label: string;
  readonly peer?: AuthorRelationOpen;
  readonly revision: number;
}
export interface AuthorRelationsView {
  readonly status: 'ready' | 'historical' | 'unavailable' | 'ambiguous';
  readonly coverage: string;
  readonly incoming: readonly AuthorRelationRow[];
  readonly outgoing: readonly AuthorRelationRow[];
}

export interface AuthorFileView {
  readonly generation: number;
  readonly declaration?: AuthorDeclarationView;
  readonly historical?: {
    readonly source: AuthorEditorFileSource;
    readonly recordId: string;
    readonly path: string;
    readonly document?: AuthorVersionDocument;
  };
  /** The current same-Mod project is a separate navigation target, never an input to historical projection. */
  readonly semanticReference?: { resolve(tables: readonly string[], id: string): AuthorSemanticReferenceResolution };
  readonly relations?: () => AuthorRelationsView;
  readonly relationTarget?: (encoded: string) => AuthorRelationOpen | undefined;
  /** A working callback cannot outlive its active document and source mode. */
  readonly canWrite: () => boolean;
}
