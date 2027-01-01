import type {Effect,MeterWeights} from './translation'

export type Finish='击杀'|'击退'|'恢复满'|'打开'|'查明'|'释疑'
export type UnitKind='student'|'enemy'|'openable'|'information'|'doubt'|'exercise'
export type Buff='shield'|'weakness'
export type Trait={name:string;when:'enter'|'hit';buff:Buff;amount:number}
export type UnitSpec={
  kind:UnitKind;hp:number;sCost?:number;capacity?:number;regen?:number;defense?:number;speed?:number
  meter?:string;meterWeights?:MeterWeights;energy?:string;finish?:Finish;receives?:readonly Effect[];trait?:Trait
}
export type Unit={
  kind:UnitKind;hp:number;sCost:number;shield:number;weakness:number;meter:string;meterWeights?:MeterWeights;energy:string
  finish:Finish;done?:Finish;receives:readonly Effect[];trait?:Trait;traitUsed?:boolean
  base:{maxHP:number;maxSCost:number;initialSCost:number;defense:number;speed:number;sCostRegen:number}
}
const defaults:Record<UnitKind,{meter:string;energy:string;finish:Finish;receives:readonly Effect[]}>={
  student:{meter:'生命',energy:'技力',finish:'击退',receives:['伤害','护盾','治疗量']},
  enemy:{meter:'耐久',energy:'能量',finish:'击退',receives:['伤害','观察力']},
  openable:{meter:'阻碍',energy:'机关余力',finish:'打开',receives:['伤害','调查力','观察力']},
  information:{meter:'待查信息',energy:'处理余力',finish:'查明',receives:['调查力','观察力']},
  doubt:{meter:'疑虑',energy:'回应余力',finish:'释疑',receives:['说服力','观察力']},
  exercise:{meter:'训练目标',energy:'专注',finish:'恢复满',receives:['伤害','调查力','观察力','说服力']},
}

export function makeUnit(spec:UnitSpec):Unit{
  const basic=defaults[spec.kind],sCost=spec.sCost??0
  return {...basic,kind:spec.kind,hp:spec.hp,sCost,shield:0,weakness:0,
    meter:spec.meter??basic.meter,...(spec.meterWeights?{meterWeights:[...spec.meterWeights] as MeterWeights}:{}),energy:spec.energy??basic.energy,finish:spec.finish??basic.finish,
    receives:spec.receives??basic.receives,trait:spec.trait,
    base:{maxHP:spec.hp,maxSCost:spec.capacity??6,initialSCost:sCost,defense:spec.defense??0,speed:spec.speed??6,sCostRegen:spec.regen??0}}
}
export function finishText(finish:Finish){
  return ({击杀:'已击杀',击退:'退场',恢复满:'演习退场',打开:'已打开',查明:'已查明',释疑:'疑虑解除'})[finish]
}
export function grantBuff(unit:Unit,buff:Buff,amount:number){
  const before=unit[buff]
  unit[buff]=buff==='shield'?Math.min(unit.base.maxHP,before+amount):Math.max(before,amount)
  return unit[buff]-before
}
// One declared trait, at one real trigger, at most once per scene. Granting a buff does not trigger itself.
export function triggerTrait(unit:Unit,when:Trait['when']){
  const t=unit.trait
  if(!t||t.when!==when||unit.traitUsed||unit.hp<=0)return ''
  unit.traitUsed=true
  const gain=grantBuff(unit,t.buff,t.amount)
  return t.name+(gain?' · '+(t.buff==='shield'?'护盾':'弱点')+' +'+gain:' · 已有同等效果')
}

export type Goal=
  | {kind:'targets';targets:readonly string[];any?:boolean;limit:number;timeout:'timeout'|'failure';defeat?:'timeout'}
  | {kind:'rest'|'end';limit:number}
export type Outcome='success'|'timeout'|'failure'
export function outcome(goal:Goal,units:Map<string,Unit>,completed:number):Outcome|undefined{
  if(!Array.from(units).some(([id,u])=>id.startsWith('p')&&u.hp>0))
    return goal.kind==='targets'&&goal.defeat==='timeout'?'timeout':'failure'
  if(goal.kind==='targets'){
    const done=(id:string)=>units.get(id)?.hp===0
    if(goal.any?goal.targets.some(done):goal.targets.every(done))return 'success'
    if(completed>=goal.limit)return goal.timeout
  }else if(goal.kind==='rest'&&completed>=goal.limit)return 'success'
}

export type Decision=(context:{
  scene:string;round:number;owner:string;kind:'normal'|'skill'|'intent'|'target'
  options:readonly string[];weights?:readonly number[];action?:string
})=>string
export const randomDecision:Decision=({options,weights})=>{
  if(!weights)return options[Math.floor(Math.random()*options.length)]
  let roll=Math.random()*weights.reduce((sum,w)=>sum+w,0)
  for(let i=0;i<weights.length;i++){
    roll-=weights[i]
    if(roll<0)return options[i]
  }
  return options[options.length-1]
}
