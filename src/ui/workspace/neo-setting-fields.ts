import type { UIContext } from '../runtime/context';
import type { DatapackSingletonField } from '../../data-services/datapack/fragment-parser';
import { neoAction, neoLine, neoSelectControl, neoValue } from '../components/shared/neo-controls';

export type SettingMemberChange = {kind:'set';field:string;value:unknown}|{kind:'clear';field:string};
type Fmt=Pick<UIContext,'escapeHtml'>;
export type SettingChoices=readonly {id:string;label:string;disabled?:boolean}[];
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const disabled=(readOnly:boolean)=>readOnly?' disabled':'';
const val=(v:unknown)=>v===undefined?'':String(v);
const scopeNames={roster:'角色持有',gacha:'招募记录',equips:'装备',chatRead:'对话已读'} as const;
const affectionNames={maxLevel:'最高等级',expBeyond:'超过阶梯的经验需求',expCurve:'经验阶梯',defaultLevelCapByStar:'各星级等级上限'} as const;

export function renderNeoSettingFields(ctx:Fmt,key:DatapackSingletonField,raw:unknown,readOnly:boolean,items:SettingChoices=[],pending:ReadonlyMap<string,string>=new Map()):string{
  const v=object(raw),e=ctx.escapeHtml;
  const line=(id:string,label:string,body:string)=>neoLine(ctx,id,label,readOnly?'locked':'edit',body,undefined,true);
  const numeric=(id:string,value:unknown,attrs:string)=>'<input type="number" inputmode="decimal" '+attrs+' value="'+e(pending.get(id)??val(value))+'"'+disabled(readOnly)+'>';
  const clear=(field:string)=>!readOnly&&v[field]!==undefined?neoAction(ctx,'取消设置','data-setting-clear="'+field+'"'):'';
  // A historical setting displays its exact authored item, never a candidate
  // inferred from the current index. Keeping one disabled option also makes
  // missing/renamed historical items unambiguous.
  const item=(id:unknown,attrs:string)=>neoSelectControl(ctx,attrs+disabled(readOnly),val(id),readOnly
    ?[{id:val(id),label:val(id)||'未设置'}]:[{id:'',label:'选择物品'},...items],{missingReference:true,missingLabel:val(id)+'（当前来源未解析）'});
  if(key==='characterPersistConfig')return '<p>分别设置每种学生进度的保存范围。未设置时沿用游戏默认规则。</p><div class="neo-fields">'+Object.entries(scopeNames).map(([field,label])=>
    line(field,label,neoSelectControl(ctx,'data-setting-scalar="'+field+'"'+disabled(readOnly),val(v[field]),[{id:'',label:'默认规则'},{id:'global',label:'全局共享'},{id:'init',label:'按世界线独立'}]))).join('')+'</div>';
  if(key==='affectionConfig')return '<h3>等级</h3><div class="neo-fields">'+(['maxLevel','expBeyond'] as const).map(field=>line(field,affectionNames[field],numeric(field,v[field],'data-setting-scalar="'+field+'"')+clear(field))).join('')+'</div>'+
    (['expCurve','defaultLevelCapByStar'] as const).map(field=>{
      const rows=Array.isArray(v[field])?v[field] as unknown[]:[];
      return '<section><h3>'+affectionNames[field]+'</h3><div class="neo-fields">'+
        rows.map((value,i)=>line(field+':'+i,'第 '+(i+1)+' 项',numeric(field+':'+i,value,'data-setting-array="'+field+'" data-setting-index="'+i+'"')+
          (readOnly?'':neoAction(ctx,'移除','data-setting-remove="'+field+'" data-setting-index="'+i+'"',{danger:true})))).join('')+
        (!rows.length?'<p>'+(v[field]===undefined?'沿用默认值':'当前为空')+'</p>':'')+
        (readOnly?'':neoAction(ctx,'添加一项','data-setting-add-number="'+field+'"')+clear(field))+'</div></section>';
    }).join('');
  const gearRows=Array.isArray(v.expItems)?v.expItems:[];
  const level=object(v.levelCost);
  const row=(r:unknown,i:number)=>{
    const data=object(r);
    return '<div class="neo-fields" data-setting-gear-row="'+i+'">'+line('gear-item:'+i,'经验材料 '+(i+1),item(data.itemId,'data-setting-gear-item="'+i+'"'))+
      line('gear-exp:'+i,'提供经验',numeric('gear-exp:'+i,data.exp,'data-setting-gear-exp="'+i+'"')+
        (readOnly?'':neoAction(ctx,'移除','data-setting-gear-remove="'+i+'"',{danger:true})))+'</div>';
  };
  const addGear=(kind:'expItems'|'levelCost')=>readOnly?'':'<div class="neo-fields" data-setting-gear-new="'+kind+'">'+line(kind+':item','选择物品',item('','data-setting-new-item'))+
    line(kind+':count',kind==='expItems'?'提供经验':'每级消耗',numeric(kind+':count','','data-setting-new-number')+neoAction(ctx,'添加','data-setting-gear-add="'+kind+'"'))+'</div>';
  return '<h3>经验材料</h3>'+(!gearRows.length?'<p>尚无经验材料。</p>':'')+gearRows.map(row).join('')+addGear('expItems')+
    '<h3>每级额外消耗</h3>'+(v.levelCost===undefined?'<p>未设置额外消耗。</p>'+addGear('levelCost'):
      '<div class="neo-fields">'+line('gear-cost-item','材料',item(level.itemId,'data-setting-cost-item'))+
      line('gear-cost-amount','数量',numeric('gear-cost-amount',level.amount,'data-setting-cost-amount')+clear('levelCost'))+'</div>');
}

