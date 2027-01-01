import {quote,units,type World} from './engine'
import {icon as i} from './art'
import type {Service,Spot,SpotId} from './spots'

const esc=(s:string)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const num=(n:number)=>n.toLocaleString('en-US')
const svg=(cls:string,box:string,inner:string)=>`<svg class="${cls}" aria-hidden="true" focusable="false" viewBox="${box}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`

/* Four views of two places, drawn from the vocabulary of the story itself. No external artwork or IDs. */
export function locationArt(b:number,area:number):string{
 const dusk=Boolean(b),milk=dusk?'#d8e7f7':'#fcfcf0',sky=dusk?'#7895bc':'#a5dcea'
 const accent=dusk?'#8fc1e6':'#91c0ca',beam=dusk?'#fce5a0':'#fffafa'
 if(area===3)return svg('sky locationArt','0 0 420 152',`<path fill="${sky}" d="M0 0H420V152H0Z"/><path d="M0 152L142 30H280L420 152" fill="${accent}"/><path d="M142 30H280V152H142Z" fill="${milk}"/><path d="M0 16L142 30V152H0ZM420 16L280 30V152H420Z" fill="${beam}"/><g fill="#6e99ba"><path d="M18 40L126 53V108L18 132ZM402 40L296 53V108L402 132Z"/><rect x="184" y="46" width="54" height="82" rx="2"/></g><path d="M194 58h34v58h-34z" fill="${milk}"/><path d="M0 151L142 112M420 151L280 112" stroke="#fff" stroke-width="2"/><circle cx="211" cy="16" r="6" fill="#eaf6ff"/>`)
 if(area===4)return svg('sky locationArt','0 0 420 152',`<path fill="${sky}" d="M0 0H420V152H0Z"/><path d="M0 74Q110 55 202 84T420 74V152H0Z" fill="#8dc8d8"/><path d="M0 108Q120 91 228 115T420 99" stroke="#d8f5f8" stroke-width="3" fill="none"/><path d="M0 126Q130 116 280 143L420 130V152H0Z" fill="#82bcae"/><path d="M0 70Q65 34 140 55" stroke="#eaf8fb" stroke-width="16" fill="none"/><g fill="${milk}" stroke="#6d98a4"><path d="M266 104l22-20 24 20-23 12z"/><path d="M288 84v-17l15 20z"/></g><circle cx="343" cy="32" r="19" fill="${beam}"/>`)
 if(area===5)return svg('sky locationArt','0 0 420 152',`<path fill="${sky}" d="M0 0H420V152H0Z"/><path d="M0 110L420 74V152H0Z" fill="${accent}"/><rect x="108" y="25" width="216" height="95" rx="3" fill="${milk}"/><rect x="128" y="42" width="176" height="58" rx="2" fill="#8aaec4"/><g fill="#f8fcff"><path d="M142 53h34v33h-34zM190 48h39v40h-39zM242 58h38v28h-38z"/></g><g stroke="#edb0ad" stroke-width="2"><path d="M150 64h18m-18 7h14m48-8h-13m-8 7h26"/></g><path d="M126 116L98 152M302 115L329 152" stroke="#708da4" stroke-width="4"/><path d="M30 35l35 9v34l-35-9zM340 33l38-10v35l-38 13z" fill="${beam}"/>`)
 if(area===2)return svg('sky locationArt','0 0 420 152',`<path fill="${sky}" d="M0 0h420v152H0z"/><path d="M0 107l49-15 45 6 71-19 58 7 59-20 138 10v76H0z" fill="${accent}"/><path fill="${milk}" d="M198 43l136-16 46 18v76l-182 12z"/><path fill="#567b9c" d="M192 42l140-18 52 17-5 7-49-15-137 17zM211 66l99-12v9l-99 12zM211 88l99-12v9l-99 12z"/><path fill="${beam}" d="M325 71h31v50h-31z"/><path d="M238 152l86-30h32l-49 30" fill="#e9dfc7"/><text x="218" y="111" font-family="sans-serif" font-size="10" fill="#36536e" letter-spacing="3">SCHALE</text>`)
 const top=area===0
  ?`<path fill="${sky}" d="M0 0H420V134H0Z"/><path fill="#fff" opacity=".22" d="M0 0H420L315 95H0Z"/>
    <path fill="${milk}" opacity=".88" d="M86 0H412V78H86ZM86 41H412V46H86"/>
    <path fill="#668caa" opacity=".85" d="M86 2H91V78H86ZM149 2H154V78H149ZM220 2H225V78H220ZM293 2H298V78H293ZM363 2H368V78H363ZM84 76H420V83H84Z"/>
    <g opacity=".62" fill="${accent}"><path d="M154 49L181 42V76H154ZM180 35L213 20V76H180ZM233 42L271 35V76H233ZM315 27L350 38V76H315ZM369 30L404 45V76H369Z"/></g>
    <path fill="${dusk?'#617fa0':'#b8d4d2'}" d="M0 86H420V152H0Z"/>
    <path d="M0 101H420M30 124H390M160 87L76 152M271 87L353 152" stroke="#f1f7fb" opacity=".4" fill="none"/>
    <g stroke="#506983" stroke-width="1.4" stroke-linejoin="round">
     <path d="M202 101L254 78 397 95 347 124Z" fill="${milk}"/><path d="M202 101V108L347 133V124ZM347 124L397 95V104L347 133Z" fill="#a9c0ce"/>
     <path d="M221 110V152M367 122V152M384 110V152" fill="none" stroke-width="3.8"/>
     ${dusk
       ?'<path d="M258 69H331V101H258Z" fill="#647f9a"/><rect x="264" y="75" width="43" height="17" rx="2" fill="#c7edd8"/><path d="M267 85h7l5-6 6 9 5-3h12" fill="none" stroke="#328f86"/><circle cx="318" cy="82" r="5" fill="#fce5a0"/><path d="M313 92H326M303 69L310 18" fill="none"/>'
       :'<path d="M247 77L278 62 328 75 299 94Z" fill="#d5edf5"/><path d="M247 77V93L299 110V94L328 75V92L299 110Z" fill="#5d9dc8"/><path d="M263 85L284 91V99L263 93Z" fill="#294561"/><path d="M260 69L263 42 294 49 293 80Z" fill="#fff"/><path d="M267 50L286 55M267 58L284 62" stroke="#a3c8d8"/>'}
     <path d="M352 95V64M342 95H364" fill="none" stroke-width="3.5"/><rect x="346" y="45" width="13" height="25" rx="5" fill="#526d8a"/><path d="M342 59V62Q352 80 363 62V59" fill="none"/>
     ${dusk?'<path d="M205 97L244 92 260 102 223 110Z" fill="#eaf2f7"/><path d="M216 99L242 96" stroke="#79aebf"/>':'<path d="M347 105L375 93 392 99 364 113Z" fill="#fffef4"/><path d="M355 104L375 96M359 108L382 99" stroke="#a1c3d0"/>'}
    </g><path d="M180 0L96 152H175L262 0Z" fill="${beam}" opacity=".14"/> `
  :`<path fill="${sky}" d="M0 0H420V152H0Z"/><circle cx="361" cy="32" r="20" fill="${beam}" opacity=".85"/>
    <path fill="${milk}" opacity=".64" d="M45 28Q69 11 87 28Q111 0 142 27Q165 18 179 37H45ZM261 20Q278 11 293 20Q309 6 326 20Z"/>
    <path fill="${accent}" d="M0 83Q96 60 185 85T420 63V152H0Z"/>
    <path d="M0 106L420 95V152H0Z" fill="${dusk?'#7596ac':'#c9e2db'}"/><path d="M50 152L196 111H420L277 152Z" fill="${milk}"/>
    <g stroke="#6a8496" stroke-width="1.8" stroke-linejoin="round">
     <path d="M155 36H209V111H155ZM199 25H214V39H150V31H199Z" fill="#edf4f5"/>
     <path d="M366 31H420V108H366ZM361 25H420V37H361Z" fill="#edf4f5"/>
     <path d="M209 45H366V62H209Z" fill="#d5e4e9"/>
     <path d="M222 62V104M243 62V104M264 62V104M285 62V104M306 62V104M327 62V104M348 62V104M210 104H367" stroke="#84a4b5" fill="none"/>
     <path d="M258 50H316" stroke="${dusk?'#fff6c4':'#448daf'}" stroke-width="3"/>
     <path d="M296 82L334 62 379 73 336 94Z" fill="#779fb7"/><path d="M303 83V119L337 134V94ZM337 94L373 78V116L337 134Z" fill="${milk}"/><path d="M313 92L331 100V117L313 110Z" fill="${dusk?'#ffe8aa':'#9dd3e4'}"/><path d="M345 100L364 90V113L345 122Z" fill="${dusk?'#ffda86':'#bce7ec'}"/>
     <path d="M275 129V65M265 74H289M269 66H285" fill="none" stroke-width="2.4"/>
     ${dusk?'<rect x="265" y="56" width="24" height="17" rx="2" fill="#ffdf91"/><path d="M242 91H274V109H242Z" fill="#7183aa"/><path d="M247 97H268" stroke="#e8ebf6"/>':'<rect x="265" y="56" width="24" height="17" rx="2" fill="#e6f7fb"/><path d="M382 143H407M394 141V124" fill="none" stroke="#6b9a89" stroke-width="3"/><ellipse cx="394" cy="118" rx="19" ry="16" fill="#8ac0b1" stroke="none"/>'}
    </g>`
 return `<svg class="sky locationArt" viewBox="0 0 420 152" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">${top}</svg>`
}

