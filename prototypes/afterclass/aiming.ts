export type TargetKind='owner'|'self'|'otherActor'|'otherCard'
export type Aim={
  id:string; owner:string; movable:boolean; allowed:TargetKind[]; target:string; candidates?:readonly string[]
}

export function accepts(source:Aim,id:string,isCard:boolean){
  const kind=isCard?(source.id===id?'self':'otherCard'):(source.owner===id?'owner':'otherActor')
  return source.allowed.includes(kind) && (!source.candidates || source.candidates.includes(id))
}

type CardFrame={x:number;y:number;w:number;h:number;angle:number}

// Intersect the line between centers with a real card edge, not its rotated bounding box.
// dx/dy are a unit direction from the center.
function edge(frame:CardFrame,dx:number,dy:number,gap=0){
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle)
  const u=dx*c+dy*s,v=-dx*s+dy*c
  const reach=Math.min(frame.w/2/Math.max(Math.abs(u),1e-9),frame.h/2/Math.max(Math.abs(v),1e-9))+gap
  return {x:frame.x+dx*reach,y:frame.y+dy*reach}
}
type Point={x:number;y:number}
type ControlPoints=[Point,Point,Point,Point]
const guideWidth=29

function curvePoint([a,b,c,d]:ControlPoints,t:number){
  const u=1-t
  const axis=(k:'x'|'y')=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]
  const tangent=(k:'x'|'y')=>3*(u*u*(b[k]-a[k])+2*u*t*(c[k]-b[k])+t*t*(d[k]-c[k]))
  return {x:axis('x'),y:axis('y'),vx:tangent('x'),vy:tangent('y')}
}
function curve(points:ControlPoints,opacity=1,width=guideWidth){
  const [a,b,c,d]=points
  // Measure once per change of endpoints, not during the animation.
  const distances=[0]
  let previous=a,length=0
  for(let i=1;i<=24;i++){
    const p=curvePoint(points,i/24)
    length+=Math.hypot(p.x-previous.x,p.y-previous.y)
    distances.push(length);previous=p
  }
  return {d:`M${a.x} ${a.y} C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`,points,distances,length,opacity,width}
}
function cable(a:CardFrame,b:CardFrame){
  const dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy)
  if(!span)return
  const ux=dx/span,uy=dy/span,start=edge(a,ux,uy),end=edge(b,-ux,-uy)
  const gap=(end.x-start.x)*ux+(end.y-start.y)*uy
  // No cable inside overlapping cards; the rounded track ends touch the card edges.
  if(gap<=3)return
  const radius=Math.min(guideWidth/2,gap/3),length=gap-2*radius
  const p={x:start.x+ux*radius,y:start.y+uy*radius},q={x:end.x-ux*radius,y:end.y-uy*radius}
  const sag=Math.min(36,length*.13)*Math.abs(ux),reach=length/3
  return curve([p,{x:p.x+ux*reach,y:p.y+uy*reach+sag},{x:q.x-ux*reach,y:q.y-uy*reach+sag},q],Math.min(1,(gap-3)/24),2*radius)
}
function targetCurve(a:CardFrame,b:CardFrame){
  // Keep same-side target links in the open middle of the layout.
  const sameSide=(a.x<innerWidth/2)===(b.x<innerWidth/2)
  const side=sameSide?(a.x<innerWidth/2?1:-1):(b.x>=a.x?1:-1),endSide=sameSide?side:-side
  const start=edge(a,side,0,guideWidth/2),end=edge(b,endSide,0,guideWidth/2)
  const span=Math.hypot(end.x-start.x,end.y-start.y)
  const reach=sameSide?Math.min(115,36+span*.2):Math.min(320,span*.36)
  const lift=sameSide?0:Math.min(64,span*.09,Math.max(0,Math.min(start.y,end.y)-20))
  return curve([start,{x:start.x+side*reach,y:start.y-lift},{x:end.x+endSide*reach,y:end.y-lift},end])
}
type Guide=ReturnType<typeof curve>

