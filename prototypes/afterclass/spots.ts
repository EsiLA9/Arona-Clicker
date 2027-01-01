import {districtFor} from './area-districts'
import {type World,units, facilities} from './engine'
import {active,candidates} from './stories'
export type SpotId='terminal'|'desk'|'press'|'roll'|'watch'|'lost'|'kiosk'|'district-gate'|'district-desk'
export type Service={id:string;label:string;reason?:string;source?:string}
export type Spot={id:SpotId;name:string;icon:string;blurb:string;production?:number;index?:number;level?:number;services:Service[]}
export function spots(w:World,b:number,area=w.area):Spot[]{
 const district=districtFor(area)
 if(district)return [
  {id:'district-gate',name:district.entry,icon:district.icon,blurb:district.description[b],services:[{id:'districtRoam',label:'开始'+district.profile},{id:'map',label:'校园地图'}]},
  {id:'district-desk',name:district.desk,icon:'book',blurb:'在这里可以听见当地的日常，也可以暂时留下来。',services:[{id:'story',label:area===w.area&&active(w)?'继续故事':'听当地故事',reason:area===w.area&&!active(w)&&!candidates(w,b).length?'当地故事已经读完':undefined},{id:'dailyChat',label:'在这里待一会儿'}]}
 ]
 if(area!==0&&area!==1)return []
 const list:Spot[]=area===0?[
 {id:'terminal',name:'通讯终端',icon:'mail',blurb:'公共线路一直开着。收信，或替这次值班签退。',services:[{id:'contacts',label:'通讯录'},{id:'ruins',label:'废墟调查'},{id:'park',label:'撤离世界线'},...(!w.machines[0]?[{id:'collect',label:b?'领备用电':'取备用校样'}]:[])]},
 {id:'desk',name:b?'应急电台':'校刊编辑台',icon:b?'mic':'paper',blurb:b?'一边给电池充电，一边照看今天的广播。':'从滚筒里抽出第一张校样，油墨还没有干。',index:0,production:1,services:[{id:'story',label:active(w)?'继续故事':'听听动静',reason:(w.area===0&& !active(w)&&!candidates(w,b).length)?'今天的故事都听过了':undefined},{id:'collect',label:b?'收集备用电':'领取校样'},...(w.facts.includes('radio')?[{id:'tune',label:'收听试播'}]:[])]},
 {id:'press',name:facilities[b][1],icon:'gear',blurb:'为忙不过来的日子多留一份余量。',index:1,production:6,services:[]},
 {id:'roll',name:facilities[b][2],icon:'bolt',blurb:'大批量生产用的后援设备。',index:2,production:25,services:[]}
 ]:[
 {id:'watch',name:'校门值班亭',icon:'gate',blurb:'千禾在这里签收物资、指路，等最后一个人离校。',services:[{id:'post',label:w.posted?'查看签收单':b?'交付电量':'交付校刊',reason:!w.posted&&w.stock<20?'需 20 '+units[b]:undefined},{id:'map',label:'校园地图'},...(w.protocol?[{id:'park',label:'撤离世界线',source:'远程联络协议'}]:[])]},
 {id:'lost',name:'失物招领处',icon:'bag',blurb:'每件被拾起的小东西，都在等一个名字。',services:[{id:w.lost===0?'inspect':'returnFound',label:['看看篮子','归还失物','物归原主'][w.lost],reason:w.lost===2?'已经归还':undefined}]},
 {id:'kiosk',name:'放学小卖部',icon:'shop',blurb:'放学铃响过之后，还可以来换一件练习用品。',services:[{id:'store',label:'逛小卖部'}]}
 ]
 return list.map(s=>({...s,level:s.index!==undefined?w.machines[s.index]:undefined,services:s.services.map(k=>({...k,reason:k.reason??(s.index!==undefined&&!w.machines[s.index]?'先购置这台设施':undefined)}))}))
}
export const identify=(w:World,b:number,id:string)=>spots(w,b).find(s=>s.id===id)
export function offered(w:World,b:number,spot:string,service:string){return identify(w,b,spot)?.services.find(k=>k.id===service&&!k.reason)}
