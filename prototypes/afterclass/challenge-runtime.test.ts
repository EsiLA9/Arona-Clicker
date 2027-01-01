import {it,expect,vi,afterEach} from 'vitest'
import {bindChallenge,compileChallenges,type Challenge,type Preset} from './challenge'
import {devices,deviceCards,fix} from './challenge-sample'
import {resumeChallenge,startChallenge} from './challenge-runtime'
import {comparison,defaults,reactionIndex,selectTeam,type Rules} from './challenge-rules'
import {draw,enterRoam,freshRoam} from './roaming'
import {generate,endItem} from './roaming-belongings'

afterEach(()=>vi.unstubAllGlobals())
const onlySearch={'观察周围':{weight:0}}
function fixture(options:Partial<Rules>={},event:Partial<Challenge>={},cards:Preset[]=deviceCards,
  companions:number[]=[],speed=1){
  const r=freshRoam(87)
  enterRoam(r).companions=companions
  r.teacherStats.fill(400)
  const c={...fix,...event}
  const catalog=compileChallenges({test:{lines:[],challenge:c}},[{...devices[0],speed}],cards)
  const b=bindChallenge(catalog,'test',1,[],()=>.9)
  if(b.kind!=='bound')throw Error()
  return {r,catalog,b,run:startChallenge(catalog,b,r,options)}
}
function finish(run:ReturnType<typeof startChallenge>){
  const records=[]
  for(let i=0;i<100&&!run.state.end;i++)records.push(run.step())
  expect(run.state.end).toBeDefined()
  return records
}
it('1397: normalized budget, immutable roam, round queue and RNG survive JSON resume',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const {run,r,catalog,b}=fixture({}, {},deviceCards,[0,1])
  expect(run.state.remaining).toBe(24)
  expect(startChallenge(catalog,b,r,comparison).state.remaining).toBe(12)
  const before=structuredClone(r)
  run.step()
  const saved=JSON.parse(JSON.stringify(run.state))
  const restored=resumeChallenge(catalog,saved,r)
  expect(finish(restored)).toEqual(finish(run))
  expect(restored.state).toEqual(run.state)
  expect(saved.cursor).toBe(1)
  expect(r).toEqual(before)
})
it('1397: immediate block, one-sided wait and finite control loops',()=>{
  const cards={...onlySearch,'搜索物资':{weight:0},jam:{weight:0},dust:{weight:0}}
  const blocked=fixture({cards}).run
  expect(blocked.step()).toMatchObject({status:'blocked',end:{kind:'blocked'}})
  const idle=fixture({cards:{...cards,jam:{weight:1}}},{budget:2}).run
  expect(idle.step()?.status).toBe('standby')
  expect(idle.step()).toMatchObject({status:'executed',end:{kind:'timeout'}})
  const control=fixture({cards:onlySearch},{budget:4},deviceCards.map(x=>({...x,interrupt:true})),[],20).run
  expect(finish(control).map(x=>x?.status)).toEqual(['executed','skipped','executed','skipped'])
  expect(control.state.end?.kind).toBe('timeout')
})
it('1398: strict, adaptive and order-only speed modes and per-actor use limits',()=>{
  const play=(speed:Rules['speed'])=>fixture({speed,cards:{'观察周围':{weight:0}}},{},deviceCards,[],20).run
  expect(finish(play('strict'))[1]?.status).toBe('standby')
  expect(finish(play('adapt'))[1]?.status).toBe('executed')
  for(const speed of ['adapt','order'] as const){
    const run=fixture({speed,cards:{'搜索物资':{weight:0}}},{},deviceCards,[],20).run
    run.step()
    expect(run.step()).toMatchObject({move:{slow:speed==='adapt'}})
  }
  const limited=fixture({cards:{...onlySearch,'搜索物资':{limit:1}}}).run
  finish(limited)
  expect(limited.state.uses['p:teacher/搜索物资']).toBe(1)
})
it('1399: ordinary completion, defeat and final slot tie precedence',()=>{
  const run=fixture({cards:onlySearch},{budget:1}).run
  run.state.units.object.hp=1
  expect(run.step()).toMatchObject({after:{progress:0},end:{kind:'success'}})
  expect(run.step()).toBeUndefined()
  const defeat=fixture({},{budget:1},deviceCards,[],20).run
  defeat.state.units['p:teacher'].hp=1
  expect(defeat.step()).toMatchObject({end:{kind:'failure'}})
})
it('1400: local priority, exact card, word order, diagnostics and off switch',()=>{
  const {catalog,b}=fixture()
  catalog.entries.get('test')!.exits=[{card:'深度调查',result:'fixed',prefer:true}]
  const obj=catalog.objects.get(b.ref)!
  obj.exits=[{action:'检查',result:'fixed'},{action:'观察',result:'stop'},{card:'搜索物资',result:'stop'}]
  const index=reactionIndex(catalog,b,'all')
  expect(index.match('深度调查',['清洁'])?.origin).toBe('problem')
  expect(index.match('搜索物资',['检查'])?.exit.result).toBe('stop')
  expect(index.match('观察周围',['观察','检查'])?.exit.result).toBe('fixed')
  expect(index.match('深度调查',[])?.origin).toBe('event')
  expect(index.diagnostics.length).toBeGreaterThan(0)
  expect(reactionIndex(catalog,b,'off').match('深度调查',['清洁'])).toBeUndefined()
})
it('1401: shared and independent rolls; no wasted RNG; 100k single actor draws',()=>{
  const h=Array.from({length:10},(_,i)=>({weight:1,preferred:i===0}))
  const all={...defaults,probability:1}
  expect(selectTeam([h,h],all,()=>.9).filter(x=>x?.preferred)).toHaveLength(1)
  expect(selectTeam([h,h],{...all,recommendation:'actor'},()=>.9).filter(x=>x?.preferred)).toHaveLength(2)
  let calls=0
  selectTeam([h],{...all,probability:0},()=>++calls/10)
  selectTeam([[{weight:0,preferred:true},h[1]]],defaults,()=>++calls/10)
  expect(calls).toBe(2)
  const seed={rng:32}
  let hits=0
  for(let i=0;i<100000;i++)if(selectTeam([h],defaults,()=>draw(seed))[0]?.preferred)hits++
  console.info('recommended hits / 100000',hits)
  expect(Math.abs(hits/100000-.37)).toBeLessThan(.01)
})
it('1402: additive progress and immediate failure both follow actual execution',()=>{
  const options={cards:onlySearch,recommendation:'off' as const}
  const play=(exits:Challenge['exits'])=>fixture(options,{exits,budget:1}).run
  const ordinary=play([]),extra=play([{action:'检查',bonus:4}])
  ordinary.step();extra.step()
  expect(ordinary.state.units.object.hp-extra.state.units.object.hp).toBe(4)
  const fail=play([{action:'检查',result:'stop'}])
  expect(fail.step()).toMatchObject({after:{progress:40},end:{kind:'special',result:'stop'}})
})
it('1402: no substitute, no cost on cancelled or stale actions, one deferred consumption',()=>{
  for(const mode of ['lost','short','control','ok']){
    const {r,catalog,b}=fixture({},{budget:2},deviceCards.map(x=>({...x,interrupt:mode==='control'})),[],20)
    r.items=['a','b'].map(id=>generate(id,'仓库',0,['lens'],()=>0))
    const run=startChallenge(catalog,b,r,{probability:1,cards:{'深度调查':{consumeItem:true}}},
      {itemGrants:[{template:'lens',card:'深度调查'}]},'校园棒球')
    const user=run.state.units['p:teacher']
    user.sCost=5
    run.step()
    if(mode==='lost')endItem(r.items[0],'赠送')
    if(mode==='short')user.sCost=0
    const before=user.sCost,ok=mode==='ok'
    expect(run.step()).toMatchObject({status:ok?'executed':'skipped',move:{display:'破解配球',source:{id:'a'}}})
    expect(run.state.end?.result).toBe(ok?'clean':'stop')
    expect(run.state.consume).toEqual(ok?['a']:[])
    expect(run.step()).toBeUndefined()
    expect(user.sCost).toBe(before-(ok?4:0))
  }
})