/* A device looks like itself, not like a generic document icon. Each miniature shares the same ground plane and outline. */
export function facilityArt(id:SpotId,b:number):string{
 let body=''
 if(id==='terminal')body='<path d="M15 10H58L65 17V47H15Z" fill="#c5dce7"/><rect x="20" y="15" width="36" height="26" rx="3" fill="#466b84"/><path d="M25 21H51V34H25Z" fill="#b7efcf"/><path d="M25 21L38 29 51 21" fill="none"/><path d="M18 47H61L69 55H10Z" fill="#f1f8fc"/><path d="M23 51H55" fill="none"/>'
 else if(id==='desk')body=b
  ?'<path d="M9 22L54 13 71 22 24 32Z" fill="#d9f1ef"/><path d="M9 22V49L24 59V32L71 22V49L24 59Z" fill="#8bbec8"/><rect x="30" y="31" width="31" height="13" rx="2" fill="#294561"/><path d="M33 38h23M33 42h16" stroke="#d9efb0"/><path d="M12 8V24" stroke-width="2"/><circle cx="65" cy="48" r="3.2" fill="#ffe294"/><path d="M34 14L38 4H58L61 16" fill="#ecf6fa"/>'
  :'<path d="M10 28L50 15 72 27 33 43Z" fill="#dfedf5"/><path d="M10 28V46L33 59V43L72 27V46L33 59Z" fill="#83b6d4"/><path d="M16 35L31 43V52L16 44Z" fill="#294561"/><path d="M23 30L19 8 51 15 55 38Z" fill="#fefdf8"/><path d="M24 16L47 21M26 22L49 28" stroke="#77aecb"/><path d="M35 47L11 40 4 47 28 57Z" fill="#fdfdf5"/><circle cx="65" cy="35" r="3.2" fill="#ffe294"/>'
 else if(id==='press')body=b
  ?'<path d="M9 15L54 7 71 35 25 46Z" fill="#628eb4"/><path d="M14 19L51 12 64 33 28 41Z" fill="#315e92"/><path d="M27 16L40 38M40 14L53 36M21 30L58 22" stroke="#b2d3f0"/><path d="M40 46V53L59 59M40 53L19 59" fill="none" stroke-width="3"/>'
  :'<path d="M12 30L54 16 73 26 32 40Z" fill="#e8f6fa"/><path d="M12 30V49L32 61V40L73 26V46L32 61Z" fill="#67aeb9"/><ellipse cx="51" cy="22" rx="12" ry="6" fill="#cde5ea"/><path d="M40 22V40M62 22V34" fill="none" stroke-width="3"/><path d="M11 44L35 53 25 62 3 51Z" fill="#fafcf8"/><circle cx="65" cy="34" r="3.4" fill="#ffe294"/>'
 else if(id==='roll')body=b
  ?'<path d="M11 25L45 11 72 24 38 39Z" fill="#d8eef3"/><path d="M11 25V49L38 63V39L72 24V50L38 63Z" fill="#86bbcf"/><path d="M43 39L66 30V47L43 56Z" fill="#496e91"/><path d="M48 41L61 36M48 46L61 41M48 51L61 46" stroke="#ecf7fc"/><path d="M30 30V2H35V27M25 13H40" fill="#dbeaf0"/><path d="M21 36L28 41 25 46 20 43Z" fill="#ffdf87"/>'
  :'<path d="M7 30L50 15 74 26 31 43Z" fill="#c4deea"/><path d="M7 30V52L31 64V43L74 26V49L31 64Z" fill="#a3a9d5"/><circle cx="26" cy="24" r="13" fill="#fafcf8"/><path d="M26 11L48 5Q61 8 61 19L39 30" fill="#d0e2ec"/><circle cx="26" cy="24" r="4" fill="#8eaac5"/><path d="M26 37L47 44 36 58 15 49Z" fill="#fafcf8"/><path d="M24 44L39 49" stroke="#7eabc1"/>'
 else if(id==='watch')body='<path d="M12 25L39 9 72 22 42 40Z" fill="#5d9cbc"/><path d="M17 27V51L42 63V39L67 25V51L42 63Z" fill="#e9f1eb"/><path d="M21 35L37 42V55L21 48Z" fill="#a1d8de"/><path d="M47 42L60 34V49L47 56Z" fill="#fce2a0"/><path d="M5 50V21M5 28H20" fill="none" stroke-width="2.6"/>'
 else if(id==='district-gate')body='<path d="M10 49L40 37L68 48L40 63Z" fill="#c7e4ef"/><path d="M15 16L27 9V47L15 54ZM55 16L67 10V48L55 55Z" fill="#92bdd0"/><path d="M15 16L55 16 67 10 27 9Z" fill="#eef8fa"/><path d="M26 22h30v8H26z" fill="#4e93bf"/><path d="M34 47l8 3-8 4M42 50H55" fill="none" stroke-width="2"/>'
 else if(id==='district-desk')body='<path d="M12 43L38 29L65 43L38 57Z" fill="#e8d6bb"/><path d="M12 43V49L38 63V57L65 43V49L38 63Z" fill="#bfa88b"/><path d="M15 8L61 17V47L15 38Z" fill="#95c4d3"/><path d="M21 16l17 3v14l-17-3zM43 21l12 3v13l-12-3z" fill="#fcfbef"/><path d="M24 22l11 2M45 26l7 2" stroke="#7ea0b4"/>'
 else if(id==='lost')body='<path d="M8 35L42 21 74 34 42 48Z" fill="#a1c0c5"/><path d="M8 35L13 56 42 65V48L74 34 68 53 42 65Z" fill="#d8a77c"/><path d="M15 43L40 53M17 50L40 59M48 49L66 41M48 55L64 47" stroke="#a7795f"/><path d="M22 29L36 23 52 29 36 37Z" fill="#ffe6a6"/><path d="M44 22L57 13 66 25 52 35Z" fill="#94bdd9"/><circle cx="35" cy="33" r="4" fill="#edf8f7"/>'
 else body='<path d="M12 24L38 11 67 23 41 37Z" fill="#e5eff5"/><path d="M12 24V49L41 64V37L67 23V49L41 64Z" fill="#accdd6"/><path d="M8 28L40 43 70 27 71 17 42 29 8 15Z" fill="#f4f6ef"/><path d="M8 28L16 32 18 19 8 15ZM26 37L34 41 36 26 28 23ZM48 39L56 35 57 22 49 25ZM64 31L70 27 71 17 65 20Z" fill="#79b8c8"/><path d="M20 38L35 45V55L20 48Z" fill="#7da6b2"/><path d="M47 46L60 40V54L47 60Z" fill="#f7e2a2"/>'
 return svg('facilityArt','0 0 80 70',`<ellipse cx="40" cy="61" rx="36" ry="7" fill="#8bb1c1" opacity=".22"/><g stroke="#547084" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${body}</g>`)
}

