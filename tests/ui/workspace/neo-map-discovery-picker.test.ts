// @vitest-environment happy-dom
import {it,expect} from 'vitest';
import type {AreaMapDef} from '../../../src/data-services/contracts/area-map';
import type {MapNodeDiscovery} from '../../../src/engine/contracts/world-information';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {createRuntimeUiReadModel} from '../../../src/arona-clicker/runtime/runtime-ui-read-model';
import {createUIContext} from '../../../src/ui/runtime/context';
import {ModalManager} from '../../../src/ui/interaction/modal';
import {openAffectorItem} from '../../../src/ui/workspace/affector-item-form';
import {openMapDiscoveryPicker} from '../../../src/ui/workspace/neo-map-discovery-picker';
import '../../../src/ui/runtime/service-definitions';
const map:AreaMapDef={id:'base:graph:picker-fixture',type:'atlas',name:'Picker fixture',nodes:[
 {id:'same',name:'Node',position:{x:1,y:2}},{id:'hidden',name:'Hidden',position:{x:3,y:4},reveal:{existence:{mode:'explicit'}}}
],edges:[],nodeGroups:[{id:'same',name:'Group',nodeIds:['hidden']}]};
function fixture(){
 const game=new GameInstance(),pack=structuredClone(defaultDatapack);pack.areaMaps!.push(map);game.init([pack],{enterDefaultInit:false});
 const ctx=createUIContext(createRuntimeUiReadModel(game)),modal=new ModalManager(),trigger=document.body.appendChild(document.createElement('button'));
 const picker=()=>document.body.querySelector<HTMLElement>('.modal-panel.nv-picker')!;
 const pick=(tuple:string[])=>{const button=[...picker().querySelectorAll<HTMLButtonElement>('[data-nv-value]')].find(node=>node.dataset.nvValue===JSON.stringify(tuple));expect(button).toBeTruthy();button!.click();};
 const confirm=()=>picker().querySelector<HTMLButtonElement>('[data-modal-action="apply"]')!.click();
 return {ctx,modal,trigger,picker,pick,confirm,close:()=>{modal.dispose();trigger.remove();game.dispose();}};
}
it('1145 shared map chooser distinguishes same local node and group IDs, preserves faces, and rejects stale revision',()=>{
 const {ctx,modal,trigger,picker,pick,confirm,close}=fixture();let identity='1',chosen:MapNodeDiscovery|undefined;
 try{
  const read=()=>({map,identity});
  openMapDiscoveryPicker(ctx,modal,trigger,'author',read,{selectors:[],targets:['name']},d=>chosen=d);
  pick(['node','same']);pick(['group','same']);identity='2';confirm();
  expect(chosen).toBeUndefined();expect(picker().querySelector('[data-message]')!.textContent).toContain('已变化');
  modal.close();
  openMapDiscoveryPicker(ctx,modal,trigger,'author',read,{selectors:[],targets:['name']},d=>chosen=d);
  pick(['node','same']);pick(['group','same']);confirm();
  expect(chosen).toEqual({selectors:[{kind:'node',nodeId:'same'},{kind:'group',groupId:'same'}],targets:['name']});
  openMapDiscoveryPicker(ctx,modal,trigger,'author',read,undefined,()=>{},()=>true,{membersOnly:true});
  expect([...picker().querySelectorAll<HTMLElement>('[data-nv-value]')].map(node=>JSON.parse(node.dataset.nvValue!)[0])).toEqual(['node','node']);
 }finally{close();}
});
it('1145 actual Affector author modal saves a named provided investigation using the same local chooser',()=>{
 const {ctx,modal,trigger,pick,confirm,close}=fixture();let result:unknown;
 try{
  const panel=openAffectorItem(modal,ctx,trigger,undefined,value=>{result=value;return undefined;});
  const field=(key:string,value:string)=>{const input=panel.querySelector<HTMLInputElement|HTMLSelectElement>('[data-affector-edit="'+key+'"]')!;expect(input).toBeTruthy();input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));};
  field('kind','functionality');field('host.kind','mapNode');field('host.mapId',map.id);field('host.nodeId','same');
  field('definition.id','inspect');field('definition.kind','investigate');field('definition.label','调查研究室');
  panel.querySelector<HTMLButtonElement>('[data-modal-action="save-affector"]')!.click();
  expect(result).toBeUndefined();
  panel.querySelector<HTMLButtonElement>('[data-provided-discovery]')!.click();
  pick(['group','same']);confirm();
  field('definition.discovery.targets','name');
  panel.querySelector<HTMLButtonElement>('[data-modal-action="save-affector"]')!.click();
  expect(result).toMatchObject({kind:'functionality',host:{kind:'mapNode',mapId:map.id,nodeId:'same'},definition:{id:'inspect',kind:'investigate',label:'调查研究室',discovery:{selectors:[{kind:'group',groupId:'same'}],targets:['name']}}});
 }finally{close();}
});
