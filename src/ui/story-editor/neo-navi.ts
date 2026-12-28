import { storySenders } from './senders';
import { currentDraft } from './model';
import { declarationAddress } from '../../data-services/authoring/definition-catalog';
import type { EditorExplorerTreeDescription } from '../workspace/editor-explorer-column';
import { entityRoute } from '../workspace/entity-routes';
import { naviIcon, renderNavi, type NaviField, type NaviProvider, type NaviItem } from '../components/shared/navi';
import { renderStoryIdentityPreview } from '../components/story/story-identity';
import type { StoryCardGradient } from '../../data-services/contracts/story-card-gradient';
import type { UIContext } from '../runtime/context';
import { currentStoryFlagCatalog } from './flag-catalog-view';
import { storyFlagNames } from './flag-catalog';
import { neoReferenceRows, type NeoReferenceKind, type NeoReferenceRow } from './neo-reference';
import type { StoryEditorState } from './model';
import type { NeoLocation } from './neo-relations';
import { storySourceContext } from './pack-source';
import { relationStory, relationEntry, storyRelationTarget } from './relations-model';

export interface ReferenceItem extends NaviItem {
  location?: NeoLocation;
  gradient?: StoryCardGradient;
}
export type ReferenceProvider = NaviProvider<ReferenceItem> & { speakerReport?: () => string };
export type FieldRenderer = (key: string, label: string, kind: string, value: unknown, required?: boolean, context?: string) => string;

export function referenceField(p: ReferenceProvider, state: StoryEditorState, writable: boolean, owner: string): FieldRenderer {
  const scope = state.target?.recordId || state.sourceSelection?.replace(/^pack:/,'') || 'local';
  return (key,label,kind,value,required=false,context) => {
    const multiple = Array.isArray(value);
    const values = multiple ? value.map(x=>Array.isArray(x)?x.join('/'):String(x)) : value ? [String(value)] : [];
    const html = renderNavi(p,{key,kind,label,owner,scope,values,required,multiple,context,readOnly:!writable,
      preview:['story','activeEntry','passiveEntry','image','variant','character','sender'].includes(kind),
      placeholder:kind==='tag'?'搜索或输入层级路径':kind==='init'&&!values.length?'全部世界线':undefined});
    if (import.meta.env.DEV && kind==='sender' && p.speakerReport) {
      return html + '<details data-speaker-debug><summary>发出方诊断</summary><textarea readonly rows="10" style="width:100%" aria-label="发出方诊断">'+p.escape(p.speakerReport())+'</textarea></details>';
    }
    return html;
  };
}

function tag(value: string): ReferenceItem {
  return {value,label:value.split('/').join(' / '),branch:value.split('/')[0],note:'层级标签'};
}

export function referenceDirectory<T extends NaviItem = ReferenceItem>(treeFor: (section:string, scope:string)=>EditorExplorerTreeDescription|undefined): NonNullable<NaviProvider<T>['directory']> {
  const tables:Record<string,string>={story:'stories',activeEntry:'activeStories',passiveEntry:'passiveStories',entry:'activeStories',enhancement:'enhancements',
    area:'areas',spot:'spots',init:'inits',character:'characters',variant:'characterVariants',image:'pics',resource:'resourceDefinitions',funclet:'funcletDefs'};
  return (field,rows)=>{
    const table=tables[field.kind], section=entityRoute(table)?.section;
    if(!section)return;
    const tree=treeFor(section,field.scope);
    if(!tree)return;
    const byId=new Map(rows.map(row=>[row.value,row]));
    const byAddress=new Map(rows.map(row=>[declarationAddress(row.source||field.scope,table,row.value),row]));
    const kind=section==='story' && field.kind!=='story'?'entry':field.kind;
    return {
      positions:tree.positions,options:tree.options,
      item(node){
        if(tree.options.domainVisible && !tree.options.domainVisible(node))return;
        if(node.presentation?.entityAddress){
          const match=byAddress.get(node.presentation.entityAddress);
          if(match)return match;
          const fallback=node.resource&&byId.get(node.resource.id);
          if(fallback&&!fallback.source&&node.sourceKey==='pack:'+field.scope)return fallback;
          return;
        }
        if(node.resource?.kind!==kind)return;
        const row=byId.get(node.resource.id);
        if(row?.source && node.sourceKey?.startsWith('pack:') && node.sourceKey.slice(5)!==row.source)return;
        return row;
      }
    };
  };
}

