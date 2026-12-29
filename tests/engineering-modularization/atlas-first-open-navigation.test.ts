// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {createAppRuntimeWithLibrary} from '../../src/app/runtime-bootstrap';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../src/ui/controller/controller';
import {SelectorGraphTransition} from '../../src/ui/navigation/selector-graph-transition';
import {buildSelectorGraphView} from '../../src/ui/components/navigation/selector-graph';
import '../../src/ui/runtime/service-definitions';

const FOUNDATION='base:enhancement:foundation';
const CHILD='base:graph:foundation';
function fixture(){
 const {game,configuration}=createAppRuntimeWithLibrary();
 const pack=structuredClone(defaultDatapack);
 const atlas=pack.areaMaps!.find(m=>m.atlasRoot)!;
 const child=pack.areaMaps!.find(m=>m.id===CHILD)!;
 atlas.nodes.push({id:'first-root-secret',name:'First Root Discovery',position:{x:25,y:40},reveal:{existence:{mode:'explicit'}}});
 atlas.firstEntryDiscovery={selectors:[{kind:'node',nodeId:'first-root-secret'}]};
 child.nodes[0].reveal={...child.nodes[0].reveal,existence:{mode:'explicit'}};
 child.firstEntryDiscovery={selectors:[{kind:'node',nodeId:child.nodes[0].id}]};
 game.init([pack],{enterDefaultInit:false});
 const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root,undefined,configuration);
 return {game,root,ui,atlas,child,
   entered:(mapId:string)=>game.state.informationRevealProgress?.enteredMapIds?.includes(mapId)??false,
   button:()=>root.querySelector<HTMLButtonElement>('[data-selector-graph-enter="'+CHILD+'"]')!,
   dispose(){ui.destroy();game.dispose();root.remove();vi.restoreAllMocks();}
 };
}
it('1142 restoring and failed selector mounts do not consume the real root entry; actual entry reveals before returning',()=>{
 const f=fixture();const {ui,root,atlas,entered}=f;
 try{
  ui.mount();
  expect(entered(atlas.id)).toBe(false);
  expect(root.querySelector('[data-node-id="first-root-secret"]')).toBeNull();
  ui.renderInitSelect();expect(entered(atlas.id)).toBe(false);
  const bind=ui.selectorPage.bindStage.bind(ui.selectorPage);
  vi.spyOn(ui.selectorPage,'bindStage').mockImplementationOnce(()=>{bind();throw Error('injected selector mount failure');});
  ui.openGlobalEnhancementSelect();
  expect(entered(atlas.id)).toBe(false);
  expect(root.querySelector('[data-node-id="first-root-secret"]')).toBeNull();
  ui.openGlobalEnhancementSelect();
  expect(entered(atlas.id)).toBe(true);
  expect(root.querySelector('[data-node-id="first-root-secret"]')).not.toBeNull();
 }finally{f.dispose();}
});
it('1142 actual mounted portal cancellation and lost grant consume nothing; a legitimate hidden landing appears on genuine arrival',()=>{
 const f=fixture();const {ui,root,game,child,entered,button}=f;
 try{
  ui.mount();
  game.mutations.addEnhancement(FOUNDATION);
  ui.selectorPage.select({kind:'global-enh',entityId:FOUNDATION});
  const landing=child.nodes[0].id;
  expect(button()).toBeTruthy();
  const before=buildSelectorGraphView(ui.selectorPage.currentNextContext()).nodes.find(node=>node.entityId===FOUNDATION)!;
  expect(before.preview?.nodes.some(n=>n.id===landing)??false).toBe(false);
  expect(before.graphTargets).toContainEqual(expect.objectContaining({graphId:child.id,nodeId:landing,ready:true}));
  expect(entered(child.id)).toBe(false);
  const nativeStart=SelectorGraphTransition.prototype.start;
  vi.spyOn(SelectorGraphTransition.prototype,'start').mockImplementationOnce(function(this:SelectorGraphTransition){this.cancel();});
  button().click();
  expect(entered(child.id)).toBe(false);
  expect(root.querySelector('[data-selector-graph]')?.getAttribute('data-selector-graph-id')).toBe('main');
  ui.selectorPage.select({kind:'global-enh',entityId:FOUNDATION});
  vi.spyOn(SelectorGraphTransition.prototype,'start').mockImplementationOnce(function(this:SelectorGraphTransition){
    game.mutations.removeEnhancement(FOUNDATION);
    nativeStart.call(this);
  });
  button().click();
  expect(entered(child.id)).toBe(false);
  expect(root.querySelector('[data-selector-graph]')?.getAttribute('data-selector-graph-id')).toBe('main');
  game.mutations.addEnhancement(FOUNDATION);
  ui.selectorPage.refreshGraph();
  ui.selectorPage.select({kind:'global-enh',entityId:FOUNDATION});
  expect(button()).toBeTruthy();
  button().click();
  expect(entered(child.id)).toBe(true);
  expect(root.querySelector('[data-selector-graph]')?.getAttribute('data-selector-graph-id')).toBe(child.id);
  expect([...root.querySelectorAll('[data-node-id]')].some(el=>el.getAttribute('data-node-id')===landing)).toBe(true);
  game.mutations.removeEnhancement(FOUNDATION);
  ui.selectorPage.refreshGraph();
  expect(root.querySelector('[data-selector-graph]')?.getAttribute('data-selector-graph-id')).toBe('main');
 }finally{f.dispose();}
});
