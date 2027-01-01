import {cardHeader,compactCard,cardTilt} from './training'
import {traitNames} from './translation'
import type {Skin} from './skins'

/** The already-rendered card's immutable history values, not a new live capability lookup. */
export type CardInspection={group:string;skin:Skin;type:string;grade:string;stat?:number;related?:number;skill:boolean;title:string;target:string;description:string;effect:string;details:string[];energy:string;badge:string}
const esc=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const trait=(stat?:number,minor=false)=>stat===undefined||!traitNames[stat]?'':'<span class="traitChip'+(minor?' minorTrait':'')+'" data-stat="'+stat+'">'+traitNames[stat]+'</span>'
function inspectionFace(c:CardInspection,large=false){
 const details=[...new Set(c.details)].filter(x=>x!==c.effect)
 return '<div class="trainingFace '+(c.skill?'skillFace ':'')+(c.type==='条件'?'conditionCard':'')+'" data-stat="'+esc(c.stat??'')+'" data-grade="'+esc(c.grade)+'">'+
 cardHeader(c.group,c.skin,esc(c.type),esc(c.grade),c.related)+
 '<div class="trainingBody"><div class="trainingHeading"><strong>'+esc(c.title)+'</strong><span class="trainingTraits">'+trait(c.stat)+trait(c.related,true)+'</span></div>'+
 '<div class="cardNumbers"><span>'+esc(c.effect)+'</span><span>'+esc([c.badge,c.energy].filter(Boolean).join(' · '))+'</span></div>'+
 '<p class="trainingCopy">'+esc(c.description)+'</p>'+
 (large&&details.length?'<div class="inspectEffects">'+details.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+
 '<div class="trainingSource"><small>'+esc(c.target)+'</small></div></div><div class="trainingScope">'+esc(c.group+' · '+c.target)+'</div></div>'
}
/** Can draw a temporary event condition, consequence or historical action without a card ID or pool lookup. */
export type VisualCardSpec=Pick<CardInspection,'title'> & Partial<Omit<CardInspection,'title'>>
export function renderVisualCard(spec:VisualCardSpec,size:'small'|'medium'|'large'='small',options:{seq?:number;seed?:number;preparing?:boolean}={}){
 const c:CardInspection={group:'观察',skin:'标准',type:'事件',grade:'',skill:false,target:'',description:'',effect:'',details:[],energy:'',badge:'',...spec}
 if(size!=='small')return inspectionFace(c,size==='large')
 const seed=Math.imul((options.seed??options.seq??0),0x9e3779b1)>>>0,tilt=cardTilt(seed/2**32,(seed%997)/997)
 const face=compactCard({group:c.group,skin:c.skin,type:esc(c.type),grade:esc(c.grade),related:c.related,badge:esc(c.badge),title:esc(c.title),target:esc(c.target),
  effect:'<span class="tripEffectText">'+esc(c.effect)+'</span>',energy:c.energy?'<span>'+esc(c.energy)+'</span>':''})
 const detail=[c.target,c.title,c.grade,c.description,c.effect,c.energy,...c.details].filter(Boolean).join(' · ')
 return '<button type="button" data-inspect-card="'+esc(JSON.stringify(c))+'" class="actionTile tripCard '+(options.preparing?'winding ':'')+(c.skill?'rare ':'')+(c.type==='条件'?'conditionCard':'')+'" data-stat="'+esc(c.stat??'')+'" data-play="'+(options.seq??0)+'" style="--trip-tilt:'+tilt.toFixed(2)+'deg" aria-label="'+esc(detail)+'">'+face+'</button>'
}
/** One read-only popover for all hanging and HUD cards. It never dispatches a game command. */
export function installEncounterCardInspection(){
 const panel=document.createElement('div');panel.className='inspectCardPreview';panel.setAttribute('popover','manual');panel.hidden=true;document.body.append(panel)
 let source:HTMLElement|undefined,pinned=false,skipHover:HTMLElement|undefined
 const card=(target:EventTarget|null)=>target instanceof Element?target.closest<HTMLElement>('[data-inspect-card]'):null
 const hide=(focus=false)=>{
  const prior=source;if(pinned)skipHover=prior;source=undefined;pinned=false
  panel.hidePopover?.();panel.hidden=true;panel.replaceChildren()
  if(focus&&prior?.isConnected)prior.focus()
 }
 function show(el:HTMLElement,large:boolean){
  let data:CardInspection
  try{data=JSON.parse(el.dataset.inspectCard!)}catch{return}
  if(!data||typeof data.title!=='string'||!Array.isArray(data.details))return
  source=el;pinned=large;panel.hidden=false;panel.classList.toggle('inspectLarge',large)
  panel.setAttribute('role',large?'dialog':'tooltip');panel.setAttribute('aria-label',data.title)
  panel.innerHTML=(large?'<button type="button" class="inspectClose" aria-label="关闭卡牌"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button>':'')+
   '<div class="'+(large?'trainingPreviewCard':'inspectMediumCard')+'">'+renderVisualCard(data,large?'large':'medium')+'</div>'
  if(!panel.matches(':popover-open'))panel.showPopover?.()
  const a=el.getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight
  const x=large?a.left+(a.width-w)/2:a.right+w+15<innerWidth?a.right+12:a.left-w-12
  const y=a.top+(a.height-h)/2
  panel.style.left=Math.max(10,Math.min(innerWidth-w-10,x))+'px';panel.style.top=Math.max(large?22:10,Math.min(innerHeight-h-10,y))+'px'
  if(large)panel.querySelector<HTMLButtonElement>('.inspectClose')?.focus()
 }
 document.addEventListener('pointerover',e=>{const el=card(e.target);if(e.pointerType==='touch'||pinned||!el||el===skipHover||card(e.relatedTarget)===el)return;show(el,false)})
 document.addEventListener('pointerout',e=>{const el=card(e.target),next=card(e.relatedTarget);if(skipHover===el&&next!==el)skipHover=undefined;if(!pinned&&source===el&&next!==el)hide()})
 document.addEventListener('click',e=>{
  const target=e.target as Element,el=card(target)
  if(panel.contains(target)){if(target.closest('.inspectClose'))hide(true);e.stopPropagation();return}
  if(el){e.preventDefault();e.stopPropagation();if(pinned&&source===el)hide(true);else show(el,true);return}
  if(source)hide()
 },true)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&source){e.preventDefault();e.stopPropagation();hide(pinned)}},true)
 document.addEventListener('scroll',()=>{if(!pinned&&source)hide()},true)
 document.addEventListener('afterclass:before-transition',()=>{if(source)hide()})
 window.addEventListener('resize',()=>{if(source)hide()})
}
