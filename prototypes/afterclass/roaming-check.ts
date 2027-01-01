import type {CardContext} from './card-rules'
import type {CardSource} from './training'
import {rankOf,traitNames,statGrades} from './translation'
// Same unit as the training console: each 100 raw points is one rank (F…SSS).
// The teacher has no training record. These are explicit author examples, not student 0.
export const viewpoint={id:'teacher',name:'老师',stats:[265,235,310,385,350,330]} as const
export type CheckPlan={context:CardContext;cardIds:readonly string[];mode?:'silver'|'combo'}
export type CheckCard={id:string;actor:number|'teacher';name:string;description:string;grade:string;stat:number;related?:number;group:string;skill:boolean;rank:number;raw:number;source:CardSource}
export type CheckCardLine=CheckCard & {effect:string}
// A condition, not a combat actor: only the authored requirements, never the result.
export type CheckOpponent={name:string;dimension:number;difficulty:number;mode:'normal'|'silver'|'combo';group:string;required?:string[];rankComparison?:true}
export function validCheckOpponent(x:unknown):x is CheckOpponent{
 if(!x||typeof x!=='object')return false
 const c=x as CheckOpponent
 return typeof c.name==='string'&&typeof c.group==='string'&&Number.isInteger(c.dimension)&&c.dimension>=0&&c.dimension<6&&Number.isFinite(c.difficulty)&&['normal','silver','combo'].includes(c.mode)&&(c.rankComparison===undefined||c.rankComparison===true)&&(c.required===undefined||Array.isArray(c.required)&&c.required.length<=2&&c.required.every(x=>typeof x==='string'))
}
export type Check={rankComparison?:true;mode?:'normal'|'silver'|'combo';cards?:CheckCard[];viewer:'teacher',dimension:number,raw:number,rank:number,difficulty:number,environment:number,tool:number,helper:number|null,assist:number,luck:number,total:number,outcome:'失手'|'勉强'|'顺利'}
export const checkGrade=(rank:number)=>rank<0?'F−':rank>8?'SSS+':statGrades[rank]??String(rank)
export const helperBonus=(raw:number)=>Math.max(0,Math.min(3,Math.floor(rankOf(raw)/2)))
export function bestHelper(helpers:{id:number,raw:number}[]){return helpers.map(x=>({...x,bonus:helperBonus(x.raw)})).filter(x=>x.bonus>0).sort((a,b)=>b.bonus-a.bonus||a.id-b.id)[0]}
export function judge(stats:readonly number[],dimension:number,difficulty:number,environment:number,tool:number,helpers:{id:number,raw:number}[],luck:number,combo=false,cardRank?:number):Check{
 if(stats.length!==6||stats.some(x=>rankOf(x)<0)||!Number.isInteger(dimension)||dimension<0||dimension>=6||!Number.isInteger(luck)||luck< -2||luck>2||![difficulty,environment,tool].every(Number.isFinite))throw Error('老师或行为的判定数据无效')
 const raw=stats[dimension],rank=cardRank??rankOf(raw),base=rank+environment+tool+luck-difficulty
 const result=(n:number)=>n<0?0:combo?n<2?1:2:n===0?1:2
 if(!Number.isInteger(rank)||rank<0||rank>8)throw Error('卡牌评级无效')
 const candidate=bestHelper(helpers)
 const best=candidate&&(combo||result(base+candidate.bonus)>result(base))?candidate:undefined
 const assist=best?.bonus??0,total=base+assist
 return {viewer:'teacher',dimension,raw,rank,difficulty,environment,tool,helper:best?.id??null,assist,luck,total,outcome:(['失手','勉强','顺利'] as const)[result(total)]}
}
export function explain(c:Check,names:string[]){if(c.mode==='silver')return '银弹 · '+(c.cards??[]).map(card=>(card.actor==='teacher'?'老师':names[card.actor])+' '+card.name).join('、')+' → 特殊解法';return '老师'+traitNames[c.dimension]+' '+statGrades[c.rank]+'（'+c.raw+'）'+' · 环境 '+c.environment+' · 工具 '+c.tool+' · '+(c.helper===null?'独自行动':names[c.helper]+' 协助 +'+c.assist)+' · 运气 '+(c.luck>0?'+':'')+c.luck+' · 难度 '+c.difficulty+' → '+c.outcome}

export function validCheckCard(x:unknown):x is CheckCard{
 if(!x||typeof x!=='object')return false
 const c=x as CheckCard
 return [c.id,c.name,c.description,c.grade,c.group].every(x=>typeof x==='string')&&
  (c.actor==='teacher'||Number.isSafeInteger(c.actor)&&c.actor>=0&&c.actor<=2)&&
  Number.isSafeInteger(c.stat)&&c.stat>=0&&c.stat<6&&Number.isSafeInteger(c.rank)&&c.rank>=0&&c.rank<=8&&Number.isSafeInteger(c.raw)&&c.raw>=0&&
  typeof c.skill==='boolean'&&!!c.source&&['base','unique','taught','gear','item','story'].includes(c.source.kind)
}

export function validCheck(x:unknown):x is Check{
 if(!x||typeof x!=='object')return false
 const c=x as Check
 return c.viewer==='teacher'&&Number.isSafeInteger(c.dimension)&&c.dimension>=0&&c.dimension<6&&
  [c.raw,c.rank,c.difficulty,c.environment,c.tool,c.assist,c.luck,c.total].every(Number.isFinite)&&
  ['失手','勉强','顺利'].includes(c.outcome)&&
  (c.mode===undefined||['normal','silver','combo'].includes(c.mode))&&(c.rankComparison===undefined||c.rankComparison===true)&&
  (c.cards===undefined||Array.isArray(c.cards)&&c.cards.length<=2&&c.cards.every(validCheckCard))
}
