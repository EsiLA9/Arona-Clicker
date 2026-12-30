import { contentIdKey, type ContentId } from './content-id';
import { createDefinitionCatalog, type DefinitionCatalog } from './definition-catalog';
import type { AuthorPackPreview } from '../datapack/author-pack-preview';
import type { AuthorLastRunnable } from '../datapack/author-last-runnable';
import { savedAuthorProjectInput, workingProjectInput } from '../datapack/content-project-input';
import { packEditingMode, type StoredPack } from '../datapack/pack-record';
import type { PackageLibrary } from '../datapack/package-library';
import { readProject } from '../datapack/project-source';
import { type ProjectRead } from '../datapack/project-contract';
import { FolderPackSource } from '../datapack/source';
import type { PackWorkingCopies } from '../datapack/working-copy';
import type { PackWorkingCopy } from '../datapack/working-copy-contract';

export type AuthorContentMode = 'baseline' | 'lastRunnable' | 'current';

export interface AuthorContentSource {
  readonly recordId: string;
  readonly recordEpoch: string;
  readonly path: string;
  readonly documentPointer: string;
  readonly label: string;
  readonly revision?: number;
  readonly preparedAt?: number;
  /** Exact image bytes pinned by a successful candidate; never infer from current same-path material. */
  readonly pictureUrl?: string;
}

type Unavailable = { readonly kind: 'unavailable';
  readonly reason: 'missing' | 'duplicate' | 'invalid' | 'stale' | 'no-predecessor' | 'read-failed'; readonly message: string };

export type AuthorContentRead =
  | { readonly kind: 'ready'; readonly key: ContentId; readonly mode: AuthorContentMode; readonly value: unknown;
      readonly source: AuthorContentSource }
  | Unavailable;

type ViewReader = Pick<PackWorkingCopies, 'get' | 'authorSnapshot' | 'workingFileVector'>;
type LibraryReader = Pick<PackageLibrary, 'getPack' | 'pinAuthorFiles' | 'readAuthorLastRunnable'>;

const catalogs = new WeakMap<ProjectRead, DefinitionCatalog>();
const modes = ['baseline', 'lastRunnable', 'current'] as const;
const unavailable = (reason: Unavailable['reason'], message: string): Unavailable =>
  ({ kind: 'unavailable', reason, message });
const stale = () => unavailable('stale', '读取中作者工程或工作稿已变化，请重新查看。');
const labelOf = ({ name, version }: { readonly name: string; readonly version: string }) => name + ' · ' + version;
const pathPointer = (path: string, pointer?: string) => path + (pointer ? '#' + pointer : '');

/**
 * Resolve the same logical declaration in each source. The caller owns selection,
 * so this reader does not retain effective modes or write author/runtime state.
 */
export class AuthorContentSources {
  private readonly work = new WeakMap<PackWorkingCopy, Promise<ProjectRead>>();
  private readonly baseline = new WeakMap<StoredPack, Promise<AuthorContentReadProject>>();

  // Bound by owner lifetime and active reads; errors never become permanent availability.
  private readonly flights = new WeakMap<StoredPack, Map<string, {
    readonly copy: PackWorkingCopy | undefined;
    readonly result: Promise<AuthorContentRead>;
  }>>();

  constructor(private readonly options: {
    readonly owner: (key: ContentId) => StoredPack | undefined;
    readonly library: LibraryReader;
    readonly workingCopies: ViewReader;
  }) {}

  async listSources(key: ContentId) {
    return Promise.all(modes.map(async mode => {
      const read = await this.read(key, mode);
      return read.kind === 'ready' ? { mode, available: true as const, label: read.source.label }
        : { mode, available: false as const, reason: read.reason, message: read.message };
    }));
  }

