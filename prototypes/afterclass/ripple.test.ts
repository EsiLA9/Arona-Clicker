import {describe,it,expect} from 'vitest'
import {rippleMode,navigationCandidate} from './ripple'
import type {RegionChange} from './view-topology'
const changed:RegionChange[]=[{slot:'/space/center/body',kind:'replace'}]
describe('语境选择与输入范围',()=>{
 it('场景、学生、世界发生变化才发公共涟漪；同区域内部细分只局部出入',()=>{
  expect(rippleMode({from:'world:0:area:0:chat',to:'world:0:area:0:guide',regions:changed})).toBe('wave')
  expect(rippleMode({from:'world:0:area:0:guide',to:'world:0:area:0:facility:desk',regions:changed})).toBe('local')
  expect(rippleMode({from:'world:0:area:0:facility:desk',to:'world:0:area:0:facility:press',regions:changed})).toBe('local')
  expect(rippleMode({from:'world:0:area:0:chat',to:'world:1:area:0:chat',regions:changed})).toBe('wave')
  expect(rippleMode({from:'world:0:campus',to:'world:0:campus',regions:changed})).toBe('local')
  expect(rippleMode({from:'world:0:area:0:chat',to:'world:0:area:0:chat',regions:[{slot:'/space',kind:'keep'}]})).toBe('none')
 })
 it('收益、购买、回复、剧情推进和菜单不进入截图流程',()=>{
  for(const a of ['buy0','batch1','svc:0:0:desk:collect','reply0','press:0-3-1','pick:0:1','menu','post','history','photo','node1','zoom'])expect(navigationCandidate(a),a).toBe(false)
  for(const a of ['switch','dm1','spot:press','svc:0:0:terminal:contacts','localmap','cancelMap','area1','enter','facilityBack','fac','enh','attributes','hudBack'])expect(navigationCandidate(a),a).toBe(true)
 })
})