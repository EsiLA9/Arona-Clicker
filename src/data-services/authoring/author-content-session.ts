import { contentIdForDeclaration, contentIdKey, type ContentId } from './content-id';
import type { AuthorContentMode, AuthorContentRead, AuthorContentSource, AuthorContentSources } from './author-content-sources';
import { declarationKey, pointerToken } from '../datapack/declarations';
import { isListField, isSingletonField } from '../datapack/fragment-parser';
import type { AuthorHistoryMode, RememberedAuthorContentMode } from '../datapack/pack-file-storage';
import type { ProjectRead } from '../datapack/project-contract';
import { freezeDocument, isFrozenDocument } from '../datapack/source-snapshot';

export type AuthorContentOwner = Pick<AuthorContentSource, 'recordId' | 'recordEpoch'>;
type Ready = Extract<AuthorContentRead, { kind: 'ready' }>;
type Unavailable = Extract<AuthorContentRead, { kind: 'unavailable' }>;
export type AuthorContentChoice = Omit<Ready, 'mode'> & { readonly mode: AuthorHistoryMode };
export type AuthorContentSelection = AuthorContentChoice | (Unavailable & RememberedAuthorContentMode & {
  readonly source: AuthorContentOwner & { readonly label: string };
});
export type AuthorContentPreferenceOwner = AuthorContentOwner & { readonly mod: string; readonly label: string };
const loading = { kind: 'loading' } as const;
type Restoration = typeof loading | Unavailable;
export type AuthorContentChange = 'selection' | 'current' | 'lastRunnable' | 'restore';
interface RestoreSlot {
  readonly owner: AuthorContentPreferenceOwner;
  /** Set only while the remembered key set is unknown or its read failed. */
  state?: Restoration;
  metadata?: Promise<void>;
  read?: Promise<void>;
  readonly resolving: Map<string, { readonly done: Promise<void>; readonly settle: () => void }>;
}
interface ModePreferences {
  readonly read: (owner: AuthorContentPreferenceOwner) => Promise<readonly RememberedAuthorContentMode[]>;
  readonly save: (owner: AuthorContentOwner, key: ContentId, mode: AuthorContentMode) => Promise<void>;
}
const ownerKey = (owner: AuthorContentOwner) => JSON.stringify([owner.recordId, owner.recordEpoch]);
const selectionKey = (owner: AuthorContentOwner, key: ContentId) => JSON.stringify([ownerKey(owner), contentIdKey(key)]);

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
const messageOf = (error: unknown) => error instanceof Error ? error.message : String(error);
const stale = () => failed('stale', '此声明的作者工程或选择已变化，请重新选择。');
const sameOwner = (a: AuthorContentOwner | undefined, b: AuthorContentOwner | undefined): boolean =>
  !!a && !!b && a.recordId === b.recordId && a.recordEpoch === b.recordEpoch;
const snapshotValue = (v: unknown): unknown =>
  v && typeof v === 'object' && !isFrozenDocument(v) ? freezeDocument(structuredClone(v)) : v;

/** One owner per open author session, independent of workbench tabs and of disk saving. */
export class AuthorContentSession {
  private readonly selected = new Map<string, AuthorContentSelection>();
  private readonly pending = new Map<string, { readonly mode: AuthorContentMode }>();
  private readonly listeners = new Map<string, { key: ContentId; callbacks: Map<(change: AuthorContentChange) => void, AuthorContentOwner | undefined> }>();
  private readonly changed = new Set<() => void>();
  private readonly restored = new Map<string, RestoreSlot>();
  private readonly writes = new Map<string, Promise<void>>();
  private disposed = false;

  constructor(private readonly options: {
    readonly sources: Pick<AuthorContentSources, 'read' | 'listSources'> & Partial<Pick<AuthorContentSources, 'invalidateLastRunnable'>>;
    readonly owner: (key: ContentId) => AuthorContentOwner | undefined;
    readonly validOwner?: (owner: AuthorContentOwner, mod: string) => boolean;
    readonly preferences?: ModePreferences;
  }) {}

