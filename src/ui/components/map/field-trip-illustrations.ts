/** Production copies of Afterclass's small print illustrations; the prototype is not a runtime dependency.
 * Authored portraits always win. Only the stock route knows its prop art; mods get the appropriate neutral glyph. */
const symbols = {
 chat:'M3 4h18v13H11l-6 4v-4H3Zm4 5h10M7 13h6',
 bag:'M4 21V10q0-5 8-5t8 5v11Zm5-16V2h6v3M8 21v-7h8v7M9 10h6',
 aim:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6',
 gate:'M3 22V7h3v15ZM18 22V7h3v15ZM6 11q6-6 12 0v9H6Zm4-1v10m4-10v10',
 note:'M5 3h10l5 5v13H5Zm9 0v6h6M9 13h7m-7 4h5',
 badge:'M3 5h18v15H3Zm4 4h5m-5 4h8m-8 3h4',
 pin:'M19 10c0 6-7 12-7 12S5 16 5 10a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 arrow:'M3 12h17m-7-7 7 7-7 7',
 film:'M2 4h20v16H2Zm0 4h20M8 4 5 8m10-4-3 4m4 7-5-3v6Z',
};
export function tripIcon(kind:keyof typeof symbols){
 return `<svg class="trip-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${symbols[kind]}"/></svg>`;
}
function avatar(n:number){
 const [hair,dark,light,eye,bg]=[
 ['#91dffc','#4c86c3','#dbfbff','#187dbe','#d8f6ff'],
 ['#ffbaca','#c0769a','#fff1e6','#9f5391','#ffe6eb'],
 ['#727db9','#39487e','#abb7ef','#17a9b7','#e1e5ff'],
 ['#bc998c','#624957','#fff2d7','#437b73','#ffeaca']][n]
 return `<svg class="trip-illustration" aria-hidden="true" viewBox="0 0 100 100">
 <rect width="100" height="100" fill="${bg}"/>
 <path d="M0 74L100 12V46L0 95" fill="white" opacity=".55"/>
 <g transform="rotate(${n===1?6:-4} 50 50)" stroke="${dark}" stroke-width="1.5" stroke-linejoin="round">
 ${n===1?`<circle cx="15" cy="33" r="14" fill="${hair}"/><circle cx="86" cy="33" r="14" fill="${hair}"/>`:''}
 <path fill="${hair}" d="M13 55Q9 12 48 9Q91 6 90 61L96 93H6Z"/>
 <path fill="${dark}" d="M11 62L28 45 76 44 92 93H10Z"/>
 <path d="M14 102Q17 81 48 80T86 102" fill="#fff"/>
 <path d="M24 85L49 98 74 85 80 92 58 102H42L18 92Z" fill="#294e8d"/>
 <path d="M44 94H56L61 103H39Z" fill="${hair}"/>
 <path fill="#fff3e9" d="M19 45Q18 86 51 86T83 43Q48 13 19 45"/>
 ${[32,67].map((x,j)=>`<g transform="translate(${x} 58)" stroke="none"><ellipse cy="1" rx="6.7" ry="10" fill="#243758"/><ellipse cy="4" rx="5.3" ry="6.2" fill="${eye}"/><path d="M-4 7Q0 10 4 7" stroke="#fff" opacity=".7"/><circle cx="-2" cy="-3" r="2.8" fill="#fff"/><path d="M-8 -6Q0 -12 8 -6" stroke="#25345a" stroke-width="3" fill="none"/><ellipse cx="${j?4:-4}" cy="13" rx="7" ry="3" fill="#ffb7aa" opacity=".6"/></g>`).join('')}
 <path d="${n===1?'M44 72Q50 85 56 72Z':'M46 74Q50 77 54 74'}" stroke="#aa6867" fill="#ffaf99"/>
 <path fill="${hair}" d="${n===2?'M11 56Q5 7 51 8T90 62L81 77 75 44 57 43 55 29 51 43 25 46 18 77Z':'M12 64Q1 10 46 8Q88 4 90 52L81 79 75 44Q60 39 53 23Q53 43 35 49L37 39Q30 47 22 49L20 80Z'}"/>
 <path d="M16 35Q22 15 43 14L34 22 36 24Z M57 14Q77 16 82 34L72 26 70 28Z" fill="${light}" stroke="none"/>
 <path d="M74 27L77 34 85 35 78 39 78 47 72 42 65 46 67 38 62 33 70 33Z" fill="#ffe375" stroke="#fff"/>
 </g></svg>`
}
function item(j:number){
 const c=['#358cf0','#26bab9','#8c83ef','#387fed','#ffba42'][j]
 return `<svg class="trip-illustration" aria-hidden="true" viewBox="0 0 90 82" stroke="#295688" stroke-width="1.8" stroke-linejoin="round">
 <ellipse fill="#b8d8fa" opacity=".5" cx="45" cy="69" rx="38" ry="8" stroke="none"/>
 ${j===3?`<g transform="rotate(-13 45 41)"><rect x="20" y="10" width="51" height="63" rx="4" fill="#70d8f9"/><rect x="14" y="5" width="51" height="62" rx="4" fill="white"/>
 <path d="M21 15H56V33H21Z" fill="#4ea4f6" stroke="none"/><path d="M22 42H55M22 49H41M22 56H43" stroke-width="3"/>
 <path d="M45 60L49 50 75 24 82 31 56 57Z" fill="#ffdd66"/></g>`:j===4?`<path d="M50 4L12 47H38L32 78 78 30H50Z" fill="#ffcf4d"/>`:
 `<path d="M9 31L40 16 80 29 48 47Z" fill="#f3fcff"/>
 <path d="M9 31V60L48 75V46Z" fill="#99c8ec"/><path d="M48 46L80 29V58L48 75Z" fill="${c}"/>
 <path d="M9 31L48 46 80 29V39L48 56 9 41Z" fill="${c}"/>
 <path d="M16 48L41 58V67L16 57Z" fill="#294873"/>
 <path d="M22 35L18 6 52 15 57 41Z" fill="white"/><path d="M25 15L46 21M26 22L48 28" stroke="#8fcaff" stroke-width="3"/>
 <path d="M18 53L38 61 30 72 6 64Z" fill="white"/><circle cx="68" cy="41" r="3.2" fill="#ffed72"/>
 ${j?`<path d="M48 30L61 22 73 26 60 34Z" fill="${c}"/>`:''}`}
 </svg>`
}

