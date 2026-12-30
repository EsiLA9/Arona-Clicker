export type Kind='badge'|'lens'|'ticket'|'watch'|'paperbag'
export type Disposition='归还'|'赠送'|'出售'|'使用'
export type Belonging={id:string,template:Kind,name:string,source:string,origin:'拾取'|'购买'|'领取',holder:'老师'|null,state:'携带'|Disposition,value:number,acquired:number,fields:Record<string,string>,ending?:{after:number,tags:string[],weight:number},recognized?:number}
export const capacity=5
const templates={
 badge:{name:'旧徽章',adj:['掉漆的','藏青色','边缘卷起的'],field:'印记',values:['燕子','星环','半月'],value:3},
 lens:{name:'袖珍放大镜',adj:['茶色','铜框','有划痕的'],field:'镜框',values:['黄铜','琥珀色'],value:2},
 watch:{name:'怀表',adj:['停走的','慢三分的'],field:'指针',values:['铜色长针','珐琅短针'],value:4},
 paperbag:{name:'纸袋',adj:['折角的','印花的'],field:'纸色',values:['牛皮色','雪白'],value:1},
 ticket:{name:'饮料券',adj:['柠檬色','半折的','压平的'],field:'口味',values:['柚子','白桃'],value:1}
} as const
export const carried=(items:Belonging[])=>items.filter(x=>x.holder==='老师'&&x.state==='携带')
export function generate(id:string,source:string,acquired:number,allowed:Kind[],rand:()=>number,origin:Belonging['origin']='拾取'):Belonging{
 if(!allowed.length||allowed.some(k=>!Object.hasOwn(templates,k)))throw Error('没有可生成的合法物品模板')
 const one=<T>(arr:readonly T[])=>arr[Math.floor(rand()*arr.length)],template=one(allowed),t=templates[template]
 return {id,template,source,origin,acquired,name:one(t.adj)+t.name,holder:'老师',state:'携带',value:t.value,fields:{[t.field]:one(t.values)},ending:{after:template==='badge'?1:0,tags:template==='badge'?['室外']:[],weight:1}}
}
export function validItem(x:Belonging){if(!x||!Object.hasOwn(templates,x.template)||!x.id||typeof x.name!=='string'||typeof x.source!=='string'||!x.fields||typeof x.fields!=='object'||!Number.isSafeInteger(x.acquired)||x.acquired<0||!Number.isFinite(x.value)||x.value<0)return false
 const t=templates[x.template];return Object.keys(x.fields).every(k=>k===t.field||k==='背面刻字')&&typeof x.fields[t.field]==='string'&&Object.values(x.fields).every(v=>typeof v==='string')&&((x.state==='携带'&&x.holder==='老师')||(x.holder===null&&['归还','赠送','出售','使用'].includes(x.state))) }
export function eligibleEnding(x:Belonging,done:number,tags:string[]){return x.holder==='老师'&&x.state==='携带'&&!!x.ending&&done-x.acquired>=x.ending.after&&x.ending.tags.every(t=>tags.includes(t))&&(x.template!=='badge'||x.recognized!==undefined)}
export function endItem(x:Belonging,how:Disposition){if(x.state!=='携带'||x.holder!=='老师')throw Error('该物品已经不在老师手中');x.state=how;x.holder=null;return how==='出售'?x.value:0}
