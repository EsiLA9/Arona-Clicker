import {resolveAction,type ActionResult} from './resolve'
import {outcome,finishText,makeUnit,randomDecision,triggerTrait,type Decision,type Goal,type Outcome,type Unit} from './scene'
import {behaviorOf,intents,planRound,rest,standby,type Behavior,type IntentId} from './round'
import {scenes} from './trip-route'
import {cardNumbers} from "./translation"
import {tripThemeCopy,tripThemeKeywords,tripThemeName,skinSelect,word,type Skin} from './skins'
import {accepts,type Aim,type TargetKind} from './aiming'

import {names,type Msg} from './engine'
import {avatar,droneAvatar,icon,item} from './art'
import {clickControl} from './conversation-ui'
import {travelBuild,cardFace,cardHeader,type TravelCard} from './training'
import {statHint,type Effect} from './translation'
import {tripItems,type TripItemId,type TripItemStack} from './trip-items'
import {tripBuffs} from './trip-buffs'

const groupRules:Record<string,{effect:Effect;themes:string[]}>={
  远距离射击:{effect:'伤害',themes:['战斗']},中距离射击:{effect:'伤害',themes:['战斗']},
  近距离射击:{effect:'伤害',themes:['战斗']},近身格斗:{effect:'伤害',themes:['战斗','近身操作']},
  观察:{effect:'观察力',themes:['探索','警戒']},调查:{effect:'调查力',themes:['调查']},
  掩护:{effect:'护盾',themes:['警戒','支援']},治疗:{effect:'治疗量',themes:['支援','休息']},
  对话:{effect:'说服力',themes:['交流']},
}
export const routeLength=scenes.length
type Hand={id:number;options:string[];skill?:string}
type Mounted=Aim & {label:string;group:string;skill:boolean;card?:TravelCard;intent?:IntentId}
export type TripImpact={id:string;lines:string[];tone:'loss'|'gain'|'buff'|'energy'}
export type TripStep=ActionResult & {messageEnd:number;itemCount:number}
export type TripPlayback={start:number;headingEnd:number;steps:TripStep[];messageEnd:number;initialItems:number;finalItems:number}
function studentKinds(group:string):TargetKind[]{return group==='治疗'?['owner','otherActor']:['otherActor']}

