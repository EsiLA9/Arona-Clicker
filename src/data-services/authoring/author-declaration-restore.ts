import { contentIdForDeclaration, type ContentId } from './content-id';
import { assertAuthorJsonRewrite, jsonSourceRange } from './json-source';
import { declarationKey } from '../datapack/declarations';
import { editableWorkingFile, readWorkingProject, workingJsonRewriteText } from '../datapack/working-source';
import { traceWorkingDeclaration, workingDeclarationWitness, type PackWorkingCopies } from '../datapack/working-copy';
import { type PackWorkingCopy, type WorkingFieldInput } from '../datapack/working-copy-contract';

type Working = Pick<PackWorkingCopies, 'get' | 'workingStamp' | 'writeFrom'>;

interface RestoreChoice {
  readonly key: ContentId;
  readonly mode: 'baseline' | 'lastRunnable';
  readonly source: { readonly recordId: string; readonly recordEpoch: string; readonly label: string };
  readonly value: unknown;
}

interface RestoreGuard {
  /** The original historical selection and the view that requested confirmation still own this action. */
  isCurrent(): boolean;
  /** Views with an unfinished composition or a changed local input must not confirm. */
  blocked?(): string | undefined;
}

export interface AuthorDeclarationRestorePlan {
  readonly key: ContentId;
  readonly sourceLabel: string;
  readonly name: string;
  readonly changedFields: readonly string[];
  readonly pendingInputs: readonly Readonly<Pick<WorkingFieldInput, 'field' | 'raw'>>[];
  cancel(): void;
  confirm(): Promise<{ readonly copy: PackWorkingCopy; readonly path: string; readonly changed: boolean }>;
}

const stale = () => new Error('此声明的内容、待处理输入或版本选择已变化，请重新核对后确认。');

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const describe = (v: unknown) => JSON.stringify(v, (_key, value: unknown) =>
  object(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);

function targetInputs(copy: PackWorkingCopy, key: ContentId) {
  return (copy.fieldInputs ?? []).filter(input => input.table === key.type && input.id === key.id);
}

function displayName(value: unknown, fallback: string) {
  if (object(value)) for (const field of ['displayName', 'name', 'title', 'openingTitle', 'label']) {
    const label = value[field];
    if (typeof label === 'string' && label.trim()) return label;
  }
  return fallback;
}

async function locate(copy: PackWorkingCopy, key: ContentId) {
  const project = await readWorkingProject(copy);
  if (project.manifest?.modName !== key.mod) throw stale();
  const rows = project.definitions.filter(row => row.table === key.type &&
    contentIdForDeclaration(key.mod, row)?.id === key.id);
  if (rows.length > 1) throw new Error('同一作者工程中的目标声明不唯一。');
  // A file that could not be decoded can contain another instance of this same identity.
  if (project.diagnostics.some(issue => issue.stage === 'decode' || issue.code === 'scope.invalid'
    || issue.code === 'table.shape' && issue.documentPointer === '/' + key.type)) {
    throw new Error('有声明文件或目标类型无法读取，无法确认目标唯一。请先修正工作原文。');
  }
  const row = rows[0];
  if (!row) throw new Error('当前工作稿中找不到目标声明。');
  const path = row.source.path;
  const pointer = row.source.documentPointer;
  const file = copy.baseline.find(entry => entry.path === path);
  if (!file || !pointer || !editableWorkingFile(path)) throw new Error('目标无法定位到可编辑的声明。');
  return { path, pointer, file, value: row.value };
}

/** Keep even the original indentation, newlines and unknown sibling fields outside the target JSON range. */
function replacementText(text: string, start: number, end: number, value: unknown): string {
  const previous = text.slice(start, end);
  if (!previous.includes('\n')) return JSON.stringify(value);
  const indent = text.slice(text.lastIndexOf('\n', start) + 1, start).match(/^[\t ]*/)?.[0] ?? '';
  const firstChildIndent = previous.match(/\n([\t ]+)\S/)?.[1];
  const step = firstChildIndent?.startsWith(indent) ? firstChildIndent.slice(indent.length) || '  ' : '  ';
  const newline = previous.includes('\r\n') ? '\r\n' : '\n';
  return JSON.stringify(value, null, step).replace(/\n/g, newline + indent);
}

/** Prepare an explicit one-declaration change; viewing and cancelling never write. */
export async function prepareAuthorDeclarationRestore(copies: Working, choice: RestoreChoice, guard: RestoreGuard):
  Promise<AuthorDeclarationRestorePlan> {
  if (choice.mode !== 'baseline' && choice.mode !== 'lastRunnable') throw new Error('仅可从已选历史来源恢复声明。');
  const key = Object.freeze({ ...choice.key });
  const { recordId, recordEpoch, label } = choice.source;
  const original = copies.get(recordId);
  const stamp = original && copies.workingStamp(original);
  if (!original || !stamp || stamp.recordEpoch !== recordEpoch || !guard.isCurrent()) throw stale();
  const valueText = JSON.stringify(choice.value);
  if (valueText === undefined) throw new Error('所选版本没有可恢复的声明值。');
  const value: unknown = JSON.parse(valueText);
  if (key.type !== 'extras' && declarationKey(key.type, value) !== key.id) {
    throw new Error('所选版本的声明类型或 ID 与当前目标不同。');
  }
  const current = await locate(original, key);
  if (copies.get(recordId) !== original || !guard.isCurrent()) throw stale();
  const expectedValue = describe(current.value);
  const expectedInputs = describe(targetInputs(original, key));
  const witness = workingDeclarationWitness(original);
  const before = current.value, after = value;
  const changedFields = Object.freeze(object(before) && object(after)
    ? [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(field => describe(before[field]) !== describe(after[field]))
    : expectedValue !== describe(after) ? [key.type] : []);
  let closed = false;
  const check = () => {
    if (closed || !guard.isCurrent()) throw stale();
    const blocked = guard.blocked?.();
    if (blocked) throw new Error(blocked);
    const copy = copies.get(recordId);
    const owner = copy && copies.workingStamp(copy);
    if (!copy || !owner || owner.recordEpoch !== recordEpoch || owner.sessionId !== stamp.sessionId) throw stale();
    return copy;
  };
  return Object.freeze({
    key,
    sourceLabel: label,
    name: displayName(before, displayName(after, key.id)),
    changedFields,
    pendingInputs: Object.freeze(targetInputs(original, key).map(({ field, raw }) => Object.freeze({ field, raw }))),
    cancel() { closed = true; },
    async confirm() {
      const copy = check();
      const latest = await locate(copy, key);
      if (check() !== copy || describe(latest.value) !== expectedValue || describe(targetInputs(copy, key)) !== expectedInputs
        || traceWorkingDeclaration(copy, witness, { path: current.path, table: key.type, key: key.id }).status === 'broken') throw stale();
      const changed = expectedValue !== describe(after);
      const discarded = targetInputs(copy, key);
      const { path } = latest;
      // A confirmed identical value without pending inputs produces neither a revision nor an undo entry.
      if (!changed && !discarded.length) {
        closed = true;
        return { copy, path, changed: false };
      }
      const source = workingJsonRewriteText(copy, latest.file);
      const bom = source.startsWith('\uFEFF') ? 1 : 0;
      const json = source.slice(bom);
      assertAuthorJsonRewrite(json, path);
      const range = jsonSourceRange(json, latest.pointer);
      if (!range || describe(JSON.parse(json.slice(...range))) !== expectedValue) throw stale();
      const [start, end] = range.map(offset => offset + bom);
      const text = changed ? source.slice(0, start) + replacementText(source, start, end, value) + source.slice(end) : source;
      const remove = new Set(discarded);
      const inputs = (copy.fieldInputs ?? []).filter(input => !remove.has(input));
      if (check() !== copy) throw stale();
      const next = copies.writeFrom(copy, [{ path, text }], inputs, undefined, { coveredPaths: [path], effects: [] });
      closed = true;
      return { copy: next, path, changed: next !== copy };
    },
  });
}
