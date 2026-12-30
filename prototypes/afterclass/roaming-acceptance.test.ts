import {it,expect} from 'vitest'
import {performance} from 'node:perf_hooks'
import {start,act,restore,names} from './engine'
import {freshRoam,selectStep,enterRoam,complete} from './roaming'
import {ordinary,compile,normalCatalog} from './roaming-catalog'
import {playback,playbackToken,choices,setPlayback} from './roaming-play'
import {carried} from './roaming-belongings'

function walk(seed:number,limit=950){
 const g=start(0),w=g.w[0];w.roam=freshRoam(seed);act(g,'area2',0);setPlayback(w,'start')
 let trace:string[]=[],item='',student=-1,place='',stage=0,restores=0
 const mark=(x:string)=>{stage++;trace.push(w.roam.completed+' · '+x)}
 for(let j=0;j<limit;j++){
  const r=w.roam,s=r.session!,a=s.action,opts=choices(w),prev=r.completed,prior=s.companions.slice()
  if(stage===0&&s.scene){if(s.scene.relation!=='office')break;place=s.scene.name;mark('走入'+place)}
  if(stage===1&&a){if(a.id!=='find')break;mark('寻找柜底的遗失物')}
  if(stage===2&&a?.checks?.look){if(a.checks.look.helper!==null||a.prepared?.template!=='badge')break;mark('独立感知 '+a.checks.look.outcome)}
  if(stage===4&&s.scene&&s.scene.name!==place&&carried(r.items).some(x=>x.id===item))mark('带着同一枚徽章走到'+s.scene.name)
  if(stage===5&&a?.id==='greet'&&a.student!==undefined){student=a.student;mark('遇见'+names[student])}
  if(stage===7&&a?.checks&&Object.values(a.checks).some(c=>c.helper===student))mark(names[student]+'实际参与了下一次判定')
  if(stage===8&&a?.id==='identify'&&a.item===item&&a.student===student)mark('同一位同行认出同一枚徽章')
  if(stage===9&&a?.id==='finish'&&a.item===item)mark('这个具体实例等候处置')
  if(stage===12&&a?.id==='farewell'&&a.student===student)mark('抽到了自然告别')
  if(stage===13&&a?.checks&&a.serial>0&&!s.companions.includes(student)&&Object.values(a.checks).every(c=>c.helper!==student))mark('新判定不再使用已经道别的同学')
  if(stage===14&&a?.id==='letter'&&a.beat>0&&w.messages.some(m=>m.text.includes('转交回执'))&&r.facts.includes('物品已交接')&&names[student]){mark('学生仍在通讯录，后续故事读到交接记录');break}
  let opt:number|undefined
  if(opts.length){
   if(a?.id==='greet')opt=stage>=5&&s.companions.length===0?0:1
   else if(a?.id==='finish')opt=a.item===item&&stage<10?0:Math.max(0,opts.findIndex(x=>x.value==='归还'||x.value==='出售'))
   else opt=0
   if(stage===10&&a?.item===item&&opt>0)mark('回答：'+opts[opt].label)
  }
  // No directives or forced routes. Refresh at ordinary checkpoints without changing input.
  if(j%47===11){w.roam=restore(JSON.stringify(g)).w[0].roam;restores++}
  expect(playback(w,playbackToken(w),opt,{manual:true})).toBe(true)
  const after=w.roam,team=after.session!.companions
  if(after.completed!==prev){
   if(stage===3&&a?.id==='find'){const x=carried(after.items).find(x=>x.template==='badge');if(!x)break;item=x.id;mark('获得'+x.name+' '+item)}
   if(stage===6&&team.includes(student))mark('邀请同行')
   if(stage===11&&!carried(after.items).some(x=>x.id===item))mark(item+'离开持有及目标候选')
   if(stage>=6&&stage<12&&prior.includes(student)&&!team.includes(student))break
  }
  if(w.area!==2||after.session!.viewer!=='teacher')throw Error('正式坐标或视角泄漏')
 }
 return {seed,stage,trace,restores}
}
it('普通权重下真实走完十五步，不使用开发者强制指定或直接写入奖励',()=>{
 let best={stage:0,seed:0,trace:[] as string[],restores:0}
 for(let seed=1;seed<=260;seed++){const a=walk(seed);if(a.stage>best.stage)best=a;if(best.stage===15)break}
 console.log('十五步样本',JSON.stringify(best));expect(best.stage).toBe(15)
})
it('长跑限制池和近期记忆范围；把无关库放大，分别测量一次装配与局部抽样',()=>{
 const many=structuredClone(ordinary);for(let i=0;i<5000;i++){many.entries.push('extra'+i);many.pools.push({id:'p'+i,limit:1,members:[{id:'one',ref:'extra'+i,weight:1,kind:'entry'}]})}
 const t=performance.now(),large=compile(many),build=performance.now()-t
 const sample=(c:typeof large)=>{const r=freshRoam(1328),s=enterRoam(r);const t=performance.now();let leaves=0,maxStack=0;const counters={members:0,emptyPops:0};for(let i=0;i<20000;i++){if(selectStep(r,c,{},undefined,counters).startsWith('离开'))leaves++;if(s.action)complete(r,s.action.serial);maxStack=Math.max(maxStack,s.scene?.stack.length??0)}return {...counters,ms:Math.round(performance.now()-t),completed:r.completed,leaves,maxStack,history:r.history.length,rng:r.rng}}
 const small=sample(normalCatalog),big=sample(large);console.log('局部候选长跑',JSON.stringify({buildMs:Math.round(build),small,big}))
 expect(big.members).toBe(small.members);expect(big.emptyPops).toBe(small.emptyPops);expect(big.rng).toBe(small.rng);expect(big.completed).toBe(small.completed);expect(big.history).toBeLessThanOrEqual(64);expect(big.maxStack).toBeLessThanOrEqual(2);expect(big.leaves).toBeGreaterThan(1000)
})