export function storyNaviProvider(context: ()=>UIContext, state: StoryEditorState,
  ports: Pick<ReferenceProvider,'modal'|'save'|'browse'|'filters'|'directory'>, document = currentDraft(state)?.document,
  debug?:()=>unknown): ReferenceProvider {
  let report = '';
  const ctx=()=>storySourceContext(context(),state);
  const icons:Record<string,string>={
    tag:'M3 4h9l9 9-8 8-10-10z M8 8h1v1H8z',
    init:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2q-9 10 0 20 9-10 0-20',
    story:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
    character:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 8 0 0 1 16 0',
  };
  function candidates(field:NaviField):ReferenceItem[] {
    const {kind,context:filter}=field, view=ctx(), rel=state.authorRelations?.relations;
    if(kind==='tag'){
      const tags=new Set(field.values);
      for(const entry of rel?.entries.values() ?? view.game.registry.storyEntries.values()){
        for(const path of entry.tags ?? []) if(Array.isArray(path))tags.add(path.join('/'));
      }
      return [...tags].map(tag);
    }
    if(kind==='localFlag'||kind==='globalFlag')return storyFlagNames(currentStoryFlagCatalog(view,state),kind==='localFlag'?'local':'global')
      .map(value=>({value,label:value,branch:kind==='localFlag'?'局部标记':'全局标记',source:kind==='localFlag'?state.target?.id:field.scope}));
    if(kind==='node'||kind==='overlay'){
      const id=filter || state.target?.id || '';
      const resolved=state.authorRelations?.resolve({kind:'story',id},field.scope).target;
      const story=rel&&resolved?relationStory(rel,resolved):!rel?view.game.registry.stories.get(id):undefined;
      if(kind==='overlay')return [...new Set((story?.nodes??[]).flatMap(n=>n.type==='operation'&&n.action?.kind==='overlay'&&n.action.command?.command==='show'?[n.action.command.id]:[]))]
        .filter(Boolean).map(value=>({value,label:value,source:id}));
      return (story?.nodes??[]).filter(n=>n.type==='talklet'||n.type==='click').map(n=>({value:n.id,label:n.id,source:id,branch:story?.name}));
    }
    const senders=kind === 'sender' ? storySenders(view,document) : [];
    const rows=neoReferenceRows(view,state,kind as NeoReferenceKind,senders);
    if(import.meta.env.DEV && debug && kind==='sender'){
      const id='base:npc:teacher', index=view.authoringProjectIndex;
      const node=document?.nodes.find(n=>n.id===state.selectedNodeId);
      const npc=view.game.registry.npcs;
      const matches=rows.filter(r=>r.value===field.values[0]);
      report=JSON.stringify({
        target:id,story:document?.id,node:state.selectedNodeId,scope:field.scope,source:state.sourceSelection,
        speaker:node?.type==='talklet'&&node.content?.kind==='talk'?node.content.speaker:null,
        scoped:{count:npc?.size,teacher:npc?.has(id)},index:index?.resolveReference(field.scope,['npcs'],id).kind,
        candidates:index?.candidates('npcs',id).map(r=>r.recordId),
        teacherKeys:senders.filter(s=>s.speaker===id).map(s=>s.id),
        field:field.values,enabledMatches:matches.filter(r=>!r.disabled).length,
        rows:rows.filter(r=>r.value==='teacher'||matches.includes(r)).map(({value,source,disabled})=>({value,source,disabled})),
        context:debug(),
      },null,2);
      console.info('[StorySpeaker]', report);
    }
    const origin=state.target&&storyRelationTarget(state,state.target);
    const owner=origin && rel ? (origin.kind==='story'?relationStory(rel,origin):relationEntry(rel,origin)) : undefined;
    const inits=owner && 'nodes' in owner ? [owner.initId] : owner?.availableInits ?? [];
    return rows.filter(r=>kind!=='spot'||view.game.registry.spots.get(r.value)?.areaId===filter).map((r:NeoReferenceRow)=>{
      const target=r.location&&'target' in r.location?r.location.target:undefined;
      const def=target&&rel?(target.kind==='story'?relationStory(rel,target):relationEntry(rel,target)):undefined;
      const story=kind==='story'?def??view.game.registry.stories.get(r.value):def;
      const init=r.initId && (view.game.registry.inits.get(r.initId)?.name||r.initId);
      const same=!!r.initId&&inits.includes(r.initId);
      const note=init?(same?'同 Init':inits.length?'跨 Init':init):r.preferred?'当前来源':'';
      return {...r,branch:init||r.sourceLabel||r.source||field.label,description:story?.publicDescription,
        gradient:story?.cardGradient,note,preferred:inits.length?same:r.preferred,
        warning:init&&inits.length&&!same?'目标属于「'+init+'」，请核对起始场景。':undefined};
    });
  }
  return {...ports,context:context(),escape:context().escapeHtml,rows:candidates,
    ...(import.meta.env.DEV && debug ? {speakerReport:()=>report} : {}),
    create:(f,value)=>f.kind==='tag'&&/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/.test(value)?tag(value):undefined,
    icon:f=>naviIcon(icons[f.kind==='variant'?'character':f.kind]??icons.tag),
    canBrowse:item=>!!item.location&&!item.disabled,
    card:(f,item)=>{
      if(!f.preview)return;
      const view=ctx(), e=view.escapeHtml;
      if(f.kind==='sender') {
        const sender=storySenders(view,document).find(s=>s.id===item.value);
        const pic=sender?.avatar || (sender?.source && view.game.registry.characterVariants.get(sender.source)?.avatar);
        const url=pic && view.game.pics.urlOf(pic);
        return `<span class="nv-visual">${url?`<img alt="" src="${e(url)}">`:''}<span>${e(item.label)}<code>${e(sender?.speaker ?? '')}</code></span></span>`;
      }
      if(f.kind==='image'||f.kind==='variant'||f.kind==='character'){
        const variant=f.kind==='variant'?view.game.registry.characterVariants.get(item.value)
          :f.kind==='character'?[...view.game.registry.characterVariants.values()].find(v=>v.proto===item.value):undefined;
        const pic=f.kind==='image'?item.value:variant?.avatar;
        const url=pic?view.game.pics.urlOf(pic):undefined;
        return `<span class="nv-visual">${url?`<img alt="" src="${e(url)}">`:''}<span>${e(item.label)}<code>${e(item.value)}</code></span></span>`;
      }
      return renderStoryIdentityPreview(view,{kind:f.kind==='story'?'story':'entry',id:item.value,title:item.label,gradient:item.gradient});
    },
  };
}
