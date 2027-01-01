import {describe,it,expect} from 'vitest'
import {start,act,visit,park,restart,settle,estimate,restore,quote,rate} from './engine'
import {advance,begin,prompt,tales,candidates,answerClue} from './stories'
import {spots,offered} from './spots'
type W=ReturnType<typeof start>['w'][number]
const input=(w:W,n?:number)=>advance(w,prompt(w)!.s.line,prompt(w)!.token,n)
describe('放学之后：叙事与经营各有归属',()=>{
 it('同一节点四击可恢复；跨区不能继续；尾击不选择；独立确认后才修好',()=>{
 const g=start(0),w=g.w[0];expect(begin(w,0,'live')).toBe(true);const len=w.messages.length
 for(let i=0;i<4;i++)input(w);expect(w.stock).toBe(0);expect(w.messages).toHaveLength(len)
 const token=prompt(w)!.token;act(g,'area1',0);expect(advance(w,0,token)).toBe(false);act(g,'area0',0)
 const a=restore(JSON.stringify(g)).w[0];expect(prompt(a)!.s.done).toBe(4);input(a)
 expect(advance(a,0,token)).toBe(false);expect(prompt(a)!.beat.choices).toHaveLength(3);expect(a.stock).toBe(0)
 input(a,0);for(let i=0;i<3;i++)input(a);expect(a.facts).not.toContain('radio');expect(prompt(a)!.beat.button).toBe('按下开关')
 input(a);expect(a.facts).toContain('radio');expect(prompt(a)).toBeNull();expect(a.stock).toBe(0);expect(begin(a,0,'live')).toBe(false)
 })
 it('求助支必须本人查看私信；无奖另一支不暗中修电台',()=>{
 for(const pick of [1,2]){const g=start(0),w=g.w[0];begin(w,0);for(let i=0;i<5;i++)input(w);input(w,pick)
 expect(w.stock).toBe(0);expect(w.facts).not.toContain('radio');expect(answerClue(w)).toBe(false);w.contacts=true;w.student=0
 expect(answerClue(w)).toBe(pick===1);expect(answerClue(w)).toBe(false)
 expect(Boolean(offered(w,0,'desk','tune'))).toBe(pick===1)
 }})
 it('两个世界所有有故事地点都能消费有限故事；成本与亲密回应不是按键固有属性',()=>{
 const g=start(0)
 for(const b of [0,1]){visit(g,b,0);const w=g.w[b];w.facts.push('radio');w.lost=2
 for(const j of [0,1,3,4,5]){w.area=j;let guard=0;while(candidates(w,b).length){const id=candidates(w,b)[0].id;begin(w,b,id)
  while(prompt(w)){const p=prompt(w)!;input(w,p.beat.choices?0:undefined);expect(++guard).toBeLessThan(150)}expect(w.seen).toContain(id)}
 expect(begin(w,b)).toBe(false)}}
 expect(g.w.flatMap(w=>w.seen)).toHaveLength(tales.length)
 })
 it('未开始的线不积累，2/s 停放 30 秒只领取一次；世界互不消费',()=>{
 const g=start(0),[a,b]=g.w;a.stock=10;expect(quote(a,0)).toEqual({price:10,n:1});act(g,'buy0',0);expect(rate(a)).toBe(2)
 begin(a,0);input(a);park(g,1000);expect(g.line).toBeNull();expect(park(g,2000)).toBe(false);expect(a.stock).toBe(2)
 expect(estimate(a,31000)).toBe(60);expect(estimate(a,31000)).toBe(60);expect(estimate(b,31000)).toBe(0)
 act(g,'collect',31000);expect(a.stock).toBe(2);const data=restore(JSON.stringify(g));expect(data.line).toBeNull()
 expect(visit(data,0,31000)).toBe(60);expect(settle(data.w[0],31000)).toBe(0);expect(prompt(data.w[0])?.s.done).toBe(1)
 expect(visit(data,1,32000)).toBe(0);expect(visit(data,0,34000)).toBe(4);expect(data.w[1].stock).toBe(2)
 })
 it('可无剧情经营；双交付、全局联络簿、人物训练均一次；重开仅指定线',()=>{
 const g=start(0);for(const b of [0,1]){visit(g,b,0);for(let n=0;n<10;n++)act(g,'collect',0)
 for(const a of ['area1','post','post','join','shop','shop','train','train','unlock'])act(g,a,0)
 expect([g.w[b].stock,g.w[b].trained,g.w[b].coins]).toEqual([0,true,1])}
 expect(g.w.flatMap(w=>w.messages).filter(m=>m.kind==='summary')).toHaveLength(1)
 park(g,0);const other=JSON.stringify(g.w[0]);expect(restart(g,0,0)).toBe(false);expect(restart(g,1,0)).toBe(true)
 expect(g.line).toBeNull();expect(g.w[1].posted).toBe(false);expect(g.link).toBe(true);expect(JSON.stringify(g.w[0])).toBe(other)
 })
 it('设施有场所与条件：公共、生产、零产出、授予、一次性失物',()=>{
 const g=start(0),w=g.w[0];expect(spots(w,0).find(s=>s.id==='desk')?.production).toBe(1)
 expect(offered(w,0,'watch','park')).toBeUndefined();w.stock=12;act(g,'protocol',0);act(g,'protocol',0);expect(w.stock).toBe(0)
 act(g,'area1',0);expect(offered(w,0,'watch','park')?.source).toBe('远程联络协议');expect(offered(w,0,'desk','collect')).toBeUndefined()
 expect(spots(w,0).find(s=>s.id==='lost')?.production).toBeUndefined();act(g,'inspect',0);act(g,'returnFound',0);const len=w.messages.length
 act(g,'returnFound',0);expect(w.messages).toHaveLength(len)
 })
 it('旧日常不映射为新剧情，原资产与已读历史保留，零设备仍能起步',()=>{
 const g=start(0),w=g.w[0];w.stock=7;w.machines=[0,0,0];w.chats[0].messages.push({who:0,text:'旧的信',kind:''})
 const old=JSON.stringify(g);const a=restore(old,true);expect(a.w[0].stock).toBe(7);expect(a.w[0].chats[0].messages.at(-1)?.text).toBe('旧的信')
 expect(a.w[0].messages.at(-1)?.text).toContain('从开头读');expect(offered(a.w[0],0,'terminal','collect')).toBeDefined();expect(old).not.toContain('从开头读')
 })
})

it('旧委托与区域日常可以交替暂停；第五下只到选择，没有固定奖励',()=>{
 const g=start(0),w=g.w[0];begin(w,0);input(w);act(g,'take',0)
 for(let n=0;n<4;n++)act(g,'step',0)
 expect(prompt(w)!.s.done).toBe(1);expect(w.stock).toBe(0);act(g,'area1',0);act(g,'step',0);expect(w.step).toBe(4);act(g,'area0',0);act(g,'step',0)
 expect(w.step).toBe(5);expect(w.answer).toBe('');expect(w.stock).toBe(0);act(g,'later',0);act(g,'go',0);expect(w.area).toBe(0);expect(w.answer).toBe('later')
})
it('经济效果是指定结尾一次执行，过期输入、重读和再次打开不能领第二次',()=>{
 const g=start(0),w=g.w[0];w.area=1;begin(w,0,'stamp');input(w);input(w);const token=prompt(w)!.token;input(w)
 expect(w.stock).toBe(2);expect(advance(w,0,token)).toBe(false);expect(begin(w,0,'stamp')).toBe(false)
 const copy=restore(JSON.stringify(g));expect(copy.w[0].stock).toBe(2);expect(prompt(copy.w[0])).toBeNull()
})
