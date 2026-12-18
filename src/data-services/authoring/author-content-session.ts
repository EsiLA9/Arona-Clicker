import { contentIdForDeclaration, contentIdKey, type ContentId } from './content-id';
import type { AuthorContentMode, AuthorContentRead, AuthorContentSource, AuthorContentSources } from './author-content-sources';
import { declarationKey, pointerToken } from '../datapack/declarations';
import { isListField, isSingletonField } from '../datapack/fragment-parser';
import type { ProjectRead } from '../datapack/project-source';
import { freezeDocument, isFrozenDocument } from '../datapack/source-snapshot';

export type AuthorContentOwner = Pick<AuthorContentSource, 'recordId' | 'recordEpoch'>;
type Ready = Extract<AuthorContentRead, { kind: 'ready' }>;
type Unavailable = Extract<AuthorContentRead, { kind: 'unavailable' }>;
export type AuthorContentChoice = Omit<Ready, 'mode'> & { readonly mode: Exclude<AuthorContentMode, 'current'> };

export interface AuthorCandidateProject extends AuthorContentOwner {
  readonly label: string;
  readonly revision?: number;
  readonly project: ProjectRead;
}

export interface FrozenAuthorDeclaration extends Ready {
  /** Where the candidate uses the value; source may refer to another historical file. */
  readonly placement: Readonly<Pick<AuthorContentSource, 'path' | 'documentPointer'>>;
}

export type FrozenAuthorCandidate =
  | { readonly kind: 'ready'; readonly declarations: readonly FrozenAuthorDeclaration[] }
  | { readonly kind: 'blocked'; readonly issues: readonly (Unavailable & { readonly key: ContentId })[] };

const failed = (reason: Unavailable['reason'], message: string): Unavailable =>
  Object.freeze({ kind: 'unavailable', reason, message });
const stale = () => failed('stale', '此声明的作者工程或选择已变化，请重新选择。');
const sameOwner = (a: AuthorContentOwner | undefined, b: AuthorContentOwner | undefined): boolean =>
  !!a && !!b && a.recordId === b.recordId && a.recordEpoch === b.recordEpoch;
const snapshotValue = (v: unknown): unknown =>
  v && typeof v === 'object' && !isFrozenDocument(v) ? freezeDocument(structuredClone(v)) : v;

/** One owner per open author session, independent of workbench tabs and of disk saving. */
export class AuthorContentSession {
  private readonly selected = new Map<string, AuthorContentChoice>();
  private readonly pending = new Map<string, object>();
  private readonly listeners = new Map<string, { key: ContentId; callbacks: Set<() => void> }>();
  private disposed = false;

  constructor(private readonly options: {
    readonly sources: Pick<AuthorContentSources, 'read' | 'listSources'>;
    readonly owner: (key: ContentId) => AuthorContentOwner | undefined;
  }) {}

  choices(): readonly AuthorContentChoice[] {
    return Object.freeze([...this.selected.values()]);
  }

  choice(key: ContentId): AuthorContentChoice | undefined {
    return this.selected.get(contentIdKey(key));
  }

  async listSources(key: ContentId) {
    const sources = await this.options.sources.listSources(key);
    const selected = this.choice(key);
    if (!selected || !sameOwner(this.options.owner(key), selected.source)) return sources;
    return sources.map(row => row.mode === selected.mode
      ? { mode: selected.mode, available: true as const, label: selected.source.label } : row);
  }

  async read(key: ContentId): Promise<AuthorContentRead> {
    const immutableKey = Object.freeze({ ...key });
    const encoded = contentIdKey(immutableKey);
    const liveOwner = this.options.owner(immutableKey);
    if (this.disposed || !liveOwner) return stale();
    const owner = { ...liveOwner };
    const selected = this.selected.get(encoded);
    if (selected) return sameOwner(owner, selected.source) ? selected : stale();
    const current = await this.readSource(immutableKey, 'current');
    if (this.disposed || !sameOwner(owner, this.options.owner(immutableKey))) return stale();
    const latest = this.selected.get(encoded);
    return latest ? sameOwner(owner, latest.source) ? latest : stale()
      : current.kind === 'ready' && !sameOwner(owner, current.source) ? stale() : current;
  }

