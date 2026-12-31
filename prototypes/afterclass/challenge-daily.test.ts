import {expect,it} from 'vitest'
import {start,act} from './engine'
import {freshRoam} from './roaming'
import {advanceRoamClick,playbackToken,playerChoices,setPlayback} from './roaming-play'
import {dailyPools} from './challenge-daily'
import {festivalCatalog,normalCatalog} from './roaming-catalog'

it('daily challenges: ordinary walks reach every type and still have room for short stories',()=>{
 const counts:Record<string,number>={},first:number[]=[]
 const wins=new Set<string>(),variants=new Set<string>()
 let total=0,repeat=0,echoes=0,walksWithEcho=0
 for(let seed=1;seed<=100;seed++){
  const g=start(0),w=g.w[0]
  act(g,'area2',0);w.roam=freshRoam(Math.imul(seed,2654435761));setPlayback(w,'start')
  let last='',firstAt=0
  for(let n=0;n<600&&w.roam.completed<12;n++){
   const r=w.roam,a=r.session!.action
   if(!advanceRoamClick(w,playbackToken(w),playerChoices(w).length?0:undefined))throw Error(r.session!.note)
   if(w.roam.completed===r.completed)continue
   if(a?.challenge){
    variants.add(a.challenge.bound.ref+'/'+a.challenge.bound.problem)
    if(a.challenge.end?.kind==='success')wins.add(a.id)
    counts[a.id]=(counts[a.id]??0)+1
    if(!firstAt)firstAt=w.roam.completed
    if(a.id===last)repeat++
   }
   last=a!.id
   total++
  }
  expect(w.roam.completed).toBe(12)
  const book=w.roam.memories!
  expect(book).toHaveLength(12)
  const returned=book.filter(m=>m.from)
  if(returned.length)walksWithEcho++
  echoes+=returned.length
  expect(new Set(returned.map(m=>m.visit)).size).toBe(returned.length)
  for(const m of returned)expect(book[m.from!-1].resolved).toBe(m.at)
  first.push(firstAt||13)
 }
 const challenges=Object.values(counts).reduce((a,b)=>a+b,0)
 const early=first.filter(n=>n<=3).length
 console.log('daily sample',{total,counts,echoes,walksWithEcho,wins:[...wins],variants:variants.size,early,median:first.sort((a,b)=>a-b)[49],repeat})
 expect(walksWithEcho).toBeGreaterThan(0)
 expect(early).toBeGreaterThanOrEqual(65)
 expect(challenges/total).toBeGreaterThan(.2)
 expect(challenges/total).toBeLessThan(.45)
 expect(Object.keys(counts)).toHaveLength(6)
 expect(wins.size).toBe(6)
 expect(variants.size).toBeGreaterThanOrEqual(14)
 for(const [pool,weights] of Object.entries(dailyPools)){
  const source=(pool==='festival'?festivalCatalog:normalCatalog).pools.get(pool)!
  for(const id of Object.keys(weights))expect(source.members.filter(m=>m.ref===id&&m.max===1)).toHaveLength(1)
 }
})
