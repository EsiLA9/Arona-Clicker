import {it,expect} from 'vitest'
import {start,restore,act,type World} from './engine'
import {renderMessage} from './conversation-ui'
import {playback,playbackToken,setPlayback} from './roaming-play'
import {actionBubble,actionFooter} from './challenge-view'

function render(w:World){
 const el=document.createElement('div')
 el.innerHTML=w.messages.map((m,i,all)=>renderMessage(m,i,all,w,0)).join('')
 return el
}
it('1406: history owns its initial meter, card values and identity; only the latest action has a summary',()=>{
 const game=start(0),w=game.w[0]
 act(game,'area2',0);setPlayback(w,'start')
 const s=w.roam.session!
 s.node='meet';s.companions=[0];w.roam.rng=1096
 const step=()=>playback(w,playbackToken(w),undefined,{manual:true})
 step();step();step()
 const intro=render(w).querySelector('.encIntro')!.outerHTML
 expect(intro).toContain('积灰的打印机')
 for(let n=0;n<3;n++)expect(step()).toBe(true)
 const before=JSON.stringify(game),el=render(w)
 expect(el.querySelectorAll('.encSummary')).toHaveLength(1)
 expect(el.querySelectorAll('.encCard')).toHaveLength(3)
 expect(el.querySelector('.encIntro')!.outerHTML).toBe(intro)
 expect(el.querySelector('.roamAction .encounterFace')?.closest('button')).toBeNull()
 expect(el.querySelector('.roamAction [data-act="dm0"]')).not.toBeNull()
 expect(el.querySelector('.me .encCard [data-grade]')).not.toBeNull()
 expect(el.querySelector('.encGauge.teacher')).not.toBeNull()
 expect(render(restore(before).w[0]).innerHTML).toBe(el.innerHTML)
 expect(JSON.stringify(game)).toBe(before)
 for(let n=0;n<50&&w.roam.session?.action;n++)step()
 expect(render(w).querySelectorAll('.encEnd')).toHaveLength(1)
 expect(render(w).querySelector('.encSummary')).toBeNull()
})
it('1406: special result names its trigger, escapes content and shows no false progress',()=>{
 const line={kind:'action',serial:1,ref:'printer',name:'打印机',meter:'故障',object:false,skin:'标准',
  title:'拆检除尘',description:'<img src=x>',energy:-4,grade:'A',effects:['使用除尘巾'],end:'special',result:'恢复正常'} as const
 const copy={...line,effects:[...line.effects]}
 const html=actionBubble(copy)+actionFooter(copy)
 expect(html).toContain('特殊解法 · 拆检除尘')
 expect(html).toContain('−4')
 expect(html).not.toContain('encGauge')
 expect(html).not.toContain('<img')
})
