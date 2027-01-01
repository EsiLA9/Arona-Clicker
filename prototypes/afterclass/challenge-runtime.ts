import {targetFor,type BoundTarget,type ChallengeCatalog} from './challenge'
import {assembleChallenge} from './challenge-assembly'
import {reactionIndex,selectTeam,settings,type Rules} from './challenge-rules'
import {choose,draw,type Roam} from './roaming'
import {behaviorOf,type Behavior} from './round'
import {resolveAction} from './resolve'
import {makeUnit,type Unit} from './scene'
import {resolveCardContext,type Skin} from './skins'
import {liveHoldings,type TemporaryCards} from './training'
import {cardNumbers,compositeCapacity,type Effect} from './translation'

const teacher='p:teacher',target='object'
type Participant=ReturnType<typeof assembleChallenge>['team'][number]
type Source=Participant['candidates'][number]['sources'][number]
type Reaction=ReturnType<ReturnType<typeof reactionIndex>['match']>
type Move={
  // name is the stable authored card/preset ID in the existing save layout.
  name:string;variantAction?:string;stage:string;display:string;slow:boolean;speed:number;behavior:Behavior
  stat?:number;skill?:boolean;related?:number;group?:string;grade?:string;description?:string
  recipient:string;reaction?:Reaction;source?:Source
}
type Slot={owner:string;move?:Move;cancelled?:boolean}
type End={kind:'success'|'failure'|'timeout'|'blocked'|'special';result:string}
export type ChallengeState={
  bound:BoundTarget;rules:Rules;skin:Skin;rng:number;round:number;remaining:number
  units:Record<string,Unit>;queue:Slot[];cursor:number;last:Record<string,string>
  uses:Record<string,number>;consume:string[];pendingRegen?:boolean;blockedRound?:boolean;end?:End
}
type Grants=Omit<TemporaryCards,'items'>
const key=(actor:Participant['actor'])=>'p:'+actor
const support=(effect:Effect)=>effect==='护盾'||effect==='治疗量'
const receives:Effect[]=['伤害','调查力','说服力','观察力','护盾','治疗量']
function useful(move:Move,units:ChallengeState['units']){
  if(move.reaction)return true
  const u=units[move.recipient]
  return move.behavior.actions.some(op=>{
    if(op.type==='recover')return op.resource==='hp'?u.hp<u.base.maxHP:u.sCost<u.base.maxSCost
    if(op.type==='applyBuff')return op.buff==='shield'?u.shield<u.base.maxHP:u.weakness<op.amount
    return true
  })
}

export function startChallenge(catalog:ChallengeCatalog,bound:BoundTarget,r:Roam,
  options:Partial<Rules>={},grants:Grants={},skin:Skin='标准'){
  const c=catalog.entries.get(bound.event)!
  const rules=settings(options,c.preference)
  const assembled=assembleChallenge(catalog,bound,r,grants,skin)
  const units:Record<string,Unit>={}
  for(const {actor,stats,base} of assembled.team){
    units[key(actor)]=makeUnit({kind:'student',meter:c.teamMeter?.name??'精力',meterWeights:c.teamMeter?.weights,hp:c.teamMeter?compositeCapacity(stats,c.teamMeter.weights):base.maxHP,sCost:base.initialSCost,
      capacity:base.maxSCost,regen:base.sCostRegen,defense:base.defense,speed:base.speed,receives})
  }
  units[target]=makeUnit({kind:'enemy',hp:bound.progress,meter:c.meter,meterWeights:c.objectMeter,receives,
    speed:targetFor(catalog,bound.event,bound.ref)!.speed??rules.targetSpeed,sCost:6,regen:1})
  const remaining=c.budget+(rules.budget==='slots'?0:Math.floor(c.budget/2)*(assembled.team.length-1))
  if(!Number.isSafeInteger(remaining))throw Error('challenge budget overflow')
  const state:ChallengeState={bound:structuredClone(bound),rules,skin,rng:r.rng,round:0,remaining,
    units,queue:[],cursor:0,last:{},uses:{},consume:[]}
  return runtime(catalog,state,r,grants,assembled)
}

