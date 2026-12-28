import type {BuiltinSvgPicture} from '../../data-services/builtin-svg';
import type { areaMapSymbols } from '../../data-services/contracts/area-map';

/** Shared game illustrations previously embedded in individual UI templates. */
export const profileSky:BuiltinSvgPicture={id:"base:banner(pic):profilesky",label:"学生资料 · 校园天际线",role:"banner",tintable:true,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 120" preserveAspectRatio="xMaxYMax slice">
 <path fill="#fff" opacity=".45" d="M60 87Q72 70 92 75Q121 41 155 69Q163 47 182 51Q220 12 238 38L260 37V120H25Z"/>
 <path d="M100 117V83H142V61H156V78H181V47H202V87H250V120" fill="var(--game-primary,#8ddcff)"/>
 <g fill="#e9faff"><path d="M169 120V52L196 42V120ZM206 120V71L265 56V120ZM95 120V96L165 76V120Z"/><path d="M194 42L206 48V120H194ZM165 76L173 80V120H165Z" fill="var(--game-primary,#80c3ff)"/></g>
 <path d="M182 47V15M184 26H199M177 33H190" stroke="#fff" stroke-width="2"/>
 <path d="M213 80L260 69M213 91L260 80M213 102L260 92M111 102L165 88M111 112L165 99M176 70L189 66M176 81L189 77M176 92L189 88" stroke="var(--game-primary,#87c8fd)" stroke-width="6" stroke-dasharray="9 3"/>
 <path d="M0 110L260 0M145 0L70 120" stroke="#fff" opacity=".3"/>
 <path fill="white" d="M226 9L229 18 238 21 229 24 226 33 223 24 214 21 223 18ZM138 23l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></svg>`};
export const contactHero:BuiltinSvgPicture={id:"base:banner(pic):contacthero",label:"通讯录 · 信函",role:"banner",svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 144" preserveAspectRatio="xMaxYMid slice"><g fill="#fff" opacity=".45"><path d="m150 144 98-144h24l-97 144Z"/><path d="M225 144 310 0h10v36l-65 108Z"/></g><g transform="translate(249 94) rotate(-12)" stroke="#b65a7e" stroke-width="1.5"><rect x="-43" y="-23" width="85" height="53" rx="8" fill="#fff5f9"/><path d="m-40-17 40 25 40-25M-39 25l26-27M39 25 14-2" fill="none" opacity=".65"/><rect x="-10" y="-42" width="60" height="32" rx="8" fill="#fffafd"/><path d="M2-30h35M2-23h24" fill="none" opacity=".65"/></g></svg>`};
export const equipmentArt:BuiltinSvgPicture={id:"base:banner(pic):equipment",label:"装备 · 工具箱",role:"banner",svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 126">
  <ellipse cx="103" cy="109" rx="71" ry="8" fill="#275e88" opacity=".13"/>
  <g transform="rotate(-8 102 67)" stroke="#36587b" stroke-width="4" stroke-linejoin="round">
    <path d="M77 36V19h48v17" fill="none" stroke-width="9"/>
    <rect x="33" y="33" width="136" height="72" rx="10" fill="#8fc7ea"/>
    <rect x="33" y="33" width="136" height="37" rx="10" fill="#f6fcff"/>
    <path d="M40 89h122" stroke="#61add9" stroke-width="7"/>
    <rect x="52" y="58" width="16" height="24" rx="3" fill="#ffe83f"/>
    <rect x="134" y="58" width="16" height="24" rx="3" fill="#ffe83f"/>
    <path d="M95 40h13v8h8v12h-8v8H95v-8h-8V48h8Z" fill="#46bcf3" stroke="none"/>
  </g>
  <path fill="#fff" d="m30 12 4 12 12 4-12 4-4 12-4-12-12-4 12-4zm142 59 3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>
</svg>`};
export const itemCrate:BuiltinSvgPicture={id:"base:item-art(pic):itemcrate",label:"物品 · 通用货箱",role:"icon",tintable:true,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 14l16-8 16 8v20l-16 8-16-8zM8 14l16 8 16-8M24 22v20M16 10l16 8"/></svg>`};
export const resourceCoins:BuiltinSvgPicture={id:"base:item-art(pic):resourcecoins",label:"资源 · 通用货币",role:"icon",tintable:true,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="24" cy="12" rx="15" ry="7"/><path d="M9 12v22c0 10 30 10 30 0V12M9 23c0 10 30 10 30 0"/><path d="M24 17v12m-4-8h7"/></svg>`};

export const gearPictures:Readonly<Record<string,BuiltinSvgPicture>>={
  attack:{id:"base:gear-art(pic):attack",label:"攻击装备 · 槽位图",role:"icon",tintable:true,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 18 13 5h14l9 13v7H5zM13 6l4 12m10-12-4 12M5 21h31"/></svg>`},
  defense:{id:"base:gear-art(pic):defense",label:"防御装备 · 槽位图",role:"icon",tintable:true,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4 35 11v12q-1 10-15 16Q6 33 5 23V11zM11 17h18m-13 6 4 5 7-8"/></svg>`},
  special:{id:"base:gear-art(pic):special",label:"特殊装备 · 槽位图",role:"icon",tintable:true,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 8h18v30H11zM16 3h8v5M16 15h8m-4-4v8M15 26h10M15 30h7"/></svg>`},
};

/** Graph geometry references these semantic symbol paths; the graph itself stays live. */
type MapSymbol=Exclude<typeof areaMapSymbols[number],'circle'>;
export const areaMapGlyphs:Readonly<Record<MapSymbol,string>>={
  diamond:'M12 1 23 12 12 23 1 12Z',
  square:'M5 2H19Q22 2 22 5V19Q22 22 19 22H5Q2 22 2 19V5Q2 2 5 2Z',
  star:'M12 1 15 8 23 9 17 15 19 22 12 18 5 22 7 15 1 9 9 8Z',
  pin:'M12 23S3 15 3 10A9 9 0 1 1 21 10Q21 15 12 23ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
  home:'M2 11 12 2 22 11H20V22H15V14H9V22H4V11Z',
  school:'M2 22V10H7V7L12 3 17 7V10H22V22ZM7 10V22M17 10V22M10 22V16H14V22M12 3V1H17M12 8V10H14M4.5 14V15M19.5 14V15',
  book:'M12 6Q7 2 2 4V20Q7 18 12 22Q17 18 22 20V4Q17 2 12 6V22M5 9L9 10M15 10L19 9',
  shop:'M2 10 5 3H19L22 10Q22 16 17 12Q12 16 7 12Q2 16 2 10ZM4 14V22H20V14M10 22V16H14V22M7 12L9 3M17 12L15 3',
  gate:'M3 22V11A9 9 0 0 1 21 11V22H17V11A5 5 0 0 0 7 11V22ZM10 15H15M13 13L15 15 13 17',
  flag:'M5 22V2Q9 0 13 3T22 3L19 8 22 13Q17 15 13 13T5 13M2 22H9',
  train:'M4 16V5Q4 2 8 2H16Q20 2 20 5V16Q20 19 17 19H7Q4 19 4 16ZM4 6H20M4 12H20M12 6V12M8 16H9M15 16H16M8 19L5 23M16 19L19 23',
};

const mapLabels:Record<MapSymbol,string>={diamond:'菱形',square:'方形',star:'星形',pin:'地点',home:'住宅',school:'学校',book:'图书馆',shop:'商店',gate:'入口',flag:'旗帜',train:'列车'};
export const areaMapPictures:Record<MapSymbol,BuiltinSvgPicture>=Object.fromEntries(Object.entries(areaMapGlyphs).map(([symbol,path])=>[
  symbol,{id:'base:map-node(pic):'+symbol,label:'区域地图 · '+mapLabels[symbol as MapSymbol],role:'icon',tintable:true,
    svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="var(--map-node-fill,#fff)" stroke="var(--map-node-stroke,#46bcf3)" stroke-width="1.02" stroke-linecap="round" stroke-linejoin="round"><path d="${path}" fill-rule="evenodd"/></svg>`}
])) as Record<MapSymbol,BuiltinSvgPicture>;

export const otherPictures:BuiltinSvgPicture[]=[profileSky,contactHero,equipmentArt,itemCrate,resourceCoins,...Object.values(gearPictures),...Object.values(areaMapPictures)];
