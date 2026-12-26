import {css,literal,over,toLch,fromLch,mixPerceptual} from '../../engine/theme-next/color';
import {chooseInk} from '../../engine/theme-next/foreground';
import {checked,type Color,type Scheme} from '../../engine/theme-next/types';

const white=literal('#ffffff'), navy=literal('#294561'), lemon=literal('#ffe83f');

type Paint = Readonly<Record<string,string>>;
type NativeColors={paint:Paint;canvas:Color;paper:Color;surface:Color};
const schemePaint=new WeakMap<Scheme,NativeColors>();
/** One pure semantic projection per effective Scheme. Cached by actual scheme identity. */
export function resolveNativeColors(scheme:Scheme):NativeColors {
  const cached=schemePaint.get(scheme);
  if(cached)return cached;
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
  const surface=readable('surface',composite(paper,roles.panelLight.value),roles.text.value,true);
  const link=readInk(paper,roles.primary.value);
  put('link',link.plate?readInk(paper,roles.text.value).color:link.color);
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
  const result=Object.freeze({paint:Object.freeze(vars),paper,canvas,surface});
  schemePaint.set(scheme,result);
  return result;
}

export function buildNextSchemePaint(scheme:Scheme):Paint{return resolveNativeColors(scheme).paint;}
