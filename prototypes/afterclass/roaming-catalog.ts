import type {Amenity} from './roaming-belongings'
import {districtFor} from './area-districts'
import {compileStory} from './roaming-story'
import {compileLocal} from './roaming-local'
import {episodes} from './roaming-content'
import {stationaryEntries} from './roaming-daily'
// The profile chooses four small tables, not four versions of a world or a save.
export type Edge={id:string,to:string,weight:number,requires?:string}
export type Activity={id:string,edges:Edge[]}
export type Place={id:string,name:string,tags:string[],modifiers?:{weight:number;prefix?:string;tags?:string[];pool?:string}[]}
export const spotSizes={small:{label:"小型",factor:.6},medium:{label:"中型",factor:1},large:{label:"大型",factor:1.6}} as const
export type SpotSize=keyof typeof spotSizes
export type SizeVariant={size:SpotSize;weight:number;tags?:string[]}
export type SourceSlot={id:string;weight:number;pool?:string}
export type TagRule={slot:string;pool:string;requires?:string[];exclude?:string[];weight?:number;stack?:boolean;denied?:boolean}
export type Site={id:string,node:string,place:string,weight:number,pool:string,energy:number,sizes?:SizeVariant[],amenities?:Amenity[];checkBonus?:number[],name?:string,tags?:string[],requires?:string,slots?:SourceSlot[],persistentKey?:string,doorKey?:string,development?:{max:number;progressEvent:string;factEvent?:{event:string;tag:string};stages:{at:number;tags:string[];name?:string}[];weightSteps?:Record<string,{base:number;delta:number}>}}
export type Member={id:string,weight:number,kind:'entry'|'pool',ref:string,max?:number,cooldown?:number,sizes?:SpotSize[],tags?:string[],notTags?:string[]}
export type Pool={id:string,limit:number,members:Member[],mode?:'resident'|'classification',availabilityTarget?:number}
export type Profile={id:string,start:string,nodes:Activity[],places:Place[],sites:Site[],pools:Pool[],stationary?:boolean,startSite?:string,rules?:TagRule[],route?:'free'|'soft'|'fixed',siteEdges?:Record<string,{to:string;weight:number;requires?:string}[]>}
const fail=(path:string):never=>{throw Error('漫游配置：'+path)}
function index<T extends {id:string}>(rows:T[],path:string){
 const m=new Map<string,T>();for(const r of rows){if(!r.id||m.has(r.id))fail(path+'/'+r.id+'：标识重复或为空');m.set(r.id,r)}return m
}
export function compile(p:Profile,definitions:ReadonlySet<string>=new Set(Object.keys(episodes))){
 const nodes=index(p.nodes,'活动'),places=index(p.places,'地点'),sites=index(p.sites,'附着'),pools=index(p.pools,'候选池'),entries=new Map<string,{id:string}>()
 const weights=(x:number,path:string)=>{if(!(x>=0&&Number.isFinite(x)))fail(path+'：权重不得为负数或非有限值')}
 for(const place of places.values()){
  let total=0
  for(const [i,m] of (place.modifiers??[]).entries()){
   const path='地点/'+place.id+'/modifiers/'+i
   weights(m.weight,path);if(m.pool&&!pools.has(m.pool))fail(path+'/'+m.pool)
   total+=m.weight
   if(!Number.isFinite(total))fail(path+'/weight')
  }
 }
 const ruleIndex=new Map<string,number[]>(),universalRules:number[]=[]
 for(const [i,rule] of (p.rules??[]).entries()){
  if(!pools.has(rule.pool)||!rule.slot)fail('组合规则/'+i)
  weights(rule.weight??1,'组合规则/'+i)
  if(rule.requires?.length){const key=rule.requires[0];const rows=ruleIndex.get(key)??[];rows.push(i);ruleIndex.set(key,rows)}
  else universalRules.push(i)
 }
 const groups=new Map<string,Site[]>()
 if(!nodes.has(p.start))fail('起点/'+p.start)
 for(const n of nodes.values()){index(n.edges,n.id+'/出边');for(const e of n.edges){weights(e.weight,n.id+'/'+e.id);if(!nodes.has(e.to))fail(n.id+'/'+e.id+'/'+e.to)}}
 for(const s of sites.values()){weights(s.weight,'附着/'+s.id);if(!nodes.has(s.node)||!places.has(s.place)||!pools.has(s.pool)||!Number.isSafeInteger(s.energy)||s.energy<1)fail('附着/'+s.id+'/'+s.node+'/'+s.place);if(s.sizes){let total=0;const ids=new Set<SpotSize>();for(const v of s.sizes){weights(v.weight,'规模/'+s.id);if(!Object.hasOwn(spotSizes,v.size)||ids.has(v.size))fail('规模/'+s.id+'/'+v.size);ids.add(v.size);total+=v.weight}if(!(total>0&&Number.isFinite(total)))fail('规模/'+s.id+'/无有效权重')}const arr=groups.get(s.node)??[];arr.push(s);groups.set(s.node,arr)}
 for(const site of sites.values())if(site.slots){index(site.slots,'来源槽/'+site.id);for(const slot of site.slots){weights(slot.weight,'来源槽/'+site.id+'/'+slot.id);if(slot.pool&&!pools.has(slot.pool))fail('来源槽/'+site.id+'/'+slot.pool)}}
 if(p.route){
  if(p.startSite&&!sites.has(p.startSite))fail('路线起点/'+p.startSite)
  for(const [id,edges] of Object.entries(p.siteEdges??{})){
   if(!sites.has(id))fail('路线/'+id)
   for(const edge of edges){if(!sites.has(edge.to))fail('路线/'+id+'/'+edge.to);weights(edge.weight,'路线/'+id+'/'+edge.to)}
  }
 }
 for(const node of nodes.keys())if(!groups.get(node)?.some(site=>site.weight>0))fail('活动/'+node+'/无正权重地点')
 const done=new Map<string,number>()
 function visit(id:string,stack:string[]):number{if(stack.length>=32)fail([...stack,id].join('/')+'：子池超过 32 层');if(stack.includes(id))fail([...stack,id].join(' → ')+'：子池循环');if(done.has(id)){if(stack.length+done.get(id)!>32)fail([...stack,id].join('/')+'：子池超过 32 层');return done.get(id)!}
  const pool=pools.get(id)!;let depth=1;if(pool.availabilityTarget!==undefined&&(!Number.isSafeInteger(pool.availabilityTarget)||pool.availabilityTarget<1))fail(id+'/availabilityTarget');if(!Number.isSafeInteger(pool.limit)||pool.limit<1)fail(id+'/访问次数')
  if(!Number.isFinite(pool.members.reduce((total,m)=>total+m.weight,0)))fail(id+'/总权重');index(pool.members,id+'/成员');for(const m of pool.members){weights(m.weight,id+'/'+m.id)
   if(m.max!==undefined&&(!Number.isSafeInteger(m.max)||m.max<1)||m.cooldown!==undefined&&(!Number.isSafeInteger(m.cooldown)||m.cooldown<0))fail(id+'/'+m.id+'/次数')
   if(m.sizes?.some(size=>!Object.hasOwn(spotSizes,size)))fail(id+'/'+m.id+'/规模');
    if(!(m.kind==='entry'?definitions:pools).has(m.ref))fail([...stack,id,m.id,m.ref].join('/'))
   if(m.kind==='pool')depth=Math.max(depth,1+visit(m.ref,[...stack,id]));else {entries.set(m.ref,{id:m.ref});if(episodes[m.ref]?.local)compileLocal(episodes[m.ref].local!);if(episodes[m.ref]?.story)compileStory(episodes[m.ref].story!)}};done.set(id,depth);return depth}
 for(const id of pools.keys())visit(id,[])
 return {p,nodes,places,sites,groups,pools,entries,ruleIndex,universalRules}
}
export type Catalog=ReturnType<typeof compile>
/** Fixed per visit; no registry mutation, no implicit label-generated entities. */
export function composeSite(c:Catalog,site:Site,root:string,tags:string[],counter?:{rules:number}):{root:string;pools:Pool[]}|undefined{
 if(!site.slots)return
 const tagSet=new Set(tags),indices=new Set(c.universalRules)
 for(const tag of tagSet)for(const i of c.ruleIndex.get(tag)??[])indices.add(i)
 const matched=[...indices].sort((a,b)=>a-b).map(i=>c.p.rules![i]).filter(rule=>{
  if(counter)counter.rules++
  return rule.requires?.every(t=>tagSet.has(t))!==false&&!rule.exclude?.some(t=>tagSet.has(t))
 })
 const local:Pool[]=[]
 const slots=site.slots.map(slot=>{
  const rows=new Map<string,number>()
  if(slot.pool)rows.set(slot.pool,1)
  const denied=new Set(matched.filter(rule=>rule.slot===slot.id&&rule.denied).map(rule=>rule.pool));for(const key of denied)rows.delete(key)
  for(const rule of matched)if(rule.slot===slot.id&&!denied.has(rule.pool)){
   const w=rule.weight??1
   if(!rows.has(rule.pool))rows.set(rule.pool,w)
   else if(rule.stack)rows.set(rule.pool,Math.min(100,rows.get(rule.pool)!+w))
  }
  const id='@slot:'+slot.id
  local.push({id,limit:Number.MAX_SAFE_INTEGER,mode:'classification',members:[...rows].map(([ref,weight])=>({id:ref,ref,weight,kind:'pool'}))})
  return {id:slot.id,ref:id,weight:slot.weight,kind:'pool' as const}
 })
 local.push({id:'@root',limit:c.pools.get(root)!.limit,mode:'classification',members:slots})
 return {root:'@root',pools:local}
}

