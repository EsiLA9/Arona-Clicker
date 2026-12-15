import type { PackSource } from './source';
import { normalizeProjectPath, snapshotSource, type DocumentMemo, type SourceSnapshot } from './source-snapshot';

/**
 * Evidence belongs to the fixed-source owner. A numeric revision is unique in
 * the corresponding persisted recordEpoch; a string identifies an immutable
 * working-file version in that record's editing session. Identity is not a hint.
 */
export interface DocumentVersionProof {
  readonly recordId: string;
  readonly recordEpoch: string | number;
  readonly files: readonly { readonly path: string; readonly fileRevision: string | number }[];
}

export interface BuildLaneInput {
  readonly source: PackSource;
  readonly proof?: DocumentVersionProof;
}

type Version = DocumentVersionProof['files'][number]['fileRevision'];
type Document = { readonly revision: Version; readonly value: unknown };
type DocumentSet = { readonly epoch: DocumentVersionProof['recordEpoch']; readonly values: ReadonlyMap<string, Document> };

type BuildWork<T> = {
  readonly inputs: readonly BuildLaneInput[];
  readonly stillCurrent?: () => boolean;
  readonly build: (snapshots: readonly SourceSnapshot[], signal: AbortSignal) => T | Promise<T>;
};

export type BuildLaneOutcome<T> =
  | { readonly kind: 'published'; readonly generation: number; readonly value: T; readonly reusedDocuments: number }
  | { readonly kind: 'obsolete' }
  | { readonly kind: 'failed'; readonly error: unknown };

const obsolete = { kind: 'obsolete' } as const;

const sourceProofs = new WeakMap<PackSource, DocumentVersionProof>();

/** Called by a fixed owner after observing the actual file-version vector. */
export function versionedBuildInput(source: PackSource, proof?: DocumentVersionProof): BuildLaneInput {
  if (!proof) return Object.freeze({ source });
  if (sourceProofs.has(source)) throw new Error('不能替换同一个固定来源的版本证据。');
  const captured = captureProof(source, proof);
  if (!captured) return Object.freeze({ source });
  sourceProofs.set(source, captured);
  return Object.freeze({ source, proof: captured });
}

function captureProof(source: PackSource, proof: DocumentVersionProof): DocumentVersionProof | undefined {
  if (!source.fixed || !proof.recordId || !validVersion(proof.recordEpoch)) return;
  const seen = new Set<string>();
  const files = [];
  for (const file of proof.files) {
    try {
      if (seen.has(file.path) || normalizeProjectPath(file.path) !== file.path || !validVersion(file.fileRevision)) return;
    } catch { return; }
    seen.add(file.path);
    files.push(Object.freeze({ path: file.path, fileRevision: file.fileRevision }));
  }
  return Object.freeze({ recordId: proof.recordId, recordEpoch: proof.recordEpoch, files: Object.freeze(files) });
}

function validVersion(version: string | number): boolean {
  return typeof version === 'string' ? version.length > 0 : Number.isSafeInteger(version) && version >= 0;
}

/**
 * One latest-result publication slot (for example, a workbench report).
 * Provide a different slot for a pinned release: changing the workbench does
 * not change an independent request's authorization.
 */
export class ContentBuildLane<T> {
  private sequence = 0;
  private closed = false;
  private active?: AbortController;
  private pending?: { start: () => void; drop: () => void };
  private published?: { generation: number; value: T };
  private documents = new Map<string, DocumentSet>();

  get current(): Readonly<{ generation: number; value: T }> | undefined {
    return this.published?.generation === this.sequence ? this.published : undefined;
  }

  get retainedDocuments(): number {
    let count = 0;
    for (const set of this.documents.values()) count += set.values.size;
    return count;
  }

  run(work: BuildWork<T>): Promise<BuildLaneOutcome<T>> {
    if (this.closed) return Promise.resolve(obsolete);
    const generation = ++this.sequence;
    this.published = undefined;
    const inputs = work.inputs.map(({ source, proof }) => ({
      source, proof: proof === sourceProofs.get(source) ? proof : undefined,
    }));
    const ids = new Set<string>();
    const duplicates = new Set<string>();
    for (const input of inputs) {
      const id = input.proof?.recordId;
      if (!id) continue;
      if (ids.has(id)) duplicates.add(id);
      ids.add(id);
    }

    return new Promise(resolve => {
      const start = () => {
        const abort = new AbortController();
        this.active = abort;
        const hasAuthority = () => !this.closed && generation === this.sequence && !abort.signal.aborted;
        const isCurrent = () => hasAuthority() && work.stillCurrent?.() !== false && hasAuthority();
        const attempt = async (): Promise<BuildLaneOutcome<T>> => {
          const releaseMemo: (() => void)[] = [];
          try {
            if (!isCurrent()) return obsolete;
            const staged = new Map<string, DocumentSet>();
            let reusedDocuments = 0;
            const sources: SourceSnapshot[] = await Promise.all(inputs.map(async ({ source, proof }) => {
              if (!proof || duplicates.has(proof.recordId)) return snapshotSource(source);
              const versions = new Map(proof.files.map(file => [file.path, file.fileRevision]));
              const previous = this.documents.get(proof.recordId);
              let existing = previous?.epoch === proof.recordEpoch ? previous.values : undefined;
              const values = new Map<string, Document>();
              let exactVector = false;
              let reading = true;
              releaseMemo.push(() => { existing = undefined; reading = false; });
              const memo: DocumentMemo = async (path, decode) => {
                if (!reading || !exactVector) return decode();
                const revision = versions.get(path);
                if (revision === undefined) return decode();
                const found = existing?.get(path);
                if (found?.revision === revision) {
                  values.set(path, found);
                  reusedDocuments++;
                  return found.value;
                }
                const value = await decode();
                if (reading) values.set(path, { revision, value });
                return value;
              };
              const snapshot = await snapshotSource(source, memo);
              // A stale, absent or partial vector opts out of this optimization.
              exactVector = versions.size === snapshot.entries.length && snapshot.entries.every(entry => versions.has(entry.path));
              if (exactVector) staged.set(proof.recordId, { epoch: proof.recordEpoch, values });
              return snapshot;
            }));
            if (!isCurrent()) return obsolete;
            const value = await work.build(sources, abort.signal);
            if (!isCurrent()) return obsolete;
            await Promise.all(sources.map(source => source.verify()));
            if (!isCurrent()) return obsolete;
            // No await between the authority check above and replacing the pair.
            this.documents = staged;
            this.published = Object.freeze({ generation, value });
            return { kind: 'published', generation, value, reusedDocuments };
          } catch (error) {
            if (this.closed || generation !== this.sequence || abort.signal.aborted) return obsolete;
            return { kind: 'failed', error };
          } finally {
            for (const release of releaseMemo) release();
          }
        };
        void attempt().then(resolve).finally(() => {
          this.active = undefined;
          const pending = this.pending;
          this.pending = undefined;
          pending?.start();
        });
      };

      if (this.active) {
        this.pending?.drop();
        this.pending = { start, drop: () => resolve(obsolete) };
        this.active.abort();
      } else start();
    });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.pending?.drop();
    this.pending = undefined;
    this.active?.abort();
    this.published = undefined;
    this.documents.clear();
  }
}
