import {afterEach,expect,it,vi} from 'vitest'
import {Trip} from './trip'
import {playTripRound} from './trip-motion'

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks()})
const decide=({options}:{options:readonly string[]})=>options[0]
function prepare(){
  vi.stubGlobal('localStorage',{getItem:()=>null})
  const run=new Trip(0,[0,1,2],decide)
  run.retarget('p2-main','e1')
  document.body.innerHTML='<main>'+run.left()+run.right()+run.input()+'</main>'
  const root=document.querySelector('main')!
  const actors=new Map(Array.from(root.querySelectorAll<HTMLElement>('.tripFace[data-aim]'),el=>[el.dataset.aim!,el] as const))
  for(const [i,el] of Array.from(root.querySelectorAll<HTMLElement>('[data-aim]')).entries())
    vi.spyOn(el,'getBoundingClientRect').mockReturnValue(new DOMRect(40+(i%4)*130,40+Math.floor(i/4)*145,98,120))
  const playback=run.play('p2-main','e1',run.token)!
  return {run,root,actors,playback}
}
const meter=(actor:HTMLElement,index:number)=>actor.querySelectorAll('.tripMeter')[index].lastElementChild!.textContent
it.each([true,false])('plays committed action results in order; flying cards enabled=%s',(motion)=>{
  vi.useFakeTimers()
  const {run,root,actors,playback}=prepare(),reveal=vi.fn(),done=vi.fn()
  const stop=playTripRound(root,playback,()=>motion,reveal,done)
  const click=root.querySelector<HTMLButtonElement>('.storyPress')!
  expect(click.disabled).toBe(true)
  expect(reveal).toHaveBeenLastCalledWith(playback.headingEnd,playback.initialItems)
  expect(run.itemCount).toBe(1)
  expect(meter(actors.get('e1')!,0)).toBe('6/6')
  vi.advanceTimersByTime(50)
  let flights=0
  for(const step of playback.steps){
    const flew=!!document.querySelector('.tripPlayCard')
    if(flew)flights++
    expect(flew).toBe(motion&&step.status==='executed'&&step.target!==step.owner&&step.target!==step.id)
    for(const change of step.changes){
      expect(meter(actors.get(change.id)!,0)).toBe(change.before.hp+'/'+change.before.base.maxHP)
      expect(meter(actors.get(change.id)!,1)).toBe(change.before.sCost+'/'+change.before.base.maxSCost)
    }
    vi.advanceTimersByTime(flew?290:motion?155:90)
    expect(document.querySelector('.tripPlayCard')).toBeNull()
    for(const change of step.changes){
      expect(meter(actors.get(change.id)!,0)).toBe(change.after.hp+'/'+change.after.base.maxHP)
      expect(meter(actors.get(change.id)!,1)).toBe(change.after.sCost+'/'+change.after.base.maxSCost)
    }
    expect(reveal).toHaveBeenLastCalledWith(step.messageEnd,step.itemCount)
    vi.advanceTimersByTime(motion?170:95)
  }
  expect(flights>0).toBe(motion)
  vi.advanceTimersByTime(120)
  expect(done).toHaveBeenCalledTimes(1)
  expect(click.disabled).toBe(false)
  expect(root.querySelector('.tripPlayed,.tripCardFading,.tripRoundImpact')).toBeNull()
  expect(root.classList.contains('tripPlaying')).toBe(false)
  // The UI is now free to hydrate the new round; presentation never grants any further reward.
  expect(run.itemCount).toBe(1)
  expect(run.messages.filter(m=>m.kind==='find')).toHaveLength(1)
  stop()
})
it('cancels the remaining presentation on leave without repeating the committed action',()=>{
  vi.useFakeTimers()
  const {run,root,playback}=prepare(),reveal=vi.fn(),done=vi.fn()
  const stop=playTripRound(root,playback,()=>true,reveal,done)
  vi.advanceTimersByTime(75)
  const count=reveal.mock.calls.length
  stop();vi.runAllTimers()
  expect(done).not.toHaveBeenCalled()
  expect(reveal).toHaveBeenCalledTimes(count)
  expect(document.querySelector('.tripPlayCard,.tripPlaying,.tripRoundImpact')).toBeNull()
  expect(run.itemCount).toBe(1)
  expect(run.messages.filter(m=>m.kind==='find')).toHaveLength(1)
})