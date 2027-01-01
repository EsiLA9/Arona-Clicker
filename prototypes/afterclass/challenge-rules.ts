import {targetFor,type BoundTarget,type ChallengeCatalog,type Exit} from './challenge'
import {choose} from './roaming'

export type Rules={
  budget:'soloEquivalent'|'slots'
  speed:'adapt'|'strict'|'order'
  targetSpeed:number
  repeat:number
  situational:boolean
  recommendation:'team'|'actor'|'off'
  probability:number
  reactions:'all'|'results'|'off'
  cards:Record<string,{weight?:number;limit?:number;fastOnly?:boolean;consumeItem?:boolean}>
}

// Overrides are per encounter. Freeze resolved settings in the save, not global preferences.
export const defaults:Rules={
  budget:'soloEquivalent',speed:'adapt',targetSpeed:6,repeat:0.25,situational:true,
  recommendation:'team',probability:0.30,reactions:'all',cards:{}
}
export const comparison:Partial<Rules>={
  budget:'slots',speed:'strict',repeat:1,situational:false,recommendation:'actor',reactions:'results'
}
export function settings(options:Partial<Rules>,preference?:number){
  const rules=structuredClone({...defaults,...options,probability:options.probability??preference??defaults.probability})
  for(const value of [rules.repeat,rules.probability])
    if(!(value>=0&&value<=1))throw Error('challenge probability or repeat')
  if(!Number.isSafeInteger(rules.targetSpeed)||rules.targetSpeed<1)throw Error('challenge speed')
  for(const [name,{limit,weight}] of Object.entries(rules.cards)){
    if(limit!==undefined&&(!Number.isSafeInteger(limit)||limit<0))throw Error(name+'/limit')
    if(weight!==undefined&&(!Number.isFinite(weight)||weight<0||weight>Number.MAX_SAFE_INTEGER))throw Error(name+'/weight')
  }
  return rules
}

export function reactionIndex(catalog:ChallengeCatalog,b:BoundTarget,mode:Rules['reactions']){
  const event=catalog.entries.get(b.event)!
  const problem=event.targets.find(t=>t.ref===b.ref)?.problems?.find(x=>x.id===b.problem)
  type Match={exit:Exit;origin:string;order:number}
  const diagnostics:string[]=[]
  const layers=[problem,targetFor(catalog,b.event,b.ref),event].map((part,i)=>{
    const origin=['problem','target','event'][i]
    const cards=new Map<string,Match>(),actions=new Map<string,Match>()
    part?.exits?.forEach((exit,order)=>{
      if(mode==='off'||(mode==='results'&&exit.result===undefined))return
      const table=exit.card?cards:actions,key=exit.card??exit.action!
      if(table.has(key))diagnostics.push(origin+'/'+key+' duplicate #'+order)
      else table.set(key,{exit,origin,order})
    })
    return {cards,actions}
  })
  function match(name:string,words:readonly string[]){
    let winner:Match|undefined
    for(const layer of layers){
      const exact=layer.cards.get(name)
      let first:Match|undefined
      for(const word of new Set(words)){
        const row=layer.actions.get(word)
        if(!row)continue
        if(first||exact)diagnostics.push(name+' overlap '+row.origin+'/'+word)
        if(!first||row.order<first.order)first=row
      }
      const found=exact??first
      if(winner&&found)diagnostics.push(name+' overrides '+found.origin)
      winner??=found
    }
    return winner
  }
  return {match,diagnostics}
}

// One extra roll per team. Uniform among eligible actors, then weighted within that hand.
export function selectTeam<T extends {weight:number;preferred:boolean}>(hands:T[][],rules:Rules,random:()=>number){
  const pools=hands.map(h=>h.filter(c=>c.preferred&&c.weight>0))
  const eligible=pools.flatMap((h,i)=>h.length?[i]:[])
  const hit=()=>rules.probability>0&&(rules.probability===1||random()<rules.probability)
  let index=-1
  if(rules.recommendation==='team'&&eligible.length&&hit())
    index=eligible[eligible.length===1?0:Math.floor(random()*eligible.length)]
  return hands.map((hand,i)=>{
    const boost=i===index||(rules.recommendation==='actor'&&pools[i].length>0&&hit())
    return choose(boost?pools[i]:hand,random)
  })
}
