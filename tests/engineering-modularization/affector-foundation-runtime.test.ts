import { expect, it } from 'vitest';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { ready } from '../../src/arona-clicker/runtime/command-commit';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { validateTimedBinding } from '../../src/arona-clicker/runtime/owned-affector-sources';
import type { AffectorBundle } from '../../src/engine/contracts/affector';
import type { TimedAffectorRequest } from '../../src/engine/contracts/timed-affector';
import type { ConditionGroup } from '../../src/engine/contracts/expression';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';

const world = 'base:init:schale_office';
const credit = 'base:resource:credit';
const licence = 'base:item:research_permit_fixture';
const group = 'base:enhancement:research_permit_group_gate';
const landing = 'base:enhancement:research_permit_graph_gate';
const graphId = 'base:graph:foundation';
const nodeId = 'init:base:init:millennium';
const equipmentId = 'base:colorequipment:hoshino-swim-gear';
const basis = { ruleVersion: 'affector-fixture', effectiveDigest:'affector-fixture', assetDigest:'affector-assets', materialDigest:'affector-material' } satisfies SaveBasis;
const has = (key:string): ConditionGroup => ({type:'AND',conditions:[{target:'hasEnh',key,comparator:'==',value:1}]});

const timedLicence = 'base:item:timed_permit_fixture';
const oldTimed: AffectorBundle = {entries:[{effects:[],flows:[{resource:credit,value:5}]}],capabilities:[{kind:'service',id:'fixture-service',mode:'enable'}]};
function fixture(legacyTimed=false) {
  const pack = structuredClone(defaultDatapack);
  pack.items = [...(pack.items??[]), {
    id:licence,name:'Research permit',description:'Affector foundation fixture',
    rarity:'rare',type:'consumable',maxStack:3,
    pickupEffects:[{op:'addResource',target:credit,value:10}],
    useEffects:[{op:'addResource',target:credit,value:3}],
    affectors:[{kind:'service',id:'user-theme.editor'}],
    affectorBundles:[{label:'Investigation privileges',condition:has(group),affectors:[
      {kind:'flow',flow:{resource:credit,value:7}},
      {kind:'graph',graphId,nodeId,condition:has(landing)},
    ]}],
  }];
  pack.items.push({id:timedLicence,name:'Timed permit',description:'Fixture',rarity:'common',type:'key',maxStack:1,
    ...(legacyTimed ? {affectors:[oldTimed]} : {affectorBundles:[{affectors:[{kind:'flow' as const,flow:{resource:credit,value:5}},{kind:'service' as const,id:'fixture-service'}]}]})});
  for(const id of [group,landing]) pack.enhancements.push({id, name:id,description:'Fixture gate',attachment:{kind:'area',areaId:'base:area:schale_main'},effects:[],autoApply:false});
  const equipment = pack.colorEquipments!.find(row=>row.id===equipmentId)!;
  equipment.whileEquipped = [{kind:'graph',graphId,nodeId}];
  const game = new GameInstance();
  game.init([pack],{enterDefaultInit:false});
  return game;
}

