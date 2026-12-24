import type { UIContext } from '../runtime/context';
import { css, literal, over, toLch, fromLch, mixPerceptual } from '../../engine/theme-next/color';
import { chooseInk } from '../../engine/theme-next/foreground';
import { checked, type Color } from '../../engine/theme-next/types';

const white=literal('#ffffff'), navy=literal('#294561'), lemon=literal('#ffe83f');

/** Shared semantic colors for Next game roots and their portals. No geometry or Legacy aliases. */
export function buildNextPagePaint(ctx: UIContext): Readonly<Record<string,string>> {
  const scheme=ctx.next?.root;
  if(!scheme)throw Error('Next game paint requires a Next UI context');
  const roles=scheme.roles, vars:Record<string,string>={};
  const put=(name:string,color:Color)=>{vars['--game-'+name]=css(color);};
  const composite=(base:Color,paint:Color)=>checked(over(base,paint));
  const readInk=(fill:Color,ink:Color)=>chooseInk({colors:[fill],confidence:'known',causes:[]},ink,scheme.recipe.textMin);
  const readable=(name:string,fill:Color,preferred=roles.text.value,withMuted=false)=>{
    const ink=readInk(fill,preferred), effective=ink.plate??fill;
    put(name,effective);put(name+'-ink',ink.color);
    if(withMuted){const muted=readInk(effective,roles.muted.value);put(name+'-muted',muted.plate?ink.color:muted.color);}
    return effective;
  };
  const canvas=readable('canvas',composite(white,roles.bg.value));
  const paper=readable('paper',composite(canvas,roles.panel.value),roles.text.value,true);
  readable('surface',composite(paper,roles.panelLight.value),roles.text.value,true);
  readable('accent',composite(paper,roles.primaryStrong.value));
  readable('active',composite(paper,roles.active.value));
  readable('success',composite(paper,roles.success.value));
  readable('warning',composite(paper,roles.warning.value));
  put('line',roles.line.value);
  put('primary',roles.primary.value);
  put('shadow',{...roles.text.value,a:.12});
  put('scrim',{...roles.text.value,a:.4});

  // Preserve the HUD's dark, low-chroma navy character while following actual palette hue.
  const base=checked(toLch(navy)), anchor=checked(toLch(roles.primary.value));
  const dark=checked(fromLch({...base,h:anchor.h??base.h,alpha:1}));
  const hudStart=checked(mixPerceptual(paper,white,.7));
  const hudEnd=composite(paper,{...dark,a:.13});
  const title=chooseInk({colors:[paper,hudStart,hudEnd],confidence:'known',causes:[]},dark,scheme.recipe.textMin);
  put('title',title.color);
  put('title-emphasis',roles.highlight.origin.method==='explicit'?roles.highlight.value:lemon);
  put('hud-start',hudStart);put('hud-end',hudEnd);
  readable('hud-round',dark,white);
  readable('hud-round-hover',checked(mixPerceptual(dark,white,.14)),white);
  readable('hud-hover',composite(paper,{...dark,a:.12}),dark);
  put('hud-shadow',{...dark,a:.22});
  return Object.freeze(vars);
}

export function applyNextPagePaint(host:HTMLElement,vars:Readonly<Record<string,string>>):void {
  for(const key of Array.from(host.style)){
    if(key.startsWith('--game-')&&!Object.prototype.hasOwnProperty.call(vars,key))host.style.removeProperty(key);
  }
  for(const [key,value] of Object.entries(vars)){
    if(key.startsWith('--game-')&&host.style.getPropertyValue(key)!==value)host.style.setProperty(key,value);
  }
}

/** The owning page retains the actual element; the marker is for scoped CSS, not global lookup. */
export function paintNextPagePortal(panel:HTMLElement,vars:Readonly<Record<string,string>>,pageKey:string):HTMLElement|undefined {
  const root=panel.closest<HTMLElement>('.app-modal');
  if(!root)return;
  root.dataset.nextPagePortal=pageKey;
  applyNextPagePaint(root,vars);
  return root;
}