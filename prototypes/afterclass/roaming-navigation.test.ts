import {expect,it} from 'vitest'
import {start,act} from './engine'
import {setPlayback} from './roaming-play'
import {roamingTargets,companionLimit} from './roaming'
import {normalCatalog} from './roaming-catalog'
import {roamingNavigation,companionPanel} from './roaming-ui'

it('the walk navigator projects eligible next places without using RNG or changing the visit',()=>{
 const g=start(0),w=g.w[0];act(g,'area2',0);setPlayback(w,'start')
 const r=w.roam,s=r.session!
 s.node='walk';s.companions=[0]
 const before=JSON.stringify(r),nav=document.createElement('div')
 nav.innerHTML=roamingNavigation(w,'<div>hero</div>')
 expect([...nav.querySelectorAll('[data-roam-target]')].map(el=>el.getAttribute('data-roam-target'))).toEqual(roamingTargets(r,normalCatalog).map(x=>x.id))
 expect(nav.querySelector('[data-roam-target="nightshop"]')).toBeNull()
 expect(nav.querySelector('[data-act="dm0"]')).not.toBeNull()
 expect(nav.querySelector('[data-act="roam-bye:0"]')).not.toBeNull()
 expect(nav.querySelector('.roamTeam h3')?.textContent).toContain('1 / '+companionLimit)
 expect(nav.querySelector('[data-act="area0"],[data-act="area1"]')).toBeNull()
 expect(companionPanel(w)).not.toContain('data-act="roam-bye:0"')
 expect(JSON.stringify(r)).toBe(before)
 r.facts.push('已认领印记')
 expect(roamingTargets(r,normalCatalog).map(x=>x.id)).toContain('nightshop')
})
