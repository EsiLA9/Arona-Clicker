import {it,expect,vi} from 'vitest'
import {key} from './engine'
it('真实控件：区域、地图、设施、私聊与本轮返回保持各自的上下文',async()=>{
 const buf=new Map<string,string>()
 vi.stubGlobal('localStorage',{getItem:(k:string)=>buf.get(k),setItem:(k:string,v:string)=>buf.set(k,v)})
 vi.stubGlobal('matchMedia',()=>({matches:true}))
 document.body.innerHTML='<main id="app"></main><div id="overlay"></div><div id="toast"></div><div id="fx"></div>'
 await import('./main')
 const state=()=>JSON.parse(buf.get(key)!)
 const c=(a:string)=>{const e=(document.querySelector<HTMLElement>('[role=dialog]')??document).querySelector<HTMLElement>('[data-act="'+a+'"]');expect(e,a).not.toBeNull();e!.click()}
 const press=()=>document.querySelector<HTMLButtonElement>('.storyPress')!.click()
 const menu=document.querySelector<HTMLButtonElement>('button[data-act="menu"]')!
 c('menu');expect(menu.getAttribute('aria-expanded')).toBe('true')
 c('menu');expect(menu.getAttribute('aria-expanded')).toBe('false')
 c('spot:terminal');c('svc:0:0:terminal:contacts');c('hudBack');expect(document.querySelector('[role=dialog]')?.textContent).toContain('公共线路');c('close')
 c('begin');const same=document.querySelector('.storyPress');for(let n=0;n<4;n++)press();expect(document.querySelector('.storyPress')).toBe(same);expect(document.querySelector('.tally')?.textContent).toBe('4 / 5')
 c('switch');c('dm1');c('reply0');c('switch');press();expect(document.querySelectorAll('#flow .responseBtn')).toHaveLength(3);expect(document.querySelectorAll('.actions .responseBtn')).toHaveLength(0);expect(document.querySelectorAll('article[data-flow-action]')).toHaveLength(0)
 const picks=document.querySelectorAll<HTMLButtonElement>('.responseBtn');picks[1].click()
 c('dm0');c('clue');c('reply0');c('photo');c('photo');c('photo');expect(state().w[0].chats[0].photo).toBe(3)
 c('meetPreview');c('route0');c('cancelMap');expect(state().w[0].contacts).toBe(true)
 c('meetPreview');c('meet');expect(state().w[0].chats[0].arrived).toBe(true)
 c('detail');c('area0');c('switch');c('switch');expect(document.querySelector('#areaScroll')).not.toBeNull()
 c('localmap');c('route1');c('cancelMap');expect(state().w[0].area).toBe(0)
 c('spot:desk');expect(document.querySelector('[role=dialog]')?.textContent).toContain('校刊编辑台');c('close')
 c('svc:0:0:terminal:park');expect(state().line).toBeNull();c('lobby');c('atlas');c('home');c('preview:0')
 expect(document.querySelector('#stock')).toBeNull();c('restart');c('cancel');c('resumeWorld');expect(state().w[0].facts).toContain('radio');expect(state().line).toBe(0)
 vi.unstubAllGlobals()
})
