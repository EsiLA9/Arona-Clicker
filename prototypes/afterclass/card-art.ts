import type {Skin} from './skins'
const glyphs:Record<string,string>={
  远距离射击:'M32 4v17m0 22v17M4 32h17m22 0h17 M32 11a21 21 0 1 0 .1 0M28 32h8m-4-4v8',
  中距离射击:'M5 25h24l10-10h17v9L36 44H20l9-11H5m4 10h6m-8 8h22',
  近距离射击:'M7 21h43v12H31L20 52H9l9-19H7Zm24 12v7h-6m28-25 5-6m-4 14h7',
  近身格斗:'M12 33V19a5 5 0 0 1 10 0v7-13a5 5 0 0 1 10 0v13-11a5 5 0 0 1 10 0v13-8a5 5 0 0 1 10 0v16L42 49H22L12 33Zm10 16v7h20v-7M12 29h20l-4 8h-7',
  观察:'M4 32Q32-3 60 32Q32 67 4 32ZM32 22a10 10 0 1 0 .1 0M32 7v5m-18 2 3 4m33-4-3 4',
  调查:'M26 8a18 18 0 1 0 .1 0M39 39l17 17M17 25q1-8 10-9M46 11h10m-5-5v10',
  掩护:'M32 6 53 14v16Q52 47 32 58 12 47 11 30V14ZM22 31l7 7 14-16',
  治疗:'M9 19h46v33H9ZM23 19v-8h18v8M32 27v16m-8-8h16',
  对话:'M7 12h43v30H27L15 52V42H7ZM18 23h21M18 31h13m10 19h7l9 7V25',
}
export function cardArt(group:string,skin:Skin='标准'){
  const debate='M8 11H56V44H35L20 55V44H8ZM19 23H45M19 32H35'
  const baseball='M32 6a26 26 0 1 0 .1 0M12 16Q35 32 12 48M52 16Q29 32 52 48M16 24l7-5m-4 13h7m-10 8 7 5m25-21-7-5m4 13h-7m10 8-7 5'
  const base=Object.hasOwn(glyphs,group)?glyphs[group]:glyphs['观察']
  const glyph=skin==='标准'?base:skin==='校园辩论'?debate:baseball
  return `<svg class="cardArt" aria-hidden="true" viewBox="0 0 160 84" fill="none" stroke="currentColor">
    <path d="M0 80 80 0M15 84 99 0M63 84 147 0M85 84 160 9" opacity=".09" stroke-width="10"/>
    <circle cx="80" cy="42" r="38" stroke-dasharray="2 4" opacity=".5"/>
    <circle cx="80" cy="42" r="32" fill="currentColor" fill-opacity=".08" stroke-opacity=".3"/>
    <path class="cardArtGlyph" d="${glyph}" transform="translate(48 10)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${skin==="标准"?"":`<path d="${base}" transform="translate(118 8) scale(.45)" stroke-width="5" stroke-linecap="round"/>`}
    <path d="M9 42h24m94 0h24M21 37v10m118-10v10" opacity=".65" stroke-width="2"/>
  </svg>`
}
