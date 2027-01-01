import '../../css/play-resource-meter.css';
const attributes=['体能','力量','灵巧','感知','思考','交涉'] as const;
export function playMeterWeights(weights:readonly number[]|undefined){
 if(weights?.length!==6||weights.some(v=>!Number.isFinite(v)||v<0)||!weights.some(v=>v>0))return [];
 return weights.flatMap((weight,stat)=>weight>0?[{stat,weight,name:attributes[stat]}]:[]);
}
/** Numeric value and resource label remain authoritative even without color. */
export function renderPlayResourceMeter(label:string,value:number,max:number,style='hp',weights?:readonly number[]):string{
 if(!Number.isFinite(max)||max<=0||!Number.isFinite(value))return '';
 const pct=Math.max(0,Math.min(100,100*value/max)),parts=playMeterWeights(weights);
 return `<div class="trip-meter trip-meter--${style}" data-play-resource-meter><span class="trip-meter-label">${label}</span><span class="trip-meter-track"><i style="width:${pct}%"${parts.length?' data-play-meter-weighted':''}>${parts.map(v=>`<span data-stat="${v.stat}" title="${v.name}" style="flex:${v.weight}"></span>`).join('')}</i></span><span class="trip-meter-value">${value}/${max}</span></div>`;
}
