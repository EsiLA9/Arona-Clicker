import { lstat, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
process.stdout.on('error', error => {
  if (error.code === 'EPIPE') process.exit(0);
  throw error;
});

try {
  const { positionals: [command, input, ...extra], values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' }, by: { type: 'string' }, out: { type: 'string' },
      file: { type: 'string', multiple: true }, target: { type: 'string' },
      occurrence: { type: 'string', multiple: true }, rules: { type: 'string' },
      overrides: { type: 'string' }, effective: { type: 'boolean' },
      table: { type: 'string' }, id: { type: 'string' }, query: { type: 'string' },
      dependency: { type: 'string', multiple: true }, direction: { type: 'string' },
      package: { type: 'string' },
    },
  });
  if (values.help || !command) {
    process.stdout.write([
      'npm run datapack:layout -- inspect <目录|ZIP|JSON>',
      'npm run datapack:layout -- find <输入> [--table <表>] [--id <键>] [--query <名称或ID>] [--file <包内路径>] [--dependency <依赖输入>]… [--effective]',
      'npm run datapack:layout -- refs <输入> --table <表> --id <键> [--occurrence <声明标识>] [--package <查询范围标识>] [--direction in|out|both] [--dependency <依赖输入>]… [--effective]',
      'npm run datapack:layout -- split <输入> --by table|entity [--out <新目录或ZIP>]',
      'npm run datapack:layout -- merge <输入> [--file <路径>] [--occurrence <inspect 中的声明标识>] [--target <包内路径>] [--out <新目录或ZIP>]',
      'npm run datapack:layout -- group <输入> --by type|init|character|series|custom [--rules <规则JSON>] [--overrides <路径映射JSON>] [--out <新目录或ZIP>]',
      '规则 JSON 为数组，每项使用 path 目标路径，按 table、source 或 key 匹配。--out 省略时只预览。',
    ].join('\n') + '\n');
  } else {
    if (!input || extra.length) throw new Error('请提供一个输入路径。');
    const querying = command === 'find' || command === 'refs';
    const request = querying ? undefined : await layoutRequest(command, values);
    const server = await createServer({ root, configFile: false, optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
    try {
      const { readProject } = await server.ssrLoadModule('/src/data-services/datapack/project-source.ts');
      const sourceModule = await server.ssrLoadModule('/src/data-services/datapack/source.ts');
      const sourcePath = path.resolve(input);
      const source = await openSource(sourcePath, sourceModule);
      const project = await readProject(source);
      if (querying) {
        const { openProjectContentQuery } = await server.ssrLoadModule('/src/data-services/authoring/project-content-query.ts');
        const primary = await realpath(sourcePath);
        const seen = new Set([primary]);
        const inputs = [{ recordId:primary,label:project.manifest?.modName ?? path.basename(primary),project }];
        for (const input of values.dependency ?? []) {
          const absolute = await realpath(path.resolve(input));
          if (seen.has(absolute)) continue;
          const project = await readProject(await openSource(absolute, sourceModule));
          seen.add(absolute);
          inputs.push({recordId:absolute,label:project.manifest?.modName ?? path.basename(absolute),project});
        }
        const query = await openProjectContentQuery(inputs,values.effective ? 'selected' : 'declarations');
        try {
          const list = { view:values.effective && command==='find' ? 'effective' : 'declared',table:values.table,recordId:values.package };
          const base = query.list(list,{limit:1});
          if (base.status !== 'ok') throw new Error(base.reason);
          const { scope,coverage } = base;
          if (coverage.gaps.some(gap=>gap.code !== 'selection-unbound') || values.effective && !coverage.complete) process.exitCode = 2;
          const diagnostics = pages(page=>query.diagnostics(page));
          const sourcePathOf = row => row.source.path;
          const file = values.file?.[0];
          const needle = values.query?.trim().toLocaleLowerCase();
          let matching;
          if (command === 'find') {
            if ((values.file?.length ?? 0) > 1) throw new Error('find 只接受一个 --file。');
            matching = pages(page=>query.list(list,page)).filter(row =>
              (!values.id || row.key === values.id || row.ownKey === values.id)
              && (!file || sourcePathOf(row) === file)
              && (!needle || [row.name,row.key,row.table,sourcePathOf(row)].some(value=>value?.toLocaleLowerCase().includes(needle))));
            report({ scope,coverage,diagnostics,declarations:matching });
          } else {
            const direction = values.direction ?? 'both';
            if (!values.table || !values.id || !['in', 'out', 'both'].includes(direction)
              || (values.occurrence?.length ?? 0) > 1) throw new Error('refs 需要 --table 和 --id，方向为 in、out 或 both。');
            matching = pages(page=>query.candidates({table:values.table,key:values.id},page)).filter(row =>
              (!values.occurrence || row.at.occurrenceId === values.occurrence[0])
              && (!values.package || row.recordId === values.package));
            report({ scope,coverage,diagnostics,declarations:matching.map(row=>({ declaration:row,
              ...(direction !== 'in' && { outgoing:pages(page=>query.outgoing(row.at,page)) }),
              ...(direction !== 'out' && { incoming:pages(page=>query.incoming(row.at,page)) }),
            })),...(!values.effective && { mentions:pages(page=>query.mentions({table:values.table,key:values.id},page)) }) });
          }
        } finally { query.close(); }
      } else if (!request) {
        report({
          project: project.project, status: project.status, manifest: project.manifest, diagnostics: project.diagnostics,
          files: project.files.map(({ path, role }) => ({ path, role })),
          definitions: project.definitions.map(({ occurrenceId, table, ordinal, source }) => ({ occurrenceId, table, ordinal, source })),
        });
        if (project.status === 'incomplete') process.exitCode = 2;
      } else {
        const { planProjectLayout } = await server.ssrLoadModule('/src/data-services/datapack/project-layout.ts');
        const plan = planProjectLayout(project, request);
        if (!plan.archive) process.exitCode = 2;
        let output;
        if (plan.archive && values.out) {
          const requested = path.resolve(values.out);
          output = path.join(await realpath(path.dirname(requested)), path.basename(requested));
          const relative = path.relative(await realpath(sourcePath), output);
          if (relative === '' || (source.kind === 'folder' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative) && relative !== '..')) {
            throw new Error('输出必须在输入目录之外。');
          }
          if (/\.zip$/i.test(output)) {
            const { writeZipArchive } = await server.ssrLoadModule('/src/data-services/archive/archive-writer.ts');
            await writeFile(output, await writeZipArchive(plan.archive), { flag: 'wx' });
          } else {
            await mkdir(output);
            for (const entry of plan.archive.entries) {
              const destination = path.join(output, entry.path);
              await mkdir(path.dirname(destination), { recursive: true });
              await writeFile(destination, entry.content, { flag: 'wx' });
            }
          }
        }
        const { archive, ...preview } = plan;
        report({ ...preview, paths: archive?.entries.map(entry => entry.path), output });
      }
    } finally { await server.close(); }
  }
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}

