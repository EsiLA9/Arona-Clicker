import {it,expect} from 'vitest'
import {renderVisualCard} from './encounter-card-inspection'
import {meterAppearance} from './meter-appearance'
import {makeUnit} from './scene'
import {checkGrade,judge,viewpoint} from './roaming-check'
import {checkOpponentBubble,checkResultCard} from './challenge-view'
it('temporary card parameters draw three family faces without a definition or ownership ID',()=>{
 const spec={title:'<临时线索>',group:'不存在于池内',stat:4,grade:'B',description:'读取临时记录',effect:'线索 +1',details:['额外说明']}
 const el=document.createElement('div')
 el.innerHTML=renderVisualCard(spec,'small')
 const small=el.querySelector<HTMLButtonElement>('[data-inspect-card]')!
 expect(small.textContent).toContain('<临时线索>');expect(small.querySelector('.cardBand')?.getAttribute('data-grade')).toBe('B')
 expect(small.querySelector('.cardArtGlyph')?.getAttribute('d')).not.toBe('undefined')
 const data=JSON.parse(small.dataset.inspectCard!)
 for(const size of ['medium','large'] as const){el.innerHTML=renderVisualCard(data,size);expect(el.querySelector('.trainingFace')).not.toBeNull();expect(el.textContent).toContain('读取临时记录')}
 expect(el.textContent).toContain('额外说明')
})
it('numeric condition shows its own rank; special and combo have no numeric rank',()=>{
 const c={name:'要求',dimension:3,difficulty:2,mode:'normal' as const,group:'观察',rankComparison:true as const}
 const el=document.createElement('div');el.innerHTML=checkOpponentBubble(c,'难度',1)
 expect(el.querySelector('.cardBand')?.getAttribute('data-grade')).toBe('D')
 for(const mode of ['silver','combo'] as const){el.innerHTML=checkOpponentBubble({...c,mode},'要求',1);expect(el.querySelector('.cardBand')?.getAttribute('data-grade')).toBe('')}
 expect(checkGrade(9)).toBe('SSS+')
 const check=judge(viewpoint.stats,3,2,0,0,[],0)
 expect(check.outcome).toBe('顺利');el.innerHTML=checkResultCard(check,2);expect(el.textContent).toContain('实际 C > D')
})
it('health appearance inherits six-trait palettes; composite and scenario meters get different colors without changing HP',()=>{
 const body=meterAppearance(undefined,'student'),doubt=meterAppearance(undefined,'doubt')
 expect(body.style).toContain('--meter-fill:var(--trait-0-glow)');expect(doubt.style).toContain('var(--trait-5-glow)')
 const weights=[0,0,1,2,3,0] as const,focus=meterAppearance(weights,'student')
 expect(focus.style).toContain('linear-gradient');expect(focus.style).toContain('var(--trait-2-glow)');expect(focus.style).toContain('var(--trait-4-glow)');expect(focus.label).toContain('思考 50%')
 const u=makeUnit({kind:'student',hp:20,meter:'专注',meterWeights:weights})
 expect(u.hp).toBe(20);expect(u.meterWeights).toEqual(weights);expect(u.meterWeights).not.toBe(weights)
})
