import { describe, expect, it } from 'vitest';
import type { PanelState } from '../../../src/ui/workspace/panel-state';
import { UISurfaceRuntime } from '../../../src/ui/update/ui-surface';
import { UIUpdateDispatcher, type UIUpdateSink } from '../../../src/ui/update/ui-update-dispatcher';
import type { UIUpdate, UIUpdateApplyResult, UIUpdateRequest } from '../../../src/ui/update/ui-update-types';

const game = { service: 'game' } as PanelState;
const shop = { service: 'game', workspace: { type: 'shop', spotId: 'spot-1', shopId: 'shop-1' } } as PanelState;
const host = { kind: 'host' } as const;
const columnOwner = Symbol('test-column-owner');
const column = (instanceId: string, generation?: number, owner = columnOwner) => ({
  kind: 'column' as const, instanceId, columnToken: generation === undefined ? undefined : { instanceId, generation, owner },
});
function region(hostId: string, destination: typeof host | ReturnType<typeof column> = host): UIUpdateRequest {
  return { type: 'region', hostId, destination };
}
function element(hostId: string, destination: typeof host | ReturnType<typeof column> = host): UIUpdateRequest {
  return { type: 'element', hostId, target: 'spot.card', key: 'spot', destination };
}
function app() { return { type: 'structure', scope: 'app' } as const; }
function setup(mounted = true, withColumnValidator = true) {
  const runtime = new UISurfaceRuntime(game);
  if (mounted) runtime.markMounted();
  const columns = new Map([['left', 1], ['right', 2]]);
  const applied: UIUpdate[] = [];
  const merged: string[][] = [];
  const dropped: string[][] = [];
  let afterApply = (_update: UIUpdate): UIUpdateApplyResult => 'applied';
  const sink: UIUpdateSink = {
    getCurrentSurfaceToken: () => runtime.current(),
    isSurfaceCurrent: (token, requireMounted) => runtime.isCurrent(token, requireMounted),
    ...(withColumnValidator ? { isColumnCurrent: token => token.owner === columnOwner && columns.get(token.instanceId) === token.generation } : {}),
    apply: update => { applied.push(update); return afterApply(update); },
    onDrop: (update, reason) => dropped.push([update.reason, reason]),
    onMerge: (update, reason) => merged.push([update.reason, reason]),
  };
  return {
    runtime, columns, applied, merged, dropped, dispatcher: new UIUpdateDispatcher(sink),
    respond: (handler: typeof afterApply) => { afterApply = handler; },
  };
}

