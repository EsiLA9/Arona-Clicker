import type { UIContext } from '../runtime/context';
import type { FieldTripDef,FieldTripMapDef,TripActionDef,TripUnitDef } from '../../data-services/contracts/field-trip';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import type { EntityDraft,EntityRow } from './entity-document';
import type { EntityWorkbenchActions } from './entity-sources';
import { neoAction,neoLine,neoSelectControl,neoTextControl,neoValue } from '../components/shared/neo-controls';
import { bindNavi,renderNavi,type NaviItem,type NaviProvider } from '../components/shared/navi';
import {bindAuthorLocalInput,type AuthorLocalInput,type AuthorLocalField} from './author-local-input';
import { switchTabs } from '../components/shared/switch-tabs';

type Mutable<T>=T extends readonly (infer E)[]?Mutable<E>[]:T extends object?{-readonly [K in keyof T]:Mutable<T[K]>}:T;
type Trip=Mutable<FieldTripDef>;
type Change=(copy:Trip)=>void;
type Access<T>=(copy:Trip)=>T;
type Page='locations'|'cards'|'items'|'party';
interface Selection {page:Page;location?:string;scene?:string;unit?:string;card?:string;item?:string}
const selections=new WeakMap<EntityDraft,Selection>();
const unitKinds=['enemy','openable','information','doubt','exercise'] as const;
const effects=['伤害','护盾','治疗量','调查力','观察力','说服力'] as const;
const buffs=['shield','weakness'] as const;
const finishes=['击杀','击退','恢复满','打开','查明','释疑'] as const;
const actionKinds=['damage','reduce','recover','applyBuff','controlAction'] as const;
const defaults={enemy:{kind:'enemy',hp:1},student:{kind:'student',hp:1}} as const;
const choices=(values:readonly string[])=>values.map(id=>({id,label:id}));
const idOf=(prefix:string,existing:readonly {id:string}[])=>{let i=1;while(existing.some(r=>r.id===prefix+'-'+i))i++;return prefix+'-'+i;};
const num=(raw:string)=>raw.trim()===''?NaN:Number(raw);
const split=(raw:string)=>raw.split(/[，,\n]/).map(s=>s.trim()).filter(Boolean);
const action=(kind:TripActionDef['type'],recipient:'self'|'selected'='selected'):Mutable<TripActionDef>=>{
  switch(kind){case 'damage':return {type:kind,target:recipient,amount:1};case 'reduce':return {type:kind,target:recipient,amount:1,effect:'调查力'};
    case 'recover':return {type:kind,target:recipient,amount:1,resource:'hp'};case 'applyBuff':return {type:kind,target:recipient,amount:1,buff:'shield'};case 'controlAction':return {type:kind,target:'selected'};}
};
interface Ports {
  row:EntityRow;draft:EntityDraft;ctrl:EntityWorkbenchActions;editable:boolean;
  canWrite():boolean;refresh():void;commit(value:FieldTripDef,root?:HTMLElement,group?:string):string|undefined;local:AuthorLocalInput;witness:string;
  refs(table:DatapackListField):NaviItem[];skills():NaviItem[];
}

/** The finite route has its own local identities and rules. These controls issue
 * one validated fieldTrip replacement, never AreaMap commands or arbitrary paths. */