function number(v:string){if(!v.trim()||!Number.isFinite(Number(v)))throw new Error('请输入有效数值。');return Number(v);}
function array(v:Record<string,unknown>,field:string){return Array.isArray(v[field])?structuredClone(v[field] as unknown[]):[];}
export function settingChangeFromControl(control:HTMLElement,key:DatapackSingletonField,raw:unknown):SettingMemberChange|undefined {
  const v=object(raw),d=control.dataset;
  const input=control instanceof HTMLInputElement||control instanceof HTMLSelectElement?control.value:'';
  if(d.settingClear)return {kind:'clear',field:d.settingClear};
  if(d.settingScalar){const field=d.settingScalar;
    if(key==='characterPersistConfig')return input?{kind:'set',field,value:input}:{kind:'clear',field};
    return {kind:'set',field,value:number(input)};
  }
  const field=d.settingArray??d.settingRemove??d.settingAddNumber;
  if(field){
    const rows=array(v,field),i=Number(d.settingIndex);
    if(d.settingAddNumber)rows.push(1);
    else if(!Number.isSafeInteger(i)||i<0||i>=rows.length)throw new Error('集合位置已失效。');
    else if(d.settingRemove)rows.splice(i,1);
    else rows[i]=number(input);
    return {kind:'set',field,value:rows};
  }
  if(d.settingGearAdd){
    const root=control.closest('[data-setting-gear-new]');
    const asset=root?.querySelector<HTMLSelectElement>('[data-setting-new-item]')?.value;
    const amount=number(root?.querySelector<HTMLInputElement>('[data-setting-new-number]')?.value??'');
    if(!asset)throw new Error('请选择材料。');
    const field=d.settingGearAdd;
    return {kind:'set',field,value:field==='expItems'?[...array(v,field),{itemId:asset,exp:amount}]:{itemId:asset,amount}};
  }
  if(d.settingGearItem!==undefined||d.settingGearExp!==undefined||d.settingGearRemove!==undefined){
    const rows=array(v,'expItems'),i=Number(d.settingGearItem??d.settingGearExp??d.settingGearRemove);
    if(!Number.isSafeInteger(i)||i<0||i>=rows.length)throw new Error('经验材料已变化。');
    if(d.settingGearRemove!==undefined)rows.splice(i,1);
    else rows[i]={...object(rows[i]),...(d.settingGearItem!==undefined?{itemId:input}:{exp:number(input)})};
    return {kind:'set',field:'expItems',value:rows};
  }
  if(d.settingCostItem!==undefined||d.settingCostAmount!==undefined)return {kind:'set',field:'levelCost',value:{...object(v.levelCost),...(d.settingCostItem!==undefined?{itemId:input}:{amount:number(input)})}};
}