describe('UI update dispatcher', () => {
  it('coalesces only duplicates and merges only identified element work covered by its own successful region', () => {
    const f = setup();
    for (let i = 0; i < 10; i += 1) f.dispatcher.request({ ...region('workspace.left', column('left', 1)), reason: 'left-' + i });
    f.dispatcher.request({ ...element('workspace.left.detail', column('left', 1)), reason: 'left-covered' });
    f.dispatcher.request({ ...element('workspace.left.detail', column('right', 2)), reason: 'right-independent' });
    f.dispatcher.request({ ...element('workspace.other', column('left', 1)), reason: 'unrelated-region' });
    f.dispatcher.request({ ...element('workspace.left.detail'), reason: 'host-independent' });
    f.dispatcher.flushNow();
    expect(f.applied.map(x => x.reason)).toEqual(['left-9', 'right-independent', 'unrelated-region', 'host-independent']);
    expect(f.merged.filter(([, reason]) => reason === 'duplicate')).toHaveLength(9);
    expect(f.merged[f.merged.length - 1]).toEqual(['left-covered', 'covered-by-region']);
  });

  it('cannot let another owner at the same route and generation replace a native request', () => {
    const f = setup();
    const foreign = setup();
    expect(f.runtime.current().key).toBe(foreign.runtime.current().key);
    expect(f.runtime.current().generation).toBe(foreign.runtime.current().generation);
    f.dispatcher.request({ ...region('workspace.panel'), reason: 'native' });
    f.dispatcher.request({ ...region('workspace.panel'), reason: 'foreign', token: foreign.runtime.current() });
    f.dispatcher.request({ ...region('workspace.panel', column('left', 1, Symbol('foreign-column-owner'))), reason: 'foreign-column' });
    expect(f.dispatcher.applyNow({ ...app(), reason: 'foreign-now', token: foreign.runtime.current() })).toBe('not-found');
    f.dispatcher.flushNow();
    expect(f.applied.map(x => x.reason)).toEqual(['native']);
    expect(f.dropped).toEqual([['foreign', 'stale-surface'], ['foreign-column', 'stale-column'], ['foreign-now', 'stale-surface']]);
  });

  it('rejects missing or mismatching column tokens and validators both immediately and when queued', () => {
    const f = setup();
    const absent = setup(true, false);
    const mismatched = { kind: 'column', instanceId: 'left', columnToken: { instanceId: 'right', generation: 2, owner: columnOwner } } as const;
    for (const [fixture, target, reason] of [
      [f, column('left'), 'missing-column-token'],
      [f, mismatched, 'stale-column'],
      [absent, column('left', 1), 'missing-column-validator'],
    ] as const) {
      const update = element('workspace.panel', target);
      fixture.dispatcher.request({ ...update, reason: 'queued-' + reason });
      expect(fixture.dispatcher.applyNow({ ...update, reason: 'now-' + reason })).toBe('not-found');
      fixture.dispatcher.flushNow();
      expect(fixture.dropped).toContainEqual(['queued-' + reason, reason]);
      expect(fixture.dropped).toContainEqual(['now-' + reason, reason]);
      expect(fixture.applied).toEqual([]);
    }
  });

  it('rechecks a rebound column and retired surface before individual writes in the same wave', () => {
    const f = setup();
    f.respond(update => {
      if (update.reason === 'first') f.columns.set('left', 5);
      if (update.reason === 'navigate') f.runtime.sync(shop);
      return 'applied';
    });
    f.dispatcher.request({ ...region('workspace.first'), reason: 'first' });
    f.dispatcher.request({ ...region('workspace.left', column('left', 1)), reason: 'before-rebind' });
    f.dispatcher.request({ ...region('workspace.navigate'), reason: 'navigate' });
    f.dispatcher.request({ ...region('workspace.right', column('right', 2)), reason: 'after-nav' });
    f.dispatcher.flushNow();
    expect(f.applied.map(x => x.reason)).toEqual(['first', 'navigate']);
    expect(f.dropped).toEqual([['before-rebind', 'stale-column'], ['after-nav', 'stale-surface']]);
    f.runtime.sync(game);
    f.runtime.markMounted();
    f.dispatcher.request({ ...region('workspace.left', column('left', 5)), reason: 'new-generation' });
    f.dispatcher.flushNow();
    expect(f.applied[f.applied.length - 1]?.reason).toBe('new-generation');
  });

  it('accepts structure before mount in both paths but never a local write or a retired structural token', () => {
    const immediate = setup(false);
    immediate.respond(() => { immediate.runtime.markMounted(); return 'applied'; });
    expect(immediate.dispatcher.applyNow(region('workspace.panel'))).toBe('not-found');
    expect(immediate.dispatcher.applyNow(app())).toBe('applied');
    expect(immediate.dispatcher.applyNow(region('workspace.panel'))).toBe('applied');
    const queued = setup(false);
    const old = queued.runtime.current();
    queued.dispatcher.request({ ...app(), reason: 'old' });
    queued.runtime.sync(shop);
    queued.dispatcher.request({ ...region('workspace.panel'), reason: 'local-before-mount' });
    queued.dispatcher.request({ ...app(), reason: 'new' });
    expect(queued.dispatcher.applyNow({ ...app(), token: old, reason: 'old-now' })).toBe('not-found');
    queued.dispatcher.flushNow();
    expect(queued.applied.map(x => x.reason)).toEqual(['new']);
    expect(queued.dropped).toEqual([
      ['local-before-mount', 'stale-surface'], ['old-now', 'stale-surface'], ['old', 'stale-surface'],
    ]);
  });

  it('merges successful current structure coverage only; non-success allows remaining live writes', () => {
    const workspace = { type: 'structure', scope: 'workspace' } as const;
    const f = setup();
    f.respond(update => update.type === 'structure' && update.scope === 'app' ? 'unsupported' : 'applied');
    f.dispatcher.request(workspace);
    f.dispatcher.request({ ...app(), reason: 'unsupported-app' });
    f.dispatcher.request({ ...region('workspace.panel'), reason: 'workspace-covered' });
    f.dispatcher.request({ ...region('extension.panel'), reason: 'extension-independent' });
    f.dispatcher.request({ ...region('app.navigation'), reason: 'app-independent' });
    f.dispatcher.flushNow();
    expect(f.applied.map(x => x.reason)).toEqual(['unsupported-app', 'structure', 'extension-independent', 'app-independent']);
    expect(f.merged).toEqual([['workspace-covered', 'covered-by-structure']]);
    const g = setup();
    g.respond(update => update.type === 'region' ? 'not-found' : 'applied');
    g.dispatcher.request(region('workspace.panel'));
    g.dispatcher.request(element('workspace.panel.detail'));
    g.dispatcher.flushNow();
    expect(g.applied.map(x => x.type)).toEqual(['region', 'element']);
    expect(g.merged).toEqual([]);
  });

  it('records covered locals before the successful structural write remounts and invalidates them', () => {
    const f = setup();
    f.respond(() => { f.runtime.markMounted(); return 'applied'; });
    f.dispatcher.request({ ...region('workspace.panel'), reason: 'local' });
    f.dispatcher.request(app());
    f.dispatcher.flushNow();
    expect(f.applied.map(x => x.type)).toEqual(['structure']);
    expect(f.merged).toEqual([['local', 'covered-by-structure']]);
    expect(f.dropped).toEqual([]);
  });

  it('processes reentrant enqueues in the next wave and disposes old callbacks', async () => {
    const f = setup();
    f.respond(update => {
      if (update.reason === 'first') {
        f.dispatcher.request({ ...region('workspace.second'), reason: 'second' });
        f.dispatcher.flushNow();
      }
      return 'applied';
    });
    f.dispatcher.request({ ...region('workspace.first'), reason: 'first' });
    f.dispatcher.flushNow();
    expect(f.applied.map(x => x.reason)).toEqual(['first']);
    await Promise.resolve();
    expect(f.applied.map(x => x.reason)).toEqual(['first', 'second']);
    f.dispatcher.request({ ...region('workspace.third'), reason: 'third' });
    f.dispatcher.dispose();
    await Promise.resolve();
    expect(f.applied.map(x => x.reason)).toEqual(['first', 'second']);
    expect(f.dispatcher.applyNow(app())).toBe('not-found');
  });
});

