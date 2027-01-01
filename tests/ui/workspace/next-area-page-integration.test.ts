// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import {gameplayBMapDatapack,GAMEPLAY_B_MAP_SPOT_ID} from '../../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import {RUINS_TRIP_ID,RUINS_TRIP_ENTRY} from '../../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import { and, cond } from '../../../src/engine/types';
import { UIController } from '../../../src/ui/controller/controller';
import type { NextPlayMotion } from '../../../src/ui/workspace/next-play-motion';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import '../../../src/ui/runtime/service-definitions';
import { newStory } from '../../../src/ui/story-editor/model';
import { gamePageRenderers } from '../../../src/ui/workspace/game-page-renderers';
import type { GamePageKey, NextGamePage } from '../../../src/ui/workspace/game-page-contracts';

const main='base:area:schale_main';
const library='base:area:schale_library';
const rooftop='base:area:schale_rooftop';
const printer='base:spot:credit_printer';
const archive='base:spot:archive';

function setup(locked=false,withTrip=false,configure?:(pack:typeof defaultDatapack)=>void,initId='base:init:schale_office') {
  const game=new GameInstance();
  const pack=structuredClone(defaultDatapack);
  configure?.(pack);
  if(locked)pack.areas.find(a=>a.id===library)!.enterCondition=and(cond('resource','base:resource:credit','>=',1000000));
  game.init(withTrip?[pack,structuredClone(gameplayBMapDatapack)]:[pack]);
  game.inits.startNewGame(initId);
  // Isolate the page contract from the initial story; browser proof exercises real progression.
  game.storyService.resetPlayback();
  const host=document.body.appendChild(document.createElement('main'));
  const ui=new UIController(game,host);
  ui.mount();
  ui.commands.stop();
  ui.render();

  const route=()=>resolveAppRoute(ui.panelState);
  const query=<T extends HTMLElement=HTMLElement>(selector:string):T=>{
    const found=host.querySelector<T>(selector);
    expect(found,selector).not.toBeNull();
    return found!;
  };
  const click=(selector:string)=>query<HTMLButtonElement>(selector).click();
  const page=(mode:'chat'|'area')=>{
    expect(ui.gamePageRenderer).toBe('next');
    const root=query('[data-next-area-page]');
    expect(root.dataset.nextAreaMode).toBe(mode);
    expect(root.dataset.nextAreaId).toBe(game.getView().currentAreaId);
    expect(root.querySelectorAll('.next-area-layout > .next-area-column')).toHaveLength(3);
    return root;
  };
  const clean=()=>{ui.destroy();game.dispose();host.remove();};
  return {game,host,ui,route,query,click,page,clean};
}

