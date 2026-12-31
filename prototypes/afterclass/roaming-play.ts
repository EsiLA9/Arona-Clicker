import {dialogueMessage as line} from './stories'
import type {World,DialogueLine} from './engine'
import {explain} from './roaming-check'
import {names} from './engine'
import {traitNames} from './translation'
import {targets,bind,valid,roll,prep,settleEvent} from './roaming-events'
import {catalogFor,festivalCatalog,normalCatalog,type Catalog} from './roaming-catalog'
import {complete,enterRoam,selectStep,type Directive,type RoamAction} from './roaming'

type Growth=readonly [stat:number,amount:number]
type Option={label:string,say:string,value?:string,growth?:Growth}
type Episode={lines:DialogueLine[],options?:Option[],growth?:Growth}
export const episodes:Record<string,Episode>={
 clock:{growth:[4,2],lines:[[-1,'墙上挂钟慢了一拍。指针追上来，走廊里又只剩下风声。'],[3,'嗯，正好赶上放学。']]},
 find:{growth:[3,3],lines:[[-1,'文件柜下有什么亮了一下。'],[3,'谁把东西落在这儿了？']],options:[{value:'找找',label:'把发现带走',say:'先帮它找个去处。'},{label:'先不动它',say:'也许失主马上就回来了。'}]},
 greet:{growth:[5,3],lines:[[-1,'远处有人停下脚步，踮起脚向你挥手。'],[1,'老师！您今天也散步吗？','joy']],options:[{value:'邀请',label:'一起走一段',say:'走吧，路上慢慢聊。'},{label:'聊两句就好',say:'看见你精神不错就好。'}]},
 sky:{growth:[3,2],lines:[[-1,'一架纸飞机滑过视野。落地前，它借着风又抬了一下头。'],[3,'今天的风向，是往学校。']]},
 identify:{growth:[3,3],lines:[[-1,'斜光照亮了物件边上的印记。'],[3,'你也见过这个图案？']]},
 finish:{growth:[5,2],lines:[[-1,'老师停下脚步，翻出了随身的小东西。']]},
 farewell:{growth:[5,1],lines:[[-1,'街角响起一阵短促的自行车铃声。'],[3,'下次放学见。']]},
 repair:{growth:[4,4],lines:[[-1,'门廊的值班灯忽明忽暗。先看看接口。'],[3,'找到松动的地方了；试一下。']]},
 letter:{lines:[[-1,'告示板上多了一张转交回执。老师在旧记录旁添了一枚小小的对号。']]},
 returnLetter:{lines:[[-1,'告示板上贴着一张手写的感谢便签：「谢谢把徽章还回来的人。」']]},
 snack:{growth:[5,2],lines:[[-1,'柜台的玻璃瓶旁压着一张盖过章的饮料券。']]},
 lantern:{growth:[2,3],lines:[[-1,'纸灯上的星星借着晚风，一盏接一盏地转起来。'],[3,'让最后一盏也亮起来吧。']]},
 rest:{growth:[0,2],lines:[[-1,'木椅还存着一点下午的暖意。远处传来车铃声。'],[3,'晚点回办公室也没关系。']]},
 stairs:{growth:[0,4],lines:[[-1,'通向天桥的台阶一级接一级。老师加快了脚步。'],[3,'再走一小段，就当作放课后的锻炼吧。']]},
 carry:{lines:[[-1,'小卖部的纸箱堆到了门外，店员腾不出手。']],options:[{label:'帮忙搬到柜台',say:'交给我吧，放到这里就好。',growth:[1,4]},{label:'先帮忙腾出一条路',say:'先让搬运车有地方通过。',growth:[4,3]}]},
 ribbon:{growth:[2,4],lines:[[-1,'栏杆上的装饰缎带被风打成了结。'],[3,'沿着线头慢慢解开……好了！']]},
 directions:{lines:[[-1,'路口的指示牌转了半圈，一位访客正犹豫着看地图。']],options:[{label:'带他走到路口',say:'跟我来，走这边。',growth:[0,3]},{label:'解释一下附近的路线',say:'记住蓝色路标，就很好找了。',growth:[5,4]}]}
}

