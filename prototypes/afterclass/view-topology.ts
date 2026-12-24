/** The frame survives a change of activity. Only declared content regions have
 * identity; a new identity cannot inherit the previous region's DOM state. */
export type Region = {slot:string;key:string;parent:string}
export type RegionChange = {slot:string;kind:'keep'|'replace'|'enter'|'exit';before?:Region;after?:Region}
export type RegionPlan = {slot:string;key:string;children?:RegionPlan[]}
const source=new WeakMap<Element,string>()
function tag(el:Element,slot:string,key:string){
 el.setAttribute('data-view-slot',slot);el.setAttribute('data-view-key',key)
}
function stamp(el:Element,plan:RegionPlan){
 tag(el,plan.slot,plan.key)
 if(plan.children){el.setAttribute('data-view-branch','');annotate(el,plan.children)}
}
function annotate(el:Element,plans:RegionPlan[]){
 if(el.children.length!==plans.length)throw Error('Afterclass view regions do not match their declared children')
 plans.forEach((p,j)=>stamp(el.children[j],p))
}
function syncAttrs(target:Element,next:Element){
 for(const a of Array.from(target.attributes))if(!next.hasAttribute(a.name))target.removeAttribute(a.name)
 for(const a of Array.from(next.attributes))if(target.getAttribute(a.name)!==a.value)target.setAttribute(a.name,a.value)
}
function merge(current:Element,next:Element){
 const raw=next.outerHTML
 if(source.get(current)===raw)return
 syncAttrs(current,next)
 if(next.hasAttribute('data-view-branch')){
  const old=new Map(Array.from(current.children).map(e=>[e.getAttribute('data-view-slot'),e]))
  const ordered=Array.from(next.children).map(wanted=>{
   const previous=old.get(wanted.getAttribute('data-view-slot'))
   if(previous&&previous.tagName===wanted.tagName&&previous.getAttribute('data-view-key')===wanted.getAttribute('data-view-key')){
    merge(previous,wanted);return previous
   }
   // Cache the original HTML, not live clock/price/scroll-related DOM mutations.
   seed(wanted);return wanted
  })
  const keeping=new Set(ordered)
  for(const child of Array.from(current.children))if(!keeping.has(child))child.remove()
  ordered.forEach((child,j)=>{if(current.children[j]!==child)current.insertBefore(child,current.children[j]??null)})
 }else current.replaceChildren(...Array.from(next.childNodes))
 source.set(current,raw)
}
function seed(el:Element){source.set(el,el.outerHTML);if(el.hasAttribute('data-view-branch'))Array.from(el.children).forEach(seed)}
/** Native pane node is retained; individually declared regions are reconciled.
 * Equal region + equal authored markup => actual element and descendants survive. */
export function paintPane(frame:Element,html:string,pane:string,context:string,plans:RegionPlan[]){
 const t=document.createElement('template');t.innerHTML=html
 const next=t.content.firstElementChild!
 next.setAttribute('data-pane',pane);next.setAttribute('data-view-context',context)
 stamp(next,{slot:pane,key:pane,children:plans})
 merge(frame,next)
}
/** Same-surface refresh (e.g. selecting another atlas node) keeps the surface root. */
export function paintSurface(root:Element,html:string,key:string):boolean{
 const t=document.createElement('template');t.innerHTML=html
 const next=t.content.firstElementChild!
 stamp(next,{slot:'space',key})
 const old=root.firstElementChild
 if(old&&old.tagName===next.tagName&&old.getAttribute('data-view-key')===key){
  const changed=source.get(old)!==next.outerHTML
  if(changed)merge(old,next)
  return changed
 }
 root.replaceChildren(next);seed(next);return true
}
export function plannedTopology(plan:RegionPlan,parent=''):Region[]{
 const slot=parent+'/'+plan.slot
 return [{slot,parent,key:plan.key},...(plan.children??[]).flatMap(child=>plannedTopology(child,slot))]
}
export function topology(root:Element):Region[]{
 return Array.from(root.querySelectorAll('[data-view-slot]'),el=>{
  const parent=el.parentElement?.closest('[data-view-slot]')
  const path=(e:Element|null):string=>e?path(e.parentElement?.closest('[data-view-slot]')??null)+'/'+e.getAttribute('data-view-slot'):''
  return {slot:path(el),key:el.getAttribute('data-view-key')!,parent:path(parent??null)}
 })
}
/** Scope replacement is inherited from a replaced parent, not inferred from pixels. */
export function transition(before:Region[],after:Region[]):RegionChange[]{
 const old=new Map(before.map(r=>[r.slot,r])),next=new Map(after.map(r=>[r.slot,r])),replaced=new Set<string>()
 const result:RegionChange[]=[]
 for(const r of after){
  const b=old.get(r.slot),kind=!b?'enter':b.key!==r.key||replaced.has(r.parent)?'replace':'keep'
  if(kind==='replace')replaced.add(r.slot)
  result.push({slot:r.slot,kind,before:b,after:r})
 }
 for(const r of before)if(!next.has(r.slot))result.push({slot:r.slot,kind:'exit',before:r})
 return result
}
export const region=(slot:string,key:string,children?:RegionPlan[]):RegionPlan=>({slot,key,children})