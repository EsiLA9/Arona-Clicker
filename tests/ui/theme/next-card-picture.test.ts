// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import { cardPicture } from '../../../src/ui/components/presentation/card-picture';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { ThemeDef } from '../../../src/engine/types/theme';
const ctx={game:{pics:{urlOf:(id:string)=>id==='pic:a'?'/sample.png':undefined}},escapeHtml:(s:string)=>s} as unknown as UIContext;
const make=(props:Partial<NonNullable<NonNullable<ThemeDef['presentation']>['hosts']>[number]>={}):ThemeDef=>({presentation:{hosts:[{id:'card',layers:[{kind:'image',value:'pic:a',opacity:.5}],opacity:.4,...props}]}});
it('a trusted card can draw a registered picture in an independent background group using existing image/opacity fields',()=>{
  const result=cardPicture(ctx,make());
  const host=document.createElement('article');
  host.innerHTML='<article'+result.attributes+'>'+result.html+'<button>升级</button></article>';
  const card=host.firstElementChild as HTMLElement;const picture=card.querySelector<HTMLElement>('[data-next-card-picture]')!;
  expect(card.dataset.uiHostIntent).toBe('image-card');
  expect(card.dataset.nextBackgroundProvider).toBe('image');
  expect(card.dataset.nextBackgroundPic).toBe('pic:a');
  expect(card.dataset.nextBackgroundOpacity).toBe('0.2');
  expect(picture.style.opacity).toBe('0.2');
  expect(picture.querySelector('img')?.getAttribute('src')).toBe('/sample.png');
  expect(picture.getAttribute('aria-hidden')).toBe('true');expect(card.querySelector('button')?.parentElement).toBe(card);
});
it('does not register unsupported or missing image sources; avoids interpreting arbitrary CSS',()=>{
  for(const props of [
    {layers:[{kind:'image' as const,value:'missing'}]},
    {layers:[{kind:'image' as const,value:'pic:a',position:'top'}]},
    {layers:[{kind:'image' as const,value:'pic:a',scale:1.1}]},
    {layers:[{kind:'image' as const,value:'pic:a',opacity:2}]},
    {layers:[{kind:'image' as const,value:'pic:a'},{kind:'solid' as const,value:'#ff0000'}]},
    {states:{active:{layers:[{kind:'image' as const,value:'pic:a'}]}}},
  ])expect(cardPicture(ctx,make(props))).toEqual({attributes:' data-ui-host-intent="card"',html:''});
});