describe('Next area page actual mounted controller',()=>{
  it('projects authored View title without remounting chat or hero',()=>{
    const {game,host,ui,query,page,clean}=setup(false,false,pack=>{
      pack.views=[{id:'base:view:test',name:'Shared',slots:{'center.header':{kind:'areaTitle',title:'Shared title'}}}];
      pack.areas.find(a=>a.id===main)!.playPresentation={viewId:'base:view:test'};
    });
    try{
      const root=page('chat'),flow=query('.chat-pane'),stream=query('.chat-stream'),send=query('[data-send]'),hero=query('.next-area-hero');
      expect(query('[data-next-area-chat-title]').textContent).toBe('Shared title');
      // Fixture changes only the authored header, not playback or business state.
      game.registry.areas.get(main)!.playPresentation={slots:{'center.header':{kind:'areaTitle',title:'Local title'}}};
      // Explicit center refresh has to preserve the still-current flow and input.
      ui.refreshPanels(['center']);
      expect(page('chat')).toBe(root);expect(query('.chat-pane')).toBe(flow);expect(query('.chat-stream')).toBe(stream);expect(query('[data-send]')).toBe(send);expect(query('.next-area-hero')).toBe(hero);
      expect(query('[data-next-area-chat-title]').textContent).toBe('Local title');
    }finally{clean()}
  });

  it('opens overview, retains the same page while focusing facilities, returns and refreshes with classic chat',()=>{
    const {game,host,ui,route,query,click,page,clean}=setup();
    try{
      const chat=page('chat'), hero=query('.next-area-hero');
      const cover=query('[data-next-image-part="area-cover"]'),printerButton=query('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(cover.dataset.nextImageEntity).toBe('area:'+main);
      expect(route()).toEqual({kind:'game'});
      expect(chat.querySelectorAll('.chat-pane')).toHaveLength(1);
      expect(chat.querySelectorAll('.chat-pane [data-send]')).toHaveLength(1);
      expect(chat.querySelectorAll('[data-send]')).toHaveLength(1);
      for(let n=0;n<3;n++) {
        expect(game.tick()).toMatchObject({status:'committed'});
        ui.refreshPanels(['left','center','right']);
        expect(page('chat')).toBe(chat);
        expect(query('.next-area-hero')).toBe(hero);
        expect(query('[data-next-image-part="area-cover"]')).toBe(cover);
        expect(query('[data-next-area-right] [data-next-spot-focus="'+printer+'"]')).toBe(printerButton);
      }
      click('[data-area-workspace-open]');
      expect(route()).toEqual({kind:'area',areaId:main});
      const area=page('area'), left=query('.next-area-hero'),mast=query('.next-area-mast');
      expect(area).toBe(chat);
      expect(left).toBe(hero);
      expect(query('[data-next-image-part="area-cover"]')).toBe(cover);
      expect(host.querySelector('.chat-pane')).toBeNull();
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(page('area')).toBe(area);
      expect(query('.next-area-hero')).toBe(left);
      expect(query('.next-area-mast')).toBe(mast);
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(query('.next-area-spot-detail').isConnected).toBe(true);
      click('[data-next-spot-back]');
      expect(page('area')).toBe(area);
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      expect(host.querySelector('.next-area-spot-detail')).toBeNull();
      click('[data-area-workspace-leave]');
      expect(route()).toEqual({kind:'game'});
      expect(page('chat').querySelectorAll('[data-send]')).toHaveLength(1);
      click('[data-next-area-right] [data-ui-key="spot:'+printer+'"]');
      expect(route()).toEqual({kind:'area',areaId:main});
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(page('area').querySelector('.next-area-spot-detail')).not.toBeNull();
      expect(query('[data-next-area-back]').getAttribute('aria-label')).toBe('回聊天');
      click('[data-next-area-back]');
      expect(route()).toEqual({kind:'game'});
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      expect(page('chat').querySelectorAll('[data-send]')).toHaveLength(1);
    } finally{clean();}
  });

  it('keeps each Play scroll identity across tools and remounts, never carrying it into a new run with the same IDs',()=>{
    const {game,host,ui,query,click,route,clean}=setup();
    const recruit='base:spot:abydos_student_recruitment';
    const focus=(id:string)=>click('[data-next-area-right] [data-next-spot-focus="'+id+'"]');
    const detail=()=>query('[data-next-area-detail-scroll]');
    const right=()=>query('[data-next-area-right-scroll]');
    try{
      focus(printer);detail().scrollTop=137;
      focus(recruit);
      const newFacility=detail().scrollTop;
      detail().scrollTop=263;focus(printer);const printerBack=detail().scrollTop;
      focus(recruit);const recruitBack=detail().scrollTop;
      right().scrollTop=91;click('[data-next-area-right-tab="enh"]');
      const newTab=right().scrollTop;
      right().scrollTop=175;click('[data-next-area-right-tab="spot"]');const facilityTab=right().scrollTop;
      click('[data-next-area-right-tab="enh"]');const enhancementTab=right().scrollTop;
      click('[data-next-hud-menu-toggle]');click('[data-next-hud-menu] [data-service="settings"]');
      click('[data-next-game-hud] [data-service="game"]');
      expect(ui.gamePageRenderer).toBe('next');expect(route()).toEqual({kind:'area',areaId:main});
      const remountBack=detail().scrollTop, remountTab=right().scrollTop;
      detail().scrollTop=263;right().scrollTop=175;
      const old=host.querySelector('[data-next-area-page]'),prior=game.state.worldProgressId;
      // A real adopted game owner transition reuses the same content IDs but not the same scrolling state.
      expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
      expect(game.state.worldProgressId).not.toBe(prior);
      game.storyService.resetPlayback();ui.render();
      expect(host.querySelector('[data-next-area-page]')).not.toBe(old);
      const newRunDetail=detail().scrollTop,newRunTab=right().scrollTop;
      const actual={newFacility,printerBack,recruitBack,newTab,facilityTab,enhancementTab,remountBack,remountTab,newRunDetail,newRunTab};
      console.info('PLAY_SCROLL_SAMPLE',JSON.stringify(actual));
      expect(actual).toEqual({newFacility:0,printerBack:137,recruitBack:263,newTab:0,facilityTab:91,enhancementTab:175,remountBack:263,remountTab:175,newRunDetail:0,newRunTab:0});
    }finally{clean();}
  });
  it('defers only the visual scene, coalesces incoming facts, then projects the latest owner exactly once',()=>{
    const {game,ui,host,query,click,route,clean}=setup();
    try{
      const shell=query('[data-next-area-page]'),oldPane=query('.chat-pane');
      const scope=(ui as unknown as {pageHost:{scope:{motion:NextPlayMotion;origin?:{x:number;y:number;expiresAt:number;kind:'scene';mode:'contacts'|'chat';focusId:string}}}}).pageHost.scope;
      let callback:(()=>void)|undefined,valid:(()=>boolean)|undefined,updating=false;
      vi.spyOn(scope.motion,'updating','get').mockImplementation(()=>updating);
      const run=vi.spyOn(scope.motion,'runWave').mockImplementation((_origin,write,owns)=>{
        callback=write;valid=owns;return true;
      });
      const open=vi.spyOn(ui.contactsPage,'open');
      scope.origin={x:70,y:120,expiresAt:Date.now()+1000,kind:'scene',mode:'contacts',focusId:''};
      click('[data-workspace-navigation="contacts"]');
      expect(open).toHaveBeenCalledTimes(1);expect(run).toHaveBeenCalledTimes(1);
      expect(route().kind).toBe('contacts');expect(ui.committedWorkspaceRoute().kind).toBe('game');expect(shell.dataset.nextAreaMode).toBe('chat');
      expect(query('.chat-pane')).toBe(oldPane);
      // A real in-flight refresh must not write the new scene before old native capture.
      game.mutations.acquireCharacter("base:variant:hoshino",'gacha');
      ui.refreshPanels(['left','center','right']);ui.refreshChatPanel();
      expect(shell.dataset.nextAreaMode).toBe('chat');expect(query('.chat-pane')).toBe(oldPane);
      expect(valid?.()).toBe(true);
      updating=true;callback!();updating=false;
      expect(open).toHaveBeenCalledTimes(1);expect(query('[data-next-area-page]')).toBe(shell);
      expect(shell.dataset.nextAreaMode).toBe('contacts');expect(ui.committedWorkspaceRoute().kind).toBe('contacts');expect(oldPane.isConnected).toBe(false);
      expect(query("[data-select-variant=\"base:variant:hoshino\"]")).toBeTruthy();
      expect(host.querySelectorAll('[data-send]')).toHaveLength(0);
      // A late callback for a retired owner must not replace the next real page.
      scope.origin={x:70,y:120,expiresAt:Date.now()+1000,kind:'scene',mode:'chat',focusId:''};
      click('[data-contacts-workspace-leave]');expect(run).toHaveBeenCalledTimes(2);
      const late=callback!,owns=valid!;
      ui.navigateToService('records');ui.render();
      expect(route().kind).toBe('service');expect(owns()).toBe(false);
      updating=true;late();updating=false;
      expect(route().kind).toBe('service');expect(host.querySelector('[data-game-page="records"]')).not.toBeNull();
    }finally{clean();}
  });
  it('travels through actual buttons, drops old facility focus and never carries facilities across areas',()=>{
    const {game,host,ui,route,query,click,page,clean}=setup();
    try{
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      const target=query<HTMLButtonElement>('[data-area="'+library+'"]');
      const travel=vi.spyOn(game,'travelToArea');
      target.click();
      target.click(); // stale, detached origin button must not send another command
      expect(travel).toHaveBeenCalledTimes(1);
      travel.mockRestore();
      expect(game.getView().currentAreaId).toBe(library);
      game.storyService.resetPlayback();
      ui.render();
      expect(route()).toEqual({kind:'game'});
      expect(page('chat').querySelector('[data-next-spot-focus="'+archive+'"]')).not.toBeNull();
      expect(host.querySelector('[data-next-spot-focus="'+printer+'"]')).toBeNull();
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      click('[data-next-area-right] [data-next-spot-focus="'+archive+'"]');
      expect(ui.panelState.nextAreaSpotId).toBe(archive);
      expect(ui.commands.travelToArea(main)).toMatchObject({status:'committed'});
      const command=ui.commands.travelToArea(rooftop);
      expect(command).toMatchObject({status:'committed'});
      game.storyService.resetPlayback();
      ui.render();
      expect(page('chat').dataset.nextAreaId).toBe(rooftop);
      expect(route()).toEqual({kind:'game'});
      expect(host.querySelector('[data-next-spot-focus]')).toBeNull();
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      expect(query('[data-area="'+rooftop+'"]').getAttribute('aria-current')).toBe('true');
    }finally{clean();}
  });

  it('keeps one working classic Click binding after repeated re-entry and same-route travel',()=>{
    const {game,ui,query,click,page,clean}=setup();
    try{
      const shell=page('chat');
      for(let n=0;n<4;n++){
        click('[data-area-workspace-open]');click('[data-area-workspace-leave]');
        expect(page('chat')).toBe(shell);
      }
      expect(ui.commands.travelToArea(library)).toMatchObject({status:'committed'});
      game.storyService.resetPlayback();ui.render();
      expect(page('chat')).toBe(shell);
      const send=vi.spyOn(game.storyService,'clickSend');
      const button=query<HTMLButtonElement>('[data-send]');
      expect(button.disabled).toBe(false);
      button.click();
      expect(send).toHaveBeenCalledTimes(1);
      button.click(); // previous pane/button is retired, never submits again
      expect(send).toHaveBeenCalledTimes(1);
      send.mockRestore();
    }finally{clean();}
  });

  it('blocks locked travel without dispatch, preserves Next preference on Legacy tools and map return',()=>{
    const {game,host,ui,route,query,click,page,clean}=setup(true);
    try{
      const locked=query<HTMLButtonElement>('[data-area="'+library+'"]');
      expect(locked.getAttribute('aria-disabled')).toBe('true');
      const travel=vi.spyOn(game,'travelToArea');
      locked.click();
      expect(travel).not.toHaveBeenCalled();
      travel.mockRestore();
      expect(host.querySelector('[data-next-legacy-tool="log"],.log-panel')).toBeNull();
      expect(ui.gamePageRenderer).toBe('next');
      page('chat');
      click('[data-area-workspace-open]');
      page('area');
      click('[data-area-map-open="'+main+'"]');
      expect(route().kind).toBe('area-map');
      expect(ui.panelState.areaMapSession?.originAreaId).toBe(main);
      expect(ui.gamePageRenderer).toBe('next');
      expect(ui.gamePageRenderer).toBe('next');
      expect(query('[data-next-area-map-page]').querySelectorAll('.next-area-layout > .next-area-column')).toHaveLength(3);
      click('[data-area-map-action="close"]');
      expect(route()).toEqual({kind:'area',areaId:main});
      expect(ui.panelState.areaMapSession).toBeUndefined();
      page('area');
      click('[data-area-workspace-leave]');
      expect(route()).toEqual({kind:'game'});
      page('chat');
    }finally{clean();}
  });

  it('shares the Area rail and scroll position through overview, map and return',()=>{
    const {ui,query,click,clean}=setup();
    try {
      const rail=()=>query('[data-next-area-left-scroll]');
      const places=()=>Array.from(rail().querySelectorAll('[data-area]'),b=>[b.getAttribute('data-area'),b.textContent]);
      const original=places();
      const title=query('.next-area-hero-open').textContent;
      rail().scrollTop=31;
      click('[data-area-workspace-open]');
      expect(places()).toEqual(original);
      expect(rail().scrollTop).toBe(31);
      click('[data-area-map-open]');
      expect(query('[data-next-map-current] .next-area-hero-open').textContent).toBe(title);
      expect(places()).toEqual(original);
      expect(rail().scrollTop).toBe(31);
      rail().scrollTop=14;
      click('[data-area-map-action="close"]');
      expect(rail().scrollTop).toBe(14);
      click('[data-area-map-open]');
      click('.next-area-corner [data-workspace-navigation="contacts"]');
      expect(ui.panelState.workspace?.type).toBe('contacts');
      expect(ui.panelState.areaMapSession).toBeUndefined();
    } finally {clean();}
  });

  it('opens the actual Millennium map with fixed ground and three body heights',()=>{
    const {ui,click,query,clean}=setup(false,false,pack=>{
      // Only waive world entry cost in this isolated fixture. Keep the shipped map and connections.
      pack.inits.find(init=>init.id==='base:init:millennium')!.purchaseCost=[];
    },'base:init:millennium');
    try {
      click('[data-area-map-open]');
      const svg=query('[data-area-map-viewport]');
      const lab=query('[data-area-map-node="millennium_lab"]');
      expect(lab.getAttribute('transform')).toContain('translate(0 -96)');
      expect(query('[data-area-map-node="millennium_server"]').getAttribute('transform')).toContain('translate(480 84)');
      expect(query('[data-area-map-node="millennium_canteen"]').getAttribute('transform')).toBe('translate(240 0)');
      expect(svg.querySelectorAll('[data-map-layer="ground"] line')).toHaveLength(2);
      expect(svg.querySelectorAll('[data-map-layer="heights"] ellipse')).toHaveLength(2);
      expect(svg.querySelector('[data-map-grid]')).toBeTruthy();
      ui.areaMaps.refresh(true);ui.flushUIUpdates();
      expect(query('[data-area-map-node="millennium_lab"]')).toBe(lab);
    } finally {clean();}
  });

  it.each([false,true])('renders Schale office artwork after refresh (old pack: %s)',old=>{
    const {ui,query,click,clean}=setup(false,false,pack=>{
      const map=pack.areaMaps!.find(m=>m.id==='base:area-map:schale_office')!;
      if(old)for(const node of map.nodes)delete node.appearance;
      else expect(map.nodes.find(n=>n.id==='schale_main')?.appearance?.art).toEqual({kind:'picture',picId:'base:map-node(pic):home'});
    });
    try {
      click('[data-area-map-open="'+main+'"]');
      ui.areaMaps.refresh(true);ui.flushUIUpdates();
      for(const [id,symbol] of Object.entries({schale_main:'home',schale_library:'book',schale_rooftop:'flag'})){
        const node=query('[data-area-map-node="'+id+'"]');
        expect(ui.panelState.areaMapSession!.view.nodes.find(n=>n.id===id)?.appearance.art).toEqual(old?undefined:{kind:'picture',picId:'base:map-node(pic):'+symbol});
        expect(!!node.querySelector('ellipse.area-map-node__shadow')).toBe(!old);
        expect(!!node.querySelector('circle.area-map-node__point')).toBe(old);
      }
    } finally {clean();}
  });

  it('selects a multiple-function node without executing and travels by the selected second key',()=>{
    const {game,ui,host,click,query,clean}=setup(false,false,pack=>{
      const map=pack.areaMaps!.find(m=>m.id==='base:area-map:schale_office')!;
      map.nodes.push({id:'junction',position:{x:22,y:22},name:'Junction',functionalities:[
        {id:'first',kind:'attemptAreaTravel',areaId:library,condition:and(cond('resource','base:resource:credit','>=',10000000))},
        {id:'second',kind:'attemptAreaTravel',areaId:rooftop},{id:'map',kind:'openMap',mapId:map.id}]});
    });
    try{
      click('[data-area-map-open="'+main+'"]');
      query('[data-area-map-node="junction"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
      expect(ui.panelState.areaMapSession?.selectedNodeId).toBe('junction');
      expect(game.getView().currentAreaId).toBe(main);
      const first=query<HTMLButtonElement>('[data-area-map-function="0"]'),second=query<HTMLButtonElement>('[data-area-map-function="1"]');
      expect(first.disabled).toBe(true);expect(second.disabled).toBe(false);
      expect(query('[data-area-map-function="2"]')).toBeTruthy();
      expect(second.hasAttribute('data-area-map-target')).toBe(false);
      second.click();
      expect(game.getView().currentAreaId).toBe(rooftop);
    }finally{clean();}
  });

  it('does not publish a hidden prerequisite through a known map node or its HTML',()=>{
    const {ui,query,click,clean}=setup(false,false,pack=>{
      const map=pack.areaMaps!.find(m=>m.id==='base:area-map:schale_office')!;
      const hidden=pack.areas.find(a=>a.id===library)!;
      hidden.name='私密书库名称';
      hidden.reveal={...hidden.reveal,existence:{mode:'explicit'},name:{mode:'explicit'}};
      map.nodes.push({id:'junction',position:{x:20,y:20},name:'站台',functionalities:[
        {id:'private-destination',kind:'attemptAreaTravel',areaId:library},
        {id:'private-condition',kind:'attemptAreaTravel',areaId:rooftop,condition:and(cond('area',library,'==',1))},
      ]});
    });
    try {
      click('[data-area-map-open="'+main+'"]');
      query('[data-area-map-node="junction"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
      const node=ui.panelState.areaMapSession!.view.nodes.find(n=>n.id==='junction')!;
      expect(node.functionCount).toBe(1);expect(node.ready).toBe(false);
      expect(node.functionalities[0]).toMatchObject({ready:false,reason:'Unavailable'});
      expect(node.functionalities[0].conditions).toBeUndefined();
      const detail=query('[data-area-map-detail]').outerHTML+query('[data-area-map-actions]').outerHTML;
      for(const forbidden of [library,'私密书库名称','private-destination','private-condition'])expect(detail).not.toContain(forbidden);
      expect(query<HTMLButtonElement>('[data-area-map-function="0"]').disabled).toBe(true);
    } finally {clean();}
  });

  it('investigates an undisclosed local node without navigating, transporting or resetting the map',()=>{
    const {game,ui,query,click,clean}=setup(false,false,pack=>{
      const map=pack.areaMaps!.find(m=>m.id==='base:area-map:schale_office')!;
      map.nodes.push({id:'discovery-info',name:'接待处',position:{x:22,y:22},functionalities:[
        {id:'search',kind:'investigate',label:'查看告示',discovery:{selectors:[{kind:'node',nodeId:'discovery-secret'}]}}
      ]},{id:'discovery-secret',name:'资料节点',position:{x:42,y:42},reveal:{existence:{mode:'explicit'}}});
    });
    try{
      click('[data-area-map-open="'+main+'"]');
      const svg=query('[data-area-map-viewport]');
      const session=ui.panelState.areaMapSession!;
      expect(svg.querySelector('[data-area-map-node="discovery-secret"]')).toBeNull();
      const point=svg.querySelector('[data-area-map-node="discovery-info"]')!;
      point.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      const old=query<HTMLButtonElement>('[data-area-map-action="investigate"]');
      expect(old.disabled).toBe(false);
      expect(old.outerHTML).not.toContain('discovery-secret');
      session.viewports.set(session.currentMapId,{scale:1.5,x:42,y:43});
      ui.areaMaps.refresh(true);ui.flushUIUpdates();
      click('[data-area-map-action="investigate"]');
      expect(ui.panelState.areaMapSession).toBe(session);
      expect(query('[data-area-map-viewport]')).toBe(svg);
      expect(svg.querySelector('[data-area-map-node="discovery-secret"]')).toBeTruthy();
      expect(svg.querySelector('[data-area-map-node="discovery-info"]')).toBe(point);
      expect(session.selectedNodeId).toBe('discovery-info');
      expect(session.viewports.get(session.currentMapId)).toEqual({scale:1.5,x:42,y:43});
      expect(game.getView().currentAreaId).toBe(main);
      const completed=query<HTMLButtonElement>('[data-area-map-action="investigate"]');
      expect(completed.disabled).toBe(true); expect(completed.textContent).toContain('已调查');
      old.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      expect(game.getView().currentAreaId).toBe(main);
    }finally{clean();}
  });

  it('keeps map observations out of command delivery during production',async()=>{
    const {game,ui,query,click,clean}=setup();
    try {
      click('[data-area-map-open="'+main+'"]');
      const viewport=query('[data-area-map-viewport]');
      const session=ui.panelState.areaMapSession!;
      const result=game.tick();
      expect(result).toMatchObject({status:'committed',notificationWarnings:[]});
      await Promise.resolve();
      ui.flushUIUpdates();
      expect(ui.panelState.areaMapSession).toBe(session);
      expect(query('[data-area-map-viewport]')).toBe(viewport);
    } finally { clean(); }
  });

  it('retains the actual SVG and source region while browsing map targets; returns to the real facility',()=>{
    const {game,host,ui,route,query,click,page,clean}=setup(true);
    try{
      page('chat');
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      click('[data-area-map-open="'+main+'"]');
      const root=query('[data-next-area-map-page]'),session=ui.panelState.areaMapSession!;
      const viewport=root.querySelector<SVGSVGElement>('[data-area-map-viewport]')!;
      const local=query('[data-next-map-current]');
      expect(local.dataset.nextMapCurrent).toBe(main);
      const choose=(id:string)=>root.querySelector('[data-area-map-node="'+id+'"]')!.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      choose('schale_library');
      expect(session.selectedNodeId).toBe('schale_library');
      expect(query<HTMLButtonElement>('[data-area-map-actions] [data-area-map-action="travel"]').disabled).toBe(true);
      expect(game.getView().currentAreaId).toBe(main);
      choose('schale_rooftop');
      expect(session.selectedNodeId).toBe('schale_rooftop');
      expect(query<HTMLButtonElement>('[data-area-map-actions] [data-area-map-action="travel"]').dataset.areaMapTravelNode).toBe('schale_rooftop');
      expect(query('[data-next-map-current]')).toBe(local);
      const book=game.areaMap.getCollectedMapEntries().findIndex(entry=>entry.available);
      expect(book).toBeGreaterThanOrEqual(0);
      ui.areaMaps.openCollected(book); // duplicate opening cannot replace the live session.
      expect(ui.panelState.areaMapSession).toBe(session);
      session.viewports.set(session.currentMapId,{scale:1.5,x:123,y:456});
      ui.areaMaps.refresh(true);ui.flushUIUpdates();
      expect(root.querySelector('[data-area-map-viewport]')).toBe(viewport);
      expect(root.querySelector('[data-area-map-world]')?.getAttribute('transform')).toBe('translate(123 456) scale(1.5)');
      expect(query('[data-next-map-current]')).toBe(local);
      click('[data-area-map-action="close"]');
      expect(ui.panelState.areaMapSession).toBeUndefined();
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      page('area');
      expect(viewport.isConnected).toBe(false);
      click('[data-area-map-open="'+main+'"]');
      const reopened=ui.panelState.areaMapSession!;
      expect(reopened).not.toBe(session);
      expect(reopened.selectedNodeId).toBeNull();
      expect(reopened.viewports.get(reopened.currentMapId)).not.toEqual({scale:1.5,x:123,y:456});
      click('[data-next-map-spot="'+printer+'"]');
      expect(ui.panelState.areaMapSession).toBeUndefined();
      expect(route()).toEqual({kind:'area',areaId:main});
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      page('area');
      click('[data-next-spot-back]');page('chat');
      ui.areaMaps.openCollected(book);
      expect(query('[data-next-area-map-page]')).not.toBeNull();
      click('[data-area-map-action="close"]');page('chat');
    }finally{clean();}
  });
  it('uses actual authored demo cross-map portals and respects explicit map collection admission',async()=>{
    const {loadAreaMapDemoPack}=await import('../../../src/ui/development/area-map-demo-pack');
    const {datapack}=await loadAreaMapDemoPack();
    const portal=datapack.areaMaps!.find(m=>m.id==='area-map-demo:area-map:a')!.nodes.find(n=>n.id==='portal')!;
    portal.appearance={art:{kind:'picture',picId:'base:map-node(pic):school'},size:40,shadow:{width:52,height:14,offsetX:-3,offsetY:17,color:'#22334455'},ring:{style:'dashed',gap:6,width:2}};
    const game=new GameInstance();game.init([datapack]);
    game.inits.startNewGame('area-map-demo:init:demo');game.storyService.resetPlayback();
    const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host);
    try{
      ui.mount();ui.commands.stop();ui.render();
      const origin='area-map-demo:area:a';
      ui.areaMaps.open(origin);
      const root=host.querySelector('[data-next-area-map-page]')!,view=root.querySelector('[data-area-map-viewport]')!;
      const s=ui.panelState.areaMapSession!,first=s.currentMapId;
      expect(first).toBe('area-map-demo:area-map:a');
      const art=root.querySelector('[data-area-map-node="portal"]')!;
      expect(art.querySelector('ellipse')?.getAttribute('cx')).toBe('-3');
      expect(art.querySelector('.area-map-node__ring')?.getAttribute('width')).toBe('54');
      expect(art.querySelector('[data-map-main-host]')).toBeTruthy();
      const choose=(id:string)=>root.querySelector('[data-area-map-node="'+id+'"]')!.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      const click=(selector:string)=>root.querySelector<HTMLButtonElement>(selector)!.click();
      choose('note');
      expect(root.querySelector('[data-next-map-target]')).toBeNull();
      expect(root.querySelector('[data-area-map-actions] [data-area-map-action="travel"]')).toBeNull();
      choose('portal');
      expect(s.currentMapId).toBe('area-map-demo:area-map:b');
      expect(root.querySelector('[data-area-map-node="portal"]')?.getAttribute('data-area-map-id')).toBe(s.currentMapId);
      expect(root.querySelector('[data-area-map-node="portal"]')?.getAttribute('data-area-map-revision')).toBe(String(s.revision));
      // The formal map command refuses an explicit-collection source before
      // the author-defined reward grants it, even though its portal is visible.
      choose('portal');
      expect(s.currentMapId).toBe('area-map-demo:area-map:b');
      expect(s.feedback?.nodeId).toBe('portal');
      expect(s.feedback?.text).toBeTruthy();
      expect(game.getView().currentAreaId).toBe(origin);
      expect(root.querySelector('[data-next-map-current]')?.getAttribute('data-next-map-current')).toBe(origin);
      click('[data-area-map-action="back"]');
      expect(s.currentMapId).toBe(first);
      expect(root.querySelector('[data-area-map-viewport]')).toBe(view);
      click('[data-area-map-action="close"]');
      expect(ui.panelState.areaMapSession).toBeUndefined();
    }finally{ui.destroy();game.dispose();host.remove();}
  });
  it('keeps Play while switching enhancement, purchases once using the same formal quote and returns from manager/global selector',()=>{
    const {game,ui,host,route,query,click,page,clean}=setup();
    const id='base:enhancement:credit_system',resource='base:resource:credit';
    try{
      const root=page('chat'),flow=query('.chat-stream'),right=query<HTMLElement>('[data-next-area-right-scroll]');
      const receipt=game.getEnhancementPurchaseQuote(id)!;
      expect(receipt.payable).toBe(false);
      expect(receipt.accounts[0].debit).toMatchObject({units:'200000000',scale:6});
      right.scrollTop=57;
      click('[data-next-area-right-tab="enh"]');
      expect(page('chat')).toBe(root);
      expect(query('.chat-stream')).toBe(flow);
      expect(query('[data-next-area-right-scroll]')).toBe(right);
      const row=query('[data-next-enhancement-row="'+id+'"]');
      const purchase=query<HTMLButtonElement>('[data-purchase-enh="'+id+'"]');
      expect(purchase.closest('article')).toBe(row);
      expect(row.querySelector('[data-next-enhancement-open]')?.contains(purchase)).toBe(false);
      expect(host.querySelector('[data-next-enhancement-detail="'+id+'"]')).toBeNull();
      row.click();
      expect(route()).toEqual({kind:'area',areaId:main});
      expect(page('area')).toBe(root);
      expect(query('[data-next-enhancement-row="'+id+'"]')).toBe(row);
      expect(row.querySelector('[data-next-enhancement-open]')?.getAttribute('aria-pressed')).toBe('true');
      expect(row.querySelector('[data-next-enhancement-detail]')).toBeNull();
      expect(query('[data-next-area-center] [data-next-enhancement-detail="'+id+'"]')).toBeTruthy();
      expect(query('[data-next-image-part="enhancement-detail:'+id+'"]')).toBeTruthy();
      expect(purchase.disabled).toBe(true);
      expect(query('.next-area-enhancement-detail').textContent).toContain('余额不足');
      expect(query('.next-area-enhancement-detail').textContent).toContain('还差');
      expect(query('.next-area-enhancement-detail').textContent).toContain('×1.5');
      expect(query('.next-area-enhancement-detail').textContent).not.toContain('无效果');
      const consumed=game.statsService.getSnapshot().global.consumed[resource]??0;
      game.mutations.changeResource(resource,200,'adjustment');
      ui.refreshLight();
      expect(query('[data-next-area-right] [data-purchase-enh="'+id+'"]')).toBe(purchase);
      expect(purchase.disabled).toBe(false);
      expect(game.getEnhancementPurchaseQuote(id)?.payable).toBe(true);
      const spy=vi.spyOn(game.enhancements,'purchaseEnhancement');
      purchase.click();purchase.click();
      expect(spy).toHaveBeenCalledTimes(1);spy.mockRestore();
      expect(game.state.unlockedEnhancements).toContain(id);
      expect(game.statsService.getSnapshot().global.consumed[resource]-consumed).toBe(200);
      expect(ui.panelState.nextAreaEnhancementId).toBe(id);
      expect(host.querySelector('[data-purchase-enh="'+id+'"]')).toBeNull();
      expect(query('[data-next-enhancement-detail="'+id+'"]').textContent).toContain('已获得');
      click('[data-open-enh-manager]');
      expect(ui.modal.isOpen()).toBe(true);
      expect(document.querySelector('.app-modal')?.textContent).toContain('财政系统升级');
      document.querySelector<HTMLButtonElement>('.app-modal .modal-close')!.click();
      expect(page('area')).toBe(root);
      right.scrollTop=32;
      click('[data-next-area-right-tab="spot"]');
      expect(query('[data-next-area-right-scroll]').scrollTop).toBe(57);
      expect(ui.panelState.nextAreaEnhancementId).toBe(id);
      expect(query('[data-next-area-center] [data-next-enhancement-detail]')).toBeTruthy();
      expect(query('[data-next-area-back]').getAttribute('aria-label')).toBe('回聊天');
      click('[data-next-area-back]');
      expect(page('chat')).toBe(root);
      expect(ui.panelState.nextAreaEnhancementId).toBeUndefined();
      click('[data-area-workspace-open]');
      const gallery=query<HTMLButtonElement>('.next-area-spot-gallery [data-next-spot-focus="'+printer+'"]');
      const illustration=gallery.querySelector('[data-next-image-part="spot-gallery:'+printer+'"]');
      expect(illustration).not.toBeNull();
      const balance=game.getView().resources[resource];
      gallery.closest<HTMLElement>('article')!.click();
      expect(game.getView().resources[resource]).toBe(balance);
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(query('.next-area-spot-detail').textContent).toContain('成长与费用');
      expect(query('.next-area-spot-detail').querySelector('[data-tooltip]')).toBeNull();
      click('[data-next-area-right-tab="enh"]');
      expect(query('[data-next-area-right-scroll]').scrollTop).toBe(32);
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(route()).toEqual({kind:'area',areaId:main});
      click('[data-open-global-enh-select]');
      expect(ui.gamePageRenderer).toBe('next');
      expect(query('[data-next-selector-page] [data-global-enh-select]')).toBeTruthy();
      expect(ui.selectorPage.currentKind).toBe('global-enh');
      click('[data-selector-level-back]');
      expect(page('area')).not.toBeNull();
      expect(ui.panelState.rightTab).toBe('enh');
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(query('.next-area-spot-detail').dataset.nextDetailId).toBe(printer);
      click('[data-next-spot-back]');
      expect(query('.next-area-spot-gallery [data-next-spot-focus="'+printer+'"]')).not.toBeNull();
      const again=query('[data-next-enhancement-row="'+id+'"]');
      again.click();
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      expect(ui.panelState.nextAreaEnhancementId).toBe(id);
      expect(query('[data-next-area-back]').getAttribute('aria-label')).toBe('返回区域');
      expect(query('[data-next-enhancement-row="'+id+'"]')).toBe(again);
      click('[data-next-area-back]');
      expect(query('.next-area-spot-gallery')).toBeTruthy();
    }finally{clean();}
  });
});
it('AreaHero quick requests use actual attachment, current quotes and commands, and never change the focus',()=>{
  const enhancement='base:enhancement:training_program',hidden='base:enhancement:combat_drone',credit='base:resource:credit';
  const {game,ui,host,query,click,route,page,clean}=setup(false,false,pack=>{
    pack.enhancements.find(row=>row.id===enhancement)!.attachment={kind:'spot',spotId:printer};
    const unrevealed=pack.enhancements.find(row=>row.id===hidden)!;
    unrevealed.attachment={kind:'spot',spotId:printer};
    unrevealed.revealTriggers=[{reveal:'existence',condition:and(cond('resource',credit,'>=',50_000))}];
  });
  try {
    const ledger='[data-next-area-right] [data-ui-key="spot:'+printer+'"]';
    const gallery='[data-next-area-center] [data-ui-key="gallery:'+printer+'"]';
    const price=' [data-upgrade="'+printer+'"]',request=' [data-purchase-enh="'+enhancement+'"]';
    const level=game.state.spotLevels[printer],spent=game.statsService.getSnapshot().global.consumed[credit]??0;
    game.mutations.changeResource(credit,600,'adjustment');ui.refreshLight();
    // Actual inner command from the flow does not accidentally focus the card.
    click(ledger+price);
    expect(game.state.spotLevels[printer]).toBe(level+1);
    expect(route()).toEqual({kind:'game'});
    expect(ui.panelState.nextAreaSpotId).toBeUndefined();
    click('[data-area-workspace-open]');
    expect(query(gallery+request).textContent).toContain('训练计划');
    expect(query(gallery+request).textContent).toContain('120');
    expect(host.querySelector(gallery+' [data-purchase-enh="'+hidden+'"]')).toBeNull();
    expect(host.querySelector(gallery+' [data-purchase-enh="base:enhancement:credit_system"]')).toBeNull();
    expect(query(gallery+price).closest('button')?.querySelector('button')).toBeNull();
    const shell=page('area'),buy=query<HTMLButtonElement>(gallery+request);
    const purchase=vi.spyOn(game.enhancements,'purchaseEnhancement');
    click(gallery+price);
    expect(game.state.spotLevels[printer]).toBe(level+2);
    expect(ui.panelState.nextAreaSpotId).toBeUndefined();
    expect(page('area')).toBe(shell);
    query<HTMLButtonElement>(gallery+request).click();
    expect(purchase).toHaveBeenCalledTimes(1);
    expect(game.state.unlockedEnhancements).toContain(enhancement);
    expect(game.statsService.getSnapshot().global.consumed[credit]-spent).toBe(100+200+120);
    expect(host.querySelector(gallery+request)).toBeNull();
    buy.click();
    expect(purchase).toHaveBeenCalledTimes(1);
    expect(ui.panelState.nextAreaSpotId).toBeUndefined();
    click(ledger+' [data-next-spot-focus]');
    expect(query('[data-next-area-back]').getAttribute('aria-label')).toBe('返回区域');
    click('[data-next-area-back]');
    expect(query(gallery)).toBeTruthy();
  } finally {vi.restoreAllMocks();clean();}
});
describe('workspace navigation veto',()=>{
  it.each(['contacts','story','map-entry','character','select-contact'] as const)(
    'preserves the accepted workspace, controls and command counts when %s is refused', target=>{
      const {game,ui,host,route,clean,click}=setup(false,target==='map-entry');
      try{
        if(target==='map-entry'){
          ui.commands.unlockSpot(GAMEPLAY_B_MAP_SPOT_ID);ui.render();
          click('[data-next-spot-focus="'+GAMEPLAY_B_MAP_SPOT_ID+'"]');
        }
        const sourceRoot=host.firstElementChild;
        const state=ui.panelState;
        const before={
          route:route(),workspace:state.workspace,tabs:[state.leftTab,state.centerTab,state.rightTab],
          selected:state.selectedVariantId,owner:state.conversationVariantId,gate:state.storyGate,
          navigation:state.workspaceNavigation
        };
        const activate=vi.spyOn(game.storyService,'activateOwner');
        const veto=vi.spyOn(ui.editor.workbench,'leaveForNavigation').mockReturnValue(false);
        if(target==='contacts')ui.openContactsWorkspace(undefined,false);
        if(target==='story')ui.openStoryWorkspace();
        if(target==='map-entry')click(`[data-map-entry-open="${RUINS_TRIP_ID}"]`);
        if(target==='character')ui.openCharacterWorkspace("base:variant:hoshino");
        if(target==='select-contact')ui.selectContactsVariant("base:variant:hoshino");
        expect(veto).toHaveBeenCalledTimes(1);
        expect({
          route:route(),workspace:state.workspace,tabs:[state.leftTab,state.centerTab,state.rightTab],
          selected:state.selectedVariantId,owner:state.conversationVariantId,gate:state.storyGate,
          navigation:state.workspaceNavigation
        }).toEqual(before);
        expect(activate).not.toHaveBeenCalled();
        expect(host.firstElementChild).toBe(sourceRoot);
      }finally{vi.restoreAllMocks();clean();}
    });
});

it('refuses replacement and preserves completed replay and unstarted map command',()=>{
  const {ui,game,route,clean}=setup(false,true);
  try{
    ui.commands.unlockSpot(GAMEPLAY_B_MAP_SPOT_ID);
    ui.openContactsWorkspace("base:variant:hoshino",false);ui.render();
    const source=ui.panelState.workspace;
    const history=ui.panelState.workspaceNavigation;
    const replay={entryId:'probe',owner:null,replayId:'completed-probe',completed:true,entries:[],chatTexts:[]};
    ui.panelState.storyReplay=replay;
    const cancel=vi.spyOn(game.storyService,'cancelReplayStory');
    const lazy=vi.spyOn(game,'startFieldTrip');
    const veto=vi.spyOn(ui.editor.workbench,'leaveForNavigation').mockReturnValue(false);
    expect(ui.openContactsWorkspace(null)).toBeUndefined();
    expect(ui.gameplayPage.enterMapEntry({spotId:GAMEPLAY_B_MAP_SPOT_ID,functionalityId:RUINS_TRIP_ENTRY,mapId:RUINS_TRIP_ID})).toBe(false);
    expect(ui.replaceWorkspaceRoute({kind:'game'})).toBe(false);
    expect(ui.panelState.workspace).toBe(source);
    expect(ui.panelState.workspaceNavigation).toBe(history);
    expect(ui.panelState.storyReplay).toBe(replay);
    expect(cancel).not.toHaveBeenCalled();
    expect(lazy).not.toHaveBeenCalled();
    veto.mockRestore();
    expect(ui.openContactsWorkspace(null,false)).toBeDefined();
    expect(route().kind).toBe('contacts');
  }finally{vi.restoreAllMocks();clean();}
});

it('refuses departure during real NEO author composition and preserves rejected field input until corrected',async()=>{
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const storage={load:async()=>null,save:async()=>{},clear:async()=>{},loadWorkingCopies:async()=>[],saveWorkingCopy:async()=>{}};
  const host=document.body.appendChild(document.createElement('main'));
  let ui:UIController|undefined;
  try{
    await library.restore(storage);await game.workingCopies.restore(storage);game.applyEnabledPacks();
    const base=game.getRunningPackId('base')!;
    const edit=library.createEditingPack(base,undefined,'departure-author').pack.id;
    const plan=library.configuration();
    const configured=game.applyPackConfiguration({...plan,enabledIds:plan.enabledIds.map(id=>id===base?edit:id)});
    expect(configured.ok,configured.message).toBe(true);await configured.persistence;
    await game.openPackWorkingCopy(edit);
    const controller=ui=new UIController(game,host,undefined,configuration);
    controller.enterInit('base:init:schale_office');controller.mount();controller.commands.stop();controller.render();
    const story=[...game.registry.stories.values()].find(row=>row.nodes.some(node=>node.type==='click'&&node.interaction.kind==='button'))!;
    const buttonNode=story.nodes.find(node=>node.type==='click'&&node.interaction.kind==='button')!;
    await vi.waitFor(()=>{controller.flushUIUpdates();expect(controller.editor.storyEditor.openFromExplorer({kind:'story',id:story.id},`pack:${edit}`)).toBe(true);});
    controller.flushUIUpdates();
    host.querySelector<HTMLElement>(`[data-neo-node="${buttonNode.id}"]`)!.click();controller.flushUIUpdates();
    const field=await vi.waitFor(()=>{controller.flushUIUpdates();const input=host.querySelector<HTMLInputElement>('[data-neo-field="body"]');expect(input?.readOnly).toBe(false);return input!;});
    const copy=game.workingCopies.get(edit)!;
    field.focus();field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(game.workingCopies.get(edit)).toBe(copy);
    field.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    const doc=controller.editor.browseInstances.active;
    const source=controller.panelState.workspaceNavigation;
    const oldRoot=host.firstElementChild;
    const leave=vi.spyOn(controller.editor.storyEditor,'commitWorkbenchLeave');
    expect(controller.openContactsWorkspace(null,false)).toBeUndefined();
    expect(controller.editor.browseInstances.active).toBe(doc);
    expect(controller.panelState.workspaceNavigation).toBe(source);
    expect(host.firstElementChild).toBe(oldRoot);
    expect(field.value).toBe('');
    expect(game.workingCopies.get(edit)).toBe(copy);
    expect(leave).not.toHaveBeenCalled();
    field.value='修正后的按钮';
    field.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:field.value}));
    controller.flushUIUpdates();
    expect(game.workingCopies.get(edit)!.revision).toBe(copy.revision+1);
    expect(game.registry.stories.get(story.id)?.nodes.find(node=>node.id===buttonNode.id)).toEqual(buttonNode);
    expect(controller.openContactsWorkspace(null,false)).toBeDefined();
    expect(leave).not.toHaveBeenCalled();
    controller.render();
    expect(leave).toHaveBeenCalledOnce();
  }finally{vi.restoreAllMocks();ui?.destroy();game.dispose();host.remove();}
});

