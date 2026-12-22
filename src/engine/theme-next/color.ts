/** Next numeric boundary. RGB is unpremultiplied sRGB in [0,1]; no intermediate quantization. */
import { compositeLayer, contrastRatio } from '../core/color';
import { checked,fail,ok,type Color,type Location,type Result } from './types';
const loc:Location={ownerId:'theme-math',path:'color'};
const unit=(v:number)=>Number.isFinite(v)&&v>=0&&v<=1;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export const validColor = (c:Color):boolean => !!c && [c.r,c.g,c.b,c.a].every(unit);
export function parseLiteral(hex:string,at=loc):Result<Color> {
  if(typeof hex!=='string'||!/^#(?:[a-f0-9]{6}|[a-f0-9]{8})$/i.test(hex)) return fail('invalid-literal',at,[String(hex)]);
  const n=(i:number)=>parseInt(hex.slice(i,i+2),16)/255;
  return ok({r:n(1),g:n(3),b:n(5),a:hex.length===9?n(7):1});
}
export function serialize(color:Color,at=loc):Result<string> {
  if(!validColor(color)) return fail('invalid-color',at);
  const n=(v:number)=>Math.round(v*255).toString(16).padStart(2,'0');
  return ok('#'+n(color.r)+n(color.g)+n(color.b)+(color.a===1?'':n(color.a)));
}
export const literal=(hex:string):Color=>checked(parseLiteral(hex));
/** Use rgba for CSS to avoid quantizing during render; only serialize at storage or for human display. */
export function css(c:Color):string {
  if(!validColor(c)) throw Error('invalid-color at css');
  return `rgba(${c.r*255}, ${c.g*255}, ${c.b*255}, ${c.a})`;
}
const linear=(x:number)=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const encoded=(x:number)=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
type Lab={l:number;a:number;b:number;alpha:number};
export type Lch={l:number;c:number;h:number|null;alpha:number};
/** OKLab forward transform (Björn Ottosson's published matrices). */
function lab(c:Color):Lab {
  const r=linear(c.r),g=linear(c.g),b=linear(c.b);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return {l:.2104542553*l+.793617785*m-.0040720468*s,
    a:1.9779984951*l-2.428592205*m+.4505937099*s,
    b:.0259040371*l+.7827717662*m-.808675766*s,alpha:c.a};
}
function toPolar(v:Lab):Lch {
  const c=Math.hypot(v.a,v.b);
  return {l:clamp(v.l),c:c<1e-6?0:c,h:c<1e-6?null:(Math.atan2(v.b,v.a)*180/Math.PI+360)%360,alpha:v.alpha};
}
export function toLch(color:Color,at=loc):Result<Lch> {
  return validColor(color)?ok(toPolar(lab(color))):fail('invalid-color',at);
}
export function fromLch({l,c,h,alpha}:Lch,at=loc):Result<Color> {
  if(!unit(l)||!Number.isFinite(c)||c<0||!unit(alpha)||
    !(h===null?c===0:Number.isFinite(h)&&h>=0&&h<360)) return fail('invalid-lch',at);
  const angle=(h??0)*Math.PI/180;
  const rgb=(chroma:number)=>{
    const a=chroma*Math.cos(angle),b=chroma*Math.sin(angle);
    const x=(l+.3963377774*a+.2158037573*b)**3;
    const y=(l-.1055613458*a-.0638541728*b)**3;
    const z=(l-.0894841775*a-1.291485548*b)**3;
    return [4.0767416621*x-3.3077115913*y+.2309699292*z,
      -1.2684380046*x+2.6097574011*y-.3413193965*z,
      -.0041960863*x-.7034186147*y+1.707614701*z];
  };
  const fits=(rgb:number[])=>rgb.every(x=>x>=-1e-7&&x<=1+1e-7);
  // An sRGB color never has OKLCH chroma > 1. Bracket extreme finite input without overflow.
  let high=Math.min(c,1),low=0;
  let result=rgb(high);
  if(!fits(result)){
    result=rgb(0);
    for(let n=0;n<32;n++){
      const mid=(low+high)/2,probe=rgb(mid);
      if(fits(probe)){low=mid;result=probe;}else high=mid;
    }
  }
  const [r,g,b]=result.map(x=>clamp(encoded(clamp(x))));
  return ok({r,g,b,a:alpha});
}
/** Interpolate OKLab channels and alpha independently (unpremultiplied). Endpoints exact. */
export function mixPerceptual(x:Color,y:Color,t:number,at=loc):Result<Color>{
  if(!validColor(x)||!validColor(y)||!unit(t)) return fail('invalid-mix',at);
  if(t===0)return ok(x);if(t===1)return ok(y);
  const a=lab(x),b=lab(y),mix=(v:number,w:number)=>v+(w-v)*t;
  return fromLch(toPolar({l:mix(a.l,b.l),a:mix(a.a,b.a),b:mix(a.b,b.b),alpha:mix(a.alpha,b.alpha)}),at);
}
export function distance(x:Color,y:Color,at=loc):Result<number>{
  if(!validColor(x)||!validColor(y))return fail('invalid-color',at);
  const a=lab(x),b=lab(y);
  return ok(Math.hypot(a.l-b.l,a.a-b.a,a.b-b.b));
}
export function over(back:Color,source:Color,opacity=1,at=loc):Result<Color>{
  return validColor(back)&&validColor(source)&&unit(opacity)?ok(compositeLayer(back,source,opacity)):fail('invalid-composite',at);
}
export function contrast(fg:Color,bg:Color,at=loc):Result<number>{
  if(!validColor(fg)||!validColor(bg)||bg.a!==1)return fail('unknown-contrast',at);
  return ok(contrastRatio(compositeLayer(bg,fg),bg));
}