export function resumeChallenge(catalog:ChallengeCatalog,saved:ChallengeState,r:Roam,grants:Grants={}){
  const companions=Object.keys(saved.units).filter(id=>id.startsWith('p:')&&id!==teacher).map(id=>Number(id.slice(2)))
  if(companions.length&&!r.session)throw Error('challenge missing roam session')
  const local={...r,absent:[],session:r.session&&{...r.session,companions}}
  return runtime(catalog,structuredClone(saved),r,grants,assembleChallenge(catalog,saved.bound,local,grants,saved.skin))
}

function runtime(catalog:ChallengeCatalog,state:ChallengeState,r:Roam,grants:Grants,
  assembled:ReturnType<typeof assembleChallenge>){
  const {bound,rules,skin,units}=state
  const event=catalog.entries.get(bound.event)!
  const reactions=reactionIndex(catalog,bound,rules.reactions)
  const random=()=>draw(state)
  const context={activity:event.activity,target:bound.tags}
  const team=assembled.team.map(({actor,candidates})=>{
    const owner=key(actor)
    const moves=candidates.flatMap(({card,behavior,sources})=>{
      const speed=units[owner].base.speed+(card.speedBonus??0)
      const behind=speed<units[target].base.speed
      if(behind&&(rules.cards[card.id]?.fastOnly||(rules.speed==='strict'&&!card.low)))return []
      const low=behind&&rules.speed!=='order'?card.low:undefined
      const stage=low?.stage??card.stage
      const expression=resolveCardContext({...card,stage,baseText:low?.text??card.baseText},context,skin)
      const recipient=support(card.effect)?teacher:target
      const reaction=recipient===target?reactions.match(card.id,expression.actions):undefined
      const move:Move={name:card.id,variantAction:expression.rule?.name?expression.actions[0]:undefined,stage,display:expression.name,stat:card.stat,skill:card.skill,related:card.related,group:card.group,grade:card.grade,description:expression.description,slow:!!low,speed,recipient,reaction,
        behavior:low?behaviorOf(cardNumbers(card.rank,card.effect,low.percent,low.sCost??card.sCost),card.pierce):behavior}
      return [{move,sources}]
    })
    return {owner,actor,moves}
  })
  const enemy=assembled.target.candidates.map(({card,behavior}):Move=>({
    name:card.id,stage:card.id,display:card.id,slow:false,speed:units[target].base.speed,
    recipient:support(card.effect)?target:teacher,
    behavior:card.interrupt?{cost:behavior.cost,actions:[{type:'controlAction',target:'selected'}]}:behavior
  }))
  function holdings(actor:Participant['actor']){
    return liveHoldings(r.cohort,actor,{...grants,items:r.items}).result
  }
  function available(source:Source,live:ReturnType<typeof holdings>,name:string){
    if(source.kind==='item'&&state.consume.includes(source.id))return false
    const entry=live.get(name)
    return entry&&!entry.missing&&entry.sources.some(x=>{
      if(source.kind==='item')return x.kind==='item'&&x.id===source.id
      if(source.kind==='gear')return x.kind==='gear'&&x.slot===source.slot&&x.name===source.name
      if(source.kind==='story')return x.kind==='story'&&x.scope===source.scope&&x.step===source.step
      return x.kind===source.kind
    })
  }
  function candidate(owner:string,move:Move){
    const config=rules.cards[move.name]
    if((state.uses[owner+'/'+move.name]??0)>=(config?.limit??Infinity)||
      units[owner].sCost<move.behavior.cost||!useful(move,units))return []
    let weight=config?.weight??1
    if(state.last[owner]===move.name)weight*=rules.repeat
    const u=units[move.recipient]
    if(rules.situational){
      if(u.hp<=u.base.maxHP/4&&move.behavior.actions.some(op=>op.type==='damage'||op.type==='reduce'))weight*=2
      if(units[owner].sCost<2&&move.behavior.gain)weight*=1.5
    }
    return weight>0?[{move,weight,preferred:!!move.reaction?.exit.prefer}]:[]
  }
  function prepare(){
    // Read external loadouts before advancing the clock so a read error can be retried.
    const current=team.map(({actor})=>holdings(actor))
    state.round++
    if(state.round>1)for(const unit of Object.values(units))
      unit.sCost=Math.min(unit.base.maxSCost,unit.sCost+unit.base.sCostRegen)
    const hands=team.map(({owner,moves},index)=>{
      const live=current[index]
      return moves.flatMap(({move,sources})=>{
        const source=sources.find(s=>available(s,live,move.name))
        return source?candidate(owner,{...move,source}):[]
      })
    })
    const picks=selectTeam(hands,rules,random)
    const slots:Slot[]=team.map(({owner},i)=>({owner,move:picks[i]?.move}))
    const opposition=enemy.flatMap(move=>{
      if(move.behavior.actions[0].type!=='controlAction')return candidate(target,move)
      const victim=slots.find(x=>x.move&&x.move.speed<move.speed)
      return victim?candidate(target,{...move,recipient:victim.owner}):[]
    })
    slots.push({owner:target,move:choose(opposition,random)?.move})
    state.cursor=0
    state.queue=slots.sort((a,b)=>(b.move?.speed??units[b.owner].base.speed)-(a.move?.speed??units[a.owner].base.speed))
    return slots.some(s=>s.move)
  }

  function execute({owner,move,cancelled}:Slot){
    const user=units[owner]
    if(!move)return 'standby'
    if(cancelled||!user.hp||user.sCost<move.behavior.cost||!units[move.recipient]?.hp||!useful(move,units))return 'skipped'
    if(move.source){
      const actor=team.find(x=>x.owner===owner)!.actor
      if(!available(move.source,holdings(actor),move.name))return 'skipped'
    }
    const exit=move.reaction?.exit
    if(exit?.result){
      user.sCost-=move.behavior.cost
      state.end={kind:'special',result:exit.result}
    }else{
      const behavior=structuredClone(move.behavior)
      if(exit?.bonus)behavior.actions.push({type:'reduce',target:'selected',effect:'调查力',amount:exit.bonus})
      const control=behavior.actions.some(op=>op.type==='controlAction')
      const victim=control?state.queue.slice(state.cursor).find(s=>s.owner===move.recipient&&s.move&&!s.cancelled):undefined
      if(control&&!victim)return 'skipped'
      const pending=new Map<string,string>()
      if(victim)pending.set('pending',victim.owner)
      const action={id:owner,owner,target:control?'pending':move.recipient,speed:move.speed,behavior,
        window:control?'pending' as const:'entity' as const}
      const result=resolveAction(action,new Map(Object.entries(units)),pending)
      if(result.status!=='executed')return result.status
      if(victim&&result.interrupted)victim.cancelled=true
    }
    if(move.source?.kind==='item'&&rules.cards[move.name]?.consumeItem)state.consume.push(move.source.id)
    const id=owner+'/'+move.name
    state.uses[id]=(state.uses[id]??0)+1
    state.last[owner]=move.name
    return 'executed'
  }
  const meters=()=>({energy:units[teacher].hp,progress:units[target].hp})
  // Lock the real queue once. Round income is visible only on the first execution.
  function preview(){
    if(state.end)return
    if(state.cursor===state.queue.length){
      const costs=Object.values(units).map(u=>u.sCost)
      if(!prepare())state.blockedRound=true
      if(state.round>1){
        Object.values(units).forEach((u,i)=>u.sCost=costs[i])
        state.pendingRegen=true
      }
    }
    return state.queue[state.cursor]
  }
  function step(){
    if(state.end)return
    const d=event.defaults
    preview()
    if(state.pendingRegen){
      for(const unit of Object.values(units))unit.sCost=Math.min(unit.base.maxSCost,unit.sCost+unit.base.sCostRegen)
      delete state.pendingRegen
    }
    if(state.blockedRound){
      state.end={kind:'blocked',result:d.timeout??d.failure}
      return {status:'blocked' as const,end:state.end}
    }
    const slot=state.queue[state.cursor]
    const before=meters(),costBefore=units[slot.owner].sCost
    const status=execute(slot)
    if(status==='standby')delete state.last[slot.owner]
    state.cursor++
    state.remaining--
    if(!state.end){
      if(!units[target].hp)state.end={kind:'success',result:d.success}
      else if(!units[teacher].hp)state.end={kind:'failure',result:d.failure}
      else if(!state.remaining)state.end={kind:'timeout',result:d.timeout??d.failure}
    }
    if(state.end)state.queue.length=state.cursor
    return {round:state.round,owner:slot.owner,move:structuredClone(slot.move),status,before,after:meters(),
      costBefore,costAfter:units[slot.owner].sCost,end:state.end as End|undefined}
  }
  return {state,step,preview,diagnostics:reactions.diagnostics}
}
