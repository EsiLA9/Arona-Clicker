import {it,expect} from 'vitest'
import {start,act,restore} from './engine'
import {playback,advanceRoamClick,choices,playbackToken,setPlayback} from './roaming-play'
import {enterRoam,selectStep,complete,route,viewpoint} from './roaming'
import {compile,ordinary,normalCatalog} from './roaming-catalog'
import {companionPanel} from './roaming-ui'
import {roll} from './roaming-events'
function ready(){const g=start(0),w=g.w[0];act(g,'area2',0);setPlayback(w,'start');return {g,w}}
it('一个场所可以经历多次；子池完成仅退一层，选择成员不会扫描全库',()=>{
 const {w}=ready(),r=w.roam,s=r.session!;selectStep(r,normalCatalog,{site:'office'});const scene=s.scene!
 selectStep(r,normalCatalog,{member:'drawer'});expect(s.action?.id).toBe('find');expect(scene.stack.length).toBe(2)
 complete(r,s.action!.serial);selectStep(r,normalCatalog,{member:'clock'});expect(scene.stack.length).toBe(1);expect(s.scene).toBe(scene)
 complete(r,s.action!.serial);expect(selectStep(r)).toBe('离开办公室走廊');expect(s.scene).toBeNull()
})
it('场所重抽及活动强制仍受当前条件和局部关系限制；同一个 park 有两个现场',()=>{
 const {w}=ready(),r=w.roam,s=enterRoam(r);selectStep(r,normalCatalog,{site:'bench'})
 expect(s.scene?.name).toBe('公园长椅');selectStep(r,normalCatalog,{reroll:true,site:'office',excludeSites:['office']});expect(s.scene?.name).toBe('公园长椅')
 selectStep(r,normalCatalog,{leave:true});selectStep(r,normalCatalog,{node:'meet',site:'plaza'});expect(s.scene?.place).toBe('park');expect(s.scene?.tags).toContain('人群')
 const bad=structuredClone(ordinary);bad.sites.forEach(x=>{x.requires='future'});selectStep(r,normalCatalog,{leave:true});expect(selectStep(r,compile(bad))).toContain('没有')
 expect(route(['室外','无匹配'],normalCatalog)).toBe('sky')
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

it('普通拾取在最后一句一起结算，不生成额外选择或点击',()=>{
 const {w,g}=ready(),click=()=>advanceRoamClick(w,playbackToken(w))
 expect(w.roam.session?.auto).toBe(false)
 expect(playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})).toBe(true);expect(w.roam.lines).toBe(1)
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'drawer'}})
 const token=playbackToken(w);expect(click()).toBe(true);expect(w.roam.lines).toBe(2)
 expect(advanceRoamClick(w,token)).toBe(false)
 expect(click()).toBe(true);expect(choices(w)).toHaveLength(0);expect(w.roam.completed).toBe(1)
 expect(restore(JSON.stringify(g)).w[0].roam).toEqual(w.roam)
})
it('老师六维参与实际判定，结算才增长；失败不兑现，重载不重复增长',()=>{
 const {g,w}=ready();w.roam.teacherStats[3]=398
 const step=(option?:number)=>playback(w,playbackToken(w),option,{manual:true})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})
 playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'drawer'}})
 step();step();expect(w.roam.teacherStats[3]).toBe(398)
 expect(w.roam.session!.action!.checks!.look.raw).toBe(398)
 w.roam.session!.action!.checks!.look.outcome='顺利'
 const token=playbackToken(w)
 expect(playback(w,token,undefined,{manual:true,checkCommit:()=>{throw Error('未提交')}})).toBe(false)
 expect(w.roam.teacherStats[3]).toBe(398);expect(w.messages.some(m=>m.kind==='roamReward')).toBe(false)
 expect(step()).toBe(true);expect(w.roam.teacherStats[3]).toBe(401)
 expect(w.messages.at(-1)).toMatchObject({text:'感知 +3',kind:'roamReward',roamStat:3})
 expect(playback(w,token,undefined,{manual:true})).toBe(false)
 const back=restore(JSON.stringify(g)).w[0];expect(back.roam.teacherStats[3]).toBe(401)
 const check=roll(back.roam,{id:'find',member:'search',serial:777,beat:0},'next',3,2);expect(check.raw).toBe(401);expect(check.rank).toBe(4)
 expect(companionPanel(back)).toContain('401');expect(companionPanel(back)).toContain('data-grade="B"')
 expect(g.w[1].roam.teacherStats).toEqual(viewpoint.stats)
 const old=JSON.parse(JSON.stringify(g));delete old.w[0].roam.teacherStats
 expect(restore(JSON.stringify(old)).w[0].roam.teacherStats).toEqual(viewpoint.stats)
})
