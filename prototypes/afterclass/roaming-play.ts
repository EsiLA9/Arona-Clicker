import {dialogueMessage as line} from './stories'
import type {World,DialogueLine} from './engine'
import {normalCatalog,type Catalog} from './roaming-catalog'
import {complete,enterRoam,selectStep,type Directive,type RoamAction} from './roaming'

type Episode={lines:DialogueLine[],options?:{label:string,say:string}[]}
export const episodes:Record<string,Episode>={
 clock:{lines:[[-1,'墙上挂钟慢了一拍。指针追上来，走廊里又只剩下风声。'],[3,'嗯，正好赶上放学。']]},
 find:{lines:[[-1,'文件柜下有什么亮了一下。'],[3,'谁把东西落在这儿了？']],options:[{label:'弯腰找找',say:'先帮它找个去处。'},{label:'先不动它',say:'也许失主马上就回来了。'}]},
 greet:{lines:[[-1,'广场边的路灯刚亮，有人隔着人群朝你挥手。'],[1,'老师！您今天也散步吗？','joy']],options:[{label:'一起走一段',say:'走吧，路上慢慢聊。'},{label:'聊两句就好',say:'看见你精神不错就好。'}]},
 sky:{lines:[[-1,'一架纸飞机滑过视野。落地前，它借着风又抬了一下头。'],[3,'今天的风向，是往学校。']]},
 rest:{lines:[[-1,'木椅还存着一点下午的暖意。远处传来车铃声。'],[3,'晚点回办公室也没关系。']]}
}

export const playbackToken=(w:World)=>{const r=w.roam,s=r.session,a=s?.action;return [r.sequence,r.completed,s?.scene?.serial??0,a?.serial??0,a?.beat??0].join('.')}
export function choices(w:World){const a=w.roam.session?.action,e=a&&episodes[a.id];return a&&e&&a.beat>=e.lines.length?e.options??[]:[]}
export function setPlayback(w:World,cmd:'start'|'pause'|'continue'|'end'){
 if(w.area!==2)return false
 if(cmd==='end'){w.roam.session=null;w.roam.optIn=false;return true}
 const s=enterRoam(w.roam);w.roam.optIn=true;s.auto=true;s.paused=cmd==='pause';w.mode='chat';return true
}
export function playback(w:World,token:string,option?:number,opts:{manual?:boolean,directive?:Directive,checkCommit?:(a:RoamAction)=>void,catalog?:Catalog}={}){
 const r=w.roam,s=r.session;if(w.area!==2||!s||token!==playbackToken(w)||w.contacts||!opts.manual&&(!s.auto||s.paused))return false
 const cat=opts.catalog??normalCatalog;if(s.profile!==cat.p.id){s.note='找不到原来的散步配置；现场已保留。';s.paused=true;return false}
 if(!s.action){
  if(option!==undefined)return false
  const result=selectStep(r,cat,opts.directive);s.note=result
  if(result.startsWith('到达'))w.messages.push(line([-1,result.slice(2)+'。脚步声渐渐慢下来。']))
  if(!s.action&&!s.scene&&!result.startsWith('离开')){s.paused=true}
  return true
 }
 const a=s.action,e=episodes[a.id];if(!e){s.note='经历未找到，原现场未变。';s.paused=true;return false}
 if(a.beat<e.lines.length){if(option!==undefined)return false;w.messages.push(line(e.lines[a.beat++]));return true}
 const pick=option===undefined?undefined:e.options?.[option];if(e.options&&!pick||!e.options&&option!==undefined)return false
 const next=structuredClone(r);try{opts.checkCommit?.(a);if(!complete(next,a.serial))return false}catch(error){s.note=error instanceof Error?error.message:'这次经历尚未提交';s.paused=true;return false}
 w.roam=next;if(pick)w.messages.push(line([3,pick.say]));return true
}
