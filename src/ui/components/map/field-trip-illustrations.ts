import { fieldTripPictures, tripAvatarPicId, tripItemPicId, tripPropPicId, tripIllustrationSymbols } from '../../../arona-clicker/content/field-trip-pics';
import { renderBuiltinSvg } from '../../../data-services/builtin-svg';
import { renderSelectedPicture } from '../shared/selected-picture';
import type { UIContext } from '../../runtime/context';

export function tripIcon(kind:keyof typeof tripIllustrationSymbols){
 return `<svg class="trip-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${tripIllustrationSymbols[kind]}"/></svg>`;
}
const catalog=new Map(fieldTripPictures.map(picture=>[picture.id,picture]));
/** The registry is the author-selected source. A packaged neutral asset remains
 * available for missing/unselected art even if the route comes from another mod. */
export function tripPicture(ctx:UIContext,ref:string|undefined,fallback:string,cssClass='trip-illustration'):string{
 const attrs=`class="${cssClass}" aria-hidden="true"`;
 const selected=ref??fallback;
 const picture=(id:string)=>renderSelectedPicture(ctx.game.pics.defOf(id),ctx.game.pics.urlOf(id),attrs);
 return picture(selected)||picture(fallback)||(catalog.has(fallback)?renderBuiltinSvg(catalog.get(fallback)!,attrs):'');
}
export function tripActorArt(ctx:UIContext,kind:string,id:string,ref?:string){
 if(kind==='student'||kind==='doubt')return tripPicture(ctx,ref,tripAvatarPicId('student-'+(kind==='doubt'?3:[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%4)));
 if(kind==='enemy')return tripPicture(ctx,ref,tripAvatarPicId('drone'));
 const fallback=tripPropPicId(kind==='openable'?'gate':kind==='information'?'note':kind==='exercise'?'aim':'pin');
 const cssClass=ref&&!ref.startsWith('base:trip-prop(pic):')?'trip-illustration':'trip-icon';
 return tripPicture(ctx,ref,fallback,cssClass);
}
export function tripItemArt(ctx:UIContext,ref?:string){
 return tripPicture(ctx,ref,tripItemPicId(0));
}