export const ordinary:Profile={id:'放课',start:'walk',
 nodes:[{id:'walk',edges:[{id:'linger',to:'walk',weight:1},{id:'meet',to:'meet',weight:3}]},{id:'meet',edges:[{id:'walk',to:'walk',weight:2},{id:'stay',to:'meet',weight:1}]}],
 places:[{id:'hall',name:'办公室走廊',tags:['室内']},{id:'park',name:'街心公园',tags:['室外']},{id:'roof',name:'天台',tags:['室外','高处']}],
 sites:[{id:'office',node:'walk',place:'hall',pool:'desk',energy:88,checkBonus:[3],amenities:['public-books','notice-board','recycling'],weight:4,tags:['办公']},{id:'bench',node:'walk',place:'park',pool:'sky',energy:76,amenities:['planter','public-books','recycling'],name:'公园长椅',weight:2,tags:['休憩']},{id:'plaza',node:'meet',place:'park',pool:'social',energy:88,amenities:['notice-board','recycling'],name:'公园中央广场',weight:3,tags:['人群']},{id:'landing',node:'meet',place:'roof',pool:'terrace-local',energy:88,amenities:['planter'],name:'天台晾衣角',weight:2,tags:['相遇']}],
 pools:[{id:'desk',limit:2,members:[{id:'drawer',ref:'little',kind:'pool',weight:4,max:1},{id:'clock',ref:'clock',kind:'entry',weight:1}]},{id:'little',limit:1,members:[{id:'search',ref:'find',kind:'entry',weight:1}]},{id:'social',limit:2,members:[{id:'visitor',ref:'greet',kind:'entry',weight:3,max:1},{id:'cloud',ref:'sky',kind:'entry',weight:1}]},{id:'sky',limit:2,members:[{id:'cloud',ref:'sky',kind:'entry',weight:3},{id:'bench',ref:'rest',kind:'entry',weight:1,max:1}]}]}
