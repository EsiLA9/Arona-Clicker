import type {Belonging} from './roaming-belongings'
import {viewpoint} from './roaming-check'
import {cardNumbers,rankOf,statHint,translateStats,type Effect} from './translation'
import {word,description,skinSelect,skins,tripThemeCopy,tripThemeName,type Skin} from './skins'
import {cardArt} from './card-art'
import {avatar,skyline} from './art'
import {names} from './engine'
import {mountAttributes, traits, grades} from './attributes'
import {makeUnit} from './scene'
import {behaviorOf} from './round'
import {allowsCardGroup,keywordContexts,contextKeywords} from './card-rules'
import './training.css'

type Card = {
  id:string; name:string; group:string; domain:string; stat:number; related?:number; text:string
  effect:Effect; percent:number; sCost:number
  skill?:boolean; needs?:string; cap?:number; upgrade?:[string,string]; pierce?:number; speedBonus?:number; low?:{percent:number;stage?:string;text?:string;sCost?:number}
}
const cards:Card[] = [
  {id:'瞄准射击',name:'瞄准射击',group:'远距离射击',domain:'战斗',stat:3,needs:'远射',cap:4,effect:'伤害',percent:100,sCost:0,text:'瞄准远处单个目标。'},
  {id:'精确射击',name:'精确射击',related:2,group:'远距离射击',domain:'战斗',stat:3,needs:'远射',effect:'伤害',percent:120,sCost:-2,pierce:1,text:'等待目标停顿再开火，无视 1 点防御。',upgrade:['精确狙击','捕捉目标转身时露出的薄弱处。']},
  {id:'连续射击',name:'连续射击',related:0,group:'中距离射击',domain:'战斗',stat:2,needs:'中射',effect:'伤害',percent:110,sCost:-1,text:'以短点射压制单个目标。'},
  {id:'快速射击',name:'快速射击',related:3,group:'近距离射击',domain:'战斗',stat:2,needs:'近射',effect:'伤害',percent:80,sCost:1,speedBonus:2,text:'提高行动速度，迅速应对接近的目标。'},
  {id:'挥击',name:'挥击',low:{stage:'仓促反击',text:'抢在对手前出手，威力较低，不恢复技力。',percent:45,sCost:0},related:0,group:'近身格斗',domain:'战斗',stat:1,effect:'伤害',percent:100,sCost:1,text:'挥击身前的目标。'},
  {id:'观察周围',name:'观察周围',low:{percent:60},group:'观察',domain:'探索',stat:3,effect:'观察力',percent:100,sCost:1,text:'发现目标薄弱处，下一次有效推进获得加成。',upgrade:['敏锐观察','从尘埃与脚印中辨别近期活动。']},
  {id:'搜索物资',name:'搜索物资',related:3,group:'调查',domain:'探索',stat:4,effect:'调查力',percent:100,sCost:1,text:'检查可能藏有物资的位置。'},
  {id:'远方侦察',name:'远方侦察',group:'观察',domain:'探索',stat:3,needs:'观测',effect:'观察力',percent:120,sCost:-1,text:'辨认远处建筑的入口。'},
  {id:'保护队友',name:'保护队友',low:{percent:50},related:1,group:'掩护',domain:'支援',stat:0,effect:'护盾',percent:80,sCost:1,text:'挡在受威胁的队友前方。'},
  {id:'紧急包扎',name:'紧急包扎',low:{percent:50},related:4,group:'治疗',domain:'支援',stat:2,needs:'医疗',effect:'治疗量',percent:80,sCost:-2,text:'暂时包扎伤口。',upgrade:['熟练包扎','快速完成止血和固定。']},
  {id:'询问情况',name:'询问情况',group:'对话',domain:'交涉',stat:5,effect:'说服力',percent:100,sCost:1,text:'向交谈者询问情况，减少对方的疑虑。'},
  {id:'弱点狙击',name:'弱点狙击',related:4,group:'远距离射击',domain:'战斗',stat:3,skill:true,needs:'远射',effect:'伤害',percent:180,sCost:-6,pierce:2,text:'寻找掩体缝隙中的射击机会，无视 2 点防御。'},
  {id:'深度调查',name:'深度调查',related:3,group:'调查',domain:'探索',stat:4,skill:true,effect:'调查力',percent:160,sCost:-4,text:'对照线索还原现场经过。'},
  {id:'紧急救援',name:'紧急救援',related:2,group:'治疗',domain:'支援',stat:4,skill:true,needs:'医疗',effect:'治疗量',percent:160,sCost:-5,text:'判断伤势并优先处理危急伤口。'},
  {id:'引导话题',name:'引导话题',related:4,group:'对话',domain:'交涉',stat:5,skill:true,effect:'说服力',percent:150,sCost:-3,text:'把话题引向尚未解释的细节。'},
]
type Gear = {name:string; tags:string[]; grants:string[]}
type Loadout = {gear:Gear[]; taught:string[]}
const presets:Gear[] = [
  {name:'狙击步枪',tags:['远射'],grants:['瞄准射击']},
  {name:'突击步枪',tags:['中射'],grants:['连续射击']},
  {name:'手枪',tags:['近射'],grants:['快速射击']},
  {name:'望远镜',tags:['观测'],grants:['远方侦察']},
  {name:'医疗包',tags:['医疗'],grants:['紧急包扎']},
  {name:'防暴盾牌',tags:['盾牌'],grants:['保护队友']},
]
const innate = ['挥击','观察周围','搜索物资','保护队友','询问情况' ]
const unique = ['弱点狙击','深度调查','引导话题']
export type CardSource =
  | {kind:'base'|'unique'|'taught'}
  | {kind:'gear';slot:number;name:string}
  | {kind:'item';id:string}
  | {kind:'story';scope:string;step:string}

