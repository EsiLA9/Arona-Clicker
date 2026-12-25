const paths:Record<string,string>={
 star:'M12 1L15 9 23 12 15 15 12 23 9 15 1 12 9 9Z',
 pin:'M19 10C19 16 12 22 12 22S5 16 5 10A7 7 0 1 1 19 10 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 gear:'M9 4l1-2h4l1 2 3 1 2 0 2 4-2 2v3l2 2-2 4-3-1-2 1-1 2h-4l-1-2-3-1-2 1-2-4 2-2v-3L2 9l2-4 3 0Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 paper:'M5 3H15L20 8V21H5ZM14 3V9H20M9 13H16M9 17H14',
 bolt:'M14 1L4 14H11L10 23L21 9H14Z',coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6L17 12 12 18 7 12Z',
 mic:'M8 6V12A4 4 0 0 0 16 12V6A4 4 0 0 0 8 6M4 11A8 8 0 0 0 20 11M12 19V22M8 22H16',
 gate:'M3 22V7H6V22ZM18 22V7H21V22ZM6 11Q12 5 18 11V20H6ZM10 10V20M14 10V20M3 4H6M18 4H21',
 mail:'M2 5H22V19H2ZM2 6L12 14 22 6',bag:'M4 21V10Q4 5 12 5T20 10V21ZM9 5V2H15V5M8 21V14H16V21M9 10H15',
 people:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21Q3 15 11 15T19 21M18 5Q23 9 18 12M19 15Q22 16 22 20',
 shop:'M4 11V21H20V11M2 9L5 3H19L22 9Q20 14 15 10Q12 14 9 10Q4 14 2 9M9 21V15H15V21',
 arrow:'M4 12H20M14 6L20 12 14 18', close:'M5 5L19 19M19 5L5 19',check:'M4 12L10 18 21 6',
 chat:'M3 4H21V17H11L5 21V17H3ZM7 9H17M7 13H13', right:'M9 5L16 12 9 19',down:'M5 9L12 16 19 9',
 book:'M12 6Q6 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 plane:'M2 10L22 2 15 22 10 14ZM10 14L22 2',plus:'M4 12H20M12 4V20',minus:'M4 12H20',
 home:'M3 12L12 4 21 12M5 11V21H19V11M10 21V15H14V21',
 lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
 aim:'M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12M12 1V7M12 17V23M1 12H7M17 12H23',
 back:'M20 12H4L11 5M4 12L11 19',list:'M9 6H21M9 12H21M9 18H21M3 6H4M3 12H4M3 18H4',
 graph:'M7 16L11 7 17 15M7 18L17 17M7 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M14 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M22 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0'}
export const icon=(id:string)=>`<svg class="i" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${paths[id]}"/></svg>`
export const logo='<svg viewBox="0 0 60 52" class="logo"><path fill="#1877ea" d="M1 45L31 2 44 24 32 28 30 22 15 45Z"/><path fill="#38caf9" d="M20 45L59 15 46 49 38 37Z"/><path fill="#144687" d="M20 45L38 37 28 51Z"/></svg>'
export function avatar(n:number){
 const [hair,dark,light,eye,bg]=[
 ['#91dffc','#4c86c3','#dbfbff','#187dbe','#d8f6ff'],
 ['#ffbaca','#c0769a','#fff1e6','#9f5391','#ffe6eb'],
 ['#727db9','#39487e','#abb7ef','#17a9b7','#e1e5ff'],
 ['#bc998c','#624957','#fff2d7','#437b73','#ffeaca']][n]
 return `<svg class="face" viewBox="0 0 100 100">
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
export const skyline=`<svg viewBox="0 0 260 120" preserveAspectRatio="xMaxYMax slice" class="sky">
 <path fill="#fff" opacity=".45" d="M60 87Q72 70 92 75Q121 41 155 69Q163 47 182 51Q220 12 238 38L260 37V120H25Z"/>
 <path d="M100 117V83H142V61H156V78H181V47H202V87H250V120" fill="#8ddcff"/>
 <g fill="#e9faff"><path d="M169 120V52L196 42V120ZM206 120V71L265 56V120ZM95 120V96L165 76V120Z"/><path d="M194 42L206 48V120H194ZM165 76L173 80V120H165Z" fill="#80c3ff"/></g>
 <path d="M182 47V15M184 26H199M177 33H190" stroke="#fff" stroke-width="2"/>
 <path d="M213 80L260 69M213 91L260 80M213 102L260 92M111 102L165 88M111 112L165 99M176 70L189 66M176 81L189 77M176 92L189 88" stroke="#87c8fd" stroke-width="6" stroke-dasharray="9 3"/>
 <path d="M0 110L260 0M145 0L70 120" stroke="#fff" opacity=".3"/>
 <path fill="white" d="M226 9L229 18 238 21 229 24 226 33 223 24 214 21 223 18ZM138 23l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></svg>`
export function item(j:number){
 const c=['#358cf0','#26bab9','#8c83ef','#387fed','#ffba42'][j]
 return `<svg class="item" viewBox="0 0 90 82" stroke="#295688" stroke-width="1.8" stroke-linejoin="round">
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

export function droneAvatar(heavy:boolean){
 const trim=heavy?'#405772':'#7592ac'
 return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true">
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
