import type {Thread} from './roaming-memories'
export type Kind='cloth'|'badge'|'lens'|'ticket'|'watch'|'paperbag'|'pencil'|'bookmark'|'seed'|'sticker'|'key'
export type Disposition='归还'|'赠送'|'出售'|'使用'
export type Expectation={earliest:number;deadline:number;attempts:number;lastAttempt?:number;status:'pending'|'done'|'abandoned'|'cancelled';deferUntil?:number}
export type Belonging={expectation?:Expectation;id:string,template:Kind,name:string,source:string,sourceSite?:string,sourceVisit?:number,origin:'拾取'|'购买'|'领取',holder:'老师'|null,state:'携带'|Disposition,value:number,acquired:number,fields:Record<string,string>,ending?:{after:number,tags:string[],weight:number},recognized?:number,used?:boolean}
export const capacity=5
const templates={
 cloth:{name:'除尘巾',adj:['独立包装的','未开封的'],field:'材质',values:['无纺布','棉纤维'],value:1},
 badge:{name:'旧徽章',adj:['掉漆的','藏青色','边缘卷起的'],field:'印记',values:['燕子','星环','半月'],value:3},
 lens:{name:'袖珍放大镜',adj:['茶色','铜框','有划痕的'],field:'镜框',values:['黄铜','琥珀色'],value:2},
 watch:{name:'怀表',adj:['停走的','慢三分的'],field:'指针',values:['铜色长针','珐琅短针'],value:4},
 paperbag:{name:'纸袋',adj:['折角的','印花的'],field:'纸色',values:['牛皮色','雪白'],value:1},
 ticket:{name:'饮料券',adj:['柠檬色','半折的','压平的'],field:'口味',values:['柚子','白桃'],value:1},
 pencil:{name:'彩铅',adj:['削短的','带橡皮头的','新拆封的'],field:'笔芯',values:['群青','珊瑚红','草绿'],value:2},
 bookmark:{name:'书签',adj:['压花的','条纹的','手写的'],field:'图案',values:['风铃','小猫','白花'],value:2},
 seed:{name:'种子包',adj:['未开封的','手绘标签的','牛皮纸'],field:'花种',values:['雏菊','向日葵','矢车菊'],value:2},
 key:{name:'钥匙',adj:['生锈的','有蓝色刻痕的'],field:'刻号',values:['A-17','B-03'],value:1},
 sticker:{name:'纪念贴纸',adj:['闪闪的','手裁的','磨砂的'],field:'花样',values:['星星','纸飞机','小海豹'],value:1}
} as const
export type Amenity='merchant'|'drinks'|'recycling'|'public-books'|'planter'|'notice-board'|'locked-door'|'lost-found'
type ItemActivity={tags?:readonly string[];amenity?:Amenity;echo?:Thread;verb:string,opening:string,action:string,result:string,growth:readonly [number,number],consume?:boolean}
const itemActivities:Partial<Record<Kind,ItemActivity>>={
 lens:{tags:['办公','设备','街道'],verb:'借放大镜观察',opening:'附近有个平常很难看清的细节。',action:'透过镜片仔细看一看。',result:'终于分辨出细小的刻痕，记下了一点新线索。',growth:[3,4]},
 watch:{tags:['办公','街道','高处'],verb:'核对怀表时间',opening:'听见整点的铃声，正好可以检查怀表。',action:'比较钟声与指针，慢慢调整。',result:'怀表的时间与远处的钟声对齐了。',growth:[4,4]},
 paperbag:{amenity:'recycling',verb:'用纸袋收集废纸',opening:'路边散落了几张包装纸。',action:'把它们收进纸袋，送去分类回收。',result:'回收箱盖轻轻合上，经过的人有了干净的小路。',growth:[0,4],consume:true},
 pencil:{tags:['办公','人群','高处'],verb:'绘一张简易路线',opening:'眼前的路线或景色很适合画进手记。',action:'用彩铅画下轮廓和几个重要位置。',result:'手记里多了一张以后还能辨认的小地图。',growth:[2,4]},
 bookmark:{echo:{scope:'same-site',hint:'再来这处书架',opening:'老师在上次存放书签的书架前停下。',action:'不知道有没有人翻到那一页呢。',verb:'翻开留下书签的书',text:'翻到留下书签的那一页，旁边添了一行铅笔字：「我也喜欢这段。」',stat:4,amount:3},amenity:'public-books',verb:'留下书签',opening:'这里有一本供大家翻阅的书。',action:'读完几页后，在喜欢的地方留下书签。',result:'下一个读者也能发现这里的有趣段落。',growth:[4,3],consume:true},
 seed:{echo:{scope:'same-site',hint:'再来这处花盆',opening:'经过曾经播种的花盆，老师注意到泥土有了一点变化。',action:'凑近看看。小花是不是已经发芽了？',verb:'观察花盆里的嫩芽',text:'上次埋下花种的地方，今天冒出了两片嫩叶。',stat:3,amount:3},amenity:'planter',verb:'播下一小包花种',opening:'公共花盆里还有一块空出来的泥土。',action:'轻轻扒开土，把种子分散埋进去。',result:'浇过水的土壤留着几颗小小的未来。',growth:[0,4],consume:true},
 sticker:{amenity:'notice-board',verb:'装饰公共留言',opening:'附近有一块留给大家的空白留言板。',action:'把贴纸贴到自己的短短留言旁。',result:'留下了一张小小的问候。',growth:[5,3],consume:true}
}
export const itemActivity=(x:Belonging)=>itemActivities[x.template]
export const itemEcho=(id:string)=>itemActivities[id as Kind]?.echo
export const itemThreads=Object.entries(itemActivities).flatMap(([id,activity])=>activity.echo?[[id,activity.echo] as const]:[])
export function eligibleUse(x:Belonging,done:number,tags:string[],amenities:readonly Amenity[]=[]){
 const use=itemActivity(x)
 return x.state==='携带'&&x.holder==='老师'&&!x.used&&done>x.acquired&&!!use&&(!use.tags||use.tags.some(tag=>tags.includes(tag)))&&(!use.amenity||amenities.includes(use.amenity))
}
export const carried=(items:Belonging[])=>items.filter(x=>x.holder==='老师'&&x.state==='携带')
export function generate(id:string,source:string,acquired:number,allowed:readonly Kind[],rand:()=>number,origin:Belonging['origin']='拾取',site?:{relation:string;serial:number}):Belonging{
 if(!allowed.length||allowed.some(k=>!Object.hasOwn(templates,k)))throw Error('没有可生成的合法物品模板')
 const one=<T>(arr:readonly T[])=>arr[Math.floor(rand()*arr.length)],template=one(allowed),t=templates[template]
 return {id,template,source,...(site?{sourceSite:site.relation,sourceVisit:site.serial}:{}),origin,acquired,name:one(t.adj)+t.name,...(template==='key'?{expectation:{earliest:acquired+2,deadline:acquired+12,attempts:0,status:'pending' as const}}:{}),holder:'老师',state:'携带',value:t.value,fields:{[t.field]:one(t.values)},ending:{after:template==='badge'?1:itemActivities[template]?2:0,tags:template==='badge'?['室外']:[],weight:1}}
}
export function validItem(x:Belonging){if(!x||!Object.hasOwn(templates,x.template)||!x.id||typeof x.name!=='string'||typeof x.source!=='string'||(x.sourceSite!==undefined&&typeof x.sourceSite!=='string')||(x.sourceVisit!==undefined&&!Number.isSafeInteger(x.sourceVisit))||!x.fields||typeof x.fields!=='object'||!Number.isSafeInteger(x.acquired)||x.acquired<0||(x.used!==undefined&&typeof x.used!=='boolean')||!Number.isFinite(x.value)||x.value<0)return false
 if(x.expectation&&(!['pending','done','abandoned','cancelled'].includes(x.expectation.status)||![x.expectation.earliest,x.expectation.deadline,x.expectation.attempts].every(n=>Number.isSafeInteger(n)&&n>=0)||x.expectation.deadline<x.expectation.earliest))return false
 if(x.ending&&(!Number.isSafeInteger(x.ending.after)||x.ending.after<0||!Number.isFinite(x.ending.weight)||x.ending.weight<0||!Array.isArray(x.ending.tags)||x.ending.tags.some(t=>typeof t!=='string')))return false
 const t=templates[x.template];return Object.keys(x.fields).every(k=>k===t.field||k==='背面刻字')&&typeof x.fields[t.field]==='string'&&Object.values(x.fields).every(v=>typeof v==='string')&&((x.state==='携带'&&x.holder==='老师')||(x.holder===null&&['归还','赠送','出售','使用'].includes(x.state))) }
export function eligibleEnding(x:Belonging,done:number,tags:string[]){return x.expectation?.status!=='pending'&& x.holder==='老师'&&x.state==='携带'&&!!x.ending&&done-x.acquired>=x.ending.after&&x.ending.tags.every(t=>tags.includes(t))&&(x.template!=='badge'||x.recognized!==undefined)}
export function endItem(x:Belonging,how:Disposition){if(x.state!=='携带'||x.holder!=='老师')throw Error('该物品已经不在老师手中');x.state=how;x.holder=null;if(x.expectation?.status==='pending')x.expectation.status='cancelled';return how==='出售'?x.value:0}
