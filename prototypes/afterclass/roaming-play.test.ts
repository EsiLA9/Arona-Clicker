import {it,expect} from 'vitest'
import {start,act,restore} from './engine'
import {playback,advanceRoamClick,choices,playbackToken,setPlayback,nodePace,episodes,roamProgress,playerChoices} from './roaming-play'
import {enterRoam,selectStep,complete,viewpoint,sceneEnergy,creditGrowth} from './roaming'
import {compile,ordinary,normalCatalog,festivalCatalog,roamingCatalogs} from './roaming-catalog'
import {companionPanel,roamClickView,renderRoamClick} from './roaming-ui'
import {roll,bind,targets,studentAssists} from './roaming-events'
function ready(){const g=start(0),w=g.w[0];act(g,'area2',0);setPlayback(w,'start');return {g,w}}
function drain(w:ReturnType<typeof ready>['w']){
 for(let i=0;i<32&&w.roam.session?.cue;i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 expect(w.roam.session?.cue).toBeUndefined()
}
it('一个场所可以经历多次；子池完成仅退一层，选择成员不会扫描全库',()=>{
 const {w}=ready(),r=w.roam,s=r.session!;selectStep(r,normalCatalog,{site:'office'});const scene=s.scene!
 selectStep(r,normalCatalog,{member:'drawer'});expect(s.action?.id).toBe('find');expect(scene.stack.length).toBe(2)
 complete(r,s.action!.serial);selectStep(r,normalCatalog,{member:'clock'});expect(scene.stack.length).toBe(1);expect(s.scene).toBe(scene)
 complete(r,s.action!.serial);expect(selectStep(r)).toBe('开始经历');expect(s.scene).toBe(scene)
})
it('场所重抽及活动强制仍受当前条件和局部关系限制；同一个 park 有两个现场',()=>{
 const {w}=ready(),r=w.roam,s=enterRoam(r);selectStep(r,normalCatalog,{site:'bench'})
 expect(s.scene?.name).toBe('公园长椅');selectStep(r,normalCatalog,{reroll:true,site:'office',excludeSites:['office']});expect(s.scene?.name).toBe('公园长椅')
 selectStep(r,normalCatalog,{leave:true});selectStep(r,normalCatalog,{node:'meet',site:'plaza'});expect(s.scene?.place).toBe('park');expect(s.scene?.tags).toContain('人群')
 const bad=structuredClone(ordinary);bad.sites.forEach(x=>{x.requires='future'});selectStep(r,normalCatalog,{leave:true});expect(selectStep(r,compile(bad))).toContain('没有')
 expect(normalCatalog.sites.get('bench')?.pool).toBe('sky')
})
it('常规拾取不提问；真正分歧不自动代选；过期令牌不能提交',()=>{
 const {w,g}=ready(),step=(n?:number)=>playback(w,playbackToken(w),n,{manual:true})
 playback(w,playbackToken(w),undefined,{directive:{site:'office'}});playback(w,playbackToken(w),undefined,{directive:{member:'drawer'}})
 const t=playbackToken(w);expect(step()).toBe(true);expect(playback(w,t)).toBe(false);step()
 expect(choices(w)).toHaveLength(0);expect(w.roam.completed).toBe(0)
 const now=playbackToken(w);playback(w,now,undefined,{checkCommit:()=>{throw Error('存储演练')}})
 expect(w.roam.completed).toBe(0);expect(w.roam.items).toHaveLength(0);expect(w.roam.session?.paused).toBe(true);expect(playback(w,now)).toBe(false)
 expect(step()).toBe(true);expect(w.roam.completed).toBe(1);expect(playback(w,now)).toBe(false)
 playback(w,playbackToken(w),undefined,{manual:true,directive:{leave:true}})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{node:'meet',site:'plaza'}})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'visitor'}});step();step()
 expect(choices(w)).toHaveLength(2);expect(step()).toBe(false)
 const saved=restore(JSON.stringify(g)).w[0];expect(choices(saved)).toEqual(choices(w));expect(step(0)).toBe(true)
})
it('看其他学生或未使用配置不消耗随机，恢复缺配置只停漫游',()=>{
 const {w}=ready(),seed=w.roam.rng;w.contacts=true;expect(playback(w,playbackToken(w))).toBe(false);w.contacts=false;w.roam.session!.profile='缺少的作者配置'
 playback(w,playbackToken(w));expect(w.roam.session?.paused).toBe(true);expect(w.roam.rng).toBe(seed)
})