it.each(['prepare','bind'] as const)('restores the editor and leaves its document usable after target %s fails',failure=>{
  localStorage.removeItem('arona-clicker.workbench-descriptions');
  const {ui,host,clean}=setup();
  const registry=gamePageRenderers as Partial<Record<GamePageKey,NextGamePage>>;
  const original=registry['service:inventory']!;
  try{
    ui.editor.openStoryEditor(true);
    const draft=newStory(ui.editor.storyEditor.state,'probe');
    const source=ui.editor.browseInstances.active;
    expect(source?.providerKey).toBe('story');
    const navigation=ui.panelState.workspaceNavigation;
    const documentState=ui.editor.storyEditor.state;
    const leave=vi.spyOn(ui.editor.storyEditor,'commitWorkbenchLeave');
    const partial=vi.fn();
    registry['service:inventory']={...original,
      render:(...args)=>{if(failure==='prepare')throw Error('injected target preparation');return original.render(...args);},
      bind:(_root,_ports,own)=>{own(partial);throw Error('injected target binding');},
    };
    expect(ui.navigateToService('inventory')).toBe(true);
    expect(leave).not.toHaveBeenCalled();
    ui.render();
    expect(ui.editor.workbench.isOpen).toBe(true);
    expect(ui.editor.browseInstances.active?.id).toBe(source?.id);
    expect(ui.panelState.workspaceNavigation).toEqual(navigation);
    expect(ui.editor.storyEditor.state.drafts).toEqual(documentState.drafts);
    expect(ui.editor.storyEditor.state.drafts).toContain(draft);
    expect(host.querySelector('[data-editor-workspace]')).not.toBeNull();
    expect(leave).not.toHaveBeenCalled();
    if(failure==='bind')expect(partial).toHaveBeenCalledOnce();
    registry['service:inventory']=original;
    expect(ui.navigateToService('inventory')).toBe(true);
    ui.render();
    expect(ui.editor.workbench.isOpen).toBe(false);
    expect(leave).toHaveBeenCalledOnce();
    expect(host.querySelector('[data-game-page-key="service:inventory"]')).not.toBeNull();
  }finally{
    registry['service:inventory']=original;
    vi.restoreAllMocks();clean();
  }
});

