import { readAuthorOrganization } from '../../data-services/datapack/author-organization';
import { describeStoryExplorerTree, sidebarInitIds } from './sidebar-tree';
import { unfilteredExplorerState } from '../workspace/editor-explorer-service';
import { referenceDirectory, storyNaviProvider } from './neo-navi';
import type { NeoActions } from './neo-fields';
import { openReadonlyCondition } from '../components/shared/conditions/dialog';
import { editorLayout } from '../workspace/editor-workspace';


import type { StoryDocumentSession } from './document-session';

import { AuthorStoryAnalysisSession } from './author-story-analysis-session';

import { authorViewSaveLabel } from '../workspace/author-view-save';

import { storyRecoveryItems } from './recovery-tree';
import { type EditorRecoveryItem } from '../workspace/editor-recovery-tree';

import type { AuthorFileView } from '../workspace/author-file-versions';
import { bindAuthorConflictControls } from '../workspace/author-save-conflicts';
import { authorPackAvailable, runtimePackAvailable, runtimePackId } from '../workspace/runtime-pack-source';

import { ordinaryClickButtonTextIssues, projectStoryDefinition } from '../../data-services/authoring/story-definition-projection';

import { storyDirectoryBrowseProviderKey } from './directory-instance';

import { isWorkingReferenceNamespace } from './property-options';

import { type AuthorStoryAnalysis } from './author-story-analysis';

import { currentAuthoringDraft, type StoryDraft, type StoryEditorState } from './model';
import { workingPoolLinks } from './working-pool-editor';

import { workingDefinitionButton } from '../workspace/pack-working-definitions';

import type { StoryEditorHost } from './host';
import type { UIContext } from '../runtime/context';

import { createStoryEditorState } from './model';

import { cachedWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { PackCatalogEntry, PackCatalogRecord } from '../../arona-clicker/contracts/runtime/runtime';
import { createStoryExplorerState, storyExplorerSourceValue, storyPackSource, type StoryExplorerProjection } from './pack-source';
import { createNeoStoryColumns, createNeoEntryColumns, createStoryEditorBusinessColumns, storyEditorBusinessChrome } from './view';

import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';

interface StoryProjectionPorts{
  documents:StoryDocumentSession;game:StoryEditorHost['game'];browseInstances:StoryEditorHost['browseInstances'];runtime():StoryEditorHost['workbenchContentRuntime'];
  index():AuthoringProjectIndex|undefined;workingProjects():ReturnType<StoryEditorHost['authorStoryWorkingProjects']>;legacyRetired():boolean;alive():boolean;open():boolean;advanced():boolean;
  navigation:StoryEditorHost['workbench']['navigation'];
  explorer:StoryEditorHost['workbench']['explorer'];explorerState:ReturnType<typeof createStoryExplorerState>;
  parkInput():void;bindCurrent(root:HTMLElement,canWrite:()=>boolean):()=>void;bindHistorical(root:HTMLElement,view:AuthorFileView,state:StoryEditorState,document?:StoryDraft['document']):()=>void;
  neoActions(): Pick<NeoActions, 'write' | 'naviModal' | 'entryReference' | 'condition' | 'writable' | 'nodeType' | 'sendText' | 'editCast' | 'renameNode' | 'rowAction' | 'move' | 'navigate' | 'renameFlag'>;
  entryTab(state:StoryEditorState,tab:NonNullable<StoryEditorState['entryEditorTab']>):void;
  inspectorBack():void;refreshInspector(id:string|null):void;refresh():void;refreshFile():void;renderDirectory():void;storySearchScope():string;
}
/** Owns source-derived projections and computations; does not own author writes
 * or a second set of working documents. View mounts borrow the projected data. */
export class StoryDocumentProjection{
  constructor(private readonly port:StoryProjectionPorts){}
  get state(){return this.port.documents.state;}
  private storyExplorerCatalog?: { key: string; copy?: PackWorkingCopy; project?: ReturnType<typeof cachedWorkingProject>;
    projection?: ReturnType<StoryDocumentSession['readScopedSource']> };

  authoringProjectIndex?: AuthoringProjectIndex;

  private readonly recoveryMetadata = new Map<string, { digest: string; datapack: Pick<PackCatalogRecord['datapack'],
    'inits' | 'storyDirectories' | 'activeStories' | 'passiveStories'> }>();

  refreshWorkingSourceProjection(): void {
    this.storyExplorerCatalog = undefined;
    if (this.port.documents.packQuery.isPackInteractionBlocked?.()) return;
    if (this.port.open()) {
      this.port.documents.syncSource(true);
      this.port.refresh();
    } else if (this.port.alive() && this.port.browseInstances.active?.providerKey === storyDirectoryBrowseProviderKey) {
      this.port.renderDirectory();
    }
  }

  prepareWorkbenchPresentation(): void {
    this.authoringProjectIndex = this.port.index();
    if (this.state.target) this.port.documents.syncBrowseInstanceIdentity();
  }

  private readonly authorStoryAnalysisSession = new AuthorStoryAnalysisSession({
    session:recordId=>{
      const runtime=this.port.runtime(),session=runtime?.getAuthorContentSession?.();
      return runtime&&session&&runtime.workingCopies.isAuthorView(recordId)&&this.port.documents.packSource(recordId)?session:undefined;
    },generation:()=>this.port.documents.packQuery.getRunningPackRevision?.(),
    working:()=>this.port.workingProjects(),running:()=>this.port.documents.packQuery.getRunningPackSources?.()??[],
    editable:()=>{const runtime=this.port.runtime(),catalog=this.port.documents.packQuery.getPackCatalog?.();
      return id=>runtime?.workingCopies.isAuthorView(id)||catalog?.entries.some(entry=>(entry.packRecordId??entry.id)===id&&entry.editingMode==='editing');},
    fixed:(row,dependencies)=>this.port.documents.packQuery.getStoryPackSources?.(this.port.documents.packSource(row.packRecordId)??{packRecordId:row.packRecordId,modName:row.modName,label:row.name,dependencies},'prototype').datapacks.find(data=>(data.modName??'base')===row.modName),
    live:()=>this.port.open()&&this.port.alive(),refresh:()=>this.port.refreshFile(),
  });

  authorRelations(recordId:string):AuthorStoryAnalysis|undefined {return this.authorStoryAnalysisSession.read(recordId);}

  releaseAuthorAnalysis():void {this.authorStoryAnalysisSession.release();this.state.authorRelations=undefined;}

  refreshAuthorAnalysis(recordId?:string):boolean {return this.authorStoryAnalysisSession.invalidate(recordId);}

  historicalBrowse?: { generation: number; state: StoryEditorState };

  businessProjection(ctx: UIContext, versionView?: AuthorFileView, inspectorOnly = false): EditorWorkbenchBusinessProjection {
    this.port.documents.authorFileView = versionView;
    const declaration = versionView?.declaration;
    const historical = !this.state.preview && declaration && declaration.mode !== 'current' ? declaration : undefined;
    let rendered = this.state;
    if (historical && versionView) {
      this.port.parkInput();
      if (this.historicalBrowse?.generation !== versionView.generation) {
        const state = createStoryEditorState();
        state.historical = state.storageBlocked = true;
        state.readOnlyReason = '历史版本只读';
        state.target = this.state.target;
        state.sourceSelection = this.state.sourceSelection;
        state.entryEditorTab = this.state.entryEditorTab;
        state.storyInspectorTab = this.state.storyInspectorTab;
        state.nodeDesignerTab = this.state.nodeDesignerTab;
        state.inspectorView = this.state.inspectorView;
        state.selectedNodeId = this.state.selectedNodeId;
        this.historicalBrowse = { generation: versionView.generation, state };
      }
      rendered = this.historicalBrowse.state;
      rendered.error = declaration?.unavailable?.message ?? this.state.error;
    } else if (!this.state.preview) this.historicalBrowse = undefined;
    if (historical) rendered.sourceOptions = this.state.sourceOptions;
    ctx = { ...ctx, authoringProjectIndex: this.authoringProjectIndex, historicalAuthorFile: historical ? versionView : undefined };
    const instances = this.port.browseInstances.snapshot();
    const sourceCopy = this.port.documents.workingTargetSource();
    const working = this.port.documents.readWorkingTarget(sourceCopy);
    const authorRelations = sourceCopy && !this.state.preview ? this.authorRelations(sourceCopy.copy.recordId) : undefined;
    this.state.authorRelations = authorRelations;
    if (historical && sourceCopy) {
      const target = rendered.target && {...rendered.target, recordId:sourceCopy.copy.recordId};
      const resolved = target && authorRelations?.resolve(target);
      // A historical panel may use other declarations' explicit effective selections,
      // but never a current replacement for its own unavailable historical value.
      rendered.authorRelations = historical.choice && resolved?.target?.recordId===sourceCopy.copy.recordId
        && resolved.definition===historical.value ? authorRelations : undefined;
    } else rendered.authorRelations = authorRelations;
    const workingSave = !historical && sourceCopy && this.port.documents.saveLease(sourceCopy)?.lease.state(sourceCopy.copy);
    const selected = historical?.value;
    const fields = historical ? selected && typeof selected === 'object' && !Array.isArray(selected)
      ? selected as Record<string, unknown> : undefined : working?.row.value;
    const draft = currentAuthoringDraft(this.state);
    const {projection,workingNodes,workingIssues}=this.storyValidation(sourceCopy?.copy,sourceCopy?.id,sourceCopy?.kind,fields,historical?versionView?.generation:undefined);
    const poolContext = working?.kind === 'entry'
      ? this.state.entryPoolContext?.entryId === working.id && this.state.entryPoolContext.recordId===working.copy.recordId&&this.state.entryPoolContext.path===working.path
        ? this.state.entryPoolContext : this.state.entryPoolContext = { entryId: working.id, recordId:working.copy.recordId,path:working.path,poolKeys: [] }
      : undefined;
    const pools = !historical && working && poolContext
      ? workingPoolLinks(this.authoringProjectIndex, working.copies, {recordId:working.copy.recordId,id:working.id,path:working.path}, poolContext.poolKeys, this.state.storageBlocked) : [];
    const view = sourceCopy && { pools, name: typeof fields?.name === 'string' ? fields.name : sourceCopy.id,
      publicDescription: typeof fields?.publicDescription === 'string' ? fields.publicDescription : undefined,
      openingTitle: typeof fields?.openingTitle === 'string' ? fields.openingTitle : undefined,
      saveError: workingSave && ['failed', 'conflict', 'superseded', 'fenced'].includes(workingSave.kind) ? authorViewSaveLabel(workingSave) : undefined,
      saveLabel: workingSave ? authorViewSaveLabel(workingSave) : undefined,
      retrySave: workingSave&&(workingSave.kind==='failed'||workingSave.kind==='checking')?workingSave.kind:undefined,
      triggerCondition: sourceCopy.kind === 'entry' ? fields?.triggerCondition : undefined,
      triggerConditionLocked: Boolean(working?.hasPending('triggerCondition')),
      entry: sourceCopy.kind === 'entry' ? fields : undefined,
      entryInputs: !historical && working?.kind === 'entry' ? working.copy.fieldInputs?.filter(input => input.table === working.row.table
        && input.path === working.path && input.id === working.row.id) : undefined,
      issues: workingIssues,
      // Authoring must retain incomplete physical nodes that runtime projection intentionally omits.
      document: projection?.ok ? { ...projection.story, nodes: structuredClone(workingNodes) as StoryDraft['document']['nodes'] }
        : sourceCopy?.kind === 'story' && fields && Array.isArray(fields.nodes) ? structuredClone(fields) as StoryDraft['document'] : undefined,
      located: Boolean(historical ? fields : working), entityFile: Boolean(working?.copy.entityFileMod),
      bodyLocked: Boolean(historical || working?.hasPending('nodes')),
      startContextLocked: Boolean(historical || working?.hasPending('startContext')),
      deleteLocked: Boolean(historical) };
    if (historical && rendered.selectedNodeId && !view?.document?.nodes.some(node => node.id === rendered.selectedNodeId)) {
      rendered.selectedNodeId = null;
      rendered.inspectorView = 'story';
    }
    if (editorLayout.state.neo && (rendered.target?.kind === 'story' || rendered.target?.kind === 'entry') && !rendered.preview) {
      const { status, canDuplicate, ribbon } = storyEditorBusinessChrome(ctx, rendered, instances, view);
      const commands = this.port.neoActions();
      const visit = this.port.documents.visitGuard();
      const guard = this.port.documents.authorViewGuard();
      const selection = this.state.sourceSelection;
      const packId = selection?.startsWith('pack:') ? selection.slice(5) : draft?.packSource?.packRecordId;
      const pack = packId && this.port.documents.packQuery.getPackCatalog?.().entries.find(row => (row.packRecordId ?? row.id) === packId);
      const ordinary = pack && pack.editingMode !== 'editing' && !selection?.startsWith('draft:');
      const writable = !historical && !ordinary && (rendered.target.kind !== 'story' || !view?.bodyLocked) && commands.writable;
      // The candidate projection can be prepared before its DOM is active.
      // Capture the exact browse owner and source identity; writes additionally
      // pass the existing live visit/author-file guards after commit.
      const pendingOwner=this.port.documents.browseStateOwner.state;
      const pendingScope=working?.kind==='story'?JSON.stringify([working.copy.recordId,working.row.table,working.id,working.path]):undefined;
      const pendingKey=(id:string,page:string,key:string)=>JSON.stringify([pendingScope,id,page,key]);
      const nodeInputWitness=(id:string)=>JSON.stringify([
        working&&working.copies.workingStamp(working.copy)?.sessionId,
        (view?.document?.nodes??draft?.document.nodes)?.find(node=>node.id===id),
      ]);
      const lockReason = historical ? '正在查阅历史版本。切回当前编辑后可修改。'
        : ordinary ? '所属数据包为非编辑态。请在数据包管理中载入编辑副本后修改。'
        : rendered.storageBlocked ? '草稿存储不可用，暂时无法修改。'
        : view?.bodyLocked ? '节点列表有待修正的文件输入，请先处理该输入。'
        : rendered.readOnlyReason ?? '当前来源不可写。';
      const actions:NeoActions = {
        writable, lockReason,
        pendingField:(id,page,key)=>{
          const held=writable&&pendingScope?pendingOwner.neoPending?.get(pendingKey(id,page,key)):undefined;
          return held?.witness&&held.witness!==nodeInputWitness(id)
            ?{...held,error:'原节点或工作文件会话已变化，请核对当前值或按 Esc 放弃。'}:held;
        },
        retainPendingField:(id,page,key,input)=>{
          if(!writable||!pendingScope||!guard()||!this.port.open()||this.port.documents.activeBrowseInstance.state!==pendingOwner)return;
          const entries=pendingOwner.neoPending??=new Map();
          const address=pendingKey(id,page,key),old=entries.get(address);
          if(input===undefined){if(!entries.delete(address))return;}
          else{const next={...input,witness:old?.witness??nodeInputWitness(id)};if(JSON.stringify(old)===JSON.stringify(next))return;entries.set(address,next);}
          this.port.documents.workingSaveSession.noteInput(pendingOwner);
        },
        condition:trigger=>{if(!visit()||!this.port.open()||!trigger.isConnected)return;if(trigger.hasAttribute('data-nc-readonly')&&commands.naviModal)openReadonlyCondition(commands.naviModal,ctx,trigger,{state:rendered,scope:sourceCopy?.copy.recordId,directory:this.naviDirectory(ctx)});else if(writable&&guard())commands.condition?.(trigger);},
        navi: commands.naviModal && storyNaviProvider(()=>({...ctx,authoringProjectIndex:historical?undefined:this.port.index()}),rendered,{
          modal:commands.naviModal,
          directory:this.naviDirectory(ctx),
          filters:async field=>{
            if(field.kind!=='story'||historical||!working)return [];
            const snapshot=working.copies.authorSnapshot(working.copy.recordId);
            if(!snapshot)return [];
            const {groups}=await readAuthorOrganization(snapshot);
            const own=new Set<string>();
            const options=groups.flatMap(group=>{
              const ids=new Set(group.members.flatMap(({address,resolved})=>resolved&&address.table==='stories'&&address.id?[address.id]:[]));
              if(group.members.some(({address,resolved})=>resolved&&address.table===working.row.table&&address.id===working.row.id&&address.path===working.path))
                for(const id of ids)own.add(id);
              return ids.size?[{label:group.name,matches:(row:import('./neo-navi').ReferenceItem)=>row.source===working.copy.recordId&&ids.has(row.value)}]:[];
            });
            return own.size?[{label:'与当前入口同意群',matches:row=>row.source===working.copy.recordId&&own.has(row.value)},...options]:options;
          },
          save:(field,values)=>{
            if(!writable||!guard()||!this.port.open()||!editorLayout.state.neo)return false;
            return rendered.target?.kind==='entry'?!!commands.entryReference?.(field,values)
              :!!commands.write(field.owner,field.key,values[0]??'',field);
          },
          browse:(_,row)=>{if(row.location)actions.navigate(row.location);},
        }, view?.document, import.meta.env.DEV && new URLSearchParams(location.search).get('debugSpeaker')==='1' ? ()=>{
          const id='base:npc:teacher', query=this.port.documents.packQuery;
          const live=this.port.game.registry.npcs;
          const copy=working?.copy, project=copy && cachedWorkingProject(copy);
          const declarations=project?.definitions.filter(d=>d.table==='npcs');
          return {
            historical,writable,record:copy?.recordId,revision:copy?.revision,project:project?.status,
            working:{count:declarations?.length,teacher:declarations?.some(d=>d.key===id)},
            runtime:{count:live?.size,teacher:live?.has(id),base:query.getRunningPackId?.('base')},
            packs:query.getPackCatalog?.().entries.filter(p=>p.modName==='base').map(p=>({
              record:p.packRecordId??p.id,version:p.version,enabled:p.enabled,kind:p.sourceKind,
            })),
          };
        } : undefined),
        placeCursor: before => {
          if (!writable || !guard() || !this.port.open() || !editorLayout.state.neo) return;
          rendered.insertionBeforeNodeId = before;
          this.port.refresh();
        },
        nodeType: (id, type) => { if (writable && guard()) commands.nodeType?.(id, type); },
        sendText: () => writable && guard() && !!commands.sendText?.(),
        designerTab: page => {
          if (this.port.documents.currentComposing || !visit() || !this.port.open() || !editorLayout.state.neo || (historical && this.historicalBrowse?.state !== rendered)) return;
          rendered.nodeDesignerTab = page;
          editorLayout.setViewChoice('story.right.designer',page);
          if(historical)this.state.nodeDesignerTab=page;
          this.port.refresh();
        },
        inspectorTab: tab => {
          if (this.port.documents.currentComposing || !visit() || !this.port.open() || !editorLayout.state.neo || (historical && this.historicalBrowse?.state !== rendered)) return;
          if (!historical) this.port.documents.rememberInspectorScroll();
          rendered.storyInspectorTab = tab;
          editorLayout.setViewChoice('story.right.inspector',tab);
          if(historical)this.state.storyInspectorTab=tab;
          if (historical) this.port.documents.pendingInspectorScroll = 0;
          else this.port.documents.restoreInspectorScroll();
          this.port.refresh();
        },
        entryTab: tab=>{if(!this.port.documents.currentComposing&&visit()&&this.port.open()&&editorLayout.state.neo&&(!historical||this.historicalBrowse?.state===rendered))this.port.entryTab(rendered,tab);},
        bindDocument: writable ? root => {
          const release = this.port.bindCurrent(root, guard);
          const persistDraft = () => { if (!working && guard()) this.port.documents.persist(); };
          root.addEventListener('input', persistDraft);
          return () => { root.removeEventListener('input', persistDraft); release(); };
        } : undefined,
        editCast: key => { if (writable && guard()) commands.editCast?.(key); },
        renameNode: id => { if (writable && guard()) commands.renameNode(id); },
        rowAction: (id, action) => { if (writable && guard()) commands.rowAction(id, action); },
        move: (id, before) => { if (writable && guard()) commands.move(id, before); },
        navigate: location=>{if(visit()&&this.port.open()&&editorLayout.state.neo&&(!historical||this.historicalBrowse?.state===rendered))commands.navigate(location,rendered);},
        renameFlag:(name,kind,scope)=>{if(writable&&guard())commands.renameFlag(name,kind,scope);},
        select: id => {
          if (this.port.documents.currentComposing || !visit() || !this.port.open() || !editorLayout.state.neo || (historical && this.historicalBrowse?.state !== rendered)) return;
          if (id && !historical) this.port.documents.rememberInspectorScroll();
          const nodes = view?.document?.nodes ?? draft?.document.nodes;
          if (!id || nodes?.find(row => row.id === rendered.selectedNodeId)?.type !== nodes?.find(row => row.id === id)?.type) {
            rendered.nodeDesignerTab = editorLayout.viewChoice('story.right.designer');
          }
          rendered.selectedNodeId = id;
          rendered.inspectorView = id ? 'node' : 'story';
          if (!id && !historical) this.port.documents.restoreInspectorScroll();
          else this.port.documents.pendingInspectorScroll = 0;
          this.port.refreshInspector(id);
        },
        write: (id, key, value) => {
          if(!writable||!guard())return;
          const node=(view?.document?.nodes??draft?.document.nodes)?.find(row=>row.id===id);
          const page=node?.type==='talklet'||node?.type==='click'?rendered.nodeDesignerTab??'basic':'basic';
          const held=pendingOwner.neoPending?.get(pendingKey(id,page,key));
          if(held?.witness&&held.witness!==nodeInputWitness(id))return;
          const result=commands.write(id,key,value);
          if(result&&pendingScope&&pendingOwner.neoPending?.delete(pendingKey(id,page,key)))this.port.documents.workingSaveSession.noteInput(pendingOwner);
          return result;
        },
      };
      return { status, canDuplicate, ribbon, columns: rendered.target.kind === 'entry' ? createNeoEntryColumns(ctx,rendered,view,actions) : createNeoStoryColumns(ctx,rendered,view,actions,inspectorOnly) };
    }
    const projectedColumns = createStoryEditorBusinessColumns(ctx, rendered, view).map(column => ({ ...column,
      bindingKey: column.slot === 'right' && sourceCopy ? `${column.bindingKey}:working:${sourceCopy.copy.recordId}:${sourceCopy.kind}:${sourceCopy.id}` : column.bindingKey,
      onBack: column.key === 'editor-inspector' ? () => {
        if (historical) rendered.inspectorView = 'story'; else this.port.inspectorBack();
        this.port.refresh();
      } : column.onBack,
      bind: (root: HTMLElement) => {
        if (historical && versionView) return this.port.bindHistorical(root, versionView, rendered, view?.document);
        const dispose = this.port.bindCurrent(root, this.state.preview && declaration?.mode !== 'current'
          ? () => Boolean(this.state.preview) : this.port.documents.authorViewGuard());
        const fileBinding = sourceCopy?.copy.entityFileMod && column.slot === 'center' ? new AbortController() : undefined;
        if (fileBinding && sourceCopy) {
          const revision = this.port.documents.packQuery.getRunningPackRevision?.();
          const canWrite = this.port.documents.authorViewGuard();
          bindAuthorConflictControls(root, sourceCopy.copies, sourceCopy.copy.recordId, fileBinding.signal,
            () => canWrite() && authorPackAvailable(this.port.documents.packQuery, sourceCopy.copy.recordId));
        }
        const editsInColumn = column.slot === (sourceCopy?.kind === 'entry' ? 'center' : 'right');
        const unsubscribe = editsInColumn && sourceCopy&&!this.port.documents.sourceSession.observesCurrentRecord(sourceCopy.copy.recordId)&&sourceCopy.copies.subscribe(sourceCopy.copy.recordId, () => {
          if (root.isConnected && this.port.open()) this.port.refresh();
        });
        return () => { fileBinding?.abort(); if (unsubscribe) unsubscribe(); dispose?.(); };
      },
    }));
    const previewLeft = this.state.preview ? projectedColumns.find(column => column.slot === 'left') : undefined;
    const cursor = this.port.open() ? this.port.documents.activeBrowseInstance.state.storySearch : undefined;
    const visibleHit = !historical && !this.state.preview && cursor && this.port.explorer.query('story', cursor.channel).trim() === cursor.query
      && this.port.storySearchScope() === cursor.scope ? cursor : undefined;
    const target = this.state.target;
    const source = this.state.sourceSelection;
    const packId = source?.startsWith('pack:') ? source.slice(5) : target && !source ? draft?.targetPackId : undefined;
    const edit = !historical && target && packId ? workingDefinitionButton(ctx, packId,
      target.kind === 'story' ? 'stories' : 'entry', draft?.sourceId && target.kind === 'story' ? draft.sourceId : target.id) : '';
    const organization = !historical && target?.kind === 'story' && packId && runtimePackAvailable(this.port.documents.packQuery, packId)
      && this.port.runtime()?.workingCopies.isAuthorView(packId)
      ? '<button type="button" class="mini-action" data-editor-action="open-story-materials">资料关联</button>' : '';
    return { columns: projectedColumns.filter(column => column !== previewLeft).map(column => column.slot === 'center' && !previewLeft
      ? { ...column, ...(edit || organization ? { footer: `${edit}${organization}${column.footer ?? ''}` } : {}),
        ...(visibleHit ? { content: `<p class="editor-author-hint" data-editor-key="current-story-search" data-story-search-current role="status"
          ${visibleHit.hit.nodeId ? `data-story-search-node="${ctx.escapeHtml(visibleHit.hit.nodeId)}"` : ''}>命中 ${visibleHit.index + 1} / ${visibleHit.total}
          · ${ctx.escapeHtml(visibleHit.hit.excerpt)}</p>${column.content ?? ''}` } : {}) } : column),
      ...(previewLeft ? { temporaryLeftColumn: { column: previewLeft } } : {}),
      ...storyEditorBusinessChrome(ctx, rendered, instances, view) };
  }

  private readRecoveryMetadata(draft: StoryDraft, record: PackCatalogEntry | undefined) {
    const digest = draft.packSource?.digest;
    if (!draft.packSource || !digest || digest !== record?.contentDigest) return undefined;
    const packId = draft.packSource.packRecordId;
    const cached = this.recoveryMetadata.get(packId);
    if (cached?.digest === digest) return cached.datapack;
    const source = this.port.documents.packQuery.getPackRecord?.(packId)?.datapack;
    if (!source) return undefined;
    const { inits, storyDirectories, activeStories, passiveStories } = source;
    const datapack = { inits, storyDirectories, activeStories, passiveStories };
    this.recoveryMetadata.set(packId, { digest, datapack });
    return datapack;
  }

  recoveryItems(): EditorRecoveryItem[] {
    if (this.port.legacyRetired()) return [];
    if (!this.port.documents.hasRuntimePackSources) return [];
    this.port.documents.loadDraftPersistence();
    const bank = new Map([...(this.state.parkedDrafts ?? []), ...this.state.drafts]
      .filter(draft => draft.persisted || draft.dirty).map(draft => [draft.draftId, draft]));
    if (!bank.size) { this.recoveryMetadata.clear(); return []; }
    const entries = new Map(this.port.documents.packQuery.getPackCatalog?.().entries.map(entry => [entry.packRecordId ?? entry.id, entry]));
    const registry = this.port.game.registry;
    const items: EditorRecoveryItem[] = [];
    const projectedPacks = new Set<string>();
    for (const draft of bank.values()) {
      const packId = draft.packSource?.packRecordId ?? draft.targetPackId;
      const entry = packId ? entries.get(packId) : undefined;
      const mod = draft.packSource?.modName ?? entry?.modName;
      const loaded = mod && runtimePackId(this.port.documents.packQuery, mod) === packId;
      if (loaded && this.port.documents.draftMatchesRecord(draft, entry)) continue;
      if (packId) projectedPacks.add(packId);
      const packLabel = entry ? storyPackSource(entry).label : draft.packSource?.label ?? packId ?? '来源不明';
      const metadata = loaded ? this.readRecoveryMetadata(draft, entry) : undefined;
      items.push(...storyRecoveryItems(draft, { group: packId && !loaded ? 'unloaded' : 'other', packId, packLabel }, {
        initName: id => (loaded && registry.initOwnerOf?.(id) === mod ? registry.inits.get(id)?.name : undefined)
          || metadata?.inits.find(init => init.id === id)?.name || id,
        directoryPath: (id, initId) => {
          const directory = registry.storyDirectories.get(id);
          const row = metadata?.storyDirectories?.find(item => item.id === id)
            ?? (loaded && directory?.modName === mod ? directory?.definition : undefined);
          return row?.initId === initId ? row?.hierarchyString : undefined;
        },
        sourceEntry: metadata ? id => metadata.activeStories.find(row => row.id === id) ?? metadata.passiveStories.find(row => row.id === id) : undefined,
      }));
    }
    for (const packId of this.recoveryMetadata.keys()) if (!projectedPacks.has(packId)) this.recoveryMetadata.delete(packId);
    return items;
  }

  naviDirectory<T extends import('../components/shared/navi').NaviItem>(ctx:UIContext) {
    return referenceDirectory<T>((section,scope)=>{
      if(section!=='story')return this.port.navigation(section)?.provider(ctx).describe().panes.find(pane=>pane.tree)?.tree;
      const pack=this.port.documents.packSource(scope);
      const projection=this.syncStoryExplorerSource(pack?{kind:'pack',packId:scope}:{kind:'runtime'});
      const registry=projection.sourceRegistry??ctx.game.registry;
      return describeStoryExplorerTree(ctx,'all',projection,sidebarInitIds(ctx,projection),'',registry.storyDirectories,
        unfilteredExplorerState(this.port.explorer.snapshot('story')));
    },ctx.historicalAuthorFile?undefined:{packs:this.port.documents.packQuery,runtime:this.port.runtime(),index:()=>this.port.index()});
  }

  syncStoryExplorerSource(source = this.port.explorerState.source): StoryExplorerProjection {
    this.port.documents.loadDraftPersistence();
    this.authoringProjectIndex = this.port.index();
    const bank = [...this.state.drafts, ...(this.state.parkedDrafts ?? [])];
    const catalog = this.port.documents.packQuery.getPackCatalog?.();
    const loaded = this.port.documents.storyPackEntries();
    const packs = new Map(loaded.map(entry => [entry.packRecordId ?? entry.id, entry]));
    const sourceOptions: StoryExplorerProjection['sourceOptions'][number][] = loaded.map(entry => {
      const id = entry.packRecordId ?? entry.id;
      const temporary = entry.temporary ?? !catalog?.panes?.some(pane => pane.runtimePackRecordId === id);
      return { value: `pack:${id}`, group: 'packs' as const,
        label: `${storyPackSource(entry).label} · ${temporary ? '临时载入' : '已应用'}` };
    });
    if (!this.port.advanced()) {
      for (const draft of bank) {
        if ((!draft.dirty && !draft.persisted) || this.port.documents.draftMatchesRecord(draft, packs.get(draft.packSource?.packRecordId ?? ''))) continue;
        sourceOptions.push({ value: `draft:${draft.draftId}`, group: 'drafts',
          label: `${draft.document.name || draft.document.id} · ${draft.packSource?.label ?? draft.document.id}` });
      }
    }

    const pack = source.kind === 'pack' ? packs.get(source.packId) : undefined;
    const recovery = source.kind === 'draft' ? bank.find(draft => draft.draftId === source.draftId && (draft.dirty || draft.persisted)) : undefined;
    const available = source.kind === 'runtime' || Boolean(pack) || Boolean(recovery);
    if (!available) sourceOptions.push({ value: storyExplorerSourceValue(source), group: source.kind === 'pack' ? 'packs' : 'drafts',
      label: source.kind === 'pack' ? `不可用数据包 · ${source.packId}` : `不可用草稿 · ${source.draftId}` });
    const selectedPackSource = pack ? storyPackSource(pack) : recovery?.packSource;
    const copy = selectedPackSource && this.port.runtime()?.workingCopies.get(selectedPackSource.packRecordId);
    const project = copy && cachedWorkingProject(copy);
    const catalogSignature = JSON.stringify(loaded.map(entry => [entry.packRecordId ?? entry.id, entry.contentDigest]));
    const key = JSON.stringify([storyExplorerSourceValue(source), selectedPackSource?.digest, copy?.revision, catalogSignature, this.port.documents.packQuery.getRunningPackRevision?.(),
      bank.map(draft => [draft.draftId, draft.dirty, draft.persisted, draft.packSource?.digest])]);
    if (source.kind === 'runtime') this.storyExplorerCatalog = undefined;
    else if (available && (this.storyExplorerCatalog?.key !== key || this.storyExplorerCatalog?.copy !== copy
      || this.storyExplorerCatalog?.project !== project)) this.storyExplorerCatalog = {
      key, copy, project, projection: selectedPackSource ? this.port.documents.readScopedSource(selectedPackSource, 'effective') : undefined,
    };
    const live = this.port.game.registry;
    const drafts = !available ? [] : recovery ? [recovery] : bank.filter(draft => {
      if (!this.port.documents.hasRuntimePackSources) return source.kind === 'runtime';
      if (!draft.dirty && !draft.persisted) return false;
      const packId = draft.packSource?.packRecordId;
      if (!packId || draft.draftId === this.state.suspendedDraftId || !this.port.documents.draftMatchesRecord(draft, packs.get(packId))) return false;
      if (source.kind === 'pack') return source.packId === packId;
      const id = draft.entryOnly ?? draft.sourceId ?? draft.document.id;
      const owner = live.storyDirectoryContentOwner(id, draft.entryOnly ? 'entry' : 'story');
      return !owner || runtimePackId(this.port.documents.packQuery, owner) === packId;
    });
    const projection = !available || source.kind === 'runtime' ? undefined : this.storyExplorerCatalog?.projection;
    const dependencyHints = source.kind === 'pack' ? this.port.documents.packQuery.getPackCatalog?.().dependencies
      .filter(item => item.packId === source.packId && item.status !== 'enabled') ?? [] : [];
    // The author tree and the current game's story tree are different views.
    // Do not replace a usable tree with diagnostics from other installed versions.
    const selectedRecords = source.kind === 'pack' ? [source.packId]
      : source.kind === 'runtime' ? this.port.documents.packQuery.getRunningPackSources?.().map(row => row.packRecordId) ?? [] : [];
    const index = this.authoringProjectIndex;
    const referenceIssues = selectedRecords.flatMap(record => index?.referenceDiagnostics(record) ?? []).filter(item => {
      const reference = item.reference;
      // The shared search index can see multiple installed versions. For a
      // global declaration reference use the same owner/dependency-scoped
      // resolution as its actual author field, retaining real ambiguity.
      if (reference.status === 'ambiguous' && reference.scope === 'global' && !reference.context && reference.targetKinds?.length
        && index?.resolveReference(item.recordId, reference.targetKinds, reference.value).kind === 'unique') return false;
      return reference.status !== 'missing' || isWorkingReferenceNamespace({ authoringProjectIndex:index }, reference.value)
        || !reference.targetKinds?.some(kind => this.port.game.hasRuntimeDefinition(kind, reference.value));
    });
    const duplicateDefinitions = source.kind === 'pack'
      ? (this.authoringProjectIndex?.declarationsForRecord(source.packId) ?? []).filter(item => item.declaration.state === 'duplicate') : [];
    const authoringDiagnostics = [
      ...dependencyHints.map(item => `${item.dependency}：${item.status === 'missing' ? '依赖包缺失' : '依赖包未启用'}`),
      ...referenceIssues.map(item => `${item.declaration.record.source.path}：${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} 的 ${item.reference.relation} 引用为 ${item.reference.status}`),
      ...duplicateDefinitions.map(item => `${item.declaration.record.source.path}：${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} ID 重复`),
    ];
    const sourceWarning = !available ? source.kind === 'pack'
      ? '该目录数据包来源已卸载。请重新载入该包，或切换到其他来源。'
      : '该目录草稿来源已不存在。请选择可用的目录来源。'
      : [projection?.sourceWarning, ...authoringDiagnostics].filter(Boolean).join('；') || undefined;
    return { source, sourceOptions, drafts,
      sourceRegistry: projection?.sourceRegistry, sourcePics: projection?.sourcePics, sourceWarning,
      authoringProjectIndex: this.authoringProjectIndex,
      sourceMod: pack?.modName ?? recovery?.packSource?.modName,
      runtimeScope: 'runtime', available };
  }
  private validation?:{copy:PackWorkingCopy;id:string;kind:'story'|'entry';version?:number;result:ReturnType<typeof validateStoryProjection>};
  private storyValidation(copy:PackWorkingCopy|undefined,id:string|undefined,kind:'story'|'entry'|undefined,fields:Record<string,unknown>|undefined,version:number|undefined){
    const old=this.validation;
    if(copy&&id&&kind&&old?.copy===copy&&old.id===id&&old.kind===kind&&old.version===version)return old.result;
    const result=validateStoryProjection(kind,fields);
    this.validation=copy&&id&&kind?{copy,id,kind,version,result}:undefined;
    return result;
  }

}

function validateStoryProjection(kind:'story'|'entry'|undefined,fields:Record<string,unknown>|undefined){
    const projection = kind === 'story' && fields
      ? projectStoryDefinition(fields, undefined, { allowEmptyButtonText: true }) : undefined;
    const workingNodes = Array.isArray(fields?.nodes) ? fields.nodes : [];
    const workingIssues = kind === 'story' ? [
      ...ordinaryClickButtonTextIssues(fields),
      ...(projection && !projection.ok ? projection.issues.map(issue => {
        const index = Number(issue.path.match(/^nodes\[(\d+)\]/)?.[1]);
        const node = Number.isInteger(index) ? workingNodes[index] as { id?: unknown } | undefined : undefined;
        return { ...issue, ...(typeof node?.id === 'string' ? { nodeId: node.id } : {}) };
      }) : []),
    ] : undefined;

 return {projection,workingNodes,workingIssues};
}