it('普通拾取逐节点结算，无额外选择，刷新保留进度',()=>{
 const {w,g}=ready(),click=()=>advanceRoamClick(w,playbackToken(w))
 expect(w.roam.session?.auto).toBe(false)
 expect(playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})).toBe(true);expect(w.roam.lines).toBe(1)
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'drawer'}})
 const token=playbackToken(w);expect(click()).toBe(true);expect(w.roam.lines).toBe(2)
 expect(advanceRoamClick(w,token)).toBe(false)
 const total=episodes.find.lines.reduce((n,_,j)=>n+nodePace('find',j).total,0);for(let i=0;i<total;i++){expect(w.roam.completed).toBe(0);expect(click()).toBe(true)}expect(choices(w)).toHaveLength(0);expect(w.roam.completed).toBe(0);expect(w.roam.session?.cue?.phase).toBe('check');for(let i=0;i<12&&w.roam.session?.cue?.phase==='check';i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true);expect(w.roam.session?.cue?.phase).toBe('pickup');drain(w);expect(w.roam.completed).toBe(1)
 expect(restore(JSON.stringify(g)).w[0].roam).toEqual(w.roam)
})
it('老师六维参与实际判定，结算才增长；失败不兑现，重载不重复增长',()=>{
 const {g,w}=ready();w.roam.teacherStats[3]=399;w.roam.teacherGrowth[3]=3
 const step=(option?:number)=>playback(w,playbackToken(w),option,{manual:true})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'drawer'}})
 step();step();expect(w.roam.teacherStats[3]).toBe(399)
 expect(w.roam.session!.action!.checks!.look.raw).toBe(399)
 w.roam.session!.action!.checks!.look.outcome='顺利'
 const token=playbackToken(w)
 expect(playback(w,token,undefined,{manual:true,checkCommit:()=>{throw Error('未提交')}})).toBe(false)
 expect(w.roam.teacherStats[3]).toBe(399);expect(w.roam.teacherGrowth[3]).toBe(3);expect(w.messages.some(m=>m.kind==='roamReward')).toBe(false)
 expect(step()).toBe(true);expect(w.roam.teacherStats[3]).toBe(400);expect(w.roam.teacherGrowth[3]).toBe(0)
 expect(w.messages.at(-1)).toMatchObject({text:'感知 +1',kind:'roamReward',roamStat:3,roamGrowth:{stat:3,before:3,after:0,amount:3,points:1}})
 expect(w.messages.at(-1)?.roamGrowth).toEqual({stat:3,before:3,after:0,amount:3,points:1,valueBefore:399})
 expect(playback(w,token,undefined,{manual:true})).toBe(false)
 const back=restore(JSON.stringify(g)).w[0];expect(back.roam.teacherStats[3]).toBe(400)
 const check=roll(back.roam,{id:'find',member:'search',serial:777,beat:0},'next',3,2,undefined,episodes.find.checks![1]);expect(check.raw).toBe(400);expect(check.rank).toBe(4)
 expect(companionPanel(back)).toContain('400');expect(companionPanel(back)).toContain('data-grade="B"')
 expect(g.w[1].roam.teacherStats).toEqual(viewpoint.stats)
 const old=JSON.parse(JSON.stringify(g));delete old.w[0].roam.teacherStats
 expect(restore(JSON.stringify(old)).w[0].roam.teacherStats).toEqual(viewpoint.stats)
})

it('Click 与选择共用提交路径；默认邀请、满员正常打招呼、手选不邀请均守容量及令牌',()=>{
 const {w}=ready(),r=w.roam
 const setGreet=()=>{const r=w.roam,s=r.session!;s.action={id:'greet',serial:++r.sequence,beat:2,member:'visitor'};bind(r,s.action)}
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'bench'}})
 // The plaza pool actually has visitors; isolated scene setup uses the real binding service.
 r.session!.scene!.tags.push('人群')
 setGreet();let t=playbackToken(w);expect(choices(w)).toHaveLength(2);const n=w.roam.session!.action!.student!
 expect(advanceRoamClick(w,t)).toBe(true);expect(w.roam.session!.companions).toEqual([]);expect(advanceRoamClick(w,t,1)).toBe(false)
 drain(w);expect(w.roam.session!.companions).toEqual([n])
 setGreet();expect(advanceRoamClick(w,playbackToken(w),1)).toBe(true);drain(w);expect(w.roam.session!.companions).toHaveLength(1)
 setGreet();expect(advanceRoamClick(w,playbackToken(w))).toBe(true);drain(w);expect(w.roam.session!.companions).toHaveLength(2)
 setGreet();expect(choices(w)).toHaveLength(1);expect(advanceRoamClick(w,playbackToken(w))).toBe(true);drain(w);expect(w.roam.session!.companions).toHaveLength(2)
})
it('默认尝试争取成功，但实际属性决定结局；手选普通路径不提前抽随机',()=>{
 const run=(raw:number,opt?:number)=>{
  const {w}=ready();playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
  const r=w.roam,s=r.session!;r.teacherStats[1]=raw;s.action={id:'carry',serial:++r.sequence,member:'carry',beat:1}
  const rng=r.rng,t=playbackToken(w);expect(advanceRoamClick(w,t,opt)).toBe(true);expect(advanceRoamClick(w,t)).toBe(false)
  expect(w.roam.rng).toBe(rng);drain(w)
  return {w,rng}
 }
 const fail=run(0).w,good=run(900).w,ordinary=run(0,1)
 expect(fail.roam.lastCheck?.outcome).toBe('失手');expect(good.roam.lastCheck?.outcome).toBe('顺利')
 expect(fail.messages.some(m=>m.text.includes('箱子太沉'))).toBe(true);expect(good.messages.some(m=>m.text.includes('一口气搬完'))).toBe(true)
 expect(fail.roam.teacherStats[1]).toBe(0);expect(good.roam.teacherStats[1]).toBe(900);expect(fail.roam.teacherGrowth[1]).toBe(1);expect(good.roam.teacherGrowth[1]).toBe(4)
 expect(ordinary.w.roam.rng).toBe(ordinary.rng);expect(ordinary.w.roam.lastCheck).toBeUndefined()
})
it('全程只用 Click 可自然推进，跨多个场所、真实默认邀约和判定',()=>{
 const {w}=ready();let sawJoin=false,sawCheck=false;const sites=new Set()
 for(let i=0;i<1800;i++){
  const before=playbackToken(w);expect(advanceRoamClick(w,before)).toBe(true)
  expect(playbackToken(w)).not.toBe(before)
  if(w.roam.session?.scene)sites.add(w.roam.session.scene.serial)
  sawJoin ||= !!w.roam.session?.companions.length;sawCheck ||= !!w.roam.lastCheck
 }
 expect(w.roam.completed).toBeGreaterThan(30);expect(sites.size).toBeGreaterThan(5);expect(sawJoin&&sawCheck).toBe(true)
})

it('每个 StoryNode 拥有 4–8 Click，显示内容后填满当前节点，推进后归零、独立记忆',()=>{
 for(const [id,e] of Object.entries(episodes).filter(([,e])=>!e.stationary))for(let j=0;j<e.lines.length;j++){
  expect(nodePace(id,j).total).toBeGreaterThanOrEqual(4);expect(nodePace(id,j).total).toBeLessThanOrEqual(8)
 }
 expect(nodePace('repair',1).total).toBe(8);expect(nodePace('clock',0).total).toBe(4)
 expect(nodePace('repair',0).total).not.toBe(nodePace('repair',1).total)
 const {g,w}=ready()
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'drawer'}})
 expect(advanceRoamClick(w,playbackToken(w))).toBe(true);expect(roamProgress(w)?.node).toBe(0);expect(roamProgress(w)?.done).toBe(0)
 for(let j=0;j<episodes.find.lines.length;j++){
  const n=nodePace('find',j).total
  for(let i=1;i<n;i++){
   const t=playbackToken(w);expect(advanceRoamClick(w,t)).toBe(true);expect(advanceRoamClick(w,t)).toBe(false)
   expect(roamProgress(w)?.done).toBe(i);expect(w.roam.completed).toBe(0)
   expect(restore(JSON.stringify(g)).w[0].roam).toEqual(w.roam)
  }
  expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
  if(j===0){expect(roamProgress(w)?.node).toBe(1);expect(roamProgress(w)?.done).toBe(0)}
 }
 expect(w.roam.session?.cue?.phase).toBe('check');for(let i=0;i<12&&w.roam.session?.cue?.phase==='check';i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true);expect(w.roam.session?.cue?.phase).toBe('pickup');drain(w)
 expect(w.roam.completed).toBe(1);expect(roamProgress(w)).toBeNull()
 playback(w,playbackToken(w),undefined,{manual:true,directive:{leave:true}});playback(w,playbackToken(w),undefined,{manual:true,directive:{node:'meet',site:'plaza'}})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'visitor'}})
 expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 for(let j=0;j<episodes.greet.lines.length;j++)for(let i=0;i<nodePace('greet',j).total;i++){
  expect(playerChoices(w)).toHaveLength(0);expect(advanceRoamClick(w,playbackToken(w),0)).toBe(false);expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 }
 expect(playerChoices(w)).toHaveLength(2);expect(advanceRoamClick(w,playbackToken(w),0)).toBe(true);drain(w);expect(w.roam.session!.companions).toHaveLength(1)
})
it('普通及灯市候选池都有真实节奏和内容，长停留到事件上限或精力耗尽',()=>{
 for(const cat of [normalCatalog,festivalCatalog]){
  for(const id of cat.entries.keys())expect(episodes[id]).toBeDefined()
  for(const pool of cat.pools.values())if(pool.id!=='little'){expect(pool.limit).toBeGreaterThanOrEqual(pool.id==='road'?4:6);expect(pool.members.length).toBeGreaterThanOrEqual(6)}
 }
 const authored=new Set([...roamingCatalogs,festivalCatalog].flatMap(c=>[...c.entries.keys()]))
 for(const [id,e] of Object.entries(episodes).filter(([,e])=>!e.stationary))expect(authored.has(id)||id.startsWith('later-')||['miracleVisitor','keyDoor','keyClue','keyReturn'].includes(id),id).toBe(true)
 const {w}=ready()
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
 const scene=w.roam.session!.scene!.serial,limit=w.roam.session!.scene!.limit!
 let count=0
 while(w.roam.completed<limit&&count<800&&w.roam.session!.scene){
  const before=w.roam.session!.scene!,completed=w.roam.completed,leaving=w.roam.session!.leaving
  expect(before.serial).toBe(scene)
  expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
  if(!w.roam.session!.scene){
   if(sceneEnergy(before).left>0)expect(leaving).toBe(true)
   expect(w.roam.completed).toBe(completed)
  }
  count++
 }
 expect(count).toBeGreaterThanOrEqual(4*limit)
 if(w.roam.session!.scene){
  expect(w.roam.completed).toBe(limit)
  drain(w)
  expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 }
 expect(w.roam.session!.scene).toBeNull()
})

it('每个叙事节点都有具体行为文案，单次行为进度和现场精力独立',()=>{
 for(const [id,e] of Object.entries(episodes).filter(([,e])=>!e.stationary))for(let j=0;j<e.lines.length;j++){
  const p=nodePace(id,j);expect(p.verb).not.toBe(p.behavior);expect(p.verb).not.toBe('Click');expect(p.verb.length,id+'/'+j+' '+p.verb).toBeGreaterThan(2)
 }
 const {g,w}=ready()
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
 const scene=w.roam.session!.scene!,capacity=sceneEnergy(scene).max
 expect(sceneEnergy(scene).left).toBe(capacity)
 expect(roamClickView(w).tone).toBe('office')
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'drawer'}})
 expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 const token=playbackToken(w),p=roamProgress(w)!
 expect(renderRoamClick(w)).toContain(p.verb)
 expect(advanceRoamClick(w,token)).toBe(true)
 expect(advanceRoamClick(w,token)).toBe(false)
 expect(roamProgress(w)?.done).toBe(1)
 expect(sceneEnergy(scene).left).toBe(capacity)
 expect(restore(JSON.stringify(g)).w[0].roam.session?.scene?.energy).toBe(capacity)
 // An exhausted visit finishes its committed encounter, then cannot draw another.
 scene.energy=1
 for(let i=1;i<p.total;i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 expect(sceneEnergy(scene).left).toBe(0)
 expect(w.roam.session!.action).not.toBeNull()
 for(let j=0;j<50&&w.roam.session?.scene;j++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 expect(w.roam.completed).toBe(1)
 expect(w.roam.session?.scene).toBeNull()
 expect(w.messages.at(-1)?.kind).toBe('roamTravel')
 for(let i=0;i<8&&!w.roam.session?.scene;i++)expect(advanceRoamClick(w,playbackToken(w))).toBe(true)
 const next=w.roam.session!.scene!
 expect(next.serial).not.toBe(scene.serial);expect(sceneEnergy(next).left).toBe(sceneEnergy(next).max)
})

it('随机领取真实物品，经过其他经历后按场景抽到使用事件，读档与失败不重复结算',()=>{
 const {g,w}=ready(),step=()=>playback(w,playbackToken(w),undefined,{manual:true})
 const select=(d:NonNullable<Parameters<typeof playback>[3]>['directive'])=>playback(w,playbackToken(w),undefined,{manual:true,directive:d})
 expect(select({site:'office'})).toBe(true)
 expect(select({member:'deskFind'})).toBe(true);step();step()
 const prepared=w.roam.session!.action!.prepared!
 expect(['watch','pencil','bookmark']).toContain(prepared.template)
 expect(prepared.origin).toBe('领取');expect(w.roam.items).toHaveLength(0)
 expect(restore(JSON.stringify(g)).w[0].roam.session!.action!.prepared).toEqual(prepared)
 step();const id=prepared.id
 expect(w.roam.items.find(x=>x.id===id)).toEqual(prepared)
 expect(targets(w.roam,'itemUse').allowed).toBe(false)
 expect(select({member:'clock'})).toBe(true)
 for(let i=0;i<16&&w.roam.session?.action;i++)expect(step()).toBe(true)
 expect(w.roam.history.at(-1)).toBe('clock')
 expect(targets(w.roam,'itemUse').items.map(x=>x.id)).toContain(id)
 expect(select({member:'itemUse'})).toBe(true)
 expect(w.roam.session!.action!.item).toBe(id)
 step();step()
 expect(w.messages.some(m=>m.text.includes(prepared.name))).toBe(true)
 const progress=[...w.roam.teacherGrowth],t=playbackToken(w)
 expect(playback(w,t,undefined,{manual:true,checkCommit:()=>{throw Error('不提交')}})).toBe(false)
 expect(w.roam.items.find(x=>x.id===id)?.used).toBeUndefined()
 expect(w.roam.teacherGrowth).toEqual(progress)
 expect(step()).toBe(true);expect(playback(w,t)).toBe(false)
 const used=w.roam.items.find(x=>x.id===id)!
 expect(used.used).toBe(true);expect(used.state).toBe(prepared.template==='bookmark'?'使用':'携带')
 expect(targets(w.roam,'itemUse').items.map(x=>x.id)).not.toContain(id)
 expect(restore(JSON.stringify(g)).w[0].roam.items.find(x=>x.id===id)).toEqual(used)
})
it('成长槽独立累积、跨槽留下余量，缺少新字段的旧存档保留原数值',()=>{
 const {g,w}=ready(),r=w.roam,initial=[...r.teacherStats]
 expect(creditGrowth(r,0,4)).toBe(0);expect(creditGrowth(r,1,2)).toBe(0)
 expect(creditGrowth(r,0,4)).toBe(1);expect(r.teacherGrowth).toEqual([2,2,0,0,0,0])
 expect(r.teacherStats[0]).toBe(initial[0]+1);expect(r.teacherStats[1]).toBe(initial[1])
 expect(restore(JSON.stringify(g)).w[0].roam.teacherGrowth).toEqual(r.teacherGrowth)
 const old=JSON.parse(JSON.stringify(g));delete old.w[0].roam.teacherGrowth
 const restored=restore(JSON.stringify(old)).w[0].roam
 expect(restored.teacherStats).toEqual(r.teacherStats);expect(restored.teacherGrowth).toEqual([0,0,0,0,0,0])
})
it('同行加成采用每维最高的真实判定加成，并在离队后撤销',()=>{
 const {w}=ready(),r=w.roam,s=r.session!
 s.companions=[0,1];s.joined[0]={source:'公园',at:0};s.joined[1]={source:'公园',at:0}
 const reader=(_:number,id:number)=>id===0?[800,200,400,0,600,100]:[200,900,300,600,400,0]
 const support=studentAssists(r,reader)
 expect(support.map(h=>h?.bonus??0)).toEqual([3,3,2,3,3,0]);expect(support[0]!.id).toBe(0);expect(support[1]!.id).toBe(1)
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
 const check=roll(r,{id:'carry',member:'carry',serial:99,beat:0},'choice',1,3,reader,episodes.carry.options![0].check!)
 expect(check.assist).toBe(support[1]!.bonus);expect(check.helper).toBe(support[1]!.id)
 s.companions=[0];expect(studentAssists(r,reader)[1]?.bonus).toBe(1)
 expect(renderRoamClick(w)).not.toContain('roamEnergyText')
})

it('partial growth has a committed staged receipt and survives cold reload',()=>{
 const {g,w}=ready();w.roam.teacherGrowth[3]=0
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'drawer'}})
 playback(w,playbackToken(w),undefined,{manual:true});playback(w,playbackToken(w),undefined,{manual:true})
 w.roam.session!.action!.checks!.look.outcome='顺利'
 expect(playback(w,playbackToken(w),undefined,{manual:true,player:true})).toBe(true)
 let snapshot=restore(JSON.stringify(g)).w[0]
 for(let i=0;i<12&&snapshot.roam.session?.cue?.verb!=='成长';i++)expect(advanceRoamClick(snapshot,playbackToken(snapshot))).toBe(true)
 expect(snapshot.roam.session?.cue).toMatchObject({total:12,done:0,verb:'成长'})
 expect(advanceRoamClick(snapshot,playbackToken(snapshot))).toBe(true)
 expect(advanceRoamClick(snapshot,playbackToken(snapshot))).toBe(true)
 expect(snapshot.roam.session?.cue?.done).toBe(2)
 const cold=restore(JSON.stringify({...g,w:[snapshot,g.w[1]]})).w[0]
 expect(cold.roam.session?.cue?.done).toBe(2);snapshot=cold
 drain(snapshot)
 expect(snapshot.messages.find(m=>m.roamGrowth)?.roamGrowth).toMatchObject({stat:3,before:0,after:3,amount:3,points:0,valueBefore:385})
 expect(snapshot.roam.teacherGrowth[3]).toBe(3)
 expect(snapshot.roam.session!.receipts).toBeUndefined()
})
