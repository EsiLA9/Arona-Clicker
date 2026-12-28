import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { gameplayBMapDatapack, GAMEPLAY_B_MAP_SPOT_ID } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import { Resource } from '../../src/arona-clicker/types/ids';
import type { GameInstanceOptions } from '../../src/arona-clicker/runtime/runtime-options';
import {RUINS_TRIP_ENTRY,ruinsFieldTripMap} from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import type { FieldTripMapDef } from '../../src/data-services/contracts/field-trip';
import type { Datapack } from '../../src/data-services/contracts/datapack';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { edgeCooldownKey, entryCooldownKey, poolCooldownKey } from '../../src/arona-clicker/services/story/story-rewards';
import { and } from '../../src/engine/types';
import type { TimedAffectorRequest } from '../../src/engine/contracts/timed-affector';
import { timedRuleSignature } from '../../src/engine/effect/timed-affector';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';

const basis = { ruleVersion: 'rules-fixture', effectiveDigest: 'effects-fixture', assetDigest: 'assets-fixture',
  materialDigest: 'materials-fixture' } satisfies SaveBasis;
const binding = () => null;
const clock = { mode: 'paused', offlineEligible: false, savedAt: 100 } as const;
const worldId = 'base:init:schale_office';
const games: GameInstance[] = [];
function fixture(withMap = false, mutate?: (pack: Datapack) => void, options?: GameInstanceOptions) {
  const game = new GameInstance(options);
  games.push(game);
  const base = structuredClone(defaultDatapack);
  mutate?.(base);
  const tripPack=structuredClone(gameplayBMapDatapack);
  // A freely available route entry keeps this test about missing run rules, not dangling purchased Spot state.
  for(const spot of tripPack.spots)for(const fn of spot.functionalities??[])if(fn.kind==='mapEntry')fn.requiresOwned=false;
  game.init([base, ...(withMap ? [tripPack] : [])], { enterDefaultInit: false });
  return game;
}
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks(); });