it('keeps an Area map observation and original camera on candidate failure, closes exactly once on retry',()=>{
  const {ui,game,query,click,clean}=setup();
  const registry=gamePageRenderers as Partial<Record<GamePageKey,NextGamePage>>;
  const original=registry['service:inventory']!;
  try{
    click('[data-area-map-open="'+main+'"]');
    const source=ui.panelState.areaMapSession!,map=query('[data-next-area-map-page]'),token=ui.getCurrentSurfaceToken();
    const close=vi.spyOn(game,'closeAreaMapSession');
    registry['service:inventory']={...original,render:()=>{throw Error('controlled preparation error');}};
    ui.enterWorkspaceRoute({kind:'service',page:'inventory'});ui.render();
    expect(ui.panelState.areaMapSession).toBe(source);
    expect(query('[data-next-area-map-page]')).toBe(map);
    expect(ui.isSurfaceCurrent(token)).toBe(true);
    expect(close).not.toHaveBeenCalled();
    registry['service:inventory']=original;
    ui.enterWorkspaceRoute({kind:'service',page:'inventory'});ui.render();
    expect(ui.panelState.areaMapSession).toBeUndefined();
    expect(close).toHaveBeenCalledOnce();
  }finally{registry['service:inventory']=original;vi.restoreAllMocks();clean();}
});

