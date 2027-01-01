import type {ChoiceReceipt,DialogueLine} from './engine'
import type {Episode} from './roaming-content'

export const pacing={
 travel:[5,0,'前行'],arrival:[2,0,'环顾'],discover:[2,0,'发现'],body:[4,3,'继续'],
 choice:[3,0,'回应'],pickup:[3,0,'收下'],play:[4,2,'行动'],enemy:[3,2,'应对'],special:[5,2,'使用'],
 check:[2,0,'检定'],result:[3,0,'确认'],reward:[2,0,'收下'],team:[3,0,'回应'],echo:[4,0,'回想']
} as const
export type Phase=keyof typeof pacing
export type Pace={taps?:number;cost?:number;verb?:string}
export type Cue={phase:Phase;line:number;total:number;done:number;cost:number;verb:string;selected?:number;options?:string[]}
export type Receipt={checkOpponent?:import('./roaming-check').CheckOpponent;checkCard?:import('./roaming-check').CheckCardLine;check?:import('./roaming-check').Check;choiceReceipt?:ChoiceReceipt;row:DialogueLine;kind:string;stat?:number;growth?:import('./roaming').GrowthFeedback;phase:'team'|'reward'|'echo'|'result'|'check'}
export function cue(phase:Phase,line:number,e?:Episode,base:Pace={},override?:Pace):Cue{
 const [taps,cost,verb]=pacing[phase]
 const config={taps,cost,verb,...base,...e?.pace?.[phase],...override}
 return {phase,line,total:Math.max(1,Math.min(32,Math.round(Number.isFinite(config.taps)?config.taps:taps))),cost:Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.round(Number.isFinite(config.cost)?config.cost:cost))),verb:config.verb||verb,done:0}
}
export function validCue(c:Cue){
 return !!c&&Object.hasOwn(pacing,c.phase)&&Number.isSafeInteger(c.line)&&c.line>=0&&Number.isSafeInteger(c.total)&&c.total>=1&&c.total<=32&&
  Number.isSafeInteger(c.cost)&&c.cost>=0&&typeof c.verb==='string'&&Number.isSafeInteger(c.done)&&c.done>=0&&c.done<c.total&&
  (c.options===undefined||Array.isArray(c.options)&&c.options.every(x=>typeof x==='string'))&&
  (c.selected===undefined||Number.isSafeInteger(c.selected)&&c.selected>=0&&c.selected<(c.options?.length??0))
}