describe('0567 v5 actual isolated GameInstance', () => {
  it('restores exact world/clock and open Story without travel, repaying effects or publishing recipe events', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const live = fixture();
    expect(live.inits.startNewGame(worldId)).toBe(true);
    const event = vi.fn();
    live.eventBus.observeAny(event);
    live.mutations.changeResource(Resource.Credit, 15);
    expect(live.tick().status).toBe('committed');
    event.mockClear();
    const liveStory = live.story.getCurrentStoryId();
    expect(liveStory).not.toBeNull();

    const captured = live.captureCurrentCheckpoint(basis, clock, binding);
    expect(captured.status).toBe('captured');
    if (captured.status !== 'captured') throw Error(JSON.stringify(captured));
    const save = captured.checkpoint;
    expect(save.version).toBe('5.0.0');
    expect(save).not.toHaveProperty('playerState');
    expect(save).not.toHaveProperty('visibility');
    expect(event).not.toHaveBeenCalled();

    const target = fixture();
    const observed = vi.fn();
    target.eventBus.observeAny(observed);
    expect(target.state.activeInit).toBe('');
    const sourceState = target.state;
    const result = target.prepareCurrentRestore(JSON.stringify(save), basis, { kind: 'startup', sampledNow: 7_100 }, binding);
    if (result.status !== 'ready') throw Error(JSON.stringify(result));
    expect(result.plan.offline).toMatchObject([{ kind: 'none', reason: 'not-eligible' }]);
    expect(target.state).toBe(sourceState);
    expect(target.story.getCurrentStoryId()).toBeNull();
    expect(observed).not.toHaveBeenCalled();
    expect(() => fixture().installCurrentRestore(result.plan)).toThrow('StaleCurrentRestorePlan');

    target.installCurrentRestore(result.plan);
    expect(target.state.activeInit).toBe(live.state.activeInit);
    expect(target.state.currentAreaId).toBe(live.state.currentAreaId);
    expect(target.state.progressId).toBe(live.state.progressId);
    expect(target.state.worldProgressId).toBe(live.state.worldProgressId);
    expect(target.state.totalFrames).toBe(live.state.totalFrames);
    expect(target.state.resources).toEqual(live.state.resources);
    expect(target.story.getCurrentStoryId()).toBe(liveStory);
    expect(target.mutations.commandCommit.readSaveRevision()).toBe(save.progressRevision);
    expect(observed.mock.calls.map(([row]) => row.type)).not.toContain('initEntered');
    expect(observed.mock.calls.map(([row]) => row.type)).not.toContain('areaEntered');
    expect(() => target.installCurrentRestore(result.plan)).toThrow('StaleCurrentRestorePlan');
    expect(target.captureCurrentCheckpoint(basis, clock, binding)).toEqual(captured);
    expect(target.tick()).toMatchObject({ status: 'committed', result: { frame: live.state.totalFrames + 1 } });
  });

  it('rejects an incompatible version or wrong-world location before candidate writes', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const live = fixture();
    live.inits.startNewGame(worldId);
    const captured = live.captureCurrentCheckpoint(basis, clock, binding);
    if (captured.status !== 'captured') throw Error(JSON.stringify(captured));
    const target = fixture();
    const tampered = structuredClone(captured.checkpoint);
    const world = tampered.worlds[0];
    const candidate = { ...tampered, worlds: [{ ...world, facts: { ...world.facts, currentAreaId: 'unavailable:area' } }] };
    expect(target.prepareCurrentRestore(candidate, basis, { kind: 'manual-import' }, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'area-scope' },
    });
    expect(target.state.activeInit).toBe('');
    expect(target.running).toBe(false);
    expect(target.prepareCurrentRestore({ version: '3.1.0' }, basis, { kind: 'manual-import' }, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'unsupported-save-format' },
    });
    expect(candidate.worlds[0].facts.currentAreaId).toBe('unavailable:area');
  });
  it('isolates an existing battle without its rule, carries the raw run and rebinds only its original source', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const live = fixture(true);
    live.inits.startNewGame(worldId);
    const example = ruinsFieldTripMap;
    for (const character of ['shiroko','serika']) {
      const variant = [...live.registry.characterVariants.values()].find(row => row.proto === character);
      if (!variant) throw Error(character);
      live.mutations.acquireCharacter(variant.id, 'story');
    }
    live.storyService.resetPlayback();
    const departure=live.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko','serika']);
    if(departure.status!=='committed') throw Error(JSON.stringify(departure));
    const run=departure.result;
    expect(live.advanceFieldTrip(run.runId,run.revision)).toMatchObject({status:'committed'});
    const exact = (domain: string, key: string) => domain === 'map' && key === example.id
      ? { key, logicalOrigin: 'same-author-file', declaredVersion: example.resumeVersion,
        rulesDigest: 'identical-map-rules', dependencies: {} } : null;
    const save = live.captureCurrentCheckpoint(basis, clock, exact);
    if (save.status !== 'captured') throw Error(JSON.stringify(save));
    expect(save.checkpoint.worlds[0].map).toMatchObject({ kind: 'active', data: { run: { runId: run.runId } } });
    const without = { ...basis, effectiveDigest: 'other-rules' };
    const parked = fixture(false);
    const intent = { kind: 'adopt-continue', source: basis } as const;
    // Apparent equivalent input is not live producer proof.
    expect(parked.prepareCurrentRestore(JSON.stringify(save.checkpoint), without, intent, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'session-unproven' },
    });
    const staged = parked.prepareCurrentRestore(save.checkpoint, without, intent, binding);
    if (staged.status !== 'ready') throw Error(JSON.stringify(staged));
    expect(staged.plan.holds).toEqual([{ domain: 'map', initId: worldId, worldProgressId: live.state.worldProgressId,
      reason: 'missing-content', key: example.id }]);
    parked.installCurrentRestore(staged.plan);
    expect(parked.mapRun.getFieldTrip()).toBeNull();
    expect(live.mapRun.getFieldTrip()?.runId).toBe(run.runId);
    const frozen = parked.captureCurrentCheckpoint(without, clock, binding);
    if (frozen.status !== 'captured') throw Error(JSON.stringify(frozen));
    expect(frozen.checkpoint.worlds[0].map).toMatchObject({ kind: 'held', material: save.checkpoint.worlds[0].map });


    const storedLoad = fixture();
    const detached = JSON.stringify(frozen.checkpoint);
    expect(storedLoad.prepareCurrentRestore(detached, without, { kind: 'manual-import' }, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'session-unproven' },
    });
    const fromSlot = storedLoad.prepareCurrentRestore(detached, without, { kind: 'committed' }, binding);
    if (fromSlot.status !== 'ready') throw Error(JSON.stringify(fromSlot));
    expect(fromSlot.plan.offline).toEqual([]);
    storedLoad.installCurrentRestore(fromSlot.plan);
    expect(storedLoad.mapRun.getFieldTrip()).toBeNull();
    expect(storedLoad.captureCurrentCheckpoint(without, clock, binding)).toEqual(frozen);
    const renamed = fixture(true);
    const differentOrigin = (domain: string, key: string) => {
      const original = exact(domain, key);
      return original && { ...original, logicalOrigin: 'different-source-same-id-and-version' };
    };
    const different = renamed.prepareCurrentRestore(frozen.checkpoint, basis,
      { kind: 'adopt-continue', source: without }, differentOrigin);
    expect(different).toMatchObject({ status: 'ready', plan: { holds: [{ reason: 'changed-content' }] } });

    const recovered = fixture(true);
    const ready = recovered.prepareCurrentRestore(frozen.checkpoint, basis,
      { kind: 'adopt-continue', source: without }, exact);
    if (ready.status !== 'ready') throw Error(JSON.stringify(ready));
    recovered.installCurrentRestore(ready.plan);
    expect(ready.plan.holds).toEqual([]);
    expect(recovered.mapRun.getFieldTrip()).toEqual(live.mapRun.getFieldTrip());
  });

  it('persists Story completion/award identity and restores all three independent per-world cooldown lanes', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const storyId = 'test:story:durable-0567';
    const entryId = 'test:activestory:durable-0567';
    const setup = (pack: Datapack) => {
      pack.stories!.push({ id: storyId, name: 'An ending', startContext: { type: 'area', areaId: 'base:area:schale_main' },
        nodes: [{ type: 'talklet', id: 'last',
          content: { kind: 'narration', text: 'An actual reward, not a UI receipt.' } }] });
      pack.activeStories!.push({ id: entryId, storyId, availableInits: [], activation: { kind: 'active' },
        triggerCondition: and(), replayable: true,
        completionReward: { first: [{ op: 'addResource', target: Resource.Credit, value: 7 }],
          repeat: [{ op: 'addResource', target: Resource.Credit, value: 2 }] } });
    };
    const live = fixture(false, setup);
    live.inits.startNewGame(worldId);
    const enterAndFinish = (game: GameInstance) => {
      const commands = createGameCommands(game);
      expect(commands.startCardStory(entryId, null).success).toBe(true);
      return commands.continueStory(null, game.story.getPlaybackView(null).token!);
    };
    expect(enterAndFinish(live)).toMatchObject({ settlement: { status: 'committed', result: { wasFirst: true } } });
    const record = live.state.storyLog.find(row => row.entryId === entryId)!;
    const balance = live.state.resources[Resource.Credit];
    live.mutations.setPassiveCooldowns({
      [entryCooldownKey('same')]: 0, [poolCooldownKey('same')]: 0, [edgeCooldownKey('same', 'entry', 'other')]: 0,
    });
    const saved = live.captureCurrentCheckpoint(basis, clock, binding);
    if (saved.status !== 'captured') throw Error(JSON.stringify(saved));
    expect(saved.checkpoint.worlds[0].facts.passiveCooldowns).toEqual({
      entries: { same: 0 }, pools: { same: 0 }, edges: [{ poolId: 'same', childKind: 'entry', childId: 'other', frame: 0 }],
    });
    const target = fixture(false, setup);
    const ready = target.prepareCurrentRestore(JSON.stringify(saved.checkpoint), basis, { kind: 'manual-import' }, binding);
    if (ready.status !== 'ready') throw Error(JSON.stringify(ready));
    target.installCurrentRestore(ready.plan);
    expect(target.state.storyLog.find(row => row.entryId === entryId)).toEqual(record);
    expect(target.state.resources[Resource.Credit]).toBe(balance);
    expect(target.state.passiveCooldowns).toEqual(live.state.passiveCooldowns);
    expect(enterAndFinish(target)).toMatchObject({ settlement: { status: 'committed', result: { wasFirst: false } } });
    expect(target.state.resources[Resource.Credit]).toBe(balance + 2);
    const bad = JSON.parse(JSON.stringify(saved.checkpoint));
    bad.worlds[0].story.storyLog[0].completionId[0] = 'foreign-progress';
    expect(fixture(false, setup).prepareCurrentRestore(bad, basis, { kind: 'manual-import' }, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'story-history' },
    });
  });

  it('round-trips the actual parked timed-grant ledger and its world-local clock', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const rule = { label: '0607-timed', entries: [{
      label: 'yield', effects: [], flows: [{ target: { kind: 'root' as const }, resource: Resource.Credit, value: 5 }],
    }] };
    const token = 'base:item:energy_drink';
    const other = 'base:init:millennium';
    const setup = (pack: Datapack) => {
      (pack.triggerDefs ??= []).push({
        id:'base:trigger:0607-timed', on:{kind:'tick',every:99999}, once:true,
        effects:[{op:'applyAffector',target:'',value:{rule,host:{kind:'item',id:token},target:{kind:'root'},
          stackGroup:'timed',policy:'independent',duration:{kind:'frames',count:3},binding:'independentOfOwner'}}],
      });
    };
    const live = fixture(false, setup);
    live.inits.startNewGame(worldId);
    live.mutations.setSpotLevel('base:spot:data_wiper', 0);
    live.inits.unlockInit(other);
    const request: TimedAffectorRequest = {
      source: { ownerScope: { kind: 'init', initId: worldId }, family: 'trigger', owner: ['global','base:trigger:0607-timed'], grantKey: '0' },
      rule, host: { kind: 'item', id: token }, target: { kind: 'root' },
      terms: { grantKey: '0', stackGroup: 'timed', policy: 'independent', duration: { kind: 'frames', count: 3 },
        binding: 'independentOfOwner' },
    };
    expect(live.queueTimedAffector({ ...request, source: {...request.source, grantKey:'1'}, terms:{...request.terms, grantKey:'1'} }).status).toBe('rejected');
    expect(live.queueTimedAffector({ ...request, originMod:'not-base' }).status).toBe('rejected');
    const forged = { entries:[{ effects:[], flows:[{resource: Resource.Credit, value:500}] }] };
    expect(live.queueTimedAffector({ ...request, rule:forged }).status).toBe('rejected');
    expect(live.queueTimedAffector(request).status).toBe('committed');
    expect(live.tick().status).toBe('committed');
    expect(live.tick().status).toBe('committed');
    // Feed the existing world-switch owner rather than fabricating a parked DTO.
    expect(live.inits.enterInit(other)).toBe(true);
    expect(live.tick().status).toBe('committed');
    const save = live.captureCurrentCheckpoint(basis, clock, binding);
    if (save.status !== 'captured') throw Error(JSON.stringify(save));
    expect(save.checkpoint.worlds.find(world => world.initId === worldId)?.effects.rows[0]).toMatchObject({
      serial: 1, remainingFrames: 1,
    });
    const forgedSave = structuredClone(save.checkpoint);
    const parked = forgedSave.worlds.find(world => world.initId === worldId)!;
    const row = parked.effects.rows[0];
    const forgedCheckpoint = {...forgedSave, worlds:forgedSave.worlds.map(world => world === parked
      ? {...world, effects:{...world.effects, rows:[{...row,rule:forged,ruleSignature:timedRuleSignature(forged)}]}} : world)};
    expect(fixture(false,setup).prepareCurrentRestore(forgedCheckpoint,basis,{kind:'startup',sampledNow:1000},binding).status).not.toBe('ready');
    const resumed = fixture(false, setup);
    const staged = resumed.prepareCurrentRestore(save.checkpoint, basis, { kind: 'startup', sampledNow: 1000 }, binding);
    if (staged.status !== 'ready') throw Error(JSON.stringify(staged));
    resumed.installCurrentRestore(staged.plan);
    expect(resumed.state.activeInit).toBe(other);
    expect(resumed.state.totalFrames).toBe(1);
    expect(resumed.inits.enterInit(worldId)).toBe(true);
    expect(resumed.state.totalFrames).toBe(2);
    expect(resumed.tick()).toMatchObject({ status: 'committed', result: { frame: 3 } });
    expect(resumed.inits.getResourceAmount(Resource.Credit)).toBe(45);
    expect(resumed.tick()).toMatchObject({ status: 'committed', result: { frame: 4, grants: { expired: [1] } } });
    expect(resumed.inits.getResourceAmount(Resource.Credit)).toBe(55);
  });

  it('parks real Map work with its original Init and reinstalls exactly when returning', async () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const other = 'base:init:millennium';
    const example = ruinsFieldTripMap;
    const exact = (domain: string, key: string) => domain === 'map' && key === example.id
      ? { key, logicalOrigin: 'map-owner', declaredVersion: example.resumeVersion, rulesDigest: 'map-rules', dependencies: {} } : null;
    const live = fixture(true);
    live.bindCurrentCheckpointRules(basis, exact);
    live.inits.startNewGame(worldId);
    live.inits.unlockInit(other);
    for (const character of ['shiroko','serika']) {
      const variant = [...live.registry.characterVariants.values()].find(row => row.proto === character);
      if (!variant) throw Error(character);
      live.mutations.acquireCharacter(variant.id, 'story');
    }
    live.storyService.resetPlayback();
    const departure=live.startFieldTrip(GAMEPLAY_B_MAP_SPOT_ID,RUINS_TRIP_ENTRY,['shiroko','serika']);
    if(departure.status!=='committed')throw Error(JSON.stringify(departure));
    const run=departure.result;
    const first=live.advanceFieldTrip(run.runId,run.revision);
    if(first.status!=='committed')throw Error(JSON.stringify(first));
    const moved=first.result;
    const activeWorld = live.state.worldProgressId;
    expect(live.inits.enterInit(other)).toBe(true);
    expect(live.mapRun.getFieldTrip()).toBeNull();
    expect(live.advanceFieldTrip(run.runId,moved.revision)).toMatchObject({status:'rejected'});

    const save = live.captureCurrentCheckpoint(basis, clock, exact);
    if (save.status !== 'captured') throw Error(JSON.stringify(save));
    expect(save.checkpoint.worlds.find(w => w.worldProgressId === activeWorld)?.map).toMatchObject({ kind: 'active' });
    expect(save.checkpoint.worlds.find(w => w.initId === other)?.map).toEqual({ kind: 'empty' });
    const target = fixture(true);
    target.bindCurrentCheckpointRules(basis, exact);
    const result = target.prepareCurrentRestore(save.checkpoint, basis, { kind: 'startup', sampledNow: 1000 }, exact);
    if (result.status !== 'ready') throw Error(JSON.stringify(result));
    target.installCurrentRestore(result.plan);
    expect(target.state.activeInit).toBe(other);
    expect(target.mapRun.getFieldTrip()).toBeNull();
    expect(target.inits.enterInit(worldId)).toBe(true);
    expect(target.state.worldProgressId).toBe(activeWorld);
    expect(target.mapRun.getFieldTrip()).toEqual(moved);
    expect(target.inits.enterInit(worldId)).toBe(true);
    expect(target.mapRun.getFieldTrip()).toEqual(moved);
    expect(await target.inits.confirmRetireInitRun(target.inits.previewRetireInitRun(target.state.activeInit))).toMatchObject({ status: 'retired' });
    expect(target.mapRun.getFieldTrip()).toBeNull();
  });

  it('carries the accepted terminal trip while absent without allocating a new run or accepting a different round', () => {
    vi.spyOn(console,'debug').mockImplementation(()=>{});
    const id='test:map:terminal-current', entrance='test:spot:last-trip', fn='depart';
    const map:FieldTripMapDef={
      id,name:'Last round',resumeVersion:1,fieldTrip:{
        party:{unit:{kind:'student',hp:12,sCost:3,capacity:6},cardIds:['rest']},
        cards:[{id:'rest',name:'整备',kind:'normal',cost:0,target:{kind:'owner',retarget:false},actions:[{type:'recover',target:'self',resource:'sCost',amount:1}]}],
        locations:[{id:'last',name:'最后一段',scenes:[
          {id:'rest',name:'休息',objective:'休整一轮',line:'休息一下。',themes:[],units:[],goal:{kind:'rest',limit:1}},
          {id:'end',name:'结束',objective:'返回',line:'出发点已到。',themes:[],units:[],goal:{kind:'end'}},
        ]}]
      }
    };
    const exact=(domain:string,key:string)=>domain==='map'&&key===id
      ?{key,logicalOrigin:'exact-map-owner',declaredVersion:1,rulesDigest:'map-same-version-and-value',dependencies:{}}:null;
    const setup=(pack:Datapack)=>{pack.maps=[map];pack.spots.push({id:entrance,areaId:'base:area:schale_main',name:'最后一段',description:'测试入口',tags:[],purchaseOptions:[],functionalities:[{id:fn,kind:'mapEntry',mapId:id,requiresOwned:false}]});};
    const source=fixture(false,setup);
    source.inits.startNewGame(worldId);source.storyService.resetPlayback();source.mutations.acquireCharacter("base:variant:shiroko",'story');
    const departure=source.startFieldTrip(entrance,fn,['shiroko']);
    if(departure.status!=='committed')throw Error(JSON.stringify(departure));
    const live=departure.result, first=source.advanceFieldTrip(live.runId,live.revision);
    if(first.status!=='committed')throw Error(JSON.stringify(first));
    const command={runId:live.runId,revision:first.result.revision};
    const ending=source.advanceFieldTrip(command.runId,command.revision);
    if(ending.status!=='committed')throw Error(JSON.stringify(ending));
    const ended=ending.result;expect(ended.status).toBe('success');
    const saved=source.captureCurrentCheckpoint(basis,clock,exact);
    if(saved.status!=='captured')throw Error(JSON.stringify(saved));
    expect(saved.checkpoint.worlds[0].map).toMatchObject({kind:'terminal',data:{format:'map-run-v3',accepted:{operationId:ending.operationId}}});
    const outside={...basis,effectiveDigest:'without-map'};
    const held=fixture();
    const absent=held.prepareCurrentRestore(saved.checkpoint,outside,{kind:'adopt-continue',source:basis},binding);
    if(absent.status!=='ready') throw Error(JSON.stringify(absent));
    expect(absent.plan.holds[0]).toMatchObject({key:id,reason:'missing-content'});
    held.installCurrentRestore(absent.plan);expect(held.mapRun.getFieldTrip()).toBeNull();
    const frozen=held.captureCurrentCheckpoint(outside,clock,binding);if(frozen.status!=='captured')throw Error(JSON.stringify(frozen));
    const target=fixture(false,setup);
    const ready=target.prepareCurrentRestore(frozen.checkpoint,basis,{kind:'adopt-continue',source:outside},exact);
    if(ready.status!=='ready')throw Error(JSON.stringify(ready));
    target.installCurrentRestore(ready.plan);
    expect(target.advanceFieldTrip(command.runId,command.revision)).toMatchObject({status:'committed',operationId:ending.operationId,replayed:true});
    expect(target.advanceFieldTrip(command.runId,live.revision)).toMatchObject({status:'rejected'});
    expect(target.mapRun.getFieldTrip()).toEqual(ended);
  });

});

