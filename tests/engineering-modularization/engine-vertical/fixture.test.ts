import { expect, it } from 'vitest';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { buildContent, type ContentInput } from '../../../src/data-services/datapack/content-build';
import type { ParsedPack } from '../../../src/data-services/datapack/pack-parser';
import { activityFiles, COVER_SPOT, coverFiles, EXPECTED, ID, mainFiles, MOVED_SPOT, parseFixture } from './fixture';

function compiled(pack: ParsedPack): ContentInput {
  return { record: {
    id: pack.manifest.modName + '@' + pack.manifest.version,
    manifest: pack.manifest, datapack: pack.datapack, images:pack.images,
    sourceKind:'zip', importedAt:0,
  } };
}

it('0576 fixture: reads real version-2 archives, selects the right sources and rejects a bad winning Area reference', async () => {
  const main = await parseFixture(mainFiles());
  const base = { record: { id:'base@'+defaultDatapack.version,
    manifest:{modName:'base',version:defaultDatapack.version,name:defaultDatapack.name,dependencies:[]},
    datapack:structuredClone(defaultDatapack),images:[],importedAt:0,sourceKind:'bundle' as const,
  } };
  const extension = await parseFixture(activityFiles());
  const checked = buildContent([base,compiled(main),compiled(extension)],'check');
  expect(checked.kind, checked.report.problems.join('\n')).toBe('inspected');
  expect(main.datapack.spots[0]).toMatchObject({ id:ID.spot, name:EXPECTED.M.name });
  expect(main.datapack.inits.find(init => init.id === ID.J)?.purchaseCost).toEqual([
    {resourceId:ID.C,amount:10},{resourceId:ID.C,amount:10},
  ]);
  for (const version of ['r1','r2','r3','invalid'] as const) {
    const cover = await parseFixture(coverFiles(version));
    expect(cover.manifest.definitions).toContain(version === 'r3' || version === 'invalid' ? MOVED_SPOT : COVER_SPOT);
    expect(cover.manifest.definitions).not.toContain('scratch/broken.json');
    const check = buildContent([base,compiled(main),compiled(cover)],'check');
    if (version === 'invalid') {
      expect(check.kind).toBe('blocked');
      expect(check.report.problems.some(message=>message.includes('area:missing'))).toBe(true);
      continue;
    }
    expect(check.kind,check.report.problems.join('\n')).toBe('inspected');
    const chain = check.report.index!.link!.chain('spots',ID.spot);
    expect(chain.map(row => check.report.index!.address(row)!.recordId)).toEqual([ID.M,ID.O]);
    expect(chain.at(-1)!.record.value).toMatchObject({ id:ID.spot,name:EXPECTED[version].name,
      functionalities:[{id:'paper',kind:'flow',resource:ID.X,amount:EXPECTED[version].gain}] });
  }
});
