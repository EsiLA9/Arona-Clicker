import type {World} from './engine'
import {active} from './stories'
import {fixedCatalog} from './roaming-catalog'
import {enterFixed} from './roaming'
import {episodes,playback,playbackToken} from './roaming-play'
export {payout} from './roaming-daily'

function session(w:World){return w.roam.session?.anchor===w.area?w.roam.session:w.roam.fixed?.[w.area]}
export function passiveInput(w:World,_line:number){
 const a=session(w)?.action,e=a&&episodes[a.id],daily=e?.stationary
 if(a&&daily&&a.beat>=e.lines.length)return {verb:daily.finish,total:daily.taps,done:a.nodeTaps??0,reward:daily.stock}
 return {verb:a?.beat===1?daily?.action??'点击':'点击',total:1,done:0,reward:0}
}
/** Fixed Areas use the shared candidate selection, line playback and atomic completion.
 * This presentation has no arrival/discovery/energy meter; only its familiar final collection input. */
export function chatter(w:World,line:number){
 if(active(w)||w.contacts||w.mode!=='chat'||(!w.work&&w.area===0))return false
 const catalog=fixedCatalog(line,w.area)
 if(!catalog)return false
 const s=enterFixed(w.roam,w.area,catalog.p.id)
 const step=()=>playback(w,playbackToken(w),undefined,{catalog,manual:true})
 // One-time bridge for an old, already-read passive episode. No reward is issued by migration.
 const old=w.chatter[w.area]
 if(!s.scene){
  if(!step())return false
  if(old?.id&&old.next>0&&catalog.entries.has(old.id)){
   const member=catalog.pools.get('daily')!.members.find(m=>m.ref===old.id)!
   if(playback(w,playbackToken(w),undefined,{catalog,manual:true,directive:{member:member.id}})){
    s.action!.beat=Math.min(old.next,episodes[old.id].lines.length)
    s.action!.nodeTaps=old.collect?old.done:0
    if(!old.collect&&s.action!.beat===episodes[old.id].lines.length){s.lastEvent=old.id;s.action=null}
   }
  }
  if(old)Object.assign(old,{id:'',next:0,done:0,collect:false})
 }
 if(!s.action&&!step())return false
 const a=s.action;if(!a)return false
 const e=episodes[a.id],daily=e?.stationary;if(!daily)return false
 if(a.beat<e.lines.length)return step()?'line':false
 const done=a.nodeTaps??0
 if(done+1<daily.taps){a.nodeTaps=done+1;return 'charging'}
 return step()?'paid':false
}
