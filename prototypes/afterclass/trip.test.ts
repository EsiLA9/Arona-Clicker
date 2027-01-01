import {expect,it,vi,afterEach} from 'vitest'
import {Trip} from './trip'

const routeBound=10*8*(3*2+2+1)
function reach(run:Trip,index:number){
  for(let i=0;i<routeBound&&run.index<index&&!run.end;i++)run.advance()
  expect(run.index).toBe(index)
}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})
it('filters by theme, keeps departure equipment, and draws only once per scene',()=>{
  let equipped=true
  vi.stubGlobal('localStorage',{getItem:(key:string)=>key.includes('attributes')?'[400,400,400,700,400,400]':
    JSON.stringify({gear:equipped?[{name:'步枪',tags:['远射'],grants:['瞄准射击']}]:[],taught:['精确射击']})})
  vi.spyOn(Math,'random').mockReturnValue(0)
  const run=new Trip(0,[0])
  expect(run.hands[0].options).not.toContain('精确射击')
  equipped=false
  reach(run,1)
  const hand=run.hands[0]
  expect(hand.options).toContain('精确射击');expect(run.party[0].cards.find(c=>c.id==='精确射击')?.label).toBe('精确狙击 SS')
  expect(hand.options).toContain('瞄准射击')
  expect(hand.skill).toBe('弱点狙击')
  run.advance()
  expect(run.retarget('p0-main','e1')).toBe(true)
  expect(run.hands[0]).toBe(hand)
  expect(run.retarget('e0-main','e1')).toBe(false)
  expect(run.retarget('p0-main','p0')).toBe(false)
  while(!run.resolved)run.advance()
  expect(run.retarget('p0-main','e0')).toBe(false)
  const next=new Trip(0,[0])
  reach(next,1)
  expect(next.hands[0].options).not.toContain('精确射击')
  expect(next.hands[0].skill).toBeUndefined()
})

it('enforces all four target kinds for fixed and movable actions',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  vi.spyOn(Math,'random').mockReturnValue(0)
  const run=new Trip(0,[0,1])
  const source=run.mounted[0]
  // Synthetic rule matrix, independent of the actual observation card's narrower scope.
  source.candidates=undefined
  const targets={owner:'p0',self:'p0-main',otherActor:'p1',otherCard:'p1-main'}
  for(const kind of Object.keys(targets) as (keyof typeof targets)[]){
    source.allowed=[kind]
    source.target=targets[kind]
    for(const movable of [false,true]){
      source.movable=movable
      for(const [type,id] of Object.entries(targets)){
        expect(run.retarget(source.id,id)).toBe(movable && kind===type)
        expect(source.target).toBe(targets[kind])
      }
      expect(run.retarget(source.id,'unknown')).toBe(false)
    }
  }
})

it('keeps the exact hand and card target across skins and records the submitted wording',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  vi.spyOn(Math,'random').mockReturnValue(0)
  const run=new Trip(0,[0,1],({scene,kind,options})=>scene==='废墟入口'&&kind==='normal'&&options.includes('观察周围')?'观察周围':options[0])
  expect(run.retarget('p0-main','e1')).toBe(true)
  const hand=run.hands, state=JSON.stringify(run.mounted)
  run.skin='校园辩论'
  expect(run.left()).toContain('观察反应')
  expect(run.right()).toContain('发言倒计时')
  expect(run.hands).toBe(hand)
  expect(JSON.stringify(run.mounted)).toBe(state)
  run.advance()
  run.skin='校园棒球'
  expect(run.messages.some(m=>m.text.includes('观察反应 B → 货箱'))).toBe(true)
  expect(run.units.get('e1')?.weakness).toBeGreaterThan(0)
  const route=[]
  while(!run.end){
    const scene=run.index
    run.advance()
    if(run.index!==scene)route.push(run.skin)
  }
  expect(route.slice(4,7)).toEqual(['标准','校园辩论','校园棒球'])
  expect(run.title).toContain('10 / 10')
})

it('selects targets by allegiance, object type and action ownership',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  vi.spyOn(Math,'random').mockReturnValue(0)
  const run=new Trip(0,[0,1])
  expect(run.targets('p0','治疗')).toEqual(['p0','p1'])
  expect(run.targets('p0','掩护')).toEqual(['p1'])
  expect(run.targets('p0','调查')).toEqual(['e0','e1'])
  expect(run.targets('p0','远距离射击')).toEqual([])
  expect(run.retarget('p0-main','e0-main')).toBe(false)
  expect(run.retarget('p0-main','p0')).toBe(false)
  reach(run,1)
  expect(run.mounted.find(c=>c.id==='e1-main')?.target).toBe('p0-main')
  run.advance();run.advance()
  expect(run.mounted[0].group).toBe('近身格斗')
  expect(run.retarget('p0-main','p1')).toBe(false)
  expect(run.retarget('p0-main','e1-main')).toBe(false)
  expect(run.retarget('p1-main','e1')).toBe(true)
  expect(run.mounted.find(c=>c.id==='p0-main')).toBeUndefined()
  reach(run,4)
  expect(run.targets('p0','对话')).toEqual(['e0'])
  expect(run.targets('p0','调查')).toEqual([])
  reach(run,8)
  expect(run.targets('p0','中距离射击')).toEqual(['e0'])
  expect(run.targets('p0','调查')).toEqual(['e1'])
  expect(run.mounted[0].movable).toBe(true)
  expect(run.retarget('p0-main','e1')).toBe(true)
})

