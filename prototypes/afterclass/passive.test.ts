import {expect,it} from 'vitest'
import {start,restore} from './engine'
import {begin,tales} from './stories'
import {chatter,passiveInput,payout} from './passive'
import {renderStoryInput,renderMessage} from './conversation-ui'

it('区域独立续聊，蓄力存档恢复后仅在最后一次结算',()=>{
 const g=start(),w=g.w[0]
 expect(passiveInput(w,0).verb).toBe('点击')
 chatter(w,0)
 const id=w.roam.session!.action!.id
 expect(passiveInput(w,0).verb).not.toBe('点击')
 w.area=1
 chatter(w,0)
 w.area=0
 chatter(w,0);chatter(w,0)
 const {total}=passiveInput(w,0)
 for(let n=1;n<total;n++)expect(chatter(w,0)).toBe('charging')
 expect(w.stock).toBe(0)
 const v=restore(JSON.stringify(g)).w[0]
 expect(passiveInput(v,0).done).toBe(total-1)
 expect(chatter(v,0)).toBe('paid')
 expect(v.stock).toBe(payout)
 expect(chatter(v,0)).toBe('line')
 expect(v.stock).toBe(payout)
 expect(v.roam.session!.action!.id).not.toBe(id)
 expect(v.roam.fixed![1].action!.beat).toBe(1)
})
it('故事中不能插话，故事读完后仍能连点并保留委托',()=>{
 for(const [b,w] of start().w.entries()){
  expect(begin(w,b)).toBe(true)
  expect(chatter(w,b)).toBe(false)
  w.sessions[0]=null
  w.seen=tales.map(t=>t.id)
  let paid=0
  for(const area of [0,1]){
   w.area=area
   expect(renderStoryInput(w,b)).toContain('data-act="chatter"')
   for(let n=0;n<200;n++){
    const result=chatter(w,b)
    expect(result).toBeTruthy()
    if(result==='paid')paid++
   }
  }
  expect(w.stock).toBe(paid*payout)
  expect(w.messages.filter(m=>m.kind==='passive')).toHaveLength(90)
  expect(w.messages.some(m=>m.kind==='task')).toBe(true)
 }
})
it('连续发言切换情绪时保留表情头像',()=>{
 const w=start().w[0]
 for(const emotion of ['sweat','gloom','joy','love','question','tremble','bow'] as const){
  const m={who:0,kind:'passive',text:'老师',emotion}
  const html=renderMessage(m,1,[m,m],w,0)
  expect(html).toContain('data-mood="'+emotion+'"')
  expect(html).toContain('class="expression"')
 }
})

it('固定区域使用独立游标及随机序列，打开正式故事与通讯录不推进，不带入漫游同行',()=>{
 const g=start(7),w=g.w[0],rng=w.roam.rng
 expect(chatter(w,0)).toBe('line')
 const first=w.roam.session!.action!.id,beat=w.roam.session!.action!.beat
 expect(w.roam.session!.companions).toEqual([])
 w.contacts=true;expect(chatter(w,0)).toBe(false);w.contacts=false
 expect(begin(w,0)).toBe(true);expect(chatter(w,0)).toBe(false);w.sessions[0]=null
 expect(w.roam.session!.action!.beat).toBe(beat)
 expect(w.roam.rng).toBe(rng)
 const v=restore(JSON.stringify(g)).w[0];expect(v.roam.session!.action!.id).toBe(first)
 expect(chatter(v,0)).toBe('line');expect(v.roam.session!.action!.beat).toBe(beat+1)
 expect(v.roam.completed).toBe(0);expect(v.roam.rng).toBe(rng)
})

it('旧固定区域进度仅首次接入新执行器，重新打开不会补发库存',()=>{
 const g=start(0),w=g.w[0];w.chatter=[{id:'ink',next:3,done:2,collect:true}]
 const v=restore(JSON.stringify(g)).w[0]
 expect(passiveInput(v,0)).toEqual({verb:'擦掉墨迹',total:3,done:2,reward:3})
 expect(chatter(v,0)).toBe('paid');expect(v.stock).toBe(3)
 expect(v.chatter).toBeUndefined();expect(chatter(v,0)).toBe('line');expect(v.stock).toBe(3)
})