export type TemporaryCards = {
  items?:readonly Belonging[]
  itemGrants?:readonly {template:Belonging['template'];card:string;requires?:Record<string,string>}[]
  scope?:string
  grants?:readonly {actor:number|'teacher';scope:string;step:string;card:string}[]
}

type Holding={sources:CardSource[];missing?:string}
const byId=new Map(cards.map((card,order)=>[card.id,{card,order}]))
export const cardIds:ReadonlySet<string>=new Set(byId.keys())

// Restore catalog order for Trip without scanning cards the actor does not hold.
export function orderedAvailable<T>(held:ReadonlyMap<string,Holding>,catalog:ReadonlyMap<string,{card:T;order:number}>){
  const available:{card:T;order:number}[]=[]
  for(const [name,entry] of held){
    if(entry.missing)continue
    const row=catalog.get(name)
    if(row)available.push(row)
  }
  return available.sort((a,b)=>a.order-b.order).map(row=>row.card)
}

export function holdings(actor:number|'teacher',data:Loadout={gear:[],taught:[]},temp:TemporaryCards={}){
  const result=new Map<string,Holding>()
  const unknown:string[]=[]
  const tags=new Set(data.gear.flatMap(g=>g.tags))
  function add(name:string,source:CardSource){
    const card=byId.get(name)?.card
    if(!card){unknown.push(name);return}
    let entry=result.get(name)
    if(!entry){
      entry={sources:[],missing:card.needs&&!tags.has(card.needs)?card.needs:undefined}
      result.set(name,entry)
    }
    entry.sources.push(source)
  }
  for(const name of innate)add(name,{kind:'base'})
  if(actor!=='teacher'&&unique[actor])add(unique[actor],{kind:'unique'})
  for(const [slot,g] of data.gear.entries())
    for(const name of new Set(g.grants))add(name,{kind:'gear',slot,name:g.name})
  for(const name of new Set(data.taught))add(name,{kind:'taught'})
  if(actor==='teacher')for(const x of temp.items??[]){
    if(x.holder!=='老师'||x.state!=='携带')continue
    for(const rule of temp.itemGrants??[]){
      if(rule.template===x.template&&Object.entries(rule.requires??{}).every(([k,v])=>x.fields[k]===v))
        add(rule.card,{kind:'item',id:x.id})
    }
  }
  for(const grant of temp.grants??[]){
    if(grant.actor===actor&&temp.scope&&grant.scope===temp.scope)
      add(grant.card,{kind:'story',scope:grant.scope,step:grant.step})
  }
  return {result,unknown}
}

// Re-read the original binding, never substitute a second instance of the same template.
export function validItemSource(temp:TemporaryCards,card:string,id:string){
  const entry=holdings('teacher',undefined,temp).result.get(card)
  return !!entry&&!entry.missing&&entry.sources.some(s=>s.kind==='item'&&s.id===id)
}

const strings = (v:unknown):v is string[] => Array.isArray(v) && v.every(s=>typeof s==='string')

