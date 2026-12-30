import { TAG_STAT_KINDS } from '../../../../engine/stats/tag-stats';
import type { ConditionGroup } from '../../../../engine/types/expression';
import { ModalManager } from '../../../interaction/modal';
import type { UIContext } from '../../../runtime/context';
import { renderOverlayViewport } from '../../../interaction/overlay-scrollbar';
import { patchEditorDOM } from '../../../workspace/editor-dom';
import { conditionPolicy, type ConditionPurpose } from './policy';
import { createConditionSession } from './session';
import { createConditionTree, conditionTreeLocation, type ConditionTreeNode, type ConditionTreeLeaf } from './model';
import { conditionTool, CONDITION_COMPARATORS, describeConditionLeaf, stateRelation } from './tools';
import { createConditionNaviProvider, conditionReferenceRows, conditionReferenceTable, type ConditionReferenceCandidate } from './reference';
import { bindNavi, naviIdentity, renderNavi, type NaviField, type NaviProvider } from '../navi';
import { neoLine,neoSelectControl,neoTextControl } from '../neo-controls';

type SummaryOptions = { purpose?: ConditionPurpose; pending?: boolean; optional?: boolean; absent?: string; readOnly?: boolean };
type FieldOptions = SummaryOptions & { full?: boolean; editAttribute?: string; clearAttribute?: string; editAttrs?: Record<string,string>; clearAttrs?: Record<string,string> };
export interface ConditionDialogOptions {
  purpose: ConditionPurpose;
  original?: unknown;
  label: string;
  pendingValue?: (path: readonly (number|string)[]) => string|undefined;
  readOnly?: boolean;
  plainRoot?: boolean;
  // The host alone owns its current authoring selection and persistence.
  state?: unknown;
  currentContext?: ()=>UIContext;
  scope?: string;
  availableInits?: readonly string[];
  globalFlags?: readonly string[];
  directory?: NaviProvider<ConditionReferenceCandidate>['directory'];
  browseReference?: (kind:string,row:ConditionReferenceCandidate)=>boolean;
  beforeRemove: (element:HTMLElement)=>void;
  onClose: ()=>void;
  check?: ()=>string|undefined;
  commit: (value:ConditionGroup)=>string|undefined;
  commitIncomplete?: (value:unknown)=>string|undefined;
}
type NameOf = (kind:string,id:string)=>string;
const operators: [string,string][] = [['AND','全部满足'],['OR','任一满足']];
const svgChevron = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m6 3 5 5-5 5" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const attr = (ctx:Pick<UIContext,'escapeHtml'>, attrs:Record<string,string>) => Object.entries(attrs).filter(([key])=>/^data-[\w-]+$/.test(key)).map(([key,value])=>` ${key}="${ctx.escapeHtml(value)}"`).join('');

