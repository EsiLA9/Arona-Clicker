import {it,expect} from 'vitest'
import {act,start,restore,visit,places} from './engine'
import {spots} from './spots'
import {compile,ordinary,normalCatalog} from './roaming-catalog'
import {freshRoam,enterRoam,selectStep,complete,choose,viewpoint,resumable} from './roaming'
const copy=<T>(x:T):T=>JSON.parse(JSON.stringify(x))
it('夏莱是第三个真实区域，不接受校门的交付；旧档两格有序扩展',()=>{
 const g=start(0),w=g.w[0];w.stock=30;act(g,'area1',0);act(g,'area2',0);act(g,'post',0)
 expect([w.area,w.stock,w.posted]).toEqual([2,30,false]);expect(spots(w,0)).toEqual([]);expect(w.messages.at(-1)?.text).toContain('手记')
 const old=copy(g);for(const x of old.w){delete (x as Partial<typeof w>).roam;x.sessions.length=2;x.chatter=[{id:'',next:0,done:0,collect:false},{id:'',next:0,done:0,collect:false}]}
 const restored=restore(JSON.stringify(old));expect(restored.w[0].sessions).toHaveLength(places.length);expect(restored.w[0].sessions.slice(0,2)).toEqual(old.w[0].sessions);expect(restored.w[0].sessions.slice(2)).toEqual(places.slice(2).map(()=>null));expect(restored.w[0].chatter).toHaveLength(2);expect(restored.w[0].stock).toBe(30)
 act(g,'area0',0);expect(w.area).toBe(0)
})
it('预览学生不变更老师。空队、世界线切换、重开与正式离场的所有权不同',()=>{
 const g=start(0),w=g.w[0];act(g,'area2',0);const s=enterRoam(w.roam);w.student=2
 expect(s.viewer).toBe('teacher');expect(viewpoint.stats).toHaveLength(6);expect(s.companions).toEqual([])
 selectStep(w.roam);expect(w.area).toBe(2);visit(g,1,0);expect(g.w[1].roam.session).toBeNull();visit(g,0,0);expect(w.roam.session).toBe(s)
 act(g,'area1',0);expect(w.roam.session).toBeNull()
})
it('作者的悬空引用和子池循环带路径报错；活动自环与共享子池合法，不替换上次配置',()=>{
 const p=copy(ordinary);p.pools[1].members=[{id:'bad',ref:'desk',weight:1,kind:'pool'}];expect(()=>compile(p)).toThrow(/desk.*little.*desk/)
 p.pools[1].members=[{id:'bad',ref:'none',weight:1,kind:'entry'}];expect(()=>compile(p)).toThrow(/little.*bad.*none/)
 p.pools[1].members=[];p.pools[3].members.push({id:'shared',ref:'little',kind:'pool',weight:1});expect(compile(p).pools.size).toBe(ordinary.pools.length)
 expect(normalCatalog.pools.get('little')!.members[0].ref).toBe('find')
})
it('注入区间边界，合法路径闭合；携带现场存档再动与连续运行一致',()=>{
 const items=[{weight:1,id:1},{weight:3,id:2}];expect(choose(items,()=>0)?.id).toBe(1);expect(choose(items,()=>0.25)?.id).toBe(2)
 const run=(r:ReturnType<typeof freshRoam>)=>{for(let i=0;i<50;i++){selectStep(r);if(r.session!.action)complete(r,r.session!.action.serial)}return r}
 const r=freshRoam(42);enterRoam(r);selectStep(r);const a=copy(r);expect(resumable(a)).toBe(true);expect(run(a)).toEqual(run(r));expect(r.completed).toBeGreaterThan(10)
})
it('每次现场冻结地点变体；空子池回到父层，不遍历陌生入口；指定无效成员不能骗过条件',()=>{
 const r=freshRoam(1),s=enterRoam(r)
 expect(selectStep(r,normalCatalog,{site:'plaza'})).toContain('没有');expect(selectStep(r,normalCatalog,{site:'office'})).toBe('到达办公室走廊')
 expect(s.scene?.tags).toEqual(expect.arrayContaining(['室内','办公']));expect(s.scene?.tags).toContain(normalCatalog.sites.get('office')!.sizes!.find(v=>v.size===s.scene?.size)!.tags![0]);selectStep(r,normalCatalog,{member:'drawer'},()=>false);expect(s.action).toBeNull()
 const p=copy(ordinary);p.sites[0].pool='missing';expect(()=>compile(p)).toThrow(/office/)
})
it('双击旧提交既不记两次也不移动现场；恶意/损坏状态不会静默重置',()=>{
 const r=freshRoam(2);enterRoam(r);selectStep(r);selectStep(r);const token=r.session!.action!.serial
 expect(complete(r,token)).toBe(true);expect(complete(r,token)).toBe(false);expect(r.completed).toBe(1)
 const g=start();g.w[0].roam.rng=-100;expect(()=>restore(JSON.stringify(g))).toThrow(/原存档/)
})
