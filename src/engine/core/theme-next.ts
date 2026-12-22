import { compositeLayer, contrastRatio, parseColor, toHex, type Rgba } from './color';
import { SYSTEM_DEFAULT_PRIMARY } from './theme-defaults';
import type { ThemeDef, ThemeNodeName } from '../types/theme';

export type Color = Readonly<Rgba>;
export function read(value?: string): Color | undefined {
  if (!value) return;
  const c = parseColor(value);
  if (c && Object.values(c).every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return c;
}
export function hex(c: Color) {
  return toHex(c) + (c.a === 1 ? '' : Math.round(c.a * 255).toString(16).padStart(2,'0'));
}
const linear = (x:number) => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
const encode = (x:number) => x <= .0031308 ? 12.92*x : 1.055*x**(1/2.4)-.055;
export function lab(c:Color) {
  const [r,g,b] = [c.r,c.g,c.b].map(linear);
  const l = Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
  const m = Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
  const s = Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return { l:.2104542553*l+.793617785*m-.0040720468*s,
    a:1.9779984951*l-2.428592205*m+.4505937099*s,
    b:.0259040371*l+.7827717662*m-.808675766*s, alpha:c.a };
}
type Lab = ReturnType<typeof lab>;
export function fromLab({l:L,a,b,alpha}:Lab):Color {
  // Reduce chroma along a constant hue ray until the result fits sRGB.
  let lo=0, hi=1, scale=1;
  for(let i=0;;i++) {
    const l=(L+scale*(.3963377774*a+.2158037573*b))**3;
    const m=(L-scale*(.1055613458*a+.0638541728*b))**3;
    const s=(L-scale*(.0894841775*a+1.291485548*b))**3;
    const rgb=[4.0767416621*l-3.3077115913*m+.2309699292*s,
      -1.2684380046*l+2.6097574011*m-.3413193965*s,
      -.0041960863*l-.7034186147*m+1.707614701*s];
    const fits=rgb.every(x=>x>=-1e-6 && x<=1.000001);
    if ((fits && i===0) || i===16) {
      const [r,g,b]=rgb.map(x=>encode(Math.min(1,Math.max(0,x))));
      return {r,g,b,a:alpha};
    }
    if(fits) lo=scale; else hi=scale;
    scale=(hi+lo)/2;
  }
}
export function lch(c:Color) {
  const {l,a,b,alpha}=lab(c), chroma=Math.hypot(a,b);
  return {l,c:chroma,h:chroma<1e-6?null:(Math.atan2(b,a)*180/Math.PI+360)%360,alpha};
}
export function distance(x:Color,y:Color) {
  const a=lab(x), b=lab(y);
  return Math.hypot(a.l-b.l,a.a-b.a,a.b-b.b);
}
export function mix(x:Color,y:Color,t:number) {
  const a=lab(x), b=lab(y);
  const lerp=(v:number,w:number)=>v+(w-v)*t;
  return fromLab({l:lerp(a.l,b.l),a:lerp(a.a,b.a),b:lerp(a.b,b.b),alpha:lerp(a.alpha,b.alpha)});
}
export function foreground(samples:readonly Color[], preferred?:string, target=4.5, fixed=false) {
  const candidates=[preferred,'#172033','#ffffff','#000000'].filter((x):x is string=>!!read(x));
  const known=samples.length>0 && samples.every(c=>c.a===1);
  let text=candidates[0], ratio=0;
  for(const candidate of candidates) {
    const ink=read(candidate)!;
    const score=known?Math.min(...samples.map(bg=>contrastRatio(compositeLayer(bg,ink),bg))):0;
    if(score>ratio){ratio=score;text=candidate;}
    if(fixed || score>=target) break;
  }
  return {text,ratio,target,known,protect:!fixed && ratio<target,adjusted:text!==preferred};
}
export const defaultRecipe={canvas:.957,panel:.99,chroma:.032,step:.08,contrast:4.5};
export type Recipe=typeof defaultRecipe;
export function recipe(primary:string,second:string,settings=defaultRecipe) {
  const tone=(value:string,l:number,max:number)=>{
    const {h,c}=lch(read(value)!);
    const angle=(h??0)*Math.PI/180, k=Math.min(c,max);
    return hex(fromLab({l,a:k*Math.cos(angle),b:k*Math.sin(angle),alpha:1}));
  };
  const p=(l:number,max=settings.chroma)=>tone(primary,l,max);
  const active=tone(second,.63,.18);
  return {primary,primaryStrong:p(.48,.19),bg:p(settings.canvas),bgAlt:tone(second,settings.canvas-.04,settings.chroma),
    panel:p(settings.panel,.012),panelLight:p(.93),text:p(.23),muted:p(.45),line:p(.69),active,
    highlight:tone(second,.82,.14),success:'#08754f',warning:'#995100',danger:'#be2446',
    accent:second,playerBubble:p(.72,.15),npcBubble:p(.96),
    hover:tone(second,.63+settings.step,.18),disabled:p(.88,.012)};
}
export interface PaletteEntry {
  readonly id:string;
  readonly color:string;
  readonly role?:string;
  readonly enabled?:boolean;
}
export function resolvePalette(entries:readonly PaletteEntry[], reference?:string) {
  const colors=new Map<string,string>();
  const diagnostics:string[]=[];
  let primary:string|undefined;
  for(const item of entries) {
    if(item.enabled===false) continue;
    if(!item.id || colors.has(item.id) || !read(item.color)) {
      diagnostics.push(item.id);
      continue;
    }
    colors.set(item.id,item.color);
    if(item.role==='primary') primary??=item.color;
  }
  if(reference && !colors.has(reference)) diagnostics.push(reference);
  return {colors,diagnostics,primary:(reference && colors.get(reference)) || primary || colors.values().next().value};
}
export type Nodes=Record<ThemeNodeName,string>;
export function resolveColors(local:ThemeDef={},init:ThemeDef={},settings=defaultRecipe) {
  const diagnostics:string[]=[];
  function colors(theme:ThemeDef,label:string) {
    const valid=(value?:string):value is string=>{
      if(value && !read(value)) diagnostics.push(label+' / '+value);
      return !!read(value);
    };
    const explicit:Record<string,string|undefined>={...theme.tokens,...theme.nodes};
    const palette=(theme.palette??[]).filter(valid);
    for(const [key,value] of Object.entries(explicit)) {
      if(!valid(value)) delete explicit[key];
    }
    const anchor=[theme.nodes?.primary,theme.tokens?.primary,...palette].find(valid);
    const second=anchor && palette.find(v=>distance(read(v)!,read(anchor)!)>.06);
    return {explicit,derived:anchor?recipe(anchor,second||anchor,settings):undefined};
  }
  const current=colors(local,'theme'), base=colors(init,'init');
  const system=recipe(SYSTEM_DEFAULT_PRIMARY,SYSTEM_DEFAULT_PRIMARY,settings);
  const sources:Record<string,string>={};
  const nodes={...system};
  for(const key of Object.keys(system) as (keyof typeof system)[]) {
    const options=[current.explicit[key],current.derived?.[key],base.explicit[key],base.derived?.[key],system[key]];
    const index=options.findIndex(v=>read(v));
    nodes[key]=options[index]!;
    sources[key]=['explicit','derived','init-explicit','init','system'][index];
  }
  return {nodes,sources,diagnostics};
}
