import type { ContentQuery, ContentRow } from '../authoring/content-query';
import type { SpotDef } from '../contracts/world';
import type { PaymentOptionDef } from '../contracts/cost';
import { parseEntityId } from '../../engine/core/entity-id';
import { checkCurrentDefinitionField } from '../authoring/schema/read';
import { declarationThemeScopeIssues } from '../validation/theme-scopes';
import { normalizeProjectPath } from './source-snapshot';
import { assertAuthorJsonRewrite, AuthorJsonRewriteError, parseAuthorJsonForRewrite } from '../authoring/json-source';
import { serializeArchiveJson } from '../archive/archive-writer';
import { parseFragmentValue, type DatapackListField } from './fragment-parser';
import { workingScope, workingDeclaredFiles, editableWorkingFile, workingFileText, workingJsonRewriteText } from './working-source';
import { type PackWorkingCopies, type WorkingDeclarationEffect } from './working-copy';
import { type PackWorkingCopy, type WorkingFieldInput, type WorkingAssetCreate } from './working-copy-contract';
import { entityFileDirectory, entityFilePath, validateEntityFile } from './entity-file-layout';

export type WorkingDefinition = Record<string, unknown> & { id: string };

const creationKinds = { inits:'init', areas:'area', spots:'spot', items:'item', themes:'theme' } as const;

export class WorkingDefinitionCreationError extends Error {
  constructor(readonly kind: 'shape' | 'identity' | 'duplicate' | 'path', readonly field: string, detail: string) {
    super(`${field}：${detail}`);
  }
}

/** Creation validates the real authored shape, not an incomplete pack's references. */
export function validateWorkingDefinitionCreation(copy: PackWorkingCopy, table: DatapackListField, value: WorkingDefinition): void {
  const issue = checkCurrentDefinitionField(table, [value])[0];
  if (issue) throw new WorkingDefinitionCreationError('shape', issue.pointer.split('/').slice(3).join('.') || table, issue.message);
  const scopeIssue=declarationThemeScopeIssues(table,value)[0];
  if(scopeIssue)throw new WorkingDefinitionCreationError('shape',scopeIssue.path.split('/').join('.'),scopeIssue.code);
  const mod = copy.entityFileMod ?? workingScope(copy)?.modName;
  const identity = parseEntityId(value.id);
  const kind = creationKinds[table as keyof typeof creationKinds];
  if (!identity || identity.mod !== mod || kind && identity.type !== kind) {
    throw new WorkingDefinitionCreationError('identity','id','ID 格式、类型或所属包不正确。');
  }
  if (kind && kind !== 'theme') {
    for (const field of ['name','description'] as const) {
      if (typeof value[field] !== 'string' || !value[field].trim()) {
        throw new WorkingDefinitionCreationError('shape',field,field === 'name' ? '请填写显示名称。' : '请填写说明。');
      }
    }
    for (const [field, type] of (kind === 'area' ? [['initId','init']] : kind === 'spot' ? [['areaId','area']] : [])) {
      if (typeof value[field] !== 'string' || parseEntityId(value[field])?.type !== type) {
        throw new WorkingDefinitionCreationError('shape',field,`请提供格式正确的 ${type} ID；可以先引用尚未创建的声明。`);
      }
    }
  }
  if (workingDefinitionFiles(copy, [table]).some(file => file.rows.some(row => row.id === value.id))) {
    throw new WorkingDefinitionCreationError('duplicate','id',`定义 ID 已存在：${value.id}`);
  }
}

function workingCreationPath(copy: PackWorkingCopy, table: DatapackListField, value: WorkingDefinition): string {
  if (!copy.entityFileMod) throw new WorkingDefinitionCreationError('identity','id','新文件须有明确的所属包。');
  validateWorkingDefinitionCreation(copy, table, value);
  const path = normalizeProjectPath(entityFilePath(table, value.id, copy.entityFileMod));
  if (copy.baseline.some(file => file.path.toLowerCase() === path.toLowerCase())) {
    throw new WorkingDefinitionCreationError('path','id',`目标文件路径已占用：${path}`);
  }
  return path;
}

export function createWorkingDefinitionFile(copies: Pick<PackWorkingCopies, 'get' | 'write' | 'writeFrom'>, copy: PackWorkingCopy, table: DatapackListField,
  value: WorkingDefinition): PackWorkingCopy {
  const path = workingCreationPath(copy, table, value);
  return copies.writeFrom(copy, [{ path, text: serializeArchiveJson({ [table]: [value] }), create: true }]);
}

export interface DevicePresetInput {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly areaId: string;
  readonly resourceId: string;
  readonly priceResourceId: string;
  readonly purchasePrice: number;
  readonly amountPerLevel: number;
  readonly maxLevel: number;
  readonly upgradePrice: number;
}

export interface DevicePresetPreview {
  readonly paths: readonly string[];
  readonly change: string;
}

type DeviceReads = Pick<PackWorkingCopies, 'get' | 'workingStamp'>;
const devicePlans = new WeakMap<DevicePresetPreview, { copy: PackWorkingCopy; input: string; references: string }>();
const fingerprint = (input: DevicePresetInput) => JSON.stringify([input.id,input.name,input.description,input.areaId,input.resourceId,
  input.priceResourceId,input.purchasePrice,input.amountPerLevel,input.maxLevel,input.upgradePrice]);

function deviceReferences(copies: DeviceReads, copy: PackWorkingCopy, query: ContentQuery, input: DevicePresetInput): string {
  const stamp = copies.workingStamp(copy);
  if (copies.get(copy.recordId) !== copy || !stamp || query.closed || query.scope.kind !== 'working'
    || !query.scope.workVector.some(row => row.recordId === stamp.recordId && row.recordEpoch === stamp.recordEpoch
      && row.sessionId === stamp.sessionId && row.revision === stamp.revision)) throw new Error('工作修订已变化，请重新预览设备。');
  const dependencies = query.dependencies();
  if (dependencies.status !== 'ok' || !dependencies.value.some(row=>row.recordId===copy.recordId && row.selected)) {
    throw new Error('目标包不在当前编辑范围，请重新选择。');
  }
  const rows: ContentRow[] = [];
  const read = (field: 'areaId' | 'resourceId' | 'priceResourceId', table: 'areas' | 'resourceDefinitions') => {
    const answer = query.effective({table,key:input[field]});
    if (answer.status !== 'ok' || answer.value.status !== 'one' || answer.value.row.source.kind === 'unproven') {
      throw new WorkingDefinitionCreationError('shape',field,`当前工作修订无法唯一核对 ${input[field] || '空值'}，请重新选择。`);
    }
    rows.push(answer.value.row);
  };
  read('areaId','areas');
  read('resourceId','resourceDefinitions');
  if (input.purchasePrice || input.maxLevel > 1 && input.upgradePrice) read('priceResourceId','resourceDefinitions');
  return JSON.stringify(rows.map(row=>[row.recordId,row.recordEpoch,row.key,row.source]));
}

/** Read the same proven effective declarations that preset confirmation will bind. */
export function devicePresetResourceOptions(query: ContentQuery): readonly { id:string; label:string }[] {
  if (query.scope.kind !== 'working') throw new Error('请从当前工作文件读取设备资源。');
  const options: Array<{ id:string; label:string }> = [];
  let cursor: string | undefined;
  do {
    const page = query.list({view:'effective',table:'resourceDefinitions'}, {limit:200,cursor});
    if (page.status !== 'ok') throw new Error(page.reason);
    for (const row of page.value.rows) {
      if (!row.key || row.source.kind === 'unproven') continue;
      const effective = query.effective({table:'resourceDefinitions',key:row.key});
      if (effective.status !== 'ok') throw new Error(effective.reason);
      if (effective.value.status === 'one') options.push({id:row.key,label:row.name});
    }
    cursor = page.value.next;
  } while (cursor);
  return options;
}

function ordinaryDevice(input: DevicePresetInput): SpotDef & WorkingDefinition {
  const within = (field: 'purchasePrice' | 'upgradePrice' | 'amountPerLevel', minimum: number) => {
    if (!Number.isSafeInteger(input[field]) || input[field] < minimum) {
      throw new WorkingDefinitionCreationError('shape',field,minimum ? '请填写正整数。' : '请填写非负整数。');
    }
  };
  within('purchasePrice',0);
  within('upgradePrice',0);
  within('amountPerLevel',1);
  if (!Number.isSafeInteger(input.maxLevel) || input.maxLevel < 1 || input.maxLevel > 20
    || !Number.isSafeInteger(input.maxLevel * input.amountPerLevel)) {
    throw new WorkingDefinitionCreationError('shape','maxLevel','请选择 1–20 级，且最高等级产量不能超过安全整数。');
  }
  const payment = (id: string, amount: number): PaymentOptionDef => ({
    id, costs: amount === 0 ? [] : [{type:'resource',resourceId:input.priceResourceId,amount:{type:'const',value:amount}}],
  });
  return {
    id:input.id, name:input.name, description:input.description, areaId:input.areaId, tags:[],
    purchaseOptions:[payment('purchase',input.purchasePrice)], maxLevel:input.maxLevel,
    functionalities:[{id:'production',kind:'linearYield',resource:input.resourceId,amountPerLevel:input.amountPerLevel,
      productionLane:'product',startLevel:0}],
    levelUpgrades:Array.from({length:input.maxLevel-1},(_,index)=>({
      level:index+2,paymentOptions:[payment('upgrade',input.upgradePrice)],effects:[],
    })),
  };
}

/** Capture a one-shot ordinary Spot proposal; neither preview nor cancellation writes bytes. */
export function previewDevicePreset(copies: DeviceReads, copy: PackWorkingCopy, query: ContentQuery, input: DevicePresetInput): DevicePresetPreview {
  const spot = ordinaryDevice(input);
  const path = workingCreationPath(copy,'spots',spot);
  const references = deviceReferences(copies,copy,query,input);
  const preview = Object.freeze({
    paths: Object.freeze([path,'datapack.json']),
    change: `${spot.name} · ${spot.areaId}；购买 ${input.purchasePrice || '免费'}${input.purchasePrice ? ' ' + input.priceResourceId : ''}；`
      + `每级每 tick +${input.amountPerLevel} ${input.resourceId}，最高 Lv.${input.maxLevel}`
      + (input.maxLevel > 1 ? `；每级升级 ${input.upgradePrice ? input.upgradePrice + ' ' + input.priceResourceId : '免费'}` : ''),
  });
  devicePlans.set(preview,{copy,input:fingerprint(input),references});
  return preview;
}

export function confirmDevicePreset(copies: DeviceReads & Pick<PackWorkingCopies, 'write' | 'writeFrom'>,
  preview: DevicePresetPreview, query: ContentQuery, input: DevicePresetInput): PackWorkingCopy {
  const plan = devicePlans.get(preview);
  if (!plan || copies.get(plan.copy.recordId) !== plan.copy) throw new Error('工作文件已变化，请重新预览。');
  if (plan.input !== fingerprint(input)) throw new Error('表单已修改，请重新预览。');
  if (deviceReferences(copies,plan.copy,query,input) !== plan.references) throw new Error('预览中的引用已变化，请重新选择。');
  const next = createWorkingDefinitionFile(copies,plan.copy,'spots',ordinaryDevice(input));
  devicePlans.delete(preview);
  return next;
}

export function removeWorkingDefinitionFile(copies: Pick<PackWorkingCopies, 'get' | 'write' | 'writeFrom'>, copy: PackWorkingCopy, path: string): PackWorkingCopy {
  const file = copy.baseline.find(entry => entry.path === path);
  if (!copy.entityFileMod || !file || !editableWorkingFile(path)) throw new Error('找不到可删除的实体文件。');
  if (!workingDeclaredFiles(copy).includes(file)) throw new Error('File is not a declared entity: '+path);
  validateEntityFile(path, parseAuthorJsonForRewrite(workingJsonRewriteText(copy, file), path), copy.entityFileMod, false);
  return copies.writeFrom(copy, [{ path, text: null }]);
}

function definition(value: unknown): value is WorkingDefinition {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.prototype.hasOwnProperty.call(value, 'id') && typeof (value as WorkingDefinition).id === 'string' && Boolean((value as WorkingDefinition).id);
}

/** Use the same current-format fragment decoding as runtime pack parsing. */
export function workingDefinitionFiles(copy: PackWorkingCopy, tables: readonly DatapackListField[], paths?: ReadonlySet<string>) {
  const scope = workingScope(copy);
  const selected = scope && new Set(scope.definitions);
  const directories = !selected && copy.entityFileMod ? new Set(tables.map(entityFileDirectory)) : undefined;
  return workingDeclaredFiles(copy).filter(file => (!paths || paths.has(file.path))
    && (!directories || directories.has(file.path.slice(0, file.path.lastIndexOf('/'))))).flatMap(file => {
    const text = workingFileText(copy, file);
    try {
      const document = parseWorkingJson(file.path, text) as Record<string, unknown>;
      const fragment = parseFragmentValue(file.path, document);
      const rows = tables.flatMap(table => (fragment.lists[table] ?? []).flatMap((value, index) => {
        if (!definition(value)) return [];
        return [{ table, index, id: value.id, value, pointer: `/${table}/${index}` }];
      }));
      return [{ path: file.path, document, rows }];
    } catch (error) {
      if (error instanceof Error && error.message.startsWith(`[${file.path}] JSON 无法解析`)) return [];
      throw error;
    }
  });
}

export function workingEntityFiles(copy: PackWorkingCopy, tables: readonly DatapackListField[], id: string) {
  const mod = !workingScope(copy) && copy.entityFileMod;
  return workingDefinitionFiles(copy, tables, mod ? new Set(tables.map(table => entityFilePath(table, id, mod))) : undefined);
}

function parseWorkingJson(path: string, text: string): unknown {
  try { return JSON.parse(text); }
  catch { throw new Error(`[${path}] JSON 无法解析，请先在工作文件中修正。`); }
}

export type WorkingDefinitionChange = {
  path: string;
  table: DatapackListField;
  id: string;
  pointer?: string;
} & ({ kind: 'field'; field: string; raw: string; asText?: boolean; unset?: boolean; unresolved?: boolean; expected?: { readonly original: string | undefined } }
  | { kind: 'remove' } | { kind: 'add' | 'replace'; value: WorkingDefinition });

/** Adapt a validated domain modification. This is not a substitute for a declaration replacement. */
export function retainedDefinitionFields(address: Pick<WorkingDefinitionChange, 'path' | 'table' | 'id' | 'pointer'>,
  before: WorkingDefinition, after: WorkingDefinition): WorkingDefinitionChange[] {
  if (before.id !== address.id || after.id !== address.id) throw new Error('字段修改不能更改声明身份。');
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap(field => {
    const original = JSON.stringify(before[field]);
    const raw = JSON.stringify(after[field]);
    return raw === original ? [] : [{ ...address, kind:'field' as const, field, raw: raw ?? 'null',
      unset: raw === undefined, expected: { original } }];
  });
}

export function resolveWorkingFieldConflict(copies: Pick<PackWorkingCopies, 'get' | 'write' | 'writeFrom'>, recordId: string, expectedRevision: number,
  target: Pick<WorkingFieldInput, 'path' | 'table' | 'id' | 'field'>, resolution: 'use-file' | 'retry-input'): PackWorkingCopy {
  const copy = copies.get(recordId);
  if (!copy || copy.revision !== expectedRevision) throw new Error('工作文件已变化，请重新读取后重试。');
  const pending = copy.fieldInputs ?? [];
  const matches = pending.filter(input => input.path === target.path && input.table === target.table
    && input.id === target.id && input.field === target.field);
  if (matches.length !== 1) throw new Error('找不到唯一的待修正输入。');
  const rows = workingDefinitionFiles(copy, [target.table as DatapackListField]).flatMap(file => file.rows
    .filter(item => item.table === target.table && item.id === target.id).map(item => ({ path: file.path, value: item.value })));
  if (rows.length !== 1 || rows[0].path !== target.path) throw new Error(`无法在 ${target.path} 唯一定位 ${target.id}。`);
  const row = rows[0].value;
  const original = Object.prototype.hasOwnProperty.call(row, target.field) ? JSON.stringify(row[target.field]) : undefined;
  if (matches[0].original === original) throw new Error('此待修正输入与文件值没有冲突。');
  const fieldInputs = resolution === 'use-file'
    ? pending.filter(input => input !== matches[0])
    : pending.map(input => input === matches[0] ? { ...input, baseRevision: expectedRevision, original } : input);
  return copies.write(recordId, expectedRevision, [], fieldInputs);
}

export function changeWorkingDefinitions(copies: Pick<PackWorkingCopies, 'get' | 'write' | 'writeFrom'>, recordId: string, expectedRevision: number,
  edits: readonly WorkingDefinitionChange[], channel?: string, expectedCopy?: PackWorkingCopy,
  assets: readonly WorkingAssetCreate[] = []): PackWorkingCopy {
  const copy = copies.get(recordId);
  if (!copy || copy.revision !== expectedRevision || (expectedCopy && copy !== expectedCopy)) throw new Error('工作文件已变化，请重新读取后重试。');
  const allFiles = workingDefinitionFiles(copy, [...new Set(edits.map(edit => edit.table))]);
  const scoped = workingScope(copy);
  const currentPaths = new Set(copy.baseline.map(file => file.path));
  const touched = new Map<string, Record<string, unknown>>();
  const normalized = edits.map(operation => {
    if (operation.kind !== 'add' || !copy.entityFileMod || (scoped && operation.path)) return operation;
    const path = entityFilePath(operation.table, operation.id, copy.entityFileMod);
    if (copy.baseline.some(file => file.path.normalize('NFC').toLowerCase() === path.normalize('NFC').toLowerCase())) {
      throw new WorkingDefinitionCreationError('path','id',`File path already exists: ${path}`);
    }
    return { ...operation, path };
  });
  for (const path of new Set(normalized.map(edit => edit.path))) {
    const file = copy.baseline.find(entry => entry.path === path);
    if (file) {
      assertAuthorJsonRewrite(workingJsonRewriteText(copy, file), path);
    }
  }
  const identity = (edit: Pick<WorkingDefinitionChange, 'id' | 'table'>) => JSON.stringify([edit.table, edit.id]);
  const leaves = new Set<string>();
  const actionsByEntity = new Map<string, typeof normalized>();
  for (const edit of normalized) {
    const actions = actionsByEntity.get(identity(edit)) ?? [];
    actions.push(edit);
    actionsByEntity.set(identity(edit), actions);
    if (edit.kind === 'field') {
      const key = JSON.stringify([edit.path, edit.table, edit.id, edit.field]);
      if (leaves.has(key)) throw new Error('同一批次不能多次写入同一个字段。');
      leaves.add(key);
    }
  }
  const moves = new Set<string>();
  for (const [key, actions] of actionsByEntity) {
    if (actions.every(edit => edit.kind === 'field')) continue;
    if (actions.length === 1) continue;
    const from = actions.find(edit => edit.kind === 'remove');
    const to = actions.find(edit => edit.kind === 'add');
    if (actions.length !== 2 || !from || !to || from.path === to.path) {
      throw new Error('同一批次的定义结构修改有歧义。');
    }
    moves.add(key);
  }
  // Resolve every pointer against the original document, not against the array after an earlier deletion.
  const original = new Map(allFiles.map(file => [file, file.rows]));
  const candidates = (edit: WorkingDefinitionChange) => [...original].flatMap(([candidate, rows]) => rows
    .filter(row => row.table === edit.table && row.id === edit.id)
    .map(row => ({ candidate, row: row.value, pointer: row.pointer })));
  const effects: WorkingDeclarationEffect[] = [];
  for (const edit of normalized) {
    if (edit.kind === 'field') continue;
    const address = { path: edit.path, table: edit.table, key: edit.id };
    // A generic remove+add is permitted structurally across two files, but it
    // is not a continuity certificate (even if the replacement bytes match).
    effects.push({ kind: 'break', address });
  }
  let inputs = [...(copy.fieldInputs ?? [])];
  for (const edit of normalized) {
    let file = allFiles.find(candidate => candidate.path === edit.path);
    if (!file && edit.kind === 'add' && copy.entityFileMod && !currentPaths.has(edit.path)) {
      file = { path: edit.path, document: {}, rows: [] };
      allFiles.push(file);
    }
    if (!file) throw new Error(`找不到工作文件：${edit.path}`);
    const matches = candidates(edit);
    const located = edit.pointer ? matches.find(match => match.candidate.path === edit.path
      && match.pointer === edit.pointer) : matches[0];
    const { candidate, row } = located ?? {};
    const existing = file.document[edit.table];
    const index = Array.isArray(existing) && row ? existing.indexOf(row) : -1;
    const entityInput = (input: (typeof inputs)[number]) => input.path === edit.path && input.table === edit.table && input.id === edit.id;
    if (edit.kind === 'add') {
      if ((matches.length && !(moves.has(identity(edit)) && matches.length === 1))
        || !definition(edit.value) || edit.value.id !== edit.id) throw new Error(`定义 ID 无效或已存在：${edit.id}`);
      if (!Array.isArray(existing) && existing !== undefined) throw new Error(`${edit.path} 中 ${edit.table} 不是数组。`);
      if (Array.isArray(existing)) existing.push(edit.value);
      else file.document[edit.table] = [edit.value];
    } else {
      if (matches.length !== 1 || candidate !== file || !row || index < 0 || !Array.isArray(existing)) {
        throw new Error(`无法在 ${edit.path} 唯一定位 ${edit.id}。`);
      }
      if (edit.kind === 'remove' || edit.kind === 'replace') {
        if (inputs.some(entityInput)) throw new Error('此定义有待修正的输入，请先处理。');
        if (edit.kind === 'remove') {
          if (scoped && copy.entityFileMod) {
            existing.splice(index, 1);
            if (!existing.length) delete file.document[edit.table];
          } else if (copy.entityFileMod) {
            validateEntityFile(edit.path, file.document, copy.entityFileMod);
            delete file.document[edit.table];
          } else existing.splice(index, 1);
        }
        else {
          if (!definition(edit.value) || edit.value.id !== edit.id) throw new Error('替换定义需要保留 ID。');
          existing[index] = edit.value;
        }
      } else if (edit.kind === 'field') {
        if (copy.entityFileMod && edit.field === 'id') throw new Error('请使用更改实体 ID 命令。');
        const original = Object.prototype.hasOwnProperty.call(row, edit.field) ? JSON.stringify(row[edit.field]) : undefined;
        if (edit.expected && edit.expected.original !== original) throw new Error('此字段已变化，请核对原值。');
        const sameField = (input: (typeof inputs)[number]) => entityInput(input) && input.field === edit.field;
        const previous = inputs.find(sameField);
        if (previous && previous.original !== original) throw new Error('此字段的文件值已变化，请先处理原输入冲突。');
        inputs = inputs.filter(input => !sameField(input));
        if (edit.unset) {
          if (edit.field === 'id') throw new Error('定义必须保留 ID。');
          if (Object.prototype.hasOwnProperty.call(row, edit.field)) {
            delete row[edit.field];
            touched.set(edit.path, file.document);
          }
          continue;
        }
        let value: unknown = edit.raw;
        try { if (!edit.asText) value = parseAuthorJsonForRewrite(edit.raw, edit.path); }
        catch (error) {
          if (error instanceof AuthorJsonRewriteError && error.code !== 'syntax') throw error;
          value = undefined;
        }
        if (edit.unresolved) value = undefined;
        const invalidId = edit.field === 'id' && (typeof value !== 'string' || !value.trim() || inputs.some(entityInput)
          || allFiles.some(item => (Array.isArray(item.document[edit.table]) ? item.document[edit.table] as unknown[] : [])
            .some(other => other !== row && definition(other) && other.id === value)));
        if (value === undefined || invalidId) {
          inputs.push({ path: edit.path, table: edit.table, id: edit.id, field: edit.field,
            baseRevision: previous?.baseRevision ?? expectedRevision, original, raw: edit.raw });
          continue;
        }
        if (JSON.stringify(value) === original) continue;
        if (edit.field === 'id') {
          effects.push({ kind: 'break', address: { path: edit.path, table: edit.table, key: edit.id } });
          effects.push({ kind: 'break', address: { path: edit.path, table: edit.table, key: String(value) } });
        }
        Object.defineProperty(row, edit.field, { value, enumerable: true, writable: true, configurable: true });
      }
    }
    touched.set(edit.path, file.document);
  }
  const independent = normalized.length > 0 && normalized.every(edit => edit.kind === 'field' && edit.field !== 'id');
  return copies.writeFrom(copy, [...[...touched].map(([path, doc]) => {
    if (!copy.entityFileMod) return { path, text: serializeArchiveJson(doc) };
    if (!Object.keys(doc).length) return { path, text: null };
    if (!scoped || !currentPaths.has(path)) validateEntityFile(path, doc, copy.entityFileMod);
    const text = serializeArchiveJson(doc);
    return currentPaths.has(path) ? { path, text } : { path, text, create: true as const };
  }), ...assets], inputs, !assets.length && independent ? { leaves: [...leaves], channel } : undefined, { coveredPaths: [...touched.keys()], effects });
}

