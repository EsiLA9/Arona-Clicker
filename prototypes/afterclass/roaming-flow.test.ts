import {expect,it} from 'vitest'
import {start,act,restore,type World} from './engine'
import {advanceRoamClick,playbackToken,playback,setPlayback,profileRequest,episodes,playerChoices} from './roaming-play'
import {freshRoam,sceneEnergy} from './roaming'
import {generate} from './roaming-belongings'
import {bind} from './roaming-events'
import {walkBackdrop} from './roaming-stage'
const press=(w:World,pick?:number)=>advanceRoamClick(w,playbackToken(w),pick)
function ready(seed=3){const g=start(0),w=g.w[0];act(g,'area2',0);w.roam=freshRoam(seed);setPlayback(w,'start');return {g,w}}
function force(w:World,d:NonNullable<Parameters<typeof playback>[3]>['directive']){expect(playback(w,playbackToken(w),undefined,{manual:true,directive:d})).toBe(true)}
function until(w:World,stop:()=>boolean,max=240){for(let j=0;j<max&&!stop();j++)expect(press(w)).toBe(true);expect(stop()).toBe(true)}
function mirror(g:ReturnType<typeof start>,w:World,pick?:number){
 const saved=restore(JSON.stringify(g)).w[0],token=playbackToken(w)
 expect(press(w,pick)).toBe(true);expect(press(saved,pick)).toBe(true)
 expect(saved.roam).toEqual(w.roam);expect(saved.messages).toEqual(w.messages);expect(saved.coins).toBe(w.coins)
 expect(advanceRoamClick(w,token,pick)).toBe(false)
}
it('1410/1413: each valid input has one stable phase; travel, arrival, discovery and body survive cold restore',()=>{
 const {g,w}=ready(),seen=new Set<string>(),rows=new Set<number>();let prior=0
 for(let j=0;j<240&&w.roam.completed<3;j++){
  mirror(g,w)
  const c=w.roam.session?.cue
  if(c){seen.add(c.phase);expect(c.line).toBeGreaterThanOrEqual(prior);prior=c.line;rows.add(c.line)}
 }
 expect(w.roam.completed).toBe(3)
 expect([...seen]).toEqual(expect.arrayContaining(['travel','arrival','discover','body']))
 expect(rows.size).toBeGreaterThan(4)
 expect(w.messages.filter(m=>m.kind==='roamDiscover')).toHaveLength(3)
})
it('1411: changing only display click count leaves RNG, actual cost, item and rewards equal',()=>{
 function run(taps:number){
  const {w}=ready();force(w,{site:'office'});force(w,{member:'clock'})
  const old=episodes.clock.nodes;episodes.clock.nodes={0:{taps},1:{taps}}
  let count=0
  try{while(w.roam.session!.action||w.roam.session!.cue){expect(press(w)).toBe(true);expect(++count).toBeLessThan(60)}}finally{episodes.clock.nodes=old}
  const r=w.roam
  return {count,outcome:{rng:r.rng,completed:r.completed,coins:w.coins,items:r.items,stats:r.teacherStats,growth:r.teacherGrowth,memories:r.memories,scene:r.session!.scene}}
 }
 const short=run(2),long=run(8);expect(long.count-short.count).toBe(12);expect(long.outcome).toEqual(short.outcome)
})
it('1414: selection can change with no effect before fill; restore, mandatory choice, changing candidates and stale inputs',()=>{
 const {g,w}=ready();force(w,{site:'bench'});w.roam.session!.scene!.tags.push('人群')
 const s=w.roam.session!,r=w.roam;s.action={id:'greet',serial:++r.sequence,beat:0,member:'visitor'};bind(r,s.action)
 until(w,()=>playerChoices(w).length>0)
 const rng=r.rng,first=s.action.student!
 mirror(g,w);expect(s.cue).toMatchObject({selected:0,done:1});expect(s.companions).toEqual([])
 mirror(g,w,1);expect(s.cue).toMatchObject({selected:1,done:1});expect(r.rng).toBe(rng)
 mirror(g,w,0);expect(s.cue).toMatchObject({selected:0,done:1})
 // Team membership changes but the greeted student is still present. Old index zero now means a different action.
 s.companions=[0,1,2].filter(n=>n!==first);mirror(g,w)
 expect(s.cue).toMatchObject({done:0,selected:undefined});expect(playerChoices(w)).toMatchObject([{label:'一起走一段',disabledReason:'同行学生已满员（2 / 2）'},{label:'聊两句就好'}])
 expect(press(w)).toBe(false);expect(r.rng).toBe(rng)
 mirror(g,w,0);until(w,()=>w.roam.completed===1);expect(w.roam.session!.companions).toHaveLength(2)
 expect(w.messages.find(m=>m.choiceReceipt)?.choiceReceipt).toMatchObject({labels:['一起走一段','聊两句就好'],selected:1,disabledReasons:['同行学生已满员（2 / 2）','']})
 const other=ready();force(other.w,{site:'office'});other.w.roam.session!.action={id:'carry',serial:++other.w.roam.sequence,beat:0,member:'carry'}
 episodes.carry.explicitChoice=true
 try{until(other.w,()=>playerChoices(other.w).length>0);expect(press(other.w)).toBe(false);mirror(other.g,other.w,1);expect(other.w.roam.session?.cue?.selected).toBe(1)}finally{delete episodes.carry.explicitChoice}
})
it('1415/1416: prepared challenge survives reload without consuming; receipt failure/retry, exhaustion settles once and an eligible follow-up remains pending',()=>{
 const {g,w}=ready();force(w,{site:'office'});const r=w.roam,s=r.session!
 r.items=['a','b'].map(id=>generate(id,'办公室',0,['cloth'],()=>0));r.rng=3
 r.completed=1;r.history=['service'];r.memories=[{at:1,visit:s.scene!.serial-1,site:'office',place:'办公室',title:'打印机',result:'以前修好过',items:[],thread:'service'}]
 force(w,{member:'service'});const c=s.action!.challenge!;c.rules.probability=1;c.units['p:teacher'].sCost=5;s.scene!.energy=1;r.teacherGrowth[4]=5
 until(w,()=>['play','enemy','special'].includes(s.cue?.phase??''))
 const hp=c.units.object.hp,energy=s.action!.challenge!.units['p:teacher'].hp
 expect(s.action!.challenge!.units.object.hp).toBe(hp);expect(r.items[0].state).toBe('携带')
 expect(w.messages.at(-1)?.interaction).toMatchObject({preparing:true})
 mirror(g,w);expect(s.action!.challenge!.units['p:teacher'].hp).toBe(energy)
 until(w,()=>s.action!.challenge!.end?.kind==='special')
 expect(r.items.map(x=>x.state)).toEqual(['携带','携带']);expect(s.action!.challenge!.consume).toEqual(['a'])
 until(w,()=>s.cue?.done===s.cue!.total-1)
 const token=playbackToken(w),economy=JSON.stringify([r.items,r.teacherGrowth,r.teacherStats,r.completed,w.coins,r.memories])
 expect(advanceRoamClick(w,token,undefined,()=>{throw Error('reject receipt')})).toBe(false)
 expect(JSON.stringify([r.items,r.teacherGrowth,r.teacherStats,r.completed,w.coins,r.memories])).toBe(economy)
 mirror(g,w);expect(w.roam.completed).toBe(2);expect(w.roam.items.map(x=>x.state)).toEqual(['使用','携带'])
 const final=JSON.stringify([w.roam.items,w.roam.teacherStats,w.roam.teacherGrowth,w.roam.completed,w.coins,w.roam.memories,w.roam.rng])
 expect(w.roam.session!.leaving).toBe(true)
 while(w.roam.session!.scene){mirror(g,w);expect(JSON.stringify([w.roam.items,w.roam.teacherStats,w.roam.teacherGrowth,w.roam.completed,w.coins,w.roam.memories,w.roam.rng])).toBe(final)}
 expect(w.messages.filter(m=>m.kind==='roamEcho')).toHaveLength(0);expect(w.roam.memories![0].resolved).toBeUndefined()
 expect(w.messages.find(m=>m.text.includes('已用完'))).toBeDefined()
 expect(w.messages.at(-1)?.kind).toBe('roamTravel')
})
it('1410/1418: legacy partial body is not charged twice; scenery is a pure projection and committed receipts survive activity change',()=>{
 const {g,w}=ready();force(w,{site:'office'});force(w,{member:'clock'});playback(w,playbackToken(w),undefined,{manual:true})
 const s=w.roam.session!;s.action!.nodeTaps=2;s.scene!.energy=6
 const copy=restore(JSON.stringify(g)).w[0]
 until(copy,()=>copy.roam.session!.action!.beat===2);expect(sceneEnergy(copy.roam.session!.scene!).left).toBe(6)
 const before=JSON.stringify(copy.roam);expect(walkBackdrop(copy)).toContain('data-place="office"');expect(JSON.stringify(copy.roam)).toBe(before)
 const {w:festival}=ready();profileRequest(festival,'灯市',true);force(festival,{node:'meet',site:'booth'})
 expect(walkBackdrop(festival)).toContain('data-air="lights"')
 force(festival,{member:'marketGift'});until(festival,()=>festival.roam.completed===1)
 const receipts=structuredClone(festival.roam.session!.receipts),head=structuredClone(festival.roam.session!.cue)
 profileRequest(festival,'放课',false);expect(festival.roam.session!.receipts).toEqual(receipts);expect(festival.roam.session!.cue).toEqual(head)
 until(festival,()=>festival.roam.session!.profile==='放课')
 expect(festival.roam.completed).toBe(1);expect(festival.roam.items).toHaveLength(1)
})