it('drops target-specific notification when a native candidate is superseded before capture',()=>{
  const {ui,game,host,query,click,clean}=setup();
  try{
    const scope=(ui as unknown as {pageHost:{scope:{motion:NextPlayMotion;origin?:{x:number;y:number;expiresAt:number;kind:'scene';mode:'contacts';focusId:string}}}}).pageHost.scope;
    let late:(()=>void)|undefined,valid:(()=>boolean)|undefined;
    vi.spyOn(scope.motion,'runWave').mockImplementation((_origin,write,owns)=>{late=write;valid=owns;return true;});
    const activation=vi.spyOn(game.storyService,'activateOwner');
    scope.origin={x:70,y:120,expiresAt:Date.now()+1000,kind:'scene',mode:'contacts',focusId:''};
    click('[data-workspace-navigation="contacts"]');
    expect(late).toBeDefined();
    expect(activation).not.toHaveBeenCalled();
    ui.navigateToService('records');ui.render();
    expect(query('[data-game-page="records"]')).toBeTruthy();
    expect(activation).not.toHaveBeenCalled();
    expect(valid?.()).toBe(false);
    late!();
    expect(host.querySelector('[data-game-page="records"]')).not.toBeNull();
    expect(activation).not.toHaveBeenCalled();
  }finally{vi.restoreAllMocks();clean();}
});

