import { describe, expect, it, vi } from 'vitest';
import { AuthorContentSession, freezeCurrentAuthorCandidate, overlayAuthorFile, type AuthorCandidateProject, type AuthorContentPreferenceOwner, type FrozenAuthorDeclaration } from '../../src/data-services/authoring/author-content-session';
import type { AuthorContentMode, AuthorContentRead } from '../../src/data-services/authoring/author-content-sources';
import type { ContentId, ContentType } from '../../src/data-services/authoring/content-id';
import { readProject } from '../../src/data-services/datapack/project-source';
import { declaredDocumentFacts } from '../../src/data-services/datapack/declared-document';
import { FolderPackSource } from '../../src/data-services/datapack/source';

const owner = { recordId: 'author:m', recordEpoch: 'start' };
const getKey = (type: ContentType, id: string, mod = 'm'): ContentId => ({ mod, type, id });
const A = getKey('items', 'm:A:with:colon');
const B = getKey('items', 'm:B');
const C = getKey('items', 'm:C');
const item = (key: ContentId, name: string) => ({ id: key.id, name, description: name, maxStack: 99, rarity: 'common', type: 'material' });
const error = { kind: 'unavailable', reason: 'missing', message: 'No source' } as const;
function ready(key: ContentId, mode: AuthorContentMode, value: unknown = item(key, mode), path = 'old/book.json'): AuthorContentRead {
  return { kind: 'ready', key, mode, value,
    source: { ...owner, path, documentPointer: '/items/7', label: 'Catalog era I', revision: 7 } };
}
function fixture() {
  let scope: typeof owner | undefined = { ...owner };
  const read = vi.fn<(key: ContentId, mode: AuthorContentMode) => Promise<AuthorContentRead>>(
    async (key, mode) => ready(key, mode));
  const listSources = vi.fn(async () => [{ mode:'baseline' as const, available:false as const, ...error }]);
  const session = new AuthorContentSession({ sources: { read, listSources }, owner: () => scope });
  return { session, read, listSources, setOwner: (value: typeof scope) => { scope = value; } };
}
const defer = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
};
async function project(doc: Record<string, unknown>, others: Record<string, unknown> = {}): Promise<AuthorCandidateProject> {
  const files = { 'new/book.json': doc, ...others };
  const manifest = { formatVersion: 2, name: 'Editing now', version: '1.0.0', modName: 'm',
    dependencies: [], definitions: Object.keys(files), order: {} };
  const inputs = { 'datapack.json': manifest, ...files };
  const encoder = new TextEncoder();
  return { ...owner, label: 'Working project', revision: 17,
    project: await readProject(new FolderPackSource(Object.entries(inputs).map(([path, value]) => ({
      path, read: async () => encoder.encode(JSON.stringify(value)),
    })), true), false) };
}