export class Trip {
  skin:Skin='标准'
  index=0
  resolved=false
  hands:Hand[]=[]
  messages:Msg[]=[]
  anchor=-1
  offset=0
  unread=0
  party:ReturnType<typeof travelBuild>[]
  round=1
  result?:Outcome
  units=new Map<string,Unit>()
  outcomes:{scene:string;result:Outcome;text:string}[]=[]
  private held=new Map<TripItemId,number>()
  private collectedFinds=new Set<string>()
  constructor(world:number,ids:number[],private decide:Decision=randomDecision,carried:readonly TripItemStack[]=[]){
    this.party=ids.map(id=>travelBuild(world,id))
    for(const {id,count} of carried)this.acquireItem(id,count)
    this.enter()
  }
  get items():TripItemStack[]{return Array.from(this.held,([id,count])=>({id,count}))}
  get itemCount(){return Array.from(this.held.values()).reduce((total,count)=>total+count,0)}
  acquireItem(id:TripItemId,count=1){
    const next=(this.held.get(id)??0)+count
    if(!Object.prototype.hasOwnProperty.call(tripItems,id)||!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(next)||!Number.isSafeInteger(this.itemCount+count))return false
    this.held.set(id,next)
    return true
  }
  private claimFinds(key:string,finds:readonly TripItemStack[],source=''){
    if(this.collectedFinds.has(key))return
    this.collectedFinds.add(key)
    const found=finds.filter(({id,count})=>this.acquireItem(id,count))
    if(found.length)this.messages.push({kind:'find',who:-1,text:source+'获得 '+found.map(({id,count})=>tripItems[id].name+' ×'+count).join('、')})
  }
  get scene(){return scenes[this.index]}
  get goal():Goal{return this.scene.goal}
  get end(){return this.index===scenes.length-1||this.result==='failure'}
  get fallback(){return this.goal.kind==='rest'?'休整':'待命'}
  choose(owner:string,kind:Parameters<Decision>[0]['kind'],options:readonly string[],weights?:number[],action?:string){
    if(!options.length)return ''
    const choice=this.decide({owner,kind,options:[...options],weights,action,scene:this.scene.name,round:this.round})
    return options.includes(choice)?choice:options[0]
  }
  get title(){return this.scene.name+'　'+String(this.index+1).padStart(2,'0')+' / '+routeLength}
  private lastHeading=''
  revision=0
  get token(){return 'trip:'+this.index+':'+this.round+':'+Number(this.resolved)+':'+this.revision}
  private living(){return this.party.filter(p=>(this.units.get('p'+p.id)?.hp??0)>0)}
  enter(){
    this.result=undefined;this.round=1;this.units.clear()
    const scene=this.scene
    this.skin=scene.skin??'标准'
    for(const p of this.party){
      // An exercise borrows the same action rules, not the real student's physical resources.
      const u:Unit=scene.exercise&&p.hp>0?{...p,hp:p.base.maxHP,sCost:p.base.initialSCost,finish:'恢复满',
        meter:this.skin==='校园辩论'?'论证余量':'练习余量',energy:this.skin==='校园辩论'?'论据':'气力',done:undefined}:p
      u.shield=0;u.weakness=0;u.traitUsed=false
      this.units.set('p'+p.id,u)
    }
    scene.objects.forEach((o,i)=>{if(o.unit)this.units.set('e'+i,makeUnit(o.unit))})
    const speaker=this.living()[this.index%Math.max(1,this.living().length)]??this.party[0]
    this.messages.push({kind:'area',who:-1,text:this.title},{kind:'say',who:speaker.id,text:scene.line})
    for(const [id,u] of this.units){
      const note=triggerTrait(u,'enter')
      if(note)this.messages.push({kind:'notice',who:-1,text:(id.startsWith('p')?names[Number(id.slice(1))]:scene.objects[Number(id.slice(1))].name)+' · '+note})
    }
    const benefit=scene.entryBenefit
    if(benefit&&this.outcomes.some(o=>o.scene===benefit.after&&o.result==='success')){
      const u=this.units.get(benefit.target)
      if(u&&u.hp>1){
        const gain=Math.min(benefit.reduce,u.hp-1);u.hp-=gain
        this.messages.push({kind:'notice',who:-1,text:benefit.text+' · '+u.meter+' −'+gain})
      }
    }
    if(scene.finds)this.claimFinds(this.index+':arrival',scene.finds)
    if(this.goal.kind==='end'){
      const partial=this.outcomes.filter(o=>o.result==='timeout').length
      this.messages.push({kind:'notice',who:-1,text:'调查总结 · 完成 '+this.outcomes.filter(o=>o.result==='success').length+' 处，绕行或部分完成 '+partial+' 处 · 持有物 '+this.itemCount+' 件 · '+this.party.filter(p=>p.hp>0).length+'/'+this.party.length+' 名学生仍可行动'})
    }
    this.prepareRound()
  }
  private allowedGroup(group:string){return groupRules[group]?.themes.some(t=>this.scene.themes.includes(t))}
  prepareRound(){
    this.resolved=false
    if(!this.end)for(const [id,u] of this.units){
      if(this.round===1&&(!this.index||id.startsWith('e')||this.scene.exercise))continue
      if(u.hp>0)u.sCost=Math.min(u.base.maxSCost,u.sCost+u.base.sCostRegen)
    }
    this.hands=this.party.map(({id,cards})=>{
      const owner='p'+id,u=this.units.get(owner)!
      if(!u.hp||this.end)return {id,options:[]}
      const pool=cards.filter(c=>this.allowedGroup(c.group)&&c.numbers&&this.targets(owner,c.group,true).length>0)
      const normal=pool.filter(c=>!c.skill&&u.sCost+c.sCost>=0).map(c=>c.label)
      const first=this.choose(owner,'normal',normal)||this.fallback
      const skills=pool.filter(c=>c.skill).map(c=>c.label)
      const skill=skills.length?this.choose(owner,'skill',[...skills,''],[...skills.map(()=>1),4*skills.length])||undefined:undefined
      return {id,skill,options:[first,...normal.filter(n=>n!==first),...(skill?[skill]:[])]}
    })
    this.mountCards()
    this.syncHand()
  }
  private interruptTargets(){
    return this.scene.themes.includes('战斗')?this.mounted.filter(c=>c.intent&&this.valid(c)).map(c=>c.id):[]
  }
  get keywords(){
    return this.scene.themes.filter(key=>tripThemeKeywords.some(k=>k===key))
  }
  private slow(c:Mounted){
    return !!c.card?.low&&this.speed(c)<this.threshold
  }
  private currentCard(c:Mounted){
    const card=c.card
    if(!card?.low||!this.slow(c))return card
    const low=card.low,sCost=low.sCost??card.sCost
    return {...card,stage:low.stage??card.stage,baseText:low.text??card.baseText,sCost,
      numbers:cardNumbers(card.rank,card.effect,low.percent,sCost)}
  }
  private shownCard(c:Mounted){
    const card=this.currentCard(c)!
    const copy=tripThemeCopy(this.keywords,this.skin,card.stage,card.baseText)
    return {...card,stage:copy.name,baseText:copy.description}
  }
  private cardTitle(c:Mounted){
    return c.card?this.shownCard(c).stage:word(this.skin,c.label)
  }
  private behavior(c:Mounted):Behavior|null{
    if(c.label==='紧急干扰')return {cost:2,actions:[{type:'controlAction',target:'selected'}]}
    const card=this.currentCard(c)
    return card?.numbers?behaviorOf(card.numbers,card.pierce):c.intent?intents[c.intent].behavior:
      c.label==='休整'?rest:c.label==='待命'?standby:null
  }
  previewRound(){
    return planRound(this.mounted.map(c=>({
      id:c.id,owner:c.owner,target:c.target,behavior:this.behavior(c),

      speed:(this.units.get(c.owner)?.base.speed??7)+(c.card?.speedBonus??0)
    })))
  }
  speed(c:Mounted){
    return (this.units.get(c.owner)?.base.speed??0)+(c.card?.speedBonus??0)
  }
  private valid(c:Mounted,target=c.target){
    const user=this.units.get(c.owner),b=this.behavior(c)
    if(!user?.hp||!b||user.sCost<b.cost||!c.candidates?.includes(target))return false
    const slot=this.mounted.find(other=>other.id===target)
    const receiver=this.units.get(slot?.owner??target)
    return !!receiver?.hp&&(!b.effect||receiver.receives.includes(b.effect))
  }
  get fastestEnemy(){
    return this.mounted.filter(c=>c.intent&&this.valid(c)).sort((a,b)=>this.speed(b)-this.speed(a))[0]
  }
  get threshold(){
    const enemy=this.fastestEnemy
    return enemy?this.speed(enemy):-Infinity
  }
  reactive(c:Mounted){return c.label==='紧急干扰'||!!c.card?.low}
  reason(c:Mounted,target=c.target){
    const cost=this.behavior(c)?.cost??0,energy=this.units.get(c.owner)?.sCost??0
    if(energy<cost)return '技力 '+energy+'/'+cost
    if(!this.valid(c,target))return '目标失效'
    if(!c.intent&&!this.reactive(c)&&this.speed(c)<this.threshold)return '差 '+(this.threshold-this.speed(c))+' 速'
    return ''
  }
  private syncHand(){
    this.revision++
    this.mounted=this.mounted.filter(c=>this.units.get(c.owner)?.hp)
    for(const c of this.mounted){
      if(c.intent)continue
      if(c.label==='紧急干扰')c.candidates=this.interruptTargets()
      if(c.card)c.candidates=this.targets(c.owner,c.group)
      if(!c.candidates?.includes(c.target))c.target=c.candidates?.[0]??''
      c.movable=!this.reason(c)
    }
  }
  get next(){
    const limit=this.threshold
    return this.mounted.filter(c=>!c.intent&&this.valid(c)&&this.speed(c)>=limit)
      .sort((a,b)=>this.speed(b)-this.speed(a))[0]??this.fastestEnemy
  }
  play(id:string,target:string,token:string){
    const c=this.mounted.find(slot=>slot.id===id)
    if(token!==this.token||this.end||this.resolved||!c||c.intent||this.reason(c,target))return
    c.target=target
    return this.step(c)
  }
  advance(){
    if(this.end)return
    if(this.resolved){this.index++;this.enter();return}
    return this.step(this.next)
  }
  private step(c?:Mounted){
    this.anchor=-1
    const start=this.messages.length,initialItems=this.itemCount
    const steps:TripStep[]=[]
    const heading=this.scene.name+' · 第 '+this.round+' 轮'
    if(this.lastHeading!==heading){
      this.lastHeading=heading
      this.messages.push({kind:'area',who:-1,text:heading})
    }
    const headingEnd=this.messages.length
    if(c){
      const owners=new Map(this.mounted.map(x=>[x.id,x.owner]))
      const playedLabel=this.label(c)
      const action=resolveAction({id:c.id,owner:c.owner,target:c.target,behavior:this.behavior(c),
        speed:this.speed(c),window:owners.has(c.target)?'pending':'entity'},this.units,owners)
      this.messages.push({kind:'action',who:-1,text:this.entities.get(c.owner)+' · '+playedLabel+' '+this.targetText({...c,target:action.target})+(action.notes.length?'　'+action.notes.join(' · '):'')})
      this.mounted=this.mounted.filter(x=>x!==c&&x.id!==action.interrupted)
      this.syncHand()
      // Completion/loot belongs to the action that actually reached the entity's end state.
      for(const change of action.changes){
        if(!change.id.startsWith('e')||!change.before.hp||change.after.hp||!change.after.done)continue
        const o=this.scene.objects[Number(change.id.slice(1))]
        if(!o)continue
        if(o.complete)this.messages.push({kind:'notice',who:-1,text:o.complete})
        if(o.finds)this.claimFinds(this.index+':'+change.id,o.finds,o.name+finishText(change.after.done)+' · ')
      }
      steps.push({...action,messageEnd:this.messages.length,itemCount:this.itemCount})
    }
    const end=outcome(this.goal,this.units,c?0:this.round)
    if(end){
      const scene=this.scene
      this.result=end;this.resolved=true
      const branch=scene.successBranch
      const text=end==='success'?branch&&this.units.get(branch.target)?.hp===0?branch.text:scene.success??'目标达成':
        end==='timeout'?scene.partial??'部分完成，继续调查':
        !this.living().length?scene.groupFailure??'全员退场，调查中止':scene.failure??'未完成目标，调查中止'
      this.outcomes.push({scene:scene.name,result:end,text})
      this.messages.push({kind:'area',who:-1,text})
      if(scene.exercise)this.messages.push({kind:'notice',who:-1,text:'演习结束。离开本场恢复真实调查状态，下次演习从满值开始。'})
    }else if(!c){this.round++;this.prepareRound()}
    return {start,headingEnd,steps,messageEnd:this.messages.length,initialItems,finalItems:this.itemCount} satisfies TripPlayback
  }

