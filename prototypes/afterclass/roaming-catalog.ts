import {dailyPools} from './challenge-daily'
// The profile chooses four small tables, not four versions of a world or a save.
export type Edge={id:string,to:string,weight:number,requires?:string}
export type Activity={id:string,edges:Edge[]}
export type Place={id:string,name:string,tags:string[],modifiers?:{weight:number;prefix?:string;tags?:string[]}[]}
export type Site={id:string,node:string,place:string,weight:number,name?:string,tags?:string[],requires?:string}
export type Rule={id:string,tags:string[],priority:number,pool:string}
export type Member={id:string,weight:number,kind:'entry'|'pool',ref:string,max?:number,cooldown?:number}
export type Pool={id:string,limit:number,members:Member[]}
export type Profile={id:string,start:string,nodes:Activity[],places:Place[],sites:Site[],rules:Rule[],fallback?:string,pools:Pool[],entries:string[]}
const fail=(path:string):never=>{throw Error('漫游配置：'+path)}
function index<T extends {id:string}>(rows:T[],path:string){
 const m=new Map<string,T>();for(const r of rows){if(!r.id||m.has(r.id))fail(path+'/'+r.id+'：标识重复或为空');m.set(r.id,r)}return m
}
export function compile(p:Profile){
 const nodes=index(p.nodes,'活动'),places=index(p.places,'地点'),sites=index(p.sites,'附着'),pools=index(p.pools,'候选池'),entries=index(p.entries.map(id=>({id})),'入口')
 index(p.rules,'规则')
 const weights=(x:number,path:string)=>{if(!(x>=0&&Number.isFinite(x)))fail(path+'：权重不得为负数或非有限值')}
 for(const place of places.values()){
  let total=0
  for(const [i,m] of (place.modifiers??[]).entries()){
   const path='地点/'+place.id+'/modifiers/'+i
   weights(m.weight,path)
   total+=m.weight
   if(!Number.isFinite(total))fail(path+'/weight')
  }
 }
 const groups=new Map<string,Site[]>()
 if(!nodes.has(p.start))fail('起点/'+p.start)
 for(const n of nodes.values()){index(n.edges,n.id+'/出边');for(const e of n.edges){weights(e.weight,n.id+'/'+e.id);if(!nodes.has(e.to))fail(n.id+'/'+e.id+'/'+e.to)}}
 for(const s of sites.values()){weights(s.weight,'附着/'+s.id);if(!nodes.has(s.node)||!places.has(s.place))fail('附着/'+s.id+'/'+s.node+'/'+s.place);const arr=groups.get(s.node)??[];arr.push(s);groups.set(s.node,arr)}
 for(const r of p.rules)if(!pools.has(r.pool))fail('规则/'+r.id+'/'+r.pool)
 if(p.fallback&&!pools.has(p.fallback))fail('默认池/'+p.fallback)
 const done=new Set<string>()
 function visit(id:string,stack:string[]){if(stack.length>=32)fail([...stack,id].join('/')+'：子池超过 32 层');if(stack.includes(id))fail([...stack,id].join(' → ')+'：子池循环');if(done.has(id))return
  const pool=pools.get(id)!;if(!Number.isSafeInteger(pool.limit)||pool.limit<1)fail(id+'/访问次数')
  index(pool.members,id+'/成员');for(const m of pool.members){weights(m.weight,id+'/'+m.id)
   if(m.max!==undefined&&(!Number.isSafeInteger(m.max)||m.max<1)||m.cooldown!==undefined&&(!Number.isSafeInteger(m.cooldown)||m.cooldown<0))fail(id+'/'+m.id+'/次数')
   if(!(m.kind==='entry'?entries:pools).has(m.ref))fail([...stack,id,m.id,m.ref].join('/'))
   if(m.kind==='pool')visit(m.ref,[...stack,id])};done.add(id)}
 for(const id of pools.keys())visit(id,[])
 return {p,nodes,places,sites,groups,pools,entries}
}
export type Catalog=ReturnType<typeof compile>
export const ordinary:Profile={id:'放课',start:'walk',
 nodes:[{id:'walk',edges:[{id:'linger',to:'walk',weight:1},{id:'meet',to:'meet',weight:3}]},{id:'meet',edges:[{id:'walk',to:'walk',weight:2},{id:'stay',to:'meet',weight:1}]}],
 places:[{id:'hall',name:'办公室走廊',tags:['室内']},{id:'park',name:'街心公园',tags:['室外']},{id:'roof',name:'天台',tags:['室外','高处']}],
 sites:[{id:'office',node:'walk',place:'hall',weight:4,tags:['办公']},{id:'bench',node:'walk',place:'park',name:'公园长椅',weight:2,tags:['休憩']},{id:'plaza',node:'meet',place:'park',name:'公园中央广场',weight:3,tags:['人群']},{id:'landing',node:'meet',place:'roof',name:'天台晾衣角',weight:2,tags:['相遇']}],
 rules:[{id:'desk',tags:['办公'],priority:1,pool:'desk'},{id:'people',tags:['人群'],priority:1,pool:'social'}],fallback:'sky',
 pools:[{id:'desk',limit:2,members:[{id:'drawer',ref:'little',kind:'pool',weight:4,max:1},{id:'clock',ref:'clock',kind:'entry',weight:1}]},{id:'little',limit:1,members:[{id:'search',ref:'find',kind:'entry',weight:1}]},{id:'social',limit:2,members:[{id:'visitor',ref:'greet',kind:'entry',weight:3,max:1},{id:'cloud',ref:'sky',kind:'entry',weight:1}]},{id:'sky',limit:2,members:[{id:'cloud',ref:'sky',kind:'entry',weight:3},{id:'bench',ref:'rest',kind:'entry',weight:1,max:1}]}],entries:['clock','find','greet','sky','rest']}