describe('author content session', () => {
  it('keeps explicit unadopted same-mod history separate from the formal owner and its capture', async()=>{
    const other={recordId:'author:m-edit',recordEpoch:'second'};
    const known=new Map([[owner.recordId,owner.recordEpoch],[other.recordId,other.recordEpoch]]);
    const read=async(key:ContentId,mode:AuthorContentMode,pinned?:typeof owner):Promise<AuthorContentRead>=>{
      const value=ready(key,mode,item(key,(pinned??owner).recordId));
      return value.kind==='ready'?{...value,source:{...value.source,...(pinned??owner)}}:value;
    };
    const save=vi.fn(async()=>{});
    const session=new AuthorContentSession({sources:{read,listSources:async()=>[]},owner:()=>owner,
      validOwner:(p,mod)=>mod==='m'&&known.get(p.recordId)===p.recordEpoch,preferences:{read:async()=>[],save}});
    await session.restore([{...owner,mod:'m',label:'A'},{...other,mod:'m',label:'B'}]);
    const a=await session.choose(A,'baseline');
    const b=await session.choose(A,'lastRunnable',()=>true,other);
    expect(session.selection(A)).toBe(a);expect(session.selection(A,other)).toBe(b);
    expect(session.selections()).toEqual([a]);expect(session.selections(other)).toEqual([b]);
    expect(session.capture().freeze([await project({items:[item(A,'now')]})])).toMatchObject({kind:'ready',declarations:[{mode:'baseline',source:owner}]});
    expect(session.capture({include:choice=>choice.source.recordId===other.recordId}).freeze([{...await project({items:[item(A,'now')]}),...other}])).toMatchObject({kind:'ready',declarations:[{mode:'lastRunnable',source:other}]});
    await session.clear(A,other);expect(session.selection(A)).toBe(a);expect(session.selection(A,other)).toBeUndefined();
    expect(save).toHaveBeenLastCalledWith(other,A,'current');
    known.set(other.recordId,'recreated');
    expect(await session.probe(A,'baseline',other)).toMatchObject({kind:'unavailable',reason:'stale'});
  });
  it('shares one mode across views, keeps another declaration independent, and retains selection on tab close', async () => {
    const { session } = fixture();
    const first = vi.fn(), other = vi.fn(), second = vi.fn();
    const close = session.subscribe(A, first);
    session.subscribe(B, other);
    const selected = await session.choose(A, 'baseline');
    expect(first).toHaveBeenCalledOnce();
    expect(other).not.toHaveBeenCalled();
    close();
    session.subscribe(A, second);
    expect(await session.read({ ...A })).toBe(selected);
    expect(await session.read(B)).toMatchObject({ kind:'ready', mode:'current' });
    expect(session.choices()).toEqual([selected]);
    session.clear(A);
    expect(second).toHaveBeenCalledOnce();
    expect(await session.read(A)).toMatchObject({ kind:'ready', mode:'current' });
  });

  it('retains the frozen last choice while a slow or failing change is read, and discards reverse-order replies', async () => {
    const { session, read } = fixture();
    const old = await session.choose(A, 'baseline');
    const pending = defer<AuthorContentRead>();
    read.mockReturnValueOnce(pending.promise);
    const slow = session.choose(A, 'lastRunnable');
    expect(await session.read(A)).toBe(old);
    expect(await session.read(C)).toMatchObject({ kind:'ready', mode:'current' });
    read.mockResolvedValueOnce(error);
    expect(await session.choose(A, 'lastRunnable')).toBe(error);
    expect(await session.read(A)).toBe(old);
    await session.choose(A, 'current');
    pending.resolve(ready(A, 'lastRunnable'));
    expect(await slow).toMatchObject({ kind:'unavailable', reason:'stale' });
    expect(session.choices()).toHaveLength(0);
  });

  it('keeps a sticky source value frozen, even if the provider reuses a mutable object or removes the old version', async () => {
    const { session, read } = fixture();
    const baseline = { ...item(A, 'Original'), description: { text:'Original' } };
    read.mockResolvedValueOnce(ready(A, 'baseline', baseline));
    const selected = await session.choose(A, 'baseline');
    baseline.description.text = 'Changed outside';
    expect(selected).toMatchObject({ value:{ description:{ text:'Original' } } });
    expect(await session.read(A)).toBe(selected);
    expect(await session.listSources(A)).toEqual([{ mode:'baseline', available:true, label:'Catalog era I' }]);
    expect(read).toHaveBeenCalledOnce();
  });

  it('blocks old in-flight and pinned choices on owner change, without applying them to the replacement project', async () => {
    const { session, read, setOwner } = fixture();
    await session.choose(A, 'baseline');
    const pending = defer<AuthorContentRead>();
    read.mockReturnValueOnce(pending.promise);
    const slow = session.choose(B, 'lastRunnable');
    const captured = session.capture();
    setOwner({ recordId:'another-project', recordEpoch:'another' });
    pending.resolve(ready(B, 'lastRunnable'));
    expect(await slow).toMatchObject({ kind:'unavailable', reason:'stale' });
    expect(await session.read(A)).toMatchObject({ kind:'unavailable', reason:'stale' });
    expect(captured.freeze([await project({ items:[item(A, 'new')] })]))
      .toMatchObject({ kind:'blocked', issues:[{ key:A, reason:'stale' }] });
    session.clear(A);
    expect(session.choices()).toHaveLength(0);
  });

  it('detaches listeners on dispose and cannot publish a late selection', async () => {
    const { session, read } = fixture();
    const pending = defer<AuthorContentRead>();
    read.mockReturnValueOnce(pending.promise);
    const notify = vi.fn();
    session.subscribe(A, notify);
    const slow = session.choose(A, 'baseline');
    const captured = session.capture();
    session.dispose();
    pending.resolve(ready(A, 'baseline'));
    expect(captured.isActive()).toBe(false);
    expect(await slow).toMatchObject({ kind:'unavailable', reason:'stale' });
    expect(session.choices()).toEqual([]);
    expect(notify).not.toHaveBeenCalled();
  });

  it('notifies only the affected current views as working copies change, without repinning selected history', async () => {
    const { session } = fixture();
    await session.choose(A, 'baseline');
    const history = vi.fn(), working = vi.fn();
    session.subscribe(A, history);
    session.subscribe(B, working);
    session.currentChanged('unrelated');
    expect(working).not.toHaveBeenCalled();
    session.currentChanged(owner.recordId);
    expect(history).not.toHaveBeenCalled();
    expect(working).toHaveBeenCalledOnce();
  });

  it('freezes A1/B2/C3 from one choice capture; overlays in place before validation and never imports historical siblings', async () => {
    const { session, read } = fixture();
    read.mockResolvedValueOnce(ready(A, 'baseline', item(A, 'A1')))
      .mockResolvedValueOnce(ready(B, 'lastRunnable', item(B, 'B2'), 'previous-run.json'));
    await session.choose(A, 'baseline');
    await session.choose(B, 'lastRunnable');
    const capture = session.capture();
    session.clear(A);
    // Broken current fields still carry a stable key; the historical value must replace before validation.
    const original = { items:[{ id:A.id, name:74 }, item(B, 'B3'), item(C, 'C3')], other:'unrelated' };
    const current = await project(original);
    const frozen = capture.freeze([current]);
    expect(frozen.kind, JSON.stringify(frozen)).toBe('ready');
    if (frozen.kind !== 'ready') throw new Error(JSON.stringify(frozen));
    const pick = (key: ContentId) => frozen.declarations.find(d => d.key.id === key.id);
    expect(pick(A)).toMatchObject({ mode:'baseline', value:{name:'A1'}, source:{path:'old/book.json'},
      placement:{path:'new/book.json', documentPointer:'/items/0'} });
    expect(pick(B)).toMatchObject({ mode:'lastRunnable', value:{name:'B2'}, source:{path:'previous-run.json'} });
    expect(pick(C)).toMatchObject({ mode:'current', value:{name:'C3'}, source:{path:'new/book.json',revision:17} });
    const overlays = frozen.declarations.filter(row => row.mode !== 'current');
    const prepared = overlayAuthorFile(original, overlays);
    expect(prepared).toMatchObject({ items:[{name:'A1'}, {name:'B2'}, {name:'C3'}], other:'unrelated' });
    expect(original.items[0].name).toBe(74);
    expect(Object.isFrozen(original.items[0])).toBe(false);
    expect(declaredDocumentFacts(original).diagnostics.some(row => row.pointer.startsWith('/items/0/'))).toBe(true);
    expect(declaredDocumentFacts(prepared).diagnostics.some(row => row.pointer.startsWith('/items/0/'))).toBe(false);
    original.items[2].name = 'C4';
    expect(pick(C)).toMatchObject({ value:{name:'C3'} });
    expect(() => overlayAuthorFile({ items: [...original.items].reverse() }, overlays)).toThrow('候选声明已发生变化');
  });

  it('limits a trial by allowed Mods without changing the choices in the live editor', async () => {
    const { session } = fixture();
    const independent = getKey('items', 'other:D', 'other');
    await session.choose(A, 'baseline');
    await session.choose(independent, 'baseline');
    const scoped = session.capture({ include: choice => choice.key.mod === 'm' });
    expect(scoped.choices.map(choice => choice.key)).toEqual([A]);
    expect(scoped.freeze([await project({items:[item(A, 'A3')]})])).toMatchObject({ kind:'ready' });
    expect(session.choices()).toHaveLength(2);
  });

  it('produces the same current source manifest for formal adoption when there is no open editor', async () => {
    const current = await project({ items:[item(A, 'A3')] });
    expect(freezeCurrentAuthorCandidate([current])).toEqual(fixture().session.capture().freeze([current]));
  });

  it('overlays resourceId, singleton and escaped extra keys without disturbing their neighbours', () => {
    const source = { ...owner, label:'source', path:'old.json', documentPointer:'/old' };
    const replacement = (type: ContentType, id: string, documentPointer: string, value: unknown): FrozenAuthorDeclaration =>
      ({ kind:'ready', key:getKey(type, id), mode:'baseline', value, source,
        placement:{ path:'new.json', documentPointer } });
    const original = {
      resourceDefinitions:[{ resourceId:'m:credits', wallet:'Global' }, { resourceId:'m:other' }],
      affectionConfig:{ maxLevel:20 },
      extras:{ 'key/~':1, sibling:42 },
    };
    const next = overlayAuthorFile(original, [
      replacement('resourceDefinitions', 'm:credits', '/resourceDefinitions/0', { resourceId:'m:credits', wallet:'InitRun' }),
      replacement('affectionConfig', 'affectionConfig', '/affectionConfig', { maxLevel:50 }),
      replacement('extras', 'key/~', '/extras/key~1~0', 7),
    ]);
    expect(next).toEqual({
      resourceDefinitions:[{ resourceId:'m:credits', wallet:'InitRun' }, { resourceId:'m:other' }],
      affectionConfig:{ maxLevel:50 }, extras:{ 'key/~':7, sibling:42 },
    });
    expect(original.extras['key/~']).toBe(1);
  });

  it('fails closed for detected duplicates, deleted declarations, and unreadable source positions', async () => {
    const { session } = fixture();
    await session.choose(A, 'baseline');
    const captured = session.capture();
    expect(captured.freeze([await project({ items:[item(B, 'Other')] })]))
      .toMatchObject({ kind:'blocked', issues:[{ key:A, reason:'missing' }] });
    expect(captured.freeze([await project({ items:[item(A, 'Here')] }, { 'dupe.json':{ items:[item(A, 'Also here')] } })]))
      .toMatchObject({ kind:'blocked', issues:[{ key:A, reason:'duplicate' }] });
    expect(captured.freeze([await project({ items:17 })]))
      .toMatchObject({ kind:'blocked', issues:[{ key:A, reason:'invalid' }] });
    session.clear(A);
    expect(session.capture().freeze([await project({ items:[item(B, 'Other')] })]))
      .toMatchObject({ kind:'ready', declarations:[{ key:B, mode:'current' }] });
  });
});

