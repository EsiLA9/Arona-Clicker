import { parseAuthorJsonForRewrite } from './json-source';
import { normalizeArchivePath, serializeArchiveJson } from '../archive/archive-writer';
import { isOrganizationControl } from '../datapack/author-organization';
import { sameAuthorRecord, type WorkingStamp } from '../datapack/author-save-contract';
import { projectRecord } from '../datapack/project-value';
import { editableWorkingFile, workingJsonRewriteText } from '../datapack/working-source';
import { type PackWorkingCopies, type WorkingDeclarationChanges } from '../datapack/working-copy';
import { type PackWorkingCopy } from '../datapack/working-copy-contract';
import type { ContentMention, ContentQuery, ContentRead, ContentReference, ContentRow, Occurrence, QueryPage } from './content-query';
import { validStoryId } from './story-identity';
import { parseEntityId } from '../../engine/core/entity-id';
import { parsePicId, buildPicId } from '../contracts/pic';

type FileOrigin = Extract<ContentRow['source'], { kind: 'file' }>;
export type ContentChangeIntent =
  | { readonly kind: 'rename-story'; readonly occurrence: Occurrence; readonly newKey: string; readonly destinationPath?: string }
  | { readonly kind: 'rename-play-definition'; readonly occurrence: Occurrence; readonly newKey: string; readonly destinationPath?: never }
  | { readonly kind: 'rename-pic'; readonly occurrence: Occurrence; readonly newKey: string; readonly destinationPath?: never }
  | { readonly kind: 'repair-entry-story'; readonly occurrence: Occurrence; readonly newKey: string; readonly destinationPath?: never }
  | { readonly kind: 'move-declaration'; readonly occurrence: Occurrence; readonly destinationPath: string };

type Rewrite = Readonly<{ path: string; fileToken: FileOrigin['fileToken']; pointer: string; before: string; after: string }>;
export type ContentChangePlan =
  | { readonly status: 'blocked'; readonly reasons: readonly string[] }
  | { readonly status: 'noop' }
  | Readonly<{ status: 'ready'; reportId: string; target: ContentRow; expected: WorkingStamp; intent: ContentChangeIntent;
    rewrites: readonly Rewrite[]; advisories: readonly string[] }>;

const issued = new WeakMap<ReadyPlan, { query: ContentQuery;
  move?: { destinationVersion?: number | string; manifestVersion?: number | string } }>();
const blocked = (...reasons: string[]): ContentChangePlan => Object.freeze({ status: 'blocked', reasons: Object.freeze(reasons) });
const visit = (row: Occurrence) => JSON.stringify([row.reportId, row.sourceSlot, row.occurrenceId]);

function all<T>(read: (cursor?: string) => ContentRead<QueryPage<T>>): readonly T[] | undefined {
  const rows: T[] = [];
  let cursor: string | undefined;
  do {
    const page = read(cursor);
    if (page.status !== 'ok' || !page.value.exact) return;
    rows.push(...page.value.rows);
    cursor = page.value.next;
  } while (cursor);
  return rows;
}

type ChangeReads = Pick<PackWorkingCopies, 'get' | 'workingStamp' | 'workingFileVector'>;
type ReadyPlan = Extract<ContentChangePlan, { status: 'ready' }>;

/** An issued preview already passed the same source/bytes checks as the actual structure write. */
export function planContentChange(copies: ChangeReads, query: ContentQuery, intent: ContentChangeIntent): ContentChangePlan {
  if (query.scope.kind !== 'working') return blocked('运行视角只能查询，不能更改作者文件。');
  const position = query.at(intent.occurrence);
  if (position.status !== 'ok') return blocked(position.reason);
  if (!position.coverage.complete) return blocked(...position.coverage.gaps.map(issue => issue.message));
  const target = position.value.row;
  if (query.scope.renameRecordId && ((intent.kind !== 'rename-story' && intent.kind !== 'rename-pic' && intent.kind !== 'rename-play-definition') || target.recordId !== query.scope.renameRecordId)) return blocked('此报告仅授权指定编辑态声明改名。');
  if (!target.key || target.source.kind !== 'file' || !target.source.writable || !target.source.pointer || !target.recordEpoch) {
    return blocked('该声明没有唯一可写的作者文件位置。');
  }
  const expected = query.scope.workVector.find(row => row.recordId === target.recordId && row.recordEpoch === target.recordEpoch);
  if (!expected) return blocked('未取得这个作者会话。');
  const key = { table: target.table, key: target.key };
  const declaration = query.declaration(target.recordId, key);
  if (declaration.status !== 'ok' || declaration.value.status !== 'unique') return blocked('同包声明有歧义，不能按键修改。');
  const rewrites: Rewrite[] = [];
  if (intent.destinationPath !== undefined && intent.destinationPath !== target.source.path) {
    try {
      if (normalizeArchivePath(intent.destinationPath) !== intent.destinationPath || !editableWorkingFile(intent.destinationPath)
        || isOrganizationControl(intent.destinationPath)) return blocked('目标必须是包内的普通 JSON 文件。');
    } catch (error) { return blocked(String(error)); }
  }
  if (intent.kind === 'move-declaration') {
    if (target.source.path === intent.destinationPath) return { status: 'noop' };
  } else if (intent.kind === 'repair-entry-story') {
    if (!['activeStories', 'passiveStories'].includes(target.table) || target.status !== 'effective' || !validStoryId(intent.newKey)) {
      return blocked('此项只能修复当前有效 Entry 的 Story 引用。');
    }
    const outside = query.dependencies();
    if (outside.status !== 'ok' || outside.value.some(source => source.selected && source.fileBacked && source.recordId !== target.recordId)) {
      return blocked('这次修复需要跨记录复核，当前没有跨记录写权限。');
    }
    const pointer = target.source.pointer + '/storyId';
    const edges = all<ContentReference>(cursor => query.outgoing(target.at, { cursor }))?.filter(edge => edge.sourcePointer === pointer);
    const edge = edges?.length === 1 ? edges[0] : undefined;
    if (!edge || edge.status !== 'missing' || edge.confidence !== 'declared' || typeof edge.rawValue !== 'string') {
      return blocked('该字段缺少唯一的已核对缺失引用，不执行自动修复。');
    }
    const replacement = query.effective({ table: 'stories', key: intent.newKey });
    if (replacement.status !== 'ok' || replacement.value.status !== 'one') return blocked('请输入具有唯一有效定义的 Story ID。');
    rewrites.push({ path: target.source.path, fileToken: target.source.fileToken, pointer, before: edge.rawValue, after: intent.newKey });
  } else {
    if (intent.kind === 'rename-pic') {
      const before = parsePicId(target.key);
      const after = parsePicId(intent.newKey);
      if (target.table !== 'pics' || !before || !after || !after.id.trim() || /[\x00-\x1f\x7f]/.test(after.id)
        || before.mod !== after.mod || before.type !== after.type || buildPicId(before.mod, before.type, after.id) !== intent.newKey)
        return blocked('请输入同一 Mod 与类型下的有效 Pic ID。');
      if (intent.newKey !== target.key && query.scope.protectedPicIds?.includes(target.key))
        return blocked('此图片 ID 由内置默认图规则直接使用，不支持改名；可以替换图片。');
      if (query.scope.protectedPicIds?.includes(intent.newKey) && intent.newKey !== target.key)
        return blocked('新 ID 保留给内置默认图。');
    } else if(intent.kind==='rename-play-definition'){
      const before=parseEntityId(target.key),after=parseEntityId(intent.newKey);
      const type=target.table==='views'?'view':target.table==='themes'?'theme':undefined;
      if(!type||!before||!after||before.mod!==after.mod||before.type!==type||after.type!==type)
        return blocked('只能在同一 Mod、同一表现资源类型中修改 ID。');
    } else if (target.table !== 'stories' || !validStoryId(intent.newKey)
      || target.key.split(':')[0] !== intent.newKey.split(':')[0]) return blocked('请输入同一 Mod 中的有效 Story ID。');
    if (intent.newKey === target.key) return { status: 'noop' };
    const candidates = all(cursor => query.candidates(key, { cursor }));
    if (!candidates?.length) return blocked('无法核对当前 ID 的来源，请重新载入数据包后再试。');
    if (candidates.length !== 1) {
      const labels = [...new Set(candidates.map(row => row.sourceLabel))];
      return blocked('多个来源使用了相同 ID。改名后，旧 ID 可能指向其他声明。请先处理同名定义。', ...labels);
    }
    const winner = query.effective(key);
    if (winner.status !== 'ok' || winner.value.status !== 'one' || visit(winner.value.row.at) !== visit(target.at)) {
      return blocked('此位置不是当前选择下可确认的有效声明。');
    }
    const clashes = all(cursor => query.candidates({ table: target.table, key: intent.newKey }, { cursor }));
    if (!clashes || clashes.length) return blocked('新 ID 已被使用或无法确认是否可用，请换一个名称。');
    const bound = all<ContentReference>(cursor => query.incoming(target.at, { cursor }));
    const mentions = all<ContentMention>(cursor => query.mentions(key, { cursor }));
    if (!bound || !mentions) return blocked('无法核对全部引用。为避免引用失效，暂时无法更改 ID。');
    const relevant = new Set<string>();
    const guards = new Map<string, Rewrite>();
    const reasons = new Set<string>();
    for (const edge of bound) {
      const resolved = query.at(edge.source);
      if (resolved.status !== 'ok') { reasons.add('引用的位置已过期。'); continue; }
      const { row } = resolved.value;
      const at = row.source;
      const label = `${row.sourceLabel} · ${row.key ?? row.table} · ${edge.path}`;
      if (row.recordId !== target.recordId) { reasons.add('跨包引用不能随本次作者事务写入：' + label); continue; }
      if (at.kind !== 'file' || !at.writable || !edge.sourcePointer || edge.rawValue !== target.key) {
        reasons.add('此引用没有可核对的原始字段：' + label);
        continue;
      }
      relevant.add(JSON.stringify([visit(edge.source), edge.sourcePointer]));
      const guard = { path: at.path, fileToken: at.fileToken, pointer: edge.sourcePointer, before: target.key, after: intent.newKey };
      guards.set(JSON.stringify([guard.path, guard.pointer]), guard);
    }
    for (const mention of mentions) if (mention.status === 'declared'
      && !relevant.has(JSON.stringify([visit(mention.source), mention.pointer]))) {
      reasons.add('部分引用无法定位，改名后可能仍指向旧 ID。请先检查引用关系。');
    }
    const dependencies = query.dependencies();
    if (dependencies.status !== 'ok' || !query.scope.renameRecordId && dependencies.value.some(source => source.selected && source.fileBacked && source.recordId !== target.recordId)) {
      reasons.add('这次改名涉及可变化的其他文件包，需要跨记录复核，目前未给本事务写权限。');
    }
    if (reasons.size) return blocked(...reasons);
    const own = { path: target.source.path, fileToken: target.source.fileToken, pointer: target.source.pointer + '/id',
      before: target.key, after: intent.newKey };
    guards.set(JSON.stringify([own.path, own.pointer]), own);
    rewrites.push(...guards.values());
  }
  const plan = Object.freeze({ status: 'ready' as const, reportId: query.scope.reportId, target, expected,
    intent: Object.freeze({ ...intent }), rewrites: Object.freeze(rewrites.map(row => Object.freeze(row))),
    advisories: Object.freeze(['弱文本命中没有计入，不会自动替换。']) });
  try {
    const prepared = prepareContentChange(copies, plan);
    issued.set(plan, { query, move: prepared.move });
  } catch (error) { return blocked(error instanceof Error ? error.message : String(error)); }
  return plan;
}

/**
 * A stale report cannot be written. For a plain file move, a fresh report
 * may prove the *same* already reviewed effect. Renames and repairs do not
 * use this path: a changed report can change their binding and rewrite set.
 */
export function recheckContentMove(copies: ChangeReads, previous: ReadyPlan, fresh: ContentQuery): ContentChangePlan {
  const old = issued.get(previous);
  const { target, intent, expected } = previous;
  if (!old?.move || old.query.closed || intent.kind !== 'move-declaration' || fresh.scope.kind !== 'working'
    || target.source.kind !== 'file' || !target.key) return blocked('移动预览已关闭，请重新核对。');
  const stamp = fresh.scope.workVector.find(row => sameAuthorRecord(row, expected));
  if (!stamp || stamp.sessionId !== expected.sessionId) return blocked('作者会话已变化，请重新核对。');
  const resolved = fresh.declaration(expected.recordId, { table: target.table, key: target.key });
  if (resolved.status !== 'ok' || resolved.value.status !== 'unique') return blocked('原声明已消失或不再唯一，请重新核对。');
  const row = resolved.value.rows[0];
  if (row.source.kind !== 'file' || row.source.path !== target.source.path
    || row.source.fileToken !== target.source.fileToken || row.source.pointer !== target.source.pointer) {
    return blocked('原文件或声明位置已变化，请重新核对。');
  }
  const copy = copies.get(expected.recordId);
  const files = copy && copies.workingFileVector(copy)?.files;
  const fileVersion = (path: string) => files?.find(file => file.path === path)?.fileRevision;
  if (!files || fileVersion(intent.destinationPath) !== old.move.destinationVersion
    || fileVersion('datapack.json') !== old.move.manifestVersion) return blocked('目标文件或数据包清单已变化，请重新核对。');
  return planContentChange(copies, fresh, { ...intent, occurrence: row.at });
}

function pointerTokens(pointer: string) {
  if (!pointer.startsWith('/') || /~(?![01])/.test(pointer)) throw new Error('内容位置不是有效 JSON 指针。');
  return pointer.slice(1).split('/').map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'));
}

function container(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') throw new Error('内容位置已不存在。');
  return raw as Record<string, unknown>;
}

function pointerParent(raw: unknown, pointer: string) {
  const parts = pointerTokens(pointer);
  const key = parts.pop()!;
  const parent = parts.reduce((current, part) => {
    const holder = container(current);
    if (!Object.hasOwnProperty.call(holder, part)) throw new Error('内容位置已变化。');
    return holder[part];
  }, raw);
  return { parent: container(parent), key };
}

