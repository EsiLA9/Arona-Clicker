import {sceneEnergy,type Roam,type RoamAction} from './roaming'
import {catalogFor,type Catalog,type Member} from './roaming-catalog'
import {followUpSource,type Opportunity} from './roaming-memories'
import {choose} from './roaming-random'
import {episodes} from './roaming-content'
export type DirectorState={value:number;last:number;cooldown:number;rng:number;reason?:string}
export function directorState(r:Roam):DirectorState{return r.director??={value:0,last:Math.max(0,r.completed-1),cooldown:0,rng:(r.rng^0xa5d37c91)>>>0}}
export const special=(id:string)=>id.startsWith('later-')||id.startsWith('key')&&id!=='keyFind'||id==='miracleVisitor'
export function accountDirector(r:Roam,a:RoamAction){
 if(r.session?.anchor!==2)return
 const d=directorState(r);if(d.last>=r.completed)return
 d.last=r.completed
 if(a.directed){d.value=Math.max(0,d.value-100);d.cooldown=r.completed+2;return}
 if(special(a.id))return
 const e=episodes[a.id],amount=a.challenge?15:e.behavior?.kind==='acquire'||e.local||e.authoring?.[0]==='搜寻'?10:7
 d.value=Math.min(150,d.value+amount)
}
export function keyTargets(r:Roam,id:string){
 const scene=r.session?.scene;if(!scene)return []
 return r.items.filter(x=>x.template==='key'&&x.state==='携带'&&x.holder==='老师'&&x.expectation?.status==='pending'&&
  (x.expectation.deferUntil??0)<=r.completed&&(
   id==='keyDoor'?scene.amenities?.includes('locked-door')&&(!scene.doorKey||x.fields['刻号']===scene.doorKey)&&!r.facts.includes('仓库门已打开'):
   id==='keyReturn'?r.completed>=x.expectation.deadline||scene.amenities?.includes('lost-found'):
   id==='keyClue'?r.completed>=x.expectation.earliest&&x.expectation.attempts<2&&scene.tags.some(t=>['人群','柜台','办公','设备'].includes(t)):false))
}
const followMember=(id:string):Member=>({id,kind:'entry',ref:id,weight:6,max:1})
export function boundary(r:Roam,manual?:string,catalog?:Catalog):{extra?:Member;natural?:Member;source?:Opportunity|null;force?:string;paid?:boolean;state?:DirectorState;reason?:string}{
 const s=r.session,scene=s?.scene
 if(s?.anchor!==2||!scene||scene.stack.length!==1||sceneEnergy(scene).left===0)return {}
 const frame=scene.stack[0],root=scene.localPools?.find(p=>p.id===frame.pool)??(catalog??catalogFor(s.profile))?.pools.get(frame.pool)
 if(!root||frame.visits>=(scene.limit??root.limit))return {}
 const source=followUpSource(r),follow=source&&'later-'+source.thread
 const natural=follow?followMember(follow):undefined
 const door=keyTargets(r,'keyDoor').length>0,returns=keyTargets(r,'keyReturn')
 const overdue=returns.some(x=>r.completed>=x.expectation!.deadline)
 const free=overdue?'keyReturn':door?'keyDoor':returns.length?'keyReturn':undefined
 if(manual){
  if(['keyDoor','keyReturn','keyClue'].includes(manual)&&keyTargets(r,manual).length)return {extra:followMember(manual)}
  return {extra:natural,source:source??null}
 }
 if(free&&!(frame.used[free]??0))return {extra:followMember(free),force:free,reason:'自然与保底 · '+free}
 const old=r.director
 if(!old||old.value<100||r.completed<old.cooldown)return {extra:natural,source:source??null}
 const candidates:{id:string;weight:number}[]=[]
 if(follow&&!(frame.used[follow]??0))candidates.push({id:follow,weight:1})
 // Major encounters are independent from a memory. They require a genuine gathering place.
 if(!(frame.used.miracleVisitor??0)&&scene.tags.some(t=>['人群','柜台','高处'].includes(t)))candidates.push({id:'miracleVisitor',weight:1})
 if(!(frame.used.keyClue??0)&&keyTargets(r,'keyClue').length)candidates.push({id:'keyClue',weight:1})
 if(!candidates.length)return {extra:natural,source:source??null,reason:'奇迹值充足，暂无合格候选'}
 const state={...old},random=()=>{state.rng=(Math.imul(state.rng,1664525)+1013904223)>>>0;return state.rng/4294967296}
 const picked=choose(candidates,random)!
 state.reason='奇迹：'+picked.id
 return {extra:followMember(picked.id),natural,source:source??null,force:picked.id,paid:true,state,reason:state.reason}
}
