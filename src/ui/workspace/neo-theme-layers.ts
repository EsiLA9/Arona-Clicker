import type { UIContext } from '../runtime/context';
import type { BackgroundLayerDef, ThemeDef, PresentationRegion, PresentationHostState } from '../../engine/types/theme';
import { neoAction, neoLine, neoSelectControl, neoTextControl, neoValue } from '../components/shared/neo-controls';
import { LAYER_ATTACHMENT_VALUES, LAYER_BLEND_VALUES, LAYER_REPEAT_VALUES, LAYER_POSITION_PATTERN, LAYER_SIZE_PATTERN, isRenderableLayerValue, isUsableLayerId } from '../utilities/layer-css-safety';
import { getPresentationTargets } from '../presentation/presentation-targets';

type Rows=readonly {value:string;label:string}[];
type Layer=BackgroundLayerDef & {region?:PresentationRegion};
type LayerList={label:string;rows:Layer[];regional?:boolean};
const regions:PresentationRegion[]=['shell','header','leftPanel','centerPanel','rightPanel','footer','story','modal'];
const states:PresentationHostState[]=['default','active','inactive','disabled'];
const kinds=['empty','solid','gradient','image'] as const;
const defaults={empty:'',solid:'#ffffff',gradient:'linear-gradient(135deg, #ffffff, #ddeeff)',image:''};

/** The same authored layering controls serve base, state and explicitly declared UI paint layers. */
export function neoThemeLayers(ctx:UIContext,theme:ThemeDef,editable:boolean,pics:()=>Rows,commit:(field:keyof ThemeDef,value:unknown,root:HTMLElement)=>void,report:(message:string)=>void){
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
  const html=section('背景图层',list('background','背景',theme.background))+section('背景状态变体',variants.map((v,i)=>line('variant-'+i,'状态 ID',input('variant','variant-id',v.id,i)+button('variant','variant-remove','移除',i))+list('variant:'+i,v.id,v.layers)).join('')+button('variant','variant-add','新增状态'))+
    section('UI 区域图层',list('regional','区域图层',presentation.layers,true)+panels.map((panel,i)=>line('panel-'+i,panel.region,neoValue(ctx,'panel-info-'+i,'区域面板',panel.region,'fixed'))+list('panel:'+i,panel.region,panel.layers,true)).join(''))+
    section('UI 宿主图层',hosts.map((host,i)=>line('host-'+i,hostName(host.id),`<span>${e(host.id)}</span>`)+list('host:'+i,host.id,host.layers)+states.filter(state=>host.states?.[state]).map(state=>list('state:'+i+':'+state,state,host.states?.[state]?.layers)).join('')).join('')+
      neoValue(ctx,'theme-other','其他结构','宿主局部色板、组件定位、装饰、状态、动画与信息项保留原件','locked','','未提供这些结构的完整编辑'));
  const bind=(root:HTMLElement,signal:AbortSignal)=>{
    const run=(target:HTMLElement)=>{
      if(!editable||signal.aborted||!root.isConnected)return;
      const id=target.dataset.neoLayerList,action=target.dataset.neoLayerAction;if(!id||!action)return;
      const i=Number(target.dataset.layerIndex),value=target instanceof HTMLInputElement||target instanceof HTMLSelectElement?target.value.trim():'';
      try{
        if(id==='variant'){
          const next=structuredClone(variants);
          if(action==='variant-add'){let n=1;while(next.some(v=>v.id===`variant-${n}`))n++;next.push({id:`variant-${n}`,layers:[]});}
          else if(next[i]&&action==='variant-remove')next.splice(i,1);
          else if(next[i]&&action==='variant-id'){if(!value||next.some((v,j)=>j!==i&&v.id===value))throw Error('状态 ID 不可为空或重复');next[i]={...next[i]!,id:value};}
          else return;
          commit('backgroundVariants',next,root);return;
        }
        const source=lists.get(id);if(!source)return;
        const next=structuredClone(source.rows),old=next[i];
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
        if(id==='background'){commit('background',next,root);return;}
        const [scope,index,state]=id.split(':'),idx=Number(index);
        if(scope==='variant'){const variantsNext=structuredClone(variants);variantsNext[idx]!.layers=next;commit('backgroundVariants',variantsNext,root);return;}
        const p=structuredClone(presentation);
        if(id==='regional')p.layers=next as NonNullable<typeof p.layers>;
        else if(scope==='panel')p.panels![idx]!.layers=next as NonNullable<typeof p.layers>;
        else if(scope==='host')p.hosts![idx]!.layers=next;
        else if(scope==='state')p.hosts![idx]!.states![state as PresentationHostState]!.layers=next;
        else return;
        commit('presentation',p,root);
      }catch(error){report(error instanceof Error?error.message:String(error));}
    };
    root.addEventListener('change',event=>{const t=event.target;if(t instanceof HTMLSelectElement||t instanceof HTMLInputElement)run(t);},{signal});
    root.addEventListener('click',event=>{const t=event.target;if(t instanceof HTMLElement){const b=t.closest<HTMLButtonElement>('button[data-neo-layer-action]');if(b&&root.contains(b))run(b);}},{signal});
  };
  return {html,bind};
}
