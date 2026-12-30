import {it,expect,vi,afterEach} from 'vitest'
import {translateStats,statHint} from './translation'
import {Trip} from './trip'
import {cardFace} from './training'

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})
it('uses discrete capacity and regen thresholds',()=>{
 const at=(n:number)=>translateStats(Array(6).fill(n))
 expect(at(400)).toEqual({maxHP:23,defense:2,speed:7,maxSCost:10,initialSCost:3,sCostRegen:1})
 expect(at(499)).toEqual(at(400))
 expect(at(500).sCostRegen).toBe(2)
 expect(at(800).sCostRegen).toBe(3)
 expect(at(999).maxSCost).toBe(16)
 expect(statHint('校园辩论',at(400))).toContain('可信度 23')
 expect(statHint('校园棒球',at(400))).toContain('气力 3/10')
})
it('mounts the translated card without mutating resources or rerolling under skins',()=>{
 vi.stubGlobal('localStorage',{getItem:(k:string)=>k.includes('attributes')?'[400,400,400,700,400,400]':null})
 vi.spyOn(Math,'random').mockReturnValue(0)
 const run=new Trip(0,[0],({kind,options})=>kind==='normal'&&options.includes('敏锐观察 SS')?'敏锐观察 SS':options[0])
 const p=run.party[0],card=run.mounted[0].card!
 expect(card).toBe(p.cards.find(c=>c.name==='观察周围'))
 expect(card.numbers).toEqual({effect:'观察力',amount:10,sCost:1})
 for(const skin of ['标准','校园辩论','校园棒球'] as const){
   run.skin=skin
   expect(run.cardContent('p0-main',true)).toContain(cardFace(card,skin))
   expect(run.left()).toContain('cardBand')
   expect(run.left()).toContain('cardArt')
   expect(run.left()).not.toContain('cardText')
   expect(run.right()).toContain('cardArt')
   expect(run.left()).toContain('23/23')
   expect(run.left()).toContain('3/10')
 }
 run.advance()
 expect([p.hp,p.sCost,p.shield]).toEqual([23,4,0])
 run.advance();run.advance()
 expect([p.hp,p.sCost,p.shield]).toEqual([23,6,0])
 expect(run.units.get('e0')?.weakness).toBe(4)
})
