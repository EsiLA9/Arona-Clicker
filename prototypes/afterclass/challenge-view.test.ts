import {it,expect} from 'vitest'
import {start,restore,act,type World} from './engine'
import {renderMessage} from './conversation-ui'
import {playback,playbackToken,setPlayback} from './roaming-play'
import {actionBubble,actionFooter,encounterHeader,encounterView} from './challenge-view'

function render(w:World){
 const el=document.createElement('div')
 el.innerHTML=w.messages.map((m,i,all)=>renderMessage(m,i,all,w,0)).join('')
 return el
}
it('1406: the temporary header owns card history while actions remain regular messages',()=>{
 const game=start(0),w=game.w[0]
 act(game,'area2',0);setPlayback(w,'start')
 const s=w.roam.session!
 s.companions=[0]
 // Explicit authored fixture: the header test is independent of route weight changes.
 expect(playback(w,playbackToken(w),undefined,{manual:true,directive:{site:'office'}})).toBe(true)
 w.roam.rng=7;expect(playback(w,playbackToken(w),undefined,{manual:true,directive:{member:'service'}})).toBe(true)
 const step=()=>playback(w,playbackToken(w),undefined,{manual:true})
 step()
 const header=()=>{
  const el=document.createElement('div')
  el.innerHTML=encounterHeader(w,'')
  return el
 }
 expect(header().textContent).toContain('积灰的打印机')
 expect(header().textContent).toContain('老师专注')
 expect(header().querySelectorAll('.tripCard')).toHaveLength(0)
 for(let n=0;n<3;n++)expect(step()).toBe(true)
 const before=JSON.stringify(game),el=render(w)
 expect(el.querySelectorAll('.roamAction .bubble')).toHaveLength(3)
 expect(el.querySelectorAll('.roamAction .encSpeech.team')).toHaveLength(2)
 expect(el.querySelectorAll('.roamAction .encSpeech.enemy')).toHaveLength(1)
 expect(el.querySelector('.roamAction .encSpeech.team strong')?.textContent).toBeTruthy()
 expect(el.querySelector('.roamAction .encSpeech.enemy .encounterFace')).not.toBeNull()
 expect(el.querySelectorAll('.encHangingCard .tripCard')).toHaveLength(3)
 expect(el.querySelector('.encGauge,.encCard,.encIntro')).toBeNull()
 expect(el.querySelectorAll('.encHangingCard .winding')).toHaveLength(0)
 expect(el.querySelector('.roamAction .encounterFace')?.closest('button')).toBeNull()
 expect(el.querySelector('.roamAction [data-act="dm0"]')).not.toBeNull()
 expect(header().querySelectorAll('.encTeam .tripCard')).toHaveLength(2)
 expect(header().querySelectorAll('.encEnemy .tripCard')).toHaveLength(1)
 const limit=encounterView.cardsPerSide
 try{
  encounterView.cardsPerSide=1
  expect(header().querySelectorAll('.encTeam .tripCard')).toHaveLength(1)
  expect(header().querySelector('.encTeam .tripCard')?.getAttribute('data-play')).toBe(String(w.roam.lines-1))
 }finally{encounterView.cardsPerSide=limit}
 expect(render(restore(before).w[0]).innerHTML).toBe(el.innerHTML)
 expect(JSON.stringify(game)).toBe(before)
 for(let n=0;n<50&&w.roam.session?.action;n++)step()
 expect(render(w).querySelectorAll('.encEnd')).toHaveLength(1)
 expect(header().innerHTML).toBe('')
 expect(render(w).querySelector('.roamAction .encSpeech.team')).not.toBeNull()
 // The normal conversation has its original teacher-right convention.
 const messages=[{who:3,text:'ordinary',kind:''},{who:0,text:'student',kind:''}]
 const ordinary=document.createElement('div')
 ordinary.innerHTML=messages.map((m,i,all)=>renderMessage(m,i,all,w,0)).join('')
 expect(ordinary.querySelector('.msg.me')).not.toBeNull()
 expect(ordinary.querySelector('.encSpeech')).toBeNull()
})
it('1406: special result names its trigger, escapes content and shows no false progress',()=>{
 const line={kind:'action',serial:1,ref:'printer',name:'打印机',meter:'故障',object:false,skin:'标准',
  title:'拆检除尘',description:'<img src=x>',energy:-4,grade:'A',effects:['使用除尘巾'],end:'special',result:'恢复正常'} as const
 const copy={...line,effects:[...line.effects]}
 const html=actionBubble(copy)+actionFooter(copy)
 expect(html).toContain('特殊解法 · 拆检除尘')
 expect(html).not.toContain('−4')
 expect(html).not.toContain('encGauge')
 expect(html).not.toContain('<img')
})

it('the historical meter name follows the actual state and appears in deltas and failure text',()=>{
 const line={kind:'action',serial:1,ref:'printer',name:'打印机',meter:'故障',teamMeter:'专注',object:true,skin:'标准',
 title:'卡纸',energy:0,effects:[],change:{teacher:true,before:3,after:0,max:20},end:'failure'} as const
 const html=actionBubble({...line,effects:[]})+actionFooter({...line,effects:[]})
 expect(html).toContain('专注 −3');expect(html).toContain('专注耗尽');expect(html).not.toContain('精力')
})
