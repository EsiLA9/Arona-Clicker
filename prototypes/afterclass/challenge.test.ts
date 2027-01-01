import {describe,it,expect} from 'vitest'
import {compile,ordinary} from './roaming-catalog'
import {selectStep,freshRoam,enterRoam,complete} from './roaming'
import {compileChallenges,bindChallenge,targetFor,presetFor} from './challenge'
import {devices,deviceCards,workshop,workshopCatalog} from './challenge-sample'
import {episodes} from './roaming-content'
import {interactionCatalog} from './roaming-challenge'

describe('1392 local event declarations',()=>{
  it('keeps ordinary entries and the original repair unchanged',()=>{
    expect([...interactionCatalog.entries.keys()].sort()).toEqual(['catchBalloon','meetCat','service','sortForms','stopCart','strangeBox','tuneRadio'])
    expect(episodes.repair.challenge).toBeUndefined()
    expect([...interactionCatalog.entries.values()].every(c=>!!c.teamMeter)).toBe(true)
    expect(workshopCatalog.entries.get('move')?.targets[0].problems).toBeUndefined()
  })
  it('reports the event and invalid local field at load time',()=>{
    const sample=structuredClone(workshop),c=sample.service.challenge!
    const load=()=>compileChallenges(sample,devices,deviceCards)
    c.budget=0;expect(load).toThrow('service/challenge/budget');c.budget=1
    const meter=c.teamMeter!;c.teamMeter={name:'专注',weights:[0,0,0,0,0,0]};expect(load).toThrow('service/challenge/teamMeter');c.teamMeter=meter
    const t=c.targets[0]
    t.ref='lost';expect(load).toThrow('service/challenge/targets/lost');t.ref='printer'
    t.weight=-1;expect(load).toThrow('service/challenge/targets/0/weight');t.weight=1
    const dust=t.problems![1]
    dust.delta=-35;expect(load).toThrow('printer/problems/dusty/delta');dust.delta=0
    dust.id='plain';expect(load).toThrow('printer/problems/plain');dust.id='dusty'
    c.results.pop();expect(load).toThrow('printer/problems/dusty/exits/0/result/clean')
    c.results.push(c.results[0]);expect(load).toThrow('service/challenge/results/fixed')
    expect(()=>compileChallenges(workshop,[{...devices[0],progress:0}],deviceCards)).toThrow('printer/progress')
    expect(()=>compileChallenges(workshop,devices,[])).toThrow('printer/cards/jam')
  })
})

it('1393: samples once before routing and reuses the site across entries',()=>{
  const p=structuredClone(ordinary)
  const hall=p.places[0]
  hall.name='仓库'
  delete p.sites[0].sizes // Isolate the existing modifier contract. Size has its own tests.
  hall.modifiers=[{weight:0},{weight:1,prefix:'昏暗的',tags:['暗','室内'],pool:'sky'}]
  const c=compile(p),r=freshRoam(9),s=enterRoam(r)
  expect(selectStep(r,c,{site:'office'})).toBe('到达昏暗的仓库')
  const scene=s.scene!
  expect(scene.tags).toEqual(['室内','办公','暗'])
  expect(scene.stack[0].pool).toBe('sky')
  for(let i=0;i<2;i++){
    selectStep(r,c,{member:'cloud'})
    expect(complete(r,s.action!.serial)).toBe(true)
    expect(s.scene).toBe(scene)
  }
  expect(s.anchor).toBe(2)
  hall.modifiers[0].weight=NaN
  expect(()=>compile(p)).toThrow('hall')
})
it('1393: absent modifiers add no RNG draw',()=>{
  const r=freshRoam(57);enterRoam(r)
  const p=structuredClone(ordinary);delete p.sites[0].sizes
  selectStep(r,compile(p),{node:'walk',site:'office'})
  expect(r.rng).toBe(57)
})
it('1394: one problem per binding, no shared mutable snapshots or background leakage',()=>{
  const base=bindChallenge(workshopCatalog,'service',1,['运动'],()=>0)
  const dusty=bindChallenge(workshopCatalog,'service',2,['运动'],()=>0.9)
  expect(base).toMatchObject({name:'打印机',cards:['jam'],progress:35,tags:['机械']})
  expect(dusty).toMatchObject({name:'积灰的打印机',cards:['jam','dust'],progress:40,tags:['机械','积灰']})
  expect(JSON.parse(JSON.stringify(dusty))).toEqual(dusty)
  expect(workshopCatalog.objects.get('printer')?.cards).toEqual(['jam'])
})
it('1394: filtered targets return immediately, existing students are references only',()=>{
  const local=structuredClone(workshop)
  local.move.challenge!.targets[0].background=['室内']
  const c=compileChallenges(local,[{...devices[0],student:1}],deviceCards)
  const noDraw=()=>{throw Error('unexpected random draw')}
  expect(bindChallenge(c,'move',3,[],noDraw).kind).toBe('not-found')
  expect(bindChallenge(c,'move',4,['室内'],noDraw,()=>false).kind).toBe('not-found')
  expect(bindChallenge(c,'move',5,['室内'],()=>0)).toMatchObject({student:1,serial:5})
})
it('one-off targets and their cards are available only inside their own challenge',()=>{
 const c=interactionCatalog
 expect(c.objects.has('radio')).toBe(false);expect(c.presets.has('drift')).toBe(false)
 expect(targetFor(c,'tuneRadio','radio')?.name).toBe('旧收音机')
 expect(targetFor(c,'meetCat','radio')).toBeUndefined()
 expect(presetFor(c,'tuneRadio','drift')?.label).toBe('频率漂移')
 expect(presetFor(c,'meetCat','drift')).toBeUndefined()
 const bound=bindChallenge(c,'tuneRadio',1,[],()=>.99)
 expect(bound.kind).toBe('bound');if(bound.kind==='bound')expect(bound.cards).toContain('drift')
})
