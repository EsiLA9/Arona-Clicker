import { snapshotSource } from './source-snapshot';
import { PackParseError, parsePackWithProject, type ParsedPack } from './pack-parser';
import { storedPackContentDigest, type StoredPack } from './pack-record';
import type { PackWorkingCopy } from './working-copy-contract';
import { workingPackSource } from './working-source';

export async function buildWorkingPack(copy: PackWorkingCopy, record: StoredPack): Promise<StoredPack> {
  return (await buildWorkingInput(copy, record)).record;
}

export async function buildWorkingInput(copy: PackWorkingCopy, record: StoredPack) {
  try {
    const input = copy.fieldInputs?.[0];
    if (input) throw new Error(`[${input.path}] ${input.id}.${input.field} 有尚未修正的字段输入。`);
    const snapshot = await snapshotSource(workingPackSource(copy));
    const { parsed, project } = await parsePackWithProject(snapshot);
    return { record: storedPackFromParsed(parsed, record, copy.sourceVersion), revision: copy.revision,
      project };
  } catch (error) {
    const message = `${record.manifest.modName}@${record.manifest.version}：${String(error instanceof Error ? error.message : error)}`;
    if (error instanceof PackParseError && error.diagnostics) throw new PackParseError(message, undefined, error.diagnostics);
    throw new Error(message);
  }
}

export function storedPackFromParsed(parsed: ParsedPack, record: StoredPack, sourceVersion?: string): StoredPack {
  if (parsed.manifest.modName !== record.manifest.modName || parsed.manifest.formatVersion !== record.manifest.formatVersion
    || (parsed.manifest.version !== record.manifest.version && parsed.manifest.version !== sourceVersion)
    || JSON.stringify(parsed.manifest.dependencies) !== JSON.stringify(record.manifest.dependencies)) {
    throw new Error('datapack.json 的 Mod、版本与依赖须与编辑态记录一致。');
  }
  const version = record.manifest.version;
  const pack = { ...record, manifest: { ...parsed.manifest, version },
    datapack: { ...parsed.datapack, version }, images: parsed.images };
  return { ...pack, contentDigest: storedPackContentDigest(pack) };
}
