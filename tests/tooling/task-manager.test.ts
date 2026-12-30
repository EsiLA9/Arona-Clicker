import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function withTaskFixture(check: (root: string) => void) {
  const artifacts = path.resolve('.test-artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  const root = fs.mkdtempSync(path.join(artifacts, 'task-manager-'));
  try {
    for (const relative of ['scripts/task-manager.mjs', 'scripts/work-structure.mjs', 'scripts/archive-docs.mjs', 'ai/guide/templates/execution-task.md']) {
      const target = path.join(root, relative);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.resolve(relative), target);
    }
    fs.mkdirSync(path.join(root, 'ai/plan'));
    fs.writeFileSync(path.join(root, 'ai/plan/00-index.md'), '| Task | 下一步 |\n| --- | --- |\n');
    check(root);
  } finally {
    if (path.dirname(root) !== artifacts) throw new Error('Unexpected task fixture path');
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function run(root: string, script: string, ...args: string[]) {
  return spawnSync(process.execPath, [`scripts/${script}.mjs`, ...args], { cwd: root, encoding: 'utf8' });
}

it('keeps Focus, completion and membership explicit through Task moves and archival', () => {
  withTaskFixture(root => {
    const task = (...args: string[]) => {
      const result = run(root, 'task-manager', ...args);
      expect(result.status, result.stderr).toBe(0);
      return result.stdout;
    };
    const plan = path.join(root, 'ai/plan');
    task('newInitiative', 'package', '作者工程');
    task('newInitiative', 'prototype', '零成员原型');
    task('focus', 'prototype');
    task('newTask', 'package-config', '配置');
    task('newTask', 'package-assets', '资产');
    task('newTask', 'other', '独立任务');
    task('addTask', 'package', 'task-0001');
    task('addTask', 'package', 'task-0002');
    expect(task('overview')).toContain('Focus · prototype');
    expect(task('overview')).toContain('prototype · 零成员原型 · active');
    fs.mkdirSync(path.join(plan, 'other-work'));
    const moved = path.join(plan, 'other-work/task-0001-renamed.md');
    fs.renameSync(path.join(plan, 'task-0001-package-config.md'), moved);
    expect(task('overview')).toContain('ai/plan/other-work/task-0001-renamed.md');

    task('focus', 'package', 'task-0001');
    for (const file of [moved, path.join(plan, 'task-0002-package-assets.md')]) {
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('状态：待处理', '状态：已完成'));
    }
    expect(task('overview')).toContain('Focus · package / task-0001');
    expect(task('overview')).toContain('package · 作者工程 · active');
    expect(run(root, 'task-manager', 'archive', 'task-0001').stderr).toContain('仍是公开焦点');
    expect(run(root, 'archive-docs', 'add', 'ai/plan/other-work').stderr).toContain('正式 Task 请使用');

    task('focus', '-', 'task-0003');
    expect(task('overview')).toContain('Focus · task-0003');
    expect(run(root, 'task-manager', 'archive', 'task-0001').stderr).toContain('仍属于 package');
    task('initiativeState', 'package', 'completed');
    task('removeTask', 'package', 'task-0001');
    expect(run(root, 'task-manager', 'archive', 'task-0001', '--from', 'missing').stderr).toContain('历史归属');
    expect(fs.existsSync(moved)).toBe(true);
    task('archive', 'task-0001', '--from', 'package');
    task('removeTask', 'package', 'task-0002');
    task('archive', 'task-0002', '--from', 'package');
    const membership = run(root, 'archive-docs', 'read', 'task-membership.json');
    expect(membership.status, membership.stderr).toBe(0);
    expect(JSON.parse(membership.stdout)).toEqual({ 'task-0001': ['package'], 'task-0002': ['package'] });
    expect(fs.readFileSync(path.join(plan, '00-index.md'), 'utf8')).not.toContain('task-0001');
    expect(task('overview')).not.toContain('task-0001');
    const duplicate = path.join(plan, 'task-0001-restored-under-new-name.md');
    fs.writeFileSync(duplicate, '# Restored\n\n状态：已完成\n');
    const blocked = run(root, 'task-manager', 'archive', 'task-0001');
    expect(blocked.status).toBe(1);
    expect(blocked.stderr).toContain('归档已有同编号 Task');
    expect(blocked.stderr.split('\\').join('/')).toContain('ai/plan/other-work/task-0001-renamed.md');
    expect(fs.existsSync(duplicate)).toBe(true);
    task('clearFocus');
    expect(task('overview')).toContain('Focus · 无公开焦点');
  });
});

it('reports duplicate IDs, duplicate ownership, missing members and invalid Focus while ignoring review material', () => {
  withTaskFixture(root => {
    const task = (...args: string[]) => run(root, 'task-manager', ...args);
    expect(task('newInitiative', 'first', '第一项').status).toBe(0);
    expect(task('newInitiative', 'second', '第二项').status).toBe(0);
    expect(task('newTask', 'claimed', '已登记').status).toBe(0);
    expect(task('newTask', 'duplicate', '重复号').status).toBe(0);
    expect(task('addTask', 'first', 'task-0001').status).toBe(0);

    const write = (file: string, content: string) => fs.writeFileSync(path.join(root, file), content);
    fs.mkdirSync(path.join(root, 'ai/initiatives/temp/retired'), { recursive: true });
    write('ai/initiatives/temp/retired/task-0002-review.md', '旧内容');
    write('ai/initiatives/temp/retired/initiative.json', '未审稿');
    write('ai/initiatives/focus.json', '\uFEFF{"initiative":null,"task":null}');
    expect(task('check').status).toBe(0);

    write('ai/initiatives/second/initiative.json', JSON.stringify({
      title: '第二项', state: 'active', tasks: ['task-0001', 'task-0099'],
    }));
    write('ai/plan/task-0002-copy.md', '# Task 0002\r\n\r\n状态：待处理\r\n');
    write('ai/initiatives/focus.json', '{"initiative":"first","task":"task-0002"}');
    const invalid = task('check');
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).toContain('Task 编号重复 task-0002');
    expect(invalid.stderr).toContain('Task 归属重复 task-0001');
    expect(invalid.stderr).toContain('"task-0099" 缺失');
    expect(invalid.stderr).toContain('focus.json：Task 缺失或不唯一 task-0002');
  });
});

it('generates the default construction specification with the allocated number and literal title', () => {
  withTaskFixture(root => {
    const title = '具体调整 $&';
    const result = run(root, 'task-manager', 'newTask', 'concrete-plan', title);
    expect(result.status, result.stderr).toBe(0);
    const task = fs.readFileSync(path.join(root, 'ai/plan/task-0001-concrete-plan.md'), 'utf8');
    expect(task).toContain(`# Task 0001 · ${title}`);
    expect(task).toContain('状态：待处理');
    expect(task.match(/^## .+$/gm)).toEqual([
      '## 1. 任务目标与范围', '## 2. 当前实现', '## 3. 目标设计', '## 4. 施工方案',
      '## 5. 依赖与施工边界', '## 6. 验收标准', '## 7. 工作项', '## 8. 施工记录',
    ]);
    expect(task).toMatch(/## 3\. 目标设计\r?\n\r?\n<!-- .+ -->/);
    expect(task).toMatch(/## 8\. 施工记录\r?\n\r?\n待施工。\s*$/);
    expect(fs.readFileSync(path.join(root, 'ai/plan/00-index.md'), 'utf8')).toContain(
      '| [[ai/plan/task-0001-concrete-plan]] | 补全施工规格 |');
    expect(result.stdout).toContain('已生成待补全骨架');
  });
});

it.each([
  { format: 'default', heading: '## 8. 施工记录', replacement: null },
  { format: 'moved to a subfolder', heading: '## 8. 施工记录', replacement: null, moved: true },
  { format: 'compact', heading: null, replacement: '# Task 0001 · 短任务\n\n状态：待处理\n\n## 改法与验收\n\n独立滚动。\n' },
  { format: 'legacy', heading: '## 相关文件与资料', replacement: '# Task：旧任务\n\n状态：待处理\n\n## 当前进展\n\n未开始。\n\n## 相关文件与资料\n' },
])('registers subtasks and archives the $format format without reusing its number', ({ heading, replacement, moved }) => {
  withTaskFixture(root => {
    const originalPath = 'ai/plan/task-0001-example.md';
    const rootIndex = 'ai/plan/00-index.md';
    const relative = moved ? 'ai/plan/other-work/task-0001-example.md' : originalPath;
    const file = path.join(root, relative);
    const index = path.join(root, moved ? 'ai/plan/other-work/task-index.md' : rootIndex);
    const task = (...args: string[]) => run(root, 'task-manager', ...args);

    expect(task('newTask', 'example', '施工示例').status).toBe(0);
    if (moved) {
      fs.mkdirSync(path.dirname(file));
      fs.renameSync(path.join(root, originalPath), file);
      const activeIndex = fs.readFileSync(path.join(root, rootIndex), 'utf8');
      fs.writeFileSync(index, activeIndex.replace('ai/plan/task-0001-example', 'ai/plan/other-work/task-0001-example'));
      fs.writeFileSync(path.join(root, rootIndex), activeIndex.split('\n').slice(0, 2).join('\n') + '\n');
    }
    const read = () => fs.readFileSync(file, 'utf8');
    if (replacement) fs.writeFileSync(file, replacement);
    const original = read();

    const pending = task('archive', 'task-0001');
    expect(pending.status).toBe(1);
    expect(pending.stderr).toContain('只归档已完成或已取消');
    expect(read()).toBe(original);

    expect(task('newSubtask', 'task-0001', '准备输入', '甲').status).toBe(0);
    expect(task('newSubtask', 'task-0001', '验证输出', '乙').status).toBe(0);
    const assigned = read();
    expect(assigned.match(/^## SubTasks$/gm)).toHaveLength(1);
    expect(assigned).toMatch(/\| ST-01 \| 准备输入 \| 甲 \| 待分派 \|\r?\n\| ST-02 \| 验证输出 \| 乙 \| 待分派 \|/);
    if (heading) {
      expect(assigned.indexOf('## SubTasks')).toBeLessThan(assigned.indexOf(heading));
    } else {
      expect(assigned.startsWith(original.trimEnd() + '\n\n## SubTasks')).toBe(true);
    }

    const parentDone = assigned.replace('状态：待处理', '状态：已完成');
    fs.writeFileSync(file, parentDone);
    const blocked = task('archive', 'task-0001');
    expect(blocked.status).toBe(1);
    expect(blocked.stderr).toContain('仍有待分派');
    expect(read()).toBe(parentDone);
    expect(fs.readFileSync(index, 'utf8')).toContain('task-0001-example');

    const complete = parentDone.replace(/待分派/g, '已完成');
    fs.writeFileSync(file, complete);
    const archived = task('archive', 'task-0001');
    expect(archived.status, archived.stderr).toBe(0);
    expect(fs.existsSync(file)).toBe(false);
    expect(fs.readFileSync(index, 'utf8')).not.toContain('task-0001-example');
    expect(run(root, 'archive-docs', 'read', relative).stdout).toBe(complete);

    expect(task('newTask', 'next-task', '后续任务').status).toBe(0);
    expect(fs.existsSync(path.join(root, 'ai/plan/task-0002-next-task.md'))).toBe(true);
  });
});
