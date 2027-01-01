import type {DialogueLine,Emotion} from './engine'
import type {Roam,RoamAction} from './roaming'
import type {Kind} from './roaming-belongings'
import type {ChallengeState} from './challenge-runtime'

type Outcome=NonNullable<ChallengeState['end']>['kind']
type When={
 scene?:string[];target?:string[];problem?:string;item?:Kind;companion?:boolean|number
 outcome?:Outcome;past?:{event:string;outcome?:Outcome;target?:string;site?:string}
}
type Role='teacher'|'companion'|'narrator'
type Part={role:Role;text:string;emotion?:Emotion}
type Weighted={weight?:number;when?:When}
type Phrase=string|({text:string;emotion?:Emotion}&Weighted)
type Lines=string|Phrase[]|{lines:Phrase[];avoid:number}
type Script=Part[]|({rows:Part[]}&Weighted)
type Group={groups:Script[];avoid:number}
type Axis='uses'|'round'|'progress'|'energy'
type Stages<T>={by:Axis;lock?:boolean;steps:{at:number;lines:T}[]}
export type Speech=Lines|Stages<Lines>
export type Reply=Speech|Group|Stages<Lines|Group>
export const say=(lines:Phrase[],avoid=1)=>({lines,avoid})
export const group=(groups:Script[],avoid=1):Group=>({groups,avoid})
export const stage=<T extends Lines|Group>(spec:Stages<T>)=>spec
export const teacher=(text:string,emotion?:Emotion):Part=>({role:'teacher',text,emotion})
export const companion=(text:string,emotion?:Emotion):Part=>({role:'companion',text,emotion})
export const narrator=(text:string):Part=>({role:'narrator',text})
type Context={who:number;uses?:number;owner?:string;challenge?:ChallengeState;outcome?:Outcome}
export type VoiceState={ending?:string;last?:string;peaks?:Record<string,number>;tail?:DialogueLine[]}
export type Recent={key:string;value:string}
const limit=48
const ratio=(x:number,max:number)=>Math.max(0,Math.min(1,x/Math.max(1,max)))
function eligible(r:Roam,c:ChallengeState|undefined,team:number[],outcome:Outcome|undefined,w?:When){
 if(!w)return true
 const past=w.past
 return (!w.scene||w.scene.every(t=>r.session?.scene?.tags.includes(t)))&&
  (!w.target||w.target.every(t=>c?.bound.tags.includes(t)))&&
  (!w.problem||w.problem===c?.bound.problem)&&
  (!w.item||r.items.some(i=>i.template===w.item&&i.holder==='老师'&&i.state==='携带'&&!c?.consume.includes(i.id)))&&
  (w.companion===undefined||(typeof w.companion==='number'?team.includes(w.companion):!!team.length===w.companion))&&
  (!w.outcome||w.outcome===outcome)&&
  (!past||!!r.memories?.some(m=>m.event===past.event&&(!past.outcome||m.outcome===past.outcome)&&(!past.target||m.target===past.target)&&(!past.site||m.site===past.site)))
}

