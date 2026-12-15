import type { PackManifest } from './manifest';

export interface DependencyIssue {
  code: 'dependency.missing' | 'dependency.cycle' | 'mod.conflict';
  modName: string;
  message: string;
}

/** Visit dependencies in configuration order. Leave an already valid order untouched. */
export function dependencyOrder<T>(inputs: readonly T[], manifestOf: (input: T) => PackManifest) {
  const issues: DependencyIssue[] = [];
  const selected = new Map<string, T>();
  for (const input of inputs) {
    const { modName } = manifestOf(input);
    if (selected.has(modName)) issues.push({ code: 'mod.conflict', modName, message: '启用集存在 modName 冲突：' + modName });
    else selected.set(modName, input);
  }
  const rank = new Map([...selected.keys()].map((name, index) => [name, index]));
  const visited = new Set<string>();
  const ordered: T[] = [];
  const path: string[] = [];
  const active = new Set<string>();
  function visit(modName: string): void {
    if (visited.has(modName)) return;
    if (active.has(modName)) {
      const cycle = [...path.slice(path.indexOf(modName)), modName];
      issues.push({ code: 'dependency.cycle', modName, message: '数据包依赖存在循环：' + cycle.join(' → ') });
      return;
    }
    active.add(modName);
    path.push(modName);
    const deps = new Set(manifestOf(selected.get(modName)!).dependencies);
    for (const dep of [...deps].sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))) {
      if (!selected.has(dep)) issues.push({ code: 'dependency.missing', modName, message: modName + ' 缺少启用依赖：' + dep });
      else visit(dep);
    }
    path.pop();
    active.delete(modName);
    visited.add(modName);
    ordered.push(selected.get(modName)!);
  }
  for (const name of selected.keys()) visit(name);
  return { issues, ordered: issues.some(issue => issue.code === 'mod.conflict') ? [...inputs] : ordered };
}
