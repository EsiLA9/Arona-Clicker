import {it,expect} from 'vitest'
import {start,restore,act} from './engine'
import {normalCatalog,ordinary,compile} from './roaming-catalog'
import {choose,draw,freshRoam,enterRoam,selectStep,complete} from './roaming'
import {generate,endItem,validItem} from './roaming-belongings'
import {targets,settleEvent,separate,roll} from './roaming-events'
import {playbackToken,playback,choices,profileRequest} from './roaming-play'
function field(){const g=start(0),w=g.w[0];act(g,'area2',0);const r=w.roam,s=enterRoam(r);selectStep(r,normalCatalog,{site:'bench'});return {g,w,r,s}}
it('0 权重不参与普通抽选，1:3 样本接近声明值；空池不消耗随机数',()=>{
 const r=freshRoam(1328),rows=[{id:'off',weight:0},{id:'one',weight:1},{id:'three',weight:3}],freq={off:0,one:0,three:0}
 for(let i=0;i<20000;i++){const x=choose(rows,()=>draw(r))!;freq[x.id as keyof typeof freq]++}
 expect(freq.off).toBe(0);expect(Math.abs(freq.one/20000-.25)).toBeLessThan(.015);expect(choose([{weight:0}],()=>{throw Error()})).toBeUndefined()
 console.log('权重 0:1:3',freq)
})
it('纯数据扩展教室地点和避雨活动，复用已有偶遇池；无可走时可在条件变化后恢复',()=>{
 const p=structuredClone(ordinary);p.nodes.push({id:'shelter',edges:[{id:'return',to:'walk',weight:1,requires:'晴'}]})
 p.places.push({id:'class',name:'雨天教室',tags:['人群']});p.sites.push({id:'board',node:'shelter',place:'class',weight:1,pool:'social',energy:88});p.start='shelter'
 const c=compile(p),r=freshRoam(42),s=enterRoam(r);selectStep(r,c);expect(s.scene?.stack[0].pool).toBe('social');selectStep(r,c,{leave:true})
 expect(selectStep(r,c)).toContain('没有');r.facts.push('晴');expect(selectStep(r,c)).toContain('到达')
 const q=structuredClone(p);q.places.find(x=>x.id==='class')!.tags=['新标签'];const qq=freshRoam(42);enterRoam(qq);selectStep(qq,compile(q));expect(qq.session!.scene!.stack[0].pool).toBe('social')
})
it('只剩空子池时有界退出；深层引用在装配时拦截。一次子池可执行两次再回父池',()=>{
 const p=structuredClone(ordinary);p.pools[1].limit=2;const c=compile(p),r=freshRoam(5),s=enterRoam(r);selectStep(r,c,{site:'office'})
 selectStep(r,c,{member:'drawer'});for(let i=0;i<2;i++){expect(s.action?.id).toBe('find');complete(r,s.action!.serial);selectStep(r,c)}
 expect(s.scene?.stack.length).toBe(1);expect(c.pools.get('desk')!.members.some(m=>m.kind==='entry'&&m.ref===s.action?.id)).toBe(true);const q=structuredClone(ordinary);q.pools[0].members=q.pools[0].members.slice(0,1);q.pools[1].members=[]
 const z=freshRoam(2);enterRoam(z);const cq=compile(q);selectStep(z,cq,{site:'office'});expect(selectStep(z,cq)).toContain('离开')
 const d=structuredClone(ordinary);for(let i=0;i<40;i++)d.pools.push({id:'deep'+i,limit:1,members:i===39?[]:[{id:'child',kind:'pool',ref:'deep'+(i+1),weight:1}]})
 expect(()=>compile(d)).toThrow(/32 层/)
})
it('四种默认交接只处理绑定的第二个同名实例，钱与属性实际结算一次',()=>{
 for(const how of ['赠送','归还','使用','出售'] as const){
  const {g,r,w,s}=field();s.companions=[0];s.joined[0]={source:'走廊',at:0};r.completed=5
  if(how==='出售')s.scene!.amenities=['merchant']
  if(how==='使用')s.scene!.amenities=['drinks']
  r.items=['a','b'].map(id=>({...generate(id,'柜台',1,[how==='使用'?'ticket':how==='归还'?'badge':'lens'],()=>0),...(how==='归还'?{recognized:0}:{})}))
  s.action={id:'finish',serial:++r.sequence,beat:1,member:'finish',student:0,item:'b'}
  const token=playbackToken(w),coins=w.coins,stats=[...r.teacherStats],progress=[...r.teacherGrowth]
  expect(choices(w)).toHaveLength(0);expect(playback(w,token,0,{manual:true})).toBe(false)
  expect(playback(w,token,undefined,{manual:true})).toBe(true)
  expect(w.roam.items[0].holder).toBe('老师');expect(w.roam.items[1].state).toBe(how)
  expect(w.coins-coins).toBe(how==='出售'?2:0);expect(w.roam.facts.includes('已归还徽章')).toBe(how==='归还')
  expect(w.roam.teacherStats).toEqual(stats);expect(w.roam.teacherGrowth[how==='使用'?0:5]-progress[how==='使用'?0:5]).toBe(how==='出售'?1:3)
  expect(playback(w,token,undefined,{manual:true})).toBe(false)
  expect(restore(JSON.stringify(g)).w[0].roam.items[1].state).toBe(how)
 }
})
it('模板验证、来源与实例字段正确；购入与捡到同类物不同来源；破坏字段的存档不覆盖',()=>{
 const {g,r}=field(),watch=generate('1','办公室',0,['watch'],()=>0),bag=generate('2','办公室',0,['paperbag'],()=>0)
 expect(watch.name).toContain('停走');expect(bag.name).not.toContain('停走');expect(()=>generate('3','测试',0,[],()=>0)).toThrow()
 const a=generate('a','柜台',1,['badge'],()=>0,'购买'),b=generate('b','走廊',2,['badge'],()=>0)
 expect(a.origin).not.toBe(b.origin);r.items.push(a,b);expect(validItem(a)).toBe(true);Object.assign(a.fields,{印记:4});expect(()=>restore(JSON.stringify(g))).toThrow(/原存档/)
})
it('对照空手/工具与环境/在场与已同行；调查回放不重读新值，阅档不改老师',()=>{
 const {r,s}=field(),a={id:'repair',serial:77,member:'repair',beat:1};s.scene!.tags=['设备']
 const test=(team:number[],env:string[],tool:boolean)=>{s.companions=team;s.scene!.tags=env;s.scene!.checkBonus=env.length?[4]:[];r.items=tool?[generate('x','办公室',0,['lens'],()=>0)]:[];r.rng=19
 return roll(r,{...a},'repair',4,4,()=>[800,800,800,800,800,800])}
 const solo=test([],[],false),set=test([0],['设备'],true),two=test([0,1],['设备'],true)
 expect(set.total-solo.total).toBe(set.assist+2);expect(two.total).toBe(set.total);expect(solo.raw).toBe(set.raw)
})
it('同件徽章与同位学生同时满足才允许认领；缺席即不能继续原赠送或改用另一人',()=>{
 const {w,r,s}=field(),item=generate('a','走廊',1,['badge'],()=>0);r.completed=3
 expect(targets(r,'identify').allowed).toBe(false);r.items=[item];expect(targets(r,'identify').allowed).toBe(false)
 r.items=[];s.companions=[0];s.joined[0]={source:'广场',at:1};expect(targets(r,'identify').allowed).toBe(false)
 r.items=[item];expect(targets(r,'identify').allowed).toBe(true);item.recognized=0
 s.action={id:'finish',serial:++r.sequence,beat:1,member:'finish',student:0,item:item.id}
 const t=playbackToken(w);separate(r,0,true);expect(playback(w,t,undefined,{manual:true})).toBe(false);expect(item.holder).toBe('老师');expect(targets(r,'greet').people).not.toContain(0)
})
it('固定学生数量或同类物品数不会乘入口权重；加入前只记录遇见，不产生加成；不因打开庆典而更换视觉称谓',()=>{
 const {w,r,s}=field();r.completed=6;s.scene!.tags=['室外','人群'];const before=normalCatalog.pools.get('social')!.members.find(x=>x.id==='finish')!.weight
 for(let i=0;i<20;i++)r.items.push(generate('ticket'+i,'柜台',1,['ticket'],()=>0))
 expect(targets(r,'finish').items.length).toBe(0);s.scene!.amenities=['drinks'];expect(targets(r,'finish').items.length).toBe(20);expect(normalCatalog.pools.get('social')!.members.find(x=>x.id==='finish')!.weight).toBe(before)
 settleEvent(r,{id:'greet',serial:6,beat:2,member:'visitor',student:0},'道别');expect(s.companions).toEqual([]);expect(r.facts).toContain('遇见:0')
 profileRequest(w,'灯市',true);profileRequest(w,'放课',true);expect(restore(JSON.stringify({...start(),w:[w,start().w[1]]})).w[0].roam.preferred).toBe('放课')
})

it('同类标签不会凭空生成花盆、书架或商人；地点改名也不改变真实来源',()=>{
 const {r,s}=field();r.completed=6
 const seed=generate('seed','别名',1,['seed'],()=>0),lens=generate('lens','走廊',1,['lens'],()=>0)
 r.items=[seed,lens]
 expect(targets(r,'itemUse').items.map(x=>x.id)).toEqual(['seed'])
 expect(targets(r,'finish').allowed).toBe(false)
 s.scene!.tags=['室外','高处','柜台','休憩'];s.scene!.amenities=[]
 expect(targets(r,'itemUse').allowed).toBe(false);expect(targets(r,'finish').allowed).toBe(false)
 s.scene!.amenities=['merchant'];expect(targets(r,'finish').allowed).toBe(true)
 const badge=generate('badge','过去的地名',1,['badge'],()=>0,'拾取',s.scene!)
 r.items=[badge];s.companions=[0];s.joined[0]={source:'另一个名字',site:'office',at:0}
 s.scene!.name='新地名';expect(targets(r,'identify').allowed).toBe(false)
 s.scene!.relation='office';expect(targets(r,'identify').allowed).toBe(false)
 s.scene!.relation='plaza';expect(targets(r,'identify').allowed).toBe(true)
})
