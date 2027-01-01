import {expect,it,afterEach,vi} from 'vitest'
import {start,act,restore,type World} from './engine'
import {freshRoam,draw} from './roaming'
import {playback,setPlayback,advanceRoamClick,playbackToken,playerChoices,episodes} from './roaming-play'
import {checkUnavailable,roll} from './roaming-events'
import {renderMessage,renderRoamingChoices} from './conversation-ui'

afterEach(()=>vi.unstubAllGlobals())
function ready(){
 const g=start(0),w=g.w[0];w.roam=freshRoam(1);act(g,'area2',0);setPlayback(w,'start')
 force(w,{site:'office'});return {g,w}
}
function force(w:World,d:NonNullable<Parameters<typeof playback>[3]>['directive']){
 expect(playback(w,playbackToken(w),undefined,{manual:true,directive:d})).toBe(true)
}
function click(w:World,option?:number,fail?:()=>void){return advanceRoamClick(w,playbackToken(w),option,fail)}
function until(w:World,test:()=>boolean,n=100){for(let i=0;i<n&&!test();i++)expect(click(w)).toBe(true);expect(test()).toBe(true)}
function choice(w:World,event:'directions'|'carry'){
 force(w,{leave:true})
 force(w,event==='directions'?{node:'meet',site:'plaza'}:{node:'rest',site:'shop'})
 // Directions is a normal local pool member. Carry is a normal shop member.
 force(w,{member:event});until(w,()=>w.roam.session?.cue?.phase==='choice')
}
const nextSeed=(rng:number)=>{const s={rng};draw(s);return s.rng}

it('ordinary checks use a real teacher card and only read a student when a better result is possible',()=>{
 const {w}=ready(),r=w.roam,s=r.session!
 s.companions=[0];r.teacherStats[3]=800;r.rng=1
 const spec=episodes.find.checks![1],action={id:'find',serial:7,beat:1,member:'search'}
 const solo=roll(r,action,'look',3,2,()=>{throw Error('学生不应该被读取')},spec)
 expect(solo).toMatchObject({outcome:'顺利',helper:null,assist:0,cards:[{id:'观察周围',actor:'teacher',source:{kind:'base'},rank:8}]})
 expect(r.rng).toBe(nextSeed(1))
 r.teacherStats[3]=0;r.rng=1
 const next={...action,serial:8,checks:undefined}
 const assisted=roll(r,next,'look',3,2,()=>[800,800,800,800,800,800],spec)
 expect(assisted.cards?.map(c=>c.actor)).toEqual(['teacher',0])
 expect(assisted.assist).toBe(3);expect(assisted.outcome).toBe('顺利');expect(assisted.total).toBe(1);expect(r.rng).toBe(nextSeed(1))
 s.companions=[];expect(roll(r,next,'look',3,2,()=>{throw Error()},spec)).toBe(assisted)
 expect(r.rng).toBe(nextSeed(1))
 s.companions=[0];r.rng=1
 const impossible=roll(r,{...action,serial:9,checks:undefined},'look',3,20,()=>[800,800,800,800,800,800],spec)
 expect(impossible.outcome).toBe('失手');expect(impossible.cards?.map(c=>c.actor)).toEqual(['teacher'])
})

it('actual body-card receipts use their own saved cues and history after cold reload',()=>{
 const {g,w}=ready();force(w,{member:'drawer'})
 until(w,()=>w.roam.session?.cue?.phase==='check')
 expect(w.roam.completed).toBe(0)
 const target=w.messages.find(m=>m.checkOpponent)!
 expect(target.checkOpponent).toMatchObject({mode:'normal',difficulty:2,dimension:3,rankComparison:true})
 expect(w.messages.some(m=>m.checkCard)).toBe(false)
 const targetHtml=renderMessage(target,w.messages.indexOf(target),w.messages,w,0);expect(targetHtml).toContain('encSpeech enemy');expect(targetHtml).toContain('data-grade="D"')
 until(w,()=>w.messages.some(m=>!!m.checkCard))
 const msg=w.messages.find(m=>m.checkCard)!
 expect(msg.checkCard).toMatchObject({id:'观察周围',actor:'teacher',source:{kind:'base'}})
 const html=renderMessage(msg,w.messages.indexOf(msg),w.messages,w,0)
 expect(html).toContain('encHangingCard');expect(html).toContain('辨认反光');expect(html).toContain('来源 基础能力')
 const seed=w.roam.rng,copy=restore(JSON.stringify(g)).w[0]
 expect(copy.roam.session!.cue).toEqual(w.roam.session!.cue)
 expect(copy.messages.find(m=>m.checkCard)?.checkCard).toEqual(msg.checkCard)
 expect(copy.messages.find(m=>m.checkOpponent)?.checkOpponent).toEqual(target.checkOpponent)
 const token=playbackToken(copy);expect(click(copy)).toBe(true);expect(advanceRoamClick(copy,token)).toBe(false)
 expect(copy.roam.rng).toBe(seed);expect(copy.roam.completed).toBe(0)
 until(copy,()=>copy.roam.completed===1)
 copy.roam.teacherStats[3]=800
 const historical=copy.messages.find(m=>m.checkCard)!
 expect(renderMessage(historical,copy.messages.indexOf(historical),copy.messages,copy,0)).toBe(html)
})

it('silver is revealed but locked without a real source; live change clears the selection and special needs no luck',()=>{
 const {w,g}=ready();choice(w,'directions')
 const r=w.roam,s=r.session!,seed=r.rng
 expect(playerChoices(w)).toHaveLength(3)
 expect(playerChoices(w)[2].disabledReason).toContain('引导话题')
 expect(renderRoamingChoices(playbackToken(w),playerChoices(w))).toContain('choiceLocked')
 expect(playerChoices(w)[0].disabledReason).toBeUndefined()
 s.companions=[2]
 expect(playerChoices(w)[2].disabledReason).toBeUndefined()
 expect(click(w)).toBe(true) // changing the available list clears the old selection
 expect(click(w,2)).toBe(true)
 s.companions=[];expect(click(w,2)).toBe(true)
 expect(s.cue?.selected).toBeUndefined();expect(r.completed).toBe(0);expect(r.rng).toBe(seed)
 s.companions=[2];expect(click(w)).toBe(true)
 for(let i=0;i<3;i++)expect(click(w,2)).toBe(true)
 expect(w.roam.completed).toBe(1);expect(w.roam.rng).toBe(seed)
 expect(w.roam.lastCheck).toMatchObject({mode:'silver',outcome:'顺利',cards:[{actor:2,id:'引导话题',source:{kind:'unique'}}]})
 const recovery=restore(JSON.stringify(g)).w[0]
 until(recovery,()=>!recovery.roam.session?.cue)
 expect(recovery.messages.filter(m=>m.checkCard)).toHaveLength(1)
 expect(recovery.messages.some(m=>m.text==='银弹 · 特殊解法')).toBe(true)
 expect(recovery.messages.some(m=>m.text.includes('复述每个地标'))).toBe(true)
})

it('two-card combination binds both actors, rolls once and does not duplicate effects on commit retry',()=>{
 const {g,w}=ready();choice(w,'carry')
 const s=w.roam.session!
 expect(playerChoices(w)[2].disabledReason).toContain('保护队友')
 s.companions=[1];expect(click(w)).toBe(true)
 expect(click(w,2)).toBe(true);expect(click(w,2)).toBe(true)
 const before=JSON.stringify([w.roam.rng,w.roam.completed,w.roam.teacherGrowth]),seed=w.roam.rng
 expect(click(w,2,()=>{throw Error('模拟未提交')})).toBe(false)
 expect(JSON.stringify([w.roam.rng,w.roam.completed,w.roam.teacherGrowth])).toBe(before)
 const token=playbackToken(w);expect(click(w,2)).toBe(true);expect(advanceRoamClick(w,token,2)).toBe(false)
 expect(w.roam.completed).toBe(1);expect(w.roam.rng).toBe(nextSeed(seed))
 expect(w.roam.lastCheck).toMatchObject({mode:'combo',cards:[{actor:'teacher',id:'挥击'},{actor:1,id:'保护队友'}]})
 const recovered=restore(JSON.stringify(g)).w[0]
 recovered.roam.session!.companions=[]
 until(recovered,()=>!recovered.roam.session?.cue)
 expect(recovered.messages.filter(m=>m.checkCard).map(m=>m.checkCard?.actor)).toEqual(['teacher',1])
 expect(recovered.roam.completed).toBe(1)
})

it('a learned/equipped source is real, not merely a name; context mismatch remains locked',()=>{
 const {w}=ready(),r=w.roam,s=r.session!
 s.companions=[0];const a={id:'directions',serial:8,beat:1,member:'directions'},plan=episodes.directions.options![2].check!
 vi.stubGlobal('localStorage',{getItem:(key:string)=>key.includes('training')?JSON.stringify({gear:[],taught:['引导话题']}):null})
 expect(checkUnavailable(r,a,plan)).toBeUndefined()
 expect(checkUnavailable(r,a,{...plan,context:{activity:['维修']}})).toContain('引导话题')
 expect(roll(r,a,'choice',5,3,undefined,plan).cards?.[0].source).toEqual({kind:'taught'})
 vi.stubGlobal('localStorage',{getItem:()=>null})
 expect(checkUnavailable(r,a,plan)).toContain('引导话题')
})

it('an eligible specialized skill can assist a basic repair; ordinary failed choices remain selectable',()=>{
 const {w}=ready(),r=w.roam,s=r.session!
 r.teacherStats[4]=0;r.rng=1;s.scene!.checkBonus=[4];s.companions=[1]
 const spec=episodes.repair.checks![1]
 const result=roll(r,{id:'repair',serial:999,beat:1,member:'repair'},'repair',4,2,()=>[800,800,800,800,800,800],spec)
 expect(result.cards?.map(c=>[c.actor,c.id,c.source.kind])).toEqual([['teacher','搜索物资','base'],[1,'深度调查','unique']])
 const v=ready().w;choice(v,'carry');v.roam.teacherStats[1]=0;v.roam.rng=1
 expect(playerChoices(v)[0].disabledReason).toBeUndefined()
 until(v,()=>v.roam.completed===1)
 expect(v.roam.lastCheck?.outcome).toBe('失手')
 expect(v.roam.lastCheck?.cards?.map(c=>c.actor)).toEqual(['teacher'])
 until(v,()=>!v.roam.session?.cue)
 expect(v.messages.some(m=>m.text.includes('箱子太沉'))).toBe(true)
})
