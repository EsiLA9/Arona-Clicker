import type {UIContext} from '../../runtime/context';
import {profileSky as skyline} from '../../../arona-clicker/content/other-pics';
import {renderCatalogPicture} from '../shared/catalog-picture';
export const profileSky=(ctx:UIContext)=>renderCatalogPicture(ctx,skyline,'class="next-contact-sky" aria-hidden="true"');
/** Same five-point geometry for earned and unearned stars; the curve supplies capacity. */
export function studentStars(stars:number,maximum=stars):string{
  const count=Math.max(stars,maximum),label='星级 '+stars+(count>0?' / '+count:'');
  const star=(filled:boolean)=>'<svg viewBox="0 0 24 24" aria-hidden="true" class="'+(filled?'is-earned':'is-empty')+'"><path d="M12 2.4 14.82 8.12 21.13 9.04 16.57 13.49 17.65 19.78 12 16.81 6.35 19.78 7.43 13.49 2.87 9.04 9.18 8.12Z" stroke-linejoin="round" stroke-width="1.5"/></svg>';
  const content=count>7?star(stars>0)+'<small>'+stars+' / '+count+'</small>':count>0?Array.from({length:count},(_,i)=>star(i<stars)).join(''):'<small>0</small>';
  return '<strong class="next-contact-stars" role="img" aria-label="'+label+'" title="'+label+'">'+content+'</strong>';
}
export function affectionBadge(level:number):string{
  const label='好感等级 '+level;
  return `<span class="next-contact-affection" role="img" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 41C20 38 3 26 3 15A11.5 11.5 0 0 1 24 8A11.5 11.5 0 0 1 45 15C45 26 28 38 24 41Z" fill="currentColor" stroke="white" stroke-width="3" stroke-linejoin="round"/></svg>
    <b>${level}</b></span>`;
}
