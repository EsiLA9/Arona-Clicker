import type { PicDef } from './contracts/pic';

/** Product-authored vector, before packaging. Never construct these from imported markup. */
export interface BuiltinSvgPicture {
  id:string; label:string; role:NonNullable<PicDef['role']>; svg:string; tintable?:boolean;
}
export function svgDataUrl(svg:string):string {
  const bytes=new TextEncoder().encode(svg);
  let binary='';
  for(let i=0;i<bytes.length;i+=0x2000) binary+=String.fromCharCode(...bytes.subarray(i,i+0x2000));
  return 'data:image/svg+xml;base64,'+btoa(binary);
}

/** attrs are trusted template attributes; escape every interpolated value at the caller. */
export function renderBuiltinSvg(picture:BuiltinSvgPicture,attrs=''):string {
  return picture.svg.replace('<svg',()=>'<svg data-pic-id="'+picture.id+'"'+(picture.tintable?' data-pic-theme=""':'')+(attrs?' '+attrs:''));
}