it('1398: repeated card suppression, fast-only exception, and disabled reactions',()=>{
  const {run}=fixture({repeat:0,cards:onlySearch},{budget:4})
  expect(finish(run).map(x=>x?.status)).toEqual(['executed','executed','standby','executed'])
  const gated=fixture({cards:{...onlySearch,'搜索物资':{fastOnly:true}}},{budget:2},deviceCards,[],20)
  expect(finish(gated.run)[1]?.status).toBe('standby')
  const plain=fixture({cards:onlySearch,reactions:'off'},{budget:1,exits:[{action:'检查',result:'clean'}]})
  expect(plain.run.step()?.end?.kind).toBe('timeout')
})
it('1399: pure recovery cannot loop, defensive play times out, invalid data is rejected',()=>{
  const cards={...onlySearch,'搜索物资':{weight:0}}
  const heal=fixture({cards},{},deviceCards.map(x=>({...x,effect:'治疗量'}))).run
  expect(heal.step()?.status).toBe('blocked')
  const shield=fixture({cards},{budget:4},deviceCards.map(x=>({...x,effect:'护盾'}))).run
  finish(shield)
  expect(shield.state.end?.kind).toBe('timeout')
  expect(()=>fixture({repeat:-1})).toThrow()
  expect(()=>fixture({},{exits:[{action:'检查',bonus:-1}]})).toThrow()
})
it('1402: a real low stage keeps the original card identity; tie preserves party order',()=>{
  const {r,catalog}=fixture({}, {},deviceCards,[],20)
  const event=catalog.entries.get('test')!
  event.activity=['搬运']
  event.exits=[{card:'挥击',result:'clean'}]
  const b=bindChallenge(catalog,'test',2,[],()=>0)
  if(b.kind!=='bound')throw Error()
  const run=startChallenge(catalog,b,r,{cards:onlySearch})
  run.step()
  expect(run.step()).toMatchObject({move:{stage:'仓促反击',slow:true},end:{result:'clean'}})
  expect(fixture({},{},deviceCards,[],7).run.step()).toMatchObject({owner:'p:teacher'})
})

it('a scenario meter uses its weighted traits; an in-flight encounter keeps its original capacity and name',()=>{
 const {r,catalog,b}=fixture({}, {teamMeter:{name:'专注',weights:[0,0,0,1,3,0]}})
 r.teacherStats=[800,800,800,200,600,800]
 const run=startChallenge(catalog,b,r)
 // (200 + 3*600)/4 = 500 (A), rather than body 800 (SSS).
 expect(run.state.units['p:teacher']).toMatchObject({meter:'专注',hp:26,base:{maxHP:26}})
 expect(run.state.units.object.meter).toBe('故障程度')
 run.state.units['p:teacher'].hp=11
 const saved=JSON.parse(JSON.stringify(run.state))
 r.teacherStats[4]=800
 expect(resumeChallenge(catalog,saved,r).state.units['p:teacher']).toMatchObject({meter:'专注',hp:11,base:{maxHP:26}})
 expect(startChallenge(catalog,b,r).state.units['p:teacher'].base.maxHP).toBe(30)
 const old=fixture({}, {teamMeter:undefined})
 expect(old.run.state.units['p:teacher']).toMatchObject({meter:'精力',hp:23})
})
