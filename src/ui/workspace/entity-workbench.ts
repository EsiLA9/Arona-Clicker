import {AuthorLocalInput,bindAuthorLocalInput} from './author-local-input';
import {professionalLocalField} from './neo-professional-input';
import { createMapView, neoAreaMapColumns } from './neo-area-map';
import { hasNeoEntityPage,neoEntityColumns,saveNeoEntityPending } from './neo-entity-pages';
import { editorPackSources, authorPackAvailable, runtimePackAvailable } from './runtime-pack-source';
import { createNeoMapNodeEditor, projectMapNodeDraft } from './neo-map-node-edit';
import { groupPaletteForDisplay } from '../../engine/theme-next/palette-document';
import { bindEnhancementPage, enhancementAppearance, syncEnhancementControls } from './neo-enhancement-page';
import { enhancementDocumentColumns, enhancementDocumentMain, enhancementDocumentInfo, type EnhancementDocumentPage } from './neo-enhancement-document';
import type { SpotFunctionSelection } from '../runtime-editor/working-spot-functions';
import { renderAuthorSemanticReference } from './author-semantic-reference';
import { contentIdForDeclaration } from '../../data-services/authoring/content-id';
import { projectRecord } from '../../data-services/datapack/project-source';
import { authorConflictControls, bindAuthorConflictControls } from './author-save-conflicts';
import { declarationAddress } from '../../data-services/authoring/definition-catalog';
import { browsePackHint,currentBrowsePack,noteBrowseSource,rememberedBrowsePack } from './runtime-pack-source';
import type { EditorExplorerNode } from './editor-explorer-nodes';
import { singleTree } from './single-tree';
import { unfilteredExplorerState } from './editor-explorer-service';
import type { ExplorerPane } from './editor-explorer-column';
import { createWorkingDefinitionFile } from '../../data-services/datapack/working-definitions';
import { clearCreationFeedback, showCreationFeedback } from './definition-creation-feedback';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import type { EntityWorkbenchActions } from './entity-sources';
import type { UIContext } from '../runtime/context';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import { bindOverlayScrollbars,renderOverlayViewport } from '../interaction/overlay-scrollbar';
import { editorToolIcon, editorLayout } from './editor-workspace';
import type { WorkbenchExplorerRegistration, WorkbenchToolProvider } from './editor-workbench';
import { entityFields, entityRoute, entityRoutes, type EntitySection } from './entity-routes';
import { enhancementMetadataField,enhancementPriceField,enhancementFunctionField,inlineAffectorField,optionalPictureField,optionalThemeField,documentFields, documentSeed, entityInputConflict, entityInputMayRebase, entityRows, itemRarities, itemTypes, observeEntityInputs, resolveEntityDocument, saveEntity, setEntityInput, type EntityDraft, type EntityRow } from './entity-document';
import { openPackWorkingFile } from './pack-working-files';
import { bindPicturePreview,renderPicturePreview,renderPicFields,renderPictureFacts } from './pic-preview';
import { replaceWorkingPicture } from '../../data-services/datapack/working-picture';
import { openPicIdentityDialog } from './pic-identity';
import { picturePreviewOf,mountPicGallery,renderPicImportForm,bindPicImport } from './pic-gallery';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { changeWorkingMember } from '../../data-services/datapack/working-members';
import {authorThemeValidationContext} from './neo-theme-fields';
import { authoringEffectFields, bindUnifiedAffectorEditor, renderUnifiedAffectorEditor } from './unified-affector-editor';
import { AuthorViewSave, authorViewSaveLabel, type AuthorViewSaveObserver, type AuthorViewSavePort, type AuthorViewSaveResult, type AuthorViewSaveState } from './author-view-save';

function splitRows(text: string): string[] {
  try { return JSON.parse(text).map((item: unknown) => JSON.stringify(item,null,2)); }
  catch { return []; } // Invalid input is restored in the complete field editor.
}

type Host = () => EntityWorkbenchActions;
type Open = (seed: ReturnType<typeof documentSeed>) => boolean;
const icons = {economy:'apply', characters:'mode', rules:'check', presentation:'edit'} as const;

