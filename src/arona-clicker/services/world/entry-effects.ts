import type { EntryEffectDef } from '../../../data-services/contracts/world';

/** Declaration order is observable: evaluate each condition after the prior block's effects. */
export function applyEntryEffects(definitions: readonly EntryEffectDef[]|undefined, first:boolean,
  evaluate:(condition:NonNullable<EntryEffectDef['condition']>)=>boolean,
  apply:(effects:EntryEffectDef['effects'])=>void):void {
  for(const definition of definitions??[]){
    if(definition.first&&!first)continue;
    if(definition.condition&&!evaluate(definition.condition))continue;
    apply(definition.effects);
  }
}