  mounted:Mounted[]=[]
  entities=new Map<string,string>()
  // Selection, auto-draw and manual replacement all consult the same recipient rules.
  targets(owner:string,group:string,automatic=false){
    const effect=groupRules[group]?.effect
    if(!effect)return []
    if(effect==='治疗量'||effect==='护盾'){
      const ids=this.living().map(p=>'p'+p.id).filter(id=>id!==owner||effect==='治疗量')
      return ids.filter(id=>{
        const u=this.units.get(id)!
        return u.receives.includes(effect)&&(!automatic||effect!=='治疗量'||u.hp<u.base.maxHP)
      })
    }
    return this.scene.objects.flatMap((_,i)=>{
      const id='e'+i,u=this.units.get(id)
      if(!u?.hp||!u.receives.includes(effect))return []
      if(effect==='伤害'&&u.kind==='openable'&&group!=='近身格斗')return []
      if(automatic&&effect==='观察力'&&u.weakness>0)return []
      return [id]
    })
  }
  mountCards(){
    this.mounted=[];this.entities.clear()
    for(const p of this.party)this.entities.set('p'+p.id,names[p.id])
    this.scene.objects.forEach((o,i)=>this.entities.set('e'+i,o.name))
    if(this.end)return
    const add=(owner:string,label:string,group:string,allowed:TargetKind[],movable:boolean,skill=false,card?:TravelCard,intent?:IntentId)=>{
      this.mounted.push({id:owner+(skill?'-skill':'-main'),owner,label,group,allowed,movable,skill,card,intent,target:''})
    }
    for(const h of this.hands){
      for(const label of [h.options[0],h.skill]){
        if(!label)continue
        const card=this.party.find(p=>p.id===h.id)!.cards.find(c=>c.label===label)
        const group=card?.group??'观察'
        add('p'+h.id,label,group,card?studentKinds(group):['owner'],!!card,label===h.skill,card)
      }
    }
    this.scene.objects.forEach((o,i)=>{
      const id='e'+i,u=this.units.get(id)
      if(!u?.hp)return
      const choices=o.intents?.filter(intent=>intents[intent].behavior.cost<=u.sCost)??[]
      if(!choices.length)return
      const intent=this.choose(id,'intent',choices) as IntentId,info=intents[intent]
      add(id,intent,info.group,[info.target],false,false,undefined,intent)
    })
    const players=this.living().map(p=>'p'+p.id)
    for(const c of this.mounted){
      const ids=c.card?this.targets(c.owner,c.group):
        c.allowed.includes('owner')?[c.owner]:c.allowed.includes('otherCard')?players.map(id=>id+'-main'):players
      // An ordinary player action always has a genuine target or becomes the clear fallback.
      c.candidates=ids.filter(id=>accepts(c,id,!this.entities.has(id)))
      if(!c.candidates.length)Object.assign(c,{label:this.fallback,card:undefined,intent:undefined,allowed:['owner'],candidates:[c.owner]})
      const preferred=c.card?this.targets(c.owner,c.group,true).filter(id=>c.candidates!.includes(id)):[]
      c.target=this.choose(c.owner,'target',preferred.length?preferred:c.candidates!,undefined,c.id)
      c.movable=c.movable&&c.candidates!.length>1
    }
  }
  canSwap(id:string){
    return !this.end&&!this.resolved&&this.mounted.some(c=>c.id===id&&c.owner.startsWith('p')&&!c.skill)
  }
  replacements(id:string){
    if(!this.canSwap(id))return []
    const slot=this.mounted.find(c=>c.id===id)!,u=this.units.get(slot.owner)!
    const student=this.party.find(p=>'p'+p.id===slot.owner)!
    return student.cards.flatMap(card=>{
      if(card.skill||!card.numbers||!this.allowedGroup(card.group))return []
      const candidates=this.targets(slot.owner,card.group)
      if(!candidates.length)return []
      const target=candidates.includes(slot.target)?slot.target:candidates[0],receiver=this.units.get(target)!
      const warning=u.sCost+card.sCost<0?'技力不足，暂不可用':
        card.effect==='观察力'&&receiver.weakness>0?'已有弱点，可能无额外收益':
        card.effect==='治疗量'&&receiver.hp===receiver.base.maxHP?'已是满值，可能无收益':''
      return [{card,candidates,target,warning,current:slot.card===card}]
    })
  }
  swap(id:string,name:string){
    if(!this.canSwap(id))return false
    const slot=this.mounted.find(c=>c.id===id)!
    if(name==='紧急干扰'){
      const candidates=this.interruptTargets()
      if(!candidates.length||slot.label===name)return false
      Object.assign(slot,{card:undefined,label:name,group:'观察',allowed:['otherCard'],candidates,target:candidates[0]})
    }else if(name===this.fallback){
      if(slot.label===name)return false
      Object.assign(slot,{card:undefined,label:name,group:'观察',allowed:['owner'],candidates:[slot.owner],target:slot.owner,movable:false})
    }else{
      const choice=this.replacements(id).find(x=>x.card.name===name)
      if(!choice||choice.current)return false
      const {card,candidates,target}=choice
      Object.assign(slot,{card,label:card.label,group:card.group,allowed:studentKinds(card.group),candidates,target,movable:candidates.length>1})
    }
    this.syncHand()
    const hand=this.hands.find(h=>'p'+h.id===slot.owner)!
    hand.options=[slot.label,...hand.options.filter(label=>label!==slot.label)]
    return true
  }
  swapTray(id:string){
    const slot=this.mounted.find(c=>c.id===id)!
    const choices=this.replacements(id)
    const baseSpeed=this.units.get(slot.owner)!.base.speed
    const cards=choices.map(({card,current,target,warning,candidates})=>{
      const candidate={...slot,label:card.label,card,target,candidates},shown=this.shownCard(candidate)
      const n=shown.numbers!,blocked=this.reason(candidate)||warning
      return `<button class="actionTile" data-stat="${card.stat}" data-act="swap:${card.name}" ${current?'disabled':''}>
        ${cardHeader(card.group,this.skin,current?'当前':'普通',card.grade,card.related)}
        <strong>${shown.stage}</strong>
        <div class="cardNumbers"><span>${this.effectText(candidate)}</span><span>ϟ ${n.sCost>0?'+':''}${n.sCost}</span></div>
        <footer><b>速 ${this.speed({...slot,card})}</b>${this.slow(candidate)?' · 低速':''}<span>◎ ${this.targetName({id,target,owner:slot.owner})}</span>${blocked?'<small>'+blocked+'</small>':''}</footer></button>`
    })
    if(this.interruptTargets().length)cards.push(`<button class="actionTile" data-act="swap:紧急干扰" ${slot.label==='紧急干扰'?'disabled':''}>${cardHeader('观察',this.skin,'应对','')}<strong>紧急干扰</strong><div class="cardNumbers">打断行动 · ϟ −2</div><footer><b>速 ${baseSpeed}</b> · 应对<span>◎ 敌方意图牌</span></footer></button>`)
    cards.push(`<button class="actionTile" data-act="swap:${this.fallback}" ${slot.label===this.fallback?'disabled':''}>${cardHeader('观察',this.skin,'普通','')}<strong>${this.fallback}</strong><div class="cardNumbers">${this.goal.kind==='rest'?'生命 +3 · 技力 +1':'技力 +1'}</div><footer><b>速 ${baseSpeed}</b><span>◎ 自身</span></footer></button>`)
    return '<div class="swapChoices">'+cards.join('')+'</div>'
  }
  retarget(id:string,target:string){
    const card=this.mounted.find(c=>c.id===id)
    const isCard=this.mounted.some(c=>c.id===target)
    if(this.resolved||!card?.movable||(!isCard&&!this.entities.has(target))||!accepts(card,target,isCard))return false
    card.target=target
    return true
  }
  label(c:Mounted){
    return c.card?this.cardTitle(c)+(this.slow(c)?'（低速）':'')+' '+c.card.grade:word(this.skin,c.label)
  }
  targetText(c:Aim){
    return (c.target===c.id||c.target===c.owner?'作用于':'→ ')+this.targetName(c)
  }
  targetName(c:Pick<Aim,'id'|'target'|'owner'>){
    if(c.id===c.target)return '本牌'
    if(c.owner===c.target)return '自身'
    const other=this.mounted.find(t=>t.id===c.target)
    return other?this.entities.get(other.owner)+' · '+this.label(other):this.entities.get(c.target)??'无目标'
  }
  shortTarget(c:Aim){
    const other=this.mounted.find(t=>t.id===c.target)
    return other&&other!==c?this.entities.get(other.owner)+(other.skill?'·技能':'·行动'):this.targetName(c)
  }
  effectText(c:Mounted){
    const op=this.behavior(c)?.actions[0]
    const unit=this.units.get(op?.target==='self'?c.owner:(this.mounted.find(t=>t.id===c.target)?.owner??c.target))
    if(c.label==='休整'&&!c.card)return '生命 +3・技力 +1'
    if(op?.type==='damage'||op?.type==='reduce')return (unit?.meter??'目标')+' −'+op.amount
    if(op?.type==='recover')return (op.resource==='hp'?unit?.meter??'生命':unit?.energy??'技力')+' +'+op.amount
    if(op?.type==='applyBuff')return (op.buff==='shield'?'护盾':'弱点')+' +'+op.amount
    if(op?.type==='controlAction')return '打断行动'
    return word(this.skin,c.group)
  }
  cardContent(id:string,expanded:boolean){
    const c=this.mounted.find(t=>t.id===id)
    if(!c)return ''
    const behavior=this.behavior(c),type=c.skill?'技能':c.card?'普通':c.owner.startsWith('e')?'意图':'自主'
    const title=this.cardTitle(c),cost=this.currentCard(c)?.sCost??-(behavior?.cost??0)
    const energy=cost?`<span aria-label="技力">ϟ${cost>0?'+':''}${cost}</span>`:''
    const effect=`<span class="tripEffectText">${this.effectText(c)}</span>`
    const denied=this.reason(c),speed=this.speed(c),bonus=c.card?.speedBonus??0
    const badge=denied||(this.slow(c)?'低速':c.label==='紧急干扰'?'应对':'')
    if(!expanded)return `${cardHeader(c.group,this.skin,type,c.card?.grade??'',c.card?.related)}
        <strong><i class="speedBadge">速 ${speed}</i>${badge?'<i class="tripLimit">'+badge+'</i>':''}${title}</strong><div class="tripEffect">${effect}${energy}</div><span class="tripTarget">${this.shortTarget(c)}</span>`
    const face=c.card?cardFace(this.shownCard(c),this.skin):`${cardHeader(c.group,this.skin,type,'',undefined,true)}
      <strong>${title}</strong><div class="cardText">${c.intent?'本轮场景实体的自主意图，按行动顺序执行。':c.label==='紧急干扰'?'消耗两点技力，立即打断一张尚未执行的敌方意图牌。':c.label==='休整'?'在安全地点恢复自身生命与技力。':'暂不采取其他行动，恢复少量技力。'}</div>
      <div class="cardNumbers"><span>${this.effectText(c)}</span>${energy}</div>`
    const hint=c.movable&&!this.resolved?'可指向 '+c.candidates?.map(target=>this.targetName({...c,target})).join('、'):'固定目标'
    const detail='速度 '+(speed-bonus)+(bonus?' '+(bonus>0?'+':'−')+' '+Math.abs(bonus)+' = '+speed:'')+(this.slow(c)?' · 低速模式':this.reactive(c)?' · 低速可用':'')+(denied?' · '+denied:'')
    return `${face}<footer><b class="speedDetail">${detail}</b><div class="tripLargeTarget"><span>${this.entities.get(c.owner)}</span><span class="tripTarget">${this.shortTarget(c)}</span></div>
      <div class="tripTargetHint">${hint}${this.canSwap(c.id)?' · 可拖至 Click 换普通牌':''}</div></footer>`
  }
  stack(owner:string){
    if(this.resolved||this.end)return ''
    const cards=this.mounted.filter(c=>c.owner===owner)
    if(!cards.length)return ''
    return `<div class="tripStack">${cards.map(c=>
      `<div class="tripCardSlot"><div class="actionTile tripCard ${c.skill?'rare':''}" data-blocked="${!!this.reason(c)}" data-next="${this.next===c}" data-stat="${c.card?.stat??''}" data-aim="${c.id}" data-move="${(c.movable||this.canSwap(c.id))&&!this.resolved}" tabindex="0" role="button" aria-expanded="false">
        ${this.cardContent(c.id,false)}</div></div>`).join('')}</div>`
  }
  actor(id:string,name:string,portrait:string,hint:string){
    const p=this.units.get(id)!
    const bar=(label:string,value:number,max:number)=>`<div class="tripMeter"><span>${word(this.skin,label)}</span><i><i style="width:${100*value/max}%"></i></i><span>${value}/${max}</span></div>`
    const label=name+(!p.hp?' · '+finishText(p.done??p.finish):'')
    return `<div class="traveller"><div class="tripFace" title="${name} · ${hint}" data-aim="${id}" data-unit-name="${name}"${!p.hp?' data-finished="true"':''}${p.kind==='openable'?' data-opened="'+(!p.hp)+'"':''}>${portrait}
      <div class="tripVitals"><div class="tripNameRow"><b class="tripName" title="${label}">${label}</b>${tripBuffs(p)}${p.hp?'<span class="tripBaseSpeed" title="基础速度">速 '+p.base.speed+'</span>':''}</div>${bar(p.meter,p.hp,p.base.maxHP)}${bar(p.energy,p.sCost,p.base.maxSCost)}</div></div>${this.stack(id)}</div>`
  }
  inventoryTray(){
    const cards=this.items.map(({id,count})=>{
      const {name,description,art}=tripItems[id]
      return `<div class="tripItem" role="listitem"><div class="tripItemArt" aria-hidden="true">${item(art)}</div><b class="tripItemCount" aria-label="数量 ${count}">×${count}</b><strong>${name}</strong><small>${description}</small></div>`
    })
    return '<div class="tripItems">'+(cards.length?'<div class="tripItemList" role="list">'+cards.join('')+'</div>':'<p class="tripItemsEmpty">还没有持有物。</p>')+'</div>'
  }
  input(){
    const c=this.next
    const actor=c&&!this.resolved?this.entities.get(c.owner)!:'调查队'
    const verb=this.end?'返回通讯终端':this.resolved?'前往下一处':c?this.cardTitle(c)+' → '+this.shortTarget(c):'结束第 '+this.round+' 轮'
    return `<button type="button" data-act="trip-items" class="secondary tripItemsButton" aria-label="持有物，共 ${this.itemCount} 件" title="查看本次调查的持有物">${icon('bag')}<span>持有物</span><b>${this.itemCount}</b></button>`+
      clickControl(this.token,actor,verb,this.resolved?'page':'finish')
  }
  left(){
    return `<aside class="left panel expedition"><h3>同行学生　${this.party.length}</h3><div class="side">
      ${this.party.map(p=>this.actor('p'+p.id,names[p.id],avatar(p.id),statHint(this.skin,p.base))).join('')}
      <small>${this.result==='failure'?'调查中止':this.end?'调查完成':this.resolved?'本场已结束':'拖到目标立即出牌，拖到黄色按钮换普通牌。应对牌可越过速度门槛。'}</small></div></aside>`
  }
  status(){
    if(this.end)return ''
    const g=this.goal,progress=g.kind==='targets'&&!g.any&&g.targets.length>1?' '+g.targets.filter(id=>this.units.get(id)?.hp===0).length+'/'+g.targets.length:''
    return ' · '+this.round+'/'+g.limit+' 轮 · '+this.scene.objective+progress+(this.result==='success'?' · 已完成':this.result==='timeout'?' · 部分完成':'')
  }
  right(){
    return `<aside class="right panel expedition"><h3>场景实体 ${skinSelect(this.skin)}</h3><div class="side">
      <strong>${this.scene.name}${this.status()}</strong><div class="tripTags">${this.keywords.map(t=>'<span>'+tripThemeName(word(this.skin,t))+'</span>').join('')}</div>
      ${this.scene.objects.map(({type,name,desc},i)=>{
        const id='e'+i,u=this.units.get(id)
        if(u){
          const portrait=type==='无人机'?droneAvatar(name==='重型无人机'):
            type==='交谈者'||type==='演习目标'&&this.scene.skin==='校园辩论'?avatar(3):
              '<div class="face tripPropFace" aria-hidden="true">'+(type==='物品'?item(0):icon(u.kind==='information'?'paper':u.kind==='exercise'?'aim':'gate'))+'</div>'
          return this.actor(id,name,portrait,type+' · '+desc)
        }
        return `<div class="traveller"><div class="tripObject" data-aim="${id}">${icon('pin')}<div><b>${name}</b><small>${type} · ${desc}</small></div></div>${this.stack(id)}</div>`
      }).join('')}</div></aside>`
  }
}