function serviceIcon(id:string){
 return ({story:'chat',collect:'paper',tune:'mic',park:'plane',contacts:'mail',map:'pin',post:'check',store:'shop',inspect:'bag',returnFound:'check',districtRoam:'pin',dailyChat:'chat'} as Record<string,string>)[id]||'right'
}
export function serviceButton(s:Spot,k:Service,b:number,area:number,full=false){
 const reason=k.reason?esc(k.reason):''
 return '<button type="button" data-act="svc:'+b+':'+area+':'+s.id+':'+k.id+'" class="serviceLink slantButton" '+(reason?'disabled title="'+reason+'"':'')+'>'+i(serviceIcon(k.id))+'<span class="serviceVerb">'+esc(k.label)+'</span>'+((full||reason||k.id==='post')?'<small class="serviceReason">'+reason+'</small>':'')+'</button>'
}
export function levelLabel(s:Spot){return s.level!==undefined?'<span class="spotLevel">Lv.'+num(s.level)+'</span>':''}
export function facilityDetail(s:Spot,b:number,area:number){
 return '<div class="facilityDetail"><div class="facilityDetailHead">'+facilityArt(s.id,b)+'<div><h3 class="spotHeading"><b>'+esc(s.name)+'</b>'+levelLabel(s)+'</h3><p>'+esc(s.blurb)+'</p></div></div>'+
 (s.production!==undefined?'<div class="facilityOutput"><div><small>当前产出</small><strong>+'+num(s.production*(s.level??0))+' '+units[b]+' /s</strong></div><div><small>每提升一级</small><strong>+'+s.production+' /s</strong></div></div>':'')+
 (s.services.length?'<h3>在这里</h3><div class="areaServiceLinks">'+s.services.map(k=>serviceButton(s,k,b,area,true)).join('')+'</div>':'<p class="quiet">在右侧设施栏提升等级，增加自动产出。</p>')+'</div>'
}
export function facilityRow(s:Spot,b:number,w:World,selected=false):string{
 const productive=s.index!==undefined
 const desc=productive?(s.level?'每级 +'+s.production+' /s':'尚未启用 · 每级 +'+s.production+' /s'):(s.id==='watch'?'物资签收与指路':s.id==='terminal'?'收信与签退':s.id==='lost'?'查看与归还物品':s.id==='district-gate'?'区域漫游入口':s.id==='district-desk'?'当地故事与闲聊':'兑换练习用品')
 const price=productive?'<div class="spotPurchase"><button type="button" class="price slantButton" data-act="buy'+s.index+'">'+i(b?'bolt':'paper')+'<span data-cost="'+s.index+'"></span></button><small data-deficit="'+s.index+'"></small></div>':'<b class="serviceBadge">公共服务</b>'
 return '<div data-spot="'+s.id+'" class="spotRow '+(productive?'productionSpot':'publicSpot')+'"><div class="spotLine"><button type="button" data-act="spot:'+s.id+'" class="spotName"'+(selected?' aria-current="true"':'')+'><span class="spotSymbol">'+facilityArt(s.id,b)+'</span><span><span class="spotHeading"><b>'+esc(s.name)+'</b>'+levelLabel(s)+'</span><small>'+esc(desc)+'</small></span>'+i('right')+'</button>'+'</div><div class="spotActions">'+(s.services.length?'<div class="spotLinks">'+s.services.map(k=>serviceButton(s,k,b,w.area,true)).join('')+'</div>':'')+price+'</div></div>'
}

