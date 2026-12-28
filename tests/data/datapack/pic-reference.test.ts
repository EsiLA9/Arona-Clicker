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