function nameReader(ctx:Pick<UIContext,'escapeHtml'>):NameOf {
  if (!('game' in ctx)) return (_,id)=>id;
  const c = ctx as UIContext;
  const cached = new Map<string, ConditionReferenceCandidate[]>();
  return (kind,id)=>{
    if(kind==='flag')return id;
    try {
      let rows = cached.get(kind);
      if (!rows) { rows = conditionReferenceRows({ctx:c, kind, preferred:[]}); cached.set(kind,rows); }
      const match = rows.filter(row=>row.value===id);
      return match.length===1 ? match[0].label : id;
    } catch { return id; }
  };
}
function groupText(node:Extract<ConditionTreeNode,{kind:'group'}>,isTrue=false) {
  if(isTrue)return ['恒真','保留但不参与判断'];
  return node.operator==='AND'?['全部',`同时满足 · ${node.children.length}`]:node.operator==='OR'?['任一',`至少满足一项 · ${node.children.length}`]:['分组','待填写'];
}
function rowText(node:ConditionTreeNode,nameOf:NameOf,isTrue=false):[string,string,string] {
  if(node.kind==='group'){
    const [type,text]=groupText(node,isTrue);
    return [type,text,isTrue?'all':node.operator==='OR'?'any':'all'];
  }
  const type=conditionTool(node.target)?.label??'条件';
  let detail=describeConditionLeaf(node,nameOf);
  // The type belongs to the badge; avoid rendering the same word again in the row.
  if(detail.startsWith(type+'「'))detail=detail.slice(type.length).replace(/^「([^」]*)」/,'$1');
  else if(detail.startsWith(type+' · '))detail=detail.slice(type.length+3);
  return [type,detail,'leaf'];
}
function markup(root:ConditionTreeNode,e:UIContext['escapeHtml'],nameOf:NameOf, opts:{selected?:string; writable?:boolean; mode?:string}={}) {
  const interactive=opts.selected!==undefined;
  const render=(node:ConditionTreeNode,top=false):string=>{
    const [type,text,style]=rowText(node,nameOf,top&&opts.mode==='true');
    const group=node.kind==='group';
    const visible=!interactive||!group||node.expanded;
    const content=`<small class="nc-tag nc-tag--${style}">${e(type)}</small><span>${e(text)}</span>`;
    const toggle=interactive&&group&&node.children.length ? `<button type="button" class="nc-disclosure" aria-expanded="${node.expanded}" aria-label="${node.expanded?'收起':'展开'}条件组" data-condition-toggle="${e(node.id)}">${svgChevron}</button>`:'';
    const body=interactive?`<button type="button" class="nc-select" data-condition-select="${e(node.id)}" aria-pressed="${opts.selected===node.id}"${!top&&opts.writable?' draggable="true"':''}>${content}</button>`:`<div class="nc-select">${content}</div>`;
    return `<div class="nc-item" data-editor-key="nc:${e(node.id)}">${interactive&&!top&&opts.writable?`<div class="nc-gap" data-nc-before="${e(node.id)}"></div>`:''}<div class="nc-node"${group&&interactive&&opts.writable?` data-nc-into="${e(node.id)}"`:''}>${toggle}${body}</div>${group&&visible&&node.children.length?`<div class="nc-branch">${node.children.map(child=>render(child)).join('')}</div>`:''}</div>`;
  };
  return render(root,true);
}
function currentTree(value:unknown,purpose?:ConditionPurpose) {
  return createConditionTree(value,undefined,purpose?conditionPolicy(purpose).plainRoot:true);
}
export function renderConditionSummary(ctx:Pick<UIContext,'escapeHtml'>,value:unknown,options:SummaryOptions={}):string {
  const e=ctx.escapeHtml;
  if(options.pending)return e('有待处理输入');
  if(value===undefined)return e(options.absent??(options.optional?'未设置':'待配置'));
  const {root,mode}=currentTree(value,options.purpose);
  if(mode==='true')return e('恒真');
  if(root.children.length===1&&root.children[0].kind==='leaf') {
    const [type,detail]=rowText(root.children[0],nameReader(ctx));
    return e(`${type} · ${detail}`);
  }
  return e(`${root.operator==='AND'?'全部':root.operator==='OR'?'任一':'待填写'} · ${root.children.length} 项`);
}
export function renderConditionField(ctx:Pick<UIContext,'escapeHtml'>,field:string,label:string,value:unknown,options:FieldOptions={}):string {
  const e=ctx.escapeHtml;
  const edit=attr(ctx,options.readOnly&&options.purpose?{'data-nc-readonly':JSON.stringify({purpose:options.purpose,label,value})}:{[options.editAttribute??'data-working-condition']:field,...options.editAttrs});
  const clear=attr(ctx,{[options.clearAttribute??'data-working-clear-condition']:field,...options.clearAttrs});
  const summary=renderConditionSummary(ctx,value,options);
  const disabled=options.pending?' disabled':'';
  const remove=options.optional&&value!==undefined&&!options.readOnly?`<button type="button" class="mini-action mini-action--danger nc-clear"${clear}${disabled}>移除条件</button>`:'';
  if(options.full) {
    const tree=value===undefined||options.pending?`<span class="nc-absent">${summary}</span>`:markup(currentTree(value,options.purpose).root,e,nameReader(ctx),{mode:currentTree(value,options.purpose).mode});
    return `<section class="nc-field nc-preview" data-editor-key="working-condition:${e(field)}"><div class="nc-field-head"><b>${e(label)}</b><button type="button" class="mini-action"${edit}${disabled}>${options.readOnly?'查看':value===undefined?'配置':'编辑'}</button>${remove}</div><div class="nc-tree-preview">${tree}</div></section>`;
  }
  return `<section class="nc-field" data-editor-key="working-condition:${e(field)}"><span class="nc-caption">${e(label)}</span><button type="button" class="nc-link"${edit}${disabled}>${summary}${svgChevron}</button>${remove}</section>`;
}

