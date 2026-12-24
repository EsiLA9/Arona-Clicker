import type { AuthorFile, AuthorPackRoot, AuthorPackSource, AuthorRecoveryInput } from './pack-file-storage';

export interface AuthorPackPreview {
  readonly recordId: string;
  readonly root?: AuthorPackRoot;
  /** Proposed only for a new lazy root. The first directory CAS must claim it. */
  readonly proposedRecordEpoch?: string;
  readonly recordDigest?: string;
  readonly recovery?: readonly AuthorRecoveryInput[];
  readonly source: AuthorPackSource;
  readonly files: readonly (AuthorFile & { readonly fileRevision: number })[];
  readonly baselineFiles?: AuthorPackPreview['files'];
}
