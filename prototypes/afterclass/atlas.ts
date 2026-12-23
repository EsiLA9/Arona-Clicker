import {type Game,worlds,places,status,rate,units} from './engine'
import {icon as i,skyline} from './art'
const labels=[...worlds,'未知来信','共用联络簿','联络子图']
const pts=[[250,320],[490,452],[747,318],[475,185],[698,70]]
const colors=['#1884ed','#7966e9','#8199b3','#00a6bc','#258fc6']
const camera=()=>({x:0,y:0,k:1,id:0})
let parent=camera(),cam=parent,child=false
export function resetMap(id:number){
 child=false;parent=cam={...camera(),id}
}
export function select(id:number){cam.id=id}
export function deeper(){
 if(child){child=false;cam=parent}
 else{child=true;cam=camera()}
}
export function inSubmap(){return child}
export function destination(){return cam.id}
function island(n:number,g:Game){
 const [x,y]=child?[[306,335],[654,192]][n]:pts[n]
 const c=colors[n], selected=cam.id===n
 const label=child?labels[n]+' · 待办':labels[n]
 const base=`<path d="M-79 0L0 39 79 0V14L0 54 -79 14Z" fill="${c}" opacity=".48"/>
 <path d="M0 -40L79 0 0 40 -79 0Z" fill="#fff" stroke="${c}" stroke-width="2"/>
 <path d="M0 -31L63 0 0 31 -63 0Z" fill="${c}" opacity=".22"/>`
 const building=`<g stroke="${c}" stroke-width="1.5" stroke-linejoin="round">
 <path d="M-38 -1V-35L-5 -50 30 -33V3L-5 19Z" fill="#fff"/>
 <path d="M-5 -18L30 -33V3L-5 19Z" fill="${c}" opacity=".42"/>
 <path d="M-38 -35L-5 -18 30 -33 -5 -50Z" fill="${c}"/>
 <path d="M-32 -23L-12 -13M-32 -13L-12 -3M3 -11L24 -21M3 -1L24 -11" stroke-width="5" stroke-dasharray="5 3"/>
 <path d="M-14 -38V-75L4 -84 19 -76V-39L0 -30Z" fill="white"/>
 <path d="M0 -65L19 -76V-39L0 -30Z" fill="${c}" opacity=".53"/>
 <path d="M-14 -75L3 -96 19 -76 0 -65Z" fill="${c}"/>
 <circle cx="-7" cy="-60" r="4" fill="#ffec8c"/>
 <path d="M3 -94V-114L20 -108 4 -103" fill="#ffda4f"/>
 </g>`
 const sign=n===2?'lock':n===3?'book':n===4?'graph':'list'
 return `<g role="button" aria-label="${label}" data-act="node${n}" transform="translate(${x} ${y})" class="node">
 ${selected?'<ellipse rx="101" ry="54" fill="none" stroke="'+c+'" stroke-width="3" stroke-dasharray="12 7" class="orbit"/>':''}
 ${n<3?base:''}
 ${n<2&&!child?building:`<g transform="translate(0 ${n<3?-30:0})">${n===4?'<circle r="47" fill="none" stroke="#42c2fc" stroke-width="3"/>':''}<rect x="-29" y="-29" width="58" height="58" rx="10" transform="rotate(45)" fill="${c}" stroke="white" stroke-width="4"/><g transform="translate(-16 -16)" color="white">${i(sign).replace('<svg ','<svg width="32" height="32" ')}</g></g>`}
 <g transform="translate(0 ${n<3?77:61})"><rect x="-90" y="-17" width="180" height="37" rx="10" fill="white" stroke="${selected?c:'#cee3f4'}" stroke-width="2"/><text text-anchor="middle" y="8" fill="#17385c" font-size="18" font-weight="bold">${label}</text></g>
 ${g.line===n?'<g transform="translate(-46 -104)"><rect width="92" height="28" y="-42" fill="#176cdc" rx="14"/><text x="46" y="-23" text-anchor="middle" fill="white" font-size="15">当前世界</text><path d="M39 -11h14l-7 8Z" fill="#176cdc"/></g>':''}</g>`
}
export function mapView(g:Game){
 const n=cam.id,w=g.w[n],unlock=g.w.some(x=>x.posted)
 const edges=child?['306,335 654,192']:['250,320 490,452 747,318','250,320 475,185 698,70']
 const action=w?(g.line===n?'返回当前世界':'进入世界线'):n===3?(g.link?'已开启':unlock?'免费开启':'完成一次校门口行动后开启'):n===4?(g.link?'进入联络子图':'请先开启联络簿'):'尚未开放'
 const disabled=n===2||n===3&&(g.link||!unlock)||n===4&&!g.link
 return `<div class="atlas"><div class="crumb">${child?'<button data-act="up">'+i('back')+'返回上层</button>':i('graph')}　基建星图 ${child?' / 共用联络簿':''}</div>
 <svg id="map" viewBox="0 0 960 570">
 <g id="scene">${edges.map(e=>`<polyline points="${e}" stroke="#fff" stroke-width="11" fill="none"/><polyline points="${e}" stroke="#65b4e7" stroke-width="3" stroke-dasharray="8 6" fill="none"/>`).join('')}
 ${(child?[0,1]:[0,1,2,3,4]).map(j=>island(j,g)).join('')}</g></svg>
 <div class="zoom"><button data-act="minus">${i('minus')}</button><b id="percent"></b><button data-act="plus">${i('plus')}</button><button data-act="center" title="视图归位">${i('aim')}</button>拖移画布 · 滚轮缩放</div>
 <aside class="mapinfo panel"><div class="banner">${skyline}<small>${w?'世界线　/　0'+(n+1):'星图节点'}</small><h2>${labels[n]}</h2></div>
 <div class="info">${w?`<strong>${child?'当前待办':g.line===n?'当前世界线':'可进入'} · ${places[w.area]}</strong>
 <p>${n?'停课日的校门口，公告牌还等着大家传来消息。':'放学铃响了，广播室里传来翻动校样的声音。'}</p>
 <div class="slip">${i('mail')} ${status(w,n)}</div><p>${units[n]} · 库存记录 <b>${w.stock}</b>　+${rate(w)}/s</p>`:
 '<p>'+['','','信号还很微弱。目前只能辨认出一封来信。','全局强化 · 在星图上查看两条世界线各自的待办事项。','进入二级图，查看两边的待办，再决定去哪里。'][n]+'</p>'}
 <button class="primary" data-act="${w?'enter':n===3?'unlock':'sub'}" ${disabled?'disabled':''}>${action}${disabled?'':i('arrow')}</button></div></aside></div>`
}
export function zoom(scale:number,x=480,y=285){
 const old=cam.k
 cam.k=Math.max(.65,Math.min(2,scale*old))
 cam.x=x-(x-cam.x)*cam.k/old;cam.y=y-(y-cam.y)*cam.k/old
 paint()
}
export function paint(){
 document.getElementById('scene')!.setAttribute('transform',`translate(${cam.x} ${cam.y}) scale(${cam.k})`)
 document.getElementById('percent')!.textContent=Math.round(cam.k*100)+'%'
}
export function wireMap(){
 const map=document.getElementById('map') as unknown as SVGSVGElement
 let moved=false
 map.addEventListener('click',e=>{if(moved&&e.detail>0){moved=false;e.preventDefault();e.stopPropagation()}},true)
 const at=(e:MouseEvent)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM()!.inverse())
 map.onwheel=e=>{e.preventDefault();const p=at(e);zoom(e.deltaY>0?.9:1.11,p.x,p.y)}
 map.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  moved=false;const origin=at(e),x=cam.x,y=cam.y
  let drag=false
  map.onpointermove=move=>{
   const p=at(move)
   if(!drag&&Math.hypot(origin.x-p.x,origin.y-p.y)<5)return
   drag=true;moved=true;map.setPointerCapture(e.pointerId)
   cam.x=x+p.x-origin.x;cam.y=y+p.y-origin.y;paint()
  }
  map.onpointerup=map.onpointercancel=()=>{map.onpointermove=null;if(map.hasPointerCapture(e.pointerId))map.releasePointerCapture(e.pointerId)}
 }
 paint()
}
export function center(){cam.x=cam.y=0;cam.k=1;paint()}

