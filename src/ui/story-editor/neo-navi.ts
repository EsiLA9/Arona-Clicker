import {mountPicGallery} from '../workspace/pic-gallery';
import type {EntitySources} from '../workspace/entity-sources';
import { pictureUrl } from '../../data-services/contracts/pic';
import { storySenders } from './senders';
import { currentDraft } from './model';
import { declarationAddress } from '../../data-services/authoring/definition-catalog';
import type { EditorExplorerTreeDescription } from '../workspace/editor-explorer-column';
import { entityRoute } from '../workspace/entity-routes';
import { renderNavi, type NaviField, type NaviProvider, type NaviItem } from '../components/shared/navi';
import { entityNaviIcon, renderEntityNaviCard, referenceTables } from '../components/shared/navi-entity-presentation';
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
      preview:kind==='sender'||referenceTables(kind).length>0,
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

export function referenceDirectory<T extends NaviItem = ReferenceItem>(treeFor: (section:string, scope:string)=>EditorExplorerTreeDescription|undefined,pictures?:EntitySources): NonNullable<NaviProvider<T>['directory']> {
  return (field,rows)=>{
    const table=referenceTables(field.kind)[0], section=table&&entityRoute(table)?.section;
    if(!section)return;
    const tree=treeFor(section,field.scope);
    if(!tree)return;
    const byId=new Map(rows.map(row=>[row.value,row]));
    const byAddress=new Map(rows.map(row=>[declarationAddress(row.source||field.scope,table,row.value),row]));
    const kind=section==='story' && field.kind!=='story'?'entry':field.kind;
    return {
      positions:field.kind==='image'&&!pictures?tree.positions.map(node=>node.presentation?.picturePreview?{...node,presentation:{...node.presentation,picturePreview:undefined}}:node):tree.positions,options:tree.options,
      mountPreviews:field.kind==='image'&&pictures?(root:HTMLElement,signal:AbortSignal)=>mountPicGallery(root,pictures,signal):undefined,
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
  const ctx=()=>{
    const current=context();
    return {...storySourceContext(current,state),authoringProjectIndex:current.authoringProjectIndex};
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
    return rows.filter(r=>kind!=='spot'||!filter||(r.source?r.areaId:view.game.registry.spots.get(r.value)?.areaId)===filter).map((r:NeoReferenceRow)=>{
      const target=r.location&&'target' in r.location?r.location.target:undefined;
      const def=target&&rel?(target.kind==='story'?relationStory(rel,target):relationEntry(rel,target)):undefined;
      const story=def??(!r.source&&!r.disabled&&kind==='story'?view.game.registry.stories.get(r.value):undefined);
      const init=r.initId && (view.game.registry.inits.get(r.initId)?.name||r.initId);
      const same=!!r.initId&&inits.includes(r.initId);
      const note=init?(same?'同 Init':inits.length?'跨 Init':init):kind==='image'&&view.game.pics.defOf(r.value)?.tintable?'随主题换色':r.preferred?'当前来源':'';
      return {...r,branch:init||r.sourceLabel||r.source||field.label,description:r.description??story?.publicDescription,
        gradient:r.storyIdentity?.gradient??story?.cardGradient,note,preferred:inits.length?same:r.preferred,
        warning:init&&inits.length&&!same?'目标属于「'+init+'」，请核对起始场景。':undefined};
    });
  }
  return {...ports,context:context(),escape:context().escapeHtml,rows:candidates,
    ...(import.meta.env.DEV && debug ? {speakerReport:()=>report} : {}),
    create:(f,value)=>f.kind==='tag'&&/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/.test(value)?tag(value):undefined,
    icon:entityNaviIcon,
    canBrowse:item=>!!item.location&&!item.disabled,
    card:(f,item)=>{
      if(!f.preview)return;
      const view=ctx(), e=view.escapeHtml;
      if(f.kind==='sender') {
        const sender=storySenders(view,document).find(s=>s.id===item.value);
        const pic=sender?.avatar || (sender?.source && view.game.registry.characterVariants.get(sender.source)?.avatar);
        const url=pictureUrl(pic,id=>view.game.pics.urlOf(id),true);
        return `<span class="nv-visual">${url?`<img alt="" src="${e(url)}">`:''}<span>${e(item.label)}<code>${e(sender?.speaker ?? '')}</code></span></span>`;
      }
      return renderEntityNaviCard(view,f,item);
    },
  };
}
