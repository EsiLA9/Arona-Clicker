import type { BuiltinSvgPicture } from '../../data-services/builtin-svg';

export type TripCardArtFamily = 'damage' | 'shield' | 'heal' | 'investigate' | 'observe' | 'persuade' | 'energy' | 'interrupt' | 'neutral';

const glyphs: Record<TripCardArtFamily,string> = {
  damage: 'M32 4v17m0 22v17M4 32h17m22 0h17 M32 11a21 21 0 1 0 .1 0M28 32h8m-4-4v8',
  shield: 'M32 6 53 14v16Q52 47 32 58 12 47 11 30V14ZM22 31l7 7 14-16',
  heal: 'M9 19h46v33H9ZM23 19v-8h18v8M32 27v16m-8-8h16',
  investigate: 'M26 8a18 18 0 1 0 .1 0M39 39l17 17M17 25q1-8 10-9M46 11h10m-5-5v10',
  observe: 'M4 32Q32-3 60 32Q32 67 4 32ZM32 22a10 10 0 1 0 .1 0M32 7v5m-18 2 3 4m33-4-3 4',
  persuade: 'M7 12h43v30H27L15 52V42H7ZM18 23h21M18 31h13m10 19h7l9 7V25',
  energy: 'M21 7h27L33 28h14L16 58l9-23H12Z',
  interrupt: 'M8 8h48v48H8ZM20 20l24 24m-24 0 24-24',
  neutral: 'M9 32h46M32 9v46M16 16h32v32H16Z',
};

function avatar(n:number){
 const [hair,dark,light,eye,bg]=[
 ['#91dffc','#4c86c3','#dbfbff','#187dbe','#d8f6ff'],
 ['#ffbaca','#c0769a','#fff1e6','#9f5391','#ffe6eb'],
 ['#727db9','#39487e','#abb7ef','#17a9b7','#e1e5ff'],
 ['#bc998c','#624957','#fff2d7','#437b73','#ffeaca']][n]
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
 <rect width="100" height="100" fill="${bg}"/>
 <path d="M0 74L100 12V46L0 95" fill="white" opacity=".55"/>
 <g transform="rotate(${n===1?6:-4} 50 50)" stroke="${dark}" stroke-width="1.5" stroke-linejoin="round">
${n===1?` <circle cx="15" cy="33" r="14" fill="${hair}"/><circle cx="86" cy="33" r="14" fill="${hair}"/>`:''}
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
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 82" stroke="#295688" stroke-width="1.8" stroke-linejoin="round">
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
${j?` <path d="M48 30L61 22 73 26 60 34Z" fill="${c}"/>`:''}`}
 </svg>`
}

function droneAvatar(heavy:boolean){
 const trim=heavy?'#405772':'#7592ac'
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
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

const notebook=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 140">
  <g fill="none" stroke="#b1f1ff" opacity=".36"><circle cx="158" cy="78" r="65"/><circle cx="158" cy="78" r="55" stroke-dasharray="3 7"/></g>
  <g transform="rotate(-12 106 70)"><rect x="57" y="18" width="98" height="110" rx="7" fill="#203f61"/><rect x="53" y="12" width="98" height="111" rx="6" fill="#f4faff"/>
  <path d="M62 17v101" stroke="#b7dce8" stroke-width="2"/><rect x="79" y="7" width="44" height="13" rx="5" fill="#ffdd58"/>
  <path d="M73 36h59m-59 8h37" stroke="#347797" stroke-width="4"/>
  <g fill="none" stroke="#7aa6ba" stroke-width="2"><rect x="73" y="58" width="10" height="10" rx="2"/><rect x="73" y="75" width="10" height="10" rx="2"/><path d="M91 63h39M91 80h27M73 101h48"/></g>
  <path d="m73 61 4 4 8-11" fill="none" stroke="#1aabb6" stroke-width="3"/></g>
  <g transform="rotate(26 145 80)"><rect x="141" y="38" width="9" height="69" rx="2" fill="#ffda52"/><path d="m141 106 4.5 12 4.5-12" fill="#f8e5bf"/><path d="m144 114 1.5 4 1.5-4" fill="#24405a"/></g>
</svg>`;
export const tripIllustrationSymbols = {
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

export const tripCenterPicId=(family:TripCardArtFamily)=>'base:trip-art(pic):'+family;
export const tripAvatarPicId=(name:string)=>'base:trip-avatar(pic):'+name;
export const tripItemPicId=(index:number)=>'base:trip-item(pic):'+index;
export const tripNotebookPicId='base:trip-art(pic):notebook';
export const tripPropPicId=(name:string)=>'base:trip-prop(pic):'+name;
const centerLabels:Record<TripCardArtFamily,string>={damage:'伤害',shield:'护盾',heal:'治疗',investigate:'调查',observe:'观察',persuade:'交涉',energy:'技力',interrupt:'打断',neutral:'通用'};
const avatarLabels=['学生（蓝）','学生（粉）','学生（紫）','陌生学生'];
const itemLabels=['零件与货箱','医疗包','紫色物资','仓库平面图','备用电池'];
const propLabels:Record<string,string>={gate:'门',note:'记录',aim:'训练目标',pin:'地点'};
export const fieldTripPictures:BuiltinSvgPicture[]=[
  ...Object.entries(glyphs).map(([key,path])=>({
    id:tripCenterPicId(key as TripCardArtFamily),label:'行动牌 · '+centerLabels[key as TripCardArtFamily],role:'icon' as const,tintable:true,
    svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" color="var(--trip-art-color,#294561)"><path d="${path}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  })),
  ...avatarLabels.map((label,i)=>({id:tripAvatarPicId('student-'+i),label:'调查 · '+label,role:'avatar' as const,svg:avatar(i)})),
  ...[false,true].map(heavy=>({id:tripAvatarPicId(heavy?'heavy-drone':'drone'),label:'调查 · '+(heavy?'重型无人机':'警戒无人机'),role:'avatar' as const,svg:droneAvatar(heavy)})),
  ...itemLabels.map((label,i)=>({id:tripItemPicId(i),label:'调查 · '+label,role:'icon' as const,svg:item(i)})),
  ...Object.entries(propLabels).map(([name,label])=>({id:tripPropPicId(name),label:'调查 · '+label,role:'icon' as const,tintable:true,
    svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" color="var(--trip-art-color,#294561)" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${tripIllustrationSymbols[name as keyof typeof tripIllustrationSymbols]}"/></svg>` })),
  {id:tripNotebookPicId,label:'调查行动简报 · 手账',role:'banner',svg:notebook},
];
