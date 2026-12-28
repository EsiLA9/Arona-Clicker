import { builtinAssetForSource } from '../../../arona-clicker/content/builtin-pictures';
import { renderBuiltinSvg,svgDataUrl } from '../../../data-services/builtin-svg';
import { safePictureUrl,type PicDef } from '../../../data-services/contracts/pic';
import { escapeHtml } from '../../presentation/view-format';

/** Trust the bytes, not an editable declaration's id, source filename or flag. */
export function matchedBuiltinSvg(pic:PicDef|undefined,url:string|undefined) {
  const original=pic?.tintable?builtinAssetForSource(url)?.picture:undefined;
  return original?.tintable?original:undefined;
}
// Only standalone SVG image bytes use a silhouette. PNG/JPEG keep their colors.
function singleInkMask(pic:PicDef|undefined,url:string|undefined):string|undefined {
  if(!pic?.tintable||!safePictureUrl(url)||!/^data:image\/svg\+xml[;,]/i.test(url))return;
  return 'url("'+url.replace(/["\\]/g,ch=>'%'+ch.charCodeAt(0).toString(16))+'") center/contain no-repeat';
}
/** Viewports inside another SVG (world banner / map) cannot contain an HTML span. */
export function svgPictureMask(pic:PicDef|undefined,url:string|undefined,attrs:string):string {
  const mask=singleInkMask(pic,url);
  return mask?'<rect data-pic-theme="" data-pic-id="'+escapeHtml(pic!.id)+'" '+attrs+' fill="currentColor" style="'+escapeHtml('mask:'+mask)+'"/>':'';
}
export function renderSelectedPicture(pic:PicDef|undefined,url:string|undefined,attrs=''):string {
  if(!safePictureUrl(url))return '';
  const known=matchedBuiltinSvg(pic,url);
  if(known)return renderBuiltinSvg(pic && pic.id!==known.id?{...known,id:escapeHtml(pic.id)}:known,attrs);
  const identity=pic?' data-pic-id="'+escapeHtml(pic.id)+'"':'';
  // User artwork remains in the browser's image sandbox. A marked custom
  // vector opts into a single-ink silhouette, never innerHTML from the pack.
  const mask=singleInkMask(pic,url);
  if(mask) {
    return '<span data-pic-theme=""'+identity+' '+attrs+' style="'+escapeHtml('display:inline-block;background-color:currentColor;mask:'+mask)+'"></span>';
  }
  return '<img'+identity+' '+attrs+' alt="" src="'+escapeHtml(url)+'">';
}

// Background-image does not inherit the host's color or custom properties.
// Resolve just the variables used by this graphic. Keep one recent rendering
// per graphic: no colored variants are registered, written or added to a save.
const lastPaint=new WeakMap<object,{key:string;url:string}>();
const tokens=new WeakMap<object,readonly string[]>();
const customPaint=new WeakMap<PicDef,{source:string;color:string;url:string}>();
function maskedPictureUrl(pic:PicDef,url:string,scope:Element):string {
  const color=getComputedStyle(scope).color;
  if (!color||!/^[#a-z0-9.,%()\s+/-]+$/i.test(color))return url;
  const cached=customPaint.get(pic);
  if(cached?.source===url&&cached.color===color)return cached.url;
  // Use only numeric intrinsic geometry; the supplied XML is never inserted
  // into the document, parsed for elements, or executed.
  let w=100,h=100;
  try{
    const comma=url.indexOf(',');
    const head=(/;base64,/i.test(url.slice(0,comma+1))?atob(url.slice(comma+1,comma+1+8192)):decodeURIComponent(url.slice(comma+1,comma+1+8192))).match(/<svg\b[^>]*>/i)?.[0]??'';
    const size=head.match(/\bviewBox\s*=\s*["']([^"']+)["']/)?.[1].trim().split(/[\s,]+/).map(Number);
    if(size?.length===4&&size[2]>0&&size[3]>0&&size.every(Number.isFinite)){w=size[2];h=size[3];}
  }catch{/* A valid image request can still use its square fallback viewport. */}
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'"><defs><mask id="alpha" mask-type="alpha"><image width="'+w+'" height="'+h+'" href="'+escapeHtml(url)+'"/></mask></defs><rect width="100%" height="100%" mask="url(#alpha)" fill="'+color+'"/></svg>';
  const painted=svgDataUrl(svg);
  customPaint.set(pic,{source:url,color,url:painted});
  return painted;
}
export function selectedPictureUrl(pic:PicDef|undefined,url:string|undefined,scope:Element):string|undefined {
  if(!safePictureUrl(url))return undefined;
  const known=matchedBuiltinSvg(pic,url);
  if(!known)return pic?.tintable && /^data:image\/svg\+xml[;,]/i.test(url)?maskedPictureUrl(pic,url,scope):url;
  let names=tokens.get(known);
  if(!names){
    names=[...new Set(Array.from(known.svg.matchAll(/var\((--[\w-]+)/g),m=>m[1]))];
    if(/currentColor/i.test(known.svg))names=[...names,'color'];
    tokens.set(known,names);
  }
  const style=getComputedStyle(scope);
  const values=names.map(name=>{
    const value=style.getPropertyValue(name).trim();
    // No CSS declarations, URL, markup, or arbitrary author strings enter SVG.
    return /^[#a-z0-9.,%()\s+/-]+$/i.test(value) && !/url\(/i.test(value)
      && (typeof CSS==='undefined'||!CSS.supports||CSS.supports('color',value))?name+':'+value:'';
  }).filter(Boolean).join(';');
  if(!values)return url;
  const last=lastPaint.get(known);if(last?.key===values)return last.url;
  const painted=svgDataUrl(known.svg.replace(/<svg\b[^>]*>/,root=>root+'<style>:root{'+values+'}</style>'));
  lastPaint.set(known,{key:values,url:painted});
  return painted;
}
