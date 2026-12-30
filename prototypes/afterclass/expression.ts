import type {Emotion} from './engine'

const symbols:Record<Emotion,[string,string,string]>={
 sweat:['流汗','#38bce9','M12 2C10 7 5 11 5 15a7 7 0 0 0 14 0C19 11 14 6 12 2Z'],
 gloom:['黑线','#625790','M4 3h3v12H4zM10 2h3v18h-3zM16 4h3v9h-3z'],
 joy:['开心','#ffb319','M9 3l2 6 6 2-6 2-2 7-2-7-6-2 6-2zM19 1l1 3 3 1-3 1-1 3-1-3-3-1 3-1z'],
 love:['爱意','#f46791','M12 21Q1 13 1 8C1 2 8 0 12 6 16 0 23 2 23 8Q23 13 12 21Z'],
 question:['疑惑','#5388ea','M5 8a7 7 0 1 1 11 6q-2 1-2 3h-4q0-4 3-6a3 3 0 1 0-4-3zM10 19h4v4h-4z'],
 tremble:['发抖','#8873cb','M1 13l5-9-1 8 5-2-6 11 1-9zM12 13l5-9-1 8 6-2-7 11 1-9z'],
 bow:['礼貌','#39bba9','M1 9Q12 18 23 9L21 15Q12 22 3 15ZM5 3h4v5H5zM15 3h4v5h-4z']
}
export function expression(mood?:Emotion){
 if(!mood||!Object.hasOwn(symbols,mood))return ''
 const [title,color,path]=symbols[mood]
 return `<svg class="expression" role="img" aria-label="${title}" viewBox="-2 -2 28 28" style="color:${color}"><path fill="currentColor" stroke="white" stroke-width="3" stroke-linejoin="round" paint-order="stroke" d="${path}"/></svg>`
}