  selections(pinnedOwner?:AuthorContentOwner): readonly AuthorContentSelection[] {
    return Object.freeze([...this.selected.values()].filter(row => sameOwner(this.resolveOwner(row.key,pinnedOwner), row.source)));
  }

  choices(): readonly AuthorContentChoice[] {
    return this.selections().filter((row): row is AuthorContentChoice => row.kind === 'ready');
  }

  selection(key: ContentId,pinnedOwner?:AuthorContentOwner): AuthorContentSelection | undefined {
    const owner = this.resolveOwner(key,pinnedOwner);
    return owner && this.selected.get(selectionKey(owner, key));
  }

  choice(key: ContentId,pinnedOwner?:AuthorContentOwner): AuthorContentChoice | undefined {
    const selected = this.selection(key,pinnedOwner);
    return selected?.kind === 'ready' ? selected : undefined;
  }

  restoration(recordId: string, key?: ContentId): Restoration | undefined {
    const slot = [...this.restored.values()].find(slot => slot.owner.recordId === recordId
      && this.validOwner(slot.owner, slot.owner.mod));
    if (!slot) return undefined;
    if (slot.state) return slot.state;
    return (key ? slot.resolving.has(contentIdKey(key)) : slot.resolving.size > 0) ? loading : undefined;
  }

  restore(owners: readonly AuthorContentPreferenceOwner[], retry = false): Promise<void> | undefined {
    const store = this.options.preferences;
    if (!store || this.disposed) return;
    const reading: Promise<void>[] = [];
    for (const owner of owners) {
      const address = ownerKey(owner);
      const before = this.restored.get(address);
      if (before && !(retry && before.state?.kind === 'unavailable')) {
        if (before.read) reading.push(before.read);
        continue;
      }
      const slot: RestoreSlot = { owner, state: loading, resolving: new Map() };
      this.restored.set(address, slot);
      const active = () => !this.disposed && this.restored.get(address) === slot && this.validOwner(owner, owner.mod);
      const notify = () => { if (active()) this.currentChanged(owner.recordId, true); };
      // Do not unblock a remembered key until its own value is resolved. Once
      // metadata is known, unrelated declarations can use their current draft.
      slot.metadata = (async () => {
        try {
          const remembered = await store.read(owner);
          if (!active()) return;
          for (const { key, mode } of remembered) {
            const encoded = contentIdKey(key);
            let settle!: () => void;
            const done = new Promise<void>(resolve => { settle = resolve; });
            const pending = { done, settle };
            slot.resolving.set(encoded, pending);
            void this.readSource(key, mode, owner).then(read => {
              if (!active() || slot.resolving.get(encoded) !== pending) return;
              this.selected.set(selectionKey(owner, key),
                Object.freeze(read.kind === 'ready' && sameOwner(read.source, owner) ? { ...read, mode }
                  : { ...(read.kind === 'unavailable' ? read : stale()), key, mode, source: owner }));
              slot.resolving.delete(encoded);
              this.publish(encoded, 'restore');
              this.notifyChanged();
            }).finally(settle);
          }
          slot.state = undefined;
        } catch (error) {
          slot.state = failed('read-failed', '无法恢复编辑包的版本选择：' + messageOf(error));
        }
      })();
      slot.read = slot.metadata.then(async () => {
        slot.metadata = undefined;
        notify();
        await Promise.all([...slot.resolving.values()].map(({ done }) => done));
      }).finally(() => { slot.read = undefined; });
      reading.push(slot.read);
    }
    return reading.length ? Promise.all(reading).then(() => undefined) : undefined;
  }