export function openConditionDialog(modal:ModalManager,ctx:UIContext,trigger:HTMLElement,options:ConditionDialogOptions):HTMLElement {
  const e=ctx.escapeHtml;
  const policy=conditionPolicy(options.purpose,{allowIncomplete:Boolean(options.commitIncomplete),plainRoot:options.plainRoot});
  const session=createConditionSession({policy,original:options.original,pendingValue:options.pendingValue,readOnly:options.readOnly,commit:options.commit,commitIncomplete:options.commitIncomplete,check:options.check,validateReference:(target,key)=>{
    const kind=conditionTool(target)?.reference;
    if(!kind)return;
    const hits=rows(kind).filter(row=>row.value===key);
    if(hits.length!==1||hits[0].disabled)return hits.length?'引用不可用或不唯一，请重新选择。':'找不到引用，请重新选择。';
  }});
  const {root}=session;
  const readonly=Boolean(options.readOnly);
  const rows=(kind:string):ConditionReferenceCandidate[] => kind==='flag'
    ? (options.globalFlags??[]).map(value=>({value,label:value,source:options.scope??'',scope:'存档标记',initIds:null}))
    : conditionReferenceRows({ctx:options.currentContext?.()??ctx,state:options.state,kind,preferred:options.availableInits??[],recordId:options.scope});
  const cache = new Map<string,ConditionReferenceCandidate[]>();
  const nameOf:NameOf=(kind,id)=>{
    let list=cache.get(kind);
    if(!list){list=rows(kind);cache.set(kind,list);}
    const hits=list.filter(item=>item.value===id&&!item.disabled);
    return hits.length===1?hits[0].label:id;
  };
  const disabled=readonly?' disabled':'';
  const mode=readonly?'locked':'edit';
  const dropdown=(field:string,title:string,value:string,items:readonly [string,string][],placeholder?:string)=>{
    const options=items.map(([id,label])=>({id,label}));
    if(placeholder&&!options.some(item=>item.id===''))options.unshift({id:'',label:placeholder});
    return neoLine(ctx,'nc-property:'+field,title,mode,neoSelectControl(ctx,`data-condition-field="${field}"${disabled}`,value,options,{missingLabel:value?`${value}（不可用）`:placeholder??'请选择'}));
  };
  const input=(field:string,label:string,value:string)=>neoLine(ctx,'nc-property:'+field,label,mode,
    neoTextControl(ctx,`data-condition-field="${field}"${field==='value'?' inputmode="decimal"':''}${disabled}`,value));
  let dead=false;
  let panel:HTMLElement;
  let releaseNavi=()=>{};
  const referenceModal=new ModalManager();
  const selectedLeaf=(f:NaviField)=> {
    const node=session.selected;
    return node.kind==='leaf'&&node.id===f.key&&node.target===f.context?node:undefined;
  };
  const canBrowse=(row:ConditionReferenceCandidate)=>Boolean(options.browseReference&&row.source&&!row.disabled&&session.selected.kind==='leaf'&&conditionReferenceTable(conditionTool(session.selected.target)?.reference??''));
  const provider=createConditionNaviProvider<ConditionReferenceCandidate>({
    context:ctx,currentContext:options.currentContext,modal:referenceModal,directory:options.directory,
    rows:f=>{
      const list=rows(f.kind);
      const current=f.values[0];
      // A storage flag is a literal key, not an entity ID.
      if(f.kind==='flag'&&current&&!list.some(row=>row.value===current))list.push({value:current,label:current,scope:'存档标记键',initIds:null});
      return list;
    },
    readOnly:readonly,quickSurface:surface=>modal.include(panel,surface),
    create:(f,value)=>f.kind==='flag'&&value.trim()&&selectedLeaf(f)?{value,label:value,scope:'存档标记键',note:'使用此标记键',initIds:null}:undefined,
    isCurrent:f=>!dead&&!!selectedLeaf(f)&&!policy.reasonFor(f.context??''),
    select:(f,id)=>{
      const node=selectedLeaf(f);
      if(!node||readonly||dead)return false;
      node.key=id;cache.delete(f.kind);showError();refreshSelectedLeaf();patch(detail,props());return true;
    },
    canBrowse,browse:(f,row)=>{
      if(!selectedLeaf(f)||dead||!canBrowse(row))return;
      const fresh=provider.rows(f).filter(candidate=>candidate.value===row.value&&!candidate.disabled);
      if(fresh.length===1&&naviIdentity(fresh[0])===naviIdentity(row)&&options.browseReference?.(f.kind,fresh[0])){
        // Explicit navigation leaves this local condition draft uncommitted.
        if(panel.isConnected&&modal.owns(panel))modal.close();
      }else{
        const message='目标来源已变化，无法打开。';
        const child=document.querySelector<HTMLElement>('.nv-picker [data-message]');
        if(referenceModal.isOpen()&&child)child.textContent=message;else showError(message);
      }
    },
  });
  const leafFields=(node:ConditionTreeLeaf)=>{
    const tool=conditionTool(node.target);
    const target=dropdown('target','判断内容',node.target,policy.targets,'选择条件类型');
    if(!node.target)return target;
    const kind=node.target==='flag'?'flag':tool?.reference;
    const noLongerAllowed=policy.reasonFor(node.target);
    const colon=(node.key??'').indexOf(':');
    const category=colon>0?node.key!.slice(0,colon):'';
    const tagPath=colon>0?node.key!.slice(colon+1):node.key??'';
    const categories:Record<string,string>={inits:'世界线',areas:'区域',spots:'设施',characters:'角色',enhancements:'强化',passiveStories:'被动入口',activeStories:'主动入口'};
    const tags=node.target==='tagCount'?dropdown('tag-category','收集类别',category,TAG_STAT_KINDS.map(id=>[id,categories[id]??id]),'选择类别')+input('tag-path','标签路径',tagPath):'';
    const key=tags?tags:kind
      ?renderNavi(provider,{kind,key:node.id,owner:options.purpose,scope:options.scope??'',label:tool?.key??'判断对象',
        values:node.key?[node.key]:[],context:node.target,required:true,preview:true,recent:false,readOnly:readonly||!!noLongerAllowed})
      :node.target==='alwaysTrue'?'':input('key',tool?.key??'条件键',node.key??'');
    const relation=stateRelation(node);
    const comparison=relation!==undefined&&tool?.positive&&tool.negative
      ?dropdown('relation','判断结果',relation,[['no',tool.negative],['yes',tool.positive]])
      :dropdown('comparator','比较方式',node.comparator,CONDITION_COMPARATORS,'选择比较方式')+input('value',tool?.value??'比较值',node.value);
    return target+key+comparison+(tool?.hint?`<p>${e(tool.hint)}</p>`:'')+(noLongerAllowed?`<p class="nc-error">${e(noLongerAllowed)}</p>`:'');
  };
  const props=()=>{
    const node=session.selected;
    const group=node.kind==='group';
    const fields=group
      ?(node===root&&!policy.plainRoot?dropdown('mode','根节点模式',session.mode,[['OR','任一满足'],['true','恒为 True']]):dropdown('operator','组内关系',node.operator,operators))+
        (readonly?'':'<div class="editor-actions nc-tools"><button type="button" class="mini-action" data-condition-add="leaf">＋ 条件</button><button type="button" class="mini-action" data-condition-add="group">＋ 分组</button></div>')
      :leafFields(node);
    return `<div class="neo-fields" data-editor-key="nc-props:${e(node.id)}">${fields}${!readonly&&node!==root?`<button type="button" class="mini-action mini-action--danger nc-danger" data-condition-remove>移除${group?'分组':'条件'}</button>`:''}</div>`;
  };
  const treeHTML=()=>markup(root,e,nameOf,{selected:session.selected.id,writable:!readonly,mode:session.mode});
  let dragging:string|undefined;
  let highlight:HTMLElement|undefined;
  const close=()=>{dead=true;releaseNavi();referenceModal.dispose();session.cancel();options.onClose();};
  panel=modal.open({appearance:'editor',overlayScrollbar:true,panelClass:'neo-condition-dialog neo-controls', title:options.label, dismissable:true,returnFocus:()=>trigger,
    authorInput:readonly?undefined:{recordId:options.scope,pending:()=>session.dirty},
    body:`<div class="nc-layout">${renderOverlayViewport('nc-tree','data-nc-tree',treeHTML())}${renderOverlayViewport('nc-props','data-nc-properties',props())}</div>`,
    footer:`<span class="nc-error" role="alert" data-nc-error></span><button type="button" class="modal-close">${readonly?'关闭':'取消'}</button>${readonly?'':(options.commitIncomplete?'<button type="button" data-modal-action="save-incomplete-condition" hidden>保留未完成输入</button>':'')+'<button type="button" class="primary-button" data-modal-action="apply-condition-tree">确认条件</button>'}`,
    onClose:close,onAction:action=>{
      if(readonly||dead||referenceModal.isOpen())return;
      if(action!=='apply-condition-tree'&&action!=='save-incomplete-condition')return;
      const result=session.confirm(action==='save-incomplete-condition');
      if(result.ok){modal.close();return;}
      if(result.nodeId){
        session.select(result.nodeId);
        root.expanded=true;
        let location=conditionTreeLocation(root,result.nodeId);
        while(location){location.parent.expanded=true;location=conditionTreeLocation(root,location.parent.id);}
        refresh(true);
      }
      showError(result.message);
    }
  });
  const tree=panel.querySelector<HTMLElement>('[data-nc-tree]')!;
  const detail=panel.querySelector<HTMLElement>('[data-nc-properties]')!;
  const error=panel.querySelector<HTMLElement>('[data-nc-error]')!;
  const partial=panel.querySelector<HTMLButtonElement>('[data-modal-action="save-incomplete-condition"]');
  const showError=(message='')=>{error.textContent=message;if(partial)partial.hidden=!message;};
  const patch=(el:HTMLElement,html:string)=>{
    const next=el.cloneNode(false) as HTMLElement;next.innerHTML=html;
    patchEditorDOM(el,next,options.beforeRemove);
  };
  const refresh=(focus=false)=>{patch(tree,treeHTML());patch(detail,props());if(focus)tree.querySelector('[aria-pressed=true]')?.scrollIntoView?.({block:'nearest'});};
  const refreshSelectedLeaf=()=>{
    if(session.selected.kind!=='leaf')return;
    const row=tree.querySelector<HTMLElement>('[aria-pressed=true]');
    const label=row?.querySelector('span');
    if(label)label.textContent=rowText(session.selected,nameOf)[1];
  };
  releaseNavi=bindNavi(detail,provider);
  panel.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
    if(!button||referenceModal.isOpen())return;
    const {conditionSelect,conditionToggle,conditionAdd}=button.dataset;
    if(conditionSelect!==undefined){session.select(conditionSelect);refresh(true);return;}
    if(conditionToggle!==undefined){
      const node=conditionToggle===root.id?root:conditionTreeLocation(root,conditionToggle)?.node;
      if(node?.kind!=='group')return;
      node.expanded=!node.expanded;
      if(!node.expanded&&conditionTreeLocation(node,session.selected.id))session.select(node.id);
    } else if(!readonly&&conditionAdd&&(conditionAdd==='group'||conditionAdd==='leaf'))session.add(conditionAdd);
    else if(!readonly&&button.hasAttribute('data-condition-remove'))session.remove();
    else return;
    showError();refresh(true);
  });
  panel.addEventListener('change',event=>{
    if(readonly||referenceModal.isOpen()||!(event.target instanceof HTMLSelectElement))return;
    const field=event.target.dataset.conditionField,value=event.target.value,node=session.selected;
    if(field==='mode'&&node===root&&(value==='OR'||value==='true'))session.mode=value;
    else if(field==='operator'&&node.kind==='group'&&(value==='AND'||value==='OR'))node.operator=value;
    else if(field==='target'&&node.kind==='leaf')session.switchTarget(value);
    else if(node.kind==='leaf'&&field==='relation'){node.comparator='==';node.value=value==='yes'?'1':'0';}
    else if(node.kind==='leaf'&&field==='tag-category'){const q=(node.key??'').indexOf(':');node.key=value+':'+(q>=0?node.key!.slice(q+1):node.key??'');}
    else if(node.kind==='leaf'&&field==='comparator'){node.comparator=value;showError();refreshSelectedLeaf();return;}
    else return;
    showError();refresh();
  });
  panel.addEventListener('input',event=>{
    const node=session.selected;
    if(readonly||referenceModal.isOpen()||node.kind!=='leaf'||!(event.target instanceof HTMLInputElement))return;
    if(event.target.dataset.conditionField==='value')node.value=event.target.value;
    else if(event.target.dataset.conditionField==='key')node.key=event.target.value||undefined;
    else if(event.target.dataset.conditionField==='tag-path'){const q=(node.key??'').indexOf(':');node.key=(q>=0?node.key!.slice(0,q):'')+':'+event.target.value;}
    else return;
    showError();refreshSelectedLeaf();
  });
  const drop=(target:EventTarget|null)=>{
    if(!dragging||!(target instanceof Element))return;
    const el=target.closest<HTMLElement>('[data-nc-before],[data-nc-into]');
    if(!el||!tree.contains(el))return;
    const before=conditionTreeLocation(root,el.dataset.ncBefore??'');
    const parent=before?.parent??(el.dataset.ncInto===root.id?root:conditionTreeLocation(root,el.dataset.ncInto??'')?.node);
    if(parent?.kind!=='group'||parent.id===dragging||before?.node.id===dragging)return;
    const source=conditionTreeLocation(root,dragging)?.node;
    if(source?.kind==='group'&&conditionTreeLocation(source,parent.id))return;
    return {el,parent,before:before?.node};
  };
  const mark=(el?:HTMLElement)=>{highlight?.classList.remove('nc-drop');highlight=el;highlight?.classList.add('nc-drop');};
  tree.addEventListener('dragstart',event=>{
    const row=event.target instanceof Element?event.target.closest<HTMLElement>('[data-condition-select][draggable]'):null;
    if(!readonly&&row?.dataset.conditionSelect&&event.dataTransfer){dragging=row.dataset.conditionSelect;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-neo-condition',dragging);}
  });
  tree.addEventListener('dragover',event=>{const target=drop(event.target);mark(target?.el);if(target)event.preventDefault();});
  tree.addEventListener('drop',event=>{const target=drop(event.target);mark();if(dragging&&target&&event.dataTransfer?.getData('application/x-neo-condition')===dragging){event.preventDefault();session.move(dragging,target.parent,target.before);showError();refresh();}dragging=undefined;});
  tree.addEventListener('dragend',()=>{dragging=undefined;mark();});
  return panel;
}

/** Historical and other read-only entry points resolve no mutable field or save port. */
export function openReadonlyCondition(modal:ModalManager,ctx:UIContext,trigger:HTMLElement,options:Partial<Pick<ConditionDialogOptions,'directory'|'availableInits'|'globalFlags'|'scope'|'state'|'browseReference'>>={}):HTMLElement|undefined {
  if(!trigger.dataset.ncReadonly)return;
  try{
    const data=JSON.parse(trigger.dataset.ncReadonly) as {purpose:ConditionPurpose;label:string;value?:unknown};
    return openConditionDialog(modal,ctx,trigger,{...options,purpose:data.purpose,label:data.label,original:data.value,readOnly:true,beforeRemove:()=>{},onClose:()=>{},commit:()=> '历史版本不能修改。'});
  }catch{return;}
}