it('direct unmounted B then C restores A history and only publishes the latest notification',()=>{
 const {game,ui,route,clean}=setup();
 try{
  game.mutations.acquireCharacter("base:variant:hoshino",'gacha');game.mutations.acquireCharacter("base:variant:shiroko",'gacha');
  const activation=vi.spyOn(game.storyService,'activateOwner');
  ui.openContactsWorkspace("base:variant:hoshino");
  ui.openContactsWorkspace("base:variant:shiroko");
  expect(activation).not.toHaveBeenCalled();
  ui.render();
  expect(route().kind).toBe('contacts');
  expect(ui.panelState.workspaceNavigation?.returnTo?.route).toEqual({kind:'game'});
  expect(activation).toHaveBeenCalledTimes(1);
  expect(activation).toHaveBeenCalledWith("base:variant:shiroko",undefined);
 }finally{vi.restoreAllMocks();clean();}
});

it.each(['prepare','bind'] as const)('cannot accept a selector after its %s fails',failure=>{
 const {ui,query,clean}=setup();
 try{
  const source=query('[data-next-area-page]'),token=ui.getCurrentSurfaceToken();
  const fail=failure==='prepare'
    ?vi.spyOn(ui.selectorPage,'prepareMount').mockImplementationOnce(()=>{throw Error('selector preparation failed');})
    :vi.spyOn(ui.selectorPage,'bindStage').mockImplementationOnce(()=>{throw Error('selector binding failed');});
  ui.renderInitSelect();
  expect(ui.mountedSelector).toBeUndefined();
  expect(query('[data-next-area-page]')).toBeTruthy();
  if(failure==='prepare'){expect(query('[data-next-area-page]')).toBe(source);expect(ui.isSurfaceCurrent(token)).toBe(true);}
  expect(ui.gamePageRenderer).toBe('next');
  fail.mockRestore();
  ui.renderInitSelect();
  expect(ui.mountedSelector?.currentKind).toBe('init');
 }finally{vi.restoreAllMocks();clean();}
});

