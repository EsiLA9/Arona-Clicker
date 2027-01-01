import {possibleDisposition} from './roaming-events'
import {icon} from './art'
import {names,type World} from './engine'
import {capacity,carried,itemActivity,eligibleUse,eligibleEnding,type Belonging} from './roaming-belongings'
import {currentOpportunities,threadFor,memoryLimit,type Memory} from './roaming-memories'

const hint=(m:Memory)=>m.thread&&!m.resolved?threadFor(m.thread)?.hint??'':''
const esc=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function memoryButton(w:World){
 const book=w.roam.memories??[],pending=currentOpportunities(w.roam).find(m=>hint(m))
 return '<button type="button" class="memoryLink" data-act="roam-memories">'+icon('book')+
 '<span>漫游足迹<small>'+esc(pending?hint(pending):book.at(-1)?.title??'把走过的地方记下来')+'</small></span>'+icon('right')+'</button>'
}
export function memorySheet(w:World){
 const book=(w.roam.memories??[]).slice().reverse()
 if(!book.length)return '<p>完成一段经历后，就能在这里回看。</p>'
 return '<p class="quiet">最近 '+memoryLimit+' 段经历 · '+currentOpportunities(w.roam).length+' 条线索待续</p><div class="walkLog">'+book.map(m=>
  '<article><small>第 '+m.at+' 次　'+esc(m.place)+'</small><strong>'+esc(m.title)+'</strong>'+esc(m.result)+
  (m.echo?'<div class="walkEcho">接续第 '+m.from+' 次'+(m.echo===m.result?'':' · '+esc(m.echo))+'</div>':'')+
  (hint(m)?'<small class="walkHint">待续　'+hint(m)+'</small>':m.resolved?'<small>后续见第 '+m.resolved+' 次</small>':'')+
  '</article>').join('')+'</div>'
}

export const itemIcon=(x:Belonging)=>icon(x.template==='badge'||x.template==='sticker'?'star':x.template==='ticket'||x.template==='bookmark'?'mail':x.template==='pencil'?'paper':x.template==='lens'?'aim':x.template==='watch'?'gear':'bag')
function purpose(w:World,x:Belonging){
 const r=w.roam,scene=r.session?.scene,tags=scene?.tags??[],use=itemActivity(x)
 if(x.holder===null)return '已'+esc(x.state)
 if(x.template==='key'&&x.expectation?.status==='pending')return r.completed>=x.expectation.deadline?'可联系值日联络处登记交还':'寻找刻号匹配的门，也可以向知情人询问'
 if(x.template==='badge')return x.recognized===undefined?'离开拾取地后，请同行学生辨认印记':'在室外请辨认出印记的同学转交'
 if(x.template==='ticket')return '遇到兑换机会时换一杯饮料'
 if(x.template==='cloth')return '维修打印机时提供「深度调查」'
 const passive=x.template==='lens'?'感知／思考判定 +1 · ':''
 if(use&&!x.used)return passive+use.verb+' · '+(eligibleUse(x,r.completed,tags,scene?.amenities)?'此处条件已满足':use.amenity?({merchant:'商贩',drinks:'饮料柜台',recycling:'分类回收',planter:'公共花盆','public-books':'公共书架','notice-board':'留言板','locked-door':'储物间门','lost-found':'失物联络处'}[use.amenity]):use.tags?.join(' / ')??'等待合适场所')
 return passive+(x.used?'已发挥用途 · ':'')+(eligibleEnding(x,r.completed,tags)&&possibleDisposition(r,x,(r.session?.companions??[]).some(n=>!r.absent.includes(n)))?'可等待交接':'随身携带中')
}
export function bagSheet(w:World){
 const r=w.roam,bag=carried(r.items),past=r.items.filter(x=>x.holder===null).reverse()
 function entry(x:Belonging){
  const history=(r.memories??[]).filter(m=>m.items.includes(x.id))
  return '<article class="walkItem"><header><span class="roamItemIcon">'+itemIcon(x)+'</span><strong>'+esc(x.name)+'</strong><small>'+x.value+' 社章估值</small></header>'+
   '<small>'+(x.acquired?'第 '+x.acquired+' 次 · ':'')+esc(x.source)+' · '+esc(x.origin??'拾取')+'</small>'+
   '<div>'+Object.entries(x.fields).map(([k,v])=>esc(k)+'　'+esc(v)).join(' · ')+(x.recognized!==undefined?' · '+esc(names[x.recognized]??'同学')+'已辨认':'')+'</div>'+
   '<div class="walkEcho">'+purpose(w,x)+'</div>'+
   (history.length?'<details><summary>物品经历 · '+history.length+'</summary>'+history.map(m=>'<p>第 '+m.at+' 次 · '+esc(m.place)+'　'+esc(m.result)+(m.resolved?' · 后续见第 '+m.resolved+' 次':'')+'</p>').join('')+'</details>':'')+'</article>'
 }
 return '<div class="walkCapacity">随身携带　'+bag.length+' / '+capacity+Array.from({length:capacity},(_,i)=>'<i class="'+(i<bag.length?'filled':'')+'"></i>').join('')+'</div>'+
 '<p class="quiet">遇到合适的事件时自动使用或交接。展开物品经历可回看去向。</p>'+
 (bag.map(entry).join('')||'<p>行囊还是空的。</p>')+
 (past.length?'<details class="walkPast"><summary>已离手 · '+past.length+' 件</summary>'+past.map(entry).join('')+'</details>':'')
}