  async choose(key: ContentId, mode: AuthorContentMode, stillCurrent: () => boolean = () => true): Promise<AuthorContentRead> {
    const immutableKey = Object.freeze({ ...key });
    const encoded = contentIdKey(immutableKey);
    const liveOwner = this.options.owner(immutableKey);
    if (this.disposed || !liveOwner) return stale();
    const owner = { ...liveOwner };
    const token = {};
    this.pending.set(encoded, token);
    try {
      const result = await this.readSource(immutableKey, mode);
      if (this.disposed || this.pending.get(encoded) !== token || !stillCurrent()
        || !sameOwner(owner, this.options.owner(immutableKey))) return stale();
      if (result.kind === 'unavailable') return result;
      if (!sameOwner(owner, result.source)) return stale();
      if (mode === 'current') {
        if (this.selected.delete(encoded)) this.publish(encoded);
        return result;
      }
      const choice = Object.freeze({ ...result, mode });
      this.selected.set(encoded, choice);
      this.publish(encoded);
      return choice;
    } finally {
      if (this.pending.get(encoded) === token) this.pending.delete(encoded);
    }
  }

  /** An explicit clear must also work for a deleted or no longer loadable declaration. */
  clear(key: ContentId): void {
    const encoded = contentIdKey(key);
    this.pending.delete(encoded);
    if (this.selected.delete(encoded)) this.publish(encoded);
  }

  subscribe(key: ContentId, callback: () => void): () => void {
    if (this.disposed) return () => {};
    const encoded = contentIdKey(key);
    let slot = this.listeners.get(encoded);
    if (!slot) {
      slot = { key: Object.freeze({ ...key }), callbacks: new Set() };
      this.listeners.set(encoded, slot);
    }
    slot.callbacks.add(callback);
    return () => {
      slot.callbacks.delete(callback);
      if (!slot.callbacks.size && this.listeners.get(encoded) === slot) this.listeners.delete(encoded);
    };
  }

  /** Bridge existing working-copy notifications; selected history remains pinned. */
  currentChanged(recordId: string): void {
    for (const [encoded, { key }] of [...this.listeners]) {
      const choice = this.selected.get(encoded);
      const owner = this.options.owner(key);
      if (choice ? !sameOwner(owner, choice.source) && (choice.source.recordId === recordId || owner?.recordId === recordId)
        : owner?.recordId === recordId) this.publish(encoded);
    }
  }

  /** New successful history can refresh availability without reselecting a pinned value. */
  sourcesChanged(keys: readonly ContentId[]): void {
    for (const encoded of new Set(keys.map(contentIdKey))) this.publish(encoded);
  }

  dispose(): void {
    this.disposed = true;
    this.selected.clear();
    this.pending.clear();
    this.listeners.clear();
  }

  /** Capture accepted choices before asynchronous reads pin the candidate's current inputs. */
  capture({ include }: { readonly include?: (choice: AuthorContentChoice) => boolean } = {}) {
    const choices = include ? Object.freeze(this.choices().filter(include)) : this.choices();
    return Object.freeze({
      choices,
      isActive: () => !this.disposed,
      freeze: (projects: readonly AuthorCandidateProject[]): FrozenAuthorCandidate =>
        freezeCandidate(projects, choices,
          key => this.disposed ? undefined : this.options.owner(key)),
    });
  }

  private publish(encoded: string): void {
    for (const notify of [...(this.listeners.get(encoded)?.callbacks ?? [])]) notify();
  }

  private async readSource(key: ContentId, mode: AuthorContentMode): Promise<AuthorContentRead> {
    try {
      const raw = await this.options.sources.read(key, mode);
      if (raw.kind === 'unavailable') return raw;
      if (raw.mode !== mode || contentIdKey(raw.key) !== contentIdKey(key)) return stale();
      return Object.freeze({ kind: 'ready', key, mode, value: snapshotValue(raw.value),
        source: Object.freeze({ ...raw.source }) });
    } catch (error) {
      return failed('invalid', error instanceof Error ? error.message : String(error));
    }
  }
}

/** An explicit adoption outside the editor has current-only inputs, through the same source manifest. */
export function freezeCurrentAuthorCandidate(projects: readonly AuthorCandidateProject[]): FrozenAuthorCandidate {
  return freezeCandidate(projects, [], () => undefined);
}