it('research permit: one acquisition, independent gates, retained ownership, two providers and exact reload',()=>{
  const game = fixture();
  const restored = fixture();
  try {
    const commands = createGameCommands(game);
    expect(commands.startNewGame(world)).toBe(true);
    const balance = ()=>game.inits.getResourceAmount(credit);
    const gain = ()=>game.gameNumSystem.evaluateResourceGain(credit,game.state);
    const providers = ()=>game.affectorEngine.getActiveGraphCapabilitySources().get(graphId)??[];
    const original = balance(), originalGain=gain();
    expect(game.itemService.giveItem(licence,2)).toMatchObject({status:'committed',result:{count:2,owned:2}});
    expect(balance()).toBe(original+10);
    expect(game.affectorEngine.getActiveServiceCapabilities().get('user-theme.editor')).toHaveLength(1);
    game.mutations.addEnhancement(landing);
    expect(providers()).toHaveLength(0);
    game.mutations.addEnhancement(group);
    expect(gain()).toBe(originalGain+7);
    expect(providers()).toHaveLength(1);
    const groupMount=providers()[0].instanceId;
    const variant = [...game.registry.characterVariants.keys()][0];
    game.mutations.acquireCharacter(variant,'story');
    game.mutations.collectEquipment(equipmentId);
    expect(game.mutations.equipEquipment(variant,equipmentId).ok).toBe(true);
    expect(providers()).toHaveLength(2);
    game.mutations.removeEnhancement(landing);
    expect(gain()).toBe(originalGain+7);
    expect(providers().map(row=>row.mountEntityId)).toEqual([variant]);
    game.mutations.addEnhancement(landing);
    expect(providers().find(row=>row.mountEntityId===licence)?.instanceId).toBe(groupMount);
    game.mutations.removeItem(licence,1);
    expect(providers()).toHaveLength(2);
    expect(providers().find(row=>row.mountEntityId===licence)?.instanceId).toBe(groupMount);
    expect(balance()).toBe(original+10);

    const saved=game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:100},()=>null);
    if(saved.status!=='captured')throw Error(JSON.stringify(saved));
    const plan=restored.prepareCurrentRestore(saved.checkpoint,basis,{kind:'startup',sampledNow:101},()=>null);
    if(plan.status!=='ready')throw Error(JSON.stringify(plan));
    restored.installCurrentRestore(plan.plan);
    expect(restored.inits.getResourceAmount(credit)).toBe(balance());
    expect(restored.affectorEngine.getActiveGraphCapabilitySources().get(graphId)).toHaveLength(2);

    expect(commands.useItem(licence)).toMatchObject({status:'committed',result:{owned:0}});
    expect(balance()).toBe(original+13);
    expect(gain()).toBe(originalGain);
    expect(game.affectorEngine.getActiveServiceCapabilities().get('user-theme.editor')).toBeUndefined();
    expect(providers().map(row=>row.mountEntityId)).toEqual([variant]);
    expect(game.mutations.unequipEquipment(variant)).toBe(true);
    expect(providers()).toHaveLength(0);
    expect(balance()).toBe(original+13);
  } finally { game.dispose(); restored.dispose(); }
});

it('an old signed owner rule matches a unique migrated declaration, never a changed rule or ambiguous source',()=>{
  const game=fixture();
  try {
    const owner='base:enhancement:foundation';
    const old:AffectorBundle={entries:[{effects:[],zoneModifiers:[{target:{kind:'entity',ref:{kind:'spot',id:'*'}},category:'mul',value:2}]}],capabilities:[{kind:'graph',graphId,nodeId,mode:'enable'}]};
    const request:TimedAffectorRequest={source:{ownerScope:{kind:'account'},family:'enhancementOwn',owner:[owner],grantKey:'0'},host:{kind:'enhancement',id:owner},
      rule:old,target:{kind:'root'},terms:{grantKey:'0',stackGroup:'migration',policy:'refresh',duration:{kind:'frames',count:5},binding:'requiresOwner'},originMod:'base'};
    expect(()=>validateTimedBinding(game.registry,request,world,[])).not.toThrow();
    const changed=structuredClone(request);
    changed.rule.entries[0].zoneModifiers![0].value=3;
    expect(()=>validateTimedBinding(game.registry,changed,world,[])).toThrow('TimedAffectorDeclarationChanged');
  } finally {game.dispose();}
});

it('restores actual timed grant remaining frames across old to new owner-group migration',()=>{
  const original=fixture(true), current=fixture();
  try {
    expect(createGameCommands(original).startNewGame(world)).toBe(true);
    expect(original.itemService.giveItem(timedLicence,1)).toMatchObject({status:'committed'});
    const request:TimedAffectorRequest={source:{ownerScope:{kind:'init',initId:world},family:'inventory',owner:[timedLicence],grantKey:'0'},
      host:{kind:'item',id:timedLicence},rule:oldTimed,target:{kind:'root'},terms:{grantKey:'0',stackGroup:'legacy',policy:'independent',duration:{kind:'frames',count:2},binding:'requiresOwner'},originMod:'base'};
    expect(original.mutations.commandCommit.execute('timed migration proof',()=>ready(original.affectorEngine.queueTimedGrant(request)))).toMatchObject({status:'committed'});
    expect(original.tick()).toMatchObject({status:'committed'});
    const save=original.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:100},()=>null);
    if(save.status!=='captured')throw Error(JSON.stringify(save));
    expect(save.checkpoint.worlds.find(w=>w.initId===world)?.effects.rows[0]).toMatchObject({remainingFrames:1});
    const plan=current.prepareCurrentRestore(save.checkpoint,basis,{kind:'startup',sampledNow:101},()=>null);
    if(plan.status!=='ready')throw Error(JSON.stringify(plan));
    current.installCurrentRestore(plan.plan);
    expect(current.affectorEngine.getActiveServiceCapabilities().get('fixture-service')).toHaveLength(2);
    expect(current.tick()).toMatchObject({status:'committed'});
    expect(current.affectorEngine.getActiveServiceCapabilities().get('fixture-service')).toHaveLength(2);
    expect(current.tick()).toMatchObject({status:'committed', result:{grants:{expired:[1]}}});
    expect(current.affectorEngine.getActiveServiceCapabilities().get('fixture-service')).toHaveLength(1);
    current.mutations.removeItem(timedLicence,1);
    expect(current.affectorEngine.getActiveServiceCapabilities().get('fixture-service')).toBeUndefined();
  } finally {original.dispose();current.dispose();}
});

