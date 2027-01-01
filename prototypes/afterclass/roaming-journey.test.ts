import {it,expect} from 'vitest'
import {start,act,restore,park,visit} from './engine'
import {freshRoam,enterRoam,viewpoint} from './roaming'
import {judge} from './roaming-check'
import {carried,generate,capacity,endItem,eligibleEnding} from './roaming-belongings'
import {bind,targets,roll,prep,separate,settleEvent} from './roaming-events'
import {choices,playback,playbackToken,setPlayback,profileRequest} from './roaming-play'
const ready=(seed=42)=>{const g=start(0),w=g.w[0];w.roam=freshRoam(seed);act(g,'area2',0);setPlayback(w,'start');return {g,w}}
it('判定边界包含等号；角色原始单位映射、两级阈值、工具和最优一名同行分别可追',()=>{
 const f=(luck:number)=>judge(viewpoint.stats,3,3,0,0,[],luck)
 expect([f(-1).outcome,f(0).outcome,f(1).outcome,f(2).outcome]).toEqual(['失手','勉强','顺利','顺利'])
 expect(judge(viewpoint.stats,3,3,0,0,[],1,true).outcome).toBe('勉强');expect(()=>judge([],3,3,0,0,[],0)).toThrow();const c=judge(viewpoint.stats,3,4,1,1,[{id:2,raw:400},{id:1,raw:800}],1)
 expect([c.helper,c.assist,c.raw,c.total]).toEqual([null,0,385,2])
 const assisted=judge(viewpoint.stats,3,5,1,1,[{id:2,raw:400},{id:1,raw:800}],-1)
 expect([assisted.helper,assisted.assist,assisted.raw,assisted.total]).toEqual([1,3,385,2])
})
it('同一行为的两个判定可独立保存；查看或协助者离开不会改写早先结果',()=>{
 const {w}=ready(),r=w.roam,s=r.session!;s.scene={serial:1,relation:'shed',place:'shed',name:'仓库',tags:['设备'],stack:[]}
 s.companions=[1];const a={serial:2,id:'repair',member:'fix',beat:1};const first=roll(r,a,'inspect',3,3,()=>[300,300,300,600,300,300]);separate(r,1)
 const next=roll(r,a,'repair',4,3);expect(first.helper).toBe(1);expect(next.helper).toBeNull();expect(roll(r,a,'inspect',3,3)).toBe(first)
})
it('物品生成先选模板，再选兼容词条；同名可共存、容量、延迟、持有期终止与费用都按实例',()=>{
 const {w}=ready(),r=w.roam,s=r.session!;s.scene={serial:1,relation:'office',place:'hall',name:'走廊',tags:['办公'],stack:[]}
 const item=generate('a','走廊',4,['badge'],()=>0),other=generate('b','走廊',4,['badge'],()=>0);r.items.push(item,other)
 expect(item.name).toBe(other.name);expect(item.id).not.toBe(other.id);expect(item.fields).toHaveProperty('印记');expect(item.fields).not.toHaveProperty('口味')
 item.recognized=0;expect(eligibleEnding(item,4,['室外'])).toBe(false);expect(eligibleEnding(item,5,['室外'])).toBe(true);expect(eligibleEnding(item,5,['办公'])).toBe(false)
 for(let j=2;j<capacity;j++)r.items.push(generate('item'+j,'走廊',1,['ticket'],()=>0))
 expect(targets(r,'find').allowed).toBe(false);expect(endItem(item,'出售')).toBe(3);expect(targets(r,'find').allowed).toBe(true);expect(()=>endItem(item,'出售')).toThrow()
})
it('绑定与持有人资格再次核验，任何系统异常不消耗、不发物品或钱；正常失败则提交',()=>{
 const {w}=ready(2),r=w.roam,s=r.session!;playback(w,playbackToken(w),undefined,{directive:{site:'office'}});playback(w,playbackToken(w),undefined,{directive:{member:'drawer'}})
 playback(w,playbackToken(w));playback(w,playbackToken(w));const a=s.action!,snapshot=JSON.stringify(a);expect(a.checks?.look).toBeDefined()
 const commit=()=>playback(w,playbackToken(w),undefined,{manual:true,checkCommit:()=>{throw Error('rollback')}})
 expect(commit()).toBe(false);expect(JSON.stringify(a)).toBe(snapshot);expect(r.items).toHaveLength(0);expect(r.completed).toBe(0)
 a.checks!.look.outcome='失手';a.prepared=undefined;expect(playback(w,playbackToken(w),undefined,{manual:true})).toBe(true)
 expect(w.roam.completed).toBe(1);expect(w.roam.items).toHaveLength(0)
})
it('二人同行有独立加入来源，缺席会立即撤出资格，恢复不把查看角色当视角',()=>{
 const {g,w}=ready(),r=w.roam,s=r.session!;s.scene={serial:1,relation:'plaza',place:'park',name:'广场',tags:['人群'],stack:[]}
 for(const n of [0,1]){const a={id:'greet',serial:10+n,member:'visitor',beat:2,student:n};settleEvent(r,a,'邀请')}
 expect(s.companions).toEqual([0,1]);expect(targets(r,'greet').people).toEqual([2]);expect(s.joined[0].source).toBe('广场')
 const copy=restore(JSON.stringify(g)).w[0];expect(copy.roam.session?.companions).toEqual([0,1]);separate(r,0,true);expect(targets(r,'greet').people).not.toContain(0);expect(s.viewer).toBe('teacher')
 park(g,0);visit(g,1,0);expect(g.w[1].roam.items).toEqual([])
})
it.each(['clock','sortForms'])('活动安全边界：%s 结算后才换场，活动过期立即阻止灯市专属结算',member=>{
 const {w}=ready();playback(w,playbackToken(w),undefined,{directive:{site:'office'}});playback(w,playbackToken(w),undefined,{directive:{member}});const a=w.roam.session!.action!
 expect(a.member).toBe(member)
 profileRequest(w,'灯市',true);expect(w.roam.session?.profile).toBe('放课');expect(w.roam.session?.action?.serial).toBe(a.serial)
 const limit=(a.challenge?.remaining??0)+7
 for(let j=0;j<limit&&w.roam.session?.profile==='放课';j++){
  if(w.roam.session.action)expect(w.roam.session.action.serial).toBe(a.serial)
  expect(playback(w,playbackToken(w),choices(w).length?0:undefined,{manual:true})).toBe(true)
 }
 expect(w.roam.completed).toBe(1)
 expect(w.roam.session?.profile).toBe('灯市');const current=w.roam.completed
 playback(w,playbackToken(w),undefined,{directive:{site:'booth'}});playback(w,playbackToken(w),undefined,{directive:{member:'lantern'}})
 profileRequest(w,'放课',false);expect(w.roam.completed).toBe(current);expect(w.roam.session?.scene).toBeNull();expect(w.roam.session?.profile).toBe('放课')
})
