import { afterEach, expect, it } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapackSource } from '../../src/arona-clicker/content/base-datapack-source';
import type { FunctionalityIdentity } from '../../src/engine/contracts/functionality-identity';

const INIT='base:init:schale_office', MILLENNIUM='base:init:millennium';
const ENH='base:enhancement:foundation', GRAPH='base:graph:world';
const CREDIT='base:resource:credit', PYROXENE='base:resource:pyroxene';
const condition={type:'AND' as const,conditions:[{target:'resource' as const,key:CREDIT,comparator:'>=' as const,value:100}]};
const source=(nodeId:string,localId='main'):FunctionalityIdentity=>({host:{kind:'mapNode',mapId:GRAPH,nodeId},source:{kind:'native'},localId});
const games:GameInstance[]=[];
afterEach(()=>games.splice(0).forEach(game=>game.dispose()));
function fixture(){
 const pack=structuredClone(baseDatapackSource);
 const graph=pack.areaMaps!.find(m=>m.id===GRAPH)!;
 const enhancement=graph.nodes.find(n=>n.functionalities?.some(f=>f.kind==='selectEnhancement'&&f.enhancementId===ENH))!;
 const init=graph.nodes.find(n=>n.functionalities?.some(f=>f.kind==='selectInit'&&f.initId===MILLENNIUM))!;
 enhancement.functionalities![0].condition=condition;
 enhancement.functionalities!.push({id:'other',kind:'selectEnhancement',enhancementId:ENH});
 init.functionalities![0].condition=condition;
 init.functionalities!.push({id:'other',kind:'selectInit',initId:MILLENNIUM});
 const game=new GameInstance();games.push(game);game.init([pack],{enterDefaultInit:false});
 expect(game.inits.startNewGame(INIT)).toBe(true);
 game.mutations.setResource(CREDIT,200);game.mutations.setResource(PYROXENE,200);
 return {game,enhancement,init};
}
it('rechecks a stale atlas source at payment; another live source cannot substitute for the selected one',()=>{
 const {game,enhancement}=fixture(), stale=source(enhancement.id);
 game.mutations.setResource(CREDIT,0);
 const before=game.getView().resources[PYROXENE];
 expect(game.enhancements.purchaseEnhancement(ENH,'atlas',stale).status).toBe('rejected');
 expect(game.getView().resources[PYROXENE]).toBe(before);
 expect(game.state.unlockedEnhancements).not.toContain(ENH);
 expect(game.enhancements.purchaseEnhancement(ENH,'atlas',source(enhancement.id,'other')).status).toBe('committed');
 expect(game.enhancements.purchaseEnhancement(ENH,'atlas',source(enhancement.id,'other')).status).toBe('rejected');
 expect(game.getView().resources[PYROXENE]).toBe(before-50);
});
it('binds Init purchase price to source; changed conditions reject old terms without unlocking or charging',()=>{
 const {game,init}=fixture(), identity=source(init.id);
 const offer=game.inits.quotePurchase(MILLENNIUM,identity);
 expect(offer.status).toBe('ready');
 if(offer.status!=='ready')throw Error(offer.reason);
 game.mutations.setResource(CREDIT,0);
 const before=game.getView().resources[PYROXENE];
 expect(game.inits.purchaseInit({accepted:offer.terms}).status).toBe('rejected');
 expect(game.getView().resources[PYROXENE]).toBe(before);
 expect(game.state.unlockedInits).not.toContain(MILLENNIUM);
 const newOffer=game.inits.quotePurchase(MILLENNIUM,source(init.id,'other'));
 if(newOffer.status!=='ready')throw Error(newOffer.reason);
 expect(game.inits.purchaseInit({accepted:newOffer.terms}).status).toBe('committed');
 expect(game.inits.enterInit(MILLENNIUM,identity)).toBe(false);
 expect(game.state.activeInit).toBe(INIT);
});
