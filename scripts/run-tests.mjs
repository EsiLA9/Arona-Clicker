import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTestOutput } from './test-output-summary.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const artifactDir = path.join(projectRoot, '.test-artifacts');
const label = process.env.AC_TEST_ARTIFACT || 'latest';
if (!/^[a-z0-9_-]+$/i.test(label)) throw new Error('Invalid test artifact label');
const logName = `.test-artifacts/${label}.log`;
const summaryName = `.test-artifacts/${label}-summary.json`;
const logFile = path.join(artifactDir, label + '.log');
const summaryFile = path.join(artifactDir, label + '-summary.json');
const vitestCli = path.join(projectRoot, 'node_modules', 'vitest', 'vitest.mjs');

await mkdir(artifactDir, { recursive: true });
const log = createWriteStream(logFile, { flags: 'w' });
let spawnError;

function capture(chunk) {
  log.write(chunk);
}

const child = spawn(process.execPath, [vitestCli, 'run', ...process.argv.slice(2)], {
  cwd: projectRoot,
  stdio: ['inherit', 'pipe', 'pipe'],
});

child.stdout.on('data', capture);
child.stderr.on('data', capture);

child.once('error', error => { spawnError = error; });

child.once('close', async (code, signal) => {
  log.end();
  await new Promise(resolve => log.once('close', resolve));
  const output = await readFile(logFile, 'utf8');
  const parsed = parseTestOutput(output);
  const heapOutOfMemory = /FATAL ERROR: [^\r\n]*JavaScript heap out of memory|ERR_WORKER_OUT_OF_MEMORY/.test(output);
  const passed = code === 0 && !heapOutOfMemory;
  const result = {
    generatedAt: new Date().toISOString(),
    status: spawnError ? 'error' : passed ? 'passed' : 'failed',
    exitCode: code ?? null,
    signal: signal ?? null,
    heapOutOfMemory,
    ...parsed,
    fullLog: logName,
  };
  await writeFile(summaryFile, `${JSON.stringify(result, null, 2)}\n`, 'utf8');

  if (spawnError) {
    console.error(`Vitest could not start: ${spawnError.message}`);
    console.error('Summary: ' + summaryName);
    process.exitCode = 1;
    return;
  }

  const fileCounts = `${parsed.testFiles.passed} passed, ${parsed.testFiles.failed} failed`;
  const testCounts = `${parsed.tests.passed} passed, ${parsed.tests.failed} failed`;
  const unreported = [
    parsed.testFiles.unreported && `${parsed.testFiles.unreported} files unreported`,
    parsed.tests.unreported && `${parsed.tests.unreported} tests unreported`,
    parsed.tests.skipped && `${parsed.tests.skipped} tests skipped`,
  ].filter(Boolean).join(', ');
  const errors = parsed.errors ? `, ${parsed.errors} worker/errors` : '';
  if (passed) {
    console.log(`Vitest passed. Files: ${fileCounts}; tests: ${testCounts}${unreported ? `; ${unreported}` : ''}${errors}.`);
    console.log('Summary: ' + summaryName);
    console.log('Full log: ' + logName);
    return;
  }

  console.error(`Vitest failed${signal ? ` (${signal})` : ` (exit ${code ?? 1})`}.`);
  if (heapOutOfMemory) console.error('A test process exhausted the Node.js heap.');
  console.error(`Files: ${fileCounts}; tests: ${testCounts}${unreported ? `; ${unreported}` : ''}${errors}.`);
  const failedFiles = [...new Set(parsed.failures.map(failure => failure.file).filter(Boolean))];
  if (failedFiles.length) console.error(`Failed files: ${failedFiles.slice(0, 8).join(', ')}`);
  if (parsed.omittedFailureCount) console.error(`Additional failures: ${parsed.omittedFailureCount}`);
  console.error('Summary: ' + summaryName);
  console.error('Full log: ' + logName);
  process.exitCode = code || 1;
});