export function updatePrices(scope:ParentNode,w:World,b:number){
 scope.querySelectorAll<HTMLElement>('[data-cost]').forEach(el=>{
  const j=Number(el.dataset.cost),{n,price}=quote(w,j),can=n>0&&w.stock>=price,need=Math.max(0,price-w.stock)
  const quantity=n||1, label=num(price)+(w.batch!==1?' · +'+quantity+'级':'')
  if(el.textContent!==label)el.textContent=label
  const button=el.closest('button')
  if(button){
   if(button.disabled===can)button.disabled=!can
   button.classList.toggle('can',can)
   const label='提升 '+quantity+' 级，价格 '+num(price)+' '+units[b]+(can?'':'；还差 '+num(need))
   if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label)
  }
  const deficit=scope.querySelector<HTMLElement>('[data-deficit="'+j+'"]')
  if(deficit){const label=can?'':'还差 '+num(need)+' '+units[b];if(deficit.textContent!==label)deficit.textContent=label;deficit.hidden=can}
 })
}
export function protocolFeature(w:World,b:number){
 return '<div class="feature protocolFeature"><div class="protocolArt">'+facilityArt('terminal',b)+i('graph')+facilityArt('watch',b)+'</div><small>校内联络</small><h2>远程联络协议</h2><p>把校门值班亭接入广播室：在校门口也能签退、撤离本轮。</p>'+(w.protocol?'<strong>'+i('check')+' 已接通</strong>':'<div class="protocolAction"><button type="button" class="price slantButton" data-act="protocol">'+i(b?'bolt':'paper')+' 接通 · 12</button><small data-protocol-gap></small></div>')+'</div>'
}
export function updateProtocol(scope:ParentNode,w:World,b:number){
 const button=scope.querySelector<HTMLButtonElement>('button[data-act="protocol"]')
 const gap=scope.querySelector<HTMLElement>('[data-protocol-gap]')
 if(button){const can=!w.protocol&&w.stock>=12;if(button.disabled===can)button.disabled=!can;button.classList.toggle('can',can);const label=w.protocol?'已接通':can?'可接通':'还差 '+num(12-w.stock)+' '+units[b];if(gap&&gap.textContent!==label)gap.textContent=label}
}
export function updatePost(scope:ParentNode,w:World,b:number){
 scope.querySelectorAll<HTMLButtonElement>('[data-act$=":post"]').forEach(el=>{
  const disabled=!w.posted&&w.stock<20
  if(el.disabled!==disabled)el.disabled=disabled
  const reason=disabled?'还差 '+num(20-w.stock)+' '+units[b]:''
  if(el.title!==reason)el.title=reason
  const s=el.querySelector('.serviceReason');if(s&&s.textContent!==reason)s.textContent=reason
 })
}
export function updateFacilityPrices(scope:ParentNode,w:World,b:number){updatePrices(scope,w,b);updateProtocol(scope,w,b);updatePost(scope,w,b)}

/* Site services are read-only projections of the same facility/service list. No alternate write path. */
export function areaServices(here:Spot[],b:number,area:number){
 return here.filter(s=>s.services.length).map(s=>'<article class="areaServiceCard '+(s.id==='desk'||s.id==='watch'?'majorService':'')+'"><div class="serviceCardHead">'+facilityArt(s.id,b)+'<div><h4 class="spotHeading">'+esc(s.name)+levelLabel(s)+'</h4><p>'+esc(s.blurb)+'</p></div></div><div class="areaServiceLinks">'+s.services.map(k=>serviceButton(s,k,b,area,true)).join('')+'</div></article>').join('')
}