function droneAvatar(heavy:boolean){
 const trim=heavy?'#405772':'#7592ac'
 return `<svg class="trip-illustration" viewBox="0 0 100 100" aria-hidden="true">
 <rect width="100" height="100" fill="#dcecf7"/>
 <path d="M0 74L100 12V46L0 95" fill="white" opacity=".6"/>
 <g fill="none" stroke="#324b65" stroke-width="5" stroke-linecap="round">
 <path d="M14 28v14l24 12m48-26v14L62 54M35 66l-7 16m37-16 7 16"/>
 <path d="M2 27h26m44 0h26" stroke="${trim}" stroke-width="7"/>
 </g>
 <path d="M15 45l15-16h40l15 16-7 25-17 8H39l-17-8Z" fill="${trim}" stroke="#294561" stroke-width="3"/>
 <path d="M18 45l13-14h38l13 14-15 5H33Z" fill="${heavy?'#93aec5':'#fff'}"/>
 <rect x="25" y="45" width="50" height="23" rx="11" fill="#1c344e"/>
 <circle cx="50" cy="56" r="9" fill="#ff7687"/><circle cx="47" cy="53" r="4" fill="#fff"/>
 </svg>`
}

const stock='gameplay-b:map:ruins-field-trip';
export function tripActorArt(kind:string, id:string, mapId:string) {
 if(kind==='student'||kind==='doubt')return avatar(kind==='doubt'?3:[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%4);
 if(kind==='enemy')return droneAvatar(mapId===stock&&id==='heavy-drone');
 if(mapId===stock&&(id==='crate'||id==='cabinet'))return item(0);
 return tripIcon(kind==='openable'?'gate':kind==='information'?'note':kind==='exercise'?'aim':'pin');
}
export function tripItemArt(id:string,mapId:string){
 return item(mapId!==stock?0:id==='warehouse-plan'?3:id==='spare-battery'?4:id==='medical-kit'?1:0);
}
