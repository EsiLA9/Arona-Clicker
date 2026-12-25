import type { FieldTripDef } from '../../../data-services/contracts/field-trip';

export interface TripCardSourceContext {
  readonly characterId:string;
  readonly equippedGear:readonly {readonly id:string;readonly name:string}[];
  readonly learnedSkillIds:readonly string[];
}

/** Resolve the same finite card catalog for character preview and departure, from actual possession. */
export function resolveTripCardSources(def:FieldTripDef,context:TripCardSourceContext):{cards:string[];sources:Record<string,string>}{
  const allowed = new Set(def.party.cardIds);
  const cards:string[]=[];
  const sources:Record<string,string>={};
  for(const card of def.cards){
    if(card.kind==='intent'||!allowed.has(card.id))continue;
    const names:string[]=[];
    if(card.innate===true||card.innate===undefined&&!card.characterIds&&!card.gearIds&&!card.skillIds) names.push('固有');
    if(card.characterIds?.includes(context.characterId)) names.push('角色固有');
    for(const gear of context.equippedGear) if(card.gearIds?.includes(gear.id)) names.push('装备 · '+gear.name);
    for(const skill of context.learnedSkillIds) if(card.skillIds?.includes(skill)) names.push('已习得技能 · '+skill);
    if(!names.length)continue;
    cards.push(card.id);
    sources[card.id]=[...new Set(names)].join(' / ');
  }
  return {cards,sources};
}
