import {professionalLocalGroup} from './neo-professional-input';
import type { UIContext } from '../runtime/context';
import type { BackgroundLayerDef, ThemeDef, PresentationRegion, PresentationHostState, PresentationHostDef, PresentationHostStateDef } from '../../engine/types/theme';
import { neoAction, neoLine, neoSelectControl, neoTextControl, neoValue } from '../components/shared/neo-controls';
import { LAYER_ATTACHMENT_VALUES, LAYER_BLEND_VALUES, LAYER_REPEAT_VALUES, LAYER_POSITION_PATTERN, LAYER_SIZE_PATTERN, isRenderableLayerValue, isUsableLayerId } from '../utilities/layer-css-safety';
import { getPresentationTargets } from '../presentation/presentation-targets';
import { parseColor } from '../../engine/core/color';
import { roles } from '../../engine/theme-next/types';

type Rows=readonly {value:string;label:string}[];
type Layer=BackgroundLayerDef & {region?:PresentationRegion};
type LayerList={label:string;rows:Layer[];regional?:boolean};
const regions:PresentationRegion[]=['shell','header','leftPanel','centerPanel','rightPanel','footer','story','modal'];
const states:PresentationHostState[]=['default','active','inactive','disabled'];
const kinds=['empty','solid','gradient','image'] as const;
const defaults={empty:'',solid:'#ffffff',gradient:'linear-gradient(135deg, #ffffff, #ddeeff)',image:''};

