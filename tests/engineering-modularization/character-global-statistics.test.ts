import { afterEach, expect, it } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { buildContent } from '../../src/data-services/datapack/content-build';
import type { Datapack } from '../../src/data-services/contracts/datapack';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { Resource } from '../../src/arona-clicker/types/ids';

const A = 'base:init:schale_office';
const B = 'base:init:abydos';
const first = "base:variant:hoshino";
const second = "base:variant:hoshino_swimsuit";
const proto = defaultDatapack.characterVariants!.find(row => row.id === first)!.proto;
const basis = { ruleVersion:'proof',effectiveDigest:'proof',assetDigest:'proof',materialDigest:'proof' } satisfies SaveBasis;
const clock = { mode:'paused',savedAt:100,offlineEligible:false } as const;
const binding = () => null;
const games: GameInstance[] = [];
afterEach(() => { for (const game of games.splice(0)) game.dispose(); });

function create(pack: Datapack, start=true, random?: NonNullable<ConstructorParameters<typeof GameInstance>[0]>['gachaRandomUnit']) {
  const game = new GameInstance({ gachaRandomUnit:random });
  games.push(game);
  game.init([pack], { enterDefaultInit:false });
  if (start) expect(createGameCommands(game).startNewGame(A)).toBe(true);
  return game;
}

function stat(game: GameInstance, metric: string, id: string) { return game.statsService.evaluate('$Global'+metric+' '+id); }

function save(game: GameInstance) {
  const captured = game.captureCurrentCheckpoint(basis,clock,binding);
  if (captured.status !== 'captured') throw Error(JSON.stringify(captured));
  return captured.checkpoint;
}

function restore(game: GameInstance, checkpoint: ReturnType<typeof save>) {
  const plan = game.prepareCurrentRestore(JSON.stringify(checkpoint),basis,{kind:'startup',sampledNow:100},binding);
  if (plan.status !== 'ready') throw Error(JSON.stringify(plan));
  game.installCurrentRestore(plan.plan);
}

it('aggregates the exact completed recruitment prefix, retaining separate acquired counts on retry', () => {
  const pack = structuredClone(defaultDatapack);
  const one = pack.characterVariants!.find(row=>row.id===first)!;
  const two = pack.characterVariants!.find(row=>row.id===second)!;
  const pool = { ...pack.gachaPools![0], rates:[{rarity:one.rarity,weight:1}], members:[first,second] };
  pack.characterVariants = pack.characterVariants!.map(row=>row.id===second ? {...two, rarity:one.rarity} : row);
  pack.gachaPools = [pool];
  const game = create(pack,true,(_seed,cursor) => {
    if(cursor===6) throw Error('fourth unit preparation failed');
    return cursor===3 ? 0.9 : 0;
  });
  game.mutations.changeResource(Resource.Pyroxene, pool.costPerPull*4);
  const commands = createGameCommands(game);
  const quote = game.gachaService.quotePull({ poolId:pool.id,count:4,via:{kind:'general'} });
  if (quote.status!=='ready') throw Error(quote.reason);
  const confirmation = { accepted:quote.terms };
  expect(commands.pullGacha(confirmation)).toMatchObject({status:'committed',result:{
    completed:3, stop:{at:4}, results:[
      {variantId:first,duplicate:false},{variantId:second,duplicate:false},{variantId:first,duplicate:true},
    ],
  }});
  expect(commands.pullGacha(confirmation)).toMatchObject({status:'committed',replayed:true});
  expect(stat(game,'CharacterAcquisitions',proto)).toBe(3);
  expect(stat(game,'CharacterVariantsAcquired',proto)).toBe(2);
  expect(stat(game,'VariantAcquisitions',first)).toBe(2);
  expect(stat(game,'VariantAcquisitions',second)).toBe(1);
  expect(game.statsService.evaluate('$InitCharacterAcquisitions '+A+' '+proto)).toBeNull();
});

