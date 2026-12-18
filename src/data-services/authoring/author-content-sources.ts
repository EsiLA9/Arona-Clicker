import type { ContentId } from './content-id';
import { createDefinitionCatalog, type DefinitionCatalog } from './definition-catalog';
import type { AuthorPackPreview } from '../datapack/pack-authoring-source';
import type { AuthorLastRunnable } from '../datapack/author-last-runnable';
import { savedAuthorProjectInput, workingProjectInput } from '../datapack/content-project-input';
import { packEditingMode, type StoredPack } from '../datapack/pack-manager';
import type { PackageLibrary } from '../datapack/package-library';
import { readProject, type ProjectRead } from '../datapack/project-source';
import { FolderPackSource } from '../datapack/source';
import type { PackWorkingCopies, PackWorkingCopy } from '../datapack/working-copy';

export type AuthorContentMode = 'baseline' | 'lastRunnable' | 'current';

export interface AuthorContentSource {
  readonly recordId: string;
  readonly recordEpoch: string;
  readonly path: string;
  readonly documentPointer: string;
  readonly label: string;
  readonly revision?: number;
  readonly preparedAt?: number;
}

type Unavailable = { readonly kind: 'unavailable';
  readonly reason: 'missing' | 'duplicate' | 'invalid' | 'stale' | 'no-predecessor'; readonly message: string };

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
    const currentOwner = () => (pinnedOwner || resolveOwner(requested) === owner) && library.getPack(owner.id) === owner;
    try {
      if (mode === 'lastRunnable') {
        const saved = await library.readAuthorLastRunnable(owner.id, requested);
        if (!currentOwner()) return stale();
        return saved?.recordEpoch === owner.authorRecordEpoch ? prepared(requested, saved)
          : unavailable('missing', '该声明还没有成功组织的当前编辑内容。');
      }
      if (mode === 'baseline') {
        let read = this.baseline.get(owner);
        if (!read) {
          read = this.readBaseline(owner);
          this.baseline.set(owner, read);
          // A transient storage failure is not a durable property of a frozen source.
          void read.catch(() => { if (this.baseline.get(owner) === read) this.baseline.delete(owner); });
        }
        const result = await read;
        if (!currentOwner()) return stale();
        return 'project' in result ? fromProject(requested, mode, result) : result;
      }
      const copy = workingCopies.get(owner.id);
      let read: Promise<ProjectRead>;
      let revision: number | undefined;
      if (copy) {
        if (workingCopies.authorSnapshot(owner.id)?.root?.recordEpoch !== owner.authorRecordEpoch) return stale();
        revision = copy.revision;
        read = this.work.get(copy) ?? readProject(workingProjectInput(workingCopies, copy).source, false);
        this.work.set(copy, read);
      } else {
        const pin = (await library.pinAuthorFiles([owner.id])).get(owner.id);
        if (!pin || pin.root?.recordEpoch !== owner.authorRecordEpoch || !currentOwner() || workingCopies.get(owner.id)) return stale();
        revision = pin.root.head;
        read = readProject(savedAuthorProjectInput(owner, pin, { savedOnly: true }).source, false);
      }
      const project = await read;
      if (!currentOwner() || workingCopies.get(owner.id) !== copy) return stale();
      return fromProject(requested, mode, {
        project, recordId: owner.id, recordEpoch: owner.authorRecordEpoch, revision, label: labelOf(owner.manifest),
      });
    } catch (error) {
      if (!currentOwner()) return stale();
      return unavailable('invalid', error instanceof Error ? error.message : String(error));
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
    if (!preview.baselineFiles) return unavailable('invalid', '没有读取到上一大版本的冻结文件。');
    const project = await readProject(new FolderPackSource(preview.baselineFiles.map(({ path, bytes }) => ({
      path, read: async () => new Uint8Array(await bytes.arrayBuffer()),
    })), true), false);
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
  const { recordId, recordEpoch, path, documentPointer, label, preparedAt, value } = saved;
  return { kind: 'ready', mode: 'lastRunnable', key, value, source: { recordId, recordEpoch, path, documentPointer, label, preparedAt } };
}