export function neoFieldTripEditor(ctx:UIContext,map:FieldTripMapDef,p:Ports){
  const e=ctx.escapeHtml,t=map.fieldTrip as Trip,mode=p.editable?'edit':'locked',disabled=p.editable?'':' disabled';
  const sel=selections.get(p.draft)??{page:'locations' as const};selections.set(p.draft,sel);
  const changes=new Map<string,(raw:string)=>Change>(),buttons=new Map<string,Change>(),refs=new Map<string,{rows:NaviItem[];table?:DatapackListField;apply:(values:string[])=>Change}>();
  const execute=(change:Change,root?:HTMLElement,group?:string)=>{
    try{if(!p.editable||!p.canWrite())throw Error('当前来源或版本不可写。');const next=structuredClone(t);change(next);return p.commit(next,root,group);}
    catch(error){const reason=error instanceof Error?error.message:String(error);p.draft.message=reason;const out=root?.querySelector<HTMLElement>('[data-neo-specialized-status]');if(out)out.textContent=reason;return reason;}
  };
  const section=(title:string,body:string)=>'<section class="neo-fields"><h3>'+e(title)+'</h3>'+body+'</section>';
  const line=(key:string,label:string,body:string)=>neoLine(ctx,'trip:'+key,label,mode,body,undefined,true);
  const fixed=(key:string,label:string,value:string)=>neoValue(ctx,'trip:'+key,label,value,'fixed');
  const button=(key:string,label:string,change:Change,danger=false)=>{if(!p.editable)return '';buttons.set(key,change);return neoAction(ctx,label,`data-trip-action="${e(key)}"`,{danger});};
  const input=(key:string,label:string,value:string|number|undefined,change:(raw:string)=>Change,opts:{multiline?:boolean;number?:boolean}={})=>{
    changes.set(key,change);return line(key,label,neoTextControl(ctx,`data-trip-field="${e(key)}" data-trip-before="${e(String(value??''))}"${disabled}${opts.number?' inputmode="decimal"':''}`,String(value??''),{multiline:opts.multiline}));
  };
  const pick=(key:string,label:string,value:string|undefined,values:readonly string[],change:(raw:string)=>Change,optional=false)=>{
    changes.set(key,change);return line(key,label,neoSelectControl(ctx,`data-trip-field="${e(key)}" data-trip-before="${e(value??'')}"${disabled}`,value??'',optional?[{id:'',label:'默认 / 未声明'},...choices(values)]:choices(values)));
  };
  const flag=(key:string,label:string,value:boolean|undefined,change:(v:boolean|undefined)=>Change,optional=true)=>pick(key,label,value===undefined?undefined:String(value),['true','false'],raw=>change(raw===''?undefined:raw==='true'),optional);
  const text=(key:string,label:string,value:string|undefined,change:(v:string|undefined)=>Change,optional=false,multiline=false)=>input(key,label,value,raw=>change(optional&&!raw.trim()?undefined:raw),{multiline});
  const numeric=(key:string,label:string,value:number|undefined,change:(v:number|undefined)=>Change,optional=false)=>input(key,label,value,raw=>change(optional&&!raw.trim()?undefined:num(raw)),{number:true});
  const choose=(key:string,label:string,value:string|undefined,rows:readonly {id:string;name:string}[])=>line(key,label,neoSelectControl(ctx,`data-trip-select="${key}"`,value??'',rows.length?rows.map(r=>({id:r.id,label:r.name+' · '+r.id})):[{id:'',label:'暂无内容'}]));
  const refProvider:NaviProvider<NaviItem>|undefined=p.ctrl.effectEditorModal&&!ctx.historicalAuthorFile?{escape:e,context:ctx,modal:p.ctrl.effectEditorModal,rows:field=>refs.get(field.key)?.rows??[],directory:(field,rows)=>refs.get(field.key)?.table?p.ctrl.referenceDirectory?.(ctx)?.(field,rows):undefined,
    save(field,values){const item=refs.get(field.key);return !!item&&values.every(id=>item.rows.filter(r=>r.value===id&&!r.disabled).length===1)&&execute(item.apply(values))===undefined;},
    canBrowse:item=>!!item.source,browse(field,item){const table=refs.get(field.key)?.table;if(table&&item.source)p.ctrl.files.openDeclaration(item.source,table,item.value,item.path,true);}}:undefined;
  const reference=(key:string,label:string,values:readonly string[],rows:NaviItem[],apply:(values:string[])=>Change,{multiple=false,required=false,table,kind='trip'}:{multiple?:boolean;required?:boolean;table?:DatapackListField;kind?:string}={})=>{
    refs.set(key,{rows,table,apply});return refProvider?renderNavi(refProvider,{key,owner:p.row.key,scope:p.row.record,kind,label,values:[...values],multiple,required,readOnly:!p.editable,preview:kind==='image'}):fixed(key,label,values.join('、')||'—');
  };
  const localRows=(rows:readonly {id:string;name:string}[])=>rows.map(r=>({value:r.id,label:r.name}));
  const external=(key:string,label:string,value:string|undefined,table:DatapackListField,kind:string,change:(v:string|undefined)=>Change)=>reference(key,label,value?[value]:[],p.refs(table),v=>change(v[0]),{table,kind});
  const move=(key:string,index:number,count:number,get:Access<unknown[]>)=>(index>0?button(key+':up','上移',x=>{const list=get(x);list.splice(index-1,0,list.splice(index,1)[0]);}):'')+(index<count-1?button(key+':down','下移',x=>{const list=get(x);list.splice(index+1,0,list.splice(index,1)[0]);}):'');
  const localCards=(kind:'player'|'intent')=>t.cards.filter(c=>kind==='intent'?c.kind==='intent':c.kind!=='intent');
  const finds=(prefix:string,values:Trip['locations'][number]['scenes'][number]['finds'],access:Access<{finds?:Mutable<NonNullable<typeof values>>}>)=>{
    const list=values??[],available=(t.items??[]).filter(i=>!list.some(v=>v.id===i.id));
    return list.map((v,i)=>numeric(prefix+':'+i,(t.items??[]).find(x=>x.id===v.id)?.name??v.id,v.count,n=>x=>{access(x).finds![i].count=n!;})+button(prefix+':remove:'+i,'移除此物品',x=>{const target=access(x);target.finds!.splice(i,1);if(!target.finds!.length)delete target.finds;},true)).join('')+
      (available.length?reference(prefix+':add','追加物品',[],localRows(available),v=>x=>{if(v[0])(access(x).finds??=[]).push({id:v[0],count:1});}):'');
  };
  const unitFields=(prefix:string,u:Mutable<TripUnitDef>,access:Access<Mutable<TripUnitDef>>,party=false)=>{
    let body=party?fixed(prefix+':kind','单位种类','student'):pick(prefix+':kind','单位种类',u.kind,unitKinds,v=>x=>{access(x).kind=v as TripUnitDef['kind'];});
    body+=numeric(prefix+':hp','HP / 状态量',u.hp,v=>x=>{access(x).hp=v!;});
    for(const key of ['sCost','capacity','regen','defense','speed'] as const)body+=numeric(prefix+':'+key,({sCost:'初始技力',capacity:'技力上限',regen:'恢复量',defense:'防御',speed:'速度'})[key],u[key],v=>x=>{access(x)[key]=v;},true);
    for(const key of ['meter','energy'] as const)body+=text(prefix+':'+key,key==='meter'?'状态量名称':'技力名称',u[key],v=>x=>{access(x)[key]=v;},true);
    body+=pick(prefix+':finish','耗尽结果',u.finish,finishes,v=>x=>{access(x).finish=(v||undefined) as TripUnitDef['finish'];},true);
    body+=reference(prefix+':receives','可接受效果',u.receives??[],effects.map(value=>({value,label:value})),v=>x=>{access(x).receives=v as Mutable<NonNullable<TripUnitDef['receives']>>;},{multiple:true})+
      (u.receives===undefined?fixed(prefix+':defaultReceives','适用规则','沿用该类型默认效果')+button(prefix+':noReceives','不接受任何效果',x=>{access(x).receives=[];}):button(prefix+':defaultReceives','恢复类型默认效果',x=>{delete access(x).receives;}));
    if(u.trait)body+=text(prefix+':traitName','特性名称',u.trait.name,v=>x=>{access(x).trait!.name=v!;})+pick(prefix+':when','触发时机',u.trait.when,['enter','hit'],v=>x=>{access(x).trait!.when=v as 'enter'|'hit';})+pick(prefix+':buff','附加状态',u.trait.buff,buffs,v=>x=>{access(x).trait!.buff=v as 'shield'|'weakness';})+numeric(prefix+':traitAmount','状态量',u.trait.amount,v=>x=>{access(x).trait!.amount=v!;})+button(prefix+':removeTrait','移除特性',x=>{delete access(x).trait;},true);
    else body+=button(prefix+':addTrait','添加特性',x=>{access(x).trait={name:'新特性',when:'enter',buff:'shield',amount:1};});
    return body;
  };
  const li=Math.max(0,t.locations.findIndex(l=>l.id===sel.location)),location=t.locations[li];
  const si=location?Math.max(0,location.scenes.findIndex(s=>s.id===sel.scene)):0,scene=location?.scenes[si];
  const allScenes=t.locations.flatMap(l=>l.scenes),flat=allScenes.findIndex(s=>s.id===scene?.id);
  const before=allScenes.slice(0,flat),after=allScenes.slice(flat+1),unitRows=scene?.units??[];
  const ui=Math.max(0,unitRows.findIndex(u=>u.id===sel.unit)),sceneUnit=unitRows[ui];
  const metered=unitRows.filter(u=>u.unit),loc:Access<Trip['locations'][number]>=x=>x.locations[li],sc:Access<Trip['locations'][number]['scenes'][number]>=x=>loc(x).scenes[si],su:Access<Trip['locations'][number]['scenes'][number]['units'][number]>=x=>sc(x).units[ui];
  const freshScene=()=>({id:idOf('scene',allScenes),name:'新场景',objective:'待编辑目标',line:'待编辑演出',themes:[],units:[],goal:{kind:'rest' as const,limit:1}});
  let locations=section('地点与路线',choose('location','地点',location?.id,t.locations)+button('addLocation','新增地点',x=>{const id=idOf('location',x.locations);x.locations.splice(Math.max(0,x.locations.length-1),0,{id,name:'新地点',scenes:[freshScene()]});sel.location=id;sel.scene=undefined;}));
  if(location){
    locations+=section('地点内容',fixed('locationId','局部 ID',location.id)+text('locationName','名称',location.name,v=>x=>{loc(x).name=v!;})+move('location',li,t.locations.length,x=>x.locations)+button('removeLocation','移除地点',x=>{x.locations.splice(li,1);},true)+choose('scene','场景',scene?.id,location.scenes)+button('addScene','新增场景',x=>{const s=freshScene();const list=loc(x).scenes;list.splice(list.at(-1)?.goal.kind==='end'?list.length-1:list.length,0,s);sel.scene=s.id;}));
  }
  if(scene){
    const goal=scene.goal;
    let goals=pick('goalKind','完成条件',goal.kind,['targets','rest','end'],v=>x=>{const s=sc(x);s.goal=v==='targets'?{kind:'targets',targets:metered[0]?[metered[0].id]:[],limit:1,timeout:'failure'}:v==='rest'?{kind:'rest',limit:1}:{kind:'end'};});
    if(goal.kind!=='end')goals+=numeric('goalLimit','行动限制',goal.limit,v=>x=>{const g=sc(x).goal;if(g.kind!=='end')g.limit=v!;});
    if(goal.kind==='targets')goals+=reference('goalTargets','目标对象',goal.targets,localRows(metered),v=>x=>{const g=sc(x).goal;if(g.kind==='targets')g.targets=v;},{multiple:true,required:true})+flag('goalAny','完成任意一个即可',goal.any,v=>x=>{const g=sc(x).goal;if(g.kind==='targets')g.any=v;})+pick('goalTimeout','超时结果',goal.timeout,['timeout','failure'],v=>x=>{const g=sc(x).goal;if(g.kind==='targets')g.timeout=v as 'timeout'|'failure';})+pick('goalDefeat','演习退场结果',goal.defeat,['timeout'],v=>x=>{const g=sc(x).goal;if(g.kind==='targets')g.defeat=(v||undefined) as 'timeout'|undefined;},true);
    locations+=section('场景内容',fixed('sceneId','局部 ID',scene.id)+text('sceneName','名称',scene.name,v=>x=>{sc(x).name=v!;})+text('objective','目标说明',scene.objective,v=>x=>{sc(x).objective=v!;},false,true)+text('line','入场演出',scene.line,v=>x=>{sc(x).line=v!;},false,true)+input('sceneThemes','场景关键词（逗号分隔）',scene.themes.join('，'),raw=>x=>{sc(x).themes=split(raw);})+pick('skin','外观语境',scene.skin,['standard','debate','baseball'],v=>x=>{sc(x).skin=(v||undefined) as typeof scene.skin;},true)+flag('exercise','演习场景',scene.exercise,v=>x=>{sc(x).exercise=v;})+move('scene',si,location.scenes.length,x=>loc(x).scenes)+button('removeScene','移除场景',x=>{loc(x).scenes.splice(si,1);},true))+section('目标与结果',goals+(['success','timeout','failure'] as const).map(key=>text('result:'+key,({success:'成功演出',timeout:'超时演出',failure:'失败演出'})[key],scene[key],v=>x=>{sc(x)[key]=v;},true,true)).join('')+finds('sceneFind',scene.finds,sc));
    const exits=scene.exits??[];
    locations+=section('路线分支',exits.map((exit,i)=>reference('exit:'+i,'出口 '+(i+1),[exit.sceneId],localRows(after),v=>x=>{sc(x).exits![i].sceneId=v[0];},{required:true})+text('exitNote:'+i,'出口说明',exit.note,v=>x=>{sc(x).exits![i].note=v!;})+button('removeExit:'+i,'移除出口',x=>{const s=sc(x);s.exits!.splice(i,1);if(!s.exits!.length)delete s.exits;},true)).join('')+(goal.kind!=='end'&&after.some(s=>!exits.some(e=>e.sceneId===s.id))?reference('newExit','新增出口',[],localRows(after.filter(s=>!exits.some(e=>e.sceneId===s.id))),v=>x=>{if(v[0])(sc(x).exits??=[]).push({sceneId:v[0],note:'前往下一处'});}):'')+(!exits.length?fixed('defaultExit','推进规则',goal.kind==='end'?'结束':'按声明顺序推进'):''));
    const benefit=scene.entryBenefit,branch=scene.successBranch;
    locations+=section('入场收益与结果分支',(benefit?reference('benefitAfter','前置场景',[benefit.after],localRows(before),v=>x=>{sc(x).entryBenefit!.after=v[0];},{required:true})+reference('benefitTarget','受益单位',[benefit.target],localRows(metered),v=>x=>{sc(x).entryBenefit!.target=v[0];},{required:true})+numeric('benefitReduce','状态降低',benefit.reduce,v=>x=>{sc(x).entryBenefit!.reduce=v!;})+text('benefitText','入场文字',benefit.text,v=>x=>{sc(x).entryBenefit!.text=v!;})+button('removeBenefit','移除入场收益',x=>{delete sc(x).entryBenefit;},true):before.length&&metered.length?button('addBenefit','添加入场收益',x=>{sc(x).entryBenefit={after:before.at(-1)!.id,target:metered[0].id,reduce:1,text:'发现有利条件'};}):'')+(branch?reference('branchTarget','成功对象',[branch.target],localRows(metered),v=>x=>{sc(x).successBranch!.target=v[0];},{required:true})+text('branchText','分支演出',branch.text,v=>x=>{sc(x).successBranch!.text=v!;})+button('removeBranch','移除成功分支',x=>{delete sc(x).successBranch;},true):metered.length?button('addBranch','添加成功分支',x=>{sc(x).successBranch={target:metered[0].id,text:'成功完成'};}):''));
    locations+=section('场景单位和对象',choose('unit','对象',sceneUnit?.id,unitRows)+button('addUnit','新增对象',x=>{const id=idOf('object',sc(x).units);sc(x).units.push({id,name:'新对象',description:'待编辑说明'});sel.unit=id;}));
    if(sceneUnit){locations+=section('对象内容',fixed('unitId','局部 ID',sceneUnit.id)+text('unitName','名称',sceneUnit.name,v=>x=>{su(x).name=v!;})+text('unitDescription','对象说明',sceneUnit.description,v=>x=>{su(x).description=v!;},false,true)+external('portrait','头像',sceneUnit.portraitPicId,'pics','image',v=>x=>{su(x).portraitPicId=v;})+move('unit',ui,unitRows.length,x=>sc(x).units)+button('removeUnit','移除对象',x=>{sc(x).units.splice(ui,1);},true));
      locations+=section('对象状态',sceneUnit.unit?unitFields('object',sceneUnit.unit,x=>su(x).unit!)+reference('unitCards','行动意图',sceneUnit.cardIds??[],localRows(localCards('intent')),v=>x=>{su(x).cardIds=v.length?v:undefined;},{multiple:true})+text('unitComplete','完成演出',sceneUnit.complete,v=>x=>{su(x).complete=v;},true)+finds('unitFind',sceneUnit.finds,su)+button('removeUnitState','移除状态模板',x=>{delete su(x).unit;},true):button('addUnitState','添加状态模板',x=>{su(x).unit={...defaults.enemy};}));
    }
  }
  const ci=Math.max(0,t.cards.findIndex(c=>c.id===sel.card)),card=t.cards[ci],cd:Access<Trip['cards'][number]>=x=>x.cards[ci];
  let cards=section('行为卡组',choose('card','卡牌',card?.id,t.cards)+button('addCard','新增卡牌',x=>{const id=idOf('card',x.cards);x.cards.push({id,name:'新卡牌',kind:'normal',cost:0,target:{kind:'self',retarget:false},actions:[action('recover','self')]});sel.card=id;}));
  if(card){
    cards+=section('卡面与使用',fixed('cardId','局部 ID',card.id)+text('cardName','名称',card.name,v=>x=>{cd(x).name=v!;})+text('cardDescription','说明',card.description,v=>x=>{cd(x).description=v;},true,true)+pick('cardKind','牌组种类',card.kind,['normal','skill','intent'],v=>x=>{cd(x).kind=v as typeof card.kind;})+pick('cardRow','站位限制',card.row,['any','front','back'],v=>x=>{cd(x).row=(v||undefined) as typeof card.row;},true)+input('cardThemes','适用关键词（逗号分隔）',card.themes?.join('，'),raw=>x=>{cd(x).themes=split(raw).length?split(raw):undefined;})+
      fixed('cardArtType','背景类型',card.art?.type??'默认（未声明）')+external('cardArt','中心图',card.art?.centerPicId,'pics','image',v=>x=>{const c=cd(x);if(v)c.art={type:'default',centerPicId:v};else if(c.art)delete c.art.centerPicId;})+(card.art?button('removeArt','移除卡面设置',x=>{delete cd(x).art;},true):button('addArt','显式默认卡面',x=>{cd(x).art={type:'default'};}))+
      move('card',ci,t.cards.length,x=>x.cards)+button('removeCard','移除卡牌',x=>{x.cards.splice(ci,1);},true));
    cards+=section('数值和适用目标',numeric('cardCost','技力消耗',card.cost,v=>x=>{cd(x).cost=v!;})+(['gain','priority','speed'] as const).map(key=>numeric('card:'+key,({gain:'技力获得',priority:'优先级',speed:'速度'})[key],card[key],v=>x=>{cd(x)[key]=v;},true)).join('')+pick('cardEffect','主要效果',card.effect,effects,v=>x=>{cd(x).effect=(v||undefined) as typeof card.effect;},true)+pick('targetKind','目标形式',card.target.kind,['owner','self','otherActor','otherCard'],v=>x=>{cd(x).target.kind=v as typeof card.target.kind;})+pick('targetSide','目标阵营',card.target.side,['ally','opponent','any'],v=>x=>{cd(x).target.side=(v||undefined) as typeof card.target.side;},true)+reference('targetKinds','适用对象种类',card.target.kinds??[],['student',...unitKinds].map(value=>({value,label:value})),v=>x=>{cd(x).target.kinds=v.length?v as Mutable<NonNullable<typeof card.target.kinds>>:undefined;},{multiple:true})+flag('retarget','允许重新选目标',card.target.retarget,v=>x=>{cd(x).target.retarget=v!;},false));
    if(card.target.kind!=='otherCard')cards+=button('convertInterrupt','改为打断卡（替换动作'+(card.rank?'并移除属性加权':'')+'）',x=>{const c=cd(x);c.target.kind='otherCard';c.actions=[action('controlAction')];delete c.rank;});
    else cards+=button('convertActor','改为对象卡（替换动作）',x=>{const c=cd(x);c.target.kind='otherActor';c.actions=[action('damage')];});
    cards+=section('有序动作',card.actions.map((a,i)=>{const get=(x:Trip)=>cd(x).actions[i];const prefix='action:'+i;let fields=pick(prefix+':type','动作 '+(i+1),a.type,actionKinds,v=>x=>{cd(x).actions[i]=action(v as TripActionDef['type'],a.target);})+pick(prefix+':target','作用目标',a.target,['self','selected'],v=>x=>{get(x).target=v as 'self'|'selected';});
      if(a.type!=='controlAction')fields+=numeric(prefix+':amount','数值',a.amount,v=>x=>{const current=get(x);if(current.type!=='controlAction')current.amount=v!;});
      if(a.type==='damage')fields+=numeric(prefix+':pierce','穿透',a.pierce,v=>x=>{const current=get(x);if(current.type==='damage')current.pierce=v;},true);
      if(a.type==='reduce')fields+=pick(prefix+':effect','调查/说服',a.effect,['调查力','说服力'],v=>x=>{const current=get(x);if(current.type==='reduce')current.effect=v as typeof a.effect;});
      if(a.type==='recover')fields+=pick(prefix+':resource','恢复对象',a.resource,['hp','sCost'],v=>x=>{const current=get(x);if(current.type==='recover')current.resource=v as typeof a.resource;});
      if(a.type==='applyBuff')fields+=pick(prefix+':buff','状态类型',a.buff,buffs,v=>x=>{const current=get(x);if(current.type==='applyBuff')current.buff=v as typeof a.buff;});
      const reorder=(to:number):Change=>x=>{const c=cd(x),index=c.rank?.scale?.actionIndex,scaled=index===undefined?undefined:c.actions[index];c.actions.splice(to,0,c.actions.splice(i,1)[0]);if(scaled&&c.rank?.scale)c.rank.scale.actionIndex=c.actions.indexOf(scaled);};
      const remove=():Change=>x=>{const c=cd(x),index=c.rank?.scale?.actionIndex;if(index===i)throw Error('请先移除该动作的等级换算。');c.actions.splice(i,1);if(index!==undefined&&index>i)c.rank!.scale!.actionIndex=index-1;};
      return fields+(i>0?button(prefix+':up','上移',reorder(i-1)):'')+(i<card.actions.length-1?button(prefix+':down','下移',reorder(i+1)):'')+button(prefix+':remove','移除动作',remove(),true);}).join('')+button('addAction','添加动作',x=>{cd(x).actions.push(action(card.target.kind==='otherCard'?'controlAction':'damage'));}));
    cards+=section('来源与属性',flag('innate','角色自带',card.innate,v=>x=>{cd(x).innate=v;})+reference('cardCharacters','角色来源',card.characterIds??[],p.refs('characters'),v=>x=>{cd(x).characterIds=v.length?v:undefined;},{multiple:true,table:'characters',kind:'character'})+reference('cardGears','装备来源',card.gearIds??[],p.refs('gears'),v=>x=>{cd(x).gearIds=v.length?v:undefined;},{multiple:true,table:'gears',kind:'gear'})+reference('cardSkills','技能来源',card.skillIds??[],p.skills(),v=>x=>{cd(x).skillIds=v.length?v:undefined;},{multiple:true,kind:'skill'})+(card.rank?input('rankWeights','六维权重（合计100，逗号分隔）',card.rank.weights.join('，'),raw=>x=>{cd(x).rank!.weights=split(raw).map(num);})+(card.rank.scale?numeric('scaleIndex','倍率对应动作（从0开始）',card.rank.scale.actionIndex,v=>x=>{cd(x).rank!.scale!.actionIndex=v!;})+input('scaleAmounts','等级数值（F 到 SSS，最多九阶）',card.rank.scale.amounts.join('，'),raw=>x=>{cd(x).rank!.scale!.amounts=split(raw).map(num);})+button('removeScale','移除等级换算',x=>{delete cd(x).rank!.scale;},true):button('addScale','添加等级换算',x=>{const index=card.actions.findIndex(a=>a.type!=='controlAction'&&!(a.type==='recover'&&a.resource==='sCost'));if(index>=0)cd(x).rank!.scale={actionIndex:index,amounts:[1]};}))+button('removeRank','移除属性加权',x=>{delete cd(x).rank;},true):card.kind!=='intent'?button('addRank','添加属性加权',x=>{cd(x).rank={weights:[100,0,0,0,0,0]};}):''));
  }
  const itemRows=t.items??[],ii=Math.max(0,itemRows.findIndex(i=>i.id===sel.item)),item=itemRows[ii],it:Access<NonNullable<Trip['items']>[number]>=x=>x.items![ii];
  const items=section('局内物品',choose('item','物品',item?.id,itemRows)+button('addItem','添加局内物品',x=>{const id=idOf('item',x.items??[]);(x.items??=[]).push({id,name:'新物品',description:'待编辑说明'});sel.item=id;})+(item?fixed('itemId','局部 ID',item.id)+text('itemName','名称',item.name,v=>x=>{it(x).name=v!;})+text('itemDescription','说明',item.description,v=>x=>{it(x).description=v!;},false,true)+external('itemIcon','图标',item.iconPicId,'pics','image',v=>x=>{it(x).iconPicId=v;})+move('item',ii,itemRows.length,x=>x.items!)+button('removeItem','移除物品',x=>{x.items!.splice(ii,1);},true):''));
  const party=section('队伍初始状态',unitFields('party',t.party.unit,x=>x.party.unit,true))+section('卡组与六维',reference('partyCards','初始行为卡',t.party.cardIds,localRows(localCards('player')),v=>x=>{x.party.cardIds=v;},{multiple:true,required:true})+input('partyStats','基准六维（逗号分隔，空白沿用角色属性）',t.party.stats?.join('，'),raw=>x=>{x.party.stats=raw.trim()?split(raw).map(num):undefined;}));
  const tabs=switchTabs<Page>(ctx,'center','trip-page','玩法结构',[{id:'locations',label:'地点与场景'},{id:'cards',label:'行为卡'},{id:'items',label:'持有物'},{id:'party',label:'队伍'}],sel.page);
  return {key:JSON.stringify(sel),html:tabs.html+({locations,cards,items,party})[sel.page],bind(root:HTMLElement,signal:AbortSignal){
    const releaseTabs=tabs.bind(root,page=>{if(p.local.composing)return;sel.page=page;p.refresh();});
    const releaseNavi=refProvider?bindNavi(root,{...refProvider,save(f,v){return !signal.aborted&&root.isConnected&&refProvider.save(f,v);}}):undefined;
    const scope=sel.page==='locations'?['location',location?.id,'scene',scene?.id,'unit',sceneUnit?.id]:sel.page==='cards'?['card',card?.id]:sel.page==='items'?['item',item?.id]:['party'];
    const identify=(control:HTMLElement):AuthorLocalField|undefined=>{
      const key=control.dataset.tripField;if(!key)return;
      // Local declarations with stable IDs never share input across selections.
      // Ordered anonymous rows additionally witness the accepted row, preventing
      // an externally replaced or reordered row from inheriting stale text.
      const i=Number(key.split(':')[1]);let rowWitness:unknown;
      if(key.startsWith('action:'))rowWitness=card?.actions[i];
      else if(key.startsWith('exitNote:'))rowWitness=scene?.exits?.[i];
      else if(key.startsWith('sceneFind:'))rowWitness=scene?.finds?.[i];
      else if(key.startsWith('unitFind:'))rowWitness=sceneUnit?.finds?.[i];
      return {group:JSON.stringify(['trip',...scope,key,rowWitness]),key:'value'};
    };
    const updatePending=(blocked=false)=>{const discard=root.querySelector<HTMLElement>('[data-special-discard]');if(discard)discard.hidden=!p.local.pending;const out=root.querySelector<HTMLElement>('[data-neo-specialized-status]');if(out&&p.local.pending)out.textContent=blocked?'请先确认或放弃另一项输入。':'存在未确认的局部输入。';};
    const restore=p.editable?bindAuthorLocalInput(root,signal,p.local,p.witness,identify,()=>!signal.aborted&&root.isConnected&&p.canWrite(),updatePending,()=>!p.draft.inputs.size):undefined;
    root.addEventListener('change',event=>{const el=event.target;if(!(el instanceof HTMLInputElement||el instanceof HTMLSelectElement||el instanceof HTMLTextAreaElement))return;
      const selection=el.dataset.tripSelect as keyof Selection|undefined;if(selection&&selection!=='page'){if(p.local.composing){el.value=({location:location?.id,scene:scene?.id,unit:sceneUnit?.id,card:card?.id,item:item?.id})[selection]??'';return;}sel[selection]=el.value;if(selection==='location'){sel.scene=undefined;sel.unit=undefined;}if(selection==='scene')sel.unit=undefined;p.refresh();return;}
      const entry=el.dataset.tripField&&changes.get(el.dataset.tripField);if(entry&&!p.local.composing){const error=execute(entry(el.value),root,identify(el)?.group);if(error){el.setAttribute('aria-invalid','true');el.title=error;}else el.removeAttribute('aria-invalid');}
    },{signal});
    root.addEventListener('click',event=>{const el=(event.target as Element).closest<HTMLElement>('[data-trip-action]');const change=el?.dataset.tripAction&&buttons.get(el.dataset.tripAction);if(change)execute(change,root);},{signal});
    return {afterContentUpdate:()=>restore?.(),dispose(){releaseTabs();releaseNavi?.();}};
  }};
}