const entry=(id:string,weight:number,max?:number):Member=>({id,ref:id,kind:'entry',weight,max})
ordinary.nodes[0].edges.push({id:'wander',to:'rest',weight:1})
ordinary.nodes[1].edges.push({id:'rounds',to:'rounds',weight:2})
ordinary.nodes.push({id:'rest',edges:[{id:'return',to:'meet',weight:2},{id:'work',to:'rounds',weight:1}]},{id:'rounds',edges:[{id:'home',to:'walk',weight:3},{id:'rest',to:'rest',weight:1}]})
ordinary.places.push({id:'shed',name:'仓库门廊',tags:['室内','设备']},{id:'canteen',name:'夕照小卖部',tags:['室外','柜台']},{id:'alley',name:'四街钟巷',tags:['室外','街道']})
ordinary.sites.push({id:'shed',node:'rounds',place:'shed',pool:'workshop',energy:96,checkBonus:[4],amenities:[],weight:2},{id:'shop',node:'rest',place:'canteen',pool:'counter',energy:88,amenities:['merchant','drinks','recycling','notice-board'],weight:2},{id:'alley',node:'rest',place:'alley',pool:'street-local',energy:88,amenities:['merchant'],weight:2},{id:'nightshop',node:'walk',place:'canteen',pool:'counter',energy:88,amenities:['merchant','drinks','recycling','notice-board'],weight:1,requires:'已认领印记'})
ordinary.pools.push({id:'workshop',limit:2,members:[entry('repair',4,1),entry('service',4,1),entry('letter',1),entry('returnLetter',2),entry('rest',1)]},{id:'counter',limit:2,members:[entry('finish',4,1),entry('snack',1,1),entry('greet',2,1),entry('letter',1)]})
for(const id of ['social','sky','counter'])ordinary.pools.find(p=>p.id===id)!.members.push(entry('identify',6,1),...(id==='counter'?[]:[entry('finish',4,1)]),entry('farewell',1,1))
ordinary.pools.find(p=>p.id==='sky')!.members.push(entry('stairs',1,1),entry('ribbon',1,1))
ordinary.pools.find(p=>p.id==='counter')!.members.push(entry('carry',1,1))
ordinary.pools.find(p=>p.id==='social')!.members.push(entry('directions',1,1))
// A stay has several distinct local encounters before the route changes.
const expand=(pool:string,limit:number,ids:string[])=>{
 const p=ordinary.pools.find(x=>x.id===pool)!
 p.limit=limit;p.members.push(...ids.map(id=>entry(id,2,1)))
}
expand('desk',7,['sortLetters','stamp','window','archive','noticeBoard'])
expand('social',8,['chalk','poster','queue','lostRoute','clockSquare'])
expand('sky',6,['fountain','fallenLeaves','pigeon','lostGlove','stretch'])
expand('workshop',7,['toolRack','wheel','crateList','dust','switchLabel'])
expand('counter',8,['shelf','menu','change','cup','awning'])
// Specific place tags select their own pool; common interaction members remain shared.
const localPool=(id:string,limit:number,common:string[],specific:string[])=>{
 ordinary.pools.push({id,limit,members:[...common.map(x=>entry(x,3,1)),...specific.map(x=>entry(x,2,1))]})
}
localPool('terrace-local',7,['sky','greet','ribbon','stairs','identify','finish','farewell'],['roofCloud','clips','roofWater','roofEcho'])
localPool('street-local',7,['sky','rest','directions','stairs','finish','farewell'],['alleyLamp','signboard','delivery','wrongClock','catTracks'])
// Each source only appears where it can actually exist; itemUse needs a bound, eligible item.
for(const [pool,id] of Object.entries({desk:'deskFind',workshop:'workshopFind',sky:'parkFind',social:'parkFind',counter:'marketGift','street-local':'marketGift'})){
 const p=ordinary.pools.find(x=>x.id===pool)!;p.members.push(entry(id,2,1),entry('itemUse',5,2));if(pool==='desk'||pool==='workshop')p.members.push(entry('finish',1,1))
}
ordinary.pools.find(x=>x.id==='terrace-local')!.members.push(entry('itemUse',5,2))
// Relative weights in local pools. Each entry can appear once per visit.
export const dailyPools:Record<string,Record<string,number>>={
 desk:{sortForms:5,tuneRadio:4,service:4},
 sky:{meetCat:5,catchBalloon:4},
 social:{meetCat:6,catchBalloon:5},
 counter:{stopCart:6,tuneRadio:5},
 'street-local':{stopCart:6,meetCat:6},
 'terrace-local':{catchBalloon:7,sortForms:5},
 workshop:{stopCart:4,tuneRadio:3},
 festival:{catchBalloon:6,meetCat:6}
}
function addDaily(pool:Pool){
 for(const [id,weight] of Object.entries(dailyPools[pool.id]??{})){
  pool.members.push(entry(id,weight,1))
 }
}
for(const pool of ordinary.pools)addDaily(pool)
// Scale is sampled once per visit. Tags describe actual surroundings, not a second entity.
const scale=(small:number,medium:number,large:number,tags:readonly [string[],string[],string[]]):SizeVariant[]=>[
 {size:'small',weight:small,tags:tags[0]},{size:'medium',weight:medium,tags:tags[1]},{size:'large',weight:large,tags:tags[2]}
]
const sizes:Record<string,SizeVariant[]>={
 office:scale(3,6,1,[['短廊'],['长廊'],['多岔廊']]),
 bench:scale(8,2,0,[['一处歇脚'],['成排座椅'],[]]),
 plaza:scale(2,5,3,[['零星行人'],['开阔广场'],['密集人群']]),
 landing:scale(4,5,1,[['小平台'],['开阔平台'],['连片天台']]),
 shed:scale(1,4,5,[['小储物间'],['仓储通道'],['成排货架']]),
 shop:scale(5,4,1,[['小柜台'],['临街商店'],['多摊位']]),
 alley:scale(4,4,2,[['窄巷'],['街巷'],['交错巷道']])
}
for(const site of ordinary.sites)site.sizes=sizes[site.id==='nightshop'?'shop':site.id]
// Roads are ordinary sites reached by the existing topology, not loading states or mandatory detours.
ordinary.places.push({id:'campusPath',name:'校园步道',tags:['室外','道中','步道']},{id:'coveredWay',name:'连廊',tags:['室内','道中','连廊']},{id:'streetWay',name:'沿街道路',tags:['室外','道中','街道']})
ordinary.sites.push(
 {id:'path',node:'walk',place:'campusPath',pool:'road',energy:40,weight:1,sizes:scale(5,4,1,[['窄路'],['树荫'],['开阔路段']])},
 {id:'covered',node:'rounds',place:'coveredWay',pool:'road',energy:40,weight:1,sizes:scale(3,5,2,[['短廊'],['长廊'],['多岔廊']])},
 {id:'street',node:'meet',place:'streetWay',pool:'road',energy:40,weight:1,sizes:scale(2,5,3,[['零星行人'],['人群'],['人群','密集人群']])}
)
const gated=(id:string,weight:number,tags?:string[],sizes?:SpotSize[]):Member=>({...entry(id,weight,1),tags,sizes})
ordinary.pools.push({id:'road',limit:4,members:[
 gated('roadWind',3),gated('roadSteps',3),gated('roadShortcut',3,undefined,['small']),
 gated('roadShade',3,['步道']),gated('roadEcho',3,['连廊']),gated('roadCrossing',3,['街道']),
 gated('roadSigns',4,undefined,['medium','large']),gated('roadCrowd',4,['密集人群'],['large']),
 gated('roadLongWalk',4,undefined,['large']),gated('greet',2,['人群']),gated('directions',2,['街道']),
 gated('farewell',1)
]})
for(const [pool,member] of [
 ['desk',gated('roadSigns',2,['多岔廊'],['large'])],
 ['social',gated('roadCrowd',3,['密集人群'],['large'])],
 ['workshop',gated('warehouseRow',4,['成排货架'],['large'])],
 ['counter',gated('marketRound',4,['多摊位'],['large'])],
 ['sky',gated('benchCorner',3,['一处歇脚'],['small'])]
] as const)ordinary.pools.find(p=>p.id===pool)!.members.push(member)
export const normalCatalog=compile(ordinary)
const festival:Profile={...ordinary,id:'灯市',start:'meet',
 nodes:ordinary.nodes.map(n=>n.id==='meet'?{...n,edges:[...n.edges,{id:'market',to:'rest',weight:5}]}:n),
 sites:[...ordinary.sites,{id:'booth',node:'meet',place:'park',pool:'festival',energy:100,amenities:['merchant','drinks','notice-board','recycling'],name:'星灯义卖摊',tags:['灯会','柜台','人群'],weight:8,sizes:scale(1,5,4,[['小摊'],['连排摊位'],['密集人群']])}],
 pools:[...ordinary.pools,{id:'festival',limit:8,members:[entry('lantern',6,1),entry('marketGift',3,1),entry('itemUse',5,2),entry('greet',2,1),entry('finish',2,1),entry('identify',3,1),entry('farewell',1,1),...['paperStar','lanternLine','festivalQueue','wishCard'].map(id=>entry(id,2,1))]}]}