function freezeCandidate(projects: readonly AuthorCandidateProject[], choices: readonly AuthorContentChoice[],
  owner: (key: ContentId) => AuthorContentOwner | undefined): FrozenAuthorCandidate {
  const overrides = new Map(choices.map(choice => [contentIdKey(choice.key), choice]));
  const encountered = new Map<string, number>();
  const declarations: FrozenAuthorDeclaration[] = [];
  const issues: Array<Unavailable & { readonly key: ContentId }> = [];
  const problem = (key: ContentId, issue: Unavailable) => issues.push(Object.freeze({ key, ...issue }));

  for (const input of projects) {
    const { project } = input;
    const mod = project.manifest?.modName ?? (project.status === 'complete' ? project.datapack.modName : undefined);
    for (const row of project.definitions) {
      const key = contentIdForDeclaration(mod, row);
      const documentPointer = row.source.documentPointer;
      if (!key || !documentPointer) continue;
      Object.freeze(key);
      const encoded = contentIdKey(key);
      const choice = overrides.get(encoded);
      if (choice) {
        encountered.set(encoded, (encountered.get(encoded) ?? 0) + 1);
        if (!sameOwner(input, choice.source) || !sameOwner(owner(key), choice.source)) {
          problem(key, stale());
          continue;
        }
        const gap = project.diagnostics.find(issue => issue.stage === 'decode' || issue.code === 'scope.invalid'
          || issue.code === 'table.shape' && issue.documentPointer === '/' + key.type);
        if (gap) {
          problem(key, failed('invalid', gap.path + '：' + gap.message));
          continue;
        }
      }
      const placement = Object.freeze({ path: row.source.path, documentPointer });
      const source = choice?.source ?? Object.freeze({ recordId: input.recordId, recordEpoch: input.recordEpoch,
        label: input.label, revision: input.revision, ...placement });
      declarations.push(Object.freeze({ kind: 'ready', key, mode: choice?.mode ?? 'current',
        value: choice ? choice.value : snapshotValue(row.value), source, placement }));
    }
  }

  for (const [encoded, { key, source }] of overrides) {
    const count = encountered.get(encoded) ?? 0;
    if (count > 1) problem(key, failed('duplicate', '当前输入中有多条相同声明，未应用历史选择。'));
    else if (!count) {
      const input = projects.find(project => sameOwner(project, source));
      if (!sameOwner(owner(key), source) || !input) problem(key, stale());
      else {
        const gap = input.project.diagnostics.find(issue => issue.stage === 'decode' || issue.code === 'scope.invalid'
          || issue.code === 'table.shape' && issue.documentPointer === '/' + key.type);
        problem(key, gap ? failed('invalid', gap.path + '：' + gap.message)
          : failed('missing', '当前输入已没有此声明，不能用历史版本重新创建。'));
      }
    }
  }
  return issues.length ? Object.freeze({ kind: 'blocked', issues: Object.freeze(issues) })
    : Object.freeze({ kind: 'ready', declarations: Object.freeze(declarations) });
}

/** Replace only the declared values located in this pinned current file before validation. */
export function overlayAuthorFile(raw: Record<string, unknown>, replacements: readonly FrozenAuthorDeclaration[]):
  Record<string, unknown> {
  if (!replacements.length) return raw;
  // Snapshot inputs are frozen by the canonical decoder. Do not freeze a mutable caller's draft.
  if (!isFrozenDocument(raw)) raw = freezeDocument(structuredClone(raw)) as typeof raw;
  const next = { ...raw };
  for (const { key: { type, id }, value, placement: { documentPointer } } of replacements) {
    const original = raw[type];
    const base = '/' + type;
    if (type === 'extras' && original && typeof original === 'object' && !Array.isArray(original)
      && documentPointer === base + '/' + pointerToken(id) && Object.prototype.hasOwnProperty.call(original, id)) {
      if (next[type] === original) next[type] = { ...original };
      Object.defineProperty(next[type], id, { configurable: true, enumerable: true, writable: true, value });
    } else if (isListField(type) && Array.isArray(original) && /^\/(0|[1-9][0-9]*)$/.test(documentPointer.slice(base.length))
      && documentPointer.startsWith(base + '/')) {
      const position = Number(documentPointer.slice(base.length + 1));
      if (declarationKey(type, original[position]) !== id || declarationKey(type, value) !== id) {
        throw new Error('候选声明已发生变化：' + id);
      }
      if (next[type] === original) next[type] = [...original];
      (next[type] as unknown[])[position] = value;
    } else if (isSingletonField(type) && original && documentPointer === base && declarationKey(type, original) === id) {
      next[type] = value;
    } else throw new Error('无法定位候选声明：' + id);
  }
  freezeDocument(next);
  return next;
}