export function entityPane(ctrl: EntityWorkbenchActions, ctx: UIContext, section: EntitySection, open: Open) {
  const e = ctx.escapeHtml;
  const state = unfilteredExplorerState(ctrl.explorer(section));
  const channel = 'entities-' + section;
  const category = state.reveal ? '' : state.filters.category ?? '';
  const fields = entityFields.filter(x => x.section === section && documentFields[x.table as DatapackListField]);
  const rows = entityRows(ctrl, fields.map(f => f.table as DatapackListField));
  const packages = new Map(rows.map(r => [r.record,r.source]));
  const picturePackages=new Set(rows.filter(row=>row.table==='pics').map(row=>row.record));
  const packs = editorPackSources(ctrl.packs);
  const writable = packs.filter(p => authorPackAvailable(ctrl.packs,p.packRecordId) && ctrl.runtime?.workingCopies.get(p.packRecordId)?.entityFileMod);
  const create = section === 'presentation' && writable.length ? renderPicImportForm(ctx,writable)+`<details><summary>新建共享主题</summary>
    <label>目标包<select data-theme-pack>${writable.map(p=>`<option value="${e(p.packRecordId)}">${e(p.name)} · ${e(p.packRecordId)}</option>`).join('')}</select></label>
    <label>ID 后缀<input data-theme-key data-creation-field="id" required></label>
    <small>创建独立空主题；随后可在主题文件编辑实际内容。</small><p role="alert" data-theme-create-error hidden></p>
    <button class="mini-action" data-theme-create>创建主题</button></details>` : section === 'economy' && writable.length ? `<details><summary>新建物品</summary>
    <label>目标包<select data-item-pack>${writable.map(p => `<option value="${e(p.packRecordId)}">${e(p.name)} · ${e(p.packRecordId)}</option>`).join('')}</select></label>
    <label>ID 后缀<input data-item-key data-creation-field="id" required></label><label>名称<input data-item-name data-creation-field="name" required></label><label>说明<textarea data-item-description data-creation-field="description" required></textarea></label>
    <small>默认：普通材料，最大堆叠 99；可在创建后修改。</small><p role="alert" data-item-create-error hidden></p>
    <button class="mini-action" data-item-create>创建物品</button></details>` : '';
  const addressOf = (r: typeof rows[number]) => declarationAddress(r.record, r.table, r.key);
  const positions: EditorExplorerNode[] = [];
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(addressOf(row), (counts.get(addressOf(row)) ?? 0) + 1);
  const seen = new Set<string>();
  const prototypes = new Map<string, string | null>();
  for (const row of rows) if (row.table === 'characters') {
    const key = JSON.stringify([row.record, row.key]);
    prototypes.set(key, prototypes.has(key) ? null : addressOf(row));
  }
  const owners = new Map<string, string>();
  for (const row of rows) if (row.table === 'characterVariants') {
    const parent = prototypes.get(JSON.stringify([row.record, row.value.proto]));
    if (parent) owners.set(addressOf(row), parent);
  }
  const context = new Set(owners.values());
  const groups = new Map<string, EditorExplorerNode[]>();
  for (const row of rows) {
    const address = addressOf(row);
    if (seen.has(address)) continue;
    seen.add(address);
    const duplicate = counts.get(address)! > 1;
    const owner = owners.get(address);
    const ancestor = category === 'characterVariants' && context.has(address);
    if (category && row.table !== category && !ancestor) continue;
    const table = owner && !category ? 'characters' : row.table;
    const label = entityRoute(row.table)?.label ?? row.table;
    const bucket = groups.get(table) ?? [];
    groups.set(table, bucket);
    bucket.push({
      placementKey: address, folder:context.has(address) ? {} : undefined, parentKey: owner ?? (category ? undefined : 'group:' + table),
      label: row.label + (row.value.isDefault ? ' · 默认' : ''),
      selectDisabledReason:duplicate ? '同包内声明重复，请先处理冲突。' : undefined,
      searchableText: [row.label, row.key, row.source, label,...(row.table==='pics'?[String(row.value.role??''),row.value.tintable?'随主题换色':'原色']:[])],
      filterValues: {record:row.record},
      presentation: {entityAddress:address,picturePreview:picturePreviewOf(ctrl,row), tooltip:[row.label,row.key,row.table==='pics'?row.source.split(' · ').slice(0,2).join(' · '):row.source].join(' · '),
        auxiliaryLabel: duplicate ? '重复' : row.table==='pics'?(picturePackages.size>1?row.source.split(' · ').slice(0,2).join(' · '):undefined):packages.size > 1 ? row.record : undefined},
      select: () => {
        if (!ctrl.files.openDeclaration(row.record,row.table,row.key)) {
          ctrl.files.toast('目标不可用或重复，请刷新来源。','error');
        }
      },
    });
  }
  for (const {table,label} of fields) {
    const items = groups.get(table);
    if (!items) continue;
    if (!category) positions.push({placementKey:'group:'+table, folder:{},
      label:table === 'characterVariants' ? '待归属变体' : label, searchableText:[label],
      presentation:{auxiliaryLabel:String(items.filter(item => item.parentKey === 'group:'+table).length)}});
    positions.push(...items);
  }
  const pane: ExplorerPane = { key:channel, title:entityRoutes[section].label, scrollKey:channel, listKey:channel,
    search:{channel}, controls: !category || category === 'items' || category === 'themes' || category === 'pics' ? create : '',
    filters: packages.size > 1 ? {id:channel, facets:[{key:'record',label:'来源',presentation:'select',
      options:[{value:'',label:'全部包'},...Array.from(packages,([value,label])=>({value,label}))]}]} : undefined,
    tree:{positions, options:{
      revealPlacementKey:state.reveal?.resourceKey, selectedPlacementKey:state.selectedPlacementKey,
      expandedOverrides:state.expandedOverrides, searchExpandedOverrides:state.searchExpandedOverrides,
      domainVisible:node => category !== 'characterVariants' || !context.has(node.placementKey),
      defaultExpanded:node => category === 'characterVariants' || node.placementKey === 'group:'+fields[0]?.table,
    }, emptyMessage:ctrl.loadingSources ? '正在读取工作文件…' : '当前装载范围暂无内容。',noMatchMessage:'无匹配结果，请调整条件。'},
    mount(root: HTMLElement, controls: {signal: AbortSignal; setFilter(k:string,v:string):void}) {
      if(section==='presentation'){mountPicGallery(root,ctrl,controls.signal);bindPicImport(root,ctrl,open,controls.signal);}
      root.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        if (event.target.closest('[data-theme-create]')) {
          const record=root.querySelector<HTMLSelectElement>('[data-theme-pack]')!.value;
          const copies=ctrl.runtime?.workingCopies, copy=copies?.get(record), query=ctrl.packs;
          if(!copies||!copy?.entityFileMod||!authorPackAvailable(query,record))return;
          const key=copy.entityFileMod+':theme:'+root.querySelector<HTMLInputElement>('[data-theme-key]')!.value.trim();
          const form=event.target.closest('[data-theme-create]')!.closest('details')!;
          const notice=form.querySelector<HTMLElement>('[data-theme-create-error]')!;
          clearCreationFeedback(form,notice);
          try {
            const next=createWorkingDefinitionFile(copies,copy,'themes',{id:key,theme:{}});
            open(documentSeed({record,source:record,key,label:key,table:'themes',packHint:browsePackHint(query,record)}));
            void copies.flush(next).catch(error=>ctrl.files.toast(e(String(error)),'error'));
          } catch(error) {showCreationFeedback(form,notice,error);}
          return;
        }
        if (event.target.closest('[data-item-create]')) {
          const record = root.querySelector<HTMLSelectElement>('[data-item-pack]')!.value;
          const copies = ctrl.runtime?.workingCopies;
          const copy = copies?.get(record);
          const query = ctrl.packs;
          if (!copies || !copy?.entityFileMod || !authorPackAvailable(query,record)) return;
          const key = copy.entityFileMod + ':item:' + root.querySelector<HTMLInputElement>('[data-item-key]')!.value.trim();
          const name = root.querySelector<HTMLInputElement>('[data-item-name]')!.value.trim();
          const form = event.target.closest('[data-item-create]')!.closest('details')!;
          const notice = form.querySelector<HTMLElement>('[data-item-create-error]')!;
          const description = form.querySelector<HTMLTextAreaElement>('[data-item-description]')!.value.trim();
          clearCreationFeedback(form, notice);
          const value = {id:key,name,description,type:'material',rarity:'common',maxStack:99,useEffects:[]};
          try {
            const next = createWorkingDefinitionFile(copies,copy,'items',value);
            open(documentSeed({record,source:record,key,label:name,table:'items',packHint:browsePackHint(query,record)}));
            void copies.flush(next).catch(error => ctrl.files.toast(e(String(error)),'error'));
          } catch (error) { showCreationFeedback(form, notice, error); }
          return;
        }
      }, {signal: controls.signal});
    }};
  return {pane, choices:fields.map(f=>({value:f.table,label:f.label}))};
}

export function entityExplorers(host: Host, open: Open): WorkbenchExplorerRegistration[] {
  return (Object.keys(icons) as (keyof typeof icons)[]).filter(id =>
    entityFields.some(f => f.section === id && documentFields[f.table as DatapackListField])).map(id => ({
      id, name:entityRoutes[id].label, icon: editorToolIcon(icons[id]),
      provider: ctx => ({pending:{},describe: () => singleTree(id, host().explorer(id), entityPane(host(),ctx,id,open))}),
    }));
}

