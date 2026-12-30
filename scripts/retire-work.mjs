import fs from 'node:fs';
import path from 'node:path';
import { add, localPath } from './archive-docs.mjs';
import { readWork, taskState } from './work-structure.mjs';

const root = path.dirname(localPath('ai'));
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');

function cancelled(bytes) {
  const text = bytes.toString('utf8');
  const state = taskState(text);
  if (!state) throw new Error('Task 状态无效。');
  let inTable = false;
  const revised = text.replace(/^[^\r\n]+/gm, line => {
    if (/^##\s/.test(line)) inTable = line.trim() === '## SubTasks';
    if (inTable && /^\|\s*ST-\d+\s*\|/.test(line)) {
      return line.replace(/\|\s*(待[^|]*|进行中|受阻|blocked|in progress)\s*\|\s*$/i, '| 已取消 |');
    }
    return line;
  });
  if (['已完成', '已取消'].includes(state)) return Buffer.from(revised);
  return Buffer.from(revised.replace(/^(\uFEFF?)状态：[^\r\n]*/m, '$1状态：已取消')
    + (text.includes('\r\n') ? '\r\n' : '\n') + 'GALHCG 手动归档，原状态为“' + state + '”。\n');
}

// Called under the same plan lock as task-manager's CLI commands.
export async function retire(kind, id, expectedIds) {
  const group = kind === 'initiative';
  const work = readWork(root);
  const errors = [...work.errors, ...work.focusErrors];
  if (errors.length) throw new Error(errors.join('\n'));
  const target = (group ? work.initiatives : work.tasks).get(id);
  if (!target || !['task', 'initiative'].includes(kind)) throw new Error('工作项不存在。');
  const ids = group ? target.tasks : [id];
  if (JSON.stringify(ids) !== JSON.stringify(expectedIds)) throw new Error('归档范围已变化，请刷新。');
  const owner = group ? id : target.initiative;
  if (owner && owner.length > 120) throw new Error('历史归属 ID 过长。');
  const changes = new Map();
  function edit(name, transform) {
    const before = fs.readFileSync(localPath(name));
    const after = transform(before);
    if (!before.equals(after)) changes.set(name, {before, after});
  }
  const manifest = 'ai/initiatives/' + owner + '/initiative.json';
  if (owner) edit(manifest, bytes => {
    const data = JSON.parse(bytes.toString().replace(/^\uFEFF/, ''));
    if (group) {
      if (data.state !== 'completed') data.state = 'retired';
    } else data.tasks = data.tasks.filter(task => task !== id);
    return json(data);
  });
  const focus = work.focus;
  if ((group && focus.initiative === id) || ids.includes(focus.task)) {
    edit('ai/initiatives/focus.json', () => json({initiative: group ? null : focus.initiative, task: null}));
  }
  const names = ids.map(task => work.tasks.get(task).path);
  for (const name of names) edit(name, cancelled);
  if (group) names.push('ai/initiatives/' + id);
  const plan = localPath('ai/plan');
  const indexes = ['ai/plan/00-index.md'];
  for (const entry of fs.readdirSync(plan, {recursive: true, withFileTypes: true})) {
    if (entry.isFile() && entry.name === 'task-index.md') {
      indexes.push(path.relative(root, path.join(entry.parentPath ?? entry.path, entry.name)));
    }
  }
  for (const index of indexes) edit(index, bytes => Buffer.from(bytes.toString().replace(
    /^\|\s*\[\[(?:[^\]\r\n|]+\/)?(task-\d+)-[^\r\n]*(?:\r?\n|$)/gm,
    (row, task) => ids.includes(task) ? '' : row)));

  await add(names, {
    task: true, formerInitiative: owner, group: group ? id : undefined,
    changes,
    commit({files, directories, temporary, archive}) {
      const pending = new Map(changes);
      for (const [name, bytes] of files) pending.set(name, {before: changes.get(name)?.before ?? bytes});
      const undo = [];
      try {
        for (const [name, {before, after}] of pending) {
          const file = localPath(name);
          if (!fs.readFileSync(file).equals(before)) throw new Error('源文件已变化：' + name);
          if (after) {
            undo.push(() => fs.writeFileSync(file, before));
            fs.writeFileSync(file, after);
          } else {
            fs.unlinkSync(file);
            undo.push(() => fs.writeFileSync(file, before, {flag: 'wx'}));
          }
        }
        for (const dir of [...directories].reverse()) {
          fs.rmdirSync(dir);
          undo.push(() => fs.mkdirSync(dir));
        }
        fs.renameSync(temporary, archive);
      } catch (error) {
        const failed = [];
        for (const restore of undo.reverse()) {
          try { restore(); } catch (failure) { failed.push(failure.message); }
        }
        if (failed.length) {
          const recovery = temporary + '.recovery-' + Date.now();
          fs.renameSync(temporary, recovery);
          throw new Error(error.message + '；回滚异常，已保留 ' + recovery + '：' + failed.join('；'));
        }
        throw error;
      }
    },
  });
}