export function actionImpacts(action:ActionResult):TripImpact[]{
  const impacts:TripImpact[]=action.changes.flatMap(({id,before,after})=>{
    const hp=after.hp-before.hp,shield=after.shield-before.shield,weakness=after.weakness-before.weakness,energy=after.sCost-before.sCost
    const diffs:[string,number][]=[[after.meter,hp],['护盾',shield],['弱点',weakness],[after.energy,energy]]
    const lines=diffs.filter(([,amount])=>amount!==0).map(([label,amount])=>label+' '+(amount>0?'+'+amount:'−'+Math.abs(amount)))
    if(before.hp>0&&!after.hp)lines.push(finishText(after.done??after.finish))
    return lines.length?[{id,lines,tone:hp<0?'loss':hp>0?'gain':shield||weakness?'buff':'energy'}]:[]
  })
  if(action.status!=='executed'&&action.notes.length){
    const owner=impacts.find(impact=>impact.id===action.owner)
    if(owner)owner.lines.unshift(action.notes[0])
    else impacts.push({id:action.owner,lines:[action.notes[0]],tone:'energy'})
  }
  return impacts
}

// A short, non-interactive receipt of actual action changes. No gameplay state is written here.
export function showTripImpacts(root:HTMLElement,impacts:readonly TripImpact[]){
  const actors=new Map(Array.from(root.querySelectorAll<HTMLElement>('.tripFace[data-aim]'),el=>[el.dataset.aim,el] as const))
  const labels=impacts.flatMap(impact=>{
    const actor=actors.get(impact.id)
    if(!actor)return []
    const label=document.createElement('div')
    label.className='tripRoundImpact';label.dataset.tone=impact.tone
    for(const line of impact.lines){const part=document.createElement('span');part.textContent=line;label.append(part)}
    actor.append(label);return [label]
  })
  const clear=()=>{window.clearTimeout(timer);labels.forEach(label=>label.remove())}
  const timer=window.setTimeout(clear,900)
  return clear
}
