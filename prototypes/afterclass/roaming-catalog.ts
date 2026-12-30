// The profile chooses four small tables, not four versions of a world or a save.
export type Edge={id:string,to:string,weight:number,requires?:string}
export type Activity={id:string,edges:Edge[]}
export type Place={id:string,name:string,tags:string[]}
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
 const weights=(x:number,path:string)=>{if(!(x>0&&Number.isFinite(x)))fail(path+'：权重必须为正数')}
 const groups=new Map<string,Site[]>()
 if(!nodes.has(p.start))fail('起点/'+p.start)
 for(const n of nodes.values()){index(n.edges,n.id+'/出边');for(const e of n.edges){weights(e.weight,n.id+'/'+e.id);if(!nodes.has(e.to))fail(n.id+'/'+e.id+'/'+e.to)}}
 for(const s of sites.values()){weights(s.weight,'附着/'+s.id);if(!nodes.has(s.node)||!places.has(s.place))fail('附着/'+s.id+'/'+s.node+'/'+s.place);const arr=groups.get(s.node)??[];arr.push(s);groups.set(s.node,arr)}
 for(const r of p.rules)if(!pools.has(r.pool))fail('规则/'+r.id+'/'+r.pool)
 if(p.fallback&&!pools.has(p.fallback))fail('默认池/'+p.fallback)
 const done=new Set<string>()
 function visit(id:string,stack:string[]){if(stack.includes(id))fail([...stack,id].join(' → ')+'：子池循环');if(done.has(id))return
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
export const normalCatalog=compile(ordinary)