const entry=(id:string,weight:number,max?:number):Member=>({id,ref:id,kind:'entry',weight,max})
ordinary.entries.push('service','identify','finish','farewell','repair','letter','snack','returnLetter')
ordinary.nodes[0].edges.push({id:'wander',to:'rest',weight:1})
ordinary.nodes[1].edges.push({id:'rounds',to:'rounds',weight:2})
ordinary.nodes.push({id:'rest',edges:[{id:'return',to:'meet',weight:2},{id:'work',to:'rounds',weight:1}]},{id:'rounds',edges:[{id:'home',to:'walk',weight:3},{id:'rest',to:'rest',weight:1}]})
ordinary.places.push({id:'shed',name:'仓库门廊',tags:['室内','设备']},{id:'canteen',name:'夕照小卖部',tags:['室外','柜台']},{id:'alley',name:'四街钟巷',tags:['室外','街道']})
ordinary.sites.push({id:'shed',node:'rounds',place:'shed',weight:2},{id:'shop',node:'rest',place:'canteen',weight:2},{id:'alley',node:'rest',place:'alley',weight:2},{id:'nightshop',node:'walk',place:'canteen',weight:1,requires:'已认领印记'})
ordinary.rules.push({id:'workshop',tags:['设备'],priority:2,pool:'workshop'},{id:'counter',tags:['柜台'],priority:2,pool:'counter'},{id:'terrace',tags:['高处'],priority:2,pool:'social'})
ordinary.pools.push({id:'workshop',limit:2,members:[entry('repair',4,1),entry('service',4,1),entry('letter',1),entry('returnLetter',2),entry('rest',1)]},{id:'counter',limit:2,members:[entry('finish',4,1),entry('snack',1,1),entry('greet',2,1),entry('letter',1)]})
for(const id of ['social','sky','counter'])ordinary.pools.find(p=>p.id===id)!.members.push(entry('identify',6,1),...(id==='counter'?[]:[entry('finish',4,1)]),entry('farewell',1,1))
ordinary.entries.push('stairs','carry','ribbon','directions')
ordinary.pools.find(p=>p.id==='sky')!.members.push(entry('stairs',1,1),entry('ribbon',1,1))
ordinary.pools.find(p=>p.id==='counter')!.members.push(entry('carry',1,1))
ordinary.pools.find(p=>p.id==='social')!.members.push(entry('directions',1,1))
// A stay has several distinct local encounters before the route changes.
const expand=(pool:string,limit:number,ids:string[])=>{
 const p=ordinary.pools.find(x=>x.id===pool)!
 p.limit=limit;p.members.push(...ids.map(id=>entry(id,2,1)));ordinary.entries.push(...ids)
}
expand('desk',7,['sortLetters','stamp','window','archive','noticeBoard'])
expand('social',8,['chalk','poster','queue','lostRoute','clockSquare'])
expand('sky',6,['fountain','fallenLeaves','pigeon','lostGlove','stretch'])
expand('workshop',7,['toolRack','wheel','crateList','dust','switchLabel'])
expand('counter',8,['shelf','menu','change','cup','awning'])
// Specific place tags select their own pool; common interaction members remain shared.
const localPool=(id:string,tag:string,limit:number,common:string[],specific:string[])=>{
 ordinary.entries.push(...specific)
 ordinary.pools.push({id,limit,members:[...common.map(x=>entry(x,3,1)),...specific.map(x=>entry(x,2,1))]})
 ordinary.rules.push({id,tags:[tag],priority:3,pool:id})
}
localPool('terrace-local','高处',7,['sky','greet','ribbon','stairs','identify','finish','farewell'],['roofCloud','clips','roofWater','roofEcho'])
localPool('street-local','街道',7,['sky','rest','directions','stairs','finish','farewell'],['alleyLamp','signboard','delivery','wrongClock','catTracks'])
// Each source only appears where it can actually exist; itemUse needs a bound, eligible item.
ordinary.entries.push('deskFind','workshopFind','parkFind','marketGift','itemUse')
for(const [pool,id] of Object.entries({desk:'deskFind',workshop:'workshopFind',sky:'parkFind',social:'parkFind',counter:'marketGift','street-local':'marketGift'})){
 const p=ordinary.pools.find(x=>x.id===pool)!;p.members.push(entry(id,2,1),entry('itemUse',5,2));if(pool==='desk'||pool==='workshop')p.members.push(entry('finish',1,1))
}
ordinary.pools.find(x=>x.id==='terrace-local')!.members.push(entry('itemUse',5,2))
function addDaily(profile:Profile,pool:Pool){
 for(const [id,weight] of Object.entries(dailyPools[pool.id]??{})){
  if(!profile.entries.includes(id))profile.entries.push(id)
  pool.members.push(entry(id,weight,1))
 }
}
for(const pool of ordinary.pools)addDaily(ordinary,pool)
export const normalCatalog=compile(ordinary)
const festival:Profile={...ordinary,id:'灯市',start:'meet',
 nodes:ordinary.nodes.map(n=>n.id==='meet'?{...n,edges:[...n.edges,{id:'market',to:'rest',weight:5}]}:n),
 sites:[...ordinary.sites,{id:'booth',node:'meet',place:'park',name:'星灯义卖摊',tags:['灯会','柜台','人群'],weight:8}],
 rules:[{id:'lanterns',tags:['灯会'],priority:9,pool:'festival'},...ordinary.rules],entries:[...ordinary.entries,'lantern','paperStar','lanternLine','festivalQueue','wishCard'],
 pools:[...ordinary.pools,{id:'festival',limit:8,members:[entry('lantern',6,1),entry('marketGift',3,1),entry('itemUse',5,2),entry('greet',2,1),entry('finish',2,1),entry('identify',3,1),entry('farewell',1,1),...['paperStar','lanternLine','festivalQueue','wishCard'].map(id=>entry(id,2,1))]}]}
addDaily(festival,festival.pools.find(p=>p.id==='festival')!)
export const festivalCatalog=compile(festival)
export const catalogFor=(id:string)=>id===ordinary.id?normalCatalog:id===festival.id?festivalCatalog:undefined