it('a failed return from a temporary service keeps its source and can retry',()=>{
 const {ui,query,clean}=setup();
 const registry=gamePageRenderers as Partial<Record<GamePageKey,NextGamePage>>;
 const original=registry.game!;
 try{
  expect(ui.systemNavigation.openNextSystemService('inventory')).toBe(true);
  const source=query('[data-next-inventory-page]');
  registry.game={...original,render:()=>{throw Error('return projection failed');}};
  expect(ui.systemNavigation.returnFromNextSystemService()).toBe(true);
  expect(ui.committedWorkspaceRoute()).toEqual({kind:'service',page:'inventory'});
  expect(query('[data-next-inventory-page]')).toBe(source);
  registry.game=original;
  expect(ui.systemNavigation.returnFromNextSystemService()).toBe(true);
  expect(ui.committedWorkspaceRoute()).toEqual({kind:'game'});
  expect(query('[data-next-area-page]')).toBeTruthy();
 }finally{registry.game=original;clean();}
});


const spotOfferId='base:activestory:spot_offer_probe';
const areaOfferId='base:activestory:area_offer_probe';
const offerSpotId='base:spot:story_offer_probe';
function addAreaOffers(pack: typeof defaultDatapack) {
  pack.spots.push({id:offerSpotId,areaId:main,name:'故事值班亭',description:'在此接取故事',tags:[['office']],purchaseOptions:[],maxLevel:1,
    revealTriggers:[{reveal:'utility',condition:and(cond('resource','base:resource:credit','>=',50_000))}]});
  for(const [entryId,spotId,title] of [[spotOfferId,offerSpotId,'设施邀约'],[areaOfferId,undefined,'区域邀约']] as const) {
    const storyId=entryId.replace(':activestory:',':story:');
    pack.stories.push({id:storyId,name:title,startContext:{type:'area',areaId:main},nodes:[
      {id:'greeting',type:'talklet',content:{kind:'narration',text:title}},
      {id:'ack',type:'click',interaction:{kind:'button',text:'继续'}},
    ]});
    pack.activeStories.push({id:entryId,storyId,availableInits:['base:init:schale_office'],triggerCondition:and(),
      activation:{kind:'active',fallback:{kind:'fixed-area',areaId:main,...(spotId?{spotId}:{})}}});
  }
}

