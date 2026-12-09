import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const taskName = /^(task-\d{4,})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
export const initiativeId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const initiativeStates = ['active', 'deferred', 'completed', 'retired'];
const taskStates = ['待处理', '进行中', '受阻', '暂缓', '待验收', '已完成', '已取消'];
export const emptyFocus = { initiative: null, task: null };

export function archiveTaskId(relative) {
  if (!relative.startsWith('ai/plan/') && !/^ai\/archive\/\d{4}\/[^/]+$/.test(relative)) return null;
  return taskName.exec(path.posix.basename(relative))?.[1] ?? null;
}

export function taskFiles(root) {
  const plan = path.join(root, 'ai/plan');
  return fs.readdirSync(plan, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && taskName.test(entry.name))
    .map(entry => path.relative(root, path.join(entry.parentPath ?? entry.path, entry.name)).split(path.sep).join('/'))
    .sort();
}

export function taskState(text) {
  const header = text.replace(/^\uFEFF/, '').split(/^##[ \t]/m, 1)[0];
  const matches = [...header.matchAll(/^状态：([^\r\n]*)\r?$/gm)];
  if (matches.length === 1 && taskStates.includes(matches[0][1])) return matches[0][1];
  return null;
}

export function readWork(root) {
  const errors = [];
  const tasks = new Map();
  const duplicates = new Set();
  const initiatives = new Map();
  function json(relative, diagnostics = errors) {
    try {
      const file = path.join(root, relative);
      if (!fs.lstatSync(file).isFile()) throw new Error('需要普通文件');
      return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    } catch (error) {
      diagnostics.push(`${relative}：${error.code ?? error.message}`);
      return undefined;
    }
  }

  for (const file of taskFiles(root)) {
    const [, id] = taskName.exec(path.basename(file));
    const status = taskState(fs.readFileSync(path.join(root, file), 'utf8'));
    if (!status) errors.push(`${file}：缺少唯一的正式 Task 状态，或状态无效`);
    if (tasks.has(id)) {
      errors.push(`Task 编号重复 ${id}：${tasks.get(id).path}、${file}`);
      duplicates.add(id);
    } else tasks.set(id, { path: file, status, initiative: null });
  }

  const base = 'ai/initiatives';
  const dir = path.join(root, base);
  if (fs.existsSync(dir)) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const id = entry.name;
      if (!entry.isDirectory() || id === 'temp') continue;
      const relative = `${base}/${id}`;
      const manifest = json(`${relative}/initiative.json`);
      const body = `${relative}/README.md`;
      if (!fs.lstatSync(path.join(root, body), { throwIfNoEntry: false })?.isFile()) errors.push(`缺少正文：${body}`);
      if (manifest === undefined) continue;
      if (!initiativeId.test(id) || typeof manifest?.title !== 'string' || !manifest.title.trim()
        || !initiativeStates.includes(manifest.state) || !Array.isArray(manifest.tasks)) {
        errors.push(`${relative}/initiative.json：需要有效目录 ID、title、state 和 tasks`);
        continue;
      }
      initiatives.set(id, { ...manifest, path: body });
      for (const task of manifest.tasks) {
        const member = tasks.get(task);
        if (!member || duplicates.has(task)) {
          errors.push(`${id}：成员 ${JSON.stringify(task)} 缺失或不唯一`);
        } else if (member.initiative !== null) {
          errors.push(`Task 归属重复 ${task}：${member.initiative}、${id}`);
        } else member.initiative = id;
      }
    }
  }

  const focusPath = `${base}/focus.json`;
  const focusErrors = [];
  const focus = fs.existsSync(dir) ? json(focusPath, focusErrors) : emptyFocus;
  if (focus !== undefined) focusErrors.push(...checkFocus(focus, tasks, initiatives, duplicates));
  return { tasks, initiatives, focus, errors, focusErrors };
}

export function checkFocus(focus, tasks, initiatives, duplicates = new Set()) {
  if (!focus || (focus.initiative !== null && typeof focus.initiative !== 'string')
    || (focus.task !== null && typeof focus.task !== 'string')) {
    return ['focus.json：initiative 和 task 必须是 ID 或 null'];
  }
  const { initiative, task } = focus;
  const errors = [];
  if (initiative !== null && !initiatives.has(initiative)) errors.push(`focus.json：Initiative 不存在 ${initiative}`);
  if (task !== null && (!tasks.has(task) || duplicates.has(task))) errors.push(`focus.json：Task 缺失或不唯一 ${task}`);
  else if (task !== null && tasks.get(task).initiative !== initiative) errors.push(`focus.json：${task} 的 Initiative 归属与焦点不符`);
  return errors;
}

export function writeJson(file, value) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}