  /** An availability query never reads the effective body or waits for unrelated modes. */
  async probe(key: ContentId, mode: AuthorContentMode,pinnedOwner?:AuthorContentOwner): Promise<AuthorContentRead> {
    const owner = this.resolveOwner(key,pinnedOwner);
    if (this.disposed || !owner) return stale();
    const read = await this.readSource(key, mode,pinnedOwner);
    return this.disposed || !sameOwner(owner, this.resolveOwner(key,pinnedOwner))
      || read.kind === 'ready' && !sameOwner(owner, read.source) ? stale() : read;
  }

  async listSources(key: ContentId,pinnedOwner?:AuthorContentOwner) {
    const sources = pinnedOwner?await Promise.all((['baseline','lastRunnable','current'] as const).map(async mode=>{
      const result=await this.probe(key,mode,pinnedOwner);return result.kind==='ready'?{mode,available:true as const,label:result.source.label}:{mode,available:false as const,reason:result.reason,message:result.message};
    })):await this.options.sources.listSources(key);
    const selected = this.selection(key,pinnedOwner);
    if (!selected) return sources;
    return sources.map(row => row.mode !== selected.mode ? row : selected.kind === 'ready'
      ? { mode: selected.mode, available: true as const, label: selected.source.label }
      : { mode: selected.mode, available: false as const, reason: selected.reason, message: selected.message });
  }

  async read(key: ContentId,pinnedOwner?:AuthorContentOwner): Promise<AuthorContentRead> {
    const immutableKey = Object.freeze({ ...key });
    const owner = this.resolveOwner(immutableKey,pinnedOwner);
    if (this.disposed || !owner) return stale();
    const slot = this.restored.get(ownerKey(owner));
    if (slot?.metadata) await slot.metadata;
    const reading = slot?.resolving.get(contentIdKey(immutableKey));
    if (reading) await reading.done;
    if (this.disposed || !sameOwner(owner, this.resolveOwner(immutableKey,pinnedOwner))) return stale();
    const blocked = this.restoration(owner.recordId, immutableKey);
    if (blocked?.kind === 'unavailable') return blocked;
    const selected = this.selection(immutableKey,pinnedOwner);
    if (selected) return selected;
    const current = await this.readSource(immutableKey, 'current',pinnedOwner);
    if (this.disposed || !sameOwner(owner, this.resolveOwner(immutableKey,pinnedOwner))) return stale();
    return this.selection(immutableKey,pinnedOwner) ?? (current.kind === 'ready' && !sameOwner(owner, current.source) ? stale() : current);
  }

  async choose(key: ContentId, mode: AuthorContentMode, stillCurrent: () => boolean = () => true,pinnedOwner?:AuthorContentOwner): Promise<AuthorContentRead> {
    const immutableKey = Object.freeze({ ...key });
    const owner = this.resolveOwner(immutableKey,pinnedOwner);
    if (this.disposed || !owner) return stale();
    const stored = selectionKey(owner, immutableKey);
    const token = { mode };
    this.pending.set(stored, token);
    const live = () => !this.disposed && this.pending.get(stored) === token
      && sameOwner(owner, this.resolveOwner(immutableKey,pinnedOwner)) && stillCurrent();
    try {
      const problem = this.waitForPreference(owner);
      const blocked = problem && await problem;
      if (!live()) return stale();
      if (blocked) return blocked;
      const result = await this.readSource(immutableKey, mode,pinnedOwner);
      if (!live()) return stale();
      if (result.kind === 'unavailable') return result;
      if (!sameOwner(owner, result.source)) return stale();
      const choice = mode === 'current' ? undefined : Object.freeze({ ...result, mode });
      const saved = await this.writeMode(owner, immutableKey, live, choice);
      return saved ? (choice ?? result) : stale();
    } catch (error) {
      return failed('invalid', '未记住版本选择，可重试：' + messageOf(error));
    } finally {
      if (this.pending.get(stored) === token) this.pending.delete(stored);
    }
  }