it('places an actual available fallback StoryEntry only at its revealed Spot, retaining ordinary Area offers and the same command',()=>{
  const {game,ui,host,query,click,route,clean}=setup(false,false,addAreaOffers);
  try {
    expect(game.state.areaStoryDeliveries?.some(delivery=>delivery.entryId===spotOfferId&&delivery.status==='pending')).toBe(true);
    expect(game.storyService.getAreaStoryDeliveries(main).some(offer=>offer.entryId===spotOfferId)).toBe(false);
    expect(ui.commands.acceptAreaStoryDelivery(spotOfferId,main)).toMatchObject({success:false,error:'AreaDeliveryUnavailable'});
    click('[data-area-workspace-open]');
    expect(host.querySelector('[data-area-story-entry="'+spotOfferId+'"]')).toBeNull();
    expect(query('[data-area-story-entry="'+areaOfferId+'"]').hasAttribute('data-area-story-spot')).toBe(false);
    game.mutations.changeResource('base:resource:credit',50_000);
    ui.refreshPanels(['left','center','right']);ui.render();
    expect(game.storyService.getAreaStoryDeliveries(main)).toEqual(expect.arrayContaining([expect.objectContaining({entryId:spotOfferId,spotId:offerSpotId})]));
    const card=query('.next-area-gallery-card[data-ui-key="gallery:'+offerSpotId+'"]');
    const galleryStory=query<HTMLButtonElement>('[data-area-story-entry="'+spotOfferId+'"]');
    expect(galleryStory.closest('.next-area-gallery-card')).toBe(card);
    expect(host.querySelectorAll('[data-area-story-entry="'+spotOfferId+'"]')).toHaveLength(1);
    click('.next-area-gallery-card[data-ui-key="gallery:'+offerSpotId+'"] [data-next-spot-focus]');
    const detailStory=query<HTMLButtonElement>('.next-area-spot-detail [data-area-story-entry="'+spotOfferId+'"]');
    expect(detailStory.dataset.areaStorySpot).toBe(offerSpotId);
    const accept=vi.spyOn(game.storyService,'acceptAreaStoryDelivery');
    galleryStory.click();
    expect(accept).not.toHaveBeenCalled();
    detailStory.click();
    ui.flushUIUpdates();
    expect(accept).toHaveBeenCalledTimes(1);expect(accept).toHaveBeenCalledWith(spotOfferId,main);
    expect(game.storyService.getCurrentStoryId(null)).toBe(spotOfferId);
    expect(route().kind).toBe('game');
    expect(host.querySelector('[data-send]')).not.toBeNull();
    detailStory.click();
    expect(accept).toHaveBeenCalledTimes(1);
  } finally {clean();}
});

it('rejects a fallback Spot that does not belong to its declared Area during actual content organization',()=>{
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  try {
    addAreaOffers(pack);
    const entry=pack.activeStories.find(row=>row.id===spotOfferId)!;
    entry.activation={kind:'active',fallback:{kind:'fixed-area',areaId:main,spotId:archive}};
    expect(()=>game.init([pack])).toThrow(/fallback\.spotId.*必须属于接取地区/);
  }finally{game.dispose();}
});


it('routes the HUD students to Next Contacts and omits duplicate Legacy tools',()=>{
  const {ui,host,click,route,clean}=setup();
  try{
    expect(host.querySelector('[data-next-legacy-tool]')).toBeNull();
    click('[data-next-hud-menu-toggle]');
    click('[data-next-hud-menu] [data-workspace-navigation="contacts"]');
    expect(route().kind).toBe('contacts');
    expect(ui.gamePageRenderer).toBe('next');
    expect(host.querySelector('[data-next-area-mode="contacts"]')).toBeTruthy();
    click('[data-contacts-workspace-leave]');
    click('[data-area-workspace-open]');
    expect(host.querySelector('.next-area-appearances')).toBeNull();
    click('[data-area-workspace-leave]');
    click('[data-next-area-right-tab="enh"]');
    expect(ui.gamePageRenderer).toBe('next');
    expect(ui.panelState.rightTab).toBe('enh');
  }finally{clean();}
});

it('only displays Area appearance choices if declared and usable, applying the actual selection',()=>{
  const {game,ui,host,click,query,clean}=setup(false,false,pack=>{
    const area=pack.areas.find(a=>a.id===main)!;
    area.presentation={default:{name:area.name,description:area.description},additions:[
      {id:'festive',label:'节日布置',override:{name:'节日办公室'}},
      {id:'locked',label:'隐藏布置',override:{name:'未解锁的秘密'},availableWhen:and(cond('resource','base:resource:credit','>=',1000000))}
    ]};
    pack.themeDesigns??=[];
    pack.themeDesigns.push({id:'base:themedesign:area_probe',name:'薄荷场景',entityKey:'area:'+main,theme:{tokens:{primary:'#17a890'}}});
  });
  try{
    click('[data-area-workspace-open]');
    expect(query('.next-area-appearances').textContent).toContain('节日布置');
    expect(query('.next-area-appearances').textContent).not.toContain('未解锁的秘密');
    expect(query('.next-area-appearances').querySelector('[data-entity-theme-select]')).toBeNull();
    const options=Array.from(host.querySelectorAll<HTMLButtonElement>('.next-area-appearances [data-entity-presentation-select]'));
    options.find(b=>b.textContent?.includes('节日布置'))!.click();
    ui.render();
    expect(game.state.entityPresentationSelections?.[`area:${main}`]).toBe('festive');
    expect(query('.next-area-mast-caption h2').textContent).toBe('节日办公室');
    expect(game.colorSystem.tryUnlockDesign('area:'+main,'base:themedesign:area_probe')).toBe('unlocked');
    ui.render();
    expect(query('.next-area-appearances').textContent).toContain('薄荷场景');
    const theme=Array.from(host.querySelectorAll<HTMLButtonElement>('.next-area-appearances [data-entity-theme-select]'));
    theme.find(b=>JSON.parse(b.dataset.entityThemeSelect!).slot===null)!.click();
    expect(game.state.entityThemeSlots?.['area:'+main]?.kind).not.toBe('design');
    expect(ui.gamePageRenderer).toBe('next');
  }finally{clean();}
});

it.each([false,true])('delivers a located owner StoryEntry into the real Next conversation (quick=%s)',(quick)=>{
  const owner="base:variant:mika";
  const {game,ui,host,click,query,route,clean}=setup(false,false,pack=>{
    addAreaOffers(pack);pack.activeStories.find(row=>row.id===areaOfferId)!.owner=owner;
  });
  try{
    expect(game.storyService.getAreaStoryDeliveries(main)).toContainEqual(expect.objectContaining({entryId:areaOfferId,owner}));
    expect(game.rosterSystem.isOwned(game.state,owner)).toBe(false);
    if(!quick)click('[data-area-workspace-open]');
    click((quick?'[data-area-story-quick-enter="':'[data-area-story-accept="')+areaOfferId+'"]');
    ui.flushUIUpdates();
    expect(game.storyService.getCurrentStoryId(owner)).toBe(areaOfferId);
    expect(route().kind).toBe('contacts');
    expect(ui.gamePageRenderer).toBe('next');
    expect(query('[data-next-contact-thread]').getAttribute('data-next-contact-thread')).toBe(owner);
    expect(query('[data-next-contact-thread] [data-send]')).toBeTruthy();
    expect(host.querySelector('[data-next-character-inspect="'+owner+'"]')).toBeNull();
    expect(host.querySelector('[data-select-variant="'+owner+'"]')).toBeNull();
  }finally{clean();}
});
