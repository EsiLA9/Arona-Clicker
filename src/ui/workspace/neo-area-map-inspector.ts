import { editorLayout } from './editor-workspace';
import type { MapViewMemory } from './neo-area-map';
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
const actions = {selectInit:'选择世界线',selectEnhancement:'选择全局强化',inspect:'查看',attemptAreaTravel:'前往区域',openMap:'打开地图'};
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
  const counts=Object.entries(actions).filter(([kind])=>map.type==='atlas'?kind!=='openMap'&&kind!=='attemptAreaTravel':kind!=='selectInit'&&kind!=='selectEnhancement').map(([kind,label])=>
    '<div><dt>'+label+'</dt><dd>'+relations.filter(r=>r.action.kind===kind).length+'</dd></div>').join('');
  const warnings=(items:string[])=>items.length?'<ul class="map-issues">'+items.map(item=>'<li>'+e(item)+'</li>').join('')+'</ul>':'';
  const overview=`<dl class="map-counts"><div><dt>节点</dt><dd>${relations.length}</dd></div>
    <div><dt>声明边</dt><dd>${map.edges.length}</dd></div>${counts}</dl>
    <div class="neo-fields">${value('name','名称',map.name)}${value('id','地图 ID',map.id)}
    ${value('description','描述',map.description||'暂无描述')}
    ${map.background?.grid && map.background.grid!=='none'?value('grid','网格',(map.background.grid==='diamond'?'菱形':'正交')+' · 间距 '+(map.background.spacing??64)):''}
    ${map.background?.picId?value('background','底图',map.background.picId):''}
    ${value('type','地图类型',map.type==='atlas'?(map.atlasRoot?'世界星图 · 根图':'世界星图 · 子图'):'区域导航图')}
    ${map.type==='atlas'?'':value('collection','收录方式',map.collection==='explicit'?'显式授予':'打开时收录')}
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
        ${node.appearance?.elevation!==undefined?value('elevation','高程',String(node.appearance.elevation)):''}
        ${node.appearance?.constellation?value('constellation','入口星座',node.appearance.constellation.enabled?'开启 · '+(node.appearance.constellation.target?.graphId??'按唯一授权目标'):'关闭'):''}
        ${node.appearance?.sourceBackdrop?value('sourceBackdrop','进图后回望',node.appearance.sourceBackdrop.enabled===false?'关闭':'显示来源图'):''}
        ${method}${value('related','关联节点',names.join('、')||'无')}
        ${condition('actionCondition','行为条件',node.actionCondition)}
        </div>${warnings(issues)}</details></section>`;
  }).join('');
  return {overview,relations:rows||'<p class="editor-author-hint">这张地图尚未声明节点。</p>'};
}

export function mapInspectorColumn(ctx:UIContext,bindingKey:string,file:AuthorFileView|undefined,
  read:()=>Promise<Projection>,memory:MapViewMemory,
  connect:(focus:(id:string|null)=>void)=>void,select:(id:string)=>void,open:(target:Target)=>void) {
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
      let projection:Projection|undefined;
      const rows=new Map<string,HTMLButtonElement>();
      let current:HTMLButtonElement|undefined;
      const highlight=(id:string|null)=>{
        current?.setAttribute('aria-pressed','false');
        current=id===null?undefined:rows.get(id);
        current?.setAttribute('aria-pressed','true');
      };
      const show=(page:MapViewMemory['page'])=>{
        if(projection && page!==memory.page)memory.scroll[memory.page]=scroll.scrollTop;
        memory.page=page;
        tabs.setActive(root,page);
        for(const section of body.children) if(section instanceof HTMLElement && section.dataset.mapPage)
          section.hidden=section.dataset.mapPage!==page;
        scroll.scrollTop=memory.scroll[page];
        bars.refresh();
      };
      const unbind=tabs.bind(root,id=>{
        editorLayout.setViewChoice('areaMaps.right.inspector',id);
        show(id);
      });
      show(memory.page);
      const remember=()=>{
        if(projection)memory.scroll[memory.page]=scroll.scrollTop;
      };
      scroll.addEventListener('scroll',remember,{signal});
      void read().then(p=>{
        if(signal.aborted)return;
        projection=p;
        const pages=mapInspectorPages(ctx,p,file);
        body.innerHTML=`<div data-map-page="overview">${pages.overview}</div><div data-map-page="relations">${pages.relations}</div>`;
        for(const id of memory.expanded)if(!p.index.has(id))memory.expanded.delete(id);
        if(memory.selected!==null && !p.index.get(memory.selected)?.drawable)memory.selected=null;
        for(const button of body.querySelectorAll<HTMLButtonElement>('[data-map-select]')){
          const id=p.relations[Number(button.dataset.mapSelect)].node.id;
          const details=button.parentElement!.querySelector('details')!;
          rows.set(id,button);
          button.setAttribute('aria-pressed','false');
          details.open=memory.expanded.has(id);
          details.addEventListener('toggle',()=>{
            if(details.open)memory.expanded.add(id);
            else memory.expanded.delete(id);
            bars.refresh();
          },{signal});
        }
        highlight(memory.selected);
        show(memory.page);
        connect(id=>{
          if(signal.aborted)return;
          highlight(id);
          if(id===null || !current)return;
          show('relations');
          const row=current.parentElement!;
          row.querySelector('details')!.open=true;
          memory.expanded.add(id);
          const offset=row.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
          scroll.scrollTop+=offset;
          remember();
          bars.refresh();
        });
      }).catch(()=>{if(!signal.aborted)body.textContent='无法读取地图信息。';});
      body.addEventListener('click',event=>{
        const button=event.target instanceof Element?event.target.closest('button'):null;
        if(!button||!projection)return;
        const {mapSelect,mapTarget}=button.dataset;
        const row=projection.relations[Number(mapSelect??mapTarget)];
        if(mapSelect!==undefined && row?.drawable){
          highlight(row.node.id);
          select(row.node.id);
        }
        if(mapTarget!==undefined && row?.target?.available)open(row.target);
      },{signal});
      return {dispose(){
        remember();
        for(const [id,button] of rows){
          if(button.parentElement?.querySelector('details')?.open)memory.expanded.add(id);
          else memory.expanded.delete(id);
        }
        unbind();
        bars.dispose();
      }};
    },
  });
  return {...column,header:tabs.html};
}