  /** Also clear a remembered choice whose value is now unavailable. */
  async clear(key: ContentId,pinnedOwner?:AuthorContentOwner): Promise<string | undefined> {
    const owner = this.resolveOwner(key,pinnedOwner);
    if (this.disposed || !owner) return;
    const immutableKey = Object.freeze({ ...key });
    const stored = selectionKey(owner, immutableKey);
    const token = { mode: 'current' } as const;
    this.pending.set(stored, token);
    try {
      const wait = this.waitForPreference(owner);
      const blocked = wait && await wait;
      if (this.disposed || this.pending.get(stored) !== token || !sameOwner(owner, this.resolveOwner(immutableKey,pinnedOwner))) return;
      if (blocked) return blocked.message;
      await this.writeMode(owner, immutableKey, () => !this.disposed && this.pending.get(stored) === token
        && sameOwner(owner, this.resolveOwner(immutableKey,pinnedOwner)));
    } catch (error) {
      return '未记住切回当前编辑，可重试：' + messageOf(error);
    } finally {
      if (this.pending.get(stored) === token) this.pending.delete(stored);
    }
  }

  private waitForPreference(owner: AuthorContentOwner): Promise<Unavailable | undefined> | undefined {
    const address = ownerKey(owner);
    const slot = this.restored.get(address);
    if (!slot?.state) return;
    if (!slot.metadata) this.restore([slot.owner], true);
    const retry = this.restored.get(address);
    return retry?.metadata?.then(() => retry.state?.kind === 'unavailable' ? retry.state : undefined);
  }

  private writeMode(owner: AuthorContentOwner, key: ContentId, live: () => boolean,
    choice?: AuthorContentChoice): Promise<boolean> | boolean {
    const stored = selectionKey(owner, key);
    const update = () => {
      if (this.disposed || !this.validOwner(owner, key.mod, key)) return;
      const resolving = this.restored.get(ownerKey(owner))?.resolving;
      const encoded = contentIdKey(key);
      const waiting = resolving?.get(encoded);
      if (waiting) {
        resolving?.delete(encoded);
        waiting.settle();
      }
      if (choice) this.selected.set(stored, choice);
      else if (!this.selected.delete(stored) && !waiting) return;
      this.publish(encoded, 'selection');
      this.notifyChanged();
    };
    const preferences = this.options.preferences;
    if (!preferences) {
      if (!live()) return false;
      update();
      return true;
    }
    const save = async () => {
      if (!live()) return false;
      await preferences.save(owner, key, choice?.mode ?? 'current');
      // A write already submitted is durable even if its originating tab
      // closes. The next *valid* choice can supersede it, in storage order.
      update();
      return true;
    };
    const previous = this.writes.get(stored);
    const next = previous ? previous.then(save) : save();
    const settled = next.then(() => {}, () => {});
    this.writes.set(stored, settled);
    void settled.then(() => { if (this.writes.get(stored) === settled) this.writes.delete(stored); });
    return next;
  }

  subscribe(key: ContentId, callback: (change: AuthorContentChange) => void,pinnedOwner?:AuthorContentOwner): () => void {
    if (this.disposed) return () => {};
    const encoded = contentIdKey(key);
    let slot = this.listeners.get(encoded);
    if (!slot) {
      slot = { key: Object.freeze({ ...key }), callbacks: new Map() };
      this.listeners.set(encoded, slot);
    }
    slot.callbacks.set(callback,pinnedOwner);
    return () => {
      slot.callbacks.delete(callback);
      if (!slot.callbacks.size && this.listeners.get(encoded) === slot) this.listeners.delete(encoded);
    };
  }

  subscribeChanges(callback: () => void): () => void {
    if (this.disposed) return () => {};
    this.changed.add(callback);
    return () => this.changed.delete(callback);
  }

  /** Bridge existing working-copy notifications; selected history remains pinned. */
  currentChanged(recordId: string, restored = false): void {
    for (const {key,callbacks} of this.listeners.values()) {
      for(const [callback,pinned] of [...callbacks])if(this.resolveOwner(key,pinned)?.recordId===recordId&&(restored||!this.selection(key,pinned)))callback(restored?'restore':'current');
    }
    this.notifyChanged();
  }

