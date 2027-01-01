import {paintGrowthProgress} from './conversation-ui'
import type {World} from './engine'
import {currentCue} from './roaming-play'
import {objectFace} from './challenge-view'
import {introLine} from './roaming-challenge'
import {skyline} from './art'
import './roaming-stage.css'

export const scenery={objects:true,patterns:true,overrides:{booth:'festival',bench:'grove'} as Record<string,string>}
const places:Record<string,string>={park:'park',hall:'office',roof:'roof',shed:'shed',canteen:'shop',alley:'street',campusPath:'grove',coveredWay:'office',streetWay:'street',river:'park',garden:'grove',kiosk:'shop',club:'office',street:'street',studio:'shed'}
function art(svg:string,opacity:number){
 const image=svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" opacity="'+opacity+'" ')
 return "url('data:image/svg+xml,"+encodeURIComponent(image).replaceAll("'","%27")+"')"
}
const city=art(skyline,.12)
export function walkBackdrop(w:World){
 const s=w.roam.session,scene=s?.scene
 if(!scene)return ''
 const has=(...tags:string[])=>tags.every(t=>scene.tags.includes(t))
 const theme=scenery.overrides[scene.relation]??places[scene.place]??'street'
 const effect=has('灯会','人群')?'lights':has('室外','高处')?'sky':has('室外','休憩')?'leaves':''
 const c=s?.action?.challenge
 const obj=c&&scenery.objects&&c.bound.student===undefined?art(objectFace(introLine(c)),.085):'none'
 return 'data-place="'+theme+'" data-air="'+(scenery.patterns?effect:'')+'" style="--silhouette:'+obj+';--city:'+
  (scenery.patterns&&['roof','street'].includes(theme)?city:'none')+';--shade:'+(c?'.055':'0')+'"'
}
export function paintFocus(w:World){
 const flow=document.querySelector<HTMLElement>('.chat #flow')
 if(!flow)return
 const c=currentCue(w)
 const row=c&&flow.querySelector<HTMLElement>('[data-roam-line="'+c.line+'"]')
 if(row)paintGrowthProgress(w,row)
 const active=c?.phase==='choice'?flow.querySelector<HTMLElement>('[data-flow-action] .decisions .chosen'):
  row?.querySelector<HTMLElement>('.roamGrowthReceipt')??row?.querySelector<HTMLElement>(c?.phase==='result'&&row.querySelector('.encEnd')?'.encEnd':'.bubble,.walkOutcome,.walkDivider span,.roamSceneMark,.roamNarrationText,.roamTeamNotice,.roamCheckBadge,.roamGain,.notice')??row
 flow.querySelectorAll<HTMLElement>('.walkActive').forEach(el=>{
  if(el!==active){el.classList.remove('walkActive');el.style.removeProperty('--walk-progress');el.removeAttribute('aria-current')}
 })
 if(!active||!c)return
 active.classList.add('walkActive')
 active.setAttribute('aria-current','step')
 active.style.setProperty('--walk-progress',100*c.done/c.total+'%')
}

/** The final Click advances the phase synchronously; finish its old flow meter visually. */
export function animateRoamCompletion(previous:{line:number;done:number;total:number;phase:string}|undefined,next:{line:number;phase:string}|undefined){
 if(!previous||next?.line===previous.line&&next.phase===previous.phase||previous.total<=1||previous.done+1!==previous.total||typeof matchMedia==='undefined'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const row=document.querySelector<HTMLElement>('#flow [data-roam-line="'+previous.line+'"]')
 if(!row)return
 const target=row.querySelector<HTMLElement>('.roamGrowthReceipt')??row.querySelector<HTMLElement>(previous.phase==='result'&&row.querySelector('.encEnd')?'.encEnd':'.bubble,.walkOutcome,.walkDivider span,.roamSceneMark,.roamNarrationText,.roamTeamNotice,.roamCheckBadge,.roamGain,.notice')??row
 if(typeof target.animate!=='function')return
 const gradient='linear-gradient(95deg,#48b6ff35,#4ed6ce45)'
 const anim=target.animate([
  {backgroundImage:gradient,backgroundRepeat:'no-repeat',backgroundSize:100*previous.done/previous.total+'% 100%'},
  {backgroundImage:gradient,backgroundRepeat:'no-repeat',backgroundSize:'100% 100%',offset:.38},
  {backgroundImage:gradient,backgroundRepeat:'no-repeat',backgroundSize:'100% 100%',offset:.68},
  {backgroundImage:'linear-gradient(95deg,transparent,transparent)',backgroundRepeat:'no-repeat',backgroundSize:'100% 100%'}
 ],{duration:260,easing:'linear'})
 anim.id='roam-meter-complete'
}
