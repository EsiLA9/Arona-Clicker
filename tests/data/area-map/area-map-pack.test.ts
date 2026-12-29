import {migrateMapNodeArt} from '../../../src/data-services/contracts/map-node-art-migration';
import { expect, test } from 'vitest';
import {validateAreaMapReferences,validateAreaMapShapes} from '../../../src/data-services/registry/area-map-validation';
import JSZip from 'jszip';
import { parsePackFromZipBuffer } from '../../../src/data-services/datapack/pack-parser';
import { mergeFragments, parseFragment } from '../../../src/data-services/datapack/fragment-parser';
import { Registry } from '../../../src/data-services/registry/registry';

test('real fragmented ZIP retains AreaMap content and finalizes circular navigation references', async () => {
  const zip = new JSZip();
  zip.file('datapack.json', JSON.stringify({ formatVersion: 2, definitions: ['data/a.json','data/b.json'], modName: 'demo', name: 'Demo', version: '1.0.0' }));
  const a = { id: 'demo:area-map:a', name: 'A', background:{grid:'diamond',spacing:60}, nodes: [{ id: 'n', appearance:{elevation:-38,footprint:false,pillar:true,plate:false,compensateScale:true,symbol:'school',size:42,shadow:{color:'#44668855',offsetX:-4},ring:{style:'dashed',width:2,gap:6}}, position: { x: 0, y: 0 }, action: { kind: 'openMap', mapId: 'demo:area-map:b' } }], edges: [] };
  const b = { ...a, id: 'demo:area-map:b', name: 'B', nodes: [{ ...a.nodes[0], action: { kind: 'openMap', mapId: a.id } }] };
  zip.file('data/a.json', JSON.stringify({ name: 'Demo', version: '1.0.0', areaMaps: [a] }));
  zip.file('data/b.json', JSON.stringify({ areaMaps: [b], maps: [] }));
  const parsed = await parsePackFromZipBuffer(await zip.generateAsync({ type: 'uint8array' }));
  expect(parsed.datapack.areaMaps).toEqual([a,b].map(migrateMapNodeArt));
  expect(parsed.datapack.maps).toEqual([]);
  zip.file('data/a.json',JSON.stringify({areaMaps:[parsed.datapack.areaMaps![0]]}));
  zip.file('data/b.json',JSON.stringify({areaMaps:[parsed.datapack.areaMaps![1]],maps:[]}));
  const reread=await parsePackFromZipBuffer(await zip.generateAsync({type:'uint8array'}));
  expect(reread.datapack.areaMaps).toEqual(parsed.datapack.areaMaps);
  const registry = new Registry();
  registry.load(parsed.datapack);
  expect(() => registry.validateAreaMapRefs()).not.toThrow();
});

test('node functions retain identity and explicit empty information nodes; ambiguous legacy data is rejected',()=>{
 const n={id:'station',position:{x:0,y:0},functionalities:[{id:'a',kind:'attemptAreaTravel',areaId:'demo:area:x'},{id:'b',kind:'attemptAreaTravel',areaId:'demo:area:y'},{id:'c',kind:'openMap',mapId:'demo:area-map:other'}]};
 const m={id:'demo:area-map:a',name:'A',nodes:[n,{id:'information',position:{x:1,y:1}}],edges:[]};
 const check=(value:unknown)=>validateAreaMapShapes([value],msg=>{throw Error(msg)});
 expect(()=>check(m)).not.toThrow();
 expect(()=>check({...m,nodes:[{...n,functionalities:[n.functionalities[0],n.functionalities[0]]}]})).toThrow(/id/);
 expect(()=>check({...m,nodes:[{...n,action:{kind:'inspect'}}]})).toThrow();
 const old={...m,nodes:[{id:'station',position:n.position,action:{kind:'openMap',mapId:'demo:area-map:other'}}]};
 const next=migrateMapNodeArt(old) as unknown as {nodes:{functionalities:unknown[]}[]};
 expect(next.nodes[0].functionalities).toEqual([{id:'main',kind:'openMap',mapId:'demo:area-map:other'}]);
 expect(migrateMapNodeArt(next)).toEqual(next);
 const ambiguous={...m,nodes:[{id:'station',position:n.position,action:{kind:'inspect'},actionCondition:{op:'and',conditions:[]}}]};
 expect(()=>check(ambiguous)).toThrow();
 expect(ambiguous.nodes[0].action.kind).toBe('inspect');
});
test('fragment recognizes explicit empty navigation maps without inventing maps in legacy packs', () => {
  expect(mergeFragments([parseFragment('empty.json', '{"areaMaps":[]}')]).areaMaps).toEqual([]);
  expect(mergeFragments([]).areaMaps).toBeUndefined();
  expect(() => parseFragment('invalid.json', '{"areaMaps":{}}')).toThrow(/areaMaps/);
});