function chevrons(route:Guide,time:number){
  const {points,distances,length}=route
  const step=23,margin=1,phase=(time*.075)%step
  const marks:string[]=[]
  let sample=1
  // The drag cable and the actual target link use the same arc-length spacing.
  for(let at=margin+phase;at<=length-margin;at+=step){
    const scale=Math.min(1,(at-margin+2)/7,(length-margin-at+2)/7)
    if(scale<.35)continue
    while(sample<distances.length-1&&distances[sample]<at)sample++
    const prev=distances[sample-1],next=distances[sample]
    const t=(sample-1+(at-prev)/Math.max(next-prev,1e-9))/(distances.length-1)
    const {x:cx,y:cy,vx,vy}=curvePoint(points,t),norm=Math.hypot(vx,vy)
    if(norm<1e-6)continue
    const ux=vx/norm,uy=vy/norm,depth=6*scale,height=8*scale
    marks.push(`M${cx-ux*depth-uy*height} ${cy-uy*depth+ux*height} L${cx+ux*depth} ${cy+uy*depth} L${cx-ux*depth+uy*height} ${cy-uy*depth-ux*height}`)
  }
  return marks.join(' ')
}

// Only identities and the allowed target kinds cross the boundary into the UI.
type DropZone={element:HTMLElement;accept:(id:string)=>boolean;drop:(id:string)=>void}
export function attachAiming(root:HTMLElement,cards:Aim[],commit:(source:string,target:string)=>string|false|void,renderCard?:(id:string,expanded:boolean)=>string,zone?:DropZone){
  const controller=new AbortController()
  const signal=controller.signal
  const nodes=new Map(Array.from(root.querySelectorAll<HTMLElement>('[data-aim]'),el=>[el.dataset.aim!,el] as const))
  const sources=new Map(cards.map(c=>[c.id,c]))
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.classList.add('aimArrow')
  svg.setAttribute('aria-hidden','true')
  svg.innerHTML=`
    <g fill="none" stroke-linecap="round">
      <path class="aimTrackHalo" stroke="white" opacity=".6"/>
      <path class="aimTrack" stroke="currentColor" opacity=".42"/>
      <path class="aimGuideHalo" stroke="white" stroke-width="8" stroke-linejoin="round"/>
      <path class="aimGuide" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>
    </g>`
  const [lines]=Array.from(svg.children)
  const [trackHalo,track,guideHalo,guide]=Array.from(lines.children)
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  let guideRoute:Guide|undefined,guideFrame:number|undefined
  function paintGuide(time:number){
    if(!guideRoute)return
    const d=chevrons(guideRoute,reducedMotion.matches?200:time)
    guideHalo.setAttribute('d',d);guide.setAttribute('d',d)
  }
  function tickGuide(time:number){
    guideFrame=undefined
    if(!guideRoute)return
    paintGuide(time)
    if(!reducedMotion.matches)guideFrame=window.requestAnimationFrame(tickGuide)
  }
  function showGuide(route:Guide){
    if(route.length<20||route.width<24){stopGuide();return}
    guideRoute=route
    paintGuide(performance.now())
    if(!reducedMotion.matches&&guideFrame===undefined)guideFrame=window.requestAnimationFrame(tickGuide)
  }
  function stopGuide(){
    if(guideFrame!==undefined)window.cancelAnimationFrame(guideFrame)
    guideFrame=undefined;guideRoute=undefined
    guideHalo.removeAttribute('d');guide.removeAttribute('d')
  }
  const ghost=document.createElement('div')
  ghost.setAttribute('aria-hidden','true')
  const receipt=document.createElement('div'),receiptTitle=document.createElement('strong'),receiptDetail=document.createElement('span')
  receipt.className='tripDropReceipt';receipt.setAttribute('role','status');receipt.append(receiptTitle,receiptDetail)
  receiptTitle.textContent='目标已指定'
  let confirmed:HTMLElement|undefined,receiptTimer:number|undefined,gx=0,gy=0,ghostAngle=0,ghostSide=1
  let current:Aim|undefined,expanded:Aim|undefined,pointer:number|undefined,hit:HTMLElement|undefined
  let x=0,y=0,drag=false,expandedSmall=''

  // The actual card keeps its identity and handlers. Its small slot stays in the hand.
  function fold(useCurrent=true){
    if(!expanded)return
    const card=expanded,el=nodes.get(card.id)!
    expanded=undefined
    el.removeAttribute('data-expanded');el.setAttribute('aria-expanded','false')
    el.style.removeProperty('left');el.style.removeProperty('top');el.style.removeProperty('visibility')
    if(renderCard)el.innerHTML=useCurrent?renderCard(card.id,false):expandedSmall
    expandedSmall=''
  }
  function positionExpanded(){
    if(!expanded)return
    const el=nodes.get(expanded.id)!,slot=el.parentElement
    if(!el.isConnected||!slot){fold(false);return}
    const r=slot.getBoundingClientRect(),pane=slot.closest('.side')?.getBoundingClientRect()
    if(pane&&pane.width>0&&(r.bottom<pane.top||r.top>pane.bottom||r.right<pane.left||r.left>pane.right)){fold();return}
    el.style.visibility='hidden'
    const ratio=window.devicePixelRatio||1,align=(value:number)=>Math.round(value*ratio)/ratio
    const size=el.getBoundingClientRect(),margin=8+.5/ratio,w=el.offsetWidth||size.width,h=el.offsetHeight||size.height
    // Reserve the entire resting tilt, so hovering does not shift the card or clip its corners.
    const tilt=Math.abs(parseFloat(getComputedStyle(el).getPropertyValue('--trip-open-tilt'))||2.4)*Math.PI/180
    const outerW=w*Math.cos(tilt)+h*Math.sin(tilt),outerH=h*Math.cos(tilt)+w*Math.sin(tilt)
    const fit=(anchor:number,envelope:number,limit:number)=>envelope+2*margin>limit?limit/2:
      Math.min(Math.max(anchor,margin+envelope/2),limit-margin-envelope/2)
    const left=fit(r.left+r.width/2,outerW,innerWidth)-w/2
    const top=fit(r.top+r.height/2,outerH,innerHeight)-h/2
    // Avoid adding a fractional device-pixel translation to the intended rotation.
    el.style.left=align(left)+'px';el.style.top=align(top)+'px';el.style.visibility=''
  }
  function expand(card:Aim){
    if(!renderCard||expanded===card)return
    fold()
    const el=nodes.get(card.id)!
    expandedSmall=el.innerHTML
    expanded=card;el.setAttribute('data-expanded','true');el.setAttribute('aria-expanded','true')
    el.innerHTML=renderCard(card.id,true)
    positionExpanded()
  }
  function cardFrom(target:EventTarget|null){
    const el=target instanceof Element?target.closest<HTMLElement>('[data-aim]'):null
    return el&&nodes.get(el.dataset.aim!)===el?sources.get(el.dataset.aim!):undefined
  }

  const frame=(node:HTMLElement):CardFrame=>{
    const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
    // Browser computed matrices include the card's current rotation/scale, even during a transition.
    if(node.classList.contains('tripCard')&&node.offsetWidth&&node.offsetHeight){
      const transform=getComputedStyle(node).transform
      if(transform.startsWith('matrix(')){
        const [a,b,c,d]=transform.slice(7,-1).split(',').map(Number)
        return {x,y,w:node.offsetWidth*Math.hypot(a,b),h:node.offsetHeight*Math.hypot(c,d),angle:Math.atan2(b,a)}
      }
    }
    return {x,y,w:r.width,h:r.height,angle:0}
  }
  function carry(card:Aim){
    const source=nodes.get(card.id)!
    ghost.className='actionTile tripCard tripDragGhost'+(source.classList.contains('rare')?' rare':'')
    ghost.dataset.stat=source.dataset.stat??''
    const tilt=getComputedStyle(source).getPropertyValue('--trip-tilt')||'4deg'
    ghost.style.setProperty('--trip-tilt',tilt)
    ghostAngle=(parseFloat(tilt)||0)*Math.PI/180
    // Keep the copy on the same side of the pointer for the entire drag, then clamp at the edge.
    ghostSide=x<innerWidth/2?1:-1
    ghost.innerHTML=renderCard?renderCard(card.id,false):source.innerHTML
    source.classList.add('aimDragging')
    document.body.append(ghost)
  }
  function positionGhost(){
    const gap=13,margin=8,ratio=window.devicePixelRatio||1
    const left=ghostSide>0?x+gap:x-gap-98
    gx=Math.round(Math.min(Math.max(margin,left),Math.max(margin,innerWidth-98-margin))*ratio)/ratio
    gy=Math.round(Math.min(Math.max(margin,y-60),Math.max(margin,innerHeight-120-margin))*ratio)/ratio
    ghost.style.left=gx+'px';ghost.style.top=gy+'px'
  }
  function clearReceipt(){
    if(receiptTimer!==undefined)window.clearTimeout(receiptTimer)
    receiptTimer=undefined;receipt.remove();confirmed?.classList.remove('aimConfirmed');confirmed=undefined
  }
  function showReceipt(target:HTMLElement,preview?:string){
    clearReceipt()
    if(!target.isConnected)return
    confirmed=target;target.classList.add('aimConfirmed')
    receiptDetail.textContent=preview?preview+' · 待执行':'等待 Click 执行'
    receipt.style.visibility='hidden';receipt.style.left='0px';receipt.style.top='0px'
    document.body.append(receipt)
    const r=target.getBoundingClientRect(),size=receipt.getBoundingClientRect(),margin=8
    receipt.style.left=Math.min(Math.max(margin,r.left+(r.width-size.width)/2),Math.max(margin,innerWidth-size.width-margin))+'px'
    receipt.style.top=(r.top-size.height-6>=margin?r.top-size.height-6:Math.min(innerHeight-size.height-margin,r.bottom+6))+'px'
    receipt.style.visibility=''
    receiptTimer=window.setTimeout(clearReceipt,850)
  }
  function draw(to?:HTMLElement){
    if(!current)return
    const from=nodes.get(current.id)!,carrying=ghost.isConnected
    if((to&&(to===from||to===nodes.get(current.owner)))||(!to&&!carrying)){stopGuide();svg.remove();return}
    const a=frame(from)
    const route=to?targetCurve(a,frame(to)):cable(a,{x:gx+49,y:gy+60,w:98,h:120,angle:ghostAngle})
    if(!route){stopGuide();svg.remove();return}
    trackHalo.setAttribute('d',route.d);track.setAttribute('d',route.d)
    trackHalo.setAttribute('stroke-width',String(route.width))
    track.setAttribute('stroke-width',String(Math.max(1,route.width-3)))
    svg.style.opacity=String(route.opacity)
    showGuide(route)
    svg.classList.toggle('carrying',carrying)
    svg.classList.toggle('locked',drag&&!!to)
    if(!svg.isConnected)document.body.append(svg)
  }
  function clearAim(){
    zone?.element.classList.remove('dropReady','dropOver')
    const old=pointer
    pointer=undefined;current=undefined;hit=undefined;drag=false
    if(old!==undefined&&root.hasPointerCapture?.(old))root.releasePointerCapture(old)
    stopGuide();svg.remove();ghost.remove();ghost.replaceChildren()
    nodes.forEach(el=>el.classList.remove('aimSource','aimLegal','aimHit','aimDragging'))
  }
  function paintCandidates(card:Aim,enabled:boolean){
    nodes.forEach((el,id)=>el.classList.toggle('aimLegal',enabled&&accepts(card,id,sources.has(id))))
  }
  function preview(card:Aim){
    clearAim()
    current=card
    nodes.get(card.id)!.classList.add('aimSource')
    // Preview the same candidate set used by the drag interaction, even for a fixed intention.
    paintCandidates(card,true)
    const to=nodes.get(card.target)
    if(to){to.classList.add('aimHit');draw(to)}
  }

  window.addEventListener('pointerdown',e=>{clearReceipt();if(!cardFrom(e.target)){clearAim();fold()}},{capture:true,signal})
  // Keyboard/programmatic clicks need no synthetic pointer gesture.
  window.addEventListener('click',e=>{
    if(e.detail!==0)return
    const card=cardFrom(e.target)
    if(card){
      if(current&&current!==card&&pointer===undefined)clearAim()
      expand(card)
      if(current===card&&pointer===undefined)preview(card)
    }else{clearReceipt();clearAim();fold()}
  },{capture:true,signal})

  for(const card of cards){
    const el=nodes.get(card.id)
    if(!el)continue
    el.addEventListener('pointerenter',()=>{if(pointer===undefined)preview(card)},{signal})
    el.addEventListener('pointerleave',()=>{if(pointer===undefined&&current===card)clearAim()},{signal})
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||pointer!==undefined)return
      e.preventDefault()
      preview(card)
      pointer=e.pointerId;x=e.clientX;y=e.clientY
      root.setPointerCapture?.(pointer)
    },{signal})
    el.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault()
        if(current&&current!==card&&pointer===undefined)clearAim()
        expand(card)
        if(current===card&&pointer===undefined)preview(card)
      }
    },{signal})
  }
  function move(e:PointerEvent){
    if(pointer!==e.pointerId||!current)return
    if(!drag){
      if(Math.hypot(x-e.clientX,y-e.clientY)<5)return
      drag=true
      if(expanded&&expanded!==current)fold()
      if(zone?.accept(current.id))zone.element.classList.add('dropReady')
      nodes.forEach(el=>el.classList.remove('aimHit'))
      paintCandidates(current,current.movable)
      if(current.movable||zone?.accept(current.id))carry(current)
    }
    if(!current.movable&&!zone?.accept(current.id)){stopGuide();svg.remove();return}
    x=e.clientX;y=e.clientY;positionGhost()
    const under=document.elementFromPoint(x,y)
    const over=!!zone&&zone.element.classList.contains('dropReady')&&!!under&&zone.element.contains(under)
    zone?.element.classList.toggle('dropOver',over)
    const node=under?.closest<HTMLElement>('[data-aim]')
    hit?.classList.remove('aimHit')
    hit=node&&nodes.get(node.dataset.aim!)===node&&node.classList.contains('aimLegal')?node:undefined
    hit?.classList.add('aimHit')
    // Until a legal drop is identified, guide the carried copy. Then attach to the actual target.
    const destination=over?zone!.element:hit
    ghost.classList.toggle('aimTargetLocked',!!destination)
    draw(destination)
  }
  window.addEventListener('pointermove',move,{signal})
  window.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointer||!current)return
    move(e)
    const card=current,id=card.id,targetNode=hit,target=targetNode?.dataset.aim,drop=zone?.element.classList.contains('dropOver'),wasDrag=drag
    clearAim()
    if(!wasDrag){expand(card);preview(card);return}
    if(drop){fold();zone?.drop(id)}
    else if(target&&targetNode){
      const result=commit(id,target)
      if(result!==false&&!signal.aborted){
        if(expanded===card)fold()
        showReceipt(targetNode,typeof result==='string'?result:undefined)
      }
    }
  },{signal})
  const cancel=(e:PointerEvent)=>{if(e.pointerId===pointer)clearAim()}
  root.addEventListener('lostpointercapture',cancel,{signal})
  window.addEventListener('pointercancel',cancel,{signal})
  window.addEventListener('blur',()=>{clearReceipt();clearAim();fold()},{signal})
  const relocate=()=>{clearReceipt();clearAim();positionExpanded()}
  window.addEventListener('resize',relocate,{signal})
  window.addEventListener('scroll',relocate,{signal,capture:true})
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&(pointer!==undefined||expanded)){e.stopPropagation();clearReceipt();clearAim();fold()}
  },{signal,capture:true})
  return ()=>{controller.abort();clearReceipt();clearAim();fold(false)}
}
