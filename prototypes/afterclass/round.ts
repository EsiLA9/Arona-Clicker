import type {cardNumbers,Effect} from './translation'
import type {Buff} from './scene'

type Recipient='self'|'selected'
export type Operation={target:Recipient} & (
  | {type:'damage';amount:number;pierce?:number}
  | {type:'reduce';amount:number;effect:'调查力'|'说服力'}
  | {type:'recover';resource:'hp'|'sCost';amount:number}
  | {type:'applyBuff';buff:Buff;amount:number}
  | {type:'controlAction'}
)
export type Behavior={cost:number;gain?:number;effect?:Effect;actions:Operation[]}

// Cards describe one actual action and a separate energy payment/gain.
export function behaviorOf({effect,amount,sCost}:ReturnType<typeof cardNumbers>,pierce?:number):Behavior{
  const actions:Operation[]=[]
  if(effect==='伤害')actions.push({type:'damage',target:'selected',amount,pierce})
  else if(effect==='护盾')actions.push({type:'applyBuff',target:'selected',buff:'shield',amount})
  else if(effect==='观察力')actions.push({type:'applyBuff',target:'selected',buff:'weakness',amount:Math.max(1,Math.ceil(amount/3))})
  else if(effect==='治疗量')actions.push({type:'recover',target:'selected',resource:'hp',amount})
  else actions.push({type:'reduce',target:'selected',effect,amount})
  return {cost:sCost<0?-sCost:0,gain:Math.max(0,sCost),effect,actions}
}
type Intent={group:string;target:'owner'|'otherActor'|'otherCard';behavior:Behavior}
export const intents={
  普通射击:{group:'中距离射击',target:'otherActor',behavior:{cost:1,actions:[{type:'damage',target:'selected',amount:5}]}},
  干扰行动:{group:'观察',target:'otherCard',behavior:{cost:1,actions:[{type:'controlAction',target:'selected'}]}},
  锁定目标:{group:'观察',target:'otherActor',behavior:{cost:1,actions:[{type:'applyBuff',target:'selected',buff:'weakness',amount:1}]}},
  缓慢合拢:{group:'掩护',target:'owner',behavior:{cost:1,actions:[{type:'recover',target:'self',resource:'hp',amount:1}]}},
  自检:{group:'调查',target:'owner',behavior:{cost:1,actions:[{type:'recover',target:'self',resource:'hp',amount:1}]}},
  试探询问:{group:'对话',target:'owner',behavior:{cost:1,actions:[{type:'recover',target:'self',resource:'hp',amount:2}]}},
} satisfies Record<string,Intent>
export type IntentId=keyof typeof intents

type Slot={id:string;owner:string;target:string;speed:number;priority?:number;behavior:Behavior|null}
export function planRound(slots:Slot[]){
  const ordered=structuredClone(slots).sort((a,b)=>(b.priority??0)-(a.priority??0)||b.speed-a.speed)
  const positions=new Map(ordered.map((slot,i)=>[slot.id,i]))
  return ordered.map((slot,i)=>{
    const index=positions.get(slot.target)
    const window=index===undefined?'entity':index===i?'self':index>i?'pending':'earlier'
    return {...slot,window}
  })
}
export const standby:Behavior={cost:0,actions:[{type:'recover',target:'self',resource:'sCost',amount:1}]}
export const rest:Behavior={cost:0,actions:[{type:'recover',target:'self',resource:'hp',amount:3},{type:'recover',target:'self',resource:'sCost',amount:1}]}
