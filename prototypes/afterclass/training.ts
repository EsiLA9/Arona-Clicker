import {cardNumbers,rankOf,statHint,translateStats,type Effect} from './translation'
import {word,description,skinSelect,type Skin} from './skins'
import {cardArt} from './card-art'
import {avatar} from './art'
import {names} from './engine'
import {mountAttributes, traits, grades} from './attributes'
import {makeUnit} from './scene'
import {behaviorOf} from './round'

type Card = {
  name:string; group:string; domain:string; stat:number; related?:number; text:string
  effect:Effect; percent:number; sCost:number
  skill?:boolean; needs?:string; cap?:number; upgrade?:[string,string]; pierce?:number; speedBonus?:number; reactive?:boolean
}
const cards:Card[] = [
  {name:'瞄准射击',group:'远距离射击',domain:'战斗',stat:3,needs:'远射',cap:4,effect:'伤害',percent:100,sCost:0,text:'瞄准远处单个目标。'},
  {name:'精确射击',related:2,group:'远距离射击',domain:'战斗',stat:3,needs:'远射',effect:'伤害',percent:120,sCost:-2,pierce:1,text:'等待目标停顿再开火，无视 1 点防御。',upgrade:['精确狙击','捕捉目标转身时露出的薄弱处。']},
  {name:'连续射击',related:0,group:'中距离射击',domain:'战斗',stat:2,needs:'中射',effect:'伤害',percent:110,sCost:-1,text:'以短点射压制单个目标。'},
  {name:'快速射击',related:3,group:'近距离射击',domain:'战斗',stat:2,needs:'近射',effect:'伤害',percent:80,sCost:1,speedBonus:2,text:'提高行动速度，迅速应对接近的目标。'},
  {name:'挥击',related:0,group:'近身格斗',domain:'战斗',stat:1,effect:'伤害',percent:100,sCost:1,text:'挥击身前的目标。'},
  {name:'仓促反击',reactive:true,group:'近身格斗',domain:'战斗',stat:1,effect:'伤害',percent:45,sCost:0,speedBonus:-2,text:'可以抢在更快的对手前出手，威力较低。'},
  {name:'观察周围',reactive:true,group:'观察',domain:'探索',stat:3,effect:'观察力',percent:100,sCost:1,text:'发现目标薄弱处，下一次有效推进获得加成。',upgrade:['敏锐观察','从尘埃与脚印中辨别近期活动。']},
  {name:'搜索物资',related:3,group:'调查',domain:'探索',stat:4,effect:'调查力',percent:100,sCost:1,text:'检查可能藏有物资的位置。'},
  {name:'远方侦察',group:'观察',domain:'探索',stat:3,needs:'观测',effect:'观察力',percent:120,sCost:-1,text:'辨认远处建筑的入口。'},
  {name:'保护队友',reactive:true,related:1,group:'掩护',domain:'支援',stat:0,effect:'护盾',percent:80,sCost:1,text:'挡在受威胁的队友前方。'},
  {name:'紧急包扎',reactive:true,related:4,group:'治疗',domain:'支援',stat:2,needs:'医疗',effect:'治疗量',percent:80,sCost:-2,text:'暂时包扎伤口。',upgrade:['熟练包扎','快速完成止血和固定。']},
  {name:'询问情况',group:'对话',domain:'交涉',stat:5,effect:'说服力',percent:100,sCost:1,text:'向交谈者询问情况，减少对方的疑虑。'},
  {name:'弱点狙击',related:4,group:'远距离射击',domain:'战斗',stat:3,skill:true,needs:'远射',effect:'伤害',percent:180,sCost:-6,pierce:2,text:'寻找掩体缝隙中的射击机会，无视 2 点防御。'},
  {name:'深度调查',related:3,group:'调查',domain:'探索',stat:4,skill:true,effect:'调查力',percent:160,sCost:-4,text:'对照线索还原现场经过。'},
  {name:'紧急救援',related:2,group:'治疗',domain:'支援',stat:4,skill:true,needs:'医疗',effect:'治疗量',percent:160,sCost:-5,text:'判断伤势并优先处理危急伤口。'},
  {name:'引导话题',related:4,group:'对话',domain:'交涉',stat:5,skill:true,effect:'说服力',percent:150,sCost:-3,text:'把话题引向尚未解释的细节。'},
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
const innate = ['挥击','观察周围','搜索物资','保护队友','询问情况','仓促反击']
const unique = ['弱点狙击','深度调查','引导话题']
const strings = (v:unknown):v is string[] => Array.isArray(v) && v.every(s=>typeof s==='string')

function readLoadout(key:string):Loadout {
  const raw=localStorage.getItem(key)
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
export function travelBuild(world:number,student:number){
  const id=world+'.'+student
  const data=readLoadout('ac.afterclass.training.v1.'+id)
  const stats=JSON.parse(localStorage.getItem('ac.afterclass.attributes.v1.'+id)||'null')??traits.map(()=>400)
  const owned=new Set([...innate,unique[student],...data.taught,...data.gear.flatMap(g=>g.grants)])
  const base=translateStats(stats)
  return {...makeUnit({kind:'student',hp:base.maxHP,sCost:base.initialSCost,capacity:base.maxSCost,regen:base.sCostRegen,defense:base.defense,speed:base.speed}),id:student,base,
    cards:cards.filter(c=>owned.has(c.name)&&(!c.needs||data.gear.some(g=>g.tags.includes(c.needs!))))
      .map(c=>translateCard(c,stats[c.stat]))}
}
export function mountTraining(panel:HTMLElement,world:number,student:number,esc:(s:string)=>string){
  const key = 'ac.afterclass.training.v1.'+world+'.'+student
  let data:Loadout = {gear:[],taught:[]}
  let skin:Skin='标准'
  const show=(key:string)=>word(skin,key)
  const gearName=(name:string)=>presets.some(p=>p.name===name)?show(name):name
  const options = cards.map(c=>`<option value="${c.name}">${c.name}</option>`).join('')
  panel.classList.add('training')
  panel.insertAdjacentHTML('beforeend',`
    <div class="layout trainingGrid">
      <section class="panel"><h3>携带装备 <small id="gearTotal"></small></h3>
        <form id="gearEdit">
          <select aria-label="装备模板">${presets.map(p=>`<option>${p.name}</option>`).join('')}<option>自定义装备</option></select>
          <label>原始名称<input required maxlength="32" placeholder="任意物品名称"></label>
          <label>能力标签<input maxlength="100" placeholder="远射、观测、医疗…"></label>
          <label>提供卡牌（原名）<input maxlength="160" list="grantList" placeholder="可留空，多张用逗号分隔"></label>
          <datalist id="grantList">${options}</datalist>
          <button>＋ 放入装备</button>
        </form>
        <div id="gearList"></div>
      </section>
      <section class="panel cardShelf"><h3>行为卡组 <small id="cardTotal"></small>
        <span class="cardSizes" role="group" aria-label="卡牌尺寸">
          <button data-size-mode="small">小卡</button><button data-size-mode="large">大卡</button>
        </span></h3>
        <div class="teach"><select aria-label="选择教学卡牌">${options}</select><button>＋ 教学</button></div>
        <div class="filters">${skinSelect(skin)}<select aria-label="行为领域"><option>全部领域</option><option>战斗</option><option>探索</option><option>支援</option><option>交涉</option></select>
        <select aria-label="行为性质"><option>全部行为</option><option>普通</option><option>技能</option></select></div>
        <small class="traitKey">主色为评级属性 · 辅色仅表示关联</small>
        <div id="groups"></div>
      </section>
      <section class="panel"><div class="studentStamp">${avatar(student)}<strong>${names[student]}</strong><small>世界线 0${world+1}</small></div><h3>基础属性</h3></section>
    </div><small class="trainingNote" role="status">装备与教学自动保存到本机，属性修改可先预览。</small>`)
  const get = <T extends HTMLElement=HTMLElement>(s:string)=>panel.querySelector<T>(s)!
  const sizes=panel.querySelectorAll<HTMLButtonElement>('[data-size-mode]')
  function setSize(size:string){
    panel.dataset.cardSize=size
    for(const button of sizes)button.setAttribute('aria-pressed',String(button.dataset.sizeMode===size))
  }
  setSize('small')
  try{if(localStorage.getItem('ac.afterclass.cardSize')==='large')setSize('large')}catch{}
  for(const button of sizes)button.onclick=()=>{
    setSize(button.dataset.sizeMode!)
    try{localStorage.setItem('ac.afterclass.cardSize',button.dataset.sizeMode!)}catch{}
  }
  const note=get('.trainingNote')
  try {data=readLoadout(key)} catch {note.textContent='装备与教学读取失败，已暂时显示空列表。'}
  const right=get('.trainingGrid section:last-child')
  mountAttributes(right,world,student)
  const stats=Array.from(right.querySelectorAll('input'))
  const [domain,kind]=panel.querySelectorAll<HTMLSelectElement>('.filters select:not(.skinSelect)')
  const teach=get<HTMLSelectElement>('.teach select')
  const fixed=[...innate,unique[student]]
  const groups=get('#groups')
  const gearList=get('#gearList')
  function renderCards(){
    get('.studentStamp').title=stats.every(input=>input.validity.valid)?statHint(skin,translateStats(stats.map(input=>input.valueAsNumber))):''
    const byGroup=new Map<string,string[]>()
    let count=0
    for(const c of cards){
      const sources=data.gear.filter(g=>g.grants.includes(c.name)).map(g=>'装备 · '+esc(gearName(g.name)))
      const taught=data.taught.includes(c.name)
      if(fixed.includes(c.name))sources.unshift('固有')
      if(taught)sources.push('教学')
      const type=c.skill?'技能':'普通'
      if(!sources.length || domain.selectedIndex && domain.value!==c.domain || kind.selectedIndex && kind.value!==type)continue
      const input=stats[c.stat]
      const translated=translateCard(c,input.validity.valid?input.valueAsNumber:-1)
      const missing=!!c.needs&&!data.gear.some(g=>g.tags.includes(c.needs!))
      const group=show(c.domain)+' / '+show(c.group)
      if(!byGroup.has(group))byGroup.set(group,[])
      byGroup.get(group)!.push(`<article class="actionTile ${c.skill?'rare':''} ${missing?'missing':''}" data-domain="${c.domain}" data-stat="${c.stat}" data-card="${c.name}">
        ${cardFace(translated,skin,missing)}
        <footer>${[...new Set(sources)].join(' / ')}${taught?'<button data-forget="'+c.name+'">撤销教学</button>':''}</footer>
      </article>`)
      count++
    }
    get('#cardTotal').textContent=byGroup.size+' 组 · '+count+' 张'
    groups.innerHTML=Array.from(byGroup,([name,tiles])=>`<div class="cardSet" data-size="${Math.min(tiles.length,3)}"><h4>${name}　${tiles.length}</h4>${tiles.join('')}</div>`).join('')||'没有符合筛选条件的卡牌'
    get<HTMLButtonElement>('.teach button').disabled=data.taught.includes(teach.value)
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
    skin=picker.value as Skin
    cards.forEach((c,i)=>teach.options[i].textContent=show(c.name))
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
    const invalid=item.grants.find(v=>!cards.some(c=>c.name===v))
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
    const card=(e.target as HTMLElement).dataset.forget
    if(card)save({...data,taught:data.taught.filter(v=>v!==card)})
  }
  domain.onchange=kind.onchange=renderCards
  right.addEventListener('input',renderCards)
  function highlight(source:HTMLElement|null){
    panel.querySelectorAll('.related').forEach(el=>el.classList.remove('related'))
    if(!source)return
    const rows=stats.map(input=>input.closest('label')!)
    const items=Array.from(gearList.querySelectorAll('article'))
    groups.querySelectorAll('article').forEach(tile=>{
      const c=cards.find(card=>card.name===tile.dataset.card)!
      const related=items.filter((_,i)=>{
        const g=data.gear[i]
        return g.grants.includes(c.name) || (c.needs && g.tags.includes(c.needs))
      })
      const linked=c.related===undefined?[rows[c.stat]]:[rows[c.stat],rows[c.related]]
      if(tile===source){
        for(const el of [...linked,...related])el.classList.add('related')
      }else if(linked.includes(source as HTMLLabelElement) || related.includes(source))tile.classList.add('related')
    })
  }
  panel.onmouseover=e=>highlight((e.target as Element).closest<HTMLElement>('article,.attributeConsole label'))
  panel.onmouseleave=()=>highlight(null)
  render()
}
