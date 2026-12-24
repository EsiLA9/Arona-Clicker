import type { DeclaredProjectOverlay } from './declared-project';
import { versionedBuildInput, type BuildLaneInput } from './content-build-lane';
import { isAuthorPinFor } from './author-source-proof';
import type { ContentInput } from './content-input';
import type { AuthorPackPreview } from './author-pack-preview';
import type { StoredPack } from './pack-record';
import { PackParseError, parsePackWithProject } from './pack-parser';
import { runtimeAuthorFiles } from './runtime-author-files';
import { type ProjectRead } from './project-contract';
import { readProject } from './project-source';
import { FolderPackSource } from './source';
import { isSnapshotOf, type SourceSnapshot } from './source-snapshot';
import { isOrganizationControl } from './author-organization';
import { isWorkingMarkdown, workingPackSource } from './working-source';
import { storedPackFromParsed } from './working-pack-build';
import type { PackWorkingCopy, WorkingFileVectorReader } from './working-copy-contract';

/** Work stays in its editing-session domain, even when a durable head has the same revision number. */
export function workingProjectInput(copies: WorkingFileVectorReader, copy: PackWorkingCopy): BuildLaneInput {
  const visible = (path: string) => !isWorkingMarkdown(path) && !isOrganizationControl(path);
  const vector = copies.workingFileVector(copy);
  return versionedBuildInput(workingPackSource(copy, false, false),
    vector && { ...vector, files: vector.files.filter(file => visible(file.path)) });
}

/** Working diagnostics use the canonical reader, but need not materialize image bytes. */
export function inspectWorkingProject(snapshot: SourceSnapshot): Promise<ProjectRead> {
  return readProject(snapshot, false);
}

type AuthorProjectInput = BuildLaneInput & {
  compile(snapshot: SourceSnapshot, overlay?: DeclaredProjectOverlay): Promise<ContentInput>;
};

/**
 * Assemble the parser feed from files pinned together by the author store.
 * Apply runtime projection after proving the source pin belongs to this
 * catalog record. This function never substitutes a newer head.
 */
export function savedAuthorProjectInput(
  record: StoredPack,
  preview: AuthorPackPreview,
  options: { readonly savedOnly?: boolean } = {},
): AuthorProjectInput {
  const { root } = preview;
  if (!root || !isAuthorPinFor(preview, record)) {
    throw new Error('未取得与包记录对应的已保存作者文件。');
  }
  const files = runtimeAuthorFiles(preview).files.map(({ path, fileRevision, bytes }) => ({ path, fileRevision, bytes }));
  const firstPending = !options.savedOnly ? preview.recovery?.[0] : undefined;
  const source = Object.freeze(Object.assign(new FolderPackSource(files.map(({ path, bytes }) => ({
    path, read: async () => new Uint8Array(await bytes.arrayBuffer()),
  })), true), { revision: () => root.head }));
  const input = versionedBuildInput(source, {
    recordId: record.id, recordEpoch: root.recordEpoch,
    files: files.map(({ path, fileRevision }) => ({ path, fileRevision })),
  });
  return Object.freeze({
    ...input,
    async compile(snapshot: SourceSnapshot, overlay?: DeclaredProjectOverlay) {
      try {
        if (!isSnapshotOf(snapshot, source)) throw new Error('构建读取的快照不属于当前的固定作者来源。');
        if (firstPending) {
          throw new Error(`[${firstPending.path}] ${firstPending.declarationId}.${firstPending.fieldPath} 有尚未修正的字段输入。`);
        }
        const { parsed, project } = await parsePackWithProject(snapshot, undefined, overlay);
        return { record: storedPackFromParsed(parsed, record), revision: root.head, project };
      } catch (error) {
        const message = `${record.manifest.modName}@${record.manifest.version}：`
          + (error instanceof Error ? error.message : String(error));
        if (error instanceof PackParseError && error.diagnostics) throw new PackParseError(message, undefined, error.diagnostics);
        throw new Error(message);
      }
    },
  });
}

/** Trial consumes the accepted work in memory; no flush or generation of a saved author revision. */
export function workingAuthorCandidateInput(copies: WorkingFileVectorReader,
  copy: PackWorkingCopy, record: StoredPack, acceptedOnly = false): AuthorProjectInput {
  const input = workingProjectInput(copies, copy);
  return {
    ...input,
    async compile(snapshot: SourceSnapshot, overlay?: DeclaredProjectOverlay) {
      if (!isSnapshotOf(snapshot, input.source)) throw new Error('构建读取的快照不属于当前工作稿。');
      const pending = acceptedOnly ? undefined : copy.fieldInputs?.[0];
      if (pending) throw new Error(`[${pending.path}] ${pending.id}.${pending.field} 有尚未修正的字段输入。`);
      const { parsed, project } = await parsePackWithProject(snapshot, undefined, overlay);
      return { record: storedPackFromParsed(parsed, record, copy.sourceVersion), revision: copy.revision, project };
    },
  };
}
