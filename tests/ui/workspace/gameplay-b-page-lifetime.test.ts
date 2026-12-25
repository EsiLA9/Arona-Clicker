// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { GameplayMapDef } from '../../../src/data-services/contracts/gameplay-map';
import { UIController } from '../../../src/ui/controller/controller';
import { mapLocationObjectKey } from '../../../src/ui/cards/card-host';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import '../../../src/ui/runtime/service-definitions';

it('leaves a mounted map, rejects a retired location event and resumes the same formal run',()=>{
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  const map:GameplayMapDef={
    id:'test:map:page',name:'Page lifetime',executionContractId:'AG-1',resumeVersion:1,
    initialPlayerCost:0,partyCharacterIds:['shiroko'],initialPartyHp:[{characterId:'shiroko',initialHp:8,maxHp:10}],
    startNodeId:'entry',exitNodeIds:['exit'],
    nodes:[{id:'entry',title:'Entry'},{id:'exit',title:'Exit'}],edges:[{fromNodeId:'entry',toNodeId:'exit'}],
  };
  const spot=pack.spots.find(s=>s.id==='base:spot:credit_printer')!;
  spot.functionalities=[...(spot.functionalities??[]),{id:'test-map',kind:'mapEntry',mapId:map.id,mapEntryLabel:'Test map'}];
  pack.maps=[...(pack.maps??[]),map];
  game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  const variant=[...game.registry.characterVariants.values()].find(v=>v.proto==='shiroko')!;
  game.mutations.acquireCharacter(variant.id,'event');
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root);
  const button=(query:string)=>{const b=root.querySelector<HTMLButtonElement>(query);expect(b,query).not.toBeNull();return b!;};
  try{
    ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(false);
    button('[data-map-entry-open="test:map:page"]').click();
    expect(resolveAppRoute(ui.panelState)).toMatchObject({kind:'map-entry',mapId:map.id});
    button('[data-map-entry-start]').click();
    const before=game.mapRun.getSnapshot()!;
    expect(before.status).toBe('inProgress');
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map',runId:before.runId});
    const choice=root.querySelector<HTMLElement>('[data-map-location-node-id="exit"]');
    expect(choice).not.toBeNull();
    choice!.click();
    const staleSubmit=button('[data-map-location-submit]');
    const ref={kind:'mapNode' as const,runId:before.runId,mapId:map.id,nodeId:'exit'};
    button('[data-map-back-to-entry]').click();
    expect(resolveAppRoute(ui.panelState)).toMatchObject({kind:'map-entry',mapId:map.id});
    staleSubmit.dispatchEvent(new Event('click',{bubbles:true}));
    expect(ui.gameplayPage.commitMapLocationFromFlow({ref,objectKey:mapLocationObjectKey(ref),fromNodeId:'entry',baseStep:before.step})).toMatchObject({moved:false});
    expect(game.mapRun.getSnapshot()).toEqual(before);
    button('[data-map-entry-continue-run]').click();
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map',runId:before.runId});
    expect(game.mapRun.getSnapshot()).toEqual(before);
    button('[data-map-location-node-id="exit"]').click();
    button('[data-map-location-submit]').click();
    expect(game.mapRun.getResult(before.runId)).toMatchObject({outcome:'success',exitNodeId:'exit'});
  }finally{ui.destroy();game.dispose();root.remove();}
});
