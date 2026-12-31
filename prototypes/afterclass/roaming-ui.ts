import type {World} from './engine'
import {names} from './engine'
import {avatar,icon} from './art'
import {carried,capacity} from './roaming-belongings'
import {catalogFor,normalCatalog} from './roaming-catalog'
import {playbackToken,choices} from './roaming-play'
import {targets} from './roaming-events'
import {traits,grades} from './attributes'
import {rankOf} from './translation'
const esc=(x:unknown)=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const button=(id:string,label:string,cls='secondary')=>'<button type="button" data-act="'+esc(id)+'" class="'+cls+'">'+label+'</button>'
export function statusLine(w:World){
 const s=w.roam.session;if(!s)return '值班中 · 尚未出发'
 return [s.profile,s.scene?.name??'办公室门前',s.blocked?'等候条件':w.contacts||w.mode!=='chat'?'暂挂 · 查看其他内容':choices(w).length?'等你回答':'等待 Click'].join('　/　')
}
export function companionPanel(w:World){
 const r=w.roam,s=r.session,bag=carried(r.items)
 return '<aside class="panel right roamNotebook"><section class="roamTitle"><small>夏莱　/　漫游</small><h2>老师</h2><div class="roamTotals"><span>已完成 <b>'+r.completed+'</b></span><span>同行 <b>'+(s?.companions.length??0)+'</b></span></div>'+(s?.blocked?'<small>'+esc(s.note)+'</small>':'')+'</section>'+
 '<section class="roamStats"><h3>老师的属性 <small>结算后更新</small></h3>'+r.teacherStats.map((value,j)=>'<div class="roamTrait" data-stat="'+j+'" data-roam-stat="'+j+'"><span class="traitChip">'+traits[j]+'</span><span class="traitTrack"><span style="width:'+Math.min(100,value/9)+'%"></span></span><b data-grade="'+grades[rankOf(value)]+'">'+grades[rankOf(value)]+'</b><strong>'+value+'</strong></div>').join('')+'</section>'+
 '<section class="roamInventory"><h3>随身物品 <small>'+bag.length+' / '+capacity+'</small></h3>'+
 (bag.length?bag.map(x=>'<div class="roamItem" data-roam-item="'+esc(x.id)+'"><span class="roamItemIcon">'+icon(x.template==='badge'?'star':x.template==='ticket'?'mail':'bag')+'</span><div><b>'+esc(x.name)+'</b><small>'+esc(Object.values(x.fields).join(' · '))+'</small></div></div>').join(''):'<p class="quiet">暂未获得物品</p>')+button('roam-bag',icon('bag')+'查看行囊'+icon('right'),'spotName')+'</section>'+
 '<section><h3>同行学生</h3>'+(s?.action?.student!==undefined?'<p class="quiet">此刻在场 · '+names[s.action.student]+'</p>':'')+
 (s?.companions.length?s.companions.map(n=>'<div class="roamPal">'+button('dm'+n,avatar(n)+'<b>'+names[n]+'</b>','person')+button('roam-bye:'+n,'道别','minor')+'</div>').join(''):'<p class="quiet">老师独自散步。路上遇见同学，可以邀请一起走。</p>')+'</section>'+
 '<footer>'+button('roam-notes',icon('book')+' 现场笔记','minor')+'</footer></aside>'
}
export function bagSheet(w:World){
 const bag=carried(w.roam.items),a=w.roam.session?.action,eligible=a?.id==='finish'?targets(w.roam,'finish').items:[];return '<p>随身携带 '+bag.length+' / '+capacity+' 件。交给谁、是否使用，等遇到合适的场合再决定。</p>'+bag.map((x,j)=>'<div class="roamBag"><b>'+esc(x.name)+'</b><small>行囊 '+(j+1)+' · '+esc(x.source)+' · '+esc(x.origin??'拾取')+' · 第 '+x.acquired+' 次经历</small><span>'+Object.entries(x.fields).map(([k,v])=>esc(k)+'：'+esc(v)).join('、')+(x.recognized!==undefined?' · '+names[x.recognized]+'已经辨认':'')+'</span>'+(eligible.some(y=>y.id===x.id)?button('roam-target:'+playbackToken(w)+':'+x.id,x.id===a?.item?'当前这件':'选用这件','minor'):'')+'</div>').join('')
}
export function notesSheet(w:World){
 const r=w.roam,s=r.session,c=catalogFor(s?.profile??'')??normalCatalog,scene=s?.scene,frame=scene?.stack.at(-1),node=s?.node&&c.nodes.get(s.node),pool=frame&&c.pools.get(frame.pool)
 const sections=[['路径',node?node.edges.map(e=>e.to+' ×'+e.weight+(e.requires&&!r.facts.includes(e.requires)?'（条件未满足）':'')).join('、'):'从 '+c.p.start+' 出发'],['地点',s?.node?(c.groups.get(s.node)??[]).map(e=>e.id+' ×'+e.weight+(e.requires&&!r.facts.includes(e.requires)?'（未开放）':'')).join('、'):'未抽取'],['环境',scene?.tags.join('、')??'无'],['规则',c.p.rules.filter(x=>x.tags.every(t=>scene?.tags.includes(t))).map(x=>x.id+' → '+x.pool).join('、')||'无命中，使用默认池'],['候选池',scene?.stack.map(f=>f.pool).join(' → ')??'无'],['当前成员',pool?.members.map(m=>{const why=frame!.exhausted.includes(m.id)?'已抽尽':(frame!.used[m.id]??0)>=(m.max??Infinity)?'达到次数':frame!.last[m.id]!==undefined&&r.completed-frame!.last[m.id]<(m.cooldown??0)?'冷却中':m.kind==='entry'&&!targets(r,m.ref).allowed?'当前资格不符':'可选';return m.id+' ×'+m.weight+'（'+why+'）'}).join('、')??'无'],['进行中',s?.action?.id??'无'],['最近结果',s?.note??'未开始']]
 return '<p>这里仅查看现场，不会提前抽签或改动存档。</p><dl>'+sections.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+(!s?'':s.action?'<p>已有进行中的经历，不能改抽。</p>':(() => {
 const loc=s.scene,ids=loc?pool?.members.map(m=>({cmd:'member',v:m.id,label:m.id}))??[]:(s.node?c.nodes.get(s.node)?.edges.map(e=>({cmd:'node',v:e.to,label:e.to}))??[]:[{cmd:'node',v:c.p.start,label:c.p.start}])
 if(loc&&loc.stack.length===1&&!loc.stack[0].visits){const matched=c.p.rules.filter(x=>x.tags.every(t=>loc.tags.includes(t))).map(x=>x.pool);if(c.p.fallback)matched.push(c.p.fallback);ids.push(...[...new Set(matched)].map(v=>({cmd:'pool',v,label:'切到 '+v})))}
 if(loc&&s.node)ids.push(...(c.groups.get(s.node)??[]).map(x=>({cmd:'site',v:x.id,label:'重抽 '+(x.name??c.places.get(x.place)?.name)})),{cmd:'leave',v:'now',label:'结束现场'})
 return '<h3>显式试走</h3><p>以下操作会实际推进；不能越过资格或跳过选项。</p>'+ids.map(x=>button('roam-force:'+x.cmd+':'+x.v,esc(x.label),'minor')).join('')
 })())+button('roam-season',r.season?'结束试办灯市':'试办灯市','secondary')
}
export function profileButtons(w:World){if(!w.roam.season)return '';return '<p>'+button('roam-profile:放课','平日散步')+button('roam-profile:灯市','逛灯市')+'</p>'}
