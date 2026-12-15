import { adoptionDigest } from '../../data-services/datapack/adoption-digest';
import {
  buildContent, preparedFacts, type ContentInput, type PreparedContent,
} from '../../data-services/datapack/content-build';
import { isZipPicSrc, parsePicId } from '../../data-services/contracts/pic';
import type { AdoptionIdentity } from '../../data-services/datapack/adoption-store';

export type BuildReport = ReturnType<typeof buildContent>['report'];
export type ReadLocalPicture = (path: string) => Promise<string>;

function isFrozenPicture(url: string): boolean {
  return /^data:image\/[a-z0-9.+-]+(?:;[a-z0-9=._-]+)*,/i.test(url);
}

/** Store the exact compile projection and source positions, not a writable author project. */
export function freezeAdoptionInputs(inputs: readonly ContentInput[]): ContentInput[] {
  return structuredClone(inputs.map(({ record, project, revision }) => ({
    record,
    ...(revision === undefined ? {} : { revision }),
    ...(project ? { project: {
      ...project,
      files: project.files.map(({ path, writable, role }) => ({ path, writable, role })),
    } } : {}),
  })));
}

/**
 * The packaged baseline currently has local direct image URLs. Keep its effective
 * definition untouched, but copy their bytes into the same sealed material as ZIP
 * pictures. A changing URL cannot serve as reproducible adoption evidence.
 */
export async function captureAdoptedPictures(
  frozen: readonly ContentInput[], report: BuildReport, readLocal?: ReadLocalPicture,
): Promise<ContentInput[]> {
  const copies = new Map<string, Map<string, string>>();
  const loaded = new Map<string, Promise<string>>();
  for (const input of frozen) {
    const entries = new Map<string, string>();
    for (const image of input.record.images) {
      if (entries.has(image.path) || !isFrozenPicture(image.url)) {
        throw new Error(`图片不能稳定写入采用材料：${input.record.id} / ${image.path}`);
      }
      entries.set(image.path, image.url);
    }
    copies.set(input.record.id, entries);
  }
  const pending: Promise<void>[] = [];
  const byModule = new Map(frozen.map(({ record }) => [record.manifest.modName, record.id]));
  for (const row of report.index?.link?.effective ?? []) {
    if (row.record.table !== 'pics') continue;
    const pic = row.record.value as { id?: string; src?: string };
    if (typeof pic.src !== 'string' || typeof pic.id !== 'string' || isZipPicSrc(pic.src) || isFrozenPicture(pic.src)) continue;
    const mod = parsePicId(pic.id)?.mod;
    const id = mod && byModule.get(mod);
    const entries = id ? copies.get(id) : undefined;
    if (!entries || !readLocal || !pic.src.startsWith('/src/data/')) {
      throw new Error(`图片没有可固定的本地来源：${pic.id} / ${pic.src}`);
    }
    const path = pic.src;
    if (entries.has(path)) continue;
    let work = loaded.get(path);
    if (!work) { work = readLocal(path); loaded.set(path, work); }
    pending.push(work.then(url => {
      if (!isFrozenPicture(url)) throw new Error(`图片不能稳定写入采用材料：${path}`);
      entries.set(path, url);
    }));
  }
  await Promise.all(pending);
  return frozen.map(input => ({
    ...input,
    record: { ...input.record, images: [...copies.get(input.record.id)!].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([path, url]) => ({ path, url })) },
  }));
}

export async function adoptionIdentity(content: PreparedContent, frozen: readonly ContentInput[]): Promise<AdoptionIdentity> {
  const [materialDigest, effectiveDigest, assetDigest] = await Promise.all([
    adoptionDigest(frozen),
    adoptionDigest(preparedFacts(content)),
    adoptionDigest(frozen.map(({ record }) => [record.id, [...record.images]
      .sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)])),
  ]);
  return { ruleVersion: content.ruleVersion, materialDigest, effectiveDigest, assetDigest };
}

export async function rebuildAdoption(expected: AdoptionIdentity, inputs: readonly ContentInput[]) {
  // Validate incoming material before running the compiler on it.
  if (await adoptionDigest(inputs) !== expected.materialDigest) {
    throw new Error('采用材料与提交摘要不匹配；原件已保留。');
  }
  const build = buildContent(inputs, 'prepare');
  if (build.kind !== 'prepared') throw new Error(build.report.problems[0] ?? '采用材料不能构建。');
  const actual = await adoptionIdentity(build.content, inputs);
  if (actual.ruleVersion !== expected.ruleVersion || actual.effectiveDigest !== expected.effectiveDigest
    || actual.assetDigest !== expected.assetDigest || actual.materialDigest !== expected.materialDigest) {
    throw new Error('采用材料不能复现已提交的规则与资源；请保留原件。');
  }
  return build;
}