it('excludes impossible solo actions and never submits an empty target',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  vi.spyOn(Math,'random').mockReturnValue(0)
  const run=new Trip(0,[0])
  while(!run.end){
    expect(run.hands[0].options.join()).not.toContain('保护队友')
    for(const card of run.mounted){
      expect(card.target).toBeTruthy()
      expect(card.candidates).toContain(card.target)
    }
    if(run.index===2)expect(run.hands[0].options).toEqual(['休整'])
    run.advance()
  }
})

it('previews both sides without paying, resolving or changing the mounted order',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  vi.spyOn(Math,'random').mockReturnValue(0)
  const run=new Trip(0,[0])
  reach(run,1)
  const before=structuredClone(run.party)
  const mounted=run.mounted.map(c=>c.id)
  const plan=run.previewRound()
  expect(plan.map(c=>c.id)).toEqual(['e0-main','e1-main','p0-main'])
  expect(plan.find(c=>c.id==='e1-main')).toMatchObject({target:'p0-main',window:'pending'})
  expect(run.retarget('p0-main','e1')).toBe(true)
  run.skin='校园辩论'
  expect(run.previewRound().find(c=>c.id==='p0-main')).toEqual({...plan.find(c=>c.id==='p0-main'),target:'e1'})
  expect(plan.find(c=>c.id==='p0-main')?.target).toBe('e0')
  expect(run.party).toEqual(before)
  expect(run.resolved).toBe(false)
  run.party[0].base.speed=3
  expect(run.previewRound().find(c=>c.id==='e1-main')?.window).toBe('pending')
  expect(run.mounted.map(c=>c.id)).toEqual(mounted)
})

it('limits repeated interruptions, carries HP, and rests when solo without a legal action',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0],({options})=>options[0])
  reach(run,1)
  const member=run.party[0]
  member.hp=10
  for(let i=0;i<6*4&&!run.resolved;i++)run.advance()
  expect(run.result).toBe('timeout')
  expect(run.round).toBe(6)
  member.sCost=0
  run.advance()
  expect(run.mounted[0]).toMatchObject({label:'休整',target:'p0',movable:true})
  expect(member.hp).toBe(10)
  expect(member.sCost).toBe(1)
  run.advance()
  expect(member.hp).toBe(13)
  expect(member.sCost).toBe(2)
  run.advance()
  expect(member.sCost).toBe(3)
  run.advance();run.advance()
  expect(member.hp).toBe(16)
  expect(member.sCost).toBe(4)
  expect(run.result).toBe('success')
})

it('stops on defeat and does not offer actions to fallen students',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0,1],({options,kind})=>kind==='intent'?'普通射击':options[0])
  reach(run,1)
  run.party[0].hp=1
  run.advance()
  expect(run.party[0].hp).toBe(0)
  expect(run.mounted.some(c=>c.owner==='p0'||c.target==='p0'&&!run.reason(c))).toBe(false)
  run.party[1].hp=1
  for(let i=0;i<5&&!run.end;i++)run.advance()
  expect(run.result).toBe('failure')
  expect(run.end).toBe(true)
})
it('swaps a single-target ordinary card without rerolling other slots or spending resources',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const decide=vi.fn(({options})=>options[0])
  const run=new Trip(0,[0,1],decide)
  expect(run.swap('e0-main','搜索物资')).toBe(false)
  expect(run.swap('p0-main','挥击')).toBe(false)
  expect(run.swap('p0-main','深度调查')).toBe(false)
  reach(run,8)
  const slot=run.mounted[0]
  expect(slot.movable).toBe(true)
  const others=structuredClone(run.mounted.slice(1))
  const before=structuredClone(run.party)
  decide.mockClear()
  expect(run.swap(slot.id,'保护队友')).toBe(true)
  expect(slot.target).toBe('p1')
  expect(slot.candidates).toEqual(['p1'])
  expect(run.retarget(slot.id,'e0')).toBe(false)
  expect(run.swap(slot.id,'挥击')).toBe(true)
  expect(slot.target).toBe('e0')
  expect(run.mounted.slice(1)).toEqual(others)
  expect(run.party).toEqual(before)
  expect(decide).not.toHaveBeenCalled()
  while(!run.resolved)run.advance()
  expect(run.swap(slot.id,'保护队友')).toBe(false)
})
it('uses shared vitals for both sides, including openable objects and speakers but not scenery',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0,1],({options})=>options[0])
  const panel=document.createElement('div')
  panel.innerHTML=run.right()
  expect(panel.querySelectorAll('.tripMeter')).toHaveLength(4)
  expect(panel.querySelector('[data-aim="e0"]')?.textContent).toContain('10/10')
  expect(panel.querySelector('[data-aim="e1"]')?.textContent).toContain('6/6')
  reach(run,1)
  panel.innerHTML=run.left()+run.right()
  for(const id of ['p0','p1','e0','e1']){
    const face=panel.querySelector('.tripFace[data-aim="'+id+'"]')!
    expect(face.querySelector('svg.face')).not.toBeNull()
    expect(face.querySelectorAll('.tripMeter')).toHaveLength(2)
  }
  expect(panel.querySelector('[data-aim="e0"]')?.textContent).toContain('3/6')
  run.advance()
  expect(run.right()).toContain('/6')
  reach(run,4)
  panel.innerHTML=run.right()
  expect(panel.querySelector('.tripVitals b')?.textContent).toBe('陌生学生')
  expect(panel.querySelectorAll('.tripMeter')).toHaveLength(2)
  expect(panel.innerHTML).not.toMatch(/NaN|undefined/)
})
