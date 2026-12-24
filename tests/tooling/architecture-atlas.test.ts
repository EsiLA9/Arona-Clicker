import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function fixture(files: Record<string, string>, check: (root: string) => void) {
  const artifacts = path.resolve('.test-artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  const root = fs.mkdtempSync(path.join(artifacts, 'architecture-fixture-'));
  try {
    const config = JSON.stringify({ compilerOptions: { module: 'ESNext', moduleResolution: 'bundler', baseUrl: '.', paths: { '@features/*': ['src/features/*'] } } });
    for (const [name, content] of Object.entries({ 'tsconfig.json': config, ...files })) {
      const target = path.join(root, name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
    check(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function inspect(root: string, expression: string) {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { buildAtlas } from './scripts/architecture/atlas.mjs';
     import { evaluateRatchet, initialRatchet, pruneRatchet } from './scripts/architecture/ratchet.mjs';
     const atlas = buildAtlas(process.argv[1]);
     console.log(JSON.stringify(${expression}));`, root], { encoding: 'utf8' });
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(result.stdout);
}

it('resolves aliases, directory barrels, mixed exports and same basename without merging distinct nodes', () => {
  fixture({
    'src/features/left/index.ts': 'export { token, type Token } from "./model";',
    'src/features/left/model.ts': 'export const token = 1; export type Token = number;',
    'src/features/right/model.ts': 'export const token = 2;',
    'src/client.ts': 'import {token, type Token} from "@features/left";\nimport {token as other} from "./features/right/model";\nconst later = import("./features/right/model");\nimport type { Thing } from "./definition";\nimport unknown from "./missing";\nimport("./asset.css");',
    'src/definition.d.ts': 'export interface Thing { value: number }',
    'src/asset.css': 'body {}',
    'tests/test.ts': 'import "../src/client";',
    'prototypes/p.ts': 'export const example = 1;',
  }, root => {
    const atlas = inspect(root, 'atlas');
    expect(atlas.graphs.product.files).toBe(4);
    expect(atlas.graphs.test.files).toBe(1);
    expect(atlas.graphs.prototype.files).toBe(1);
    expect(atlas.edges).toEqual(expect.arrayContaining([
      expect.objectContaining({ from: 'src/client.ts', to: 'src/features/left/index.ts', kind: 'mixed', line: 1 }),
      expect.objectContaining({ from: 'src/features/left/index.ts', to: 'src/features/left/model.ts', kind: 'mixed', syntax: 're-export' }),
      expect.objectContaining({ from: 'src/client.ts', to: 'src/features/right/model.ts', kind: 'dynamic' }),
      expect.objectContaining({ from: 'src/client.ts', to: 'src/definition.d.ts', kind: 'type' }),
      expect.objectContaining({ from: 'src/client.ts', specifier: './missing', resolution: 'unresolved-local' }),
      expect.objectContaining({ from: 'src/client.ts', to: 'src/asset.css', resolution: 'non-ts' }),
    ]));
  });
});

it('separates type-only circuits and high fan-in from value cycles', () => {
  fixture({
    'src/a.ts': 'import type { B } from "./b"; export type A = { b?: B }',
    'src/b.ts': 'import {type A} from "./a"; export type B = { a?: A }',
    'src/hub.ts': 'export const leaf = 1;',
    'src/left.ts': 'export { leaf } from "./hub";',
    'src/right.ts': 'export { leaf } from "./hub";',
    'src/top.ts': 'export { leaf } from "./hub";',
    'src/declaration.d.ts': 'import { leaf } from "./hub"; export type Leaf = typeof leaf;',
    'src/engine/def-factory/factory.ts': 'import { leaf } from "../../hub"; export const factory = () => leaf;',
  }, root => {
    const { atlas, result } = inspect(root, '({ atlas, result: evaluateRatchet(atlas, initialRatchet(atlas)) })');
    expect(atlas.graphs.product.value).toHaveLength(0);
    expect(atlas.graphs.product.mixed[0].members).toEqual(['src/a.ts', 'src/b.ts']);
    expect(atlas.files.find((f: { path: string }) => f.path === 'src/hub.ts').fanIn).toBe(5);
    expect(result.violations).toHaveLength(0);
  });
});

it('rejects value-cycle recurrence and new contract/alias crossing, pruning only removed exemptions', () => {
  fixture({
    'src/a.ts': 'import {b} from "./b"; export const a = () => b;',
    'src/b.ts': 'import {a} from "./a"; export const b = () => a;',
    'src/engine/contracts/new.ts': 'import type { Runtime } from "../runtime/implementation"; export interface X { r: Runtime }',
    'src/engine/runtime/implementation.ts': 'export interface Runtime {}',
    'src/engine/core/id.ts': 'import { leaf } from "@features/leaf"; export const id = leaf;',
    'src/features/leaf.ts': 'export const leaf = 1;',
  }, root => {
    const result = inspect(root, 'evaluateRatchet(atlas, { allowedBoundary: [], mixedCycles: [] })');
    expect(result.violations).toEqual(expect.arrayContaining([
      expect.objectContaining({ reason: 'Static value cycle', cycle: [
        expect.objectContaining({ from: 'src/a.ts', to: 'src/b.ts', line: 1 }),
        expect.objectContaining({ from: 'src/b.ts', to: 'src/a.ts', line: 1 }),
      ] }),
      expect.objectContaining({ reason: 'Contract must not depend on implementation', edge: expect.objectContaining({ from: 'src/engine/contracts/new.ts' }) }),
      expect.objectContaining({ reason: 'Foundation core must not depend on higher implementation' }),
    ]));
    const pruned = inspect(root, 'pruneRatchet(atlas, { allowedBoundary: ["removed"], mixedCycles: ["removed"] })');
    expect(pruned.allowedBoundary).toEqual([]);
    expect(pruned.mixedCycles).toEqual([]);
  });
});