/** The same authored layering controls serve base, state and explicitly declared UI paint layers. */
export function neoThemeLayers(ctx:UIContext,theme:ThemeDef,editable:boolean,pics:()=>Rows,commit:(field:keyof ThemeDef,value:unknown,root:HTMLElement,localGroup?:string)=>void,report:(message:string)=>void){
  const e=ctx.escapeHtml,disabled=editable?'':' disabled',mode=editable?'edit':'locked';
  const attrs=(list:string,action:string,i?:number)=>`data-neo-layer-list="${e(list)}" data-neo-layer-action="${e(action)}"${i===undefined?'':` data-layer-index="${i}"`}${disabled}`;
  const options=(values:readonly string[])=>values.map(id=>({id,label:id}));
  const select=(list:string,action:string,value:string,opts:readonly {id:string;label:string}[],i?:number)=>neoSelectControl(ctx,attrs(list,action,i),value,opts);
  const input=(list:string,action:string,value:string,i?:number)=>neoTextControl(ctx,attrs(list,action,i),value);
  const button=(list:string,action:string,label:string,i?:number)=>editable?neoAction(ctx,label,attrs(list,action,i)):'';
  const line=(id:string,label:string,body:string)=>neoLine(ctx,'layer-'+id,label,mode,body,undefined,true);
  const section=(title:string,body:string)=>`<section class="neo-fields"><h3>${e(title)}</h3>${body}</section>`;
  const lists=new Map<string,LayerList>();
  const list=(id:string,label:string,rows:Layer[]|undefined,regional=false)=>{lists.set(id,{label,rows:rows??[],regional});return (rows??[]).map((layer,i)=>{
    const key=id+'-'+i;
    return line(key,`${label} ${i+1}`,input(id,'id',layer.id??'',i)+select(id,'kind',layer.kind,options(kinds),i)+(i>0?button(id,'up','↑',i):'')+(i<(rows?.length??0)-1?button(id,'down','↓',i):'')+button(id,'remove','移除',i))+
      (regional?line(key+'-region','区域',select(id,'region',layer.region??'shell',options(regions),i)):'')+
      (layer.kind==='empty'?'':line(key+'-value','图层内容',layer.kind==='image'?select(id,'value',layer.value,[{id:'',label:'选择图片'},...(editable?pics():[]).map(x=>({id:x.value,label:x.label}))],i):input(id,'value',layer.value,i)))+
      line(key+'-opacity','透明度 / 缩放 / 旋转',input(id,'opacity',String(layer.opacity??''),i)+input(id,'scale',String(layer.scale??''),i)+input(id,'rotation',String(layer.rotation??''),i))+
      line(key+'-geometry','位置 / 尺寸',input(id,'position',layer.position??'',i)+input(id,'size',layer.size??'',i))+
      line(key+'-composite','重复 / 混合 / 附着',select(id,'repeat',layer.repeat??'',options(['',...LAYER_REPEAT_VALUES]),i)+select(id,'blendMode',layer.blendMode??'',options(['',...LAYER_BLEND_VALUES]),i)+select(id,'attachment',layer.attachment??'',options(['',...LAYER_ATTACHMENT_VALUES]),i))+
      line(key+'-enabled','参与渲染',select(id,'enabled',layer.enabled===undefined?'':String(layer.enabled),[{id:'',label:'默认'},{id:'true',label:'启用'},{id:'false',label:'关闭'}],i));
  }).join('')+button(id,'add','新增图层');};
  const variants=theme.backgroundVariants??[],presentation=theme.presentation??{},hosts=presentation.hosts??[],panels=presentation.panels??[];
  const hostTargets=getPresentationTargets();
  const hostName=(id:string)=>hostTargets.find(row=>row.id===id)?.label??id;
  const hostOrders=(id:string)=>{const host=hosts.find(h=>h.id===id);return new Set([...(host?.layerOrder??[]),...Object.values(host?.states??{}).flatMap(s=>s?.layerOrder??[])]);};
  const hostChoices=hostTargets.filter(target=>target.editable!==false&&!hosts.some(h=>h.id===target.id)).map(target=>({id:target.id,label:target.label}));
  const panelChoices=regions.filter(region=>!panels.some(p=>p.region===region));
  const hostAppearance=(id:string,host:PresentationHostDef|PresentationHostStateDef,base:boolean)=>{
    const d=host.decoration??{},h=host as PresentationHostDef;
    const [scope,rawIndex]=id.split(':'),parent=hosts[Number(rawIndex)],rootLayers=parent?.id==='global'?[...(theme.background??[]),...variants.flatMap(v=>v.layers)]:[];
    const known=[...new Set([...rootLayers,...(parent?.layers??[]),...(host.layers??[]),...panels.filter(p=>p.region===parent?.id).flatMap(p=>p.layers??[]),...(presentation.layers??[]).filter(p=>p.region===parent?.id)].flatMap(l=>l.id?[l.id]:[]))];
    const order=host.layerOrder??[],remaining=known.filter(key=>!order.includes(key));
    const orderRows=order.map((key,i)=>line(id+'-order-'+i,'明确图层顺序',`<span>${e(key)}</span>`+(i>0?button(id,'order-up','上移',i):'')+(i<order.length-1?button(id,'order-down','下移',i):'')+button(id,'order-remove','移除引用',i))).join('');
    const addOrder=editable&&remaining.length?line(id+'-order-new','新增排序引用',select(id,'order-target',remaining[0]!,options(remaining))+button(id,'order-add','新增')):'';
    return (base?line(id+'-shape','形状',select(id,'host-shape',h.shape??'',options(['','rounded-rectangle','rounded-parallelogram']))+input(id,'host-cornerRadius',String(h.cornerRadius??''))+input(id,'host-skewXDeg',String(h.skewXDeg??'')))+
      line(id+'-opacity','宿主透明度',input(id,'host-opacity',String(h.opacity??''))):'')+
      line(id+'-ink','文字颜色模式',select(id,'host-textColorMode',host.textColorMode??'',options(['','auto','light','dark'])))+
      line(id+'-decoration','装饰颜色 / 线型',input(id,'deco-color',d.color??'')+select(id,'deco-style',d.style??'',options(['','solid','dashed','dotted'])))+
      line(id+'-decoration-geometry','线宽 / 内距 / 透明度',input(id,'deco-width',String(d.width??''))+input(id,'deco-inset',String(d.inset??''))+input(id,'deco-opacity',String(d.opacity??'')))+orderRows+addOrder;
  };
  const panelAppearance=(i:number)=>{
    const panel=panels[i]!,id='panel:'+i;
    return line(id+'-opacity','面板透明度',input(id,'panel-opacity',String(panel.opacity??'')))+
      line(id+'-header','面板标题',input(id,'header-eyebrow',panel.header?.eyebrow??'')+input(id,'header-icon',panel.header?.icon??'')+input(id,'header-accent',panel.header?.accent??''))+
      line(id+'-empty','空状态',input(id,'emptyState-title',panel.emptyState?.title??'')+input(id,'emptyState-description',panel.emptyState?.description??'')+input(id,'emptyState-icon',panel.emptyState?.icon??''));
  };
  const components=presentation.components??[];
  const parentChoices=[...new Set([...regions,...components.filter(c=>c.asset).map(c=>c.id)])];
  const collectionMove=(id:string,i:number)=>
    (components.slice(0,i).some(c=>c.parent===components[i]!.parent)?button(id,'collection-up','上移',i):'')+
    (components.slice(i+1).some(c=>c.parent===components[i]!.parent)?button(id,'collection-down','下移',i):'')+button(id,'collection-remove','移除',i);
  const addHost=editable&&hostChoices.length?line('host-new','新增产品宿主',select('hosts','collection-target',hostChoices[0]!.id,hostChoices)+button('hosts','collection-add','新增')):'';
  const addPanel=editable&&panelChoices.length?line('panel-new','新增区域面板',select('panels','collection-target',panelChoices[0]!,options(panelChoices))+button('panels','collection-add','新增')):'';
  const addComponent=editable?line('component-new','新增图片组件',input('components','collection-id','')+select('components','collection-parent','centerPanel',options(parentChoices))+
    select('components','collection-asset','',[{id:'',label:'选择图片'},...pics().map(p=>({id:p.value,label:p.label}))])+button('components','collection-add','新增')):'';
  const componentAppearance=(i:number)=>{
    const component=components[i]!,id='component:'+i;
    return neoValue(ctx,id+'-identity','组件 / 宿主',component.id+' · '+component.parent,'fixed',collectionMove('components',i))+
      line(id+'-asset','图片资源',select(id,'component-asset',component.asset??'',[{id:'',label:'未指定'},...(editable?pics():[]).map(x=>({id:x.value,label:x.label}))]))+
      line(id+'-anchor','锚点 / 适配',select(id,'component-anchor',component.anchor,options(['top-left','top-right','bottom-left','bottom-right','center']))+select(id,'component-fit',component.fit??'',options(['','contain','cover','natural'])))+
      line(id+'-offset','X / Y / 偏移单位',input(id,'offset-x',String(component.offset?.x??''))+input(id,'offset-y',String(component.offset?.y??''))+select(id,'offset-unit',component.offset?.unit??'',options(['','px','percent'])))+
      line(id+'-size','宽 / 高 / 尺寸单位',input(id,'size-width',String(component.size?.width??''))+input(id,'size-height',String(component.size?.height??''))+select(id,'size-unit',component.size?.unit??'',options(['','px','percent','auto'])));
  };
  const html=section('背景图层',list('background','背景',theme.background))+section('背景状态变体',variants.map((v,i)=>line('variant-'+i,'状态 ID',input('variant','variant-id',v.id,i)+button('variant','variant-remove','移除',i))+list('variant:'+i,v.id,v.layers)).join('')+button('variant','variant-add','新增状态'))+
    section('UI 区域图层',list('regional','区域图层',presentation.layers,true)+panels.map((panel,i)=>neoValue(ctx,'panel-info-'+i,'区域面板',panel.region,'fixed',button('panels','collection-remove','移除',i))+panelAppearance(i)+list('panel:'+i,panel.region,panel.layers,true)).join('')+addPanel)+
    section('UI 宿主图层',hosts.map((host,i)=>line('host-'+i,hostName(host.id),`<span>${e(host.id)}</span>`+button('hosts','collection-remove','移除',i))+hostAppearance('host:'+i,host,true)+list('host:'+i,host.id,host.layers)+states.filter(state=>host.states?.[state]).map(state=>hostAppearance('state:'+i+':'+state,host.states![state]!,false)+list('state:'+i+':'+state,state,host.states?.[state]?.layers)).join('')).join('')+addHost+
      neoValue(ctx,'theme-other','其他结构','宿主局部色板、响应式覆盖、组件条件、动画与信息项保留原件','locked','','未提供这些结构的完整编辑'))+
    (components.length||editable?section('附属组件',components.map((_,i)=>componentAppearance(i)).join('')+addComponent):'');
  const bind=(root:HTMLElement,signal:AbortSignal)=>{
    const run=(target:HTMLElement)=>{
      if(!editable||signal.aborted||!root.isConnected)return;
      const id=target.dataset.neoLayerList,action=target.dataset.neoLayerAction;if(!id||!action)return;
      const write=(field:keyof ThemeDef,value:unknown,root:HTMLElement)=>commit(field,value,root,professionalLocalGroup(target));
      const i=Number(target.dataset.layerIndex),value=target instanceof HTMLInputElement||target instanceof HTMLSelectElement?target.value.trim():'';
      try{
        if(['hosts','panels','components'].includes(id)&&action.startsWith('collection-')){
          if(!['collection-add','collection-remove','collection-up','collection-down'].includes(action))return;
          const next=structuredClone(presentation);
          const selected=(name:string)=>root.querySelector<HTMLInputElement|HTMLSelectElement>(`[data-neo-layer-list="${id}"][data-neo-layer-action="${name}"]`)?.value.trim()??'';
          if(id==='hosts'){
            const rows=next.hosts??=[];
            if(action==='collection-add'){const target=selected('collection-target');if(!hostChoices.some(h=>h.id===target)||rows.some(h=>h.id===target))throw Error('请选择未声明的产品宿主');rows.push({id:target});}
            else if(action==='collection-remove'&&rows[i]){const key=rows[i]!.id;if(rows.some((h,j)=>j!==i&&h.parent===key)||components.some(c=>c.parent===key))throw Error('仍有声明使用该宿主作为父级');rows.splice(i,1);}
            else return;
          }else if(id==='panels'){
            const rows=next.panels??=[];
            if(action==='collection-add'){const target=selected('collection-target') as PresentationRegion;if(!panelChoices.includes(target)||rows.some(p=>p.region===target))throw Error('请选择未声明的区域');rows.push({region:target});}
            else if(action==='collection-remove'&&rows[i]){const panel=rows[i]!,order=hostOrders(panel.region);if(panel.layers?.some(l=>l.id&&order.has(l.id)))throw Error('面板图层仍被显式图层顺序引用');rows.splice(i,1);}
            else return;
          }else{
            const rows=next.components??=[];
            if(action==='collection-add'){const key=selected('collection-id'),parent=selected('collection-parent'),asset=selected('collection-asset');if(!/^[a-zA-Z0-9_-]{1,64}$/.test(key)||parentChoices.includes(key)||rows.some(c=>c.id===key))throw Error('请输入唯一合法的组件局部 ID');if(!parentChoices.includes(parent)||!pics().some(p=>p.value===asset))throw Error('请选择已有父级及当前作者图片');rows.push({id:key,parent,asset,anchor:'center'});}
            else if(action==='collection-remove'&&rows[i]){const key=rows[i]!.id;if(rows.some((c,j)=>j!==i&&c.parent===key))throw Error('仍有附属组件引用该父级');rows.splice(i,1);}
            else if((action==='collection-up'||action==='collection-down')&&rows[i]){const direction=action==='collection-up'?-1:1;let to=i+direction;while(to>=0&&to<rows.length&&rows[to]!.parent!==rows[i]!.parent)to+=direction;if(to<0||to>=rows.length)return;[rows[i],rows[to]]=[rows[to]!,rows[i]!];}
            else return;
          }
          write('presentation',next,root);return;
        }
        if(id==='variant'){
          const next=structuredClone(variants);
          if(action==='variant-add'){let n=1;while(next.some(v=>v.id===`variant-${n}`))n++;next.push({id:`variant-${n}`,layers:[]});}
          else if(next[i]&&action==='variant-remove')next.splice(i,1);
          else if(next[i]&&action==='variant-id'){if(!value||next.some((v,j)=>j!==i&&v.id===value))throw Error('状态 ID 不可为空或重复');next[i]={...next[i]!,id:value};}
          else return;
          write('backgroundVariants',next,root);return;
        }
        if(action.startsWith('host-')||action.startsWith('deco-')||action.startsWith('order-')){
          const [scope,rawIndex,state]=id.split(':'),idx=Number(rawIndex),next=structuredClone(presentation),host=next.hosts?.[idx];
          if(!host||scope!=='host'&&scope!=='state')return;
          const target=scope==='host'?host:host.states?.[state as PresentationHostState];if(!target)return;
          const changed=target as Record<string,unknown>;
          const field=action.slice(5);
          if(action.startsWith('order-')){
            const order=[...(target.layerOrder??[])];
            if(action==='order-add'){
              const chosen=root.querySelector<HTMLSelectElement>(`[data-neo-layer-list="${id}"][data-neo-layer-action="order-target"]`)?.value;
              const candidates=new Set([...(host.id==='global'?[...(theme.background??[]),...variants.flatMap(v=>v.layers)]:[]),...(host.layers??[]),...(target.layers??[]),...panels.filter(p=>p.region===host.id).flatMap(p=>p.layers??[]),...(presentation.layers??[]).filter(p=>p.region===host.id)].flatMap(l=>l.id?[l.id]:[]));
              if(!chosen||!candidates.has(chosen)||order.includes(chosen))throw Error('请选择未排序的有效图层');order.push(chosen);
            }else if(action==='order-remove'&&order[i]!==undefined)order.splice(i,1);
            else if((action==='order-up'||action==='order-down')&&order[i]!==undefined){const to=i+(action==='order-up'?-1:1);if(to<0||to>=order.length)return;[order[i],order[to]]=[order[to]!,order[i]!];}
            else return;
            if(order.length)changed.layerOrder=order;else delete changed.layerOrder;
          }else if(action.startsWith('deco-')){
            const d={...target.decoration} as Record<string,unknown>;
            if(field==='color'&&value){const token=/^var\(--(?:theme-node-|ac-)?([a-zA-Z][\w-]*)\)$/.exec(value);if(!parseColor(value)&&!(token&&roles.some(r=>r===token[1]||r.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())===token[1])))throw Error('装饰色必须是有效色值或已知语义色');}
            const bounds=field==='width'?[0,12]:field==='inset'?[0,24]:field==='opacity'?[0,1]:undefined;
            if(value&&bounds&&(!Number.isFinite(Number(value))||Number(value)<bounds[0]!||Number(value)>bounds[1]!))throw Error('装饰数值超出范围');
            if(value)d[field]=bounds?Number(value):value;else delete d[field];
            if(Object.keys(d).length)changed.decoration=d;else delete changed.decoration;
          }else{
            const number=['opacity','cornerRadius','skewXDeg'].includes(field);
            if(scope==='state'&&field!=='textColorMode')return;
            if(number&&value){const n=Number(value);if(!Number.isFinite(n)||field==='opacity'&&(n<0||n>1)||field==='cornerRadius'&&n<0||field==='skewXDeg'&&Math.abs(n)>=90)throw Error('宿主数值无效');}
            if(value)changed[field]=number?Number(value):value;else delete changed[field];
          }
          write('presentation',next,root);return;
        }
        if(id.startsWith('panel:')&&(action==='panel-opacity'||action.startsWith('header-')||action.startsWith('emptyState-'))){
          const next=structuredClone(presentation),panel=next.panels?.[Number(id.slice(6))];if(!panel)return;
          if(action==='panel-opacity'){const n=Number(value);if(value&&(!Number.isFinite(n)||n<0||n>1))throw Error('面板透明度应在 0 至 1 之间');if(value)panel.opacity=n;else delete panel.opacity;}
          else {const separator=action.indexOf('-'),field=action.slice(0,separator) as 'header'|'emptyState',member=action.slice(separator+1),result={...panel[field]} as Record<string,string>;if(value)result[member]=value;else delete result[member];if(Object.keys(result).length)panel[field]=result;else delete panel[field];}
          write('presentation',next,root);return;
        }
        if(id.startsWith('component:')){
          const next=structuredClone(presentation),component=next.components?.[Number(id.slice(10))];if(!component)return;
          if(action==='component-asset'){if(value&&!pics().some(p=>p.value===value))throw Error('当前作者来源无该图片');if(value)component.asset=value;else delete component.asset;}
          else if(action==='component-anchor')component.anchor=value as typeof component.anchor;
          else if(action==='component-fit'){if(value)component.fit=value as typeof component.fit;else delete component.fit;}
          else if(action.startsWith('offset-')){
            const field=action.slice(7),offset={...(component.offset??{x:0,y:0,unit:'px' as const})};
            if(field==='unit'){if(!value){delete component.offset;write('presentation',next,root);return;}offset.unit=value as typeof offset.unit;}
            else if(field==='x'||field==='y'){if(value&&!Number.isFinite(Number(value)))throw Error('偏移应为有限数字');offset[field]=value?Number(value):0;}
            component.offset=offset;
          }else if(action.startsWith('size-')){
            const field=action.slice(5),size={...(component.size??{unit:'px' as const})};
            if(field==='unit'){if(!value){delete component.size;write('presentation',next,root);return;}size.unit=value as typeof size.unit;}
            else if(field==='width'||field==='height'){if(value&&(!Number.isFinite(Number(value))||Number(value)<0))throw Error('尺寸应为非负有限数字');if(value)size[field]=Number(value);else delete size[field];}
            component.size=size;
          }else return;
          write('presentation',next,root);return;
        }
        const source=lists.get(id);if(!source)return;
        const next=structuredClone(source.rows),old=next[i];
        if(old?.id&&(action==='remove'||action==='id'&&old.id!==value)){
          const [scope,index]=id.split(':'),host=id==='background'||scope==='variant'?'global':id==='regional'?old.region:scope==='panel'?panels[Number(index)]?.region:scope==='host'||scope==='state'?hosts[Number(index)]?.id:undefined;
          if(host&&hostOrders(host).has(old.id))throw Error('图层仍被显式图层顺序引用，先移除顺序中的引用');
        }
        if(action==='add')next.push({kind:'solid',value:'#ffffff',...(source.regional?{region:'shell' as const}:{})});
        else if(!old)return;
        else if(action==='remove')next.splice(i,1);
        else if(action==='up'||action==='down'){const to=i+(action==='up'?-1:1);if(to<0||to>=next.length)return;next.splice(to,0,next.splice(i,1)[0]!);}
        else if(action==='kind'&&kinds.includes(value as typeof kinds[number])){const kind=value as typeof kinds[number];if(kind==='image'){const first=pics()[0];if(!first)throw Error('没有可用图片');next[i]={...old,kind,value:first.value};}else next[i]={...old,kind,value:defaults[kind]};}
        else if(action==='value'){if(old.kind==='image'&&!pics().some(pic=>pic.value===value))throw Error('当前作者来源无该图片');if(old.kind!=='image'&&!isRenderableLayerValue({...old,value}))throw Error('无效图层值');next[i]={...old,value};}
        else if(action==='id'){if(value&&!isUsableLayerId(value,next.filter((_,j)=>j!==i).map(x=>x.id??'')))throw Error('图层 ID 不可重复或使用保留值');next[i]={...old,id:value||undefined};}
        else if(['opacity','scale','rotation'].includes(action)){const n=Number(value),bounds=action==='opacity'?[0,1]:action==='scale'?[.05,8]:[-360,360];if(value&&(!Number.isFinite(n)||n<bounds[0]!||n>bounds[1]!))throw Error('数值超出范围');next[i]={...old,[action]:value?n:undefined};}
        else if(action==='position'||action==='size'){if(value&&!(action==='position'?LAYER_POSITION_PATTERN:LAYER_SIZE_PATTERN).test(value))throw Error('无效位置或尺寸');next[i]={...old,[action]:value||undefined};}
        else if(['repeat','blendMode','attachment','region','enabled'].includes(action))next[i]={...old,[action]:value?action==='enabled'?value==='true':value:undefined};
        else return;
        if(id==='background'){write('background',next,root);return;}
        const [scope,index,state]=id.split(':'),idx=Number(index);
        if(scope==='variant'){const variantsNext=structuredClone(variants);variantsNext[idx]!.layers=next;write('backgroundVariants',variantsNext,root);return;}
        const p=structuredClone(presentation);
        if(id==='regional')p.layers=next as NonNullable<typeof p.layers>;
        else if(scope==='panel')p.panels![idx]!.layers=next as NonNullable<typeof p.layers>;
        else if(scope==='host')p.hosts![idx]!.layers=next;
        else if(scope==='state')p.hosts![idx]!.states![state as PresentationHostState]!.layers=next;
        else return;
        write('presentation',p,root);
      }catch(error){report(error instanceof Error?error.message:String(error));}
    };
    root.addEventListener('change',event=>{const t=event.target;if(t instanceof HTMLSelectElement||t instanceof HTMLInputElement)run(t);},{signal});
    root.addEventListener('click',event=>{const t=event.target;if(t instanceof HTMLElement){const b=t.closest<HTMLButtonElement>('button[data-neo-layer-action]');if(b&&root.contains(b))run(b);}},{signal});
  };
  return {html,bind};
}
