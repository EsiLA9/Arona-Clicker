import {traitNames,validMeterWeights,type MeterWeights} from './translation'
import type {UnitKind} from './scene'
const defaults:Record<UnitKind,MeterWeights>={
 student:[1,0,0,0,0,0],enemy:[1,1,0,0,0,0],openable:[0,2,1,0,0,0],
 information:[0,0,0,2,1,0],doubt:[0,0,0,1,0,3],exercise:[2,1,1,0,0,0]
}
export function meterAppearance(weights:readonly number[]|undefined,kind:UnitKind){
 const w=validMeterWeights(weights)?weights:defaults[kind]??defaults.student,total=w.reduce((a,b)=>a+b,0)
 const rows=w.map((weight,stat)=>({weight,stat})).filter(x=>x.weight>0)
 const dominant=rows.reduce((a,b)=>b.weight>a.weight?b:a).stat
 const css=(stat:number,tone:string)=>'var(--trait-'+stat+'-'+tone+')'
 let cursor=0
 const stops=(tone:string)=>rows.map(({weight,stat})=>{const at=(cursor+weight/2)/total*100;cursor+=weight;return css(stat,tone)+' '+at.toFixed(2)+'%'})
 const gradient=(tone:string)=>{cursor=0;return rows.length===1?css(rows[0].stat,tone):'linear-gradient(90deg,'+stops(tone).join(',')+')'}
 return {style:'--meter-fill:'+gradient('glow')+';--meter-tint:'+gradient('tint')+';--meter-ink:'+css(dominant,'ink'),label:rows.map(x=>traitNames[x.stat]+(rows.length>1?' '+Math.round(x.weight/total*100)+'%':'')).join(' · ')}
}
