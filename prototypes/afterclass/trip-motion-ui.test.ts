import {it,expect,vi} from 'vitest'

it('wires the HUD switch and blocks duplicate Clicks until the committed round is presented',async()=>{
  const buf=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>buf.get(k)??null,setItem:(k:string,v:string)=>buf.set(k,v)})
  vi.stubGlobal('matchMedia',()=>({matches:false}))
  vi.spyOn(Math,'random').mockReturnValue(0)
  vi.useFakeTimers()
  document.body.innerHTML='<main id="app"></main><div id="overlay"></div><div id="toast"></div><div id="fx"></div>'
  try{
    await import('./main')
    const button=(act:string)=>(document.querySelector('[role=dialog]')??document).querySelector<HTMLButtonElement>('[data-act="'+act+'"]')!
    const c=(act:string)=>{expect(button(act),act).not.toBeNull();button(act).click()}
    const press=()=>document.querySelector<HTMLButtonElement>('.storyPress')!
    c('spot:terminal');c('svc:0:0:terminal:ruins');c('depart')
    expect(button('trip-motion').getAttribute('aria-pressed')).toBe('true')
    c('trip-motion')
    expect(button('trip-motion').getAttribute('aria-pressed')).toBe('false')
    expect(buf.get('afterclass.trip-card-motion.v1')).toBe('off')
    const click=press(),token=click.dataset.act,flow=document.querySelector('#flow')!
    click.click()
    expect(click.disabled).toBe(true)
    expect(document.querySelector('#playSurface')?.classList.contains('tripPlaying')).toBe(true)
    expect(press().dataset.act).toBe(token)
    click.click()
    expect(flow.textContent?.match(/第 1 轮/g)).toHaveLength(1)
    c('trip-motion')
    expect(button('trip-motion').getAttribute('aria-pressed')).toBe('true')
    expect(click.disabled).toBe(true)
    vi.advanceTimersByTime(5000)
    expect(document.querySelector('.tripPlaying,.tripPlayCard')).toBeNull()
    expect(press().disabled).toBe(false)
    expect(press().dataset.act).not.toBe(token)
    expect(flow.textContent?.match(/第 1 轮/g)).toHaveLength(1)
    if(press().textContent?.includes('前往下一处'))press().click()
    press().click()
    expect(document.querySelector('.tripPlaying')).not.toBeNull()
    c('hudBack')
    expect(document.querySelector('.tripPlaying,.tripPlayCard,.expedition')).toBeNull()
    vi.advanceTimersByTime(5000)
    expect(document.querySelector('.tripPlaying,.tripPlayCard,.expedition')).toBeNull()
  }finally{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks()}
})
