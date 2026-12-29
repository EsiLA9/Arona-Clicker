// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { UIController } from '../../src/ui/controller/controller';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { readProject } from '../../src/data-services/datapack/project-source';
import { declarationOrder } from '../../src/data-services/datapack/declarations';
import { buildContent } from '../../src/data-services/datapack/content-build';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import type { Datapack } from '../../src/data-services/contracts/datapack';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { Expr } from '../../src/engine/types';
import { COLLECTOR, FACILITY, HOME, NEXT, WATER, WORLD, growthPack } from './spot-growth-fixture';

const basis = { ruleVersion: 'growth', effectiveDigest: 'growth', assetDigest: 'growth', materialDigest: 'growth' } satisfies SaveBasis;

const games: GameInstance[] = [];
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks(); });
function create(free: boolean) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const game = new GameInstance();
  games.push(game);
  game.init([growthPack(free)], { enterDefaultInit: false });
  return { game, commands: createGameCommands(game) };
}
function balance(game: GameInstance) { return game.getView().resources[WATER] ?? 0; }

it.each([false, true])('runs the real local economy with free first unit=%s without Base or a character', free => {
  const { game, commands } = create(free);
  expect(commands.startNewGame(WORLD)).toBe(true);
  const run = game.state.worldProgressId;
  expect(game.registry.characters.size).toBe(0);
  expect(game.registry.gachaPools.size).toBe(0);
  expect(game.state.spotLevels[FACILITY]).toBeUndefined();
  expect(commands.travelToArea(NEXT)).toMatchObject({ status: 'rejected' });
  if (!free) {
    expect(commands.unlockSpot(FACILITY, 'first')).toMatchObject({ status: 'rejected' });
    expect(commands.tick()).toMatchObject({ status: 'committed' });
    expect(balance(game)).toBe(0);
    for (let i = 1; i <= 3; i++) {
      expect(commands.collectSpotResource(COLLECTOR, 'collect')).toMatchObject({
        status: 'committed', result: { resourceId: WATER, credited: 2 },
      });
      expect(balance(game)).toBe(2 * i);
    }
  }
  expect(commands.unlockSpot(FACILITY, 'first')).toMatchObject({ status: 'committed' });
  expect(game.state.spotLevels[FACILITY]).toBe(1);
  expect(balance(game)).toBe(0);
  expect(game.statsService.getSnapshot().global.clicked[WATER] ?? 0).toBe(free ? 0 : 6);
  expect(game.statsService.getSnapshot().global.consumed[WATER] ?? 0).toBe(free ? 0 : 6);
  expect(game.statsService.getSnapshot().global.produced[WATER] ?? 0).toBe(0);
  expect(commands.upgradeSpot(FACILITY, 'grow')).toMatchObject({ status: 'rejected' });
  expect(game.state.spotLevels[FACILITY]).toBe(1);
  for (let i = 1; i <= 2; i++) {
    expect(commands.tick()).toMatchObject({ status: 'committed' });
    expect(balance(game)).toBe(4 * i);
  }
  expect(commands.upgradeSpot(FACILITY, 'grow')).toMatchObject({ status: 'committed' });
  expect(game.state.spotLevels[FACILITY]).toBe(2);
  expect(balance(game)).toBe(0);
  expect(commands.travelToArea(NEXT)).toMatchObject({ status: 'committed' });
  expect(commands.collectSpotResource(COLLECTOR, 'collect')).toMatchObject({ status: 'rejected' });
  expect(commands.tick()).toMatchObject({ status: 'committed' });
  expect(balance(game)).toBe(8);
  expect(commands.travelToArea(HOME)).toMatchObject({ status: 'committed' });
  expect(commands.tick()).toMatchObject({ status: 'committed' });
  expect(balance(game)).toBe(16);

  const saved = game.captureCurrentCheckpoint(basis, { mode: 'paused', savedAt: 1, offlineEligible: false }, () => null);
  if (saved.status !== 'captured') throw Error(JSON.stringify(saved));
  const cold = create(free);
  const restored = cold.game.prepareCurrentRestore(JSON.stringify(saved.checkpoint), basis, { kind: 'startup', sampledNow: 1 }, () => null);
  if (restored.status !== 'ready') throw Error(JSON.stringify(restored));
  cold.game.installCurrentRestore(restored.plan);
  expect(cold.game.state.worldProgressId).toBe(run);
  expect(cold.game.state.spotLevels[FACILITY]).toBe(2);
  expect(balance(cold.game)).toBe(16);
  expect(cold.commands.tick()).toMatchObject({ status: 'committed' });
  expect(balance(cold.game)).toBe(24);
});

it('opens the shipped Area Map demo and actually grants its local shopping guide on first arrival', async () => {
  const { loadAreaMapDemoPack } = await import('../../src/ui/development/area-map-demo-pack');
  const demo = await loadAreaMapDemoPack();
  const game = new GameInstance();
  games.push(game);
  game.init([demo.datapack], { enterDefaultInit: false });
  const commands = createGameCommands(game);
  const initId = 'area-map-demo:init:demo';
  const entrance = 'area-map-demo:area:mall_entrance';
  const guide = 'area-map-demo:resource:mall_guide';
  expect(commands.startNewGame(initId)).toBe(true);
  expect(game.registry.resourceWalletOf(guide)).toBe('InitRun');
  expect(commands.travelToArea(entrance)).toMatchObject({ status: 'committed' });
  expect(game.getView().resources[guide]).toBe(1);
  expect(game.state.globalResources?.[guide]).toBeUndefined();
  expect(commands.travelToArea('area-map-demo:area:a')).toMatchObject({ status: 'committed' });
  expect(commands.travelToArea(entrance)).toMatchObject({ status: 'committed' });
  expect(game.getView().resources[guide]).toBe(1);
});


it('clicks the real facility button to reveal and update a non-Base balance in the resource strip', async () => {
  const { game, commands } = create(false);
  expect(commands.startNewGame(WORLD)).toBe(true);
  const root = document.createElement('main');
  document.body.append(root);
  const ui = new UIController(game, root);
  ui.started = true;
  ui.bindEvents();
  try {
    ui.render();
    ui.flushUIUpdates();
    const value = root.querySelector<HTMLElement>(`[data-resource="${WATER}"]`)!;
    const chip = value.closest<HTMLElement>('[data-resource-has-amount]')!;
    expect(chip.hidden).toBe(true);
    const collect = root.querySelector<HTMLButtonElement>(`[data-collect-spot="${COLLECTOR}"][data-collect-function="collect"]`)!;
    expect(collect.disabled).toBe(false);
    collect.click();
    await Promise.resolve();
    ui.flushUIUpdates();
    expect(game.getView().resources[WATER]).toBe(2);
    expect(chip.hidden).toBe(false);
    expect(value.textContent).toBe('2');
    expect(root.querySelector(`[data-resource="${WATER}"]`)).toBe(value);
    expect(commands.tick()).toMatchObject({ status: 'committed' });
    ui.refreshLight();
    expect(value.textContent).toBe('2'); // Click grants are not passive output.
    collect.click();
    collect.click();
    ui.flushUIUpdates();
    ui.refreshLight();
    const buy = () => root.querySelector<HTMLButtonElement>('[data-upgrade="' + FACILITY + '"]')!.click();
    const area = () => root.querySelector<HTMLButtonElement>('[data-area="' + NEXT + '"]')!;
    expect(area().getAttribute('aria-disabled')).toBe('true');
    buy();
    expect(game.state.spotLevels[FACILITY]).toBe(1);
    commands.tick();
    commands.tick();
    ui.flushUIUpdates();
    ui.refreshLight();
    buy();
    ui.flushUIUpdates();
    expect(game.state.spotLevels[FACILITY]).toBe(2);
    expect(area().getAttribute('aria-disabled')).toBe('false');
    area().click();
    expect(game.state.currentAreaId).toBe(NEXT);
  } finally { ui.destroy(); root.remove(); }
});

it('rejects illegal click amounts at their physical JSON field and links the declared resource', async () => {
  const file = async (mutate: (value: Datapack) => void) => {
    const value = growthPack(false);
    mutate(value);
    const manifest = {
      modName: 'growth', name: 'Growth', formatVersion: 2, version: '1', dependencies: [],
      definitions: ['source.json'], order: declarationOrder(value),
    };
    const encode = (row: unknown) => async () => new TextEncoder().encode(JSON.stringify(row));
    return readProject(new FolderPackSource([
      { path: 'datapack.json', read: encode(manifest) }, { path: 'source.json', read: encode(value) },
    ], true));
  };
  for (const invalid of [-1, 0, Number.MAX_SAFE_INTEGER + 1, Expr.const(2)] as const) {
    const result = await file(data => { data.spots[0].functionalities![0].amount = invalid; });
    expect(result.diagnostics).toContainEqual(expect.objectContaining({
      path: 'source.json', documentPointer: '/spots/0/functionalities/0/amount',
    }));
  }
  const missing = await file(data => { data.spots[0].functionalities![0].resource = 'growth:resource:unknown'; });
  if (missing.status !== 'complete' || !missing.manifest) throw Error(JSON.stringify(missing.diagnostics));
  const prepared = buildContent([{ record: {
    id: 'growth', sourceKind: 'editing', manifest: missing.manifest, datapack: missing.datapack, importedAt: 0, images: [],
  }, project: missing }], 'prepare');
  expect(prepared.kind).toBe('blocked');
  expect(prepared.report.problems).toContainEqual(expect.stringContaining('source.json#/spots/0/functionalities/0/resource'));
});

