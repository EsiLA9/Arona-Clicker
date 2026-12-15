import { readFileSync } from 'node:fs';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const explicitOrder = JSON.parse(readFileSync(new URL('../src/data-services/datapack/explicit-order.json', import.meta.url), 'utf8'));

export function packageScope(files) {
  const order = {};
  for (const [, doc] of files) {
    for (const [table, rows] of Object.entries(doc)) {
      if (explicitOrder[table] !== true || !rows.length) continue;
      const keys = order[table] ??= [];
      for (const row of rows) {
        const key = row[table === 'resourceDisplays' ? 'resourceId' : 'id'];
        if (!key || keys.includes(key)) throw new Error('Invalid declaration in ' + table + ': ' + key);
        keys.push(key);
      }
    }
  }
  return { formatVersion: 2, definitions: files.map(([path]) => path), order };
}

export async function exportBaseDatapackFolder({ datapack, assets, outputDir, projectRoot }) {
  if (!datapack || typeof datapack.name !== 'string' || typeof datapack.version !== 'string') {
    throw new Error('TypeScript Base 内容缺少 name 或 version。');
  }
  const root = path.resolve(outputDir);
  const assetByUrl = new Map();
  for (const asset of assets) {
    if (assetByUrl.has(asset.sourceUrl)) throw new Error(`Base 图片来源重复：${asset.sourceUrl}`);
    const packagePath = safePackagePath(root, asset.packagePath);
    assetByUrl.set(asset.sourceUrl, { ...asset, packagePath });
  }

  const content = JSON.parse(JSON.stringify(datapack));
  for (const pic of content.pics ?? []) {
    const asset = assetByUrl.get(pic.src);
    if (asset) pic.src = `zip:${asset.packagePath}`;
    else if (pic.src.startsWith('/src/')) throw new Error(`Base 图片未登记到导出资源清单：${pic.src}`);
  }

  await mkdir(root, { recursive: true });
  const fields = Object.keys(content).filter(key => key !== 'name' && key !== 'version').sort();
  const manifest = {
    ...packageScope([['content/metadata.json', {}], ...fields.map(key => ['content/' + key + '.json', { [key]: content[key] }])]),
    modName: 'base',
    name: datapack.name,
    version: datapack.version,
    author: 'AronaClicker',
    dependencies: [],
  };
  await writeFile(path.join(root, 'datapack.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  const contentDir = path.join(root, 'content');
  await mkdir(contentDir, { recursive: true });
  await writeFile(path.join(contentDir, 'metadata.json'), `${JSON.stringify({ name: content.name, version: content.version }, null, 2)}\n`, 'utf8');
  for (const field of fields) {
    const fragmentPath = safePackagePath(root, `content/${field}.json`);
    await writeFile(path.join(root, fragmentPath), `${JSON.stringify({ [field]: content[field] }, null, 2)}\n`, 'utf8');
  }

  for (const asset of assetByUrl.values()) {
    const destination = path.join(root, asset.packagePath);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(path.resolve(projectRoot, asset.sourcePath), destination);
  }
  await rm(path.join(root, 'content.json'), { force: true });
}

function safePackagePath(root, input) {
  const normalized = input.replaceAll('\\', '/');
  if (!normalized || normalized.startsWith('/') || normalized.split('/').includes('..')) {
    throw new Error(`无效的包内资源路径：${input}`);
  }
  const resolved = path.resolve(root, normalized);
  if (!resolved.startsWith(root + path.sep)) throw new Error(`包内资源路径越界：${input}`);
  return normalized;
}