// Read a deterministic presentation sample without advancing either gameplay stream.
function sample(key:string){
 let n=2166136261
 for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619)
 n=Math.imul(n^(n>>>16),0x45d9f3b)
 return ((n^(n>>>16))>>>0)/4294967296
}
export function reply(r:Roam,a:RoamAction,slot:string,spec:Reply|undefined,ctx:Context):DialogueLine[]|undefined{
 if(!spec)return
 const c=ctx.challenge??a.challenge
 const team=(r.session?.companions??[]).filter(n=>!r.absent.includes(n))
 const key=a.id+'/'+slot
 let pool:Lines|Group
 if(typeof spec==='object'&&'steps' in spec){
  const unit=c?.units[ctx.owner??'p:teacher']
  const axes={progress:c?ratio(c.bound.progress-c.units.object.hp,c.bound.progress):0,uses:ctx.uses??0,
   round:c?.round??0,energy:unit?ratio(unit.hp,unit.base.maxHP):1}
  const k=key+(spec.by==='energy'?'/'+ctx.owner:'')
  let value=axes[spec.by]
  if(spec.lock){
   const peaks=((a.voice??={}).peaks??={})
   const prior=peaks[k]??value
   value=peaks[k]=spec.by==='energy'?Math.min(value,prior):Math.max(value,prior)
  }
  const step=spec.steps.filter(x=>x.at<=value).sort((x,y)=>y.at-x.at)[0]
  if(!step)return
  pool=step.lines
 }else pool=spec
 const rows:{lines:DialogueLine[];weight:number;value:string}[]=[]
 function add(lines:DialogueLine[],{weight=1,when}:Weighted){
  if(!Number.isFinite(weight)||weight<=0||!eligible(r,c,team,ctx.outcome,when))return
  if(!lines.length||lines.length>12||lines.some(([who,text])=>who===undefined||!text.trim()))return
  rows.push({lines,weight,value:lines.map(x=>x[1]).join('\n')})
 }
 let avoid=1
 if(typeof pool==='object'&&'groups' in pool){
  avoid=pool.avoid
  for(const v of pool.groups){
   const g=Array.isArray(v)?{rows:v}:v
   const partner=typeof g.when?.companion==='number'?g.when.companion:team[0]
   if(g.rows.some(p=>p.role==='companion')&&!team.includes(partner))continue
   add(g.rows.map(p=>[p.role==='teacher'?3:p.role==='narrator'?-1:partner,p.text,p.emotion]),g)
  }
 }else{
  const list=typeof pool==='string'?[pool]:Array.isArray(pool)?pool:pool.lines
  if(typeof pool==='object'&&!Array.isArray(pool))avoid=pool.avoid
  for(const entry of list){
   const v=typeof entry==='string'?{text:entry}:entry
   add([[ctx.who,v.text,v.emotion]],v)
  }
 }
 if(!rows.length)return
 const log=r.recentReplies??=[]
 const history=log.filter(x=>x.key===key).reverse().slice(0,Math.min(limit,Math.max(0,Math.floor(avoid))))
 let candidates=rows
 for(const prev of history){
  const fresh=candidates.filter(x=>x.value!==prev.value)
  if(!fresh.length)break
  candidates=fresh
 }
 const max=Math.max(...candidates.map(v=>v.weight))
 let ticket=sample([r.rng,r.cohort,a.serial,key,c?.round,c?.cursor,ctx.uses].join('|'))*candidates.reduce((n,x)=>n+x.weight/max,0)
 const chosen=candidates.find(x=>(ticket-=x.weight/max)<0)??candidates.at(-1)!
 log.push({key,value:chosen.value})
 if(log.length>limit)log.shift()
 return chosen.lines.map(([who,text,mood])=>[who,text.replaceAll('{目标}',c?.bound.name??'它'),mood])
}
export function validReplies(r:Roam){
 const recent=r.recentReplies,voice=r.session?.action?.voice
 if(recent!==undefined&&(!Array.isArray(recent)||recent.length>limit||recent.some(x=>typeof x?.key!=='string'||typeof x.value!=='string')))return false
 if(voice===undefined)return true
 if(!voice||typeof voice!=='object'||Array.isArray(voice))return false
 if(voice.ending!==undefined&&typeof voice.ending!=='string')return false
 if(voice.last!==undefined&&typeof voice.last!=='string')return false
 const {tail,peaks}=voice
 return (tail===undefined||Array.isArray(tail)&&tail.length<=12&&tail.every(x=>Array.isArray(x)&&Number.isInteger(x[0])&&x[0]>=-1&&x[0]<=3&&typeof x[1]==='string'))&&
  (peaks===undefined||!!peaks&&typeof peaks==='object'&&!Array.isArray(peaks)&&Object.values(peaks).every(Number.isFinite))
}