function renderEntityFields(ctx: UIContext, row: Pick<EntityRow, 'table' | 'value' | 'record'>, editable: boolean, inputs?: EntityDraft['inputs']): string {
  const e = ctx.escapeHtml;
  const order = documentFields[row.table]?.split(' ') ?? [];
  const fields = [...new Set([...order,...Object.keys(row.value)])].filter(f => Object.prototype.hasOwnProperty.call(row.value,f)||editable&&(optionalPictureField(row.table,f)||optionalThemeField(row.table,f)||inlineAffectorField(row.table,f)));
  return fields.filter(field => !authoringEffectFields(row.table).includes(field)).map(field => {
    const value = row.value[field];
    const text = inputs?.get(field)?.text ?? (typeof value === 'string' ? value : JSON.stringify(value,null,2)??'');
    const locked = !editable || field === 'id' || field === 'resourceId';
    const choices = row.table === 'items' ? field === 'type' ? itemTypes : field === 'rarity' ? itemRarities : undefined : undefined;
    if (optionalThemeField(row.table,field)) {
      const index=ctx.authoringProjectIndex;
      const candidates=[...new Set(index?.candidates('themes').map(candidate=>candidate.declaration.key).filter((key):key is string=>!!key)??[])].filter(key=>index?.resolveReference(row.record,['themes'],key).kind==='unique');
      const options=[...new Set([...candidates,...(text?[text]:[])])];
      return `<label class="editor-author-property">共享主题声明 <select data-entity-field="themeId"${locked?' disabled':''}><option value="">未引用</option>${options.map(key=>`<option value="${e(key)}"${key===text?' selected':''}>${e(key)}</option>`).join('')}</select></label>`;
    }
    if (choices) return `<label class="editor-author-property">${e(field)}
      <select data-entity-field="${e(field)}"${locked ? ' disabled' : ''}>
        ${choices.some(choice => choice === text) ? '' : `<option selected disabled>${e(text)}（原值）</option>`}
        ${choices.map(choice => `<option value="${choice}"${choice === text ? ' selected' : ''}>${choice}</option>`).join('')}
      </select></label>`;
    if (row.table === 'items' && field === 'maxStack') return `<label class="editor-author-property">${e(field)}
      <input data-entity-field="maxStack" inputmode="numeric" value="${e(text)}"${locked ? ' readonly' : ''}></label>`;
    if (Array.isArray(value) && value.length) {
      const lines: string[] = inputs?.has(field) ? splitRows(text) : value.map(v => JSON.stringify(v,null,2));
      if (lines.length) return `<details open data-entity-array><summary>${e(field)} · ${lines.length}</summary>${lines.map((line,i) => {
        const section = field === 'entries' && row.table === 'shops' && Array.isArray(row.value.sections)
          ? row.value.sections.find(s => s.id === value[i]?.sectionId)?.name ?? '未归组' : '';
        return `<label class="editor-author-property">${i+1} ${e(section)}
          <textarea rows="${line.includes('\n') ? 5 : 1}" data-entity-field="${e(field)}" data-entity-index="${i}"${locked?' readonly':''}>${e(line)}</textarea></label>`;
      }).join('')}</details>`;
    }
    return `<label class="editor-author-property">${e(field)}
      <textarea data-entity-field="${e(field)}" rows="${typeof value === 'object' ? 6 : 1}"${locked?' readonly':''}>${e(text)}</textarea></label>`;
  }).join('') + renderUnifiedAffectorEditor(ctx,row.table,row.value,editable,inputs);
}