it('1126 borrows one information item from multiple scanners and still permits real permanent discovery',()=>{
  const pack=structuredClone(defaultDatapack),map=pack.areaMaps!.find(m=>m.initId===world)!;
  const n=map.nodes[0],hidden=map.nodes[1];
  n.reveal={utility:{mode:'explicit'}};
  hidden.reveal={existence:{mode:'explicit'},utility:{mode:'explicit'}};
  const key={entityKind:'areaMapNode' as const,mapId:map.id,nodeId:n.id,target:'utility' as const};
  const second={...key,nodeId:hidden.id};
  const scanners=['base:item:scanner_a','base:item:scanner_b'];
  for(const id of scanners)pack.items!.push({id,name:id,description:'Scanner',rarity:'common',type:'key',maxStack:1,
    affectors:[{kind:'information',target:key},{kind:'information',target:second}]});
  const game=new GameInstance();
  try{
    game.init([pack]);game.inits.startNewGame(world);
    const known=()=>game.areaMap.getNodeView(map.id,n.id)?.utilityKnown;
    expect(known()).toBe(false);
    expect(game.itemService.giveItem(scanners[0],1)).toMatchObject({status:'committed'});
    expect(game.itemService.giveItem(scanners[1],1)).toMatchObject({status:'committed'});
    expect(known()).toBe(true);
    expect(game.areaMap.getNodeView(map.id,hidden.id)).toBeNull();
    expect(game.state.initInformationRevealProgress?.revealed??[]).not.toContainEqual(key);
    const saved=game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:100},()=>null);
    if(saved.status!=='captured')throw Error(JSON.stringify(saved));
    expect(saved.checkpoint.worlds.find(w=>w.initId===world)?.facts.initInformationRevealProgress).toBeUndefined();
    const restored=new GameInstance();
    try{
      restored.init([structuredClone(pack)],{enterDefaultInit:false});
      const plan=restored.prepareCurrentRestore(saved.checkpoint,basis,{kind:'startup',sampledNow:101},()=>null);
      if(plan.status!=='ready')throw Error(JSON.stringify(plan));
      restored.installCurrentRestore(plan.plan);
      const visible=()=>restored.areaMap.getNodeView(map.id,n.id)?.utilityKnown;
      expect(visible()).toBe(true);
      restored.mutations.removeItem(scanners[0],1);
      expect(visible()).toBe(true);
      restored.mutations.removeItem(scanners[1],1);
      expect(visible()).toBe(false);
    }finally{restored.dispose();}
    game.mutations.removeItem(scanners[0],1);
    expect(known()).toBe(true);
    game.mutations.removeItem(scanners[1],1);
    expect(known()).toBe(false);
    game.itemService.giveItem(scanners[0],1);
    expect(game.mutations.grantInformationTarget(key)).toBe(true);
    game.mutations.removeItem(scanners[0],1);
    expect(known()).toBe(true);
    expect(game.state.initInformationRevealProgress?.revealed).toContainEqual(key);
  }finally{game.dispose();}
});
it('1133 two owned providers add independent concrete operations and withdraw without altering host declarations',()=>{
  const pack=structuredClone(defaultDatapack),map=pack.areaMaps!.find(m=>m.initId===world)!;
  // Isolate the travel contract from the unrelated blocking opening story; other tests exercise its gate.
  delete pack.inits.find(i=>i.id===world)!.startStoryId;
  const n=map.nodes[0],spotId='base:spot:credit_printer',ids=['base:item:operation_a','base:item:operation_b'];
  const providers=[
    {kind:'functionality' as const,host:{kind:'spot' as const,id:spotId},definition:{id:'scan',kind:'clickYield' as const,requiresOwned:false,resource:credit,amount:2}},
    {kind:'functionality' as const,host:{kind:'mapNode' as const,mapId:map.id,nodeId:n.id},definition:{id:'main',kind:'attemptAreaTravel' as const,areaId:'base:area:schale_library'}},
  ];
  for(const id of ids)pack.items!.push({id,name:id,description:'Permit',rarity:'common',type:'key',maxStack:1,affectors:structuredClone(providers)});
  const game=new GameInstance();
  try{
    game.init([pack]);game.inits.startNewGame(world);
    const spot=game.registry.spots.get(spotId)!;
    game.mutations.setSpotLevel(spotId,1);
    const authored=JSON.stringify(spot.functionalities),node=()=>game.areaMap.getNodeView(map.id,n.id)!;
    const initial=node().name;
    const suppliedSpot=()=>game.spotFunctionalitySystem.collectDefinitionsOf(spot,game.state).filter(r=>r.identity.source.kind==='affector');
    const suppliedMap=()=>node().functionalities.filter(r=>r.identity?.source.kind==='affector');
    expect(suppliedSpot()).toHaveLength(0);expect(suppliedMap()).toHaveLength(0);
    expect(game.itemService.giveItem(ids[0],1)).toMatchObject({status:'committed'});
    expect(game.itemService.giveItem(ids[1],1)).toMatchObject({status:'committed'});
    expect(suppliedSpot()).toHaveLength(2);expect(suppliedMap()).toHaveLength(2);
    expect(new Set(node().functionalities.map(r=>r.id)).size).toBe(node().functionalities.length);
    expect(node().name).toBe(initial);expect(JSON.stringify(spot.functionalities)).toBe(authored);
    const prior=suppliedMap().map(r=>r.id);
    const click=game.spotFunctionalitySystem.functionalitiesOf(spot,game.state).find(f=>f.identity?.source.kind==='affector')!;
    expect(game.spot.collectSpotResource(spotId,click.id)).toMatchObject({status:'committed',result:{credited:2}});
    game.mutations.removeItem(ids[0],1);
    expect(suppliedSpot()).toHaveLength(1);expect(suppliedMap().map(r=>r.id)).toEqual([prior[1]]);
    expect(game.spot.collectSpotResource(spotId,click.id)).toMatchObject({status:'rejected'});
    expect(game.travelToArea('base:area:schale_library',{mapId:map.id,nodeId:n.id,functionId:prior[0]})).toMatchObject({status:'rejected'});
    expect(game.travelToArea('base:area:schale_library',{mapId:map.id,nodeId:n.id,functionId:prior[1]})).toMatchObject({status:'committed'});
    expect(game.state.currentAreaId).toBe('base:area:schale_library');
    game.mutations.removeItem(ids[1],1);
    expect(suppliedSpot()).toHaveLength(0);expect(suppliedMap()).toHaveLength(0);
    expect(()=>game.registry.validateProvidedFunctionality(providers[0],'foreign')).toThrow(/跨包/);
  }finally{game.dispose();}
});
it('1134 preserves Base field logistics tag targeting, ownership and single production',()=>{
  const game=new GameInstance();
  const spotId='base:spot:field_work',enhId='base:enhancement:field_logistics';
  try{
    game.init([structuredClone(defaultDatapack)],{enterDefaultInit:false});
    expect(game.inits.startNewGame(world)).toBe(true);
    const spot=game.registry.spots.get(spotId)!;
    const sys=game.spotFunctionalitySystem;
    const hasAdded=()=>sys.definitionsOf(spot,game.state).some(fn=>fn.identity?.source.kind==='enhancement'&&fn.identity.source.id===enhId&&fn.kind==='parkInit');
    const production=()=>game.gameNumSystem.evaluateSpotYields(spotId,game.state)[credit]??0;
    game.mutations.setSpotLevel(spotId,0);
    game.mutations.addEnhancement(enhId);
    expect(hasAdded()).toBe(false);expect(production()).toBe(0);
    game.mutations.removeEnhancement(enhId);
    game.mutations.setSpotLevel(spotId,1);
    const initial=production();
    expect(initial).toBeGreaterThan(0);expect(hasAdded()).toBe(false);
    game.mutations.addEnhancement(enhId);
    const boosted=production();
    expect(boosted).toBeGreaterThan(initial);expect(hasAdded()).toBe(true);
    expect(sys.definitionsOf(spot,game.state).filter(fn=>fn.kind==='flow')).toHaveLength(1);
    expect(game.tick()).toMatchObject({status:'committed'});
    for(const tag of [...game.registry.effectiveSpotTags(spotId,game.state.spotTagOverrides)])game.spotService.removeSpotTag(spotId,tag);
    expect(hasAdded()).toBe(false);expect(production()).toBeCloseTo(initial);
    game.spotService.addSpotTag(spotId,['base:field']);
    expect(hasAdded()).toBe(true);expect(production()).toBeGreaterThan(initial);
    game.mutations.removeEnhancement(enhId);
    expect(hasAdded()).toBe(false);expect(production()).toBeCloseTo(initial);
    game.mutations.setSpotLevel(spotId,0);expect(production()).toBe(0);
  } finally{game.dispose();}
});

