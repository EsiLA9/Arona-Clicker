import {describe,it,expect} from 'vitest'
import {start,act,visit,settle,quote,rate} from './engine'
describe('Daylight demo',()=>{
 it('keeps each world and consumes idle windows once',()=>{
  const g=start(0),[a,b]=g.w
  a.stock=18;a.batch=0
  expect(quote(a,0)).toEqual({n:2,price:18})
  act(g,'buy0',0); expect(rate(a)).toBe(2)
  act(g,'take',0);act(g,'step',0);act(g,'step',0)
  visit(g,1,1000)
  b.stock=8;act(g,'buy0',1000)
  expect(visit(g,0,31000)).toBe(60)
  expect(a.stock).toBe(62)
  expect(settle(a,31000)).toBe(0)
  expect(a.step).toBe(2)
  act(g,'step',31000);expect(a.step).toBe(3)
  expect(visit(g,1,32000)).toBe(1)
  expect(b.stock).toBe(31)
  expect(b.step).toBe(-1)
 })
 it('allows free production and once-only actions',()=>{
  const g=start(0)
  for(const line of [1,0]){
   visit(g,line,0);const w=g.w[line]
   for(let n=0;n<8;n++)act(g,'tap',0)
   for(const a of ['area1','post','post','shop','shop','join','train','train'])act(g,a,0)
   expect([w.coins,w.trained,w.stock,w.item]).toEqual([1,true,2,false])
  }
  expect(g.w.flatMap(w=>w.messages).filter(m=>m.kind==='summary')).toHaveLength(1)
 })
 it('guards one choice and one production notice',()=>{
  const g=start(0),w=g.w[0]
  act(g,'take',0)
  for(let n=0;n<10;n++)act(g,'step',0)
  act(g,'later',0);act(g,'go',0)
  expect([w.answer,w.area,w.step]).toEqual(['later',0,5])
  w.stock=18;act(g,'buy0',0);act(g,'buy0',0)
  expect(w.messages.filter(m=>m.kind==='sample')).toHaveLength(1)
 })
})


it('settles only on the final beat of each local activity',()=>{
 const g=start(0)
 for(const l of [0,1]){
  visit(g,l,0)
  const w=g.w[l]
  for(const a of ['area0','area1']){
   act(g,a,0)
   const initial=w.stock
   for(let i=0;i<3;i++)act(g,'tap',0)
   expect(w.stock).toBe(initial)
   act(g,'tap',0)
   expect(w.stock).toBe(initial+10)
   expect(w.messages.at(-1)?.kind).toBe('notice')
  }
  expect(w.chats[0].unread).toBe(1)
 }
})