test('invalid AreaMap artwork is rejected at the node field',()=>{
  for(const appearance of [{elevation:Infinity},{plate:1},{pillar:null},{symbol:'missing'},{size:0},{ring:{style:'wave'}},{shadow:{color:'url(#bad)'}}]){
    const maps=[{id:'demo:area-map:a',name:'A',nodes:[{id:'n',position:{x:0,y:0},appearance}],edges:[]}];
    expect(()=>validateAreaMapShapes(maps,message=>{throw new Error(message);})).toThrow(/appearance/);
  }
});

test('rejects invalid backgrounds at the failing field',()=>{
  for(const background of [{grid:'polar'},{spacing:0},{spacing:NaN},{mode:'parallax'},{picId:'invalid'}]){
    expect(()=>validateAreaMapShapes([{id:'demo:area-map:a',name:'A',nodes:[],edges:[],background}],
      message=>{throw new Error(message);})).toThrow(/background/);
  }
});
test('atlas motion and depth survive real ZIP and reject invalid values on either direction',async()=>{
 const appearance={constellation:{enabled:true,offset:{x:1,y:2},scale:.5,motion:'still',depth:'far'},sourceBackdrop:{offset:{x:3,y:4},scale:.5,motion:'twinkle',depth:'flat'}};
 const map={id:'demo:graph:root',type:'atlas',atlasRoot:true,name:'Root',nodes:[{id:'p',position:{x:0,y:0},appearance}],edges:[]};
 const zip=new JSZip();zip.file('datapack.json',JSON.stringify({formatVersion:2,definitions:['map.json'],modName:'demo',name:'Demo',version:'1.0.0'}));zip.file('map.json',JSON.stringify({areaMaps:[map]}));
 const parsed=await parsePackFromZipBuffer(await zip.generateAsync({type:'uint8array'}));
 expect(parsed.datapack.areaMaps).toEqual([map]);
 expect(()=>validateAreaMapShapes([map],m=>{throw Error(m)})).not.toThrow();
 for(const direction of ['constellation','sourceBackdrop'] as const)for(const key of ['depth','motion'] as const){
  const copy=structuredClone(map);copy.nodes[0].appearance[direction][key]='bad';
  expect(()=>validateAreaMapShapes([copy],m=>{throw Error(m)})).toThrow(new RegExp(direction+'\\.'+key));
 }
});

test('ordinary maps have exactly one provable Init owner and reject cross-world links; atlas remains independent',()=>{
  const a={id:'demo:area-map:a',type:'area' as const,initId:'demo:init:a',name:'A',nodes:[],edges:[]};
  const b={...a,id:'demo:area-map:b',initId:'demo:init:b'};
  const linked={...a,nodes:[{id:'n',position:{x:0,y:0},functionalities:[{id:'open',kind:'openMap' as const,mapId:b.id}]}]};
  const atlas:import('../../../src/data-services/contracts/area-map').AreaMapDef={id:'demo:graph:main',type:'atlas',name:'Atlas',nodes:[],edges:[]};
  const inits=new Map([[a.initId,{}],[b.initId,{}]]);
  const fail=(m:string):never=>{throw Error(m)};
  expect(()=>validateAreaMapReferences(new Map<string,import('../../../src/data-services/contracts/area-map').AreaMapDef>([[a.id,a],[b.id,b],[atlas.id,atlas]]),new Map(),new Map(),inits,new Map(),fail)).not.toThrow();
  expect(()=>validateAreaMapReferences(new Map([[a.id,linked],[b.id,b]]),new Map(),new Map(),inits,new Map(),fail)).toThrow(/跨世界线/);
  expect(()=>validateAreaMapShapes([{...atlas,initId:a.initId}],fail)).toThrow(/星图/);
});