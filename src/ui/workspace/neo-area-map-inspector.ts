import type { UIContext } from '../runtime/context';
import { neoLine,neoValue } from '../components/shared/neo-controls';
import { switchTabs } from '../components/shared/switch-tabs';
import { bindOverlayScrollbars,renderOverlayViewport } from '../interaction/overlay-scrollbar';
import { buildConditionView,renderConditionTree } from '../presentation/condition-presentation';
import type { AuthorFileView } from './author-view-contracts';
import { renderAuthorSemanticReference } from './author-semantic-reference';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import type { projectAuthorMap } from './area-map-projection';

type Projection = Awaited<ReturnType<typeof projectAuthorMap>>;
type Target = NonNullable<Projection['relations'][number]['target']>;
const actions = {inspect:'查看',attemptAreaTravel:'前往区域',openMap:'打开地图'};
const reveal = {existence:'存在',name:'名称',utility:'用途',condition:'条件'};

export function mapInspectorPages(ctx:UIContext,p:Projection,file?:AuthorFileView) {
  const e=ctx.escapeHtml;
  const {map,relations,issues}=p;
  const value=(key:string,label:string,text:string)=>neoValue(ctx,key,label,text,'reference');
  const condition=(key:string,label:string,rule:typeof map.openCondition)=>neoLine(ctx,key,label,'reference',
    renderConditionTree(buildConditionView(rule),e),undefined,true);
  const gates=Object.entries(reveal).flatMap(([key,label])=>{
    const rule=map.reveal?.[key as keyof typeof reveal];
    if(!rule)return [];
    return [label+'采用'+(rule.mode==='explicit'?'显式揭示':'条件揭示')];
  });
  const counts=Object.entries(actions).map(([kind,label])=>
    '<div><dt>'+label+'</dt><dd>'+relations.filter(r=>r.action.kind===kind).length+'</dd></div>').join('');
  const warnings=(items:string[])=>items.length?'<ul class="map-issues">'+items.map(item=>'<li>'+e(item)+'</li>').join('')+'</ul>':'';
  const overview=`<dl class="map-counts"><div><dt>节点</dt><dd>${relations.length}</dd></div>
    <div><dt>声明边</dt><dd>${map.edges.length}</dd></div>${counts}</dl>
    <div class="neo-fields">${value('name','名称',map.name)}${value('id','地图 ID',map.id)}
    ${value('description','描述',map.description||'暂无描述')}
    ${value('collection','收录方式',map.collection==='explicit'?'显式授予':'打开时收录')}
    ${condition('openCondition','开放条件',map.openCondition)}
    ${value('reveal','信息揭示',gates.length?gates.join('，'):'全部公开')}</div>${warnings(issues)}`;
  const rows=relations.map(({node,name,related,action,target,issues,drawable},i)=>{
    const jump=!target?'':!target.available?e(target.id)
      :file?.semanticReference?renderAuthorSemanticReference(ctx,file,[target.table],target.id,target.label)
      :file?.declaration && file.declaration.mode!=='current'?e(target.label)
      :`<button type="button" class="mini-action" data-map-target="${i}" title="${e(target.id)}">${e(target.label)}</button>`;
    const method=action.kind==='attemptAreaTravel'?value('travelMode','移动方式',action.travelMode==='mapDirect'?'导览直达':'按路线移动'):'';
    const names=related.map(id=>p.index.get(id)?.name??id);
    return `<section class="map-relation">
      <button type="button" data-map-select="${i}" ${drawable?'':'disabled'}>${e(name)}</button>
      <div class="map-destination"><span>${actions[action.kind]}</span>${jump}</div>
      <details><summary>节点详情</summary><div class="neo-fields">
        ${value('nodeId','局部 ID',node.id)}
        ${value('position','坐标',drawable?node.position.x+'，'+node.position.y:'无效')}
        ${method}${value('related','关联节点',names.join('、')||'无')}
        ${condition('actionCondition','行为条件',node.actionCondition)}
        </div>${warnings(issues)}</details></section>`;
  }).join('');
  return {overview,relations:rows||'<p class="editor-author-hint">这张地图尚未声明节点。</p>'};
}

export function mapInspectorColumn(ctx:UIContext,bindingKey:string,file:AuthorFileView|undefined,
  read:()=>Promise<Projection>,select:(id:string)=>void,open:(target:Target)=>void) {
  const tabs=switchTabs(ctx,'right','map-inspector','区域导航图信息',
    [{id:'overview',label:'概述'},{id:'relations',label:'节点关系'}] as const,'overview');
  const column=createEditorWorkspaceColumn(ctx,{
    slot:'right',key:'entity-right',hostId:'entity-right',workspaceOwner:'editor-workbench',
    themeScope:'right.editor',title:'',bindingKey,className:'neo-map-inspector neo-controls',scroll:'content',
    content:renderOverlayViewport('map-inspector-scroll','data-scroll-owner="content-region" data-scroll-key="map-inspector"',
      '<div data-overlay-scrollbar-content><p role="status">正在加载…</p></div>'),
    bind(root,signal){
      const bars=bindOverlayScrollbars(root,true);
      const scroll=root.querySelector<HTMLElement>('.map-inspector-scroll')!;
      const body=scroll.querySelector<HTMLElement>('[data-overlay-scrollbar-content]')!;
      let page:'overview'|'relations'='overview';
      let projection:Projection|undefined;
      const show=()=>{
        tabs.setActive(root,page);
        for(const section of body.children) if(section instanceof HTMLElement && section.dataset.mapPage)
          section.hidden=section.dataset.mapPage!==page;
        scroll.scrollTop=0;
        bars.refresh();
      };
      const unbind=tabs.bind(root,id=>{page=id;show();});
      void read().then(p=>{
        if(signal.aborted)return;
        projection=p;
        const pages=mapInspectorPages(ctx,p,file);
        body.innerHTML=`<div data-map-page="overview">${pages.overview}</div><div data-map-page="relations">${pages.relations}</div>`;
        show();
      }).catch(()=>{if(!signal.aborted)body.textContent='无法读取地图信息。';});
      body.addEventListener('click',event=>{
        const button=event.target instanceof Element?event.target.closest('button'):null;
        if(!button||!projection)return;
        const {mapSelect,mapTarget}=button.dataset;
        const row=projection.relations[Number(mapSelect??mapTarget)];
        if(mapSelect!==undefined && row?.drawable)select(row.node.id);
        if(mapTarget!==undefined && row?.target?.available)open(row.target);
      },{signal});
      return {dispose(){unbind();bars.dispose();}};
    },
  });
  return {...column,header:tabs.html};
}
