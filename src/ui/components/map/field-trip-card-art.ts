import {tripWord,type TripSkin} from '../../../arona-clicker/contracts/map/field-trip-presentation';
import type { FieldTripCard } from '../../../arona-clicker/contracts/map/field-trip';

/** Visual families represent the declared effect, not a second set of gameplay rules. */
export type TripCardArtFamily = 'damage' | 'shield' | 'heal' | 'investigate' | 'observe' | 'persuade' | 'energy' | 'interrupt' | 'neutral';

const glyphs: Record<TripCardArtFamily,string> = {
  damage: 'M32 4v17m0 22v17M4 32h17m22 0h17 M32 11a21 21 0 1 0 .1 0M28 32h8m-4-4v8',
  shield: 'M32 6 53 14v16Q52 47 32 58 12 47 11 30V14ZM22 31l7 7 14-16',
  heal: 'M9 19h46v33H9ZM23 19v-8h18v8M32 27v16m-8-8h16',
  investigate: 'M26 8a18 18 0 1 0 .1 0M39 39l17 17M17 25q1-8 10-9M46 11h10m-5-5v10',
  observe: 'M4 32Q32-3 60 32Q32 67 4 32ZM32 22a10 10 0 1 0 .1 0M32 7v5m-18 2 3 4m33-4-3 4',
  persuade: 'M7 12h43v30H27L15 52V42H7ZM18 23h21M18 31h13m10 19h7l9 7V25',
  energy: 'M21 7h27L33 28h14L16 58l9-23H12Z',
  interrupt: 'M8 8h48v48H8ZM20 20l24 24m-24 0 24-24',
  neutral: 'M9 32h46M32 9v46M16 16h32v32H16Z',
};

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

/** Adapted from the Afterclass diagram card art. No dependency on the
 * prototype runtime, external images or authored executable SVG data. */
export function renderTripCardArt(family:TripCardArtFamily):string {
  return `<svg aria-hidden="true" viewBox="0 0 160 84" fill="none" stroke="currentColor">
    <path d="M0 80 80 0M15 84 99 0M63 84 147 0M85 84 160 9" opacity=".09" stroke-width="10"/>
    <circle cx="80" cy="42" r="38" stroke-dasharray="2 4" opacity=".5"/>
    <circle cx="80" cy="42" r="32" fill="currentColor" fill-opacity=".08" stroke-opacity=".3"/>
    <path d="${glyphs[family]}" transform="translate(48 10)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M9 42h24m94 0h24M21 37v10m118-10v10" opacity=".65" stroke-width="2"/>
  </svg>`;
}