function readLoadout(key:string):Loadout {
  const raw=typeof localStorage==='undefined'?null:localStorage.getItem(key)
  if(!raw)return {gear:[],taught:[]}
  const saved=JSON.parse(raw)
  if(!strings(saved.taught)||!Array.isArray(saved.gear)||!saved.gear.every((g:Gear)=>
    typeof g.name==='string' && strings(g.tags) && strings(g.grants)))throw Error()
  return saved
}
function translateCard(c:Card,value:number){
  const rank=Math.min(c.cap??8,rankOf(value))
  const [stage,baseText]=rank>=5&&c.upgrade?c.upgrade:[c.name,c.text]
  const numbers=rank<0?null:cardNumbers(rank,c.effect,c.percent,c.sCost)
  return {...c,stage,baseText,numbers,rank,grade:grades[rank]??'',skill:!!c.skill,label:stage+' '+(grades[rank]??'—')}
}
export type TravelCard=ReturnType<typeof translateCard>
export function cardHeader(group:string,skin:Skin,type:string,grade:string,related?:number,showGroup=false){
  return `<div class="cardBand" data-grade="${grade}">${type}${showGroup?`<span> · ${word(skin,group)}</span>`:''}<b>${grade||'—'}</b></div>
    <div class="traitArt">${cardArt(group,skin)}${related===undefined?'':`<i aria-hidden="true" data-stat="${related}"></i>`}</div>`
}
export function compactCard({group,skin,type,grade,related,speed,badge,title,effect,energy,target}:{
  group:string;skin:Skin;type:string;grade:string;related?:number;speed?:number;badge:string
  title:string;effect:string;energy:string;target:string
}){
  return `${cardHeader(group,skin,type,grade,related)}
        <strong>${speed===undefined?'':'<i class="speedBadge">速 '+speed+'</i>'}${badge?'<i class="tripLimit">'+badge+'</i>':''}${title}</strong><div class="tripEffect">${effect}${energy}</div><span class="tripTarget">${target}</span>`
}
export const cardTilt=(sign:number,amount:number)=>(sign<.5?-1:1)*(2+amount*2)
export function cardFace(c:TravelCard,skin:Skin,missing=false){
  const text=description(skin,c.stage,c.baseText),name=word(skin,c.stage)
  const type=c.skill?'技能':'普通',n=c.numbers
  const op=n?behaviorOf(n,c.pierce).actions[0]:undefined
  const effect=n?(op?.type==='applyBuff'&&op.buff==='weakness'?'弱点 +'+op.amount:word(skin,n.effect)+' '+n.amount):''
  return `${cardHeader(c.group,skin,type,c.grade,c.related,true)}
        <strong title="${text}">${name}</strong><div class="cardText">${text}</div>
        ${n?`<div class="cardNumbers"><span>${effect}</span><span>${word(skin,"技力")} ${n.sCost>0?"+":""}${n.sCost}</span></div>`:""}
        <small><span class="traitChip">${traits[c.stat]}</span>${c.related===undefined?'':`<span class="traitChip minorTrait" data-stat="${c.related}">${traits[c.related]}</span>`}${c.cap!==undefined?' · 上限 '+grades[c.cap]:c.upgrade?' · A 阶变化':''}
        ${c.needs?'<em>'+(missing?'缺少 ':'已配 ')+word(skin,c.needs)+'</em>':''}</small>
`
}
export function liveHoldings(world:number,actor:number|'teacher',temp?:TemporaryCards){
  const data=actor==='teacher'?undefined:readLoadout('ac.afterclass.training.v1.'+world+'.'+actor)
  return holdings(actor,data,temp)
}
export function actorCards(world:number,actor:number|'teacher',temp?:TemporaryCards,teacherStats:readonly number[]=viewpoint.stats,studentStats?:readonly number[]){
  const id=world+'.'+actor
  const stats:number[]=actor==='teacher'?[...teacherStats]:studentStats?[...studentStats]:
    JSON.parse((typeof localStorage==='undefined'?null:localStorage.getItem('ac.afterclass.attributes.v1.'+id))||'null')??traits.map(()=>400)
  const {result,unknown}=liveHoldings(world,actor,temp)
  const available=orderedAvailable(result,byId)
  return {stats,holdings:result,unknown,cards:available.map(c=>translateCard(c,stats[c.stat]))}
}
export function travelBuild(world:number,student:number){
  const {stats,cards}=actorCards(world,student)
  const base=translateStats(stats)
  return {...makeUnit({kind:'student',hp:base.maxHP,sCost:base.initialSCost,capacity:base.maxSCost,regen:base.sCostRegen,defense:base.defense,speed:base.speed}),id:student,base,
    cards}
}
export function mountTraining(panel:HTMLElement,world:number,student:number,esc:(s:string)=>string){
  const key = 'ac.afterclass.training.v1.'+world+'.'+student
  let data:Loadout = {gear:[],taught:[]}
  let skin:Skin='标准'
  const show=(key:string)=>word(skin,byId.get(key)?.card.name??key)
  const gearName=(name:string)=>presets.some(p=>p.name===name)?show(name):name
  const options = cards.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')
  panel.classList.add('training')
  panel.insertAdjacentHTML('beforeend',`
    <div class="layout trainingGrid">
      <section class="panel trainingColumn"><header class="trainingBanner gearBanner"><h3>携带装备 <small id="gearTotal"></small></h3><svg class="trainingToolbox" viewBox="0 0 180 120" fill="none" aria-hidden="true"><ellipse cx="90" cy="107" rx="67" ry="8" fill="#9ed6f5" fill-opacity=".55"/><path d="M67 30V18q0-7 7-7h32q7 0 7 7v12" stroke="#294561" stroke-width="8" stroke-linejoin="round"/><rect x="25" y="27" width="130" height="73" rx="13" fill="#76c9f5" stroke="#386e9b" stroke-width="4"/><path d="M27 51h126v35q0 11-11 11H38q-11 0-11-11z" fill="#d6efff"/><path d="M27 57h126" stroke="#386e9b" stroke-width="3"/><rect x="48" y="50" width="14" height="18" rx="4" fill="#ffdc66" stroke="#386e9b" stroke-width="2"/><rect x="118" y="50" width="14" height="18" rx="4" fill="#ffdc66" stroke="#386e9b" stroke-width="2"/><path d="M82 79h16M90 71v16" stroke="#386e9b" stroke-width="4" stroke-linecap="round"/></svg></header><div class="trainingScroll gearScroll"><div id="gearList"></div><details class="gearAdd" open><summary>添加装备</summary>
        <form id="gearEdit">
          <select aria-label="装备模板">${presets.map(p=>`<option>${p.name}</option>`).join('')}<option>自定义装备</option></select>
          <label>原始名称<input required maxlength="32" placeholder="任意物品名称"></label>
          <label>能力标签<input maxlength="100" placeholder="远射、观测、医疗…"></label>
          <label>提供卡牌 ID<input maxlength="160" list="grantList" placeholder="可留空，多张用逗号分隔"></label>
          <datalist id="grantList">${options}</datalist>
          <button>＋ 放入装备</button>
        </form></details></div>
      </section>
      <section class="panel cardShelf trainingColumn"><h3>行为卡组 <small id="cardTotal"></small>
        <span class="cardSizes" role="group" aria-label="卡牌尺寸">
          <button data-size-mode="small">小卡</button><button data-size-mode="large">中卡</button>
        </span></h3>
        <div class="teach"><select aria-label="选择教学卡牌">${options}</select><button>＋ 教学</button></div>
        <div class="filters">${skinSelect(skin)}<select aria-label="行动主题"><option value="">全部主题</option>${[false,true].map(group=>`<optgroup label="${group?'组合语境':'基本语境'}">${keywordContexts.filter(t=>t.id.includes('与')===group).map(t=>`<option value="${t.id}" title="${t.keywords.map(tripThemeName).join(' · ')}">${tripThemeName(t.label)}</option>`).join('')}</optgroup>`).join('')}</select><select aria-label="行为领域"><option>全部领域</option><option>战斗</option><option>探索</option><option>支援</option><option>交涉</option></select>
        <select aria-label="行为性质"><option>全部行为</option><option>普通</option><option>技能</option></select></div>
        <div id="groups"></div><div class="trainingPreview" popover="manual" hidden></div>
      </section>
      <section class="panel trainingColumn"><header class="trainingBanner studentStamp">${skyline}<h3>角色成长</h3>${avatar(student)}<strong>${names[student]}</strong><small>世界线 0${world+1}</small></header><div class="trainingScroll studentStats"><h3>基础属性</h3></div></section>
    </div><small class="trainingNote" role="status">装备与教学自动保存到本机，属性修改可先预览。</small>`)
  const get = <T extends HTMLElement=HTMLElement>(s:string)=>panel.querySelector<T>(s)!
  const sizes=panel.querySelectorAll<HTMLButtonElement>('[data-size-mode]')
  function setSize(size:string){
    panel.dataset.cardSize=size
    for(const button of sizes)button.setAttribute('aria-pressed',String(button.dataset.sizeMode===size))
  }
  setSize('large')
  try{if(localStorage.getItem('ac.afterclass.cardSize')==='small')setSize('small')}catch{}
  for(const button of sizes)button.onclick=()=>{
    setSize(button.dataset.sizeMode!)
    try{localStorage.setItem('ac.afterclass.cardSize',button.dataset.sizeMode!)}catch{}
  }
  const note=get('.trainingNote')
  try {data=readLoadout(key)} catch {note.textContent='装备与教学读取失败，已暂时显示空列表。'}
  if(data.gear.length)get<HTMLDetailsElement>('.gearAdd').open=false
  const right=get('.studentStats')
  mountAttributes(right,world,student)
  const stats=Array.from(right.querySelectorAll('input'))
  const [theme,domain,kind]=panel.querySelectorAll<HTMLSelectElement>('.filters select:not(.skinSelect)')
  const teach=get<HTMLSelectElement>('.teach select')
  let held=holdings(student,data).result
  const groups=get('#groups')
  const gearList=get('#gearList')
  const preview=get('.trainingPreview')
  let naturalTilt=0,lastTilt=0
  let openCard:Card|undefined,trial:number|null=null,previewSkin:Skin=skin,previewTheme='',slow=false,lastWheel=-Infinity
  const sourceFor=(c:Card)=>held.get(c.id)?.sources.map(s=>
    s.kind==='gear'?'装备 · '+esc(gearName(s.name)):s.kind==='taught'?'教学':'固有')??[]
  const missingFor=(c:Card)=>!!held.get(c.id)?.missing
  const visible=(c:Card)=>held.has(c.id)&&(!theme.value||allowsCardGroup(c.group,contextKeywords(theme.value)))&&(!domain.selectedIndex||domain.value===c.domain)&&(!kind.selectedIndex||kind.value===(c.skill?'技能':'普通'))
  const current=(c:Card)=>translateCard(c,stats[c.stat].validity.valid?stats[c.stat].valueAsNumber:-1)
  function content(c:Card,large=false,rank?:number){
    let v=rank===undefined?current(c):translateCard(c,rank*100)
    const useSkin=large?previewSkin:skin,useTheme=large?previewTheme:theme.value
    if(large&&slow&&c.low&&v.rank>=0){const low=c.low,sCost=low.sCost??v.sCost;v={...v,stage:low.stage??v.stage,baseText:low.text??v.baseText,sCost,numbers:cardNumbers(v.rank,v.effect,low.percent,sCost)}}
    const copy=tripThemeCopy(contextKeywords(useTheme),useSkin,v.stage,v.baseText,c.id,c.name)
    const n=v.numbers,op=n?behaviorOf(n,c.pierce).actions[0]:undefined
    const effect=n?(op?.type==='applyBuff'&&op.buff==='weakness'?'弱点 +'+op.amount:word(useSkin,n.effect)+' '+n.amount):'—'
    const target=c.effect==='治疗量'?'自己 / 同伴':c.effect==='护盾'?'其他同伴':'场景对象'
    const tags=keywordContexts.filter(t=>!t.id.includes('与')&&allowsCardGroup(c.group,t.keywords)).map(t=>t.label).join(' · ')
    return `<div class="trainingFace ${c.skill?'skillFace':''}" data-stat="${c.stat}" data-grade="${v.grade}">
      ${cardHeader(c.group,useSkin,c.skill?'技能':'普通',v.grade,c.related)}
      <div class="trainingBody">
        <div class="trainingHeading"><strong title="${esc(copy.description)}">${esc(copy.name)}</strong><span class="trainingTraits"><span class="traitChip" data-stat="${c.stat}">${traits[c.stat]}</span>${c.related===undefined?'':`<span title="关联属性，不参与评级" class="traitChip minorTrait" data-stat="${c.related}">${traits[c.related]}</span>`}</span></div>
        <div class="cardNumbers"><span>${effect}</span><span>ϟ ${n?(n.sCost>0?'+':'')+n.sCost:'—'}</span></div>
        <p class="trainingCopy">${esc(copy.description)}</p>
        <div class="trainingSource">${missingFor(c)?`<em>缺少 ${word(useSkin,c.needs!)}</em>`:''}<small>${sourceFor(c).join(' / ')}</small></div>
        ${large?`<div class="trainingDetail">${c.cap!==undefined?'最高 '+grades[c.cap]:c.upgrade?'A 阶形态变化':''}${trial!==null&&trial!==current(c).rank?' · 预览等级':''}${c.speedBonus?' · 速度 +'+c.speedBonus:''}</div>`:''}
      </div>
      <div class="trainingScope">${word(useSkin,c.group)} · ${target}</div>
    </div><small class="trainingMemo">${tags}${missingFor(c)?' · 缺少 '+word(useSkin,c.needs!):''}</small>`
  }
  const arrow=(d:number)=>`<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}"/></svg>`
  function close(){
    if(openCard)groups.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded','false')
    openCard=undefined;trial=null;preview.hidePopover?.();preview.hidden=true
  }
  function refreshPreview(){
    if(!openCard)return
    const c=openCard,rank=trial??current(c).rank
    const contexts=keywordContexts.filter(t=>allowsCardGroup(c.group,t.keywords))
    preview.querySelector<HTMLElement>('.trainingPreviewCard')!.innerHTML=content(c,true,rank)
    const context=keywordContexts.find(x=>x.id===previewTheme)
    const label=preview.querySelector<HTMLElement>('.previewContext')!
    label.textContent=context?tripThemeName(context.label):'通用';label.title=context?.keywords.map(tripThemeName).join(' · ')??''
    preview.querySelector<HTMLElement>('.previewSkin')!.textContent=previewSkin
    const low=preview.querySelector<HTMLButtonElement>('[data-preview-low]')!
    low.hidden=!c.low;low.textContent=slow?'低速':'正常';low.setAttribute('aria-pressed',String(slow))
    const forget=preview.querySelector<HTMLButtonElement>('[data-forget]')!
    forget.hidden=!data.taught.includes(c.id);forget.dataset.forget=c.id
    preview.querySelectorAll<HTMLButtonElement>('[data-preview-theme]').forEach(b=>b.hidden=contexts.length<2)
    positionPreview()
  }
  function positionPreview(){
    if(!openCard)return
    const tile=groups.querySelector<HTMLElement>('[aria-expanded=true]')
    if(!tile)return
    const a=tile.getBoundingClientRect()
    const dpr=window.devicePixelRatio||1,place=(n:number,size:number,total:number)=>Math.round(Math.max(18,Math.min(total-size-18,n-size/2))*dpr)/dpr+'px'
    preview.style.left=place(a.left+a.width/2,preview.offsetWidth,innerWidth)
    preview.style.top=place(a.top+a.height/2,preview.offsetHeight,innerHeight)
  }
  preview.innerHTML=`<button class="previewClose" data-preview-close aria-label="关闭预览"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <button data-preview-rank class="trainingPreviewCard" aria-label="点击或滚轮切换预览等级"></button>
    <div class="previewTools"><div class="previewPicker"><button data-preview-theme="-1" aria-label="上一主题">${arrow(-1)}</button><span class="previewContext"></span><button data-preview-theme="1" aria-label="下一主题">${arrow(1)}</button></div><div class="previewPicker"><button data-preview-skin="-1" aria-label="上一套皮">${arrow(-1)}</button><span class="previewSkin"></span><button data-preview-skin="1" aria-label="下一套皮">${arrow(1)}</button></div><button data-preview-low></button><button data-forget hidden>撤销教学</button></div>`
  function showCard(c:Card,tile:HTMLElement){
    close();openCard=c;previewSkin=skin;previewTheme=theme.value||keywordContexts.find(t=>allowsCardGroup(c.group,t.keywords))?.id||'';slow=false;lastWheel=-Infinity
    tile.setAttribute('aria-expanded','true');preview.hidden=false;preview.showPopover?.()
    naturalTilt=cardTilt(Math.random(),Math.random());lastTilt=naturalTilt
    preview.style.setProperty('--tilt',naturalTilt+'deg')
    refreshPreview()
    if(preview.animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)preview.animate([{opacity:.4,transform:'scale(.65) rotate(0deg)'},{opacity:1,transform:'rotate(var(--tilt))'}],{duration:210,easing:'ease-out'})
  }
  preview.addEventListener('pointermove',event=>{
    if(!openCard||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
    const x=parseFloat(preview.style.left)+preview.offsetWidth/2,y=parseFloat(preview.style.top)+preview.offsetHeight/2
    const rx=Math.max(-1,Math.min(1,(event.clientX-x)/Math.max(1,preview.offsetWidth/2)))
    const ry=Math.max(-1,Math.min(1,(event.clientY-y)/Math.max(1,preview.offsetHeight/2)))
    const next=rx*4.5+ry*.5
    if(Math.abs(next-lastTilt)>.15){lastTilt=next;preview.style.setProperty('--tilt',next+'deg')}
  })
  preview.addEventListener('pointerleave',()=>{lastTilt=naturalTilt;preview.style.setProperty('--tilt',naturalTilt+'deg')})
  const cycle=(step:number)=>{
    if(!openCard||current(openCard).rank<0)return
    const max=(openCard.cap??8)+1
    trial=((trial??current(openCard).rank)+step+max)%max;refreshPreview()
  }
  preview.addEventListener('wheel',e=>{if(!(e.target as Element).closest('[data-preview-rank]')||!e.deltaY)return;e.preventDefault();const now=performance.now();if(now-lastWheel<100)return;lastWheel=now;cycle(e.deltaY<0?1:-1)},{passive:false})
  preview.addEventListener('click',e=>{
    // A trial replaces card content. Do not treat its now-detached click target as outside.
    e.stopPropagation()
    const b=(e.target as Element).closest<HTMLButtonElement>('button')
    if(!b||!openCard)return
    if(b.hasAttribute('data-preview-close'))close()
    else if(b.hasAttribute('data-preview-rank'))cycle(1)
    else if(b.hasAttribute('data-preview-low')){slow=!slow;refreshPreview()}
    else if(b.dataset.previewTheme){const keys=keywordContexts.filter(t=>allowsCardGroup(openCard!.group,t.keywords)).map(t=>t.id);previewTheme=keys[(keys.indexOf(previewTheme)+Number(b.dataset.previewTheme)+keys.length)%keys.length];refreshPreview()}
    else if(b.dataset.previewSkin){previewSkin=skins[(skins.indexOf(previewSkin)+Number(b.dataset.previewSkin)+skins.length)%skins.length];refreshPreview()}
    else if(b.dataset.forget){save({...data,taught:data.taught.filter(v=>v!==b.dataset.forget)})}
  })
  for(const [value,label] of [['normal','普通行动'],['skill','技能行动']])groups.insertAdjacentHTML('beforeend',`<div class="trainingCardGroup" data-kind="${value}"><h4>${label}<small></small></h4><div class="trainingTiles"></div><p class="trainingEmpty" hidden>没有匹配的行动。</p></div>`)
  function renderCards(){
    get('.studentStamp').title=stats.every(input=>input.validity.valid)?statHint(skin,translateStats(stats.map(input=>input.valueAsNumber))):''
    const shown=cards.filter(visible)
    for(const group of groups.querySelectorAll<HTMLElement>('.trainingCardGroup')){
      const next=shown.filter(c=> (c.skill?'skill':'normal')===group.dataset.kind)
      const list=group.querySelector<HTMLElement>('.trainingTiles')!
      const existing=new Map(Array.from(list.querySelectorAll<HTMLElement>('[data-card]'),el=>[el.dataset.card,el]))
      let anchor=list.firstElementChild
      for(const c of next){
        let tile=existing.get(c.id)
        if(!tile){tile=document.createElement('button');tile.className='trainingTile';tile.setAttribute('type','button');tile.dataset.card=c.id;tile.dataset.stat=String(c.stat)}
        existing.delete(c.id)
        const markup=content(c)
        if(tile.dataset.markup!==markup){tile.innerHTML=markup;tile.dataset.markup=markup}
        tile.setAttribute('aria-expanded',String(openCard===c))
        if(tile!==anchor)list.insertBefore(tile,anchor);anchor=tile.nextElementSibling
      }
      existing.forEach(el=>el.remove())
      group.querySelector('h4 small')!.textContent=next.length+' 张'
      group.querySelector<HTMLElement>('.trainingEmpty')!.hidden=next.length>0
    }
    get('#cardTotal').textContent=shown.length+' 张'
    get<HTMLButtonElement>('.teach button').disabled=data.taught.includes(teach.value)
    if(openCard){if(!shown.includes(openCard))close();else{refreshPreview()}}
  }
  function render(){
    get('#gearTotal').textContent=data.gear.length+' 件'
    gearList.innerHTML=data.gear.map((g,i)=>`<article data-gear="${i}"><button data-remove="${i}">移除</button><strong>${esc(gearName(g.name))}</strong>
      <small>${esc(g.tags.map(show).join(' · ')||'无标签')}</small><small>${esc(g.grants.map(show).join('、')||'未提供卡牌')}</small></article>`).join('')||'尚未放入装备'
    renderCards()
  }
  function save(next:Loadout){
    try{ localStorage.setItem(key,JSON.stringify(next)) }
    catch{note.textContent='保存失败，本次装备或教学修改未生效。';return}
    data=next
    held=holdings(student,data).result
    note.textContent='装备与教学已保存到本机'
    render()
  }
  const edit=get<HTMLFormElement>('#gearEdit')
  const preset=get<HTMLSelectElement>('#gearEdit select')
  const [name,tags,grants]=edit.querySelectorAll('input')
  function fill(){
    const g=presets[preset.selectedIndex]
    name.value=g?.name??''
    tags.value=g?.tags.join('、')??''
    grants.value=g?.grants.join('、')??''
  }
  fill()
  preset.onchange=fill
  const picker=get<HTMLSelectElement>('.skinSelect')
  picker.onchange=()=>{
    close();skin=picker.value as Skin
    cards.forEach((c,i)=>teach.options[i].textContent=show(c.id))
    presets.forEach((g,i)=>preset.options[i].textContent=show(g.name))
    for(const o of Array.from(domain.options).slice(1)){
      o.value=o.value
      o.textContent=show(o.value)
    }
    render()
  }
  const split=(s:string)=>[...new Set(s.split(/[,，、]/).map(v=>v.trim()).filter(Boolean))]
  edit.onsubmit=e=>{
    e.preventDefault()
    const item={name:name.value.trim(),tags:split(tags.value),grants:split(grants.value)}
    if(!item.name){note.textContent='请填写装备名称';return}
    const invalid=item.grants.find(v=>!cards.some(c=>c.id===v))
    if(invalid){note.textContent='未找到卡牌「'+invalid+'」，请使用教学列表中的名称。';return}
    save({...data,gear:[...data.gear,item]})
  }
  teach.onchange=()=>{get<HTMLButtonElement>('.teach button').disabled=data.taught.includes(teach.value)}
  get('.teach button').onclick=()=>save({...data,taught:[...data.taught,teach.value]})
  gearList.onclick=e=>{
    const i=(e.target as HTMLElement).dataset.remove
    if(i!==undefined)save({...data,gear:data.gear.filter((_,j)=>j!==Number(i))})
  }
  groups.onclick=e=>{
    const tile=(e.target as Element).closest<HTMLElement>('[data-card]')
    const c=cards.find(c=>c.id===tile?.dataset.card)
    if(c&&tile)showCard(c,tile)
  }
  panel.addEventListener('click',e=>{
    if(!(e.target as Element).closest('.trainingPreview,.trainingTile'))close()
  })
  groups.addEventListener('scroll',close)
  domain.onchange=kind.onchange=theme.onchange=()=>{close();renderCards()}
  right.addEventListener('input',renderCards)
  function highlight(source:HTMLElement|null){
    panel.querySelectorAll('.related').forEach(el=>el.classList.remove('related'))
    if(!source)return
    const rows=stats.map(input=>input.closest('label')!)
    const items=Array.from(gearList.querySelectorAll('article'))
    groups.querySelectorAll<HTMLElement>('[data-card]').forEach(tile=>{
      const c=cards.find(card=>card.id===tile.dataset.card)!
      const related=items.filter((_,i)=>{
        const g=data.gear[i]
        return g.grants.includes(c.id) || (c.needs && g.tags.includes(c.needs))
      })
      const linked=c.related===undefined?[rows[c.stat]]:[rows[c.stat],rows[c.related]]
      if(tile===source||openCard===c&&source===preview){
        for(const el of [...linked,...related])el.classList.add('related')
      }else if(linked.includes(source as HTMLLabelElement) || related.includes(source))tile.classList.add('related')
    })
  }
  panel.onmouseover=e=>highlight((e.target as Element).closest<HTMLElement>('[data-card],.trainingPreview,#gearList article,.attributeConsole label'))
  panel.onmouseleave=()=>highlight(null)
  render()
}
