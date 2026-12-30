import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { add as addToArchive } from './archive-docs.mjs';
import { archiveTaskId, checkFocus, emptyFocus, initiativeId, initiativeStates, readWork, taskFiles, taskName, taskState, writeJson } from './work-structure.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const planDir = path.join(root, 'ai/plan');
const indexPath = path.join(planDir, '00-index.md');
const templatePath = path.join(root, 'ai/guide/templates/execution-task.md');
const archivePath = path.join(root, 'ai/archive/history.zip');
const initiativesDir = path.join(root, 'ai/initiatives');
const focusPath = path.join(initiativesDir, 'focus.json');
const usage = `本地 Task 管理：
  npm run task -- newTask <slug> <标题>
  npm run task -- newSubtask <task-id> <范围> <负责人>
  npm run task -- archive <task-id> [--from <initiative-id>]
  npm run task -- newInitiative <id> <标题>
  npm run task -- addTask|removeTask <initiative-id> <task-id>
  npm run task -- initiativeState <initiative-id> <active|deferred|completed|retired>
  npm run task -- focus <initiative-id|-> [task-id]
  npm run task -- clearFocus
  npm run task -- overview|check

Task 与 SubTask 内容保存在 ai/plan Markdown；归档复用 archive:docs。
newTask 生成默认施工规格骨架；交付前按 ai/guide/task-workflow.md 补全内容。`;

function fail(message) {
  throw new Error(message);
}

function cleanField(value, label) {
  const clean = value?.trim();
  if (!clean || /[\r\n|]/.test(clean)) fail(`${label}不能为空，也不能包含换行或 |。`);
  return clean;
}

async function usedTaskIds() {
  const ids = new Set();
  for (const file of taskFiles(root)) {
    ids.add(Number(path.basename(file).split('-')[1]));
  }
  if (fs.existsSync(archivePath)) {
    const zip = await JSZip.loadAsync(fs.readFileSync(archivePath), { checkCRC32: true });
    for (const name of Object.keys(zip.files)) {
      const id = archiveTaskId(name);
      const legacy = name.match(/^ai\/plan\/(?:[^/]+\/)*task-(\d+)-[^/]+\.md$/);
      if (id || legacy) ids.add(Number(id ? id.slice(5) : legacy[1]));
    }
  }
  return ids;
}

function taskFile(taskId) {
  const matches = taskFiles(root).filter(file => taskName.exec(path.basename(file))[1] === taskId);
  if (matches.length !== 1) fail(`${taskId} 必须唯一匹配一个活动 Task 文件，当前匹配 ${matches.length} 个。`);
  return path.join(root, matches[0]);
}

function lineEnding(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function addIndexRow(index, row, newline) {
  const lines = index.split(/\r?\n/);
  const header = lines.findIndex(line => /^\|\s*Task\s*\|\s*下一步\s*\|/.test(line));
  if (header < 0 || !/^\|\s*-+/.test(lines[header + 1] ?? '')) fail('活动索引没有识别到 Task 表格。');
  lines.splice(header + 2, 0, row);
  return lines.join(newline);
}

async function newTask(args) {
  if (args.length !== 2) fail(usage);
  const slug = args[0];
  const title = cleanField(args[1], '标题');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail('slug 只允许小写英文、数字和单个连字符。');

  const ids = await usedTaskIds();
  const id = `task-${String(Math.max(0, ...ids) + 1).padStart(4, '0')}`;
  const fileName = `${id}-${slug}.md`;
  const filePath = path.join(planDir, fileName);
  if (fs.existsSync(filePath)) fail(`目标文件已存在：ai/plan/${fileName}`);

  const template = fs.readFileSync(templatePath, 'utf8');
  const body = template.match(/```markdown\r?\n([\s\S]*?)\r?\n```/)?.[1];
  if (!body) fail('Task 模板中没有 Markdown 模板区块。');
  const titleMarker = '# Task XXXX · 任务名称';
  if (body.split(/\r?\n/, 1)[0] !== titleMarker) fail('Task 模板缺少默认标题行。');
  const document = body.replace(titleMarker, () => `# Task ${id.slice(5)} · ${title}`) + lineEnding(body);

  let index = fs.readFileSync(indexPath, 'utf8');
  const indexNewline = lineEnding(index);
  index = addIndexRow(index, `| [[ai/plan/${id}-${slug}]] | 补全施工规格 |`, indexNewline);
  fs.writeFileSync(filePath, document, { flag: 'wx' });
  try {
    fs.writeFileSync(indexPath, index);
  } catch (error) {
    fs.unlinkSync(filePath);
    throw error;
  }
  console.log(`已创建 ${id}：ai/plan/${fileName}`);
  console.log('已生成待补全骨架；交付前按 ai/guide/task-workflow.md 补全施工规格并删除填写提示。');
}

function ensureSubtasksSection(text, newline) {
  if (/^## SubTasks[ \t]*\r?$/m.test(text)) return text;
  const section = `## SubTasks${newline}${newline}| ID | 范围 | 负责人 | 状态 |${newline}| --- | --- | --- | --- |${newline}${newline}`;
  const anchor = /^## (?:\d+\. )?施工记录[ \t]*\r?$/m.exec(text)
    ?? /^## 相关文件与资料[ \t]*\r?$/m.exec(text);
  if (!anchor) return `${text.trimEnd()}${newline}${newline}${section}`;
  return `${text.slice(0, anchor.index).trimEnd()}${newline}${newline}${section}${text.slice(anchor.index)}`;
}

function newSubtask(args) {
  if (args.length !== 3) fail(usage);
  const [taskId, scope, owner] = args;
  if (!/^task-\d+$/.test(taskId)) fail('Task ID 格式应为 task-编号。');
  const cleanScope = cleanField(scope, '范围');
  const cleanOwner = cleanField(owner, '负责人');
  const filePath = taskFile(taskId);
  const original = fs.readFileSync(filePath, 'utf8');
  const newline = lineEnding(original);
  const document = ensureSubtasksSection(original, newline);
  const ids = [...document.matchAll(/\bST-(\d+)\b/g)].map(([, number]) => Number(number));
  const id = `ST-${String(Math.max(0, ...ids) + 1).padStart(2, '0')}`;
  const lines = document.split(/\r?\n/);
  const header = lines.findIndex(line => line.trim() === '## SubTasks');
  let end = lines.findIndex((line, index) => index > header && /^##\s/.test(line));
  if (end < 0) end = lines.length;
  const tableHeader = lines.findIndex((line, index) => index > header && index < end && /^\|\s*ID\s*\|/.test(line));
  if (tableHeader < 0) fail('SubTasks 区域没有识别到编号表格。');
  let insertAt = tableHeader + 2;
  while (insertAt < end && /^\|\s*ST-\d+\s*\|/.test(lines[insertAt])) insertAt++;
  lines.splice(insertAt, 0, `| ${id} | ${cleanScope} | ${cleanOwner} | 待分派 |`);
  fs.writeFileSync(filePath, lines.join(newline));
  console.log(`已登记 ${id}：${taskId} / ${scope} / ${owner}`);
}

async function archiveTask(args) {
  const [taskId, flag, formerInitiative] = args;
  if (!/^task-\d{4,}$/.test(taskId) || (args.length !== 1 && !(args.length === 3 && flag === '--from'))) fail(usage);
  const filePath = taskFile(taskId);
  const work = checkedWork();
  const owner = work.tasks.get(taskId).initiative;
  if (work.focus.task === taskId) fail(`${taskId} 仍是公开焦点，请先切换或清除 Focus。`);
  if (owner) fail(`${taskId} 仍属于 ${owner}，请先明确移除成员（removeTask）。`);
  if (formerInitiative !== undefined && (formerInitiative.length > 120 || !work.initiatives.has(formerInitiative))) {
    fail(`历史归属必须指向已有 Initiative，ID 最长 120 字符：${formerInitiative}`);
  }
  const relative = path.relative(root, filePath).split(path.sep).join('/');
  const task = fs.readFileSync(filePath, 'utf8');
  const status = taskState(task);
  if (status !== '已完成' && status !== '已取消') {
    fail(`只归档已完成或已取消的 Task；当前状态为“${status || '未填写'}”。`);
  }
  const taskLines = task.split(/\r?\n/);
  const subtaskHeader = taskLines.findIndex(line => line.trim() === '## SubTasks');
  let subtaskEnd = subtaskHeader < 0 ? -1 : taskLines.findIndex((line, index) => index > subtaskHeader && /^##\s/.test(line));
  if (subtaskHeader >= 0 && subtaskEnd < 0) subtaskEnd = taskLines.length;
  const unfinishedSubtask = subtaskHeader >= 0 && taskLines.slice(subtaskHeader + 1, subtaskEnd).some(line => {
    if (!/^\|\s*ST-\d+\s*\|/.test(line)) return false;
    const state = line.split('|').at(-2)?.trim() ?? '';
    return /(待|进行中|受阻|blocked|in progress)/i.test(state);
  });
  if (unfinishedSubtask) fail('仍有待分派、进行中或受阻的 SubTask，不能归档。');

  const indexFiles = [indexPath];
  for (const entry of fs.readdirSync(planDir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile() && entry.name === 'task-index.md') indexFiles.push(path.join(entry.parentPath ?? entry.path, entry.name));
  }
  const row = new RegExp(`^\\|\\s*\\[\\[(?:[^\\]\\r\\n|]+/)?${taskId}-`);
  const updates = indexFiles.flatMap(file => {
    const index = fs.readFileSync(file, 'utf8');
    const updated = index.split(/\r?\n/).filter(line => !row.test(line)).join(lineEnding(index));
    return updated === index ? [] : [{ file, updated }];
  });
  await addToArchive([relative], { task: true, formerInitiative });
  for (const { file, updated } of updates) fs.writeFileSync(file, updated);
  console.log(`已归档 ${taskId}，并从活动索引移除。请检查正文中的旧 WikiLink 引用。`);
}

function checkedWork({ ignoreFocus = false } = {}) {
  const work = readWork(root);
  const errors = ignoreFocus ? work.errors : [...work.errors, ...work.focusErrors];
  if (errors.length) fail(errors.join('\n'));
  return work;
}

function newInitiative(args) {
  const [id, title] = args;
  if (args.length !== 2 || !initiativeId.test(id) || id === 'temp') fail(usage);
  const name = cleanField(title, '标题');
  const directory = path.join(initiativesDir, id);
  fs.mkdirSync(initiativesDir, { recursive: true });
  fs.mkdirSync(directory);
  try {
    fs.writeFileSync(path.join(directory, 'README.md'), `# ${name}\n\n写下为什么开始这项工作、希望谁最终能做什么，以及怎样判断达到了目的。\n`);
    writeJson(path.join(directory, 'initiative.json'), { title: name, state: 'active', tasks: [] });
    if (!fs.existsSync(focusPath)) fs.writeFileSync(focusPath, JSON.stringify(emptyFocus, null, 2) + '\n', { flag: 'wx' });
  } catch (error) {
    for (const file of ['README.md', 'initiative.json']) fs.rmSync(path.join(directory, file), { force: true });
    fs.rmdirSync(directory);
    throw error;
  }
  console.log(`已创建 Initiative ${id}。`);
}

function updateInitiative(command, args) {
  if (args.length !== 2) fail(usage);
  const [id, value] = args;
  const work = checkedWork();
  const initiative = work.initiatives.get(id);
  if (!initiative) fail(`Initiative 不存在：${id}`);
  const { title, state, tasks } = initiative;
  const next = { title, state, tasks };
  if (command === 'initiativeState') {
    if (!initiativeStates.includes(value)) fail(`Initiative 状态必须是 ${initiativeStates.join('、')}`);
    next.state = value;
  } else {
    const task = work.tasks.get(value);
    if (!task) fail(`活动 Task 不存在：${value}`);
    if (command === 'addTask') {
      if (task.initiative) fail(`${value} 已属于 ${task.initiative}。`);
      if (work.focus.task === value) fail('请先切换或清除该 Task 的 Focus。');
      next.tasks = [...tasks, value];
    } else {
      if (task.initiative !== id) fail(`${value} 不属于 ${id}。`);
      if (work.focus.task === value) fail('请先切换或清除该 Task 的 Focus。');
      next.tasks = tasks.filter(taskId => taskId !== value);
    }
  }
  writeJson(path.join(initiativesDir, id, 'initiative.json'), next);
  console.log(`已更新 Initiative ${id}。`);
}

function setFocus(command, args) {
  if (command === 'clearFocus' ? args.length !== 0 : (args.length < 1 || args.length > 2 || (args[0] === '-' && args.length !== 2))) fail(usage);
  const work = checkedWork({ ignoreFocus: true });
  const focus = command === 'clearFocus' ? emptyFocus : { initiative: args[0] === '-' ? null : args[0], task: args[1] ?? null };
  const errors = checkFocus(focus, work.tasks, work.initiatives);
  if (errors.length) fail(errors.join('\n'));
  fs.mkdirSync(initiativesDir, { recursive: true });
  writeJson(focusPath, focus);
  console.log(JSON.stringify(focus));
}

function overview(work) {
  const { focus, initiatives, tasks } = work;
  console.log(`Focus · ${[focus.initiative, focus.task].filter(Boolean).join(' / ') || '无公开焦点'}`);
  for (const [label, states] of [['当前 Initiative', ['active', 'deferred']], ['已结项或退役 Initiative', ['completed', 'retired']]]) {
    console.log(label);
    for (const [id, initiative] of initiatives) {
      if (!states.includes(initiative.state)) continue;
      console.log(`${id} · ${initiative.title} · ${initiative.state}`);
      for (const taskId of initiative.tasks) console.log(`  ${taskId} · ${tasks.get(taskId).status} · ${tasks.get(taskId).path}`);
    }
  }
  console.log('未归组 Task');
  for (const [id, task] of tasks) {
    if (!task.initiative) console.log(`  ${id} · ${task.status} · ${task.path}`);
  }
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === '--help') console.log(usage);
  else if (command === 'check' && !args.length) {
    checkedWork();
    console.log('Initiative、Task 与 Focus 一致。');
  } else if (command === 'overview' && !args.length) overview(checkedWork());
  else {
    const lock = path.join(planDir, '.task-manager.lock');
    const handle = fs.openSync(lock, 'wx');
    try {
      if (command === 'newTask') await newTask(args);
      else if (command === 'newSubtask') newSubtask(args);
      else if (command === 'archive') await archiveTask(args);
      else if (command === 'retire') {
        const { retire } = await import('./retire-work.mjs');
        await retire(args[0], args[1], JSON.parse(fs.readFileSync(0, 'utf8')));
      }
      else if (command === 'newInitiative') newInitiative(args);
      else if (['addTask', 'removeTask', 'initiativeState'].includes(command)) updateInitiative(command, args);
      else if (['focus', 'clearFocus'].includes(command)) setFocus(command, args);
      else fail(usage);
    } finally {
      fs.closeSync(handle);
      fs.unlinkSync(lock);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