  /** New successful history can refresh availability without reselecting a pinned value. */
  sourcesChanged(keys: readonly ContentId[],published?:readonly (AuthorContentOwner&{key:ContentId})[]): void {
    if(published)for(const source of published)this.options.sources.invalidateLastRunnable?.([source.key],source);
    else this.options.sources.invalidateLastRunnable?.(keys);
    for (const key of keys) {
      const owners=published?published.filter(source=>contentIdKey(source.key)===contentIdKey(key)):[this.options.owner(key)].filter((owner):owner is AuthorContentOwner=>!!owner);
      for (const owner of owners) {
        const stored = selectionKey(owner, key);
        if (this.pending.get(stored)?.mode === 'lastRunnable') this.pending.delete(stored);
      }
    }
    for (const encoded of new Set(keys.map(contentIdKey))) this.publish(encoded, 'lastRunnable');
  }

  dispose(): void {
    this.disposed = true;
    this.selected.clear();
    for (const slot of this.restored.values()) for (const { settle } of slot.resolving.values()) settle();
    this.restored.clear();
    this.pending.clear();
    this.writes.clear();
    this.listeners.clear();
    this.changed.clear();
  }

  /** Capture accepted choices before asynchronous reads pin the candidate's current inputs. */
  capture({ include }: { readonly include?: (choice: AuthorContentSelection) => boolean } = {}) {
    const choices = Object.freeze(include ? [...this.selected.values()].filter(include) : this.selections());
    return Object.freeze({
      choices,
      isActive: () => !this.disposed,
      freeze: (projects: readonly AuthorCandidateProject[]): FrozenAuthorCandidate =>
        freezeCandidate(projects, choices,
          (key, source) => !this.disposed && this.validOwner(source, key.mod, key)),
    });
  }

  private validOwner(owner: AuthorContentOwner, mod: string, key?: ContentId): boolean {
    return this.options.validOwner?.(owner, mod) ?? (!!key && sameOwner(this.options.owner(key), owner));
  }

  private resolveOwner(key:ContentId,pinned?:AuthorContentOwner):AuthorContentOwner|undefined {
    return pinned?(this.validOwner(pinned,key.mod,key)?pinned:undefined):this.options.owner(key);
  }

  private publish(encoded: string, change: AuthorContentChange): void {
    for (const notify of [...(this.listeners.get(encoded)?.callbacks.keys() ?? [])]) notify(change);
  }

  private notifyChanged(): void {
    for (const notify of [...this.changed]) notify();
  }

  private async readSource(key: ContentId, mode: AuthorContentMode, owner?: AuthorContentOwner): Promise<AuthorContentRead> {
    try {
      const raw = await this.options.sources.read(key, mode, owner);
      if (raw.kind === 'unavailable') return raw;
      if (raw.mode !== mode || contentIdKey(raw.key) !== contentIdKey(key)) return stale();
      return Object.freeze({ kind: 'ready', key, mode, value: snapshotValue(raw.value),
        source: Object.freeze({ ...raw.source }) });
    } catch (error) {
      return failed('read-failed', messageOf(error));
    }
  }
}

/** An explicit adoption outside the editor has current-only inputs, through the same source manifest. */
export function freezeCurrentAuthorCandidate(projects: readonly AuthorCandidateProject[]): FrozenAuthorCandidate {
  return freezeCandidate(projects, [], () => false);
}

function freezeCandidate(projects: readonly AuthorCandidateProject[], choices: readonly AuthorContentSelection[],
  validOwner: (key: ContentId, source: AuthorContentOwner) => boolean): FrozenAuthorCandidate {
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
        if (!sameOwner(input, choice.source) || !validOwner(key, choice.source)) {
          problem(key, stale());
          continue;
        }
        if (choice.kind === 'unavailable') { problem(key, choice); continue; }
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
      if (!validOwner(key, source) || !input) problem(key, stale());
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
