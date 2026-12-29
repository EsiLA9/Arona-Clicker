import { expect,it,vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { Resource } from '../../src/arona-clicker/types/ids';
import type { ConditionGroup } from '../../src/engine/contracts/expression';

const initId='base:init:abydos',spotId='base:spot:abydos_cafe',shopId='base:shop:abydos-cafe';
const permit='base:item:commerce_source_fixture',gate='base:enhancement:commerce_gate_fixture';
const poolId='base:gachapool:regular',drink='base:item:energy_drink';
const has:ConditionGroup={type:'AND',conditions:[{target:'hasEnh',key:gate,comparator:'==',value:1}]};
function fixture() {
  const pack=structuredClone(defaultDatapack);
  const spot=pack.spots.find(s=>s.id===spotId)!;
  spot.functionalities!.push({id:'gacha',kind:'gacha'},{id:'retire',kind:'retireInitRun'});
  const native=spot.functionalities!.find(f=>f.kind==='shop')!;
  pack.enhancements.push({id:gate,name:'Gate',description:'',effects:[],attachment:{kind:'area',areaId:spot.areaId},autoApply:false});
  pack.items!.push({id:permit,name:'Permit',description:'',rarity:'common',type:'key',maxStack:1,affectors:[
    {kind:'functionality',host:{kind:'spot',id:spotId},definition:{id:native.id,kind:'shop',shopId,condition:has}},
    {kind:'functionality',host:{kind:'spot',id:spotId},definition:{id:'gacha',kind:'gacha',condition:has}},
    {kind:'functionality',host:{kind:'spot',id:spotId},definition:{id:'retire',kind:'retireInitRun',condition:has}},
  ]});
  const random=vi.fn(()=>0),game=new GameInstance({gachaRandomUnit:random});
  try {
    game.init([pack],{enterDefaultInit:false});
    const commands=createGameCommands(game);
    commands.unlockInit(initId);
    expect(commands.startNewGame(initId)).toBe(true);
    game.storyService.resetPlayback();
    game.mutations.setSpotLevel(spotId,1);
    game.mutations.setResource(Resource.Credit,200);
    game.mutations.changeResource(Resource.Pyroxene,1200);
    game.mutations.addEnhancement(gate);
    game.itemService.giveItem(permit,1);
    const rows=()=>game.spotFunctionalitySystem.functionalitiesOf(game.registry.spots.get(spotId)!,game.state);
    const provided=(kind:string)=>rows().find(fn=>fn.kind===kind&&fn.identity?.source.kind==='affector')!.id;
    return {game,commands,random,provided,nativeShop:native.id};
  }catch(error){game.dispose();throw error;}
}

it('1139 confirms the exact shop source: another source cannot spend a stale basket',()=>{
 const {game,commands,provided,nativeShop}=fixture();
 try{
   const order={shopId,spotId,lines:[{entryId:'energy-drink',quantity:1}]};
   expect(game.shopService.quote(order)).toMatchObject({status:'blocked',reason:'ShopUnavailable'});
   const id=provided('shop'),quote=game.shopService.quote({...order,functionalityId:id});
   if(quote.status!=='ready')throw Error(JSON.stringify(quote));
   expect(quote.terms.intent.functionalityId).toBe(id);
   game.mutations.removeEnhancement(gate);
   const funds=game.state.resources[Resource.Credit];
   expect(commands.checkoutShop({accepted:quote.terms})).toMatchObject({status:'rejected',reason:'ShopUnavailable'});
   expect(game.state.resources[Resource.Credit]).toBe(funds);
   expect(game.state.inventory[drink]??0).toBe(0);
   game.mutations.addEnhancement(gate);
   const fresh=game.shopService.quote({...order,functionalityId:id});
   if(fresh.status!=='ready')throw Error(JSON.stringify(fresh));
   expect(commands.checkoutShop({accepted:fresh.terms})).toMatchObject({status:'committed',replayed:false});
   expect(commands.checkoutShop({accepted:fresh.terms})).toMatchObject({status:'committed',replayed:true});
   expect(game.state.inventory[drink]).toBe(1);
   game.mutations.removeItem(permit,1);
   const native=game.shopService.quote(order);
   expect(native).toMatchObject({status:'ready',terms:{intent:{functionalityId:nativeShop}}});
 }finally{game.dispose();}
});

it('1140 checks exact recruitment entry before spending or consuming randomness, despite a second active entry',()=>{
 const {game,commands,random,provided}=fixture();
 try{
   const input={poolId,count:1,via:{kind:'spot' as const,spotId,tab:'global' as const}};
   expect(game.gachaService.quotePull(input)).toMatchObject({status:'blocked',reason:'GachaRouteUnavailable'});
   const id=provided('gacha'),quote=game.gachaService.quotePull({...input,via:{...input.via,functionalityId:id}});
   if(quote.status!=='ready')throw Error(JSON.stringify(quote));
   expect(quote.terms.intent.via).toMatchObject({functionalityId:id});
   const funds=game.state.globalResources?.[Resource.Pyroxene];
   game.mutations.removeItem(permit,1);
   expect(commands.pullGacha({accepted:quote.terms})).toMatchObject({status:'rejected',reason:'GachaRouteUnavailable'});
   expect(random).not.toHaveBeenCalled();
   expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(funds);
   expect(game.state.gachaState?.[poolId]).toBeUndefined();
   const native=game.gachaService.quotePull(input);
   if(native.status!=='ready')throw Error(JSON.stringify(native));
   expect(native.terms.intent.via).toMatchObject({functionalityId:'gacha'});
   expect(commands.pullGacha({accepted:native.terms})).toMatchObject({status:'committed',replayed:false});
   expect(commands.pullGacha({accepted:native.terms})).toMatchObject({status:'committed',replayed:true});
   expect(random).toHaveBeenCalledTimes(2);
 }finally{game.dispose();}
});

it('1140 refuses a stale Spot retirement confirmation while a separate native entry remains',async()=>{
 const {game,commands,provided}=fixture();
 try{
   const id=provided('retireInitRun'),source={spotId,functionalityId:id},run=game.state.worldProgressId;
   const preview=commands.previewRetireInitRun(initId,source);
   expect(preview.status).toBe('ready');
   game.mutations.removeEnhancement(gate);
   expect(await commands.confirmRetireInitRun(preview)).toMatchObject({status:'rejected',reason:'entry-unavailable'});
   expect(game.state.worldProgressId).toBe(run);
   expect(game.state.spotLevels[spotId]).toBe(1);
   expect(await commands.confirmRetireInitRun(preview)).toMatchObject({status:'rejected',reason:'stale-preview'});
   expect(commands.previewRetireInitRun(initId,source)).toMatchObject({status:'blocked',reason:'entry-unavailable'});
   game.mutations.addEnhancement(gate);
   const renewed=commands.previewRetireInitRun(initId,source);
   expect(await commands.confirmRetireInitRun(renewed)).toMatchObject({status:'retired'});
   expect(game.state.worldProgressId).not.toBe(run);
 }finally{game.dispose();}
});
