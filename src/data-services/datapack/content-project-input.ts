import type { BuildLaneInput } from './content-build-lane';
import type { ContentInput } from './content-build';
import type { AuthorPackPreview } from './pack-authoring-source';
import type { StoredPack } from './pack-manager';
import { PackParseError, parsePackWithProject } from './pack-parser';
import { type ProjectRead, readProject } from './project-source';
import { FolderPackSource } from './source';
import type { SourceSnapshot } from './source-snapshot';
import { isOrganizationControl } from './author-organization';
import {
  isWorkingMarkdown, storedPackFromParsed, type PackWorkingCopies, type PackWorkingCopy, workingPackSource,
} from './working-copy';

/** Work stays in its editing-session domain, even when a durable head has the same revision number. */
export function workingProjectInput(copies: PackWorkingCopies, copy: PackWorkingCopy): BuildLaneInput {
  const visible = (path: string) => !isWorkingMarkdown(path) && !isOrganizationControl(path);
  const vector = copies.workingFileVector(copy);
  return {
    source: workingPackSource(copy, false, false),
    proof: vector && { ...vector, files: vector.files.filter(file => visible(file.path)) },
  };
}

/** Working diagnostics use the canonical reader, but need not materialize image bytes. */
export function inspectWorkingProject(snapshot: SourceSnapshot): Promise<ProjectRead> {
  return readProject(snapshot, false);
}

type SavedAuthorProjectInput = BuildLaneInput & {
  compile(snapshot: SourceSnapshot): Promise<ContentInput>;
};

/**
 * Assemble the parser feed from files pinned together by the author store.
 * The caller chooses the exact projection (e.g. runtimeAuthorFiles) before
 * freezing this input; this function never substitutes a newer head.
 */
export function savedAuthorProjectInput(
  record: StoredPack,
  preview: AuthorPackPreview,
  options: { readonly savedOnly?: boolean } = {},
): SavedAuthorProjectInput {
  const { root } = preview;
  if (!root || preview.recordId !== record.id || root.recordId !== record.id) {
    throw new Error('未取得与包记录对应的已保存作者文件。');
  }
  const files = preview.files.map(({ path, fileRevision, bytes }) => ({ path, fileRevision, bytes }));
  const firstPending = !options.savedOnly ? preview.recovery?.[0] : undefined;
  const source = new FolderPackSource(files.map(({ path, bytes }) => ({
    path, read: async () => new Uint8Array(await bytes.arrayBuffer()),
  })), true);
  return {
    source: Object.assign(source, { revision: () => root.head }),
    proof: {
      recordId: record.id, recordEpoch: root.recordEpoch,
      files: files.map(({ path, fileRevision }) => ({ path, fileRevision })),
    },
    async compile(snapshot) {
      try {
        if (firstPending) {
          throw new Error(`[${firstPending.path}] ${firstPending.declarationId}.${firstPending.fieldPath} 有尚未修正的字段输入。`);
        }
        const { parsed, project } = await parsePackWithProject(snapshot);
        return { record: storedPackFromParsed(parsed, record), revision: root.head, project };
      } catch (error) {
        const message = `${record.manifest.modName}@${record.manifest.version}：`
          + (error instanceof Error ? error.message : String(error));
        if (error instanceof PackParseError && error.diagnostics) throw new PackParseError(message, undefined, error.diagnostics);
        throw new Error(message);
      }
    },
  };
}