import { UIUpdateExecutor, UIUpdateObservations } from '../../../src/ui/update/ui-update-executor';
import { updateMapEntry, updateMapRegion } from '../../../src/ui/update/map-region-updates';

it('dispatches actual executor receipts without merging failed higher-region writes',()=>{
  const f=setup();
  const metrics:string[]=[],observed:string[]=[],writes:string[]=[];
  const executor=new UIUpdateExecutor({
    blocked:()=>false,behavior:()=>false,structure:()=>writes.push('structure'),
    metric:key=>metrics.push(key),publish:()=>{},observe:(_update,result,reason)=>observed.push(result+':'+reason),
  });
  executor.region(u=>u.hostId==='workspace.panel',()=>({outcome:'not-found',reason:'missing-root'}));
  executor.element('spot.card',()=>{writes.push('card');return true;});
  f.respond(u=>executor.apply(u));
  f.dispatcher.request(region('workspace.panel'));
  f.dispatcher.request(element('workspace.panel.card'));
  f.dispatcher.flushNow();
  expect(writes).toEqual(['card']);
  expect(metrics).toEqual(['elementRefreshes']);
  expect(observed).toEqual(['not-found:missing-root','applied:undefined']);
  expect(f.merged).toEqual([]);
});

it('reports distinct map recovery reasons and clears only stale pending map state',()=>{
  const effects:string[]=[];
  const entry={route:()=>({kind:'map-entry' as const,mapId:'m'}),isAvailable:()=>false,
    back:()=>effects.push('back'),refresh:()=>{effects.push('local');return true;},render:()=>effects.push('render')};
  expect(updateMapEntry(entry)).toMatchObject({outcome:'applied',reason:'map-entry-source-invalid-restored-game'});
  expect(effects).toEqual(['back','render']);
  effects.length=0;
  const map={route:()=>({kind:'map' as const,runId:'r'}),pendingRun:()=> 'old',clearPending:()=>effects.push('clear'),
    refresh:()=>{effects.push('local');return false;},encounter:()=> 'missing',render:()=>effects.push('render')};
  expect(updateMapRegion(map,true)).toMatchObject({outcome:'applied',reason:'map-encounter-missing-workspace-recovery'});
  expect(effects).toEqual(['clear','render']);
  effects.length=0;
  expect(updateMapRegion({...map,encounter:()=>null},true)).toMatchObject({outcome:'applied',metric:'regionRefreshes'});
  expect(effects).toEqual([]);
});

it('bounds update observations and does not expose stored diagnostic objects',()=>{
  const f=setup();
  const log=new UIUpdateObservations();
  const update: UIUpdate={type:'structure',scope:'app',reason:'render',token:f.runtime.current()};
  for(let n=0;n<201;n++)log.record({...update,reason:String(n)},'dropped','stale-surface');
  const snapshot=log.snapshot();
  expect(snapshot).toHaveLength(200);
  expect(snapshot[0]).toMatchObject({scope:'app',reason:'1',outcome:'dropped',fallbackReason:'stale-surface'});
  snapshot[0].reason='mutated';
  expect(log.snapshot()[0].reason).toBe('1');
});

it('preserves ordered gain presentation while coalescing re-readable balances',()=>{
  const fixture=setup();
  const request=(behavior:'resource.gain'|'resource.value',reason:string)=>fixture.dispatcher.request({type:'behavior',behavior,key:'credit',reason});
  request('resource.gain','first');request('resource.value','balance-1');
  request('resource.gain','second');request('resource.value','balance-2');
  fixture.dispatcher.flushNow();
  expect(fixture.applied.map(x=>x.reason)).toEqual(['first','balance-2','second']);
  expect(fixture.merged).toEqual([['balance-1','duplicate']]);
});
