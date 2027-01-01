import {expect,it} from 'vitest'
import {holdStartDelay,holdInterval} from './hold-click'
it('accelerates slowly, without a burst or unlimited speed',()=>{
 expect(holdStartDelay).toBe(420)
 expect(holdInterval(0)).toBe(520)
 expect(holdInterval(1000)).toBeGreaterThan(510)
 expect(holdInterval(20000)).toBe(410)
 expect(holdInterval(40000)).toBe(300)
 expect(holdInterval(120000)).toBe(300)
})
