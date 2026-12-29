import { expect, test } from 'vitest';
import {validateAreaMapShapes} from '../../../src/data-services/registry/area-map-validation';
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
  expect(parsed.datapack.areaMaps).toEqual([a, b]);
  expect(parsed.datapack.maps).toEqual([]);
  const registry = new Registry();
  registry.load(parsed.datapack);
  expect(() => registry.validateAreaMapRefs()).not.toThrow();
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