import { validLegacyRevealTriggers } from '../../data-services/registry/world-reveal-validation';
import { validateAreaMapShapes } from '../../data-services/registry/area-map-validation';
import { AuthorJsonRewriteError, parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import { declarationAddress } from '../../data-services/authoring/definition-catalog';
import { workingResourceDefinitions, writeResourceDefinition } from '../../data-services/datapack/resource-definition-working';
import type { PackCatalogReadModel, PackCatalogRecord } from '../../arona-clicker/contracts/runtime/runtime';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import { traceWorkingDeclaration, workingDeclarationWitness, type WorkingDeclarationWitness, type PackWorkingCopies, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { spotFunctionalityKinds } from '../../data-services/contracts/world';
import { findClickYieldIssue } from '../../data-services/contracts/click-yield';
import { isPicRef,isDirectUrl,safePictureUrl } from '../../data-services/contracts/pic';
import { normalizeAffectorRule } from '../../engine/contracts/affector-normalize';
import { validateEffectList, validateResourceAmountList } from '../../data-services/authoring/content-policy-dsl';
import { validateAffectorBundle, validateWearableAffectorRule } from '../../engine/contracts/affector-validation';
import type { ItemDef } from '../../data-services/contracts/item';
import { changeWorkingDefinitions, workingDefinitionFiles, type WorkingDefinition, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { EntitySources } from './entity-sources';
import type { BrowseInstancePresentation, BrowseInstanceSeed, BrowsePackHint } from './browse-instance-manager';
import { browsePackHint,withBrowsePackHint } from './runtime-pack-source';
import type { WorkbenchToolState } from './editor-browse-instances';
import { editorPackSources } from './runtime-pack-source';
import type { AuthorLocalInput } from './author-local-input';
import type { AuthorFileView } from './author-view-contracts';

export const documentFields: Partial<Record<DatapackListField, string>> = {
  storyDirectories: 'title description initId parentId hierarchyString primary themeDesignId characterId coverPicId public acceptExternalEntries order',
  dropTables: 'entries guaranteed maxRolls condition',
  shops: 'name sections entries condition theme themeId',
  gachaPools: 'name currency costPerPull rates members featured pity dupRewards',
  passivePools: 'name children tags owner cooldownFrames condition',
  inits: 'name description themeId',
  areas: 'name description coverPicId themeId',
  spots: 'name description iconPicId themeId',
  areaMaps: 'name type atlasRoot background nodes edges collection openCondition',
  maps: 'name resumeVersion entryInfo fieldTrip',
  npcs: 'name avatar',
  characters: 'name displayName school rarity description',
  characterVariants: 'name proto isDefault avatar curve progression colorGroupId themeId',
  charaProfiles: 'activeName activeAvatar names avatars',
  cultivateCurves: 'maxLevel expTable starMax starCost levelBonusPerLevel',
  gears: 'name slot tiers description iconPicId',
  favoriteItems: 'name owner stages description',
  uniqueWeapons: 'name owner stars description',
  traits: 'name description effects learnCondition',
  enhancements: 'name price autoApply effects affectors iconPicId themeId',
  triggerDefs: 'on condition effects once',
  funcletDefs: 'description params calc',
  milestones: 'condition',
  milestoneListeners: 'milestoneId areaId then',
  achievements: 'title clue rewardDescription listenerId',
  pics: 'label src role tintable defaultFit alt preload focalPoint',
  resourceDefinitions: 'wallet label order detailLabel showWhen',
  tags: 'name parent description',
  colorGroups: 'name compositionType slots theme unlock',
  colorEquipments: 'name colorGroupId category whileEquipped unlock theme themeId',
  themeDesigns: 'name entityKey theme unlock',
  themes: 'theme baseThemeId colorId',
  views: 'name themeId colorId roles art slots',
  items: 'name description type rarity maxStack useEffects affectors iconPicId icon',
};

const picTextFields=['label','alt','role','defaultFit'] as const;
const pictureMetadataField=(table:DatapackListField,field:string)=>table==='pics'&&[...picTextFields,'preload','tintable','focalPoint'].some(key=>key===field);
const pictureMetadataText=(table:DatapackListField,field:string)=>table==='pics'&&picTextFields.some(key=>key===field);

export function inlineAffectorField(table: DatapackListField, field: string): boolean {
  return table==='items'&&['affectors','affectorBundles','pickupEffects','useEffects'].includes(field)||table==='enhancements'&&['affectors','affectorBundles','effects'].includes(field)||table==='colorEquipments'&&field==='whileEquipped';
}

export function optionalThemeField(table: DatapackListField, field: string): boolean {
  return field === 'themeId' && ['inits','areas','spots','enhancements','characterVariants','shops','colorEquipments'].includes(table);
}

export function visualReferenceTable(table: DatapackListField, field: string): 'themes' | 'pics' | 'colorGroups' | undefined {
  return optionalThemeField(table,field) ? 'themes' : optionalPictureField(table,field) ? 'pics' : table==='spots'&&field==='colorGroupId'?'colorGroups':undefined;
}

export function optionalPictureField(table:DatapackListField,field:string):boolean {
  return table==='areas'&&field==='coverPicId'||['spots','enhancements','gears','items'].includes(table)&&field==='iconPicId'
    ||table==='characterVariants'&&field==='avatar';
}

export interface EntityRow {
  record: string;
  packHint?: BrowsePackHint;
  source: string;
  table: DatapackListField;
  key: string;
  label: string;
  path?: string;
  revision?: number;
  value: Record<string, unknown>;
}

/** Display the selected author revision, not the current row's path when
 * viewing an unavailable historical version. No extra index lookup. */
export function entityDocumentSource(row: EntityRow, view?: AuthorFileView) {
  const declaration=view?.declaration;
  const mode=declaration?.mode;
  if(mode&&mode!=='current'){
    const source=declaration.source;
    return {source:source?`${source.label} · ${source.recordId}`:'该历史版本的来源不可用',
      version:(mode==='baseline'?'上一大版本':'上次可运行')+(source?.revision!==undefined?' · r'+source.revision:'')+' · 只读',
      path:source?.path};
  }
  return {source:row.source,version:(row.path?'工作文件':'当前版本')+(row.revision!==undefined?' · r'+row.revision:''),path:row.path};
}
// The runtime replaces RunningPackSource objects when the mounted package set changes.
// Keep one read snapshot per live source; mutable draft rows are always created separately.
const sourceRecords = new WeakMap<object, PackCatalogRecord>();

export function entityRows(ctrl: EntitySources, tables: DatapackListField[]) {
  const query = ctrl.packs;
  const index = ctrl.index();
  const rows: EntityRow[] = [];
  const known=new Map(editorPackSources(query).map(pack=>[pack.packRecordId,pack.contentDigest]));
  for (const pack of editorPackSources(query)) {
    const record = pack.packRecordId;
    let info = sourceRecords.get(pack);
    if (!info) {
      info = query.getPackRecord?.(record) ?? undefined;
      if (info) sourceRecords.set(pack, info);
    }
    const source = pack.name + ' · ' + pack.version + ' · ' + record;
    const packHint=browsePackHint(query,record)??{recordId:record,modName:pack.modName,version:pack.version,digest:known.get(record)};
    if (info?.editingMode === 'editing') {
      for (const { declaration: d, revision } of index?.declarationsForRecord(record) ?? []) {
        const table = d.record.table as DatapackListField;
        if (!tables.includes(table) || !d.key) continue;
        rows.push({record, packHint, revision, source, table, key: d.key, label: d.name || d.key, path: d.record.source.path,
          value: d.record.value as Record<string, unknown>});
      }
    } else if (info) for (const table of tables) {
      const values = info.datapack[table];
      if (!Array.isArray(values)) continue;
      for (const item of values) {
        const value = item as unknown as Record<string, unknown>;
        const key = String(value.id ?? value.resourceId);
        rows.push({record, packHint, source, table, key, value, label: String(value.displayName ?? value.name ?? value.title ?? value.label ?? key)});
      }
    }
  }
  return rows;
}

export interface EntityDocumentIdentity {
  readonly record: string;
  readonly table: DatapackListField;
  readonly key: string;
}

export interface NeoScalarInput {readonly kind:'text'|'long'|'number';readonly optional:boolean;}
interface EntityInput {
  readonly text: string;
  readonly path: string;
  readonly revision: number;
  readonly original: string;
  readonly witness: WorkingDeclarationWitness;
  readonly addressLost?: true;
  readonly neo?: NeoScalarInput;
}

export interface EntityDraft {
  readonly identity: EntityDocumentIdentity;
  readonly inputs: Map<string, EntityInput>;
  localInput?: AuthorLocalInput;
  message: string;
  editEpoch: number;
  selected?: string;
}

function seed(identity: EntityDocumentIdentity, title: string, status?: string, packHint?: BrowsePackHint): BrowseInstanceSeed<WorkbenchToolState> {
  const reuseKey = declarationAddress(identity.record, identity.table, identity.key);
  const draft: EntityDraft = { identity: { ...identity }, inputs: new Map(), message: '', editEpoch: 0 };
  return withBrowsePackHint({ providerKey: 'entity-document', kind: 'tool', reuseKey, resourceKey: reuseKey,
    state: { tool: draft }, presentation: { title, status } },packHint,identity.table,identity.key);
}

export function documentSeed(row: EntityDocumentIdentity & { readonly label: string; readonly source: string; readonly packHint?: BrowsePackHint }): BrowseInstanceSeed<WorkbenchToolState> {
  return seed({ record: row.record, table: row.table, key: row.key }, row.label, row.source,row.packHint);
}

export function duplicateEntitySeed(state: WorkbenchToolState, presentation?: BrowseInstancePresentation, packHint?:BrowsePackHint): BrowseInstanceSeed<WorkbenchToolState> {
  const draft = state.tool as EntityDraft;
  const duplicate = seed(draft.identity, presentation?.title ?? draft.identity.key, presentation?.status,packHint);
  return presentation ? { ...duplicate, presentation: { ...presentation } } : duplicate;
}

export function resolveEntityDocument(ctrl: EntitySources, identity: EntityDocumentIdentity): EntityRow | undefined {
  const { record, table, key } = identity;
  const query = ctrl.packs;
  const pack = editorPackSources(query).find(source => source.packRecordId === record);
  if (!pack) return;
  const info = query.getPackRecord?.(record);
  if (!info) return;
  const source = pack.name + ' · ' + pack.version + ' · ' + record;
  const packHint=browsePackHint(query,record);
  if (info.editingMode === 'editing') {
    const copy = ctrl.runtime?.workingCopies.get(record);
    if (!copy) return;
    // Prefer the published exact index. During a write, resolve the declaration in
    // the current immutable file instead of transiently unmounting the active form
    // or projecting a row indexed for the preceding revision.
    const result = ctrl.index()?.resolve({ recordId: record, table, key });
    if (result?.kind === 'ambiguous' && result.rows.some(row => row.revision === copy.revision)) return;
    if (result?.kind === 'unique' && result.row.revision === copy.revision) {
      const { declaration } = result.row;
      return { ...identity, packHint, source, revision: copy.revision, path: declaration.record.source.path,
        label: declaration.name || key, value: declaration.record.value as Record<string, unknown> };
    }
    try {
      const rows = locateWorkingEntity(copy, table, key);
      if (rows.length !== 1) return;
      const { path, value } = rows[0];
      return { ...identity, packHint, source, revision: copy.revision, path,
        label: String(value.displayName ?? value.name ?? value.title ?? value.label ?? key), value };
    } catch { return; }
  }
  const definitions = info.datapack[table];
  if (!Array.isArray(definitions)) return;
  const matches = definitions.filter(value => String('id' in value ? value.id : 'resourceId' in value ? value.resourceId : undefined) === key);
  if (matches.length !== 1) return;
  const value = matches[0] as unknown as Record<string, unknown>;
  return { ...identity, packHint, source, label: String(value.displayName ?? value.name ?? value.title ?? value.label ?? key), value };
}

/** Freeze the binding that actually supplied the rendered field, not a later project read. */
const mapMetadataFields=['name','description','collection','atlasRoot','background','openCondition','reveal','nodeGroups','firstEntryDiscovery'];
function mapMetadataField(table:DatapackListField,field:string):boolean {
  return table==='areaMaps'&&mapMetadataFields.includes(field);
}

/** Explicit optional section for the shared authored functionality editor. */
export const enhancementMetadataField=(table:DatapackListField,field:string)=>table==='enhancements'&&['tags','maxStacks','irreversible','attachment','revealTriggers'].includes(field);
export const enhancementPriceField=(table:DatapackListField,field:string)=>table==='enhancements'&&field==='price';
export const enhancementFunctionField=(table:DatapackListField,field:string)=>table==='enhancements'&&field==='addsFunctionalities';

export function setEntityInput(draft: EntityDraft, row: EntityRow, field: string, text: string, copy: PackWorkingCopy,neo?:NeoScalarInput): void {
  const { identity } = draft;
  if (identity.record !== row.record || identity.table !== row.table || identity.key !== row.key
    || copy.recordId !== row.record || copy.revision !== row.revision
    || !row.path || !neo&&!Object.prototype.hasOwnProperty.call(row.value, field)&&!optionalPictureField(row.table,field)&&!optionalThemeField(row.table,field)&&!pictureMetadataField(row.table,field)&&!inlineAffectorField(row.table,field)&&!mapMetadataField(row.table,field)&&!enhancementFunctionField(row.table,field)&&!enhancementPriceField(row.table,field)&&!enhancementMetadataField(row.table,field)) return;
  const existing = draft.inputs.get(field);
  if(existing&&Boolean(existing.neo)!==Boolean(neo))return;
  draft.editEpoch++;
  draft.inputs.set(field, existing ? { ...existing, text } : { text, path: row.path, revision: copy.revision,
    original: JSON.stringify(row.value[field]), witness: workingDeclarationWitness(copy),...(neo?{neo}:{}) });
}

export function entityInputMayRebase(identity: EntityDocumentIdentity, input: EntityInput, copy: PackWorkingCopy): boolean {
  if (input.addressLost || copy.recordId !== identity.record) return false;
  const continuation = traceWorkingDeclaration(copy, input.witness, { path: input.path, table: identity.table, key: identity.key });
  return continuation.status === 'continuous' && continuation.path === input.path;
}

export function entityInputConflict(row: EntityRow, input: EntityInput, field: string, copy: PackWorkingCopy): boolean {
  return !entityInputMayRebase(row, input, copy) || row.path !== input.path || !input.neo&&!Object.prototype.hasOwnProperty.call(row.value, field)&&!optionalPictureField(row.table,field)&&!optionalThemeField(row.table,field)&&!pictureMetadataField(row.table,field)&&!inlineAffectorField(row.table,field)&&!mapMetadataField(row.table,field)&&!enhancementFunctionField(row.table,field)&&!enhancementPriceField(row.table,field)&&!enhancementMetadataField(row.table,field)
    || JSON.stringify(row.value[field]) !== input.original;
}

export const itemTypes = ['consumable', 'material', 'key'] satisfies ItemDef['type'][];
export const itemRarities = ['common', 'rare', 'epic', 'legendary'] satisfies ItemDef['rarity'][];

function locateWorkingEntity(copy: PackWorkingCopy, table: DatapackListField, key: string) {
  if (table === 'resourceDefinitions') return workingResourceDefinitions(copy, key)
    .map(({path,row,i}) => ({path,value:row,pointer: `/resourceDefinitions/${i}`}));
  return workingDefinitionFiles(copy, [table]).flatMap(file => file.rows.filter(r => r.id === key)
    .map(row => ({ path: file.path, value: row.value as Record<string, unknown>, pointer: row.pointer })));
}

/** Preserve original field values while advancing a proved, exact declaration position. */
export function observeEntityInputs(draft: EntityDraft, copy: PackWorkingCopy): void {
  if (copy.recordId !== draft.identity.record || !draft.inputs.size) return;
  const witness = workingDeclarationWitness(copy);
  let uniquePath: string | undefined;
  try {
    const matches = locateWorkingEntity(copy, draft.identity.table, draft.identity.key);
    if (matches.length === 1) uniquePath = matches[0].path;
  } catch { /* A broken source cannot establish continuity for this existing input. */ }
  for (const [field, input] of draft.inputs) {
    if (input.addressLost || input.witness === witness) continue;
    const valid = uniquePath === input.path && entityInputMayRebase(draft.identity, input, copy);
    draft.inputs.set(field, valid ? { ...input, revision: copy.revision, witness } : { ...input, addressLost: true });
  }
}

export function saveEntity(copies: Pick<PackWorkingCopies, 'get' | 'writeFrom' | 'write'>, draft: EntityDraft) {
  const { record, table, key } = draft.identity;
  const copy = copies.get(record);
  if (!copy) throw new Error('来源不可写。');
  if (!draft.inputs.size) return copy;
  const matches = locateWorkingEntity(copy, table, key);
  if (matches.length !== 1) throw new Error('目标缺失、重复或已修改，请核对工作文件。原输入仍保留。');
  const match = matches[0];
  const { path } = match;
  const row: EntityRow = { ...draft.identity, source: record, path, revision: copy.revision, label: key, value: match.value };
  if (copy.fieldInputs?.some(input => input.path === path && input.table === table && input.id === key)) {
    throw new Error('工作文件已有待修正的输入，原输入仍保留。');
  }
  const value = { ...match.value } as WorkingDefinition;
  for (const [field, input] of draft.inputs) {
    if(input.neo)throw new Error('NEO 字段必须通过成员写入命令保存。原输入仍保留。');
    if (field === 'id' || field === 'resourceId' || !Object.prototype.hasOwnProperty.call(value, field)&&!optionalPictureField(table,field)&&!optionalThemeField(table,field)&&!pictureMetadataField(table,field)&&!inlineAffectorField(table,field)&&!mapMetadataField(table,field)&&!enhancementFunctionField(table,field)&&!enhancementPriceField(table,field)&&!enhancementMetadataField(table,field)) throw new Error('不可编辑该字段。');
    if (entityInputConflict(row, input, field, copy)) throw new Error(field + ' 已修改，请核对文件值后重试。原输入仍保留。');
    if(enhancementMetadataField(table,field)){
      if(!input.text.trim()){
        if(field==='attachment')throw new Error('强化必须声明挂载类型。');
        delete value[field];continue;
      }
      const next=parseAuthorJsonForRewrite(input.text,path);
      if(field==='revealTriggers'&&!validLegacyRevealTriggers(next))throw new Error('强化揭示规则无效。');
      if(field==='attachment'){
        if(!next||typeof next!=='object'||Array.isArray(next))throw new Error('强化挂载必须是对象。');
        const attachment=next as Record<string,unknown>;
        if(attachment.kind==='global'&&('areaId'in attachment||'spotId'in attachment)
          ||attachment.kind==='area'&&(typeof attachment.areaId!=='string'||!attachment.areaId.trim()||'spotId'in attachment)
          ||attachment.kind==='spot'&&(typeof attachment.spotId!=='string'||!attachment.spotId.trim()||'areaId'in attachment)
          ||!['global','area','spot'].includes(String(attachment.kind)))throw new Error('强化挂载类型与目标不匹配。');
      }
      if(field==='maxStacks'&&(typeof next!=='number'||!Number.isSafeInteger(next)||next<1))throw new Error('最大层数须为正整数。');
      if(field==='irreversible'&&typeof next!=='boolean')throw new Error('不可撤回设置须为布尔值。');
      if(field==='tags'&&(!Array.isArray(next)||next.some(tag=>!Array.isArray(tag)||!tag.length||tag.some((part:unknown)=>typeof part!=='string'||!part.trim()))))
        throw new Error('标签路径必须由非空文本组成。');
      value[field]=next;continue;
    }
    if(enhancementPriceField(table,field)){
      if(!input.text.trim()){delete value[field];continue;}
      const price=parseAuthorJsonForRewrite(input.text,path);
      const issue=validateResourceAmountList(price,'price');
      if(issue)throw new Error(issue.message);
      value[field]=price;
      continue;
    }
    if(enhancementFunctionField(table,field)){
      if(!input.text.trim()) { delete value[field]; continue; }
      const rows=parseAuthorJsonForRewrite(input.text,path);
      if(!Array.isArray(rows))throw new Error('追加功能必须是数组。');
      const ids=new Set<string>();
      for(const row of rows){
        if(!row||typeof row.id!=='string'||!row.id.trim()||ids.has(row.id)||!spotFunctionalityKinds.includes(row.kind))
          throw new Error('追加功能的 ID 与类型必须有效，同一强化内部不得重名。');
        ids.add(row.id);
      }
      const issue=findClickYieldIssue(rows,'enhancement');
      if(issue)throw new Error(issue.message);
      value[field]=rows;
      continue;
    }
    if(mapMetadataField(table,field)){
      if(field==='name'||field==='description'||field==='collection'){
        if(field!=='name'&&!input.text)delete value[field];
        else value[field]=input.text;
      }else if(input.text==='')delete value[field];
      else value[field]=parseAuthorJsonForRewrite(input.text,path);
      continue;
    }
    if(pictureMetadataField(table,field)){
      if(field==='focalPoint'){
        const text=input.text.trim();
        if(!text)delete value[field];
        else{
          const parts=text.split(',').map(v=>v.trim());
          if(parts.length!==2||parts.some(v=>!v||!Number.isFinite(Number(v))))throw new Error('画面焦点请输入两个数字，以逗号分隔。');
          value[field]={x:Number(parts[0]),y:Number(parts[1])};
        }
      }else if(pictureMetadataText(table,field)){
        const text=input.text.trim();
        if(field==='role'&&text&&!['avatar','icon','background','overlay','sticker','banner'].includes(text))throw new Error('请选择有效的图片用途。');
        if(field==='defaultFit'&&text&&!['contain','cover','natural'].includes(text))throw new Error('请选择有效的显示方式。');
        if(text)value[field]=text;else delete value[field];
      }else{
        if(input.text!=='true'&&input.text!=='false')throw new Error('请选择有效的图片设置。');
        value[field]=input.text==='true';
      }
      continue;
    }
    if(optionalThemeField(table,field)){
      const next=input.text.trim();
      if(next&&!/^[a-z0-9-]+:theme:[a-z0-9_-]+$/.test(next))throw new Error(field+': invalid Theme ID');
      if(next&&value.theme!==undefined)throw new Error('先移除内联主题再选择共享主题。');
      if(next)value[field]=next;else delete value[field];
      continue;
    }
    if(optionalPictureField(table,field)){
      const next=input.text.trim();
      if(next&&!isPicRef(next)&&!(field==='avatar'&&isDirectUrl(next)&&safePictureUrl(next)))throw new Error(field+': invalid Pic ID');
      if(next)value[field]=next;else delete value[field];
      continue;
    }
    if (inlineAffectorField(table,field)) {
      // This is an unsaved field input, not a corrupt source file. Keep the field and file identifiable.
      let bundles:unknown;
      try { bundles=parseAuthorJsonForRewrite(input.text,path); }
      catch(error){
        if(error instanceof AuthorJsonRewriteError && error.code==='syntax') throw new Error('['+path+'] '+field+' 不是完整的 JSON，请修正该字段后再保存。');
        throw error;
      }
      if (!Array.isArray(bundles)) throw new Error(field+': expected an array of inline effect groups');
      const isEffectList=['pickupEffects','useEffects','effects'].includes(field);
      if(isEffectList){const issue=validateEffectList(bundles,field);if(issue)throw Error(issue.message);}
      for (const bundle of bundles) {
        const validate=table==='colorEquipments'?validateWearableAffectorRule:validateAffectorBundle;
        if (!isEffectList) {
          if(field==='affectorBundles'&&(!bundle||!Array.isArray(bundle.affectors))||field==='affectors'&&bundle&&'affectors' in bundle)throw Error('效果组必须保存在组合字段。');
          validate(normalizeAffectorRule(bundle as never));
        }
      }
      value[field]=bundles;
      continue;
    }
    const old = value[field];
    try {
      const next = typeof old === 'string' ? input.text : parseAuthorJsonForRewrite(input.text, path);
      if (typeof old !== typeof next || Array.isArray(old) !== Array.isArray(next) || next === null && old !== null
        || typeof next === 'number' && !Number.isFinite(next)) throw new Error();
      value[field] = next;
    } catch (error) {
      if (error instanceof AuthorJsonRewriteError && error.code !== 'syntax') throw error;
      throw new Error(field + ' 的格式不正确，请修正后保存。');
    }
  }
  if (table === 'resourceDefinitions') {
    const next = writeResourceDefinition(copies, copy, value, { path, value: match.value });
    draft.inputs.clear();
    return next;
  }
  if (table === 'items') {
    if (draft.inputs.has('type') && !itemTypes.some(type => type === value.type)) {
      throw new Error('物品类型应为 consumable、material 或 key。');
    }
    if (draft.inputs.has('rarity') && !itemRarities.some(rarity => rarity === value.rarity)) {
      throw new Error('物品稀有度应为 common、rare、epic 或 legendary。');
    }
    if (draft.inputs.has('maxStack') && (!Number.isSafeInteger(value.maxStack) || Number(value.maxStack) < 1)) {
      throw new Error('物品最大堆叠应为正整数。');
    }
  }
  if (table === 'funcletDefs' && Array.isArray(value.params)
    && new Set(value.params.map(p => p?.name)).size !== value.params.length) throw new Error('函数参数重名。');
  if (table === 'cultivateCurves' && (!Number.isSafeInteger(value.maxLevel) || Number(value.maxLevel) < 1)) {
    throw new Error('等级上限应为正整数。');
  }
  if (table === 'charaProfiles') for (const [field, list] of [['activeAvatar','avatars'],['activeName','names']]) {
    const options = value[list];
    if (value[field] !== undefined && (!Array.isArray(options) || !options.some(x => x?.id === value[field]))) {
      throw new Error(field+' 在当前档案中不存在。');
    }
  }
  if (table === 'areaMaps') {validateEdges(value);if([...draft.inputs.keys()].some(key=>mapMetadataField(table,key)))validateAreaMapShapes([value],message=>{throw Error(message)});}
  const edits: WorkingDefinitionChange[] = [...draft.inputs].map(([field, input]) => {
    const picture=optionalPictureField(table,field)||optionalThemeField(table,field)||pictureMetadataText(table,field);
    const asText = picture||mapMetadataField(table,field)&&['name','description','collection'].includes(field)||typeof match.value[field] === 'string'&&!mapMetadataField(table,field)&&!enhancementFunctionField(table,field)&&!enhancementPriceField(table,field)&&!enhancementMetadataField(table,field);
    const unset=(picture||pictureMetadataField(table,field)||mapMetadataField(table,field)||enhancementFunctionField(table,field)||enhancementPriceField(table,field)||enhancementMetadataField(table,field))&&value[field]===undefined;
    return { kind: 'field', table, path, id: key, pointer: match.pointer, field,
      raw: unset?'':asText ? String(value[field]) : JSON.stringify(value[field]), asText, unset, expected: { original: input.original } };
  });
  const next = changeWorkingDefinitions(copies, record, copy.revision, edits, 'entity-values', copy);
  draft.inputs.clear();
  return next;
}

export function validateEdges(value: Record<string, unknown>) {
  if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) throw new Error('请提供节点和边。');
  const ids = new Set(value.nodes.map(node => node?.id));
  if (ids.size !== value.nodes.length || ids.has(undefined)) throw new Error('节点 ID 缺失或重复。');
  if (value.startNodeId !== undefined && !ids.has(value.startNodeId)) throw new Error('起点不存在。');
  value.edges.forEach((edge,i) => {
    if (!ids.has(edge?.fromNodeId) || !ids.has(edge?.toNodeId)) throw new Error('第 '+(i+1)+' 条边的端点不存在。');
  });
}