it('1136 composes native, tagged enhancement and owned source across condition changes and exact checkpoint restore',()=>{
  const pack=structuredClone(defaultDatapack),facility='base:spot:field_work',enh='base:enhancement:field_logistics';
  delete pack.inits.find(i=>i.id===world)!.startStoryId;
  const permit='base:item:conditional_operation_fixture',gate='base:enhancement:conditional_operation_fixture';
  pack.enhancements.push({id:gate,name:'Permit gate',description:'',effects:[],attachment:{kind:'area',areaId:'base:area:schale_main'},autoApply:false});
  pack.items!.push({id:permit,name:'Permit',description:'',rarity:'common',type:'key',maxStack:1,affectors:[
    {kind:'functionality',host:{kind:'spot',id:facility},definition:{id:'restart',kind:'parkInit',condition:has(gate)}}
  ]});
  const game=new GameInstance(),cold=new GameInstance();
  const provided=(g:GameInstance)=>{
    const spot=g.registry.spots.get(facility)!;
    return g.spotFunctionalitySystem.collectDefinitionsOf(spot,g.state);
  };
  const usable=(g:GameInstance)=>g.spotFunctionalitySystem.functionalitiesOf(g.registry.spots.get(facility)!,g.state).filter(fn=>fn.kind==='parkInit');
  try{
    game.init([structuredClone(pack)],{enterDefaultInit:false});cold.init([structuredClone(pack)],{enterDefaultInit:false});
    game.inits.startNewGame(world);game.mutations.setSpotLevel(facility,1);
    const before=game.gameNumSystem.evaluateSpotYields(facility,game.state)[credit];
    game.mutations.addEnhancement(enh);game.itemService.giveItem(permit,1);
    expect(provided(game).filter(r=>r.definition.kind==='parkInit')).toHaveLength(2);
    expect(usable(game)).toHaveLength(1);
    game.mutations.addEnhancement(gate);
    expect(usable(game)).toHaveLength(2);
    expect(provided(game).filter(r=>r.definition.kind==='flow')).toHaveLength(1);
    const boosted=game.gameNumSystem.evaluateSpotYields(facility,game.state)[credit];
    const captured=game.captureCurrentCheckpoint(basis,{mode:'paused',offlineEligible:false,savedAt:100},()=>null);
    if(captured.status!=='captured')throw Error(JSON.stringify(captured));
    const prepared=cold.prepareCurrentRestore(captured.checkpoint,basis,{kind:'startup',sampledNow:101},()=>null);
    if(prepared.status!=='ready')throw Error(JSON.stringify(prepared));
    cold.installCurrentRestore(prepared.plan);
    expect(usable(cold)).toHaveLength(2);
    expect(cold.gameNumSystem.evaluateSpotYields(facility,cold.state)[credit]).toBe(boosted);
    const knownId=usable(cold).find(f=>f.identity?.source.kind==='affector')!.id;
    cold.mutations.removeEnhancement(gate);
    expect(usable(cold)).toHaveLength(1);expect(provided(cold).filter(r=>r.definition.kind==='parkInit')).toHaveLength(2);
    cold.mutations.addEnhancement(gate);
    expect(usable(cold).some(f=>f.id===knownId)).toBe(true);
    cold.mutations.removeItem(permit,1);expect(usable(cold)).toHaveLength(1);
    cold.mutations.removeEnhancement(enh);
    expect(usable(cold)).toEqual([]);expect(cold.gameNumSystem.evaluateSpotYields(facility,cold.state)[credit]).toBeCloseTo(before);
  }finally{game.dispose();cold.dispose();}
});