describe('editor-pack version memory', () => {
  const origin = { ...owner, mod:'m', label:'Editing' } satisfies AuthorContentPreferenceOwner;
  const other = { ...origin, recordId:'author:m-2', recordEpoch:'other' };
  const recreated = { ...origin, recordEpoch:'new-epoch' };
  type ModeRow = {key: ContentId; mode: 'baseline' | 'lastRunnable'};
  const address = ({recordId, recordEpoch}:typeof owner) => recordId + '/' + recordEpoch;

  function memory() {
    const saved = new Map<string, readonly ModeRow[]>();
    let originNow = origin;
    const getModes = vi.fn(async (own:typeof owner) => saved.get(address(own)) ?? []);
    const save = vi.fn(async (own:typeof owner, key:ContentId, mode:AuthorContentMode) => {
      const rows = (saved.get(address(own)) ?? []).filter(row => row.key.id !== key.id);
      saved.set(address(own), mode === 'current' ? rows : [...rows, {key,mode}]);
    });
    const read = vi.fn(async (key: ContentId, mode: AuthorContentMode, scoped?: typeof owner): Promise<AuthorContentRead> => {
      const value=ready(key,mode);
      if (value.kind !== 'ready') return value;
      return { ...value, source:{...value.source,...(scoped ?? originNow)} };
    });
    const create = () => new AuthorContentSession({ sources:{ read, listSources:async()=>[] },
      owner:() => originNow, validOwner: () => true, preferences:{ read:getModes, save } });
    return { create, read, getModes, save, saved, setOwner:(next:typeof origin)=>{ originNow=next; } };
  }

  it('only stores non-current modes, re-pins on entry, and restores unopened selections for the candidate', async () => {
    const f = memory();
    let session=f.create();
    await session.restore([origin]);
    await session.choose(A,'baseline');
    await session.choose(B,'lastRunnable');
    expect(f.saved.get(address(origin))).toEqual([{key:A,mode:'baseline'},{key:B,mode:'lastRunnable'}]);
    const old = session.capture();
    session.dispose();
    expect(old.isActive()).toBe(false);
    session=f.create();
    const restoring=session.restore([origin]);
    expect(session.restoration(origin.recordId)?.kind).toBe('loading');
    await restoring;
    expect(session.restoration(origin.recordId)).toBeUndefined();
    expect(f.read).toHaveBeenCalledWith(B, 'lastRunnable', origin);
    const candidate = session.capture().freeze([await project({items:[item(A,'3'),item(B,'3'),item(C,'3')]})]);
    expect(candidate).toMatchObject({kind:'ready',declarations:[
      {key:A,mode:'baseline'}, {key:B,mode:'lastRunnable'}, {key:C,mode:'current'},
    ]});
    await session.clear(A);
    expect(f.saved.get(address(origin))).toEqual([{key:B,mode:'lastRunnable'}]);
    f.setOwner(other);
    await session.restore([other]);
    expect(await session.read(B)).toMatchObject({kind:'ready',mode:'current'});
    f.setOwner(recreated);
    await session.restore([recreated]);
    expect(await session.read(B)).toMatchObject({kind:'ready',mode:'current'});
  });

  it('preserves an unavailable remembered choice; does not prepare the current declaration instead', async () => {
    const f=memory(), session=f.create();
    f.saved.set(address(origin), [{key:A,mode:'baseline'}]);
    f.read.mockResolvedValueOnce(error);
    await session.restore([origin]);
    expect(await session.read(A)).toMatchObject({kind:'unavailable',mode:'baseline',message:'No source'});
    expect(session.selections()).toMatchObject([{key:A,mode:'baseline',kind:'unavailable'}]);
    expect(session.capture().freeze([await project({items:[item(A,'3')]})]))
      .toMatchObject({kind:'blocked',issues:[{key:A,reason:'missing'}]});
    await session.clear(A);
    expect(await session.read(A)).toMatchObject({kind:'ready',mode:'current'});
    expect(f.saved.get(address(origin))).toEqual([]);
  });

  it('never writes an obsolete lookup or claims a failed preference was remembered', async () => {
    const f=memory(), session=f.create();
    await session.restore([origin]);
    const prior=defer<AuthorContentRead>();
    f.read.mockReturnValueOnce(prior.promise);
    const obsolete=session.choose(A,'baseline');
    await session.choose(A,'lastRunnable');
    prior.resolve(ready(A,'baseline'));
    expect(await obsolete).toMatchObject({kind:'unavailable',reason:'stale'});
    expect(f.save).toHaveBeenCalledTimes(1);
    f.save.mockRejectedValueOnce(new Error('quota'));
    expect(await session.choose(A,'baseline')).toMatchObject({kind:'unavailable',message:expect.stringContaining('未记住')});
    expect(session.choice(A)?.mode).toBe('lastRunnable');
    expect(f.saved.get(address(origin))).toEqual([{key:A,mode:'lastRunnable'}]);
    f.save.mockRejectedValueOnce(new Error('quota'));
    expect(await session.clear(A)).toContain('未记住');
    expect(await session.clear(A)).toBeUndefined();
    expect(session.choice(A)).toBeUndefined();
  });

  it('retries a failed metadata read explicitly and keeps a committed choice separate from its disposed UI', async () => {
    const f=memory(), session=f.create();
    f.getModes.mockRejectedValueOnce(new Error('cannot read'));
    await session.restore([origin]);
    expect(session.restoration(origin.recordId)).toMatchObject({kind:'unavailable',message:expect.stringContaining('cannot read')});
    const committed = defer<void>();
    const accept = f.save.getMockImplementation()!;
    f.save.mockImplementationOnce(async (...args)=>{ await committed.promise; await accept(...args); });
    const notified = vi.fn();
    session.subscribeChanges(notified);
    const selecting = session.choose(A,'baseline');
    await vi.waitFor(()=>expect(f.save).toHaveBeenCalledTimes(1));
    notified.mockClear();
    session.dispose();
    committed.resolve();
    await selecting;
    expect(notified).not.toHaveBeenCalled();
    const reopened=f.create();
    await reopened.restore([origin]);
    expect(reopened.choice(A)).toMatchObject({mode:'baseline'});
  });

  it('knows which declarations are remembered before a historical body finishes', async () => {
    const f = memory(), session = f.create();
    const metadata = defer<readonly ModeRow[]>();
    const stuck = defer<AuthorContentRead>();
    const opened = defer<void>();
    const read = f.read.getMockImplementation()!;
    f.getModes.mockReturnValueOnce(metadata.promise);
    f.read.mockImplementation((key, mode, scoped) => key.id === A.id && mode === 'baseline' ? stuck.promise : read(key, mode, scoped));
    const release = session.subscribe(B, change => { if (change === 'restore') opened.resolve(); });
    const restoring = session.restore([origin]);
    expect(session.restoration(origin.recordId, B)?.kind).toBe('loading');
    metadata.resolve([{ key: A, mode: 'baseline' }]);
    await opened.promise;
    expect(session.restoration(origin.recordId, A)?.kind).toBe('loading');
    expect(session.restoration(origin.recordId, B)).toBeUndefined();
    expect(await session.read(B)).toMatchObject({ kind: 'ready', mode: 'current' });

    // Explicit exit may persist current without waiting for the blocked body.
    const pendingBody = session.read(A);
    expect(await session.clear(A)).toBeUndefined();
    await restoring;
    expect(await pendingBody).toMatchObject({ kind: 'ready', mode: 'current' });
    stuck.resolve(ready(A,'baseline'));
    expect(session.choice(A)).toBeUndefined();
    expect(f.saved.get(address(origin))).toEqual([]);
    release();
  });

  it('orders accepted preference writes so a delayed receipt cannot restore an older choice', async () => {
    const f = memory(), session = f.create();
    await session.restore([origin]);
    const durable = defer<void>(), opened = defer<void>(), secondRead = defer<void>();
    const accept = f.save.getMockImplementation()!;
    f.save.mockImplementationOnce(async (...args) => { opened.resolve(); await durable.promise; await accept(...args); });
    const first = session.choose(A, 'baseline');
    await opened.promise;
    const read = f.read.getMockImplementation()!;
    f.read.mockImplementationOnce((...args) => { secondRead.resolve(); return read(...args); });
    const latest = session.choose(A, 'lastRunnable');
    await secondRead.promise;
    expect(f.save).toHaveBeenCalledTimes(1);
    durable.resolve();
    expect(await latest).toMatchObject({ kind: 'ready', mode: 'lastRunnable' });
    await first;
    expect(session.choice(A)?.mode).toBe('lastRunnable');
    expect(f.saved.get(address(origin))).toEqual([{ key: A, mode: 'lastRunnable' }]);
  });
});