it('0607 preserves the run, line and profile ledgers across park, cold start and hard reset', async () => {
  const live = fixture(), b = 'base:init:millennium', resource = Resource.Credit;
  live.inits.startNewGame(worldId);
  const a1 = live.state.worldProgressId!;
  live.mutations.changeResource(resource, 37);
  live.statsService.recordStoryCompleted('example:s');
  live.inits.enterInit(b);
  const b1 = live.state.worldProgressId!;
  live.mutations.changeResource(resource, 80);
  live.inits.enterInit(worldId);
  expect(live.statsService.evaluate('$CurrentRunInflowAmount ' + resource)).toBe(37);
  expect(live.statsService.hasCompletedStoryThisRun('example:s')).toBe(true);
  const cap = live.captureCurrentCheckpoint(basis, clock, binding);
  if (cap.status !== 'captured') throw Error(JSON.stringify(cap));
  // Manual imports may not silently attach a ledger to a same-named different run.
  const wronglyOwned = JSON.parse(JSON.stringify(cap.checkpoint));
  wronglyOwned.stats.runs[a1].initId = b;
  expect(fixture().prepareCurrentRestore(wronglyOwned, basis, { kind: 'manual-import' }, binding)).toMatchObject({
    status: 'rejected', issue: { code: 'stats-run-owner' },
  });
  const missing = JSON.parse(JSON.stringify(cap.checkpoint));
  delete missing.stats.runs[b1];
  expect(fixture().prepareCurrentRestore(missing, basis, { kind: 'manual-import' }, binding)).toMatchObject({
    status: 'rejected', issue: { code: 'stats-run-owner' },
  });
  const cold = fixture();
  const ready = cold.prepareCurrentRestore(cap.checkpoint, basis, { kind: 'manual-import' }, binding);
  if (ready.status !== 'ready') throw Error(JSON.stringify(ready));
  cold.installCurrentRestore(ready.plan);
  expect(cold.statsService.evaluate('$CurrentRunInflowAmount ' + resource)).toBe(37);
  expect(await cold.inits.confirmRetireInitRun(cold.inits.previewRetireInitRun(cold.state.activeInit))).toMatchObject({ status: 'retired' });
  expect(cold.inits.enterInit(worldId)).toBe(true);
  expect(cold.state.worldProgressId).not.toBe(a1);
  expect(cold.statsService.evaluate('$CurrentRunInflowAmount ' + resource)).toBe(0);
  expect(cold.statsService.hasCompletedStoryThisRun('example:s')).toBe(false);
  expect(cold.statsService.evaluate('$InitInflowAmount ' + worldId + ' ' + resource)).toBe(37);
  expect(cold.statsService.evaluate('$GlobalInflowAmount ' + resource)).toBe(117);
  expect(cold.inits.enterInit(b)).toBe(true);
  expect(cold.state.worldProgressId).toBe(b1);
  expect(cold.statsService.evaluate('$CurrentRunInflowAmount ' + resource)).toBe(80);
});
