import {expect,it} from 'vitest'
import {behaviorOf} from './round'

it('separates payment from gains and maps protection to a capacity buff',()=>{
  expect(behaviorOf({effect:'治疗量',amount:5,sCost:-2})).toEqual({
    cost:2,gain:0,effect:'治疗量',actions:[{type:'recover',target:'selected',resource:'hp',amount:5}]})
  expect(behaviorOf({effect:'护盾',amount:4,sCost:1})).toMatchObject({
    cost:0,gain:1,actions:[{type:'applyBuff',target:'selected',buff:'shield',amount:4}]})
})
