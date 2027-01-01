import {it,expect} from 'vitest'
import {start,act,restore,places,presentStudents} from './engine'
import {districts} from './area-districts'
import {offered,spots} from './spots'
import {fixedCatalog,catalogFor} from './roaming-catalog'
import {begin,candidates} from './stories'
import {chatter,payout,passiveInput} from './passive'
it('three ordinary Areas are real destinations with own story, fixed passive stream and exactly one shared roaming reference',()=>{
 for(const line of [0,1])for(const d of districts){
  const g=start(0);g.line=line;const w=g.w[line],rng=w.roam.rng
  act(g,'area'+d.id,0);expect(w.area).toBe(d.id);expect(places[d.id]).toBe(d.name)
  expect(presentStudents(d.id)).toEqual([...d.students]);expect(spots(w,line).length).toBe(2)
  expect(offered(w,line,'district-gate','districtRoam')?.label).toContain(d.profile)
  expect(catalogFor(d.profile)?.p.stationary).toBeFalsy()
  expect(fixedCatalog(line,d.id)?.entries.size).toBe(2);expect(candidates(w,line).length).toBe(1)
  expect(begin(w,line)).toBe(true);expect(chatter(w,line)).toBe(false);w.sessions[d.id]=null
  expect(chatter(w,line)).toBe('line');const first=w.roam.session!.action!.id,firstBeat=w.roam.session!.action!.beat
  act(g,'area0',0);expect(w.roam.fixed?.[d.id].action?.id).toBe(first)
  act(g,'area'+d.id,0)
  const v=restore(JSON.stringify(g)).w[line];expect(v.roam.fixed?.[d.id].action?.beat).toBe(firstBeat)
  const before=v.stock;let paid=false
  for(let i=0;i<12&&!paid;i++)paid=chatter(v,line)==='paid'
  expect(paid).toBe(true);expect(v.stock-before).toBe(payout);expect(v.roam.completed).toBe(0)
  expect(v.roam.rng).toBe(rng);expect(v.roam.director).toBeUndefined()
 }
})
