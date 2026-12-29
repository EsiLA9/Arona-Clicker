import {buildSelectorGraphView,resolveSelectorSelection,DEFAULT_SELECTOR_GRAPH_PORTAL} from '../../../src/ui/components/navigation/selector-graph';
import type {AreaMapDef} from '../../../src/data-services/contracts/area-map';
import {baseAtlasMaps} from '../../../src/arona-clicker/content/world/atlas-maps';
// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

const id = 'base:init:schale_office';
const purchase = '[data-init-purchase="' + id + '"]';
const view = '[data-init="' + id + '"]:not([data-init-confirm])';
const enter = '[data-init="' + id + '"][data-init-confirm]';

function lobby(run: (ui: UIController, game: ReturnType<typeof createAppRuntimeWithLibrary>['game']) => void) {
  const { game, configuration } = createAppRuntimeWithLibrary();
  loadDefaultDatapack(game);
  const root = document.body.appendChild(document.createElement('main'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const mute = vi.spyOn(console,'debug').mockImplementation(() => {});
  try {
    expect(game.state.activeInit).toBe('');
    ctrl.mount();
    run(ctrl, game);
  } finally {
    ctrl.destroy();
    game.dispose();
    root.remove();
    mute.mockRestore();
  }
}

function button(ui: UIController, selector: string) {
  const el = ui.root.querySelector<HTMLButtonElement>(selector);
  expect(el, selector).not.toBeNull();
  return el!;
}

it('makes the fresh lobby purchase actionable and enters only after the preview confirmation', () => lobby((ui, game) => {
  ui.selectorPage.select({kind:'init',entityId:id});
  button(ui, purchase).click();
  expect(game.state.unlockedInits).toContain(id);
  expect(game.state.activeInit).toBe('');
  button(ui, view).click();
  expect(ui.selectorPage.previewedInitId).toBe(id);
  expect(game.state.activeInit).toBe('');
  button(ui, '[data-selector-init-overview-back]').click();
  expect(ui.selectorPage.previewedInitId).toBeNull();
  button(ui, view).click();
  button(ui, enter).click();
  expect(game.state.activeInit).toBe(id);
}));

it('binds a replacement lobby to its new generation without granting detached or destroyed controls authority', () => lobby((ui, game) => {
  ui.selectorPage.select({kind:'init',entityId:id});
  const old = ui.getCurrentSurfaceToken();
  const stale = button(ui, purchase);
  ui.render();
  const now = ui.getCurrentSurfaceToken();
  expect(ui.isSurfaceCurrent(old)).toBe(false);
  expect(ui.isSurfaceCurrent(now)).toBe(true);
  expect(stale.isConnected).toBe(false);
  stale.click();
  expect(game.state.unlockedInits).not.toContain(id);
  button(ui, purchase).click();
  expect(game.state.unlockedInits).toContain(id);
  const prior = ui.getCurrentSurfaceToken();
  ui.destroy();
  expect(ui.isSurfaceCurrent(prior, false)).toBe(false);
}));

it('retains the real atlas while viewing a world line, and only confirms entry explicitly', () => lobby((ui, game) => {
  expect(ui.root.querySelector('[data-next-selector-page]')).not.toBeNull();
  expect(button(ui,'[data-selector-level-back]').disabled).toBe(true);
  ui.selectorPage.select({kind:'init',entityId:id});
  const graph=ui.root.querySelector('[data-selector-graph-viewport]');
  expect(graph).not.toBeNull();
  const toggle=button(ui,'[data-selector-workbench-toggle]');
  const icon=toggle.querySelector('svg');
  expect(icon).not.toBeNull();
  toggle.click();
  expect(toggle.getAttribute('aria-label')).toBe('展开详情');
  expect(ui.root.querySelector('[data-selector-workbench]')?.hasAttribute('hidden')).toBe(true);
  toggle.click();
  expect(toggle.getAttribute('aria-label')).toBe('收起详情');
  expect(toggle.querySelector('svg')).toBe(icon);
  button(ui,purchase).click();
  button(ui,view).click();
  expect(ui.root.querySelector('[data-next-selector-page]')?.getAttribute('data-next-selector-mode')).toBe('overview');
  expect(ui.root.querySelector('[data-next-selector-background]')?.getAttribute('data-next-selector-target')).toBe(id);
  expect(ui.root.querySelector('[data-selector-graph-viewport]')).toBe(graph);
  expect(game.state.activeInit).toBe('');
  button(ui,'[data-selector-level-back]').click();
  expect(ui.root.querySelector('[data-next-selector-page]')?.getAttribute('data-next-selector-mode')).toBe('atlas');
  expect(ui.root.querySelector('[data-selector-graph-viewport]')).toBe(graph);
  button(ui,view).click();
  button(ui,enter).click();
  expect(game.state.activeInit).toBe(id);
  expect(ui.root.querySelector('[data-next-selector-page]')).toBeNull();
}));


it('keeps selector kind, first paint and host identity aligned across actual selector mounts',()=>lobby((ui)=>{
  expect(ui.mountedSelector).toMatchObject({kind:'selector',source:'lobby',currentKind:'init'});
  const staleNode=ui.root.querySelector<SVGElement>('[data-init-select]')!;
  ui.renderGlobalEnhancementSelect();
  const identity=ui.mountedSelector!;
  expect(identity).toMatchObject({kind:'selector',source:'lobby',currentKind:'global-enh'});
  const enhancement=identity.selection!.entityId;
  expect(identity.selection).toMatchObject({kind:'global-enh',entityId:enhancement,nodeId:expect.any(String)});
  const display=ui.createNextGamePageContext().next!.input.display;
  expect(display).toMatchObject({mode:'selector',selectorKind:'global-enh',focusId:enhancement});
  expect(ui.root.querySelector('[data-next-selector-background]')?.getAttribute('data-next-selector-target')).toBe(enhancement);
  staleNode.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  expect(identity.selection).toMatchObject({kind:'global-enh',entityId:enhancement,nodeId:expect.any(String)});
  const shell=ui.root.querySelector<HTMLElement>('[data-next-selector-page]')!;
  shell.removeAttribute('data-next-selector-page');
  expect(ui.gamePageRenderer).toBe('next');
  shell.setAttribute('data-next-selector-page','');
  ui.renderGlobalEnhancementSelect();
  expect(ui.mountedSelector).toMatchObject({kind:'selector',selection:{kind:'global-enh',entityId:enhancement}});
  expect(ui.root.querySelectorAll('[data-next-game-hud]')).toHaveLength(1);
  expect(ui.root.querySelectorAll('[data-next-selector-background]')).toHaveLength(1);
}));

it('releases a partially bound selector and restores the previous Next selector',()=>lobby(ui=>{
  ui.selectorPage.select({kind:'init',entityId:id});
  const old=ui.root.querySelector('[data-next-selector-page]');
  const nativeBind=ui.selectorPage.bindStage.bind(ui.selectorPage);
  const bind=vi.spyOn(ui.selectorPage,'bindStage').mockImplementationOnce(()=>{
    nativeBind();throw Error('injected native selector bind failure');
  });
  try{
    ui.renderGlobalEnhancementSelect();
    expect(ui.mountedSelector).toMatchObject({kind:'selector',source:'lobby',currentKind:'init',selection:{kind:'init',entityId:id}});
    expect(ui.gamePageRenderer).toBe('next');
    expect(ui.root.querySelector('[data-next-selector-page]')).not.toBe(old);
    expect(ui.root.querySelectorAll('[data-next-game-hud]')).toHaveLength(1);
    button(ui,purchase).click();expect(button(ui,view)).toBeTruthy();
    ui.renderGlobalEnhancementSelect();
    expect(ui.mountedSelector?.currentKind).toBe('global-enh');
  }finally{bind.mockRestore();}
}));

it('filters graph grants by host, definition and landing and retains the last active source',async()=>{
  const {filterGraphTargets}=await import('../../../src/ui/components/navigation/selector-graph');
  const graph='base:graph:foundation',host='base:enhancement:foundation';
  const source={mountEntityId:host,nodeId:'init:base:init:millennium',instanceId:'one'};
  const second={...source,instanceId:'two'};
  const targets=(...rows:typeof source[])=>filterGraphTargets(new Map([[graph,rows],['absent',[source]]]),host,new Map(baseAtlasMaps.map(m=>[m.id,m])));
  expect(targets()).toEqual([]);
  expect(targets({...source,mountEntityId:'wrong'},{...source,nodeId:'missing'})).toEqual([]);
  expect(targets(source,second)).toHaveLength(1);
  expect(targets(second)).toMatchObject([{graphId:graph,nodeId:source.nodeId,instanceId:'two'}]);
  expect(targets(source,{...second,nodeId:'init:base:init:abydos'})).toHaveLength(2);
});
it('keeps a revealed authored atlas entrance through holder changes without inventing new entrances',()=>lobby(ui=>{
 const ctx=ui.selectorPage.currentNextContext(),host='base:enhancement:foundation';
 const graph='base:graph:foundation',landing='init:base:init:millennium',otherLanding='init:base:init:abydos';
 const gate='global-enh:'+host,p={x:10,y:20};
 const root=structuredClone(baseAtlasMaps.find(m=>m.atlasRoot)!);
 const child=structuredClone(baseAtlasMaps.find(m=>m.id===graph)!);
 const entrance=root.nodes.find(n=>n.id===gate)!;
 // In this test the entrance gets its address from the enhancement definition,
 // not from the optional authored visual constellation.
 delete entrance.appearance!.constellation;
 root.nodes.push({id:'unplaced',position:p},{id:'explicit',position:p,appearance:{constellation:{
   enabled:true,offset:p,scale:.5,target:{graphId:graph,nodeId:landing},
 }}});
 const maps=new Map([[root.id,root],[child.id,child]]);
 const original={mountEntityId:host,nodeId:landing,instanceId:'original'};
 const item={mountEntityId:'sample:item:license',nodeId:landing,instanceId:'license'};
 const unrelated={...item,nodeId:otherLanding};
 const sources=new Map([[graph,[original,item,unrelated]]]);
 const overlay=<T extends object>(base:T,key:string,value:unknown):T=>Object.defineProperty(Object.create(base),key,{value});
 const game=overlay(overlay(ctx.game,'registry',overlay(ctx.game.registry,'areaMaps',maps)),'affectorEngine',overlay(ctx.game.affectorEngine,'getActiveGraphCapabilitySources',()=>sources));
 const c={...ctx,game};
 const at=(id:string)=>buildSelectorGraphView(c).nodes.find(n=>n.nodeId===id)!;
 expect(at(gate).graphTargets).toMatchObject([{nodeId:landing,ready:true}]);
 sources.set(graph,[item,unrelated]);
 expect(at(gate).graphTargets).toMatchObject([{nodeId:landing,ready:true,instanceId:'license'}]);
 expect(at('explicit').graphTargets).toMatchObject([{nodeId:landing,ready:true}]);
 expect(at('unplaced').graphTargets).toEqual([]);
 entrance.functionalities![0].condition={type:'AND',conditions:[{target:'alwaysTrue',key:'',comparator:'==',value:0}]};
 expect(at(gate).graphTargets).toMatchObject([{nodeId:landing,ready:false}]);
 sources.set(graph,[unrelated]);
 expect(at(gate).graphTargets).toEqual([]);
 expect(at('explicit').graphTargets).toEqual([]);
}));
// Isolate decoration switches from real lobby visibility and node identities.
it('keeps the four forward/backdrop combinations independent, and limits cyclic grants to one visual level',()=>lobby((ui)=>{
 const ctx=ui.selectorPage.currentNextContext(),host='base:init:schale_office',childId='sample:graph:child',rootId='sample:graph:root';
 const maps=new Map<string,AreaMapDef>();
 const own={mountEntityId:host,nodeId:'landing',instanceId:'resident'};
 const sources=new Map([[childId,[own]],[rootId,[{...own,nodeId:'gate'}]]]);
 const overlay=<T extends object>(base:T,key:string,value:unknown):T=>Object.defineProperty(Object.create(base),key,{value});
 const game=overlay(overlay(ctx.game,'registry',overlay(ctx.game.registry,'areaMaps',maps)),'affectorEngine',overlay(ctx.game.affectorEngine,'getActiveGraphCapabilitySources',()=>sources));
 const c={...ctx,game},p={x:18,y:26},action={id:'main',kind:'selectInit' as const,initId:host};
 for(const forward of [false,true])for(const back of [false,true]){
  const art={constellation:{enabled:forward,scale:.4,offset:p,target:{graphId:childId,nodeId:'landing'},motion:'still' as const,depth:'far' as const},sourceBackdrop:{enabled:back,scale:1.5,offset:p,motion:'twinkle' as const,depth:'flat' as const}};
  maps.set(rootId,{id:rootId,type:'atlas',atlasRoot:true,name:'root',nodes:[{id:'gate',position:p,functionalities:[action],appearance:art},{id:'duplicate',position:{x:50,y:60},functionalities:[action]}],edges:[]});
  maps.set(childId,{id:childId,type:'atlas',name:'child',nodes:[{id:'landing',position:p,functionalities:[action],appearance:{constellation:{enabled:true,scale:.2,offset:p,target:{graphId:rootId,nodeId:'gate'}}}}],edges:[]});
  const root=buildSelectorGraphView(c),entry=root.nodes.find(n=>n.nodeId==='gate')!;
  expect(entry.graphTargets.map(t=>t.graphId)).toEqual([childId]);expect(!!entry.preview).toBe(forward);
  expect(root.nodes.find(n=>n.nodeId==='duplicate')?.preview).toBeUndefined();
  expect(resolveSelectorSelection(c,'init',host,null)?.nodeId).toBe('gate');
  expect(entry.preview?.nodes.every(n=>Object.keys(n).sort().join(',')==='id,position')??true).toBe(true);
  const parent={graphId:'main',sourceNode:entry,targetNodeId:'landing',portal:entry.graphPortal??DEFAULT_SELECTOR_GRAPH_PORTAL};
  const child=buildSelectorGraphView(c,childId,parent);
  expect(!!child.backdrop).toBe(back);
  if(forward)expect(entry.preview).toMatchObject({motion:'still',depth:'far'});
  if(back)expect(child.backdrop).toMatchObject({motion:'twinkle',depth:'flat'});
  expect(child.nodes[0].graphTargets.map(t=>t.graphId)).toEqual([rootId]);expect(child.nodes[0].preview).toMatchObject({motion:'twinkle',depth:'near'});
  expect(child.nodes[0].preview?.targetId).toBe('gate');
  sources.delete(childId);expect(buildSelectorGraphView(c).nodes.find(n=>n.nodeId==='gate')?.preview).toBeUndefined();
  expect(buildSelectorGraphView(c,childId,parent).backdrop).toBeUndefined();sources.set(childId,[own]);
 }
}));

it('commits the new same-graph selection and actions synchronously without keeping old command authority',()=>lobby((ui,game)=>{
 const page=ui.selectorPage,workbench=ui.root.querySelector('[data-selector-workbench]'),body=ui.root.querySelector('[data-selector-workbench-body]');
 const banner=ui.root.querySelector('[data-next-selector-banner]'),toggle=button(ui,'[data-selector-workbench-toggle]');
 page.select({kind:'init',entityId:id});const stale=button(ui,purchase);
 const other=buildSelectorGraphView(page.currentNextContext()).nodes.find(n=>n.kind==='init'&&n.entityId!==id)!;
 page.select({kind:other.kind,entityId:other.entityId,nodeId:other.nodeId});
 expect(ui.root.querySelector('[data-selector-node][aria-pressed="true"]')?.getAttribute('data-node-id')).toBe(other.nodeId);
 stale.click();expect(game.state.unlockedInits).not.toContain(id);
 page.select({kind:'init',entityId:id});
 expect(ui.root.querySelector('[data-selector-workbench]')).toBe(workbench);
 expect(ui.root.querySelector('[data-selector-workbench-body]')).toBe(body);
 expect(ui.root.querySelector('[data-next-selector-banner]')).toBe(banner);
 expect(button(ui,'[data-selector-workbench-toggle]')).toBe(toggle);
 const active=button(ui,purchase);active.click();expect(game.state.unlockedInits).toContain(id);
 const spent=JSON.stringify(game.getView().resources);active.click();expect(JSON.stringify(game.getView().resources)).toBe(spent);
}));

it('1127 atlas uses individual information rules, preserving hidden edges and identity artwork',()=>lobby(ui=>{
  const ctx=ui.selectorPage.currentNextContext(),root=structuredClone(baseAtlasMaps.find(m=>m.atlasRoot)!);
  const p={x:10,y:20},symbol={kind:'shape' as const,shape:'star' as const,color:'#ff0000'};
  root.nodes.push({id:'1127-public',name:'Public',position:p},{id:'1127-hidden',name:'Secret',position:p,reveal:{existence:{mode:'explicit'}}},
    {id:'1127-secret',name:'Identity',description:'Identifying description',position:p,appearance:{art:symbol},
      reveal:{name:{mode:'explicit'},utility:{mode:'explicit'}}});
  root.edges.push({fromNodeId:'1127-public',toNodeId:'1127-hidden'});
  const overlay=<T extends object>(base:T,key:string,value:unknown):T=>Object.defineProperty(Object.create(base),key,{value});
  const registry=overlay(ctx.game.registry,'areaMaps',new Map([[root.id,root]]));
  const game=overlay(ctx.game,'registry',registry);
  const view=buildSelectorGraphView({...ctx,game});
  expect(view.nodes.find(n=>n.nodeId==='1127-public')).toBeDefined();
  expect(view.nodes.find(n=>n.nodeId==='1127-hidden')).toBeUndefined();
  expect(view.edges.some(e=>e.to==='1127-hidden')).toBe(false);
  expect(view.nodes.find(n=>n.nodeId==='1127-secret')).toMatchObject({title:'未知节点',appearance:undefined,description:undefined,functions:[]});
  const state={...ctx.game.state,informationRevealProgress:{revealed:[{entityKind:'areaMapNode',mapId:root.id,nodeId:'1127-secret',target:'name'}]}};
  const next=buildSelectorGraphView({...ctx,game:overlay(game,'state',state)});
  expect(next.nodes.find(n=>n.nodeId==='1127-secret')).toMatchObject({title:'Identity',appearance:{art:symbol},description:undefined,functions:[]});
}));

it('1135 provides two same-local-ID atlas functions without changing the node, and rejects stale action IDs',async()=>{
 const {defaultDatapack}=await import('../../../src/arona-clicker/content/default-datapack');
 const {game,configuration}=createAppRuntimeWithLibrary();
 const pack=structuredClone(defaultDatapack),atlas=pack.areaMaps!.find(m=>m.atlasRoot)!;
 atlas.nodes.push({id:'provider-marker',name:'Independent marker',position:{x:10,y:20},appearance:{art:{kind:'shape',shape:'star'}}});
 const marker=atlas.nodes.at(-1)!;
 const providers=['base:enhancement:atlas_provider_a','base:enhancement:atlas_provider_b'];
 for(const key of providers)pack.enhancements.push({id:key,name:key,description:'Provider',attachment:{kind:'global'},effects:[],autoApply:false,
   affectors:[{kind:'functionality',host:{kind:'mapNode',mapId:atlas.id,nodeId:marker.id},definition:{id:'visit',kind:'selectInit',initId:id}}]});
 game.init([pack],{enterDefaultInit:false});
 const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root,undefined,configuration);
 try{
  ui.mount();
  const graph=()=>buildSelectorGraphView(ui.selectorPage.currentNextContext());
  const node=()=>graph().nodes.find(n=>n.nodeId===marker.id)!;
  expect(node()).toMatchObject({title:marker.name,kind:'info',appearance:marker.appearance,functions:[]});
  game.mutations.addEnhancement(providers[0]);game.mutations.addEnhancement(providers[1]);
  const rows=node().functions;expect(rows).toHaveLength(2);expect(new Set(rows.map(f=>f.id)).size).toBe(2);
  ui.selectorPage.select({kind:'info',entityId:marker.id,nodeId:marker.id});
  expect(ui.selectorPage.canUseFunction('init',id,undefined,rows[0].id)).toBe(true);
  expect(ui.selectorPage.canUseFunction('init',id)).toBe(false);
  game.mutations.removeEnhancement(providers[0]);
  expect(ui.selectorPage.canUseFunction('init',id,undefined,rows[0].id)).toBe(false);
  expect(ui.selectorPage.canUseFunction('init',id,undefined,rows[1].id)).toBe(true);
  expect(node()).toMatchObject({title:marker.name,kind:'info',appearance:marker.appearance,functions:[{id:rows[1].id}]});
 }finally{ui.destroy();game.dispose();root.remove();}
});

it('1144 investigates from an actual atlas workbench and keeps its canvas on the same node',async()=>{
 const {defaultDatapack}=await import('../../../src/arona-clicker/content/default-datapack');
 const {game,configuration}=createAppRuntimeWithLibrary();
 const pack=structuredClone(defaultDatapack),atlas=pack.areaMaps!.find(m=>m.atlasRoot)!;
 atlas.nodes.push({id:'1144-reception',name:'接待处',position:{x:22,y:22},functionalities:[
   {id:'expand',kind:'investigate',label:'调查星图',discovery:{selectors:[{kind:'node',nodeId:'1144-hidden'}]}}
 ]},{id:'1144-hidden',name:'秘密节点',position:{x:40,y:40},reveal:{existence:{mode:'explicit'}}});
 game.init([pack],{enterDefaultInit:false});
 const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root,undefined,configuration);
 try{
   ui.mount();ui.selectorPage.select({kind:'info',entityId:'1144-reception',nodeId:'1144-reception'});
   const svg=root.querySelector('[data-selector-graph-viewport]')!;
   expect(svg.querySelector('[data-node-id="1144-hidden"]')).toBeNull();
   const marker=svg.querySelector('[data-node-id="1144-reception"]')!;
   const old=button(ui,'[data-selector-investigate="0"]');
   expect(old.disabled).toBe(false);expect(old.outerHTML).not.toContain('1144-hidden');
   old.click();
   expect(root.querySelector('[data-selector-graph-viewport]')).toBe(svg);
   expect(svg.querySelector('[data-node-id="1144-reception"]')).toBe(marker);
   expect(svg.querySelector('[data-node-id="1144-hidden"]')).toBeTruthy();
   expect(svg.querySelector('[data-node-id="1144-reception"]')?.getAttribute('aria-pressed')).toBe('true');
   expect(button(ui,'[data-selector-investigate="0"]').disabled).toBe(true);
   expect(game.state.activeInit).toBe('');
   old.click();expect(game.state.activeInit).toBe('');
 }finally{ui.destroy();game.dispose();root.remove();}
});

