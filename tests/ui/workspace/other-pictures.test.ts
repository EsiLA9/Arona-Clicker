// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import { otherPictures,profileSky,contactHero,areaMapPictures,areaMapGlyphs } from '../../../src/arona-clicker/content/other-pics';
import { svgDataUrl } from '../../../src/data-services/builtin-svg';
import { renderCatalogPicture } from '../../../src/ui/components/shared/catalog-picture';
import { renderAreaMapNode } from '../../../src/ui/components/map/area-map-workspace';
import type { PicDef } from '../../../src/data-services/contracts/pic';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { AreaMapNodeView } from '../../../src/arona-clicker/contracts/world/area-map-query';
import type { AreaMapSession } from '../../../src/ui/workspace/area-map-session';
import { escapeHtml } from '../../../src/ui/presentation/view-format';

const defs=(entries:PicDef[])=>{
  const pics=new Map(entries.map(p=>[p.id,p]));
  return {game:{pics:{defOf:(id:string)=>pics.get(id),urlOf:(id:string)=>pics.get(id)?.src}},escapeHtml} as unknown as UIContext;
};
const pic=(source:typeof profileSky):PicDef=>({...source,src:svgDataUrl(source.svg)});
const parse=(html:string)=>{const host=document.createElement('div');host.innerHTML=html;return host};
const picture=(html:string)=>parse(html).querySelector('[data-pic-id]');
const session={sessionId:'picture-test',currentMapId:'base:area-map:test',revision:0,selectedNodeId:'a'} as AreaMapSession;
const node=(iconPicId?:string)=>({id:'a',name:'Office',position:{x:15,y:20},ready:true,current:true,
  existenceKnown:true,nameKnown:true,utilityKnown:true,conditionKnown:true,functionCount:0,functionalities:[],
  appearance:{art:{kind:'picture',picId:iconPicId??areaMapPictures.home.id},size:40,shadow:{height:8,width:30},ring:{style:'solid',width:1.5,gap:6}}}) as AreaMapNodeView;

it('each additional reusable picture is unique and identifies its paint behaviour',()=>{
  expect(otherPictures).toHaveLength(19);
  expect(new Set(otherPictures.map(p=>p.id)).size).toBe(19);
  expect(profileSky.tintable).toBe(true);
  expect(contactHero.tintable).toBeUndefined();
  for(const asset of otherPictures){
    const xml=new DOMParser().parseFromString(asset.svg,'image/svg+xml');
    expect(xml.documentElement.tagName).toBe('svg');
    expect(xml.querySelector('script,foreignObject')).toBeNull();
  }
});
it('catalog fallback and registered trusted art share the same geometry, while authored replacements win',()=>{
  const fallback=picture(renderCatalogPicture(defs([]),profileSky));
  expect(fallback?.getAttribute('data-pic-id')).toBe(profileSky.id);
  const original=picture(renderCatalogPicture(defs([pic(profileSky)]),profileSky));
  expect(original?.getAttribute('data-pic-theme')).toBe('');
  expect(original?.innerHTML).toBe(fallback?.innerHTML);
  const replacement='data:image/png;base64,cGljdHVyZQ==';
  const modified=picture(renderCatalogPicture(defs([{...pic(profileSky),src:replacement,tintable:false}]),profileSky));
  expect(modified?.getAttribute('src')).toBe(replacement);
  expect(modified?.getAttribute('data-pic-id')).toBe(profileSky.id);
});
it('semantic map symbol and a selected Pic share the original graph path and stateful CSS, without replacing interactive geometry',()=>{
  const ctx=defs([pic(areaMapPictures.flag)]);
  const fallback=parse('<svg>'+renderAreaMapNode({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},session,node())+'</svg>');
  expect(fallback.querySelector('[data-map-art-missing]')?.getAttribute('data-map-art-missing')).toBe(areaMapPictures.home.id);
  expect(fallback.querySelector('circle.area-map-node__point')).toBeTruthy();
  const selected=parse('<svg>'+renderAreaMapNode({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},session,node(areaMapPictures.flag.id))+'</svg>');
  const path=selected.querySelector('svg[data-pic-id]')!;
  expect(path.getAttribute('data-pic-id')).toBe(areaMapPictures.flag.id);
  expect(path.querySelector('path')?.getAttribute('d')).toBe(areaMapGlyphs.flag);
  expect(path.hasAttribute('data-pic-theme')).toBe(true);
  expect(selected.querySelector('[data-area-map-node]')?.getAttribute('data-current')).toBe('true');
  expect(selected.querySelector('.area-map-node__ring')).not.toBeNull();
  expect(selected.querySelector('.area-map-node__shadow')).not.toBeNull();
});

it('replacing a map symbol Pic changes the default material without changing node identity or hit area',()=>{
  const replacement='data:image/png;base64,cGljdHVyZQ==';
  const ctx=defs([{...pic(areaMapPictures.home),src:replacement,tintable:false}]);
  const view=parse('<svg>'+renderAreaMapNode({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},session,node())+'</svg>');
  expect(view.querySelector('image')?.getAttribute('href')).toBe(replacement);
  expect(view.querySelector('image')?.getAttribute('data-pic-id')).toBe(areaMapPictures.home.id);
  expect(view.querySelector('circle.area-map-node__point')).toBeTruthy();
  expect(view.querySelector('[data-area-map-node]')?.getAttribute('data-area-map-node')).toBe('a');
  expect(view.querySelector('.area-map-node__hit')).not.toBeNull();
});

it('allows a fixed stock image to opt into single-ink rendering in an inline map, without inserting its document',()=>{
  const source=pic(contactHero);
  const ctx=defs([{...source,tintable:true}]);
  const map=parse('<svg>'+renderAreaMapNode({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},session,node(source.id))+'</svg>');
  expect(map.querySelector('rect[data-pic-theme]')?.getAttribute('data-pic-id')).toBe(source.id);
  expect(map.querySelector('[data-area-map-node]')).not.toBeNull();
});
