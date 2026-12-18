import type { AuthorPackPreview } from './pack-authoring-source';
import type { StoredPack } from './pack-manager';

const pinOwners = new WeakMap<AuthorPackPreview, StoredPack>();

/** PackageLibrary issues this only after its catalog owner matches the atomic IDB pin. */
export function attestAuthorPin(preview: AuthorPackPreview, owner: StoredPack): AuthorPackPreview {
  if (!owner.authorFiles || preview.recordId !== owner.id || preview.root?.recordId !== owner.id
    || preview.root?.recordEpoch !== owner.authorRecordEpoch) throw new Error('包目录与作者文件来源不同。');
  const immutableFiles = (files: AuthorPackPreview['files']) => Object.freeze(files.map(file => Object.freeze({ ...file })));
  const source = Object.freeze({ ...preview.source,
    predecessor: preview.source.predecessor && Object.freeze({ ...preview.source.predecessor }) });
  const pin = Object.freeze({
    ...preview,
    root: Object.freeze({ ...preview.root!, source: Object.freeze({ ...preview.root!.source, predecessor: source.predecessor }) }),
    source,
    files: immutableFiles(preview.files),
    baselineFiles: preview.baselineFiles && immutableFiles(preview.baselineFiles),
    recovery: preview.recovery && Object.freeze(preview.recovery.map(row => Object.freeze({ ...row }))),
  });
  pinOwners.set(pin, owner);
  return pin;
}

export function isAuthorPinFor(preview: AuthorPackPreview, owner: StoredPack): boolean {
  return pinOwners.get(preview) === owner;
}
