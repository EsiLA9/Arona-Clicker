import {Registry} from '../../../src/data-services/registry/registry';
import {baseDatapackSource} from '../../../src/arona-clicker/content/base-datapack-source';
import {expect,it} from 'vitest';
import JSZip from 'jszip';
import {atlasDefinition,atlasLayout} from '../../../src/ui/components/navigation/atlas-layout';
import {areaOnly,constellationIssue,type AreaMapDef} from '../../../src/data-services/contracts/area-map';
import {baseAtlasMaps} from '../../../src/arona-clicker/content/world/atlas-maps';
import {validateAreaMapShapes,validateAreaMapReferences} from '../../../src/data-services/registry/area-map-validation';
import {parsePackFromZipBuffer} from '../../../src/data-services/datapack/pack-parser';

const [root,child]=baseAtlasMaps;
const maps=new Map(baseAtlasMaps.map(m=>[m.id,m]));
const fail=(msg:string):never=>{throw Error(msg)};
const actor=(entityId:string)=>({kind:'init' as const,entityId});
it('resolves only an explicit root; an uninstalled address is never the root',()=>{
 expect(atlasDefinition(maps,'main')).toBe(root);expect(atlasDefinition(maps,'missing')).toBeUndefined();
 expect(atlasDefinition(new Map(),'main')).toBeUndefined();expect(areaOnly(child)).toBeUndefined();
 expect(areaOnly({...child,type:undefined})).toBeDefined();
});
it('skips hidden middle nodes without reconnecting visible neighbours, reserves declared identities and never writes derived entries',()=>{
 const n=root.nodes.slice(0,3);const a=n[0],b=n[1],c=n[2];
 const action=(n:typeof a)=>actor(n.functionalities![0].kind==='selectInit'?n.functionalities![0].initId:'');
 const extra=actor('extra:init:one'); const collision='derived:init:'+extra.entityId;
 const root2={...root,nodes:[a,{...b,id:collision},c],edges:[{fromNodeId:a.id,toNodeId:collision},{fromNodeId:collision,toNodeId:c.id}]};
 const view=atlasLayout(root2,[action(a),action(c),extra],true,()=>true);
 expect(view.nodes.map(n=>n.id)).toEqual([a.id,c.id,'derived:'+collision]);
 expect(view.edges).toEqual([{fromNodeId:c.id,toNodeId:'derived:'+collision,ground:true}]);
 expect(root2.nodes).toHaveLength(3);expect(atlasLayout(root2,[extra],false,()=>true).nodes).toEqual([]);
});
it('keeps public information nodes and filters hidden target-only declarations without dynamic duplication',()=>{
 const info={id:'information',position:{x:0,y:0},name:'Information'};
 const hidden={...info,id:'hidden',reveal:{existence:{mode:'explicit' as const}}};
 const multi={...info,id:'multi',functionalities:[{id:'a',kind:'selectInit' as const,initId:'base:init:one'},{id:'b',kind:'selectInit' as const,initId:'base:init:two'}]};
 const map={...root,nodes:[info,hidden,multi],edges:[{fromNodeId:info.id,toNodeId:multi.id}]};
 expect(atlasLayout(map,[],true,n=>!n.reveal?.existence).nodes.map(n=>n.id)).toEqual(['information']);
 expect(atlasLayout(map,[actor('base:init:two')],true,n=>!n.reveal?.existence).nodes.map(n=>n.id)).toEqual(['information','multi']);
 expect(atlasLayout(map,[actor('base:init:two')],true,n=>!n.reveal?.existence).edges).toHaveLength(1);
});
it('preserves atlas addresses and decorative false values through an actual ZIP',async()=>{
 const map=structuredClone(child);map.nodes[0].appearance!.constellation={enabled:false,offset:{x:1,y:2},scale:.4,renderLink:false};
 const zip=new JSZip();zip.file('datapack.json',JSON.stringify({formatVersion:2,definitions:['graph.json'],modName:'base',version:'1',name:'Atlas test'}));zip.file('graph.json',JSON.stringify({areaMaps:[map]}));
 const read=await parsePackFromZipBuffer(await zip.generateAsync({type:'uint8array'}));
 expect(read.datapack.areaMaps).toEqual([map]);expect(map.nodes[0].id).toBe('init:base:init:millennium');
});
it('rejects wrong-kind maps and actions, duplicate roots, local collisions, foreign area references',()=>{
 expect(()=>validateAreaMapShapes([{...child,type:'area'}],fail)).toThrow(/id/);
 expect(()=>validateAreaMapShapes([{...child,nodes:[child.nodes[0],child.nodes[0]]}],fail)).toThrow(/重复/);
 expect(()=>validateAreaMapShapes([{...child,nodes:[{...child.nodes[0],functionalities:[{id:'main',kind:'openMap',mapId:'base:area-map:demo'}]}]}],fail)).toThrow(/kind/);
 const twice=new Map(maps);twice.set(child.id,{...child,atlasRoot:true});expect(()=>validateAreaMapReferences(twice,new Map(),new Map(),new Map(),new Map(),fail)).toThrow(/根图冲突/);
 expect(()=>validateAreaMapReferences(maps,new Map(),new Map(),new Map(),new Map(),fail)).toThrow(/initId/);
 const fake={id:'base:area-map:test',name:'test',nodes:[{id:'n',position:{x:0,y:0},functionalities:[{id:'main',kind:'openMap',mapId:child.id}]}],edges:[]} as AreaMapDef;
 expect(()=>validateAreaMapReferences(new Map([[fake.id,fake],[child.id,child]]),new Map(),new Map(),new Map(),new Map(),fail)).toThrow(/mapId/);
});
it('treats a missing preview target pair or bad scale as an artwork issue, not permission',()=>{
 expect(constellationIssue({enabled:true,scale:0,offset:{x:2,y:3}})).toMatch(/scale/);
 expect(constellationIssue({enabled:true,scale:1,offset:{x:2,y:3},target:{graphId:'a',nodeId:''}})).toMatch(/target/);
 expect(constellationIssue({enabled:false,scale:0,offset:{x:2,y:3}})).toBeUndefined();
});

it('rolls back an atlas hot replacement that invalidates the resident foundation grant',()=>{
 const registry=new Registry();registry.load(baseDatapackSource);registry.validateAreaMapRefs();
 const before=registry.areaMaps.get(child.id)!;
 const landing=before.nodes[0].id;
 const broken={...before,nodes:before.nodes.filter(n=>n.id!==landing),edges:before.edges.filter(e=>e.fromNodeId!==landing&&e.toNodeId!==landing)};
 expect(()=>registry.applyAreaMapMutation({operation:'replace',ownerModName:'base',areaMap:broken})).toThrow(/nodeId/);
 expect(registry.areaMaps.get(child.id)).toBe(before);
 const moved={...before,nodes:before.nodes.map((n,i)=>i?n:{...n,position:{x:n.position.x+1,y:n.position.y}})};
 const receipt=registry.applyAreaMapMutation({operation:'replace',ownerModName:'base',areaMap:moved});
 expect(registry.areaMaps.get(child.id)?.nodes[0].position.x).toBe(moved.nodes[0].position.x);
 receipt.rollback();expect(registry.areaMaps.get(child.id)).toBe(before);
});
