/** Version identity of an existing historical author file. */
export type AuthorEditorFileSource = 'baseline';
export interface AuthorEditorFileVersion {
  readonly source: AuthorEditorFileSource;
  readonly recordId: string;
  readonly path: string;
  readonly revision: number;
  readonly recordEpoch: string;
}
