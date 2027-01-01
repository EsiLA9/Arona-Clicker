import {it,expect,vi,afterEach} from 'vitest'
import {matchVariant,sceneKeywords,type CardVariant} from './card-rules'
import {resolveCardContext} from './skins'
import {actorCards} from './training'

afterEach(()=>vi.unstubAllGlobals())
const observe={name:'观察周围',stage:'观察周围',baseText:'原文'}
const repair={activity:['工作','维修'],target:['机械']}
const specialist:CardVariant[]=[{requires:['维修'],target:['机械'],actions:['检修']}]

it('1367: activity and target must match in their own scopes',()=>{
  expect(matchVariant(repair,specialist)).toBe(specialist[0])
  expect(matchVariant({activity:['维修','机械']},specialist)).toBeUndefined()
  expect(matchVariant({activity:[],target:['维修','机械']},specialist)).toBeUndefined()
  const room={...repair,background:['运动','战斗']}
  expect(matchVariant(room,[{requires:['运动']}])).toBeUndefined()
})
it('1368: deduplicated specificity and authored tie order survive input permutations',()=>{
  const rules:CardVariant[]=[{requires:['维修','维修','维修']},...specialist,{requires:['工作','维修']}]
  for(const activity of [repair.activity,['维修','工作','维修']])
    expect(matchVariant({activity,target:repair.target},rules)).toBe(specialist[0])
  expect(matchVariant(repair,[{requires:[]}])).toBeUndefined()
})
it('1369: explicit common differs from display fallback, including a textless match',()=>{
  const card={name:'专业维修',stage:'检查结构',baseText:'修理'}
  expect(resolveCardContext(card,repair,'标准',specialist)).toMatchObject({applicable:true,name:'检查结构',actions:['检修'],display:'stage'})
  expect(resolveCardContext(card,{activity:['搬运'],target:['机械']},'标准',specialist)).toMatchObject({applicable:false,name:'检查结构',actions:[]})
  expect(resolveCardContext(observe,{activity:['文化']},'标准')).toMatchObject({applicable:true,actions:['观察']})
  expect(resolveCardContext(observe,{activity:[]},'校园棒球',[])).toMatchObject({applicable:false,display:'skin'})
})
it('1370: only the original card selects rules, even when upgrade and slow prose change',()=>{
  const activity=sceneKeywords(['运动'])
  for(const [name,stage,skinName] of [['挥击','仓促反击','短打'],['观察周围','敏锐观察','预判球路']]){
    const card={name,stage,baseText:'阶段说明'}
    const normal=resolveCardContext(card,{activity},'标准')
    const skin=resolveCardContext(card,{activity},'校园棒球')
    expect(normal.rule).toBeDefined()
    expect(skin.rule).toBe(normal.rule)
    expect(normal.description).toBe('阶段说明')
    expect(skin.name).toBe(skinName)
  }
})
it('1371: resolve a new student against a new activity without changing ownership or drawing',()=>{
  const getItem=vi.fn(()=>null)
  vi.stubGlobal('localStorage',{getItem})
  const random=vi.spyOn(Math,'random')
  try{
    const student=actorCards(0,3)
    const card=student.cards.find(c=>c.name==='观察周围')!
    const ctx={activity:sceneKeywords(['探索','协作'],['维修']),target:['机械'],background:['运动']}
    expect(student.holdings.get(card.name)?.sources).toEqual([{kind:'base'}])
    expect(resolveCardContext(card,ctx,'标准')).toMatchObject({name:'检查结构',actions:['观察']})
    expect(resolveCardContext(card,{...ctx,activity:['搬运']},'标准')).toMatchObject({name:'观察周围',applicable:true})
    expect(student.cards).toHaveLength(5)
    expect(random).not.toHaveBeenCalled()
  }finally{random.mockRestore()}
})

it('stable card ID continues to resolve action context after display rename',()=>{
 const card={id:'搜索物资',name:'查验周围材料',stage:'查验周围材料',baseText:'新名称'}
 const resolved=resolveCardContext(card,{activity:['维修'],target:['机械']},'标准')
 expect(resolved.applicable).toBe(true)
 expect(resolved.actions).toContain('检查')
 expect(resolved.name).toBe('查找故障')
})