/** Existing content may only be recovered over the unmodified source definition. */
export function restoreWorkingDefinitions(copies: Pick<PackWorkingCopies, 'get' | 'write' | 'writeFrom'>, copy: PackWorkingCopy,
  rows: readonly { table: DatapackListField; id: string; value?: WorkingDefinition; original?: unknown }[]): PackWorkingCopy {
  const tables = [...new Set(rows.map(row => row.table))];
  const baseline = workingDefinitionFiles({ ...copy, changes: {} }, tables);
  const current = workingDefinitionFiles(copy, tables);
  const changes: WorkingDefinitionChange[] = [];
  for (const { table, id, value, original } of rows) {
    const find = (files: typeof current) => files.flatMap(file => file.rows
      .filter(item => item.table === table && item.id === id).map(item => ({ path: file.path, value: item.value })));
    const source = find(baseline);
    const live = find(current);
    if (source.length > 1 || live.length > 1) throw new Error(`无法唯一定位历史定义：${id}`);
    if (JSON.stringify(source[0]?.value) !== JSON.stringify(original)) throw new Error(`工作副本的基础内容与历史来源不符：${id}`);
    if (JSON.stringify(live[0]?.value) === JSON.stringify(value)) continue;
    if (JSON.stringify(source[0]) !== JSON.stringify(live[0])) throw new Error(`工作文件已修改 ${id}，请人工核对历史草稿。`);
    if (!live.length && value) {
      const targets = current.filter(file => Array.isArray(file.document[table]));
      if (targets.length !== 1) throw new Error(`无法为新定义 ${id} 唯一确定目标文件。`);
      changes.push({ kind: 'add', path: targets[0].path, table, id, value });
    } else if (live.length) {
      changes.push(value ? { kind: 'replace', path: live[0].path, table, id, value }
        : { kind: 'remove', path: live[0].path, table, id });
    }
  }
  return changeWorkingDefinitions(copies, copy.recordId, copy.revision, changes);
}