function prepareContentChange(copies: ChangeReads, plan: ReadyPlan) {
  const { target } = plan;
  const copy = copies.get(target.recordId);
  const stamp = copy && copies.workingStamp(copy);
  if (!copy || !stamp || !sameAuthorRecord(stamp, plan.expected)
    || stamp.sessionId !== plan.expected.sessionId || stamp.revision !== plan.expected.revision) {
    throw new Error('工作文件已变化，请重新预览。');
  }
  if (copy.fieldInputs?.length) throw new Error('请先处理该包的待修正输入。');
  if (copy.baseline.some(file => isOrganizationControl(file.path))) {
    throw new Error('此包有独立组织记录，需要一起核对组织锚点；本次没有改写任何文件。');
  }
  // A structured operation also depends on authoritative file scope and may update its order.
  const manifest = copy.baseline.find(file => file.path === 'datapack.json');
  if (manifest) parseAuthorJsonForRewrite(workingJsonRewriteText(copy, manifest), manifest.path);
  const paths = new Map(copies.workingFileVector(copy)?.files.map(row => [row.path, row.fileRevision]));
  const prepared = new Map<string, { document: Record<string, unknown>; create?: true }>();
  const load = (path: string, expected?: number | string, canCreate = false) => {
    if (expected !== undefined && paths.get(path) !== expected) throw new Error(`文件版本已变化：${path}`);
    const current = prepared.get(path);
    if (current) return current.document;
    const file = copy.baseline.find(row => row.path === path);
    if (!file && !canCreate) throw new Error(`文件已移除：${path}`);
    const document = file ? projectRecord(parseAuthorJsonForRewrite(workingJsonRewriteText(copy, file), path)) : {};
    if (!document) throw new Error(`文件不是 JSON 对象：${path}`);
    prepared.set(path, { document, ...(file ? {} : { create: true }) });
    return document;
  };

  const origin = target.source;
  if (origin.kind !== 'file' || !origin.pointer || !target.key) throw new Error('缺少声明的原始位置。');
  const address = { path: origin.path, table: target.table, key: target.key };
  const effects: WorkingDeclarationChanges['effects'][number][] = [];
  const destination = plan.intent.destinationPath ?? origin.path;
  if (plan.intent.kind !== 'move-declaration') {
    for (const rewrite of plan.rewrites) {
      const { parent, key } = pointerParent(load(rewrite.path, rewrite.fileToken), rewrite.pointer);
      if (!Object.hasOwnProperty.call(parent, key) || parent[key] !== rewrite.before) throw new Error(`原值已变化：${rewrite.path}#${rewrite.pointer}`);
      Object.defineProperty(parent, key, { value: rewrite.after, enumerable: true, configurable: true, writable: true });
    }
    // A rename changes the business address. The checked reference fields are
    // still ordinary in-place edits to their own declarations.
    if (plan.intent.kind === 'rename-story' || plan.intent.kind === 'rename-pic' || plan.intent.kind === 'rename-play-definition') effects.push({ kind: 'break', address }, { kind: 'break', address: { ...address, path: destination, key: plan.intent.newKey } });
  }
  if (destination !== origin.path) {
    const from = load(origin.path, origin.fileToken);
    const { parent, key } = pointerParent(from, origin.pointer);
    const to = load(destination, undefined, true);
    if (!Array.isArray(parent) || !/^\d+$/.test(key) || !Object.hasOwnProperty.call(parent, key)) throw new Error('本次只能移动列表声明。');
    const list = to[target.table];
    if (list !== undefined && !Array.isArray(list)) throw new Error('目标声明表不是数组。');
    (to[target.table] ??= [] as unknown[]);
    (to[target.table] as unknown[]).push(parent.splice(Number(key), 1)[0]);
    if (plan.intent.kind === 'move-declaration') effects.push({ kind: 'move', address, toPath: destination });
  }
  const move = plan.intent.kind === 'move-declaration'
    ? { destinationVersion: paths.get(destination), manifestVersion: paths.get('datapack.json') } : undefined;
  return { copy, prepared, move, declarations: { coveredPaths: [...prepared.keys()], effects } };
}

/** Revalidate the complete input set before writing the one existing author batch. */
export function applyContentChange(copies: ChangeReads & Pick<PackWorkingCopies, 'writeFrom'>, plan: ContentChangePlan): PackWorkingCopy {
  if (plan.status !== 'ready') throw new Error('只有通过核对的内容变更计划可以执行。');
  const query = issued.get(plan)?.query;
  if (!query || query.at(plan.target.at).status !== 'ok') throw new Error('变更计划已过期，请重新预览。');
  const { copy, prepared, declarations } = prepareContentChange(copies, plan);
  return copies.writeFrom(copy, [...prepared].map(([path, row]) => ({ path, text: serializeArchiveJson(row.document), create: row.create })), undefined, undefined, declarations);
}
