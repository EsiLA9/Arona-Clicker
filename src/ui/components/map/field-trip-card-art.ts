import {tripWord,type TripSkin} from '../../../arona-clicker/contracts/map/field-trip-presentation';
import type { FieldTripCard } from '../../../arona-clicker/contracts/map/field-trip';

import { tripCenterPicId, type TripCardArtFamily } from '../../../arona-clicker/content/field-trip-pics';
import type { TripCardArt } from '../../../data-services/contracts/field-trip';
import type { UIContext } from '../../runtime/context';
import {tripPicture} from './field-trip-illustrations';
export type {TripCardArtFamily};

type CardArtSource = Pick<FieldTripCard,'effect'|'effectText'|'gain'>;

export function tripCardArtFamily(card:CardArtSource,skin?:TripSkin):TripCardArtFamily {
  switch(card.effect){
    case '伤害':return 'damage';
    case '护盾':return 'shield';
    case '治疗量':return 'heal';
    case '调查力':return 'investigate';
    case '观察力':return 'observe';
    case '说服力':return 'persuade';
  }
  // The replacement menu and autonomous actions may only have the engine's
  // nominal effect summary. Fall back to its presentation labels, never names
  // authored by a mod, and never use the visual family to decide legality.
  const first=card.effectText?.split(' / ')[0]??'';
  const starts=(key:string)=>first.startsWith(tripWord(skin,key));
  if(starts('伤害'))return 'damage';
  if(starts('调查力'))return 'investigate';
  if(starts('观察力'))return 'observe';
  if(starts('说服力'))return 'persuade';
  if(first.startsWith('恢复'+tripWord(skin,'生命'))||starts('治疗量'))return 'heal';
  if(starts('护盾'))return 'shield';
  if(starts('弱点'))return 'observe';
  if(starts('打断行动'))return 'interrupt';
  if(first.startsWith('恢复'+tripWord(skin,'技力'))||card.gain>0)return 'energy';
  return 'neutral';
}


/** The default background is a presentation type; the center is a separate Pic.
 * Both are composed in one common face, independent of the displayed card size. */
export function renderTripCardArt(ctx:UIContext,family:TripCardArtFamily,art?:TripCardArt):string {
  const background=art?.type??'default';
  return `<span class="trip-card-art-composition" data-trip-art-type="${background}"><svg aria-hidden="true" viewBox="0 0 160 84" fill="none" stroke="currentColor">
    <path d="M0 80 80 0M15 84 99 0M63 84 147 0M85 84 160 9" opacity=".09" stroke-width="10"/>
    <circle cx="80" cy="42" r="38" stroke-dasharray="2 4" opacity=".5"/>
    <circle cx="80" cy="42" r="32" fill="currentColor" fill-opacity=".08" stroke-opacity=".3"/>
    <path d="M9 42h24m94 0h24M21 37v10m118-10v10" opacity=".65" stroke-width="2"/>
  </svg><span class="trip-card-center">${tripPicture(ctx,art?.centerPicId,tripCenterPicId(family),'trip-card-center-picture')}</span></span>`;
}