it('1135 authors a supplied atlas function through the existing Affector modal controls',async()=>{
 const {ModalManager}=await import('../../../src/ui/interaction/modal');
 const {openAffectorItem}=await import('../../../src/ui/workspace/affector-item-form');
 lobby(ui=>{
  const ctx=ui.selectorPage.currentNextContext(),atlas=[...ctx.game.registry.areaMaps.values()].find(m=>m.type==='atlas'&&m.atlasRoot)!;
  const modal=new ModalManager(),origin=document.body.appendChild(document.createElement('button'));
  let result:unknown;
  try{
   const panel=openAffectorItem(modal,ctx,origin,undefined,value=>{result=value;return undefined;});
   const field=(key:string,value:string)=>{
    const input=panel.querySelector<HTMLInputElement|HTMLSelectElement>('[data-affector-edit="'+key+'"]')!;
    expect(input).toBeTruthy();input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));
   };
   field('kind','functionality');field('host.kind','mapNode');field('host.mapId',atlas.id);field('host.nodeId',atlas.nodes[0].id);
   field('definition.id','test-visit');field('definition.initId',id);
   panel.querySelector<HTMLButtonElement>('[data-modal-action="save-affector"]')!.click();
   expect(result).toMatchObject({kind:'functionality',host:{kind:'mapNode',mapId:atlas.id,nodeId:atlas.nodes[0].id},definition:{id:'test-visit',kind:'selectInit',initId:id}});
  }finally{modal.dispose();origin.remove();}
 });
});
