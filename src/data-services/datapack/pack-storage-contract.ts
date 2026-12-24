import type { ContentId } from '../authoring/content-id';
import type { AuthorLastRunnable } from './author-last-runnable';
import type { AuthorSwitchDraft, AuthorSwitchDraftRequest, AuthorSwitchDraftStamp } from './author-switch-draft';
import type { AuthorBatch, AuthorSaveReceipt, SavedStamp } from './author-save-contract';
import type { AuthorDirectoryChange, AuthorFile, AuthorFileCommit, AuthorPackRoot } from './pack-file-storage';
import type { AuthorPackPreview } from './author-pack-preview';
import type { PackManagerSnapshot } from './pack-record';

export interface PackSnapshotStore {
  load(): PackManagerSnapshot | null;
  save(snapshot: PackManagerSnapshot): void;
  clear(): void;
}

export interface AsyncPackSnapshotStore {
  /** Explicit opt-in to atomic directory + author-file transactions. */
  readonly authorFiles?: AuthorFileStore;
  load(): Promise<(PackManagerSnapshot & { readonly directoryRevision?: number }) | null>;
  save(snapshot: PackManagerSnapshot, expectedDirectoryRevision: number): Promise<number | void>;
  clear(expectedDirectoryRevision: number): Promise<number | void>;
}

export type PackageDirectorySnapshot = PackManagerSnapshot & { readonly directoryRevision: number };


/** Durable operations required by PackageLibrary; the concrete database is an edge adapter. */
export interface AuthorFileStore {
  readonly legacyAuthoringRetired: boolean;
  save(snapshot: PackManagerSnapshot, expectedDirectoryRevision: number, change: AuthorDirectoryChange): Promise<number>;
  readAuthorWorkStates(recordIds: readonly string[]): Promise<Map<string, { root: AuthorPackRoot; pendingInputCount: number; savedStamp: SavedStamp }>>;
  readAuthorPack(recordId: string): Promise<AuthorPackRoot | undefined>;
  readAuthorArchive(recordId: string): Promise<Blob | undefined>;
  authorPathContinues(recordId: string, path: string, from: number, through?: number): Promise<boolean>;
  readAuthorFileAt(recordId: string, path: string, revision: number, recordEpoch: string, fileRevision?: number): Promise<AuthorFile | undefined>;
  readAuthorContentModes(recordId: string, recordEpoch: string): Promise<NonNullable<AuthorPackRoot['contentModes']>>;
  saveAuthorContentMode(recordId: string, recordEpoch: string, key: ContentId, mode: 'baseline' | 'lastRunnable' | 'current'): Promise<void>;
  readAuthorLastRunnable(recordId: string, key: ContentId): Promise<AuthorLastRunnable | undefined>;
  recordAuthorLastRunnable(rows: readonly AuthorLastRunnable[], isCurrent: () => boolean): Promise<boolean>;
  pinAuthorFiles(recordIds: readonly string[], includeBaseline?: boolean): Promise<Map<string, AuthorPackPreview>>;
  protectAuthorSwitchDraft(input: AuthorSwitchDraftRequest): Promise<AuthorSwitchDraftStamp>;
  listAuthorSwitchDrafts(recordId?: string): Promise<readonly AuthorSwitchDraft[]>;
  discardAuthorSwitchDraft(stamp: AuthorSwitchDraftStamp): Promise<boolean>;
  commitAuthorFiles(recordId: string, commit: AuthorFileCommit): Promise<AuthorPackRoot>;
  commitAuthorAction(recordId: string, commit: AuthorFileCommit & { batch: AuthorBatch }): Promise<AuthorSaveReceipt>;
  readAuthorBatch(batch: Pick<AuthorBatch, 'recordId' | 'recordEpoch' | 'batchId'>): Promise<AuthorSaveReceipt | undefined>;
}
