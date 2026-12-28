// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import type { PicDef } from '../../../src/data-services/contracts/pic';
import { svgDataUrl } from '../../../src/data-services/builtin-svg';
import { fieldTripPictures,tripCenterPicId } from '../../../src/arona-clicker/content/field-trip-pics';
import { renderTripCardArt } from '../../../src/ui/components/map/field-trip-card-art';
import { tripActorArt } from '../../../src/ui/components/map/field-trip-illustrations';
import type { UIContext } from '../../../src/ui/runtime/context';

const cardRef=tripCenterPicId('observe');
const original=fieldTripPictures.find(p=>p.id===cardRef)!;
const replacement='data:image/png;base64,cGljdHVyZQ==';
const ctx=(defs:PicDef[])=>{
  const byId=new Map(defs.map(p=>[p.id,p]));
  return {game:{pics:{defOf:(id:string)=>byId.get(id),urlOf:(id:string)=>byId.get(id)?.src}}} as unknown as UIContext;
};
const parse=(html:string)=>{const scope=document.createElement('div');scope.innerHTML=html;return scope;};
it('card background stays default while the selected independent theme-aware center is drawn',()=>{
  const selected={...original,src:svgDataUrl(original.svg)};
  const view=parse(renderTripCardArt(ctx([selected]),'damage',{type:'default',centerPicId:cardRef}));
  expect(view.querySelector('[data-trip-art-type="default"]>svg circle')).not.toBeNull();
  expect(view.querySelector('.trip-card-center [data-pic-theme]')?.getAttribute('data-pic-id')).toBe(cardRef);
  expect(view.querySelector('.trip-card-center path')?.getAttribute('d')).toBe(original.svg.match(/<path d="([^"]+)"/)?.[1]);
});
it('changing an existing fallback Pic or authored center changes the artwork without changing its background',()=>{
  const modified:PicDef={id:cardRef,src:replacement,role:'icon'};
  const view=parse(renderTripCardArt(ctx([modified]),'observe'));
  expect(view.querySelector('.trip-card-center img')?.getAttribute('src')).toBe(replacement);
  expect(view.querySelector('[data-trip-art-type="default"]>svg circle')).not.toBeNull();
  const missing=parse(renderTripCardArt(ctx([]),'observe',{type:'default',centerPicId:'base:trip-art(pic):missing'}));
  expect(missing.querySelector('.trip-card-center [data-pic-id]')?.getAttribute('data-pic-id')).toBe(cardRef);
});
it('an authored scene portrait takes precedence over a neutral actor glyph',()=>{
  const selected:PicDef={id:'mod:avatar(pic):scene-avatar',src:replacement};
  const view=parse(tripActorArt(ctx([selected]),'enemy','unknown',selected.id));
  expect(view.querySelector('img')?.getAttribute('src')).toBe(replacement);
});