  async read(key: ContentId, mode: AuthorContentMode,
    pinnedOwner?: Pick<AuthorContentSource, 'recordId' | 'recordEpoch'>): Promise<AuthorContentRead> {
    const requested = Object.freeze({ ...key });
    const { owner: resolveOwner, library, workingCopies } = this.options;
    const owner = pinnedOwner ? library.getPack(pinnedOwner.recordId) : resolveOwner(requested);
    if (!owner || owner.manifest.modName !== key.mod || !owner.authorFiles || !owner.authorRecordEpoch || packEditingMode(owner) !== 'editing') {
      return unavailable('missing', '当前工程没有该 Mod 的作者声明来源。');
    }
    if (pinnedOwner && pinnedOwner.recordEpoch !== owner.authorRecordEpoch) return stale();
    const currentOwner = () => library.getPack(owner.id) === owner;
    const validRequest = () => currentOwner() && (pinnedOwner || resolveOwner(requested) === owner);
    let reads = this.flights.get(owner);
    if (!reads) this.flights.set(owner, reads = new Map());
    const id = JSON.stringify([mode, contentIdKey(requested)]);
    const copy = mode === 'current' ? workingCopies.get(owner.id) : undefined;
    const pending = reads.get(id);
    if (pending && pending.copy === copy) {
      const result = await pending.result;
      return validRequest() ? result : stale();
    }
    const epoch = owner.authorRecordEpoch;
    const result: Promise<AuthorContentRead> = Promise.resolve().then(() => this.resolve(requested, mode, owner, epoch, copy,
      () => currentOwner() && reads.get(id)?.result === result));
    reads.set(id, { copy, result });
    try {
      const read = await result;
      return validRequest() ? read : stale();
    } finally { if (reads.get(id)?.result === result) reads.delete(id); }
  }

  invalidateLastRunnable(keys: readonly ContentId[],pinned?:Pick<AuthorContentSource,'recordId'|'recordEpoch'>): void {
    for (const key of keys) {
      const owner = pinned?this.options.library.getPack(pinned.recordId):this.options.owner(key);
      if(pinned&&owner?.authorRecordEpoch!==pinned.recordEpoch)continue;
      if (owner) this.flights.get(owner)?.delete(JSON.stringify(['lastRunnable', contentIdKey(key)]));
    }
  }

  private async resolve(requested: ContentId, mode: AuthorContentMode, owner: StoredPack,
    epoch: string, copy: PackWorkingCopy | undefined, currentOwner: () => boolean): Promise<AuthorContentRead> {
    const { library, workingCopies } = this.options;
    try {
      if (mode === 'lastRunnable') {
        const saved = await library.readAuthorLastRunnable(owner.id, requested);
        if (!currentOwner()) return stale();
        return saved?.recordEpoch === epoch ? prepared(requested, saved)
          : unavailable('missing', '该声明还没有成功组织的当前编辑内容。');
      }
      if (mode === 'baseline') {
        let read = this.baseline.get(owner);
        if (!read) {
          read = this.readBaseline(owner);
          this.baseline.set(owner, read);
          // A transient storage failure is not a durable property of a frozen source.
          const invalidate = () => { if (this.baseline.get(owner) === read) this.baseline.delete(owner); };
          void read.then(result => {
            if (!('project' in result) && (result.reason === 'stale' || result.reason === 'read-failed')) invalidate();
          }, invalidate);
        }
        const result = await read;
        if (!currentOwner()) return stale();
        return 'project' in result ? fromProject(requested, mode, result) : result;
      }
      let read: Promise<ProjectRead>;
      let revision: number | undefined;
      if (copy) {
        if (workingCopies.authorSnapshot(owner.id)?.root?.recordEpoch !== epoch) return stale();
        revision = copy.revision;
        read = this.work.get(copy) ?? readProject(workingProjectInput(workingCopies, copy).source, false);
        this.work.set(copy, read);
        void read.catch(() => { if (this.work.get(copy) === read) this.work.delete(copy); });
      } else {
        const pin = (await library.pinAuthorFiles([owner.id])).get(owner.id);
        if (!pin || pin.root?.recordEpoch !== epoch || !currentOwner() || workingCopies.get(owner.id)) return stale();
        revision = pin.root.head;
        read = readProject(savedAuthorProjectInput(owner, pin, { savedOnly: true }).source, false);
      }
      const project = await read;
      if (!currentOwner() || workingCopies.get(owner.id) !== copy) return stale();
      return fromProject(requested, mode, {
        project, recordId: owner.id, recordEpoch: epoch, revision, label: labelOf(owner.manifest),
      });
    } catch (error) {
      if (!currentOwner()) return stale();
      return unavailable('read-failed', error instanceof Error ? error.message : String(error));
    }
  }

  private async readBaseline(owner: StoredPack): Promise<AuthorContentReadProject> {
    const { library, workingCopies } = this.options;
    const open = workingCopies.authorSnapshot(owner.id);
    const preview: AuthorPackPreview | undefined = open && open.root?.recordEpoch === owner.authorRecordEpoch
      && open.baselineFiles ? open : (await library.pinAuthorFiles([owner.id], true)).get(owner.id);
    if (!preview?.root || preview.root.recordEpoch !== owner.authorRecordEpoch) return stale();
    const source = preview.root.source;
    // Forking rewrites the manifest of the frozen copy to the target version.
    // Resolve only an explicitly linked predecessor, never a similarly named pack.
    const original = !source.predecessor && source.kind !== 'imported-editing' && source.originalRecordId
      ? library.getPack(source.originalRecordId)?.manifest : undefined;
    const prior = source.predecessor ?? original;
    if (!prior || prior.modName !== owner.manifest.modName) {
      return unavailable('no-predecessor', '这个作者工程没有明确关联的上一大版本。');
    }
    if (!preview.baselineFiles) return unavailable('read-failed', '没有读取到上一大版本的冻结文件。');
    // readProject converts file errors to diagnostics. Keep transient I/O distinct
    // from malformed JSON so a failed snapshot never becomes the cached baseline.
    let failure: Unavailable | undefined;
    const project = await readProject(new FolderPackSource(preview.baselineFiles.map(({ path, bytes }) => ({
      path, read: async () => {
        try { return new Uint8Array(await bytes.arrayBuffer()); }
        catch (error) {
          failure ??= unavailable('read-failed', path + '：' + (error instanceof Error ? error.message : String(error)));
          throw error;
        }
      },
    })), true), false);
    if (failure) return failure;
    return { project, recordId: owner.id, recordEpoch: preview.root.recordEpoch,
      revision: preview.root.baseline, label: labelOf(prior) };
  }
}

type ContentProject = Omit<AuthorContentSource, 'path' | 'documentPointer'> & { readonly project: ProjectRead };
type AuthorContentReadProject = ContentProject | Unavailable;

function fromProject(key: ContentId, mode: AuthorContentMode, { project, ...source }: ContentProject): AuthorContentRead {
  const mod = project.manifest?.modName ?? (project.status === 'complete' ? project.datapack.modName : undefined);
  if (mod !== key.mod) {
    return unavailable('invalid', project.diagnostics[0]?.message ?? '声明源的 Mod 与作者工程不同。');
  }
  let catalog = catalogs.get(project);
  if (!catalog) {
    catalog = createDefinitionCatalog(project);
    catalogs.set(project, catalog);
  }
  const matches = catalog.candidates(key.type, key.id);
  if (matches.length > 1) return unavailable('duplicate', '此版本中的声明 ID 重复，无法确定要显示哪一条。');

  // An unread document/shape can hide another occurrence. Ordinary business-field errors elsewhere do not block read.
  const gap = project.diagnostics.find(issue => issue.stage === 'decode' || issue.code === 'scope.invalid'
    || issue.code === 'table.shape' && issue.documentPointer === '/' + key.type
    || !issue.stage && !matches.length);
  if (gap) return unavailable('invalid', pathPointer(gap.path, gap.documentPointer) + '：' + gap.message);
  const found = matches[0]?.record;
  if (!found?.source.documentPointer) return unavailable('missing', '此版本中没有这条声明。');
  const { path, documentPointer } = found.source;
  if (mode !== 'current') {
    const invalid = project.diagnostics.find(issue => issue.path === path
      && (issue.documentPointer === documentPointer || issue.documentPointer?.startsWith(documentPointer + '/')));
    if (invalid) return unavailable('invalid', pathPointer(invalid.path, invalid.documentPointer) + '：' + invalid.message);
  }
  return { kind: 'ready', mode, key, value: found.value, source: { ...source, path, documentPointer } };
}

function prepared(key: ContentId, saved: AuthorLastRunnable): AuthorContentRead {
  const { recordId, recordEpoch, path, documentPointer, label, preparedAt, value, pictureUrl } = saved;
  return { kind: 'ready', mode: 'lastRunnable', key, value, source: { recordId, recordEpoch, path, documentPointer, label, preparedAt, ...(pictureUrl&&{pictureUrl}) } };
}
