import {rankOf,traitNames,statGrades} from './translation'
// Same unit as the training console: each 100 raw points is one rank (F…SSS).
// The teacher has no training record. These are explicit author examples, not student 0.
export const viewpoint={id:'teacher',name:'老师',stats:[265,235,310,385,350,330]} as const
export type Check={viewer:'teacher',dimension:number,raw:number,rank:number,difficulty:number,environment:number,tool:number,helper:number|null,assist:number,luck:number,total:number,outcome:'失手'|'勉强'|'顺利'}
export const helperBonus=(raw:number)=>Math.max(0,Math.min(3,Math.floor(rankOf(raw)/2)))
export function bestHelper(helpers:{id:number,raw:number}[]){return helpers.map(x=>({...x,bonus:helperBonus(x.raw)})).filter(x=>x.bonus>0).sort((a,b)=>b.bonus-a.bonus||a.id-b.id)[0]}
export function judge(stats:readonly number[],dimension:number,difficulty:number,environment:number,tool:number,helpers:{id:number,raw:number}[],luck:number):Check{
 if(stats.length!==6||stats.some(x=>rankOf(x)<0)||!Number.isInteger(dimension)||dimension<0||dimension>=6||!Number.isInteger(luck)||luck< -2||luck>2||![difficulty,environment,tool].every(Number.isFinite))throw Error('老师或行为的判定数据无效')
 const best=bestHelper(helpers)
 const raw=stats[dimension],rank=rankOf(raw),assist=best?.bonus??0,total=rank+environment+tool+assist+luck-difficulty
 return {viewer:'teacher',dimension,raw,rank,difficulty,environment,tool,helper:best?.id??null,assist,luck,total,outcome:total<0?'失手':total<2?'勉强':'顺利'}
}
export function explain(c:Check,names:string[]){return '老师'+traitNames[c.dimension]+' '+statGrades[c.rank]+'（'+c.raw+'）'+' · 环境 '+c.environment+' · 工具 '+c.tool+' · '+(c.helper===null?'独自行动':names[c.helper]+' 协助 +'+c.assist)+' · 运气 '+(c.luck>0?'+':'')+c.luck+' · 难度 '+c.difficulty+' → '+c.outcome}
