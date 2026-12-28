import { expect,test,vi } from 'vitest';
import { PicService } from '../../../src/data-services/assets/pic-service';
import { ImageStore } from '../../../src/data-services/assets/image-store';
import { pictureUrl } from '../../../src/data-services/contracts/pic';

test('Pic identities share registered bytes; missing ids and bare paths are not fallback URLs',()=>{
  const a='demo:avatar(pic):asset',b='demo:background(pic):asset',missing='demo:icon(pic):missing';
  const pics=new PicService(new Map([
    [a,{id:a,src:'zip:images/shared.png'}],
    [b,{id:b,src:'images/shared.png'}],
    [missing,{id:missing,src:'images/missing.png'}],
  ]),new ImageStore());
  const changed=vi.fn();
  pics.onChanged(changed);
  const url='data:image/png;base64,AA==';
  pics.register('demo',[{path:'images/shared.png',url}]);
  expect(pics.urlOf(a)).toBe(url);
  expect(pics.urlOf(b)).toBe(url);
  expect(changed).toHaveBeenCalledWith([a,b]);
  expect(pics.urlOf(missing)).toBeUndefined();
  expect(pictureUrl(missing,id=>pics.urlOf(id),true)).toBeUndefined();
  expect(pictureUrl('images/missing.png',id=>pics.urlOf(id),true)).toBeUndefined();
  expect(pictureUrl('/legacy.png',id=>pics.urlOf(id),true)).toBe('/legacy.png');
  expect(pictureUrl('/legacy.png',id=>pics.urlOf(id))).toBeUndefined();
  expect(pictureUrl('file:///private.png',id=>pics.urlOf(id),true)).toBeUndefined();
  pics.register('demo',[{path:'images/shared.png',url:''}]);
  expect(pics.urlOf(a)).toBeUndefined();
  expect(pics.urlOf(b)).toBeUndefined();
  expect(changed).toHaveBeenCalledTimes(2);
});

test('generates a standalone author package from the real bundled picture reader once per source',async()=>{
  const {generateAuthorFiles}=await import('../../../src/data-services/datapack/pack-authoring-source');
  const source='/src/data/shared.png';
  const a='demo:avatar(pic):shared',b='demo:background(pic):shared';
  const manifest={formatVersion:2 as const,modName:'demo',name:'Demo',version:'1',dependencies:[],definitions:['content.json'],order:{}};
  const datapack={modName:'demo',name:'Demo',version:'1',inits:[],areas:[],spots:[],enhancements:[],activeStories:[],passiveStories:[],stories:[],items:[],funcletDefs:[],characters:[],pics:[{id:a,src:source},{id:b,src:source}]};
  const reader=vi.fn(async()=> 'data:image/png;base64,AAECAw==');
  const files=await generateAuthorFiles({id:'demo@1',sourceKind:'bundle',importedAt:0,manifest,datapack,images:[]},reader);
  expect(reader).toHaveBeenCalledTimes(1); expect(reader).toHaveBeenCalledWith(source);
  const asset=files.filter(file=>file.kind==='asset');
  expect(asset.map(file=>file.path)).toEqual(['images/shared.png']);
  expect([...new Uint8Array(await asset[0].bytes.arrayBuffer())]).toEqual([0,1,2,3]);
  const pics=await Promise.all(files.filter(file=>file.path.startsWith('pics/')).map(async file=>JSON.parse(await file.bytes.text()).pics[0]));
  expect(pics.map(pic=>[pic.id,pic.src])).toEqual([[a,'zip:images/shared.png'],[b,'zip:images/shared.png']]);
  expect(datapack.pics.every(pic=>pic.src===source)).toBe(true);
});