it('keeps per-variant cultivation units and restores the older global slice independent of world roster', async () => {
  const pack = structuredClone(defaultDatapack);
  pack.characterPersistConfig = { roster:'init', gacha:'global',equips:'global',chatRead:'init' };
  const game = create(pack);
  const commands = createGameCommands(game);
  for (const variant of [first,second,first]) game.mutations.acquireCharacter(variant,'story');
  expect(commands.addExp(first,110)).toMatchObject({ok:true,newLevel:2});
  expect(commands.addAffectionExp(second,18)).toMatchObject({ok:true,newLevel:2});
  const quote = commands.quoteStar(first);
  if(quote.status!=='ready') throw Error(quote.reason);
  expect(commands.breakthroughStar({accepted:quote.terms})).toMatchObject({status:'committed'});
  const checkpoint = save(game);
  expect(stat(game,'CharacterAcquisitions',proto)).toBe(3);
  expect(stat(game,'CharacterPeakLevel',proto)).toBe(2);
  expect(stat(game,'CharacterPeakAffection',proto)).toBe(2);
  expect(stat(game,'VariantPeakStars',first)).toBe(1);
  expect(stat(game,'VariantAppliedExp',first)).toBe(110);
  expect(stat(game,'VariantSpentFragments',first)).toBe(1);
  expect(stat(game,'VariantAppliedAffectionExp',second)).toBe(18);
  commands.unlockInit(B);
  expect(commands.parkInit()).toBe(true);
  expect(commands.enterInit(B)).toBe(true);
  expect(game.rosterSystem.getOwned(game.state,first)).toBeUndefined();
  expect(stat(game,'CharacterAcquisitions',proto)).toBe(3);
  game.mutations.acquireCharacter(first,'story');
  expect(stat(game,'CharacterAcquisitions',proto)).toBe(4);
  expect(commands.parkInit()).toBe(true);
  expect(commands.enterInit(A)).toBe(true);
  expect((await commands.confirmRetireInitRun(commands.previewRetireInitRun(A))).status).toBe('retired');
  expect(commands.enterInit(A)).toBe(true);
  expect(stat(game,'CharacterAcquisitions',proto)).toBe(4);
  const cold = create(pack,false);
  restore(cold,checkpoint);
  expect(stat(cold,'CharacterAcquisitions',proto)).toBe(3);
  expect(stat(cold,'CharacterVariantsAcquired',proto)).toBe(2);
  expect(cold.conditionSystem.evaluate({target:'stat',key:'$GlobalCharacterAcquisitions '+proto,comparator:'==',value:3},cold.state)).toBe(true);
});

it('keeps old facts separate when the exact same definition wins from a different record or recreated epoch', () => {
  const withOrigin = (id: string, authorRecordEpoch: string, start = false) => {
    const game = new GameInstance();
    games.push(game);
    const pack = defaultDatapack;
    const build = buildContent([{ record:{
      id, authorRecordEpoch, datapack:pack, images:[], importedAt:0, sourceKind:'editing',
      manifest:{ formatVersion:2,modName:'base',name:pack.name,version:pack.version,dependencies:[],definitions:['content.json'] },
    } }],'prepare');
    if (build.kind !== 'prepared') throw Error(JSON.stringify(build.report.problems));
    game.bindContent(build.content,{enterDefaultInit:false});
    if (start) expect(createGameCommands(game).startNewGame(A)).toBe(true);
    return game;
  };
  const original = withOrigin('base/current','epoch-one',true);
  original.mutations.acquireCharacter(first,'story');
  const originalCommands = createGameCommands(original);
  expect(originalCommands.addExp(first,110)).toMatchObject({ok:true,newLevel:2});
  expect(originalCommands.addAffectionExp(first,18)).toMatchObject({ok:true,newLevel:2});
  const saved = save(original);
  expect(stat(original,'VariantAcquisitions',first)).toBe(1);
  for(const replacement of [withOrigin('base/alternate','epoch-one'),withOrigin('base/current','epoch-two')]) {
    restore(replacement,saved);
    expect(stat(replacement,'VariantAcquisitions',first)).toBe(0);
    expect(stat(replacement,'CharacterAcquisitions',proto)).toBe(0);
    replacement.mutations.acquireCharacter(first,'story');
    replacement.mutations.acquireCharacter(first,'story');
    expect(stat(replacement,'VariantAcquisitions',first)).toBe(2);
    expect(stat(replacement,'VariantPeakLevel',first)).toBe(1);
    expect(stat(replacement,'VariantPeakAffection',first)).toBe(1);
    expect(createGameCommands(replacement).addExp(first,10)).toMatchObject({ok:true,newLevel:2});
    expect(stat(replacement,'VariantPeakLevel',first)).toBe(1);
    expect(stat(replacement,'VariantPeakAffection',first)).toBe(1);
    const sameOrigin = withOrigin('base/current','epoch-one');
    restore(sameOrigin,save(replacement));
    expect(stat(sameOrigin,'VariantAcquisitions',first)).toBe(1);
    expect(stat(sameOrigin,'VariantPeakLevel',first)).toBe(2);
    expect(stat(sameOrigin,'VariantPeakAffection',first)).toBe(2);
  }
});

it('does not create historical facts by reading and excludes capped or rejected training', () => {
  const pack = structuredClone(defaultDatapack);
  const curve = pack.cultivateCurves!.find(row=>row.id===pack.characterVariants!.find(v=>v.id===first)!.curve)!;
  curve.maxLevel = 2;
  const game = create(pack);
  const commands = createGameCommands(game);
  const unchanged = save(game);
  expect(stat(game,'VariantAcquisitions',first)).toBe(0);
  expect(stat(game,'VariantPeakLevel',first)).toBe(0);
  expect(save(game)).toEqual(unchanged);
  expect(commands.addExp(first,1000)).toMatchObject({ok:false});
  expect(save(game)).toEqual(unchanged);
  game.mutations.acquireCharacter(first,'story');
  const step = curve.expTable![0];
  expect(commands.addExp(first,step+500)).toMatchObject({ok:true,newLevel:2,newExp:0});
  expect(stat(game,'VariantAppliedExp',first)).toBe(step);
  const capped = save(game);
  expect(commands.addExp(first,1000)).toMatchObject({ok:false});
  expect(save(game)).toEqual(capped);
});

it('discards an already-written character draft and acquisition facts when a required rule rejects settlement', () => {
  const game = create(defaultDatapack,true,()=>0);
  const commands = createGameCommands(game);
  const pool = defaultDatapack.gachaPools![0];
  game.mutations.changeResource(Resource.Pyroxene,pool.costPerPull);
  const quote = game.gachaService.quotePull({ poolId:pool.id,count:1,via:{kind:'general'} });
  if (quote.status !== 'ready') throw Error(quote.reason);
  let seen: string | undefined;
  const remove = game.eventBus.on('characterAcquired', event => {
    seen = event.variantId;
    expect(game.mutations.stateForRules().roster?.[event.variantId]).toBeDefined();
    throw Error('test required rule denies already written draft');
  });
  const untouched = save(game);
  expect(commands.pullGacha({accepted:quote.terms})).toMatchObject({status:'rejected'});
  remove();
  expect(seen).toBeTruthy();
  expect(save(game)).toEqual(untouched);
  expect(stat(game,'VariantAcquisitions',seen!)).toBe(0);
  const retry = game.gachaService.quotePull({ poolId:pool.id,count:1,via:{kind:'general'} });
  if (retry.status !== 'ready') throw Error(retry.reason);
  expect(commands.pullGacha({accepted:retry.terms})).toMatchObject({status:'committed'});
  expect(stat(game,'VariantAcquisitions',seen!)).toBe(1);
});

it('keeps actual gear costs by item, including rollback after necessary item rules', () => {
  const game = create(defaultDatapack);
  const commands = createGameCommands(game);
  game.mutations.acquireCharacter(first,'story');
  const slot = game.gearSystem.slotsOf(first)[0];
  const cost = game.gearSystem.tierDefOf(slot.gear,1)?.upgradeCost?.[0];
  if (!cost) throw Error('Missing first gear cost');
  expect(commands.equipGear(first,slot.slotIndex)).toMatchObject({ok:false,reason:'insufficient-material'});
  game.mutations.addItem(cost.itemId,cost.amount);
  const before = save(game);
  const remove = game.eventBus.on('itemCollected', event => {
    if (event.itemId === cost.itemId && event.count < 0) throw Error('test rejects equipment payment');
  });
  expect(commands.equipGear(first,slot.slotIndex)).toMatchObject({ok:false});
  expect(save(game)).toEqual(before);
  remove();
  expect(commands.equipGear(first,slot.slotIndex)).toMatchObject({ok:true});
  const stats = () => game.statsService.characterStatistics('global',{kind:'variant',id:first});
  expect(stats()?.spentMaterials).toEqual({[cost.itemId]:cost.amount});
  expect(commands.equipGear(first,slot.slotIndex)).toMatchObject({ok:false,reason:'already-equipped'});
  const material = defaultDatapack.gearConfig!.expItems[0];
  game.mutations.addItem(material.itemId,2);
  expect(commands.feedGearExp(first,slot.slotIndex,material.itemId,2)).toMatchObject({ok:true});
  expect(stats()?.spentMaterials).toEqual({[cost.itemId]:cost.amount,[material.itemId]:2});
  expect(stats()?.spentFragments).toBe(0);
  expect(stats()?.appliedExp).toBe(0);
});

it('rejects fabricated or invalid role facts at the cold checkpoint boundary', () => {
  const game = create(defaultDatapack);
  game.mutations.acquireCharacter(first,'story');
  const checkpoint = save(game);
  const account = checkpoint.global.accountFacts;
  const history = account.characterHistory as Record<string,Record<string,unknown>>;
  const [key,row] = Object.entries(history)[0];
  const cold = create(defaultDatapack,false);
  const input = {
    ...checkpoint,
    global:{ ...checkpoint.global, accountFacts:{ ...account, characterHistory:{ [key]:{ ...row,acquisitions:-1 } } } },
  };
  expect(cold.prepareCurrentRestore(JSON.stringify(input),basis,{kind:'manual-import'},binding))
    .toMatchObject({status:'rejected',issue:{code:'number'}});
  const forged = {...input,global:{...input.global,accountFacts:{...account,characterHistory:{[key]:{...row,variantOrigin:'another origin'}}}}};
  expect(cold.prepareCurrentRestore(JSON.stringify(forged),basis,{kind:'manual-import'},binding))
    .toMatchObject({status:'rejected',issue:{code:'character-history'}});
});

it('preserves gear row preview versus aggregate debit, variant identity and tier growth across restore', () => {
  const pack = structuredClone(defaultDatapack);
  const variant = pack.characterVariants!.find(row => row.id === first)!;
  const gearId = variant.progression?.gearSlots?.[0]?.gear;
  const gear = pack.gears!.find(row => row.id === gearId)!;
  const tier = gear.tiers.find(row => row.tier === 1)!;
  const tier2 = gear.tiers.find(row => row.tier === 2)!;
  const cost = tier.upgradeCost![0];
  // Preserve the old read model's per-row eligibility: only the committed plan aggregates costs.
  tier.upgradeCost = [{ ...cost }, { ...cost }];
  const game = create(pack);
  const commands = createGameCommands(game);
  game.mutations.acquireCharacter(first, 'story');
  game.mutations.addItem(cost.itemId, cost.amount);
  expect(game.gearSystem.viewOf(game.state, first)[0].canEquip).toBe(true);
  const before = save(game);
  expect(commands.equipGear(first, 0)).toEqual({ ok: false, reason: 'insufficient-material' });
  expect(commands.equipGear(second, 0)).toEqual({ ok: false, reason: 'no-entry' });
  // Historical business denials are ready command results and advance the revision; no data changes.
  const afterDenied = save(game);
  expect(afterDenied.progressRevision).toBe(before.progressRevision + 2);
  expect({ ...afterDenied, progressRevision: before.progressRevision }).toEqual(before);
  game.mutations.addItem(cost.itemId, cost.amount);
  expect(commands.equipGear(first, 0)).toEqual({ ok: true });
  expect(game.state.inventory[cost.itemId] ?? 0).toBe(0);
  const material = pack.gearConfig!.expItems[0];
  const count = Math.ceil((tier.levelCap - 1) * tier.expPerLevel / material.exp) + 1;
  game.mutations.addItem(material.itemId, count);
  expect(commands.feedGearExp(first, 0, material.itemId, count)).toEqual({ ok: true });
  expect(game.state.roster?.[first]?.gear?.[0]).toEqual({ tier: 1, level: tier.levelCap, exp: 0 });
  for (const line of tier2.upgradeCost ?? []) game.mutations.addItem(line.itemId, line.amount);
  expect(commands.upgradeGearTier(first, 0)).toEqual({ ok: true });
  const expected = game.state.roster?.[first]?.gear?.[0];
  expect(expected).toEqual({ tier: 2, level: tier.levelCap, exp: 0 });
  const checkpoint = save(game);
  const cold = create(pack, false);
  restore(cold, checkpoint);
  expect(cold.state.roster?.[first]?.gear?.[0]).toEqual(expected);
  expect(cold.state.roster?.[second]).toBeUndefined();
  expect(cold.statsService.characterStatistics('global',{kind:'variant',id:first})?.spentMaterials)
    .toEqual(game.statsService.characterStatistics('global',{kind:'variant',id:first})?.spentMaterials);
});
