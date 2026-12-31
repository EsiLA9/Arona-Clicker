import {expect,it,vi,afterEach} from 'vitest'
import {mountTraining,travelBuild} from './training'
import {tripThemeCopy} from './skins'
import {allowsCardGroup,sceneKeywordGroups,sceneKeywords,contextKeywords} from './card-rules'
import {scenes} from './trip-route'

afterEach(()=>vi.unstubAllGlobals())
it('combines sources, previews upgrades and preserves teaching after unequipping',()=>{
  const storage=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)})
  function open(student=0){
    document.body.innerHTML='<section class="modal"></section>'
    mountTraining(document.querySelector('section')!,0,student,s=>s)
  }
  const get=(s:string)=>document.querySelector<HTMLElement>(s)!
  const click=(s:string)=>get(s).click()
  const teach=(s:string)=>{
    const select=get('.teach select') as HTMLSelectElement
    select.value=s
    select.dispatchEvent(new Event('change'))
    click('.teach button')
  }
  open()
  click('#gearEdit button')
  teach('瞄准射击')
  teach('精确射击')
  expect(document.querySelectorAll('[data-card="瞄准射击"]')).toHaveLength(1)
  const input=get('[aria-label="感知"]') as HTMLInputElement
  input.value='700'
  input.dispatchEvent(new Event('input',{bubbles:true}))
  expect(get('[data-card="精确射击"]').textContent).toContain('精确狙击')
  expect(get('[data-card="瞄准射击"] b').textContent).toBe('B')
  const tile=get('[data-card="精确射击"]')
  expect(tile.dataset.stat).toBe('3')
  expect(tile.querySelector('.minorTrait')?.textContent).toBe('灵巧')
  expect(get('[data-card="瞄准射击"] .minorTrait')).toBeNull()
  tile.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))
  expect(Array.from(document.querySelectorAll('label.related'),row=>row.getAttribute('data-stat'))).toEqual(['2','3'])
  const secondary=get('[aria-label="灵巧"]') as HTMLInputElement
  secondary.value='100'
  secondary.dispatchEvent(new Event('input',{bubbles:true}))
  expect(get('[data-card="精确射击"] b').textContent).toBe('SS')
  const skin=get('.skinSelect') as HTMLSelectElement
  const before=Array.from(storage)
  for(const [value,title,item] of [['校园辩论','直击要害','专题资料集'],['校园棒球','本垒直送','外野手套'],['标准','精确狙击','狙击步枪']]){
    skin.value=value
    skin.dispatchEvent(new Event('change'))
    expect(get('[data-card="精确射击"]').textContent).toContain(title)
    expect(get('#gearList').textContent).toContain(item)
    expect(get('[data-card="精确射击"] b').textContent).toBe('SS')
    expect(Array.from(storage)).toEqual(before)
  }
  click('[data-remove]')
  expect(get('[data-card="精确射击"]').textContent).toContain('缺少 远射')
  open(1)
  expect(get('[data-card="精确射击"]')).toBeNull()
  open()
  expect(get('[data-card="精确射击"] b').textContent).toBe('B')
  click('[data-card="精确射击"]')
  click('[data-forget="精确射击"]')
  expect(get('[data-card="精确射击"]')).toBeNull()
})

it('shows the effective grade on normal and skill bands, respecting caps',()=>{
  vi.stubGlobal('localStorage',{getItem:()=>null,setItem:vi.fn()})
  document.body.innerHTML='<section></section>'
  mountTraining(document.querySelector('section')!,0,0,s=>s)
  document.querySelector<HTMLButtonElement>('#gearEdit button')!.click()
  const stat=document.querySelector<HTMLInputElement>('[aria-label="感知"]')!
  const band=(name:string)=>document.querySelector<HTMLElement>('[data-card="'+name+'"] .cardBand')!.dataset.grade
  for(const [i,grade] of ['F','E','D','C','B','A','S','SS','SSS'].entries()){
    stat.value=String(i*100)
    stat.dispatchEvent(new Event('input',{bubbles:true}))
    expect(band('观察周围')).toBe(grade)
    expect(band('弱点狙击')).toBe(grade)
    expect(band('瞄准射击')).toBe(i>4?'B':grade)
  }
})

it('opens an anchored big card, trials without writing state, filters actual themes and shares loadout with expedition',()=>{
  const storage=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)})
  document.body.innerHTML='<section></section>'
  mountTraining(document.querySelector('section')!,0,0,s=>s)
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
  q('#gearEdit button').click()
  const tile=q('[data-card="瞄准射击"]')
  expect(travelBuild(0,0).cards.some(card=>card.name==='瞄准射击')).toBe(true)
  const before=Array.from(storage)
  tile.click()
  expect(q('.trainingPreview').hidden).toBe(false)
  expect(tile.getAttribute('aria-expanded')).toBe('true')
  expect(q('.trainingPreview .cardBand').dataset.grade).toBe('B')
  q('.trainingPreviewCard .trainingHeading strong').click()
  expect(q('.trainingPreview').hidden).toBe(false)
  expect(q('.trainingPreview .cardBand').dataset.grade).toBe('F')
  q('[data-preview-skin="1"]').click()
  expect(q('.trainingPreviewCard').textContent).toContain('锁定论点')
  expect(Array.from(storage)).toEqual(before)
  expect(q('[data-card="瞄准射击"]')).toBe(tile)
  q('[data-preview-close]').click()
  q('[data-card="挥击"]').click()
  expect(q('[data-preview-low]').hidden).toBe(false)
  q('[data-preview-low]').click()
  expect(q('.trainingPreviewCard').textContent).toContain('仓促反击')
  expect(Array.from(storage)).toEqual(before)
  const filter=q<HTMLSelectElement>('[aria-label="行动主题"]')
  filter.value='交流';filter.dispatchEvent(new Event('change'))
  expect(q('.trainingPreview').hidden).toBe(true)
  expect(q('[data-card="瞄准射击"]')).toBeNull()
  expect(q('[data-card="询问情况"]')).toBeTruthy()
})

it('matches reusable keyword groups with order-independent specificity and preserves actual card eligibility',()=>{
  const resolve=(keys:readonly string[],name='挥击')=>tripThemeCopy(keys,'标准',name,'原始描述').name
  expect(resolve(sceneKeywords(['探索'],['警戒']))).toBe('清除阻碍')
  expect(resolve(sceneKeywords(['探索','作战','协作']))).toBe('近身突破')
  expect(resolve([...sceneKeywords(['探索','作战','协作'])].reverse())).toBe('近身突破')
  expect(resolve(sceneKeywordGroups.交流,'观察周围')).toBe('观察反应')
  expect(resolve(['未知关键词'])).toBe('挥击')
  expect(resolve(sceneKeywordGroups.运动)).toBe('挥击练习')
  expect(tripThemeCopy(sceneKeywordGroups.运动,'校园棒球','挥击','原始描述').name).toBe('挥棒')
  expect(scenes[0].themes).toEqual(sceneKeywords(['探索'],['警戒']))
  expect(allowsCardGroup('近身格斗',contextKeywords('探索'))).toBe(true)
  expect(allowsCardGroup('远距离射击',contextKeywords('探索'))).toBe(false)
  expect(allowsCardGroup('治疗',contextKeywords('休息'))).toBe(true)
})