export const playbackToken=(w:World)=>{const r=w.roam,s=r.session,a=s?.action;return [r.cohort,r.sequence,r.completed,s?.scene?.serial??0,a?.serial??0,a?.beat??0].join('.')}
export function choices(w:World):Option[]{
 const r=w.roam,s=r.session,a=s?.action,e=a&&episodes[a.id];if(!a||!e||a.beat<e.lines.length||!valid(r,a))return []
 if(a.id==='finish'){const x=r.items.find(x=>x.id===a.item);if(!x)return []
 const opts=['保留','出售',...(a.student!==undefined?['赠送']:[]),...(x.recognized!==undefined&&s!.companions.includes(x.recognized)?['归还']:[]),...(x.template==='ticket'?['使用']:[])]
 return opts.map(value=>({value,label:value+(value==='赠送'?'给'+names[a.student!]:''),say:'这件'+x.name+'，就'+value+'吧。'}))}
 return e.options??[]
}
const append=(w:World,row:DialogueLine,stat?:number,itemChanged=false)=>{
 const m=line(row);w.messages.push({...m,...(stat!==undefined?{kind:'roamReward',roamStat:stat}:itemChanged?{kind:'find'}:{}),roamLine:++w.roam.lines});let count=0
 for(let i=w.messages.length-1;i>=0;i--){if(w.messages[i].roamLine!==undefined&&++count>80){w.messages.splice(i,1);if(w.anchor>=i)w.anchor=Math.max(0,w.anchor-1);break}}
}
export function profileRequest(w:World,id:string,season=w.roam.season){
 const r=w.roam,s=r.session;if(id===festivalCatalog.p.id&&!season||!catalogFor(id))return false
 r.season=season;r.preferred=id;r.requested=id;if(!s)return true
 if(!s.action||s.profile===festivalCatalog.p.id&&!season){s.action=null;s.scene=null;s.node=null;s.profile=id;r.requested=undefined}
 return true
}
// A player may explicitly pick a different held item for this particular encounter.
export function retarget(w:World,token:string,id:string){
 const r=w.roam,s=r.session,a=s?.action;if(w.area!==2||!s||!a||a.id!=='finish'||token!==playbackToken(w)||!valid(r,a))return false
 if(!targets(r,'finish').items.some(x=>x.id===id))return false
 if(a.item!==id){a.item=id;a.serial=++r.sequence;a.beat=0}
 return true
}
export function setPlayback(w:World,cmd:'start'|'end'){
 if(w.area!==2)return false
 if(cmd==='end'){w.roam.session=null;w.roam.optIn=false;return true}
 const s=enterRoam(w.roam,w.roam.requested??w.roam.preferred??(w.roam.season?festivalCatalog.p.id:normalCatalog.p.id));w.roam.optIn=true;s.auto=false;s.paused=false;s.blocked=false;w.mode='chat';return true
}
export function playback(w:World,token:string,option?:number,opts:{manual?:boolean,directive?:Directive,checkCommit?:(a:RoamAction)=>void,catalog?:Catalog}={}){
 const r=w.roam,s=r.session;if(w.area!==2||!s||token!==playbackToken(w)||w.contacts||!opts.manual&&s.paused)return false
 const cat=opts.catalog??catalogFor(s.profile);if(!cat||s.profile!==cat.p.id){s.note='找不到原来的散步配置；现场已保留。';s.paused=true;s.blocked=true;return false}
 if(s.profile===festivalCatalog.p.id&&!r.season){profileRequest(w,normalCatalog.p.id,false);return true}
 if(!s.action){
  if(option!==undefined)return false
  if(r.requested&&r.requested!==s.profile){profileRequest(w,r.requested);return true}
  const seed=r.rng;let result:string;try{result=selectStep(r,cat,opts.directive,id=>targets(r,id).allowed)}catch(error){r.rng=seed;s.paused=true;s.blocked=true;s.note=String(error);return false} s.note=result;s.blocked=false;s.paused=false
  if(!s.action&&!result.startsWith('到达')&&!result.startsWith('离开')&&!result.startsWith('指定候选池')){r.rng=seed;s.paused=true;s.blocked=true}
  const selected=w.roam.session?.action;if(selected)bind(r,selected)
  if(result.startsWith('到达'))append(w,[-1,result.slice(2)+'。脚步声渐渐慢下来。'])
  if(result.startsWith('离开'))append(w,[-1,'老师离开了'+(result==='离开现场'?'这里':result.slice(2))+'，继续向前走。'])
  if(!s.action&&!s.scene&&!result.startsWith('离开')){s.paused=true}
  return true
 }
 const a=s.action,e=episodes[a.id];if(!e){s.note='经历未找到，原现场未变。';s.paused=true;s.blocked=true;return false}
 if(!valid(r,a)){s.paused=true;s.note='当事人或物品已变化，可取消本次经历。';return false}
 if(a.beat<e.lines.length){if(option!==undefined)return false
  const row:[...DialogueLine]=[...e.lines[a.beat]]
  if(a.id==='greet'&&a.beat===1)row[0]=a.student!
  if(a.id==='identify'&&a.beat===1){row[0]=a.student!;row[1]='老师，这个'+r.items.find(x=>x.id===a.item)?.fields['印记']+'，我好像见过。'}
  if(a.id==='farewell'&&a.beat===1){row[0]=a.student!;row[1]='我得从这条路回去了。明天见，老师！'}
  if(a.id==='finish')row[1]='老师取出了「'+r.items.find(x=>x.id===a.item)?.name+'」。'
  let detail=''
  try{
   if(a.id==='find'&&a.beat===1){const check=roll(r,a,'look',3,2);r.lastCheck=check;detail=explain(check,names);prep(r,a,'look')}
   if(a.id==='repair'){const key=a.beat===0?'inspect':'repair',check=roll(r,a,key,a.beat===0?3:4,a.beat===0?3:a.checks?.inspect?.outcome==='顺利'?3:5);r.lastCheck=check;detail=explain(check,names)}
   if(a.id==='snack')prep(r,a,'counter')
  }catch(e){s.note=String(e);s.paused=true;s.blocked=true;return false}
  append(w,row);if(detail)append(w,[-1,detail]);a.beat++;s.blocked=false;s.paused=false;return true
 }
 const options=choices(w),pick=option===undefined?undefined:options[option];if(options.length&&!pick||!options.length&&option!==undefined)return false
 const next=structuredClone(r);let outcome;let gain=0;const growth=pick?.growth??e.growth;try{outcome=settleEvent(next,next.session!.action!,pick?.value);if(growth){const [stat,amount]=growth,check=Object.values(a.checks??{}).at(-1);gain=Math.min(Number.MAX_SAFE_INTEGER-next.teacherStats[stat],check?.outcome==='失手'?1:amount);next.teacherStats[stat]+=gain}opts.checkCommit?.(a);if(!complete(next,a.serial))return false}catch(error){s.note=error instanceof Error?error.message:'这次经历尚未提交';s.paused=true;s.blocked=true;return false}
 next.session!.blocked=false;next.session!.paused=false;w.roam=next;w.coins+=outcome.coins;if(pick)append(w,[3,pick.say]);if(outcome.text)append(w,[-1,outcome.text],undefined,r.items.filter(x=>x.holder==='老师').length!==next.items.filter(x=>x.holder==='老师').length);if(growth&&gain>0)append(w,[-1,traitNames[growth[0]]+' +'+gain],growth[0]);return true
}

/** One player click advances to a visible beat or decision. Internal draws and
 * silent completion need no additional empty click, and no clock drives this. */
export function advanceRoamClick(w:World,token:string){
 if(token!==playbackToken(w)||choices(w).length)return false
 const lines=w.roam.lines;let changed=false
 for(let i=0;i<4;i++){
  if(!playback(w,playbackToken(w),undefined,{manual:true}))return changed
  changed=true
  if(w.roam.lines!==lines||choices(w).length||w.roam.session?.blocked)return true
 }
 return changed
}
