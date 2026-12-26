import type {TripCardDef,TripActionDef} from '../../../data-services/contracts/field-trip';

export const tripGrades=['F','E','D','C','B','A','S','SS','SSS'] as const;

/** Evaluated against the departure seat's fixed attributes, never mutable global progression. */
export function tripCardRank(card:TripCardDef,stats?:readonly number[]){
  const parts=(card.rank?.weights??[]).map((weight,stat)=>({stat,weight}))
    .filter(p=>p.weight>0).sort((a,b)=>b.weight-a.weight);
  const maxIndex=card.rank?.scale?card.rank.scale.amounts.length-1:tripGrades.length-1;
  const value=parts.length&&stats?.length===6&&stats.every(n=>Number.isSafeInteger(n)&&n>=0)
    ?Math.floor(parts.reduce((sum,p)=>sum+stats[p.stat]*p.weight,0)/100):undefined;
  const index=value===undefined?-1:Math.min(maxIndex,Math.floor(value/100));
  return {parts,value,index,grade:tripGrades[index]??'',maxIndex};
}

/** Only the explicitly authored action amount changes. No curve means a fixed effect. */
export function tripRankedActions(card:TripCardDef,index:number):readonly TripActionDef[]{
  const scale=card.rank?.scale;
  if(!scale||!Number.isInteger(index)||index<0)return card.actions;
  const amount=scale.amounts[Math.min(index,scale.amounts.length-1)];
  return card.actions.map((action,i)=>i===scale.actionIndex&&'amount' in action?{...action,amount}:action);
}
