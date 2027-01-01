import {word,type Skin} from './skins'

// F, E, D, C, B, A, S, SS, SSS
export const statGrades=['F','E','D','C','B','A','S','SS','SSS']
export type MeterWeights=readonly [number,number,number,number,number,number]
export function validMeterWeights(x:unknown):x is MeterWeights{
 return Array.isArray(x)&&x.length===6&&x.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)&&x.some(n=>n>0)&&Number.isFinite(x.reduce((a,b)=>a+b,0))
}
export const traitNames=['体能','力量','灵巧','感知','思考','交涉']
const tables={
  hp:      [14,16,18,20,23,26,30,34,39],
  defense: [ 0, 0, 1, 1, 2, 2, 3, 4, 5],
  speed:   [ 3, 4, 5, 6, 7, 8, 9,10,12],
  capacity:[ 6, 7, 8, 9,10,11,12,14,16],
  initial: [ 1, 1, 2, 2, 3, 3, 4, 4, 5],
  regen:   [ 1, 1, 1, 1, 1, 2, 2, 2, 3],
  power:   [ 2, 3, 4, 5, 6, 7, 8,10,12],
}
export function rankOf(value:number){
  return Number.isSafeInteger(value)&&value>=0?Math.min(8,Math.floor(value/100)):-1
}
// The encounter keeps the same HP operations and progression scale.
export function compositeCapacity(values:number[],weights:readonly number[]){
  const total=weights.reduce((a,b)=>a+b,0)
  const value=Math.round(values.reduce((sum,v,i)=>sum+v*(weights[i]/total),0))
  return tables.hp[rankOf(value)]
}
export function translateStats(values:number[]){
  const ranks=values.map(rankOf)
  if(ranks.length!==6||ranks.some(n=>n<0))throw Error('六维属性无效')
  const [body,strength,dex,sense,mind,social]=ranks
  const pair=(a:number,b:number)=>Math.round((2*a+b)/3)
  const maxHP=tables.hp[body],maxSCost=tables.capacity[pair(mind,body)]
  const initialSCost=tables.initial[social]
  return {maxHP,defense:tables.defense[pair(body,strength)],speed:tables.speed[pair(dex,sense)],
    maxSCost,initialSCost,sCostRegen:tables.regen[pair(mind,sense)]}
}
export function statHint(s:Skin,v:ReturnType<typeof translateStats>){
  return [[word(s,'生命'),v.maxHP],[word(s,'防御'),v.defense],[word(s,'速度'),v.speed],
    [word(s,'技力'),v.initialSCost+'/'+v.maxSCost],[word(s,'每轮恢复'),'+'+v.sCostRegen]]
    .map(row=>row.join(' ')).join(' · ')
}
export type Effect='伤害'|'护盾'|'治疗量'|'调查力'|'观察力'|'说服力'
// Positive sCost is earned by a productive action; negative sCost is its cost.
export function cardNumbers(rank:number,effect:Effect,percent:number,sCost:number){
  return {effect,amount:Math.round(tables.power[rank]*percent/100),sCost}
}