function pages(read) {
  const all = [];
  let cursor;
  do {
    const page = read({ limit:200,cursor });
    if (page.status !== 'ok') throw new Error(page.reason);
    all.push(...page.value.rows);
    cursor = page.value.next;
  } while (cursor);
  return all;
}

function report(value) { process.stdout.write(JSON.stringify(value, null, 2) + '\n'); }

async function layoutRequest(command, values) {
  if (command === 'inspect') return undefined;
  const overrides = values.overrides ? JSON.parse(await readFile(values.overrides, 'utf8')) : undefined;
  if (command === 'split' && ['table', 'entity'].includes(values.by)) return { kind: 'split', by: values.by, overrides };
  if (command === 'merge') return {
    kind: 'merge', files: values.file, occurrences: values.occurrence, target: values.target,
  };
  if (command === 'group' && ['type', 'init', 'character', 'series', 'custom'].includes(values.by)) {
    const rules = values.rules ? JSON.parse(await readFile(values.rules, 'utf8')) : undefined;
    return { kind: 'group', by: values.by, rules, overrides };
  }
  throw new Error('无效的操作或 --by，请查看 --help。');
}

async function openSource(input, { FolderPackSource, SingleFilePackSource, openZipPackSource }) {
  const makeEntry = (path, absolute) => ({ path, read: () => readFile(absolute) });
  const info = await lstat(input);
  if (info.isSymbolicLink()) throw new Error('请输入真实目录或文件。');
  if (!info.isDirectory()) {
    return /\.zip$/i.test(input) ? openZipPackSource(await readFile(input))
      : new SingleFilePackSource(makeEntry(path.basename(input), input));
  }
  const entries = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      const relative = path.relative(input, absolute).split(path.sep).join('/');
      if (entry.isDirectory()) await walk(absolute);
      else if (entry.isFile()) entries.push(makeEntry(relative, absolute));
      else entries.push({ path: relative, read: async () => { throw new Error('不支持读取链接或特殊文件。'); } });
    }
  }
  await walk(input);
  entries.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  return new FolderPackSource(entries);
}