export function entityTool(host: Host): WorkbenchToolProvider {
  const savedViews = new WeakMap<EntityDraft, { writes: AuthorViewSavePort; save: AuthorViewSave; accepted?: PackWorkingCopy }>();
  const view = (draft: EntityDraft, writes: AuthorViewSavePort) => {
    let entry = savedViews.get(draft);
    if (!entry || entry.writes !== writes) {
      entry?.save.dispose();
      entry = { writes, save: new AuthorViewSave(writes) };
      savedViews.set(draft, entry);
    }
    return entry;
  };
  type Writes = NonNullable<EntityWorkbenchActions['runtime']>['workingCopies'];
  const fenced = (copy: PackWorkingCopy): AuthorViewSaveResult => ({ kind:'fenced', copy,
    retryable:false, message:'这页的输入或作者来源已变化；仍保留现在的编辑，请重新发起保存。' });
  const submit = (draft: EntityDraft, writes: Writes, observer: AuthorViewSaveObserver,
    expectedEpoch = draft.editEpoch): Promise<AuthorViewSaveResult> => {
    const entry = view(draft, writes);
    const current = writes.get(draft.identity.record);
    if (!current) throw new Error('作者来源不可用，输入仍保留。');
    const applies = () => observer.current() && draft.editEpoch === expectedEpoch;
    if (!applies()) return Promise.resolve(fenced(current));
    if(draft.localInput?.pending)throw new Error('请先确认或放弃未完成的局部编辑。');
    if(draft.inputs.size&&!authorPackAvailable(host().packs,draft.identity.record))throw new Error('原包已不在正式采用范围，未提交输入仍保留。');
    const copy = draft.inputs.size ? ([...draft.inputs.values()].some(input=>input.neo)?saveNeoEntityPending(host(),draft):saveEntity(writes, draft)) : entry.accepted;
    if (!copy) throw new Error('当前标签没有需要保存的编辑。');
    entry.accepted = copy;
    const handle = { ...observer, current: applies };
    const kind = entry.save.state(copy).kind;
    const pending = kind === 'failed' || kind === 'checking' ? entry.save.retry(copy, handle) : entry.save.save(copy, handle);
    return pending.then(result => applies() ? result : fenced(copy));
  };
  const enhancementFunctionSelection = new WeakMap<EntityDraft,SpotFunctionSelection>();
  const enhancementPage = new WeakMap<EntityDraft,EnhancementDocumentPage>();
  const mapViews = new WeakMap<EntityDraft,ReturnType<typeof createMapView>>();
  const readOnlyPreview = new WeakMap<EntityDraft, { readonly value: object; readonly field: string }>();
  return { id:'entity-document', documentOnly:true, name:'实体', icon:editorToolIcon('edit'),
    supportsNeo:state=>['areaMaps','pics','enhancements','items','colorEquipments'].includes((state.tool as EntityDraft).identity.table)||hasNeoEntityPage((state.tool as EntityDraft).identity.table),
    locate(instance) {
      const { record, table, key } = (instance.state as {tool: EntityDraft}).tool.identity;
      const type = entityRoute(table)?.section;
      return type && { type, resourceKey: declarationAddress(record,table,key) };
    },
    describeRecord(instance) {
      const { record, table, key } = (instance.state as { tool: EntityDraft }).tool.identity;
      return [record, table, key,instance.packHint?.modName??'',instance.packHint?.version??'',instance.packHint?.digest??''];
    },
    restoreRecord([record, table, key, mod, version,digest]) {
      if (!record || !key || !Object.prototype.hasOwnProperty.call(documentFields, table)) return;
      const ctrl=host();
      const current=currentBrowsePack(ctrl.packs,record,mod);
      const row = resolveEntityDocument(ctrl, { record:current?.recordId??record, table: table as EntityDraft['identity']['table'], key });
      if(!row)return;
      return noteBrowseSource(documentSeed(row),rememberedBrowsePack(ctrl.packs,record,mod,version,digest));
    },
    create() { throw new Error('请从浏览树选择实体。'); },
    fileVersions(_ctx, state) {
      const ctrl = host();
      const runtime = ctrl.runtime;
      const draft = state.tool as EntityDraft;
      const row = resolveEntityDocument(ctrl, draft.identity);
      const copy = row && runtime?.workingCopies.get(row.record);
      if (!runtime || !row?.path || !copy || row.revision !== copy.revision) return;
      const revision = ctrl.packs.getRunningPackRevision?.();
      const same = () => ctrl.runtime === runtime && runtimePackAvailable(ctrl.packs,row.record,revision)
        && authorPackAvailable(ctrl.packs,row.record)
        && runtime.workingCopies.get(row.record) === copy;
      const contentId = contentIdForDeclaration(editorPackSources(ctrl.packs).find(p=>p.packRecordId===row.record)?.modName ?? copy.entityFileMod,
        { table: row.table, key: row.key, value: row.value });
      if (!contentId) return;
      return { runtime, copy, path: row.path, isCurrent: same, contentId, contentValue: row.value,
        historyBlocked: () => draft.localInput?.composing ? '请先完成当前输入法组字。' : undefined,
        declarationRestoreBlocked: () => draft.inputs.size || draft.localInput?.pending ? '请先保存或处理此标签尚未提交的实体字段。' : undefined,
        onChanged: next => {
          view(draft, runtime.workingCopies).accepted = next;
          ctrl.updateDocument(state);
        } };
    },
    hasPendingInput: (state,recordId) => {const draft=state.tool as EntityDraft;return (!recordId||recordId===draft.identity.record)&&(draft.inputs.size>0||!!draft.localInput?.pending);},
    hasComposingInput: state => !!(state.tool as EntityDraft).localInput?.composing,
    closePlan: state => {
      const draft = state.tool as EntityDraft;
      const writes = host().runtime?.workingCopies;
      if (!writes) return;
      const entry = view(draft, writes);
      const localInput = draft.inputs.size > 0 || !!draft.localInput?.pending;
      if (!localInput && (!entry.accepted || ['saved', 'fenced', 'superseded'].includes(entry.save.state(entry.accepted).kind))) return;
      const epoch = draft.editEpoch;
      return { localInput, save: observer => submit(draft, writes, observer, epoch), cancelWait: () => entry.save.invalidate() };
    },
    dispose: state => {
      const draft = state.tool as EntityDraft;
      savedViews.get(draft)?.save.dispose();
      savedViews.delete(draft);
      enhancementPage.delete(draft);
      enhancementFunctionSelection.delete(draft);
      mapViews.delete(draft);
    },
    observeWorkingSource: (state, source) => observeEntityInputs(state.tool as EntityDraft, source),
    project(ctx,state,_slots,fileView) {
      const ctrl = host();
      const draft = state.tool as EntityDraft;
      const { identity } = draft;
      const e = ctx.escapeHtml;
      const query = ctrl.packs;
      const copies = ctrl.runtime?.workingCopies;
      const declaration = fileView?.declaration;
      const readOnly = declaration !== undefined && declaration.mode !== 'current';
      const owner = !readOnly && copies ? view(draft, copies) : undefined;
      const current = readOnly ? undefined : resolveEntityDocument(ctrl, identity);
      const sameDeclaration = declaration?.key.type === identity.table && declaration.key.id === identity.key;
      const value = sameDeclaration ? projectRecord(declaration.value) : undefined;
      const row: EntityRow | undefined = readOnly
        ? declaration.unavailable || !value || !declaration.source || declaration.source.recordId !== identity.record ? undefined : {
          ...identity, path: declaration.source.path, source: declaration.source.label,
          label: String(value.displayName ?? value.name ?? value.title ?? value.label ?? identity.key), value,
        }
        // Current working revision already carries its exact accepted declaration. The
        // version control's cached current projection can lag a just-accepted write.
        : current && value && identity.table!=='areaMaps'&&identity.table!=='enhancements'&&identity.table!=='pics'&&!(editorLayout.state.neo&&hasNeoEntityPage(identity.table)) ? { ...current, value } : current;
      const observe = (signal: AbortSignal) => {
        if (!copies || signal.aborted) return;
        let queued = false;
        const unbind = copies.subscribe(identity.record, () => {
          if (queued || signal.aborted) return;
          queued = true;
          queueMicrotask(() => {
            queued = false;
            if (!signal.aborted) ctrl.updateDocument(state);
          });
        });
        signal.addEventListener('abort', unbind, { once: true });
        const unbindSave = copies.subscribePersistence(identity.record, persisted => {
          if (!signal.aborted && owner?.accepted === persisted && !draft.inputs.size) ctrl.updateDocument(state);
        });
        signal.addEventListener('abort', unbindSave, { once: true });
      };
      if (!row) return {
        columns: [createEditorWorkspaceColumn(ctx, { slot: 'center', key: 'entity-center', hostId: 'entity-center',
          bindingKey: JSON.stringify([identity.record, identity.table, identity.key, 'unavailable']),
          workspaceOwner: 'editor-workbench', themeScope: 'center.editor', title: identity.key,
          content: '<p role="status">' + e(readOnly ? declaration.unavailable?.message ?? '无法读取这条实体声明的所选版本。'
            : '当前声明尚未就绪、已不存在或存在多解。未提交输入仍保留。') + '</p>'
            + (readOnly ? [] : [...draft.inputs]).map(([field, input]) => '<p>' + e(field) + '</p><pre>' + e(input.text) + '</pre>').join(''),
          bind(_root, signal) { observe(signal); } })],
        canDuplicate: false, status: '声明不可用',
      };
      if (editorLayout.state.neo && row.table === 'areaMaps') {
        const memory=mapViews.get(draft)??createMapView();
        mapViews.set(draft,memory);
        const copy=copies?.get(identity.record);
        const active=ctrl.captureView();
        const revision=query.getRunningPackRevision?.();
        const canWrite=()=>!readOnly&&!!copy&&row.revision===copy.revision&&!!row.path&&active()
          &&(fileView?.canWrite()??true)&&runtimePackAvailable(query,identity.record,revision)
          &&authorPackAvailable(query,identity.record);
        const changed=()=>ctrl.updateDocument(state);
        // Projection can run before the prepared navigation has become active.
        // Retain an exact current-source editor, then check live authorization at each interaction.
        const editor=copy&&copies&&!readOnly&&row.revision===copy.revision&&row.path&&authorPackAvailable(query,identity.record)?createNeoMapNodeEditor(ctrl,row,draft,copy,canWrite,changed,async()=>{
          const epoch=draft.editEpoch;
          const current=()=>active()&&(fileView?.canWrite()??true)&&draft.editEpoch===epoch;
          try{
            const result=await submit(draft,copies,{current},epoch);
            if(current())draft.message=['failed','conflict','checking'].includes(result.kind)?authorViewSaveLabel(result):'';
          }catch(error){if(current())draft.message=String(error);throw error;}
          finally{if(current())changed();}
        },()=>!!draft.inputs.size||!!owner?.accepted&&['failed','checking'].includes(owner.save.state(owner.accepted).kind)):undefined;
        const projected=editor&&draft.inputs.size?{...row,value:projectMapNodeDraft(row,draft) as unknown as Record<string,unknown>}:row;
        return {columns:neoAreaMapColumns(ctx,ctrl,projected,fileView,observe,memory,editor),canDuplicate:true,status:row.source};
      }
      const revision=query.getRunningPackRevision?.();
      const available = () => runtimePackAvailable(query,identity.record,revision) && !!resolveEntityDocument(ctrl, identity);
      const writable = () => !readOnly && (fileView?.canWrite() ?? true) && available()
        && !!resolveEntityDocument(ctrl, identity)?.path && authorPackAvailable(query,identity.record);
      const editable = writable();
      const copy = readOnly ? undefined : copies?.get(identity.record);
      const attempt = owner?.accepted && owner.save.state(owner.accepted);
      const saveTitle = attempt?.kind === 'failed' ? '重试保存' : attempt?.kind === 'checking' ? '核查保存结果' : '保存到工作文件';
      const displayStatus = !draft.inputs.size && attempt && attempt.kind !== 'fenced'
        ? authorViewSaveLabel(attempt) : draft.message;
      if(editorLayout.state.neo&&hasNeoEntityPage(row.table)){
        const active=ctrl.captureView();
        const ownerCurrent=()=>!readOnly&&ctrl.canWriteDocument(state)&&runtimePackAvailable(query,identity.record,revision)
          &&authorPackAvailable(query,identity.record)&&!!resolveEntityDocument(ctrl,identity)?.path;
        const current=()=>ownerCurrent()&&!!copies&&!!copy&&copies.get(identity.record)===copy;
        const refresh=()=>{if(active()||ownerCurrent())ctrl.updateDocument(state);};
        const report=(error:unknown)=>{if(!active()&&!ownerCurrent())return;draft.message=String(error);refresh();};
        const columns=neoEntityColumns(ctx,{ctrl,row,draft,view:fileView,editable,
          canWrite:current,observe,refresh,status:displayStatus,
          accept(next){if(owner)owner.accepted=next;draft.message='';},
          save(){if(!current()||!owner||!copy||!copies)return;const epoch=draft.editEpoch;
            void submit(draft,copies,{current:()=>ownerCurrent()&&draft.editEpoch===epoch,publish:()=>refresh()},epoch).catch(report);},
          commitEffects(fields){if(!current()||!copy||!copies)return '当前来源已变化。';
            if(draft.inputs.size)return '请先处理尚未提交的输入。';
            try{for(const [field,raw] of Object.entries(fields))setEntityInput(draft,row,field,raw,copy);
              const epoch=draft.editEpoch;void submit(draft,copies,{current:()=>ownerCurrent()&&draft.editEpoch===epoch,publish:()=>refresh()},epoch).catch(report);refresh();
            }catch(error){return String(error);}}
        });
        // The document, not the individual field renderer, owns persistence
        // conflict review. Reuse the existing file-level review for both the
        // generic and specialized NEO pages, pinned to this source/instance.
        const conflict=!readOnly&&editable&&copies&&copy&&copies.authorSaveState(identity.record)==='conflict';
        const reviewed=conflict?columns.map(column=>column.slot!=='center'?column:({
          ...column,bindingKey:JSON.stringify([column.bindingKey,'author-file-conflict']),
          footer:(column.footer??'')+'<details class="neo-document-actions" data-neo-author-conflict><summary>处理保存冲突</summary>'+authorConflictControls+'</details>',
          bind(root:HTMLElement,signal:AbortSignal){
            const release=column.bind?.(root,signal);
            bindAuthorConflictControls(root,copies,identity.record,signal,()=>current()&&!draft.inputs.size&&!draft.localInput?.pending);
            return release;
          },
        })):columns;
        return {columns:reviewed,canDuplicate:true,status:row.source};
      }
      const conflicts = copy ? [...draft.inputs].filter(([field, input]) => entityInputConflict(row, input, field, copy)) : [];
      const canRetain = copy && conflicts.some(([field, input]) => entityInputMayRebase(identity, input, copy) && row.path === input.path
        && (Object.prototype.hasOwnProperty.call(row.value, field)||inlineAffectorField(row.table,field)||enhancementFunctionField(row.table,field)||enhancementPriceField(row.table,field)||enhancementMetadataField(row.table,field)));
      const conflictMarkup = conflicts.length ? '<div role="alert" data-entity-conflict><p>这些字段的文件值已变化，未提交输入仍在编辑区：</p><ul>'
        + conflicts.map(([field, input]) => '<li>' + e(field) + '：<code>' + e(JSON.stringify(row.value[field]) ?? '字段不存在') + '</code>'
          + (copy && !entityInputMayRebase(identity, input, copy) ? '（声明连续性不能证实；请复制所需内容后从当前声明重新输入）' : '') + '</li>').join('')
        + '</ul>' + (canRetain ? '<button class="mini-action" data-entity-retain>保留可重试的输入并采用当前文件基线</button>' : '')
        + '<button class="mini-action" data-entity-discard>放弃冲突输入</button></div>' : '';
      const picture = row.table === 'pics';
      const reason=readOnly?'正在查阅历史版本。切回当前编辑后可修改。'
        :!authorPackAvailable(query,identity.record)?'此数据包只读，可创建编辑副本进行修改。':'当前作者文件尚未就绪。';
      const neoEnhancement = editorLayout.state.neo && row.table === 'enhancements';
      const functionSelection=enhancementFunctionSelection.get(draft);
      const mainPage=enhancementPage.get(draft)??'basic';
      const form = picture ? renderPicFields(ctx,row,editable,readOnly?undefined:draft.inputs,reason)
        : neoEnhancement ? enhancementDocumentMain(ctx,row,draft,editable,fileView,mainPage,functionSelection,ctrl)
        : renderEntityFields(ctx, row, editable, readOnly ? undefined : draft.inputs);
      const picMarkup = picture?renderPicturePreview(ctx,row,editorLayout.viewChoice('pic.center.background'),editable,reason):'';
      const persistenceConflict = !readOnly && copies?.authorSaveState(identity.record) === 'conflict';
      // NEO Enhancement resolves its relation occurrences once through AuthorFileView.
      // Do not also build the discarded Classic relation list and hard-coded jumps.
      const index = neoEnhancement || readOnly ? undefined : ctrl.index();
      const resolved = index?.resolve({recordId: row.record, table: row.table, key: row.key});
      const indexedDeclaration = resolved?.kind === 'unique' ? resolved.row.declaration : undefined;
      const links = indexedDeclaration && index?.references(indexedDeclaration);
      const related = links ? [...links.incoming.map(r => '引用方 · ' + (r.source.key ?? r.source.source.path)),
        ...links.outgoing.map(r => r.relation + ' · ' + r.value + ' · ' + r.status)] : [];
      const targets: [string,DatapackListField][] = neoEnhancement?[]:[
        ['listenerId','milestoneListeners'],['milestoneId','milestones'],['areaId','areas'],
        ['curve','cultivateCurves'],['proto','characters'],['colorGroupId','colorGroups'],
        ['characterId','characters'],['initId','inits'],
        ['avatar','pics'],
      ];
      const jumps = targets.flatMap(([field,table]) => typeof row.value[field] === 'string'
        ? [{table,key:String(row.value[field])}] : []);
      const group = neoEnhancement?undefined:row.table !== 'colorEquipments' ? row.value : readOnly ? undefined
        : entityRows(ctrl,['colorGroups']).find(r => r.record === row.record && r.key === row.value.colorGroupId)?.value;
      const slots = groupPaletteForDisplay(group).map(item => [item.role,item.color]);
      const tokens = !neoEnhancement && row.value.theme && typeof row.value.theme === 'object' ? Object.entries(row.value.theme) : [];
      const palette = [...slots,...tokens].map(([name,color]) =>
        typeof color === 'string' && /^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(color)
          ? `<p><span style="background-color:${color};display:inline-block;width:2em;height:1em"></span> ${e(String(name))} · ${e(color)}</p>` : '').join('');
      if (!neoEnhancement && Array.isArray(row.value.entries)) for (const entry of row.value.entries) {
        const item = entry?.itemId ?? entry?.offer?.itemId;
        if (typeof item === 'string') jumps.push({table:'items',key:item});
      }
      if (!neoEnhancement && Array.isArray(row.value.avatars)) for (const avatar of row.value.avatars) {
        if (typeof avatar?.pic === 'string') jumps.push({table:'pics',key:avatar.pic});
      }
      const relatedTargets = jumps.map(({table,key},i) => {
        const label = e(entityRoute(table)?.label ?? table) + ' · ' + e(key);
        if (readOnly || fileView?.semanticReference) return '<p>' + renderAuthorSemanticReference(ctx, fileView, [table], key) + '</p>';
        return '<button class="mini-action" data-entity-jump="' + i + '">' + label + '</button>';
      }).join('');
      const historicalSelection = readOnlyPreview.get(draft);
      const selected = readOnly ? historicalSelection?.value === row.value ? historicalSelection.field : undefined : draft.selected;
      const picUses=picture&&links ? [...new Map(links.incoming.filter(r=>r.source.key).map(r=>[JSON.stringify([r.source.table,r.source.key]),r])).values()].map(r=>{
        const key=r.source.key!,table=r.source.table as DatapackListField;
        const name=r.sourceDeclaration?.name??key;
        const display=entityRoute(table)?.label??'内容';
        const i=jumps.push({table,key})-1;
        const action=fileView?.semanticReference?renderAuthorSemanticReference(ctx,fileView,[table],key,true)
          :readOnly?e(name):'<button class="mini-action" data-entity-jump="'+i+'">'+e(name)+'</button>';
        return '<div class="neo-pic-use"><small>'+e(display)+'</small>'+action+'</div>';
      }).join(''):'';
      const usage=picUses?'<div class="neo-pic-uses">'+picUses+'</div>'
        :'<p class="editor-author-hint">'+(links?'目前没有直接 ID 引用。默认图形会由游戏按类别选用。':'当前来源的引用情况尚未建立索引。')+'</p>';
      const enhancementDetails=neoEnhancement?enhancementDocumentInfo(ctx,row,fileView):undefined;
      const details = enhancementDetails??(picture?renderPictureFacts(ctx,row,readOnly,usage):`<p>${e(row.source)}</p><code>${e(row.path ?? '普通包 · 只读')}</code>
        <p>${e(row.key)}</p>${palette}<h4>前往关联内容</h4>${relatedTargets}
        <h4>已索引引用</h4>${readOnly ? '<p>这里只显示该版本明确写出的引用。</p>' : related.map(text => '<p>'+e(text)+'</p>').join('')}
        <pre data-entity-preview>${e(selected ?? '')}</pre>`);
      const enhancementActions=neoEnhancement&&writable()?'<section class="neo-document-actions neo-enhancement-document-actions"><span role="status" data-entity-status>'+e(displayStatus)+'</span>'
        +'<button type="button" class="mini-action" data-entity-save'+(persistenceConflict?' disabled':'')+'>'+saveTitle+'</button>'
        +'<button type="button" class="mini-action" data-entity-file>打开源文件</button>'
        +'<button type="button" class="mini-action" data-enhancement-local-discard'+(draft.localInput?.pending?'':' hidden')+'>放弃未提交输入</button></section>':undefined;
      const columns = (['center','right'] as const).map(slot => createEditorWorkspaceColumn(ctx,{
        slot, key:'entity-'+slot, hostId:'entity-'+slot, // A NEO Enhancement introduces different owned controls, so a layout switch must rebind both columns.
        bindingKey:JSON.stringify([row.record,row.table,row.key,row.revision,row.path,slot,fileView?.generation,
          row.table==='enhancements'?neoEnhancement:undefined,neoEnhancement&&slot==='center'?[mainPage,functionSelection]:undefined]),
        workspaceOwner:'editor-workbench',themeScope:slot+'.editor',className:'story-editor-properties'+(picture||['enhancements','items','colorEquipments'].includes(row.table)?' neo-controls':''),
        title:slot === 'center' ? (neoEnhancement?'强化编辑':picture?'素材预览':(entityRoute(row.table)?.label ?? row.table) + ' · ' + row.label) : neoEnhancement?'强化身份与关系':picture?'图片与引用':'来源与详情',
        footer:slot==='center'?enhancementActions:undefined,
        content:slot === 'right' ? details : `${writable()&&!neoEnhancement?(picture?'<div class="editor-author-actions neo-pic-actions">':'')+'<button class="mini-action" data-entity-save'
          + (persistenceConflict ? ' disabled' : '') + '>'+saveTitle+'</button><button class="mini-action" data-entity-file>打开源文件</button>'+(picture?'</div>':''):''}
          ${!neoEnhancement?'<p role="status" data-entity-status>'+e(picture?(readOnly?'':displayStatus):readOnly?row.source:available()?displayStatus:'来源已停用，保留原内容。')+'</p>':''}
          ${persistenceConflict ? '<details><summary>处理保存冲突</summary>'+authorConflictControls+'</details>' : ''}
          ${conflictMarkup}${picMarkup}${form}`,
        bind(root, signal) {
          let restoreProfessional:(()=>void)|undefined;
          if(neoEnhancement&&slot==='center'){
            const mounted=ctrl.captureView();
            const current=()=>!signal.aborted&&root.isConnected&&mounted()&&writable()&&!!copy&&copies?.get(identity.record)===copy;
            const report=(message:string)=>{
              if(signal.aborted||!mounted())return;
              draft.message=message;
              const scope=root.closest('[data-editor-workspace]')??root;
              for(const node of scope.querySelectorAll<HTMLElement>('[data-enhancement-status],[data-entity-status]'))node.textContent=message;
            };
            const local=draft.localInput??=new AuthorLocalInput();
            const witness=JSON.stringify([row.record,row.table,row.key,row.path,copy&&copies?.workingStamp(copy),row.revision]);
            const updateLocal=(blocked=false)=>{const button=root.querySelector<HTMLElement>('[data-enhancement-local-discard]');if(button)button.hidden=!local.pending;report(blocked?'请先确认或放弃另一项编辑。':local.pending?'存在未确认的局部输入。':'');};
            if(editable&&mainPage==='appearance')restoreProfessional=bindAuthorLocalInput(root,signal,local,witness,professionalLocalField,current,updateLocal,()=>!draft.inputs.size);
            root.addEventListener('click',event=>{if(event.target instanceof Element&&event.target.closest('[data-enhancement-local-discard]')&&current()&&!local.composing){local.discard();ctrl.updateDocument(state);}}, {signal});
            const commitMember=(field:string,value:unknown,localGroup?:string):string|undefined=>{
              if(!current()||!copy||!copies||!owner||!row.path)return '当前强化文件来源已变化，请重新打开。';
              if(draft.inputs.size||!local.permits(localGroup,witness))return '请先处理已有的未提交字段输入。';
              if(!['theme','themeId','presentation'].includes(field))return '当前表现字段不可修改。';
              try{
                const index=ctrl.index();
                const context=authorThemeValidationContext(index,row.record);
                const member=value===undefined?{kind:'clear',field}:{kind:'set',field,value};
                const next=changeWorkingMember(copies,copy,{table:'enhancements',path:row.path,id:row.key},member as never,context);
                if(localGroup)local.accept(localGroup);owner.accepted=next;draft.message='';ctrl.updateDocument(state);
              }catch(error){const message=error instanceof Error?error.message:String(error);report(message);return message;}
            };
            if(mainPage==='appearance')enhancementAppearance(ctx,row,editable,fileView,ctrl,(field,value,root,group)=>commitMember(field,value,group)).bind(root,signal);
            bindEnhancementPage(root,signal,ctx,ctrl,row,functionSelection,{
              current,
              commitMember,
              select(selection){
                if(signal.aborted||!mounted())return;
                if(selection)enhancementFunctionSelection.set(draft,selection);
                else enhancementFunctionSelection.delete(draft);
                enhancementPage.set(draft,'behavior');
                ctrl.updateDocument(state);
              },
              report,
              commit(field,raw){
                if(!current()||!copy||!copies)return '当前强化或作者来源已变化，请重新打开。';
                if(local.pending)return '请先确认或放弃未完成的局部编辑。';
                if(draft.inputs.size&&!(draft.inputs.size===1&&draft.inputs.has(field)))return '请先保存或处理其他字段输入。';
                const old=row.value[field];
                if(typeof old==='string'&&old===raw||JSON.stringify(old)===raw||old===undefined&&!raw){
                  if(draft.inputs.delete(field)){draft.editEpoch++;draft.message='';ctrl.updateDocument(state);}
                  return;
                }
                try{
                  setEntityInput(draft,row,field,raw,copy);
                  if(!draft.inputs.has(field))return '当前字段不可编辑。';
                  const nextEpoch=draft.editEpoch;
                  const applies=()=>!signal.aborted&&mounted()&&(fileView?.canWrite()??true)&&draft.editEpoch===nextEpoch;
                  void submit(draft,copies,{current:applies,publish:receipt=>report(authorViewSaveLabel(receipt))},nextEpoch)
                    .catch(error=>{if(applies())report(String(error));});
                  // The accepted copy may invalidate the old center observer before
                  // its queued update runs. Project the accepted document after the
                  // interaction returns; updateDocument still verifies the active instance.
                  if(!draft.inputs.size)queueMicrotask(()=>{if(!signal.aborted)ctrl.updateDocument(state);});
                }catch(error){return String(error);}
              }});
          }
          if (slot === 'right') {
            if (neoEnhancement) return; // Workbench owns exact reference navigation. This pane never binds a writer.
            if (readOnly || fileView?.semanticReference) return; // The workbench owns logical reference navigation.
            root.addEventListener('click', event => {
              if (!(event.target instanceof Element) || !available()) return;
              const target = jumps[Number(event.target.closest<HTMLElement>('[data-entity-jump]')?.dataset.entityJump)];
              if (!target) return;
              const matches = entityRows(ctrl,[target.table]).filter(r => r.key === target.key);
              if (matches.length !== 1) return ctrl.files.toast('来源缺失或有歧义。','error');
              ctrl.files.openDeclaration(matches[0].record, target.table, target.key, matches[0].path, true);
            },{signal});
            return;
          }
          // An Enhancement's property and effect editors share this mounted document owner.
          // Do not capture a new active view in a delayed callback from a previous mount.
          const enhancement = row.table === 'enhancements';
          const mountedView = enhancement ? ctrl.captureView() : undefined;
          const writableHere = () => writable() && (!enhancement || !signal.aborted && root.isConnected && !!mountedView?.());
          const exactFieldSource = () => writableHere() && (!enhancement || !!copy && copies?.get(identity.record) === copy);
          const previewBinding=picture?bindPicturePreview(ctx,root,signal,ctrl,row,declaration?.mode??'current',declaration?.source,draft):undefined;
          if (!readOnly) observe(signal);
          const preview = (input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
            if (signal.aborted || !readOnly && !(fileView?.canWrite() ?? true)) return;
            const field = input.dataset.entityField + '\n' + input.value;
            if (readOnly) readOnlyPreview.set(draft, { value: row.value, field });
            else draft.selected = field;
            const right = root.closest('[data-editor-workspace]')?.querySelector('[data-entity-preview]');
            if (right) right.textContent = field;
          };
          root.addEventListener('focusin', event => {
            const input = event.target;
            if ((input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement || input instanceof HTMLSelectElement)
              && input.dataset.entityField) preview(input);
          },{signal});
          if (readOnly) return previewBinding;
          if (persistenceConflict && copies) bindAuthorConflictControls(root, copies, identity.record, signal, writableHere);
          const status = (message:string) => {
            draft.message = message;
            const element = root.querySelector<HTMLElement>('[data-entity-status]');
            if (!signal.aborted && element?.isConnected) element.textContent = message;
            else ctrl.updateDocument(state);
          };
          const showSaveState = (receipt: AuthorViewSaveState) => {
            status(authorViewSaveLabel(receipt));
            const button = root.querySelector<HTMLButtonElement>('[data-entity-save]');
            if (!signal.aborted && button?.isConnected) button.textContent = receipt.kind === 'failed' ? '重试保存'
              : receipt.kind === 'checking' ? '核查保存结果' : '保存到工作文件';
          };
          if(picture){
            let selecting=false;
            root.addEventListener('click',event=>{
              const button=event.target instanceof Element?event.target.closest('[data-pic-replace]'):null;
              const file=root.querySelector<HTMLInputElement>('[data-pic-file]');
              if(!button||!writable()||selecting||!file)return;
              if(draft.inputs.size)return status('请先保存当前图片属性，再选择替换文件。');
              file.click();
            },{signal});
            root.addEventListener('change',async event=>{
              const file=event.target;
              if(!(file instanceof HTMLInputElement)||!file.matches('[data-pic-file]'))return;
              const button=root.querySelector<HTMLButtonElement>('[data-pic-replace]');
              const selected=file.files?.[0];file.value='';
              const runtime=ctrl.runtime,writes=runtime?.workingCopies;
              const active=ctrl.captureView();
              if(!selected||!writes||!copy||!owner||selecting||draft.inputs.size||!writable())return;
              if(writes.get(row.record)!==copy)return status('工作稿已变化，请重新选择图片。');
              const stillCurrent=()=>!signal.aborted&&active()&&writable()&&!draft.inputs.size;
              selecting=true;if(button)button.disabled=true;
              status('正在读取图片…');
              try{
                const next=await replaceWorkingPicture(writes,copy,row.key,selected,stillCurrent);
                // The same workbench save receipt handles this exact accepted revision.
                owner.accepted=next;
                draft.message='正在保存替换后的图片…';
                const current=()=>active()&&!draft.inputs.size&&writes.get(row.record)===next;
                if(current()){
                  const pending=owner.save.save(next,{current,publish:showSaveState});
                  ctrl.updateDocument(state);
                  await pending;
                }else await writes.flush(next);
              }catch(error){if(stillCurrent())status(error instanceof Error?error.message:String(error));}
              finally{selecting=false;if(!signal.aborted&&button)button.disabled=!writable();}
            },{signal});
          }
          const pendingCopy = owner?.accepted;
          if (owner && pendingCopy && !draft.inputs.size) {
            const epoch = draft.editEpoch;
            const active = ctrl.captureView();
            const detach = owner.save.watchPending(pendingCopy, {
              current: () => !signal.aborted && active() && (fileView?.canWrite() ?? true) && draft.editEpoch === epoch && !draft.inputs.size,
              publish: showSaveState,
            });
            if (detach) signal.addEventListener('abort', detach, { once: true });
          }
          let affectorBinding:AbortController|undefined;
          const bindEffects=()=>{
            affectorBinding?.abort();
            if(signal.aborted)return;
            affectorBinding=new AbortController();
            bindUnifiedAffectorEditor(root,ctx,affectorBinding.signal,() => editable && exactFieldSource(),ctrl.effectEditorModal,row.record,fields=>{
            if(!copies||!copy||!exactFieldSource()||copies.get(identity.record)!==copy)return '工作稿已变化，请重新打开。';
            if(neoEnhancement&&(draft.inputs.size||draft.localInput?.pending))return '请先完成现有属性输入。';
            const previous=new Map(draft.inputs),epoch=draft.editEpoch;
            try{
              for(const [field,text] of Object.entries(fields))setEntityInput(draft,row,field,text,copy);
              const active=ctrl.captureView(),nextEpoch=draft.editEpoch;
              void submit(draft,copies,{current:()=>active()&&(!enhancement||(fileView?.canWrite()??true)&&!!mountedView?.())&&draft.editEpoch===nextEpoch,publish:showSaveState},nextEpoch)
                .catch(error=>{if(active())status(String(error));});
              return undefined;
            }catch(error){
              draft.inputs.clear();for(const [field,input] of previous)draft.inputs.set(field,input);draft.editEpoch=epoch;
              return String(error);
            }
          },()=>ctrl.index());
          };
          bindEffects();
          signal.addEventListener('abort',()=>affectorBinding?.abort(),{once:true});
          root.addEventListener('input',event => {
            const input = event.target;
            if (!(input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement || input instanceof HTMLSelectElement)
              || !input.dataset.entityField || !editable || !(fileView?.canWrite() ?? true)
              || enhancement && !exactFieldSource() || input.disabled || 'readOnly' in input && input.readOnly) return;
            preview(input);
            const array = input.closest('[data-entity-array]');
            const text = array ? '[' + Array.from(array.querySelectorAll('textarea'), node => node.value).join(',') + ']' : input.value;
            // The baseline belongs to the value this control actually displayed;
            // a newer accepted read must not silently rebase unfinished input.
            if (!copy) return;
            setEntityInput(draft, row, input.dataset.entityField, text, copy);
            status('尚未提交 · 当前标签的输入');
          },{signal});
          root.addEventListener('click',async event => {
            const runtime = ctrl.runtime;
            const command=event.target instanceof Element?event.target.closest<HTMLElement>('[data-entity-save],[data-entity-file],[data-entity-retain],[data-entity-discard],[data-pic-rename]'):null;
            if(!command||!runtime)return; // Preview, field selection and browsing are not author writes.
            if(enhancement && !writableHere())return; // A hidden or superseded mount is no longer an editor.
            if(!writable())return status('此声明目前不能修改，请检查编辑包和当前版本。');
            const latest=resolveEntityDocument(ctrl,identity);
            if(!latest?.path)return status('找不到当前声明文件，请重新选择该实体。');
            if(command.matches('[data-pic-rename]')){
              if(!picture||!copy||!owner)return;
              if(draft.inputs.size)return status('请先保存当前图片属性，再更改 ID。');
              const active=ctrl.captureView();
              return openPicIdentityDialog(ctx,ctrl,latest,copy,command,()=>active()&&!draft.inputs.size&&writable(),next=>{owner.accepted=next;});
            }
            if (command.matches('[data-entity-file]')) return openPackWorkingFile(ctrl.files,runtime,identity.record,latest.path,writable);
            const retain = command.matches('[data-entity-retain]');
            const discard = command.matches('[data-entity-discard]');
            if (retain || discard) {
              const currentCopy = runtime.workingCopies.get(identity.record);
              if (!currentCopy) return status('当前工作副本已关闭，未修改内容。');
              draft.editEpoch++;
              for (const [field, input] of draft.inputs) {
                if (!entityInputConflict(latest, input, field, currentCopy)) continue;
                if (retain && (!entityInputMayRebase(identity, input, currentCopy) || input.path !== latest.path || !Object.prototype.hasOwnProperty.call(latest.value, field)&&!inlineAffectorField(latest.table,field)&&!enhancementFunctionField(latest.table,field)&&!enhancementPriceField(latest.table,field)&&!enhancementMetadataField(latest.table,field))) continue;
                draft.inputs.delete(field);
                if (retain) setEntityInput(draft, latest, field, input.text, currentCopy);
              }
              ctrl.updateDocument(state);
              return;
            }
            if (!command.matches('[data-entity-save]') || copies?.authorSaveState(identity.record) === 'conflict') return;
            const editEpoch = draft.editEpoch;
            const activeView = ctrl.captureView();
            const owned = () => activeView() && (fileView?.canWrite() ?? true) && draft.editEpoch === editEpoch;
            const current = () => owned() && !draft.inputs.size;
            try {
              // The first read in submit happens while local input is still present. Receipt observers
              // additionally require that no later input is waiting, even across a column rebind.
              await submit(draft, runtime.workingCopies, { current:owned, publish: state => {
                if (!current()) return;
                showSaveState(state);
              } }, editEpoch);
            } catch (error) {
              if (owned()) status(String(error));
            }
          },{signal});
          return {afterContentUpdate(){previewBinding?.afterContentUpdate?.();if(neoEnhancement)syncEnhancementControls(root);restoreProfessional?.();bindEffects();},dispose(){affectorBinding?.abort();previewBinding?.dispose?.();}};
        },
      }));
      // The same floating viewport as other NEO inspectors; local preview
      // updates keep its scroll position and owner lifecycle.
      const pictureColumns=picture?columns.map(column=>({...column,scroll:'content' as const,
        content:renderOverlayViewport('neo-pic-scroll','data-scroll-owner="content-region" data-scroll-key="pic-'+column.slot+'"','<div data-overlay-scrollbar-content>'+column.content+'</div>'),
        bind(root:HTMLElement,signal:AbortSignal){
          const original=column.bind?.(root,signal),bars=bindOverlayScrollbars(root,true);
          return {afterContentUpdate(){if(original&&typeof original!=='function')original.afterContentUpdate?.();bars.rebind();},
            dispose(){bars.dispose();if(typeof original==='function')original();else original?.dispose();}};
        }})):columns;
      const result=neoEnhancement?enhancementDocumentColumns(ctx,columns,mainPage,page=>{
        enhancementPage.set(draft,page);enhancementFunctionSelection.delete(draft);ctrl.updateDocument(state);
      }):pictureColumns;
      return {columns:result, canDuplicate:true,status:row.source};
    },
  };
}
