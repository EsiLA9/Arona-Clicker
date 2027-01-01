import {memoryButton,itemIcon} from './roaming-journal'
export {bagSheet,memorySheet} from './roaming-journal'
import type {World} from './engine'
import {names} from './engine'
import {avatar,icon} from './art'
import {carried,capacity,itemActivity} from './roaming-belongings'
import {sceneEnergy,growthSlot,roamingTargets,companionLimit} from './roaming'
import {clickControl} from './conversation-ui'
import {catalogFor,normalCatalog} from './roaming-catalog'
import {playerChoices as choices,roamProgress,playbackToken,currentCue} from './roaming-play'
import {targets,studentAssists} from './roaming-events'
import {traits,grades} from './attributes'
import {rankOf} from './translation'
import {explain} from './roaming-check'
const esc=(x:unknown)=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const button=(id:string,label:string,cls='secondary')=>'<button type="button" data-act="'+esc(id)+'" class="'+cls+'">'+label+'</button>'
export function roamClickView(w:World){
 const s=w.roam.session!,scene=s.scene,p=roamProgress(w),options=choices(w),energy=scene?sceneEnergy(scene):null
 const mark=p?.behavior==='修理'?'wire':p?.behavior==='搜寻'?'search':p?.behavior==='运动'?'walk':p?.behavior==='协助'?'help':p?.behavior==='观察'?'page':'chat'
 const tone=!scene?'travel':scene.tags.includes('灯会')?'festival':scene.tags.includes('柜台')?'counter':scene.tags.includes('设备')?'workshop':scene.tags.includes('高处')?'roof':scene.tags.includes('办公')?'office':scene.tags.includes('街道')?'alley':'park'
 const c=currentCue(w)
 const verb=s.blocked?'再试一次':c?.phase==='choice'&&c.selected===undefined?'请先选择':c?.verb??(options.length?'回应':p?.verb??(scene?'继续探索':'出发'))
 return {actor:'',verb,mark,tone,detail:c?.phase??'',energy,total:c?.total??p?.total??1,done:c?.done??p?.done??0} as const
}
export function renderRoamClick(w:World){
 const v=roamClickView(w)
 return clickControl('roam-step:'+playbackToken(w),v.actor,v.verb,v.mark,v.total,v.done,v)
}
export function statusLine(w:World){
 const s=w.roam.session;if(!s)return '值班中 · 尚未出发'
 return [s.profile,s.scene?.name??'办公室门前',s.blocked?'等候条件':w.contacts||w.mode!=='chat'?'暂挂 · 查看其他内容':choices(w).length?'可直接选择':roamClickView(w).verb].join('　/　')
}
export function companionPanel(w:World){
 const r=w.roam,s=r.session,bag=carried(r.items)
 let assists:ReturnType<typeof studentAssists>=[];try{assists=studentAssists(r)}catch{/* Unreadable student data does not block the notebook. */}
 return '<aside class="panel right roamNotebook"><section class="roamTitle"><small>夏莱　/　漫游</small><h2>老师</h2><div class="roamTotals"><span>已完成 <b>'+r.completed+'</b></span><span>同行 <b>'+(s?.companions.length??0)+'</b></span></div>'+memoryButton(w)+(s?.blocked?'<small>'+esc(s.note)+'</small>':'')+'</section>'+
 '<section class="roamStats"><h3>老师的属性 <small>成长满槽 +1</small></h3>'+r.teacherStats.map((value,j)=>'<div class="roamTrait" data-stat="'+j+'" data-roam-stat="'+j+'"><span class="traitChip">'+traits[j]+'</span><span class="roamTraitBars"><span class="traitTrack"><span style="width:'+Math.min(100,value/9)+'%"></span></span><span class="roamGrowth" title="成长 '+r.teacherGrowth[j]+' / '+growthSlot+'" aria-label="成长 '+r.teacherGrowth[j]+' / '+growthSlot+'">'+Array.from({length:growthSlot},(_,n)=>'<i'+(n<r.teacherGrowth[j]?' class="lit"':'')+'></i>').join('')+'</span></span><b data-grade="'+grades[rankOf(value)]+'">'+grades[rankOf(value)]+'</b><strong>'+value+'</strong><small class="roamAssist"'+(assists[j]?' title="'+esc(names[assists[j]!.id]+' · 判定阶级 +'+assists[j]!.bonus)+'"':'')+'>'+(assists[j]?'协 +'+assists[j]!.bonus:'')+'</small></div>').join('')+'</section>'+
 '<section class="roamInventory"><h3>随身物品 <small>'+bag.length+' / '+capacity+'</small></h3>'+
 (bag.length?bag.map(x=>'<div class="roamItem" data-roam-item="'+esc(x.id)+'"><span class="roamItemIcon">'+itemIcon(x)+'</span><div><b>'+esc(x.name)+'</b><small>'+esc(Object.values(x.fields).join(' · ')+(x.used?' · 已发挥用途':''))+'</small></div></div>').join(''):'<p class="quiet">暂未获得物品</p>')+button('roam-bag',icon('bag')+'查看行囊'+icon('right'),'spotName')+'</section>'+
 '<footer>'+button('roam-notes',icon('book')+' 现场笔记','minor')+'</footer></aside>'
}
/** The active walk has its own navigation pane; the ordinary Area owns neither its routes nor its team. */
export function roamingNavigation(w:World,hero:string){
 const r=w.roam,s=r.session,c=catalogFor(s?.profile??r.preferred??'')??normalCatalog
 const paths=roamingTargets(r,c)
 const rows=paths.map(x=>'<div class="roamDestination" data-roam-target="'+esc(x.id)+'">'+icon('pin')+'<div><b>'+esc(x.name)+'</b><small>'+esc(x.tags.join(' · '))+'</small></div>'+(s?.scene?.relation===x.id?'<small class="roamHere">再访</small>':'')+'</div>').join('')
 const team=(s?.companions??[]).map(n=>'<div class="roamPal">'+button('dm'+n,avatar(n)+'<b>'+names[n]+'</b>','person')+button('roam-bye:'+n,'道别','minor')+'</div>').join('')
 return '<aside class="panel left roamNavigation">'+hero+'<div class="side roamNavigator">'+
  '<section class="roamRoutes"><h3>漫游路线</h3><div class="roamLocation">'+icon('pin')+'<div><small>当前所在</small><b>'+esc(s?.scene?.name??(s?'途中':'夏莱'))+'</b></div></div><h3>可能前往 <small>'+paths.length+'</small></h3><p class="roamRouteHint">'+(s?.scene?'完成眼前的经历后继续前行。':'沿着路线随机遇见新的地点。')+'</p><div class="roamDestinations">'+(rows||'<p class="quiet">暂无可达地点</p>')+'</div></section>'+
  '<section class="roamTeam"><h3>同行学生 <small>'+(s?.companions.length??0)+' / '+companionLimit+'</small></h3>'+(team||'<p class="quiet">目前独自散步，遇到学生后可以邀请同行。</p>')+'</section>'+
  '<footer class="roamNavTools">'+button('localmap',icon('pin')+'校园地图'+icon('right'),'minor')+'</footer></div></aside>'
}
export function notesSheet(w:World){
 const r=w.roam,s=r.session,c=catalogFor(s?.profile??'')??normalCatalog,scene=s?.scene,frame=scene?.stack.at(-1),node=s?.node&&c.nodes.get(s.node),pool=frame&&c.pools.get(frame.pool)
 const sections=[['路径',node?node.edges.map(e=>e.to+' ×'+e.weight+(e.requires&&!r.facts.includes(e.requires)?'（条件未满足）':'')).join('、'):'从 '+c.p.start+' 出发'],['地点',s?.node?(c.groups.get(s.node)??[]).map(e=>e.id+' ×'+e.weight+(e.requires&&!r.facts.includes(e.requires)?'（未开放）':'')).join('、'):'未抽取'],['环境',scene?.tags.join('、')??'无'],['规则',c.p.rules.filter(x=>x.tags.every(t=>scene?.tags.includes(t))).map(x=>x.id+' → '+x.pool).join('、')||'无命中，使用默认池'],['候选池',scene?.stack.map(f=>f.pool).join(' → ')??'无'],['当前成员',pool?.members.map(m=>{const why=frame!.exhausted.includes(m.id)?'已抽尽':(frame!.used[m.id]??0)>=(m.max??Infinity)?'达到次数':frame!.last[m.id]!==undefined&&r.completed-frame!.last[m.id]<(m.cooldown??0)?'冷却中':m.kind==='entry'&&!targets(r,m.ref).allowed?'当前资格不符':'可选';return m.id+' ×'+m.weight+'（'+why+'）'}).join('、')??'无'],['场景精力',scene?sceneEnergy(scene).left+' / '+sceneEnergy(scene).max:'未到达'],['进行中',s?.action?.id??'无'],['节奏',(()=>{const p=roamProgress(w);return p?'节点 '+(p.node+1)+' / '+p.behavior+' · '+p.difficulty+' · '+p.textLength+' 字 · '+p.done+'/'+p.total+' Click':'尚未进入事件'})()],['最近结果',s?.note??'未开始'],['最近判定',r.lastCheck?explain(r.lastCheck,names):'无']]
 return '<p>这里仅查看现场，不会提前抽签或改动存档。</p><dl>'+sections.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+(!s?'':s.action||s.cue?'<p>请先完成当前段落，再试走。</p>':(() => {
 const loc=s.scene,ids=loc?pool?.members.map(m=>({cmd:'member',v:m.id,label:m.id}))??[]:(s.node?c.nodes.get(s.node)?.edges.map(e=>({cmd:'node',v:e.to,label:e.to}))??[]:[{cmd:'node',v:c.p.start,label:c.p.start}])
 if(loc&&loc.stack.length===1&&!loc.stack[0].visits){const matched=c.p.rules.filter(x=>x.tags.every(t=>loc.tags.includes(t))).map(x=>x.pool);if(c.p.fallback)matched.push(c.p.fallback);ids.push(...[...new Set(matched)].map(v=>({cmd:'pool',v,label:'切到 '+v})))}
 if(loc&&s.node)ids.push(...(c.groups.get(s.node)??[]).map(x=>({cmd:'site',v:x.id,label:'重抽 '+(x.name??c.places.get(x.place)?.name)})),{cmd:'leave',v:'now',label:'结束现场'})
 return '<h3>显式试走</h3><p>以下操作会实际推进；不能越过资格或跳过选项。</p>'+ids.map(x=>button('roam-force:'+x.cmd+':'+x.v,esc(x.label),'minor')).join('')
 })())+button('roam-season',r.season?'结束试办灯市':'试办灯市','secondary')
}
export function profileButtons(w:World){if(!w.roam.season)return '';return '<p>'+button('roam-profile:放课','平日散步')+button('roam-profile:灯市','逛灯市')+'</p>'}
