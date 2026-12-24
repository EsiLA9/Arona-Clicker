import { expect, it } from 'vitest';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { createStoryNodeActionHost } from '../../src/arona-clicker/services/story/story-node-action-host';
import { writeZipArchive, jsonArchiveEntry } from '../../src/data-services/archive/archive-writer';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { checkCurrentDefinitionField } from '../../src/data-services/authoring/schema/read';
import type { Effect } from '../../src/engine/types/expression';
import type { StoryAction } from '../../src/data-services/contracts/story-node-actions';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';

const credit = 'base:resource:credit';
const spot = 'base:spot:credit_printer';
const init = 'base:init:schale_office';
const manager = { op:'setManager', spotId:spot, managerId:'none' };
const reward = { op:'addResource', resourceId:credit, amount:8 } as const;
const source = { entryId:'test:entry', rootStoryId:'test:story', owner:null };

const story = (effect: unknown) => ({
  id:'test:story', name:'Retirement proof',
  startContext:{ type:'area', areaId:'base:area:schale_main' },
  stages:{}, nodes:[{ id:'Give', type:'operation', action:{ kind:'state', effects:[reward,effect] } }],
});
const pack = async (effect: unknown) => parsePackFromZipBuffer(await writeZipArchive({entries:[
  jsonArchiveEntry('datapack.json',{ formatVersion:2, modName:'retirement', name:'Retirement proof', version:'1', definitions:['story/test.json'] }),
  jsonArchiveEntry('story/test.json',{ stories:[story(effect)] }),
]}));

it('rejects a retired Story action at the original ZIP path but imports ordinary facility growth', async () => {
  await expect(pack({ op:'setSpotLevel', spotId:spot, amount:1 })).resolves.toBeDefined();
  await expect(pack(manager)).rejects.toMatchObject({ diagnostics: expect.arrayContaining([
    expect.objectContaining({ path:'story/test.json', documentPointer:'/stories/0/nodes/0/action/effects/1/op' }),
  ]) });
});

it('rejects retired conditions and count expressions as unknown authoring shapes', () => {
  const condition = { type:'AND', conditions:[{ target:'manager', key:spot, comparator:'==', value:1 }] };
  const expr = { type:'value', value:{ type:'value', source:'managerCount', params:{init} } };
  const entry = defaultDatapack.activeStories[0];
  expect(checkCurrentDefinitionField('activeStories', [{ ...entry, triggerCondition:condition }]))
    .toContainEqual(expect.objectContaining({ pointer:'/activeStories/0/triggerCondition/conditions/0/target' }));
  const value = { op:'addResource', resourceId:credit, amount:expr };
  expect(checkCurrentDefinitionField('stories', [story(value)]))
    .toContainEqual(expect.objectContaining({ pointer:'/stories/0/nodes/0/action/effects/1/amount/value/source' }));
});

it('rejects an untyped retired action at Story preflight with no partial reward or event', () => {
  const game = new GameInstance();
  try {
    game.init([defaultDatapack], { enterDefaultInit:false });
    expect(createGameCommands(game).startNewGame(init)).toBe(true);
    const nodeHost = createStoryNodeActionHost({
      registry:game.registry, effectEngine:game.effectEngine, conditionSystem:game.conditionSystem,
      getState:() => game.state, currentEntryOf:owner => game.storyService.getCurrentStoryId(owner),
      hasCompletedStory:id => game.storyService.hasCompletedStory(id), requestEntry:()=>{ throw Error('Unexpected Story entry'); }, eventBus:game.eventBus,
      travelToArea:() => { throw Error('Unexpected travel'); },
    });
    const balance = game.state.resources[credit];
    const events: string[] = [];
    game.eventBus.observeAny(event => { events.push(event.type); });
    const retired = { kind:'state', effects:[reward, manager] } as unknown as StoryAction;
    expect(nodeHost.preflight(retired, source)).toBe('UnknownStoryStateOperation');
    expect(nodeHost.execute(retired, source)).toEqual({ status:'rejected', error:'UnknownStoryStateOperation' });
    expect(game.state.resources[credit]).toBe(balance);
    expect(events).toEqual([]);
    expect(nodeHost.execute({ kind:'state', effects:[reward] },source)).toMatchObject({ status:'applied' });
    expect(game.state.resources[credit]).toBe((balance ?? 0)+8);
  } finally { game.dispose(); }
});

it('preflights a retired Effect op before any valid earlier Effect writes', () => {
  const game = new GameInstance();
  try {
    game.init([defaultDatapack],{enterDefaultInit:false});
    expect(createGameCommands(game).startNewGame(init)).toBe(true);
    const before = game.state.resources[credit];
    const legacy = { op:'setManager',target:spot,value:'none' } as unknown as Effect;
    expect(() => game.effectEngine.applyEffectsWithReceipts([
      {op:'addResource',target:credit,value:8},
      legacy,
    ])).toThrow('UnknownEffectOperation');
    expect(game.state.resources[credit]).toBe(before);
  } finally { game.dispose(); }
});

it('does not capture a retired facility field and rejects its reintroduction on current restore', () => {
  const basis = { ruleVersion:'proof',effectiveDigest:'proof',assetDigest:'proof',materialDigest:'proof' } satisfies SaveBasis;
  const game = new GameInstance();
  const binding = () => null;
  const cold = new GameInstance();
  try {
    game.init([defaultDatapack], { enterDefaultInit:false });
    expect(createGameCommands(game).startNewGame(init)).toBe(true);
    const captured = game.captureCurrentCheckpoint(basis,{mode:'paused',savedAt:100,offlineEligible:false},binding);
    if (captured.status !== 'captured') throw Error(JSON.stringify(captured));
    expect(captured.checkpoint.global).not.toHaveProperty('spotManagers');
    const invalid = { ...captured.checkpoint, global: { ...captured.checkpoint.global, spotManagers:{} } };
    cold.init([defaultDatapack], { enterDefaultInit:false });
    expect(cold.prepareCurrentRestore(invalid,basis,{kind:'manual-import'},binding))
      .toMatchObject({status:'rejected',issue:{code:'unknown-field',path:'$["global"]["spotManagers"]'}});
  } finally { cold.dispose(); game.dispose(); }
});
