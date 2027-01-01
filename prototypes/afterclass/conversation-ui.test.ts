import {it,expect} from 'vitest'
import {act,msg,start,restore} from './engine'
import {advance,begin,prompt} from './stories'
import {renderMessage,renderStoryInput,renderStoryChoices,renderLegacyChoices,renderPrivateReplies,updateStoryInput} from './conversation-ui'
const host=()=>document.createElement('div')
it('continuous lines remain independently addressable and events break grouping',()=>{
 const w=start(0).w[0],messages=[msg(0,'first'),msg(0,'second'),msg(-1,'scene','action'),msg(0,'third')]
 const view=host();view.innerHTML=messages.map((m,n)=>renderMessage(m,n,messages,w,0)).join('')
 expect([...view.querySelectorAll('article')].map(x=>x.dataset.idx)).toEqual(['0','1','2','3'])
 expect(view.querySelector('[data-idx="1"]')?.getAttribute('aria-label')).toContain('second')
 expect(view.querySelector('[data-idx="1"] .av')).toBeNull()
 expect(view.querySelector('[data-idx="3"] .av')).not.toBeNull()
 expect(view.querySelector('[data-idx="2"] .notice')).not.toBeNull()
})
it('update one Click button without replacing its node, then expose the current choice only in the flow',()=>{
 const w=start(0).w[0];begin(w,0,'live');const input=host();input.innerHTML=renderStoryInput(w,0)
 const current=input.querySelector<HTMLElement>('.storyPress')!
 for(let n=0;n<4;n++){expect(advance(w,0,prompt(w)!.token)).toBe(true);updateStoryInput(current,w)}
 expect(input.firstElementChild).toBe(current);expect(current.querySelector('.tally')?.textContent).toBe('4 / 5')
 expect(current.querySelectorAll('.storyMarks .lit')).toHaveLength(4)
 const restored=restore(JSON.stringify({...start(0),w:[w,start(0).w[1]]})).w[0]
 expect(advance(restored,0,prompt(restored)!.token)).toBe(true)
 input.innerHTML=renderStoryInput(restored,0);expect(input.querySelector('.responseBtn')).toBeNull()
 const choices=host();choices.innerHTML=renderStoryChoices(restored)
 expect(choices.querySelectorAll('article')).toHaveLength(0);expect(choices.querySelectorAll('.responseBtn')).toHaveLength(3)
 expect(choices.querySelector('[data-act^="pick:"]')?.getAttribute('data-act')).toContain(prompt(restored)!.token)
 expect(advance(restored,0,prompt(restored)!.token,2)).toBe(true)
 expect(renderStoryChoices(restored)).toBe('');expect(restored.stock).toBe(0)
 choices.innerHTML=restored.messages.map((m,i,all)=>renderMessage(m,i,all,restored,0)).join('')
 expect(choices.querySelectorAll('.usedChoice button:disabled')).toHaveLength(3)
 expect(choices.querySelector('.usedChoice .chosen')?.textContent).toContain('已选')
 expect(choices.querySelector('.usedChoice [data-act],.usedChoice[data-flow-action]')).toBeNull()
 expect(restored.messages.find(m=>m.choiceReceipt)?.choiceReceipt?.selected).toBe(2)
})
it('legacy history never resubmits and private replies appear once until answered',()=>{
 const g=start(0),w=g.w[0];act(g,'take',0);for(let n=0;n<5;n++)act(g,'step',0)
 const last=w.messages.findIndex(m=>m.kind==='choice')
 expect(last).toBeGreaterThan(-1);expect(renderMessage(w.messages[last],last,w.messages,w,0)).not.toContain('data-act="go"')
 expect(renderLegacyChoices(w)).toContain('data-act="go"')
 act(g,'later',0);expect(renderLegacyChoices(w)).toBe('')
 const answer=w.messages.find(m=>m.choiceReceipt)!
 expect(answer.choiceReceipt?.selected).toBe(0)
 const history=host();history.innerHTML=renderMessage(answer,0,[answer],w,0)
 expect(history.querySelectorAll('.usedChoice button:disabled')).toHaveLength(2)
 w.contacts=true
 expect(renderPrivateReplies(w,0)).toContain('data-act="reply0"')
 act(g,'reply1',0);expect(renderPrivateReplies(w,0)).toBe('')
 const saved=restore(JSON.stringify(g)).w[0],chat=saved.chats[0]
 history.innerHTML=chat.messages.map((m,i,all)=>renderMessage(m,i,all,saved,0)).join('')
 expect(history.querySelectorAll('.usedChoice button:disabled')).toHaveLength(2)
 expect(chat.messages.find(m=>m.choiceReceipt)?.choiceReceipt?.selected).toBe(1)
 expect(history.querySelector('.usedChoice [data-act]')).toBeNull()
})
it('flow growth uses the same six slots and preserves the old receipt rather than reading live stats',()=>{
 const w=start(0).w[0],m={...msg(-1,'growth','roamReward'),roamGrowth:{stat:3,before:1,after:4,amount:3,points:0}}
 w.roam.teacherGrowth[3]=5
 const view=host();view.innerHTML=renderMessage(m,0,[m],w,0)
 expect(view.querySelectorAll('.roamGrowthPair')).toHaveLength(2)
 expect(view.querySelectorAll('.roamGrowthPair:first-child .lit')).toHaveLength(1)
 expect(view.querySelectorAll('.roamGrowthPair:last-child .lit')).toHaveLength(4)
 expect(view.querySelectorAll('.gained')).toHaveLength(3)
 const old=msg(-1,'legacy reward','roamReward');view.innerHTML=renderMessage(old,0,[old],w,0)
 expect(view.querySelector('.roamGain')?.textContent).toBe('legacy reward')
})