addDaily(festival.pools.find(p=>p.id==='festival')!)
export const festivalCatalog=compile(festival)
const fixedCatalogs=[0,1,3,4,5].flatMap(area=>[0,1].map(line=>{
 const id='daily-'+line+'-'+area,name=area===0?'广播室':area===1?'校门口':districtFor(area)!.name
 return compile({id,start:'stay',stationary:true,nodes:[{id:'stay',edges:[]}],places:[{id:'area-'+area,name,tags:[]}],
  sites:[{id:'area-'+area,node:'stay',place:'area-'+area,weight:1,pool:'daily',energy:88}],
  pools:[{id:'daily',limit:Number.MAX_SAFE_INTEGER,members:stationaryEntries.filter(e=>e.line===line&&e.area===area).map(e=>entry(e.id,1))}]})
}))
export const fixedCatalog=(line:number,area:number)=>catalogFor('daily-'+line+'-'+area)
const research:Profile=structuredClone(ordinary)
research.id='教学楼巡游'
research.route='fixed';research.startSite='office'
research.siteEdges={office:[{to:'covered',weight:1}],covered:[{to:'office',weight:1},{to:'shed',weight:3,requires:'仓库门已打开'}],shed:[{to:'covered',weight:1}]}
const hallway=research.sites.find(s=>s.id==='covered')!
hallway.amenities=['locked-door'];hallway.doorKey='A-17';hallway.tags=['教学楼','储物间门']
research.sites.find(s=>s.id==='office')!.name='教学楼办公室'
research.sites.find(s=>s.id==='covered')!.name='教学楼长廊'
research.sites.find(s=>s.id==='shed')!.name='器材储物间'
research.sites.find(x=>x.id==='office')!.slots=[{id:'region',weight:30,pool:'office-local'},{id:'development',weight:15},{id:'environment',weight:25},{id:'common',weight:20,pool:'office-common'},{id:'chance',weight:10,pool:'office-chance'}]
research.pools.push(
 {id:'office-local',limit:7,mode:'classification',members:[entry('machineTrouble',4,1),entry('strangeBox',2,1),entry('clock',1),entry('sortLetters',2),entry('stamp',2),entry('archive',2)]},
 {id:'office-common',limit:7,mode:'classification',members:[entry('rest',1),entry('sky',1),entry('noticeBoard',1)]},
 {id:'office-environment',limit:7,mode:'classification',members:[entry('window',2),entry('sortForms',1),entry('tuneRadio',1)]},
 {id:'office-chance',limit:7,mode:'classification',members:[entry('keyFind',3,1),entry('deskFind',2,1),entry('service',1),entry('itemUse',2)]}
)
research.places.find(p=>p.id==='hall')!.modifiers=[{weight:4},{weight:1,tags:['整理后']}]
research.pools.push({id:'office-development',limit:7,mode:'classification',members:[entry('archive',2),entry('sortForms',3)]})
research.rules=[{slot:'development',pool:'office-development',requires:['整理后']},{slot:'environment',pool:'office-environment',requires:['室内']},{slot:'environment',pool:'office-environment',requires:['办公']}]
export const researchCatalog=compile(research)
const riverside:Profile={id:'河畔漫游',start:'walk',route:'free',nodes:[{id:'walk',edges:[]}],
 places:[{id:'river',name:'河堤步道',tags:['室外','道中','河畔'],modifiers:[{weight:4},{weight:2,tags:['雨天']}]},{id:'garden',name:'社区花圃',tags:['室外','花园','休憩']},{id:'kiosk',name:'河边亭子',tags:['室外','柜台','人群']}],
 sites:[
 {id:'river-walk',node:'walk',place:'river',pool:'river-walk',slots:[{id:'region',weight:70,pool:'river-walk'},{id:'environment',weight:30}],weight:3,energy:72,sizes:scale(2,5,3,[['窄路'],['长堤'],['开阔路段']])},
 {id:'garden',node:'walk',place:'garden',pool:'river-garden',weight:2,energy:80,amenities:['planter','public-books'],sizes:scale(3,5,2,[['花盆'],['花圃'],['成片花坛']])},
 {id:'river-kiosk',node:'walk',place:'kiosk',pool:'river-market',weight:1,energy:88,amenities:['merchant','drinks','lost-found'],sizes:scale(3,6,1,[['小亭'],['休息亭'],['集会亭']])}],
 rules:[{slot:'environment',pool:'river-rain',requires:['雨天','室外']}],
 pools:[{id:'river-rain',limit:4,mode:'classification',members:[entry('riverRain',4),entry('roadEcho',1)]},
 {id:'river-walk',limit:5,mode:'classification',members:[entry('riverRipple',4,1),entry('roadWind',3),entry('roadSteps',2),entry('roadShade',1),entry('keyFind',1,1),entry('directions',1),entry('riverBoat',3,1)]},
 {id:'river-garden',limit:6,mode:'classification',members:[entry('gardenWater',4,1),entry('gardenSeeds',3,1),entry('parkFind',3,1),entry('itemUse',5),entry('rest',2),entry('riverRipple',2)]},
 {id:'river-market',limit:5,mode:'classification',members:[entry('riverMarket',4),entry('snack',2,1),entry('marketGift',2,1),entry('greet',3),entry('itemUse',3),entry('finish',2),entry('farewell',1)]}]
}
const club:Profile={id:'社团街巡游',start:'walk',route:'soft',nodes:[{id:'walk',edges:[]}],
 places:[{id:'club',name:'闲置社团活动室',tags:['室内','社团']},{id:'street',name:'社团街',tags:['室外','人群','街道']},{id:'studio',name:'共享美术工坊',tags:['室内','设备','美术']}],
 sites:[
 {id:'clubroom',node:'walk',place:'club',pool:'clubroom',energy:96,weight:3,amenities:['notice-board'],sizes:scale(2,5,3,[['小活动室'],['活动室'],['宽敞社室']]),persistentKey:'club-room',development:{max:3,progressEvent:'clubClean',factEvent:{event:'clubLamp',tag:'灯已修好'},stages:[{at:3,tags:['社团开张','人群'],name:'社团共同活动室'}],weightSteps:{clubDust:{base:4,delta:-1},clubVisit:{base:1,delta:1}}}},
 {id:'clubstreet',node:'walk',place:'street',pool:'clubstreet',energy:72,weight:2,amenities:['lost-found']},
 {id:'studio',node:'walk',place:'studio',pool:'studio',energy:88,weight:1,amenities:['recycling','public-books']}],
 siteEdges:{clubroom:[{to:'studio',weight:2}],clubstreet:[{to:'clubroom',weight:2}],studio:[{to:'clubroom',weight:2}]},
 pools:[
 {id:'clubroom',limit:6,mode:'classification',members:[entry('clubDust',4),entry('clubVisit',1),{...entry('clubClean',5,1),notTags:['社团开张']},{...entry('clubLamp',2,1),notTags:['灯已修好']},{...entry('clubPerformance',5),tags:['社团开张']},{...entry('clubNight',3),tags:['灯已修好']},entry('itemUse',1)]},
 {id:'clubstreet',limit:5,mode:'classification',members:[entry('clubNotice',3),entry('roadCrowd',2),entry('greet',2),entry('directions',2),entry('keyFind',1,1),entry('farewell',1)]},
 {id:'studio',limit:5,mode:'classification',members:[entry('studioColors',4),entry('studioSketch',3),entry('sortForms',2),entry('marketGift',1),entry('itemUse',1),entry('rest',2)]}]
}
const extraCatalogs=[researchCatalog,compile(riverside),compile(club)]
export const roamingCatalogs=[normalCatalog,...extraCatalogs]

export const catalogFor=(id:string)=>id===ordinary.id?normalCatalog:id===festival.id?festivalCatalog:[...extraCatalogs,...fixedCatalogs].find(c=>c.p.id===id)