it('1130 keeps native function IDs and distinct source-qualified additions with identical local IDs',()=>{
  const pack=growthPack(true),game=new GameInstance();
  games.push(game);
  const ea='growth:enhancement:a',eb='growth:enhancement:b';
  for(const id of [ea,eb])pack.enhancements.push({id,name:id,description:'',attachment:{kind:'area',areaId:HOME},effects:[],autoApply:false,
    addsFunctionalities:[{id:'collect',kind:'parkInit',requiresOwned:false}]});
  game.init([pack],{enterDefaultInit:false});game.inits.startNewGame(WORLD);
  game.mutations.addEnhancement(ea);game.mutations.addEnhancement(eb);
  const spot=game.registry.spots.get(COLLECTOR)!;
  const definitions=()=>game.spotFunctionalitySystem.functionalitiesOf(spot,game.state);
  const rows=definitions();
  expect(rows).toHaveLength(3);
  expect(rows[0]).toMatchObject({id:'collect',identity:{source:{kind:'native'},localId:'collect'}});
  expect(new Set(rows.map(r=>r.id)).size).toBe(3);
  expect(rows.slice(1).map(r=>r.identity?.source)).toEqual([{kind:'enhancement',id:ea},{kind:'enhancement',id:eb}]);
  expect(game.spot.collectSpotResource(COLLECTOR,'collect')).toMatchObject({status:'committed'});
  game.mutations.removeEnhancement(ea);
  expect(definitions().map(r=>r.id)).toEqual([rows[0].id,rows[2].id]);
  expect(spot.functionalities?.[0].id).toBe('collect');
  game.mutations.addEnhancement(ea);
  expect(definitions().map(r=>r.id)).toEqual([rows[0].id,rows[2].id,rows[1].id]);
});
it('1131 rejects unknown functionality types and wrong map/shop targets in every declared provider',()=>{
  const check=(kind:string,target:Record<string,unknown>)=>{
    const pack=growthPack(true);
    pack.enhancements.push({id:'growth:enhancement:bad',name:'Bad',description:'',attachment:{kind:'area',areaId:HOME},effects:[],autoApply:false,
      addsFunctionalities:[{id:'added',kind,...target} as import('../../src/data-services/contracts/world').SpotFunctionalityDef]});
    const game=new GameInstance();games.push(game);
    return ()=>game.init([pack],{enterDefaultInit:false});
  };
  expect(check('invented',{})).toThrow(/kind/);
  expect(check('mapEntry',{mapId:'growth:area-map:wrong'})).toThrow(/Map/);
  expect(check('shop',{shopId:'growth:shop:missing'})).toThrow(/Shop/);
});
it('1132 preserves declarations while ownership or execution conditions are not met',()=>{
  const pack=growthPack(false),game=new GameInstance();games.push(game);
  const authored=pack.spots.find(s=>s.id===COLLECTOR)!;
  const condition={type:'AND' as const,conditions:[{target:'resource' as const,key:WATER,comparator:'>=' as const,value:20}]};
  authored.functionalities!.push({id:'later',kind:'parkInit',condition,requiresOwned:false});
  game.init([pack],{enterDefaultInit:false});game.inits.startNewGame(WORLD);
  const sys=game.spotFunctionalitySystem,facility=game.registry.spots.get(FACILITY)!,collector=game.registry.spots.get(COLLECTOR)!;
  expect(sys.collectDefinitionsOf(facility,game.state)).toMatchObject([{definition:{id:'flow'}}]);
  expect(sys.definitionsOf(facility,game.state)).toEqual([]);
  expect(sys.collectDefinitionsOf(collector,game.state).map(r=>r.definition.id)).toEqual(['collect','later']);
  expect(sys.definitionsOf(collector,game.state).map(r=>r.id)).toEqual(['collect','later']);
  expect(sys.functionalitiesOf(collector,game.state).map(r=>r.id)).toEqual(['collect']);
  expect(sys.actionsOf(collector,game.state,true).map(r=>[r.definition.id,r.ready])).toEqual([['collect',true],['later',false]]);
  expect(sys.actionsOf(collector,game.state,false)).toEqual([]);
  expect(collector.functionalities?.find(f=>f.id==='later')?.condition).toEqual(condition);
});