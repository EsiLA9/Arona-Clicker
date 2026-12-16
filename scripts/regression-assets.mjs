import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const assetRoots = ['tests', 'tools'];
const isSuite = name => /^(tests|tools)\/.+\.test\.ts$/.test(name);
const names = value => value.split('\0').filter(Boolean);
const skippedDirs = new Set(['.git', 'node_modules', 'dist', 'web-dist']);

function invoke(root, command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

function output(result, action, exits = [0]) {
  if (!exits.includes(result.status)) throw new Error(action + ' failed:\n' + (result.stderr || result.stdout || result.signal));
  return result.stdout;
}

function git(root, args, options) {
  return output(invoke(root, 'git', args, options), 'git ' + args[0]);
}

function relativeName(root, file) {
  if (typeof file !== 'string' || !file) throw new Error('Missing file path from Vitest');
  const rel = path.relative(root, path.resolve(root, file));
  if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) {
    throw new Error('Vitest included a file outside the repository');
  }
  return rel.split(path.sep).join('/');
}

function onDisk(root, dir = '', collected = []) {
  const current = path.join(root, dir);
  if (!existsSync(current)) return collected;
  if (!lstatSync(current).isDirectory()) return collected;
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    const rel = dir + '/' + entry.name;
    if (entry.isDirectory() && !skippedDirs.has(entry.name)) onDisk(root, rel, collected);
    else if (!entry.isDirectory() && isSuite(rel)) collected.push(rel);
  }
  return collected;
}

function ignoreRules(root, paths) {
  if (!paths.length) return new Map();
  const result = invoke(root, 'git', ['check-ignore', '--no-index', '--stdin', '-z', '-v'], {
    input: paths.join('\0') + '\0',
  });
  const parts = output(result, 'git check-ignore', [0, 1]).split('\0').slice(0, -1);
  if (parts.length % 4 !== 0) throw new Error('Malformed git check-ignore response');
  const rules = new Map();
  for (let i = 0; i < parts.length; i += 4) {
    const [source, line, pattern, pathname] = parts.slice(i, i + 4);
    if (!pattern || pattern.startsWith('!')) continue;
    const from = path.isAbsolute(source) ? '(external ignore configuration)' : source;
    rules.set(pathname, { source: from, line: Number(line), pattern });
  }
  return rules;
}

export function buildInventory(root, vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs')) {
  if (git(root, ['rev-parse', '--show-prefix']).trim()) throw new Error('Use the Git repository root');
  const discovery = JSON.parse(output(invoke(root, process.execPath, [vitest, 'list', '--filesOnly', '--json']), 'Vitest file discovery'));
  if (!Array.isArray(discovery)) throw new Error('Malformed Vitest file discovery');
  const discovered = new Set();
  for (const entry of discovery) {
    const name = relativeName(root, entry.file);
    if (discovered.has(name)) throw new Error('Duplicate discovered suite: ' + name);
    discovered.add(name);
  }

  const tracked = new Set(names(git(root, ['ls-files', '--cached', '-z', '--', ...assetRoots])).filter(isSuite));
  const physical = new Set(assetRoots.flatMap(dir => onDisk(root, dir)));
  const all = [...new Set([...tracked, ...physical, ...discovered])].sort();
  const ignored = ignoreRules(root, all);
  const suites = all.map(suitePath => {
    const file = path.join(root, suitePath);
    const safe = physical.has(suitePath) && lstatSync(file).isFile();
    return {
      suitePath,
      fileDigest: safe ? createHash('sha256').update(readFileSync(file)).digest('hex') : null,
      tracked: tracked.has(suitePath),
      physical: physical.has(suitePath),
      ignoredByRule: ignored.get(suitePath) ?? null,
      discovered: discovered.has(suitePath),
    };
  });
  const counts = Object.fromEntries(assetRoots.map(dir => {
    const rows = suites.filter(row => row.suitePath.startsWith(dir + '/'));
    return [dir, {
      tracked: rows.filter(row => row.tracked).length,
      physical: rows.filter(row => row.physical).length,
      ignoredUntracked: rows.filter(row => row.ignoredByRule && !row.tracked).length,
      trackedButMatchedByIgnoreRule: rows.filter(row => row.ignoredByRule && row.tracked).length,
      discovered: rows.filter(row => row.discovered).length,
    }];
  }));
  return {
    version: 1,
    commit: git(root, ['rev-parse', 'HEAD']).trim(),
    tree: git(root, ['rev-parse', 'HEAD^{tree}']).trim(),
    counts,
    suites,
  };
}

export function enrollmentIssues(inventory) {
  const issues = [];
  if (!inventory.suites.length) issues.push('No regression suites in the inventory');
  for (const row of inventory.suites) {
    if (!row.tracked) issues.push(row.suitePath + ' is not Git-tracked' + (row.ignoredByRule ? ' (ignore rule: ' + row.ignoredByRule.pattern + ')' : ''));
    if (!row.fileDigest) issues.push(row.suitePath + ' is not a regular test file in the checkout');
    if (!row.discovered) issues.push(row.suitePath + ' was not discovered by Vitest');
  }
  return issues;
}

export function assessRun(root, suites, result) {
  if (!Array.isArray(result?.testResults)) throw new Error('Vitest did not generate a valid test execution report');
  const observations = new Map();
  const issues = [];
  if (result.success === false) issues.push('Vitest recorded an unsuccessful run');
  for (const file of result.testResults) {
    const suitePath = relativeName(root, file.name);
    if (observations.has(suitePath)) issues.push(suitePath + ' is duplicated in the execution report');
    const assertionResults = file.assertionResults ?? [];
    const run = assertionResults.filter(test => test.status === 'passed' || test.status === 'failed').length;
    observations.set(suitePath, {
      result: file.status,
      ran: run,
      passed: assertionResults.filter(test => test.status === 'passed').length,
      failed: assertionResults.filter(test => test.status === 'failed').length,
      nonExecuted: assertionResults.length - run,
      interrupted: assertionResults.filter(test => !['passed', 'failed', 'skipped', 'todo'].includes(test.status)).length,
    });
  }
  for (const row of suites) {
    const observation = observations.get(row.suitePath);
    if (!observation) issues.push(row.suitePath + ' is missing from the execution report');
    else if (!observation.ran) issues.push(row.suitePath + ' has no executed assertions (skipped, empty or blocked during loading)');
    else {
      if (observation.result !== 'passed' || observation.failed) issues.push(row.suitePath + ' failed');
      // Vitest 2 emits pending for assertions left running when a worker is terminated.
      if (observation.interrupted) issues.push(row.suitePath + ' has ' + observation.interrupted + ' unfinished or unknown assertions');
    }
  }
  const expected = new Set(suites.map(row => row.suitePath));
  for (const extra of observations.keys()) {
    if (!expected.has(extra)) issues.push(extra + ' was executed but was not enrolled');
  }
  return {
    issues,
    suites: suites.map(row => ({ ...row, executed: observations.get(row.suitePath) ?? null })),
  };
}

function main(args) {
  const inventoryOnly = args[0] === '--inventory';
  const run = args.length === 1 && args[0] === '--run';
  const options = new Map();
  for (let i = 1; inventoryOnly && i < args.length; i += 2) {
    if (!['--root', '--report'].includes(args[i]) || !args[i + 1] || args[i + 1].startsWith('--') || options.has(args[i])) {
      throw new Error('Invalid inventory option: ' + args[i]);
    }
    options.set(args[i], args[i + 1]);
  }
  if (!run && args.length && !inventoryOnly) {
    throw new Error('Usage: node scripts/regression-assets.mjs [--inventory [--root <checkout>] [--report <local JSON>] | --run]');
  }
  const root = options.has('--root') ? path.resolve(options.get('--root')) : path.resolve(projectRoot);
  const inventory = buildInventory(root);
  if (inventoryOnly) {
    if (!options.has('--report')) console.log(JSON.stringify(inventory, null, 2));
    else {
      // This is useful reconciliation input, not proof that the report was produced from these bytes.
      const file = path.resolve(root, options.get('--report'));
      const result = assessRun(root, inventory.suites, JSON.parse(readFileSync(file, 'utf8')));
      console.log(JSON.stringify({ ...inventory, importedReport: true, ...result }, null, 2));
    }
    return;
  }
  const issues = enrollmentIssues(inventory);
  if (!issues.length && run) {
    // Confirm a clean source/index, plus no ignored helpers under the test root.
    // Perform final acceptance in a new clone; Git status alone does not inspect private assets elsewhere.
    if (git(root, ['status', '--porcelain=v1', '--untracked-files=normal']).trim()) issues.push('Run execution evidence from a clean, committed checkout');
    const extras = names(git(root, ['ls-files', '--others', '-z', '--', 'tests']));
    for (const file of extras) issues.push(file + ' is an untracked test asset; use a clean clone');
  }
  if (!issues.length && run) {
    const artifactRoot = path.join(root, '.test-artifacts');
    mkdirSync(artifactRoot, { recursive: true });
    const reportDir = mkdtempSync(path.join(artifactRoot, 'regression-assets-'));
    const resultFile = path.join(reportDir, 'vitest.json');
    const execution = invoke(root, process.execPath, [
      path.join(root, 'scripts', 'run-tests.mjs'),
      '--reporter=default', '--reporter=json', '--outputFile.json=' + resultFile,
      '--minWorkers=1', '--maxWorkers=1',
    ], { stdio: 'inherit' });
    if (execution.status !== 0) issues.push('The standard test runner failed');
    const result = existsSync(resultFile)
      ? assessRun(root, inventory.suites, JSON.parse(readFileSync(resultFile, 'utf8')))
      : { issues: ['Missing Vitest execution report'], suites: inventory.suites };
    issues.push(...result.issues);
    if (git(root, ['status', '--porcelain=v1', '--untracked-files=normal']).trim()) issues.push('The test run changed the candidate worktree');
    writeFileSync(path.join(reportDir, 'inventory.json'), JSON.stringify({
      ...inventory, platform: process.platform, node: process.version, suites: result.suites, issues,
    }, null, 2) + '\n');
    console.log('Regression execution inventory: ' + path.relative(root, reportDir).split(path.sep).join('/') + '/inventory.json');
  }
  if (issues.length) throw new Error('Regression assets did not pass the clean-clone gate:\n- ' + issues.join('\n- '));
  console.log(inventory.suites.length + ' regression suites tracked and discovered' + (run ? ', with executed assertions' : '') + '.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
