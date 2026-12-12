import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { createDefinitionCatalog } from '../../../src/data-services/authoring/definition-catalog';
import { createReferenceIndex } from '../../../src/data-services/authoring/reference-index';
import { readProject } from '../../../src/data-services/datapack/project-source';
import { FolderPackSource, SingleFilePackSource } from '../../../src/data-services/datapack/source';

function json(path: string, data: unknown) {
  return { path, read: async () => new TextEncoder().encode(JSON.stringify(data)) };
}

function pack(modName: string, definitions: Record<string, unknown>, dependencies: string[] = []) {
  return readProject(new FolderPackSource([
    json('datapack.json', { modName, name: modName, version: '1', dependencies }),
    json('nested/content.json', definitions),
  ]));
}

describe('Datapack 作者侧查询', () => {
  it('区分物理声明、领域键、无键行和未读范围', async () => {
    const project = await pack('test', {
      characters: [{ id: 'Arona', name: '阿罗娜' }],
      characterVariants: [{ id: 'Arona' }],
      resourceDisplays: [{ id: 'not-the-key', resourceId: 'credit' }],
      activeStories: [{ id: 'entry' }],
      passiveStories: [{ id: 'entry' }],
      gearConfig: {},
      spots: [{ id: 'scanner' }, { id: 'scanner' }, { name: '无键' }],
    }, ['dependency']);
    const catalog = createDefinitionCatalog(project);
    expect(catalog.find({ id: 'Arona' }).map(item => item.record.table)).toEqual(['characters', 'characterVariants']);
    expect(catalog.find({ id: 'arona' })).toEqual([]);
    expect(catalog.find({ query: '阿罗娜', file: 'nested/content.json' })).toHaveLength(1);
    expect(catalog.candidates('resourceDisplays', 'credit')).toHaveLength(1);
    expect(catalog.candidates('gearConfig', 'gearConfig')).toHaveLength(1);
    expect(catalog.candidates('storyEntries', 'entry').map(item => item.record.table)).toEqual(['activeStories', 'passiveStories']);
    expect(catalog.find({ table: 'storyEntries' })).toHaveLength(2);
    const [first, second, unkeyed] = catalog.find({ table: 'spots' });
    expect(first.state).toBe('duplicate');
    expect(second.state).toBe('duplicate');
    expect(catalog.get(second)?.record.source.documentPointer).toBe('/spots/1');
    expect(unkeyed.state).toBe('unkeyed');
    expect(catalog.coverage.missingDependencies).toEqual(['dependency']);
  });

  it('按现行 Entry 声明定位剧情引用及准确的字段指针', async () => {
    const id = 'test:story:preceding';
    const project = await pack('test', {
      passiveStories: [{ id: 'follow-up', storyId: id, owner: 'test:variant:owner', availableInits: [],
        activation: { kind: 'affection', when: { kind: 'after-story', storyId: id } } }],
      stories: [{ id, initId: 'init', directoryId: 'child' }],
      inits: [{ id: 'init' }],
      storyDirectories: [{ id: 'parent', initId: 'init' }, { id: 'child', initId: 'init', parentId: 'parent' }],
    });
    const catalog = createDefinitionCatalog(project);
    const index = createReferenceIndex(catalog);
    const [entry] = catalog.candidates('passiveStories', 'follow-up');
    const [story] = catalog.candidates('stories', id);
    const [parent] = catalog.candidates('storyDirectories', 'parent');
    expect(index.diagnostics).toEqual([]);
    expect(entry.record.value).toHaveProperty('activation.when.storyId', id);
    expect(index.relations(entry).outgoing).toContainEqual(expect.objectContaining({
      rawValue: id, value: id, status: 'resolved',
      source: expect.objectContaining({ path: '$.activation.when.storyId', precision: 'field',
        source: expect.objectContaining({ documentPointer: '/passiveStories/0/activation/when/storyId' }) }),
    }));
    expect(index.relations(story, 'in').incoming?.filter(edge => edge.status === 'resolved')).toHaveLength(2);
    expect(index.relations(parent, 'in').incoming).toContainEqual(expect.objectContaining({
      source: expect.objectContaining({ key: 'child', path: '$.parentId' }),
    }));
    expect(index.relations(story, 'out').outgoing).toContainEqual(expect.objectContaining({
      status: 'resolved', targetKinds: ['storyDirectories'],
    }));
  });

  it('保留坏分片中的可读声明，区分未核实、候选与多个来源', async () => {
    const project = await readProject(new FolderPackSource([
      json('datapack.json', { modName: 'test', name: 'test', version: '1', dependencies: ['dep'] }),
      json('nested/content.json', {
        stories: [{ id: 'same' }], activeStories: [{ id: 'entry', storyId: 'same', availableInits: ['missing'], activation: { kind: 'active' },
          'extra.v': { t: 'str', v: 'dep:story:candidate' },
          extra: { 'odd/~key': { t: 'str', v: 'dep:story:candidate' } } }],
      }),
      { path: 'broken.json', read: async () => new Uint8Array([123]) },
    ]));
    const dependency = await pack('dep', { stories: [{ id: 'same' }, { id: 'dep:story:candidate' }] });
    const catalog = createDefinitionCatalog(project, [dependency]);
    const index = createReferenceIndex(catalog);
    const [entry] = catalog.candidates('activeStories', 'entry');
    const [left, right] = catalog.candidates('stories', 'same');
    expect(left.occurrenceId).toBe(right.occurrenceId);
    expect(left.packageRef).not.toBe(right.packageRef);
    const edges = index.relations(entry, 'out').outgoing!;
    expect(edges.find(edge => edge.value === 'same')).toMatchObject({ status: 'ambiguous', candidates: [expect.anything(), expect.anything()] });
    expect([left, right].map(row => index.relations(row, 'in').incoming?.[0].status)).toEqual(['ambiguous', 'ambiguous']);
    expect(edges.find(edge => edge.value === 'missing')?.status).toBe('unverified');
    expect(edges.find(edge => edge.source.path === '$.extra.v.v')).toMatchObject({ status: 'unverified', source: { precision: 'declaration' } });
    expect(edges.find(edge => edge.source.path === '$.extra.odd/~key.v')).toMatchObject({
      confidence: 'inferred', status: 'unverified',
      source: { precision: 'field', source: { documentPointer: '/activeStories/0/extra/odd~1~0key/v' } },
    });
    expect(catalog.coverage.projects[0]).toMatchObject({ status: 'incomplete', diagnostics: [{ path: 'broken.json' }] });
    expect(catalog.coverage.missingDependencies).toEqual([]);
  });

  it('按动作判别处理地图引用，局部端点和 Operation 只在实际声明内定位', async () => {
    const project = await pack('test', {
      areaMaps: [{
        id: 'same', nodes: [
          { id: 'x', action: { kind: 'inspect', areaId: 'test:area:only' } },
          { id: 'y', action: { kind: 'openMap', mapId: 'other', areaId: 'test:area:only' } },
          { id: 'z', action: { kind: 'attemptAreaTravel', areaId: 'test:area:only' } },
        ],
        edges: [{ fromNodeId: 'x', toNodeId: 'absent' }],
      }, { id: 'same', nodes: [{ id: 'absent' }, { id: 'x' }] }, { id: 'other', nodes: [] }],
      areas: [{ id: 'test:area:only' }],
      operationEvents: [
        { id: 'event', factIds: ['fact'], knownFactIds: ['fact'] },
        { id: 'event', factIds: [], knownFactIds: ['fact'] },
      ],
    });
    const catalog = createDefinitionCatalog(project);
    const index = createReferenceIndex(catalog);
    const [map] = catalog.candidates('areaMaps', 'same');
    const [event, otherEvent] = catalog.candidates('operationEvents', 'event');
    const edges = index.relations(map, 'out').outgoing!;
    expect(edges.map(edge => edge.source.path)).toEqual([
      '$.nodes[1].action.mapId', '$.nodes[2].action.areaId', '$.edges[0].fromNodeId', '$.edges[0].toNodeId',
    ]);
    expect(edges[2]).toMatchObject({ status: 'resolved', candidates: [{ source: { documentPointer: '/areaMaps/0/nodes/0/id' } }] });
    expect(edges[3]).toMatchObject({ status: 'missing', candidates: [] });
    expect(index.relations(event, 'out').outgoing?.[0]).toMatchObject({
      status: 'resolved', candidates: [{ source: { documentPointer: '/operationEvents/0/factIds/0' } }],
    });
    expect(index.relations(otherEvent, 'out').outgoing?.[0]).toMatchObject({ status: 'missing', candidates: [] });
  });

  it('保留 Condition 和 Effect 的目标类型并从实际 CLI 查找 ZIP 声明和反向引用', async () => {
    const project = await readProject(new SingleFilePackSource(json('sample.json', {
      areas: [{ id: 'home', enterCondition: { target: 'hasReadStory', key: 'story', comparator: '==', value: true },
        enterEffects: [{ effects: [{ op: 'setResource', target: 'credit', value: 1 }] }] }],
      stories: [{ id: 'story' }], resourceDisplays: [{ resourceId: 'credit' }],
    })));
    const catalog = createDefinitionCatalog(project);
    expect(createReferenceIndex(catalog).relations(catalog.candidates('areas', 'home')[0], 'out').outgoing).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: 'story', status: 'resolved' }),
        expect.objectContaining({ value: 'credit', status: 'resolved' })]),
    );
    const run = (status: number, ...args: string[]) => {
      const result = spawnSync(process.execPath, ['scripts/datapack-layout.mjs', ...args], { encoding: 'utf-8' });
      expect(result.status, result.stderr).toBe(status);
      return JSON.parse(result.stdout);
    };
    const source = 'datapack-dev/addition-test-0.1.0.zip';
    expect(run(2, 'find', source, '--table', 'spots', '--id', 'addition-test:spot:scanner').declarations[0].record.source)
      .toMatchObject({ path: '00-world.json', documentPointer: '/spots/0' });
    expect(run(2, 'refs', source, '--table', 'stories', '--id', 'addition-test:story:welcome', '--direction', 'in').declarations[0].incoming)
      .toContainEqual(expect.objectContaining({ status: 'resolved', source: expect.objectContaining({
        source: expect.objectContaining({ path: '02-story.json', documentPointer: '/activeStories/0/storyId' }),
      }) }));
    const explicit = run(0, 'refs', 'datapack-dev/addition_test', '--table', 'spots', '--id', 'addition-test:spot:scanner',
      '--dependency', 'src/arona-clicker/content/base-pack', '--direction', 'out');
    expect(explicit.coverage.missingDependencies).toEqual([]);
    const credit = explicit.declarations[0].outgoing.find((edge: { value: string }) => edge.value === 'base:resource:credit');
    expect(credit.status).toBe('ambiguous');
    expect(credit.candidates.map((point: { source: { path: string } }) => point.source.path)).toEqual(['01-content.json', 'content.json']);
  });
});
