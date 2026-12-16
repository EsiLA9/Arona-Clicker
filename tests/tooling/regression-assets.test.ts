import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { assessRun, buildInventory, enrollmentIssues } from '../../scripts/regression-assets.mjs';

const vitestCli = fileURLToPath(new URL('../../node_modules/vitest/vitest.mjs', import.meta.url));

function setupRepo(files: Record<string, string>, check: (root: string) => void): void {
  const root = mkdtempSync(path.join(os.tmpdir(), 'arona-regression-assets-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      const file = path.join(root, name);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
    const git = (args: string[]) => {
      const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr || String(result.error));
    };
    git(['init', '--quiet']);
    git(['add', '.']);
    git(['-c', 'commit.gpgsign=false', '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'core.hooksPath=./nonexistent', 'commit', '--quiet', '-m', 'test fixture']);
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('reports an ignored discovered suite separately from a tracked undiscovered suite', () => {
  setupRepo({
    '.gitignore': 'tests/ignored/\n',
    'vitest.config.mjs': 'export default { test: { include: ["tests/active/**/*.test.ts", "tests/ignored/**/*.test.ts"] } };\n',
    'tests/active/基线.test.ts': 'test("tracked", () => {});\n',
    'tests/hidden/retired.test.ts': 'test("not in config", () => {});\n',
    'tests/ignored/source.test.ts': 'throw new Error("discovery must not run this file");\n',
  }, root => {
    const inventory = buildInventory(root, vitestCli);
    expect(inventory.counts.tests).toEqual({
      tracked: 2, physical: 3, ignoredUntracked: 1, trackedButMatchedByIgnoreRule: 0, discovered: 2,
    });
    expect(inventory.suites).toEqual(expect.arrayContaining([
      expect.objectContaining({ suitePath: 'tests/active/基线.test.ts', fileDigest: expect.stringMatching(/^[a-f0-9]{64}$/), tracked: true, discovered: true }),
      expect.objectContaining({ suitePath: 'tests/hidden/retired.test.ts', tracked: true, discovered: false }),
      expect.objectContaining({ suitePath: 'tests/ignored/source.test.ts', tracked: false, discovered: true, ignoredByRule: expect.objectContaining({ pattern: 'tests/ignored/' }) }),
    ]));
    expect(enrollmentIssues(inventory)).toEqual([
      'tests/hidden/retired.test.ts was not discovered by Vitest',
      'tests/ignored/source.test.ts is not Git-tracked (ignore rule: tests/ignored/)',
    ]);
  });
});

test('separates executed assertions, case skips, load failures and missing execution reports', () => {
  const root = process.cwd();
  const suites = [
    { suitePath: 'tests/live.test.ts' },
    { suitePath: 'tests/missing-fixture.test.ts' },
    { suitePath: 'tests/no-report.test.ts' },
    { suitePath: 'tests/worker-exited.test.ts' },
  ];
  const result = assessRun(root, suites, {
    success: false,
    testResults: [
      {
        name: path.join(root, 'tests/live.test.ts'), status: 'passed',
        assertionResults: [{ status: 'passed' }, { status: 'skipped' }],
      },
      { name: path.join(root, 'tests/missing-fixture.test.ts'), status: 'failed', assertionResults: [] },
      {
        name: path.join(root, 'tests/worker-exited.test.ts'), status: 'passed',
        assertionResults: [{ status: 'passed' }, { status: 'pending' }],
      },
    ],
  });
  expect(result.suites.map(row => row.executed)).toEqual([
    { result: 'passed', ran: 1, passed: 1, failed: 0, nonExecuted: 1, interrupted: 0 },
    { result: 'failed', ran: 0, passed: 0, failed: 0, nonExecuted: 0, interrupted: 0 },
    null,
    { result: 'passed', ran: 1, passed: 1, failed: 0, nonExecuted: 1, interrupted: 1 },
  ]);
  expect(result.issues).toEqual([
    'Vitest recorded an unsuccessful run',
    'tests/missing-fixture.test.ts has no executed assertions (skipped, empty or blocked during loading)',
    'tests/no-report.test.ts is missing from the execution report',
    'tests/worker-exited.test.ts has 1 unfinished or unknown assertions',
  ]);
});
