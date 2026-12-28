import { parsePicId, type PicDef } from '../../data-services/contracts/pic';
import { svgDataUrl, type BuiltinSvgPicture } from '../../data-services/builtin-svg';
import { worldPictures } from './world-pics';
import { fieldTripPictures } from './field-trip-pics';
import { otherPictures } from './other-pics';

// Only these product-authored bytes are trusted for inline rendering. Imported
// files, even when they claim the same Pic ID or filename, are still images.
export const builtinPictures:readonly BuiltinSvgPicture[]=[...worldPictures,...fieldTripPictures,...otherPictures];
export const builtinPictureAssets=builtinPictures.map(picture=>{
  const ref=parsePicId(picture.id);
  if(!ref||ref.mod!=='base'||![ref.type,ref.id].every(part=>/^[a-z0-9][a-z0-9_-]*$/.test(part))) throw new Error('Invalid built-in picture ID: '+picture.id);
  return {picture,sourceUrl:svgDataUrl(picture.svg),packagePath:'images/art/'+ref.type+'/'+ref.id+'.svg'};
});
export const builtinPicDefs:PicDef[]=builtinPictureAssets.map(({picture:p,sourceUrl})=>({
  id:p.id,src:sourceUrl,label:p.label,role:p.role,...(p.tintable?{tintable:true}:{}),
}));
const bySource=new Map(builtinPictureAssets.map(a=>[a.sourceUrl,a]));
export const builtinAssetForSource=(source:string|undefined)=>source?bySource.get(source):undefined;
