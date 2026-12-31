// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createEditorExplorerColumn, refreshEditorExplorerColumn, type EditorExplorerDescription } from '../../../src/ui/workspace/editor-explorer-column';
import { EditorExplorerService } from '../../../src/ui/workspace/editor-explorer-service';
import type { UIContext } from '../../../src/ui/runtime/context';
import { projectEditorExplorerTree, renderEditorExplorerTree } from '../../../src/ui/workspace/editor-directory';
import { EditorExplorerStructureCache, type EditorExplorerNode } from '../../../src/ui/workspace/editor-explorer-nodes';
import { patchEditorDOM } from "../../../src/ui/workspace/editor-dom";
import {neoDocumentSource} from '../../../src/ui/components/shared/neo-document-identity';
import {entityDocumentSource,type EntityRow} from '../../../src/ui/workspace/entity-document';
import type {AuthorFileView} from '../../../src/ui/workspace/author-view-contracts';

const node = (placementKey: string, parentKey?: string, folder = false): EditorExplorerNode =>
  ({ placementKey, parentKey, folder: folder ? {} : undefined, label: placementKey, searchableText: [placementKey] });

it('retains exact long source and distinguishes historical files without falling back to a live path',()=>{
  const ctx={escapeHtml:(value:string)=>String(value)} as UIContext;
  const row:EntityRow={record:'current-record',source:'Long source '.repeat(12),table:'items',key:'test:item:a',label:'item',path:'live/item.json',revision:8,value:{}};
  const host=document.createElement('div');
  const show=(view?:AuthorFileView)=>{host.innerHTML=neoDocumentSource(ctx,entityDocumentSource(row,view));};
  show();expect(host.querySelector('details')?.textContent).toContain(row.source);
  expect(host.textContent).toContain(row.path);expect(host.textContent).toContain('r8');
  const declaration:NonNullable<AuthorFileView['declaration']>={key:{mod:'test',type:'items',id:row.key},mode:'baseline',source:{label:'Old version',recordId:'old-record',recordEpoch:'old',path:'old/item.json',documentPointer:'',revision:2}};
  show({generation:1,declaration,canWrite:()=>false});expect(host.textContent).toContain('old/item.json');expect(host.textContent).toContain('r2');expect(host.textContent).not.toContain(row.path);
  show({generation:2,declaration:{...declaration,source:undefined,unavailable:{message:'无历史来源'}},canWrite:()=>false});
  expect(host.textContent).toContain('该历史版本的来源不可用');expect(host.textContent).not.toContain(row.path);
});

it('keeps an extensive source diagnostic available without displacing the directory and preserves its opened state',()=>{
  const ctx={escapeHtml:(value:string)=>String(value)} as UIContext;
  const service=new EditorExplorerService();
  let warning='准确诊断；'.repeat(50);
  const provider={describe:()=>({title:'目录',sourceWarning:warning,panes:[{key:'tree',title:'目录',scrollKey:'tree',listKey:'tree',tree:{positions:[node('kept')],options:{},emptyMessage:'none',noMatchMessage:'none'}}]})};
  const build=()=>{const container=document.createElement('div');container.innerHTML=createEditorExplorerColumn(ctx,'story',service,provider).content??'';return container;};
  const live=build(),details=live.querySelector<HTMLDetailsElement>('[data-editor-key="source-diagnostics"]')!;
  expect(details.open).toBe(false);expect(details.textContent).toContain(warning);expect(live.querySelector('[data-editor-placement-key="kept"]')).not.toBeNull();
  details.open=true;warning+='新诊断';patchEditorDOM(live,build(),()=>{});
  expect(details.open).toBe(true);expect(details.textContent).toContain('新诊断');
});

describe('Explorer placement structure and visible projection', () => {
  it.each([100, 1000])('builds one ordered structure across repeated searches of %i placements', count => {
    const positions = [node('root', undefined, true),
      ...Array.from({ length: count - 1 }, (_, index) => node('item-' + index, 'root'))];
    const cache = new EditorExplorerStructureCache();
    for (const query of ['', 'i', 'item', 'item-3', 'item-33', 'not-found']) {
      const scanned = new Set<string>();
      const projection = projectEditorExplorerTree(positions, {
        query, domainVisible: row => { scanned.add(row.placementKey); return true; },
      }, cache);
      const matches = query ? positions.slice(1).filter(row => row.label.includes(query)).length : 0;
      expect(projection.matchCount).toBe(matches);
      expect(projection.roots.map(row => row.placementKey)).toEqual(query && !matches ? [] : ['root']);
      expect(scanned.size).toBe(count); // No unsupported claim of sublinear substring scans.
    }
    expect(cache.structureBuilds).toBe(1);
    expect(cache.topologyChecks).toBe(0);
  });

  it('retains structure with new payload while keeping a resource at distinct placements', () => {
    const shared = { providerKey:'story', kind:'entry', id:'same', resourceKey:'shared' };
    const cache = new EditorExplorerStructureCache();
    const root = node('root', undefined, true);
    const first = { ...node('left', 'root'), resource:shared, sourceKey:'old' };
    const second = { ...node('right', 'root'), resource:shared, sourceKey:'other' };
    const initial = [root, first, second];
    const prior = cache.resolve(initial);
    expect(prior.candidates('shared')).toEqual([first, second]);

    const renamed = { ...first, label:'Fresh Name', searchableText:['Fresh Name'], sourceKey:'new' };
    const next = [root, renamed, second];
    const result = projectEditorExplorerTree(next, { query:'fresh' }, cache);
    expect(result.roots[0]?.children[0]?.label).toBe('Fresh Name');
    expect(cache.resolve(next).byKey.get('left')).toBe(renamed);
    expect(cache.resolve(next).candidates('shared', 'new')).toEqual([renamed]);
    expect(cache.resolve(next).candidates('shared', 'old')).toEqual([]);
    expect(prior.candidates('shared', 'old')).toEqual([first]);
    expect(cache.structureBuilds).toBe(1);
    expect(cache.topologyChecks).toBe(3);
  });

  it('invalidates on add, move, reordered siblings, remove, and explicit view disposal', () => {
    const a = node('a', undefined, true), b = node('b', undefined, true);
    const p = node('p', 'a'), q = node('q', 'a'), moved = node('p', 'b');
    const cache = new EditorExplorerStructureCache();
    expect(cache.resolve([a,b,p]).children('a')).toEqual([p]);
    expect(cache.resolve([a,b,p,q]).children('a')).toEqual([p,q]);
    expect(cache.resolve([a,b,q,p]).children('a')).toEqual([q,p]);
    expect(cache.resolve([a,b,q,moved]).children('b')).toEqual([moved]);
    const removed = [a,b,moved];
    expect(cache.resolve(removed).children('a')).toEqual([]);
    expect(cache.structureBuilds).toBe(5);
    cache.clear();
    expect(cache.resolve(removed).children('b')).toEqual([moved]);
    expect(cache.structureBuilds).toBe(6);
  });

  it('retains the valid generation on invalid input and reports exact offending placements', () => {
    const root = node('characters/arona', undefined, true);
    const variant = node('variant', root.placementKey);
    const cache = new EditorExplorerStructureCache();
    const valid = [root,variant];
    const accepted = cache.resolve(valid);
    expect(() => cache.resolve([variant])).toThrow(/Invalid Explorer parent: characters\/arona for placement: variant/);
    expect(() => cache.resolve([{...root, folder:undefined},variant])).toThrow(/Invalid Explorer parent: characters\/arona/);
    expect(() => cache.resolve([root,variant,variant])).toThrow(/Duplicate Explorer placement: variant/);
    expect(() => cache.resolve([node('a','b',true),node('b','a',true)])).toThrow(/Cyclic Explorer placement: a/);
    expect(cache.resolve(valid)).toBe(accepted);
    expect(cache.structureBuilds).toBe(1);
  });
});

it('does not parse an equivalent mounted projection, but repaints content and local selection rollback', () => {
  const context = { escapeHtml: (value: string) => String(value) } as UIContext;
  const service = new EditorExplorerService();
  let label = 'Original';
  const column = createEditorExplorerColumn(context, 'story', service, { describe: () => ({
    title: 'Test', panes: [{ key: 'tree', title: 'Tree', scrollKey: 'tree', listKey: 'tree', search: { channel: 'q' },
      tree: { positions: [{ ...node('story'), label }], options: { selectedPlacementKey: service.snapshot('story').selectedPlacementKey },
        emptyMessage: 'Empty', noMatchMessage: 'No match' } }],
  }) });
  const root = document.body.appendChild(document.createElement('div'));
  root.innerHTML = `<header class="workspace-column__header">${column.header}</header><div class="workspace-column__body">${column.content}</div>`;
  const abort = new AbortController();
  const unbind = column.bind(root, abort.signal);
  const parse = vi.spyOn(Element.prototype, 'innerHTML', 'set');
  try {
    const body = root.querySelector<HTMLElement>('.workspace-column__body')!;
    const viewport = body.querySelector<HTMLElement>('[data-scroll-key="tree"]')!;
    const input = body.querySelector<HTMLInputElement>('[data-editor-explorer-query="q"]')!;
    const row = body.querySelector<HTMLElement>('[data-editor-placement-select]')!;
    input.focus();
    viewport.scrollTop = 42;
    expect(refreshEditorExplorerColumn(root)).toBe(true);
    parse.mockClear();

    expect(refreshEditorExplorerColumn(root)).toBe(true);
    expect(refreshEditorExplorerColumn(root)).toBe(true);
    expect(parse).not.toHaveBeenCalled();

    label = 'Renamed';
    expect(refreshEditorExplorerColumn(root)).toBe(true);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(row.textContent).toContain('Renamed');
    expect(root.querySelector('[data-editor-placement-select]')).toBe(row);
    expect(document.activeElement).toBe(input);
    expect(viewport.scrollTop).toBe(42);

    const beforeSelection = service.snapshot('story');
    service.selectPlacementInColumn(root, 'story', 'story', row);
    expect(row.getAttribute('aria-pressed')).toBe('true');
    service.restore('story', beforeSelection);
    parse.mockClear();
    expect(refreshEditorExplorerColumn(root)).toBe(true);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(row.getAttribute('aria-pressed')).toBe('false');
  } finally {
    parse.mockRestore();
    unbind();
    abort.abort();
    root.remove();
  }
});

it.each([100, 1000])('keeps mounted search input, row and scroll owner for %i placements', count => {
  const parent = node('folder', undefined, true);
  const kept = { ...node('item-0', 'folder'), searchableText: ['stay keep'] };
  let positions: EditorExplorerNode[] = [parent, kept, node('empty', undefined, true),
    ...Array.from({ length: count - 3 }, (_, index) => node('remove-' + index, 'folder'))];
  const describeColumn = vi.fn((): EditorExplorerDescription => ({
    title: 'Mounted test directory', categories: { value: '', options: [{value: '', label: '全部'}] },
    panes: [{ key:'tree', title:'Tree', scrollKey:'tree', listKey:'tree', search:{channel:'test-query'},
      tree:{ positions, options:{defaultExpanded: () => true}, emptyMessage:'Empty', noMatchMessage:'No match' },
    }],
  }));
  const realResolve = EditorExplorerStructureCache.prototype.resolve;
  const snapshots = new Map<EditorExplorerStructureCache, number>();
  const observeResolve = vi.spyOn(EditorExplorerStructureCache.prototype, 'resolve').mockImplementation(function (
    this: EditorExplorerStructureCache, rows,
  ) {
    const result = realResolve.call(this, rows);
    snapshots.set(this, this.structureBuilds);
    return result;
  });

  // Mount the production Explorer column and renderer, not a duplicate projection. The
  // enclosing DOM is just the advanced editor shell's host/column slots.
  const shell = document.createElement('div');
  shell.dataset.editorWorkspace = '';
  shell.dataset.editorWorkspaceMode = 'advanced';
  shell.dataset.editorWorkspaceView = 'three';
  const root = shell.appendChild(document.createElement('div'));
  root.dataset.columnInstance = 'editor-workbench/editor-explorer';
  document.body.append(shell);
  const controller = new AbortController();
  let unbind: (() => void) | undefined;
  try {
    const ctx = { escapeHtml: (value: string) => String(value) } as UIContext;
    const explorer = createEditorExplorerColumn(ctx, 'story', new EditorExplorerService(), { describe: describeColumn });
    root.innerHTML = `<header class="workspace-column__header">${explorer.header}</header><div class="workspace-column__body">${explorer.content}</div>`;
    unbind = explorer.bind(root, controller.signal);
    const input = root.querySelector<HTMLInputElement>('[data-editor-explorer-query="test-query"]')!;
    const viewport = root.querySelector<HTMLElement>('[data-scroll-key="tree"]')!;
    const keptRow = root.querySelector<HTMLElement>('li[data-editor-key="item-0"]')!;
    const nestedControl = keptRow.querySelector<HTMLButtonElement>('[data-editor-placement-select]')!;
    const heading = keptRow.querySelector<HTMLElement>('.editor-directory-heading')!;
    Object.defineProperty(viewport, 'clientHeight', {value: 100});
    viewport.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
    heading.getBoundingClientRect = () => new DOMRect(0, 100 - viewport.scrollTop, 200, 20);
    viewport.scrollTop = 80;
    expect(root.querySelectorAll('li[data-editor-key]')).toHaveLength(count);
    expect(root.querySelector('li[data-editor-key="empty"] [data-editor-expand]')).toBeNull();
    input.focus();
    for (const query of ['s', 'stay', 'keep']) {
      input.value = query;
      input.dispatchEvent(new Event('input', {bubbles:true}));
      expect(root.querySelector('[data-editor-explorer-query="test-query"]')).toBe(input);
      expect(document.activeElement).toBe(input);
      expect(root.querySelector('li[data-editor-key="item-0"]')).toBe(keptRow);
      expect(root.querySelector('[data-scroll-key="tree"]')).toBe(viewport);
      expect(viewport.scrollTop).toBe(80);
      expect(root.querySelectorAll('li[data-editor-key]')).toHaveLength(2);
      expect(root.querySelector('li[data-editor-key="remove-0"]')).toBeNull();
    }
    expect([...snapshots.values()]).toEqual([1]);
    expect(describeColumn).toHaveBeenCalledTimes(1);
    // A content refresh updates labels and invalidates structural moves/removes; preserve the
    // focused actual button and the retained heading's +20px viewport anchor after reflow.
    nestedControl.focus();
    heading.getBoundingClientRect = () => {
      const layoutY = nestedControl.textContent?.includes('Updated stay') ? 135 : 100;
      return new DOMRect(0, layoutY - viewport.scrollTop, 200, 20);
    };
    positions = positions.filter(row => row.placementKey !== 'remove-0').map(row =>
      row === kept ? { ...row, label: 'Updated stay'} : row);
    expect(refreshEditorExplorerColumn(root)).toBe(true);
    expect(root.querySelector('li[data-editor-key="item-0"]')).toBe(keptRow);
    expect(nestedControl.textContent).toContain('Updated stay');
    expect(document.activeElement).toBe(nestedControl);
    expect(viewport.scrollTop).toBe(115);
    input.value = '';
    input.dispatchEvent(new Event('input', {bubbles:true}));
    expect(root.querySelectorAll('li[data-editor-key]')).toHaveLength(count - 1);
    expect(root.querySelector('li[data-editor-key="remove-0"]')).toBeNull();
    expect(root.querySelector('li[data-editor-key="remove-1"]')).not.toBeNull();
    expect([...snapshots.values()]).toEqual([2]);
  } finally {
    unbind?.();
    controller.abort();
    shell.remove();
    observeResolve.mockRestore();
  }
});

it('renders canonical hit counts, normal all-mode expansion, and scoped aggregation in one tree', () => {
  const nodes = [
    node('root', undefined, true), node('a', 'root', true), node('b', 'root', true),
    node('a-story', 'a'), node('a-unmatched', 'a'), node('a-hidden', 'a'),
    node('b-story-alias', 'b'), node('b-story', 'b'), node('b-unmatched', 'b'),
  ];
  const cache = new EditorExplorerStructureCache();
  const counts: Readonly<Record<string, number>> = {
    'a-story': 4, 'b-story-alias': 4, 'b-story': 2, 'a-hidden': 99,
  };
  const hitsFor = ({placementKey}: EditorExplorerNode) => counts[placementKey];
  const hitKeyFor = ({placementKey}: EditorExplorerNode) =>
    placementKey === 'a-story' || placementKey === 'b-story-alias' ? 'same story' : placementKey;
  const show = (mode: 'matched' | 'all', aggregated?: ReadonlySet<string>, query = 'needle') => projectEditorExplorerTree(nodes, {
    query, searchPresentation: { mode, hitsFor, hitKeyFor, aggregated },
    expandedOverrides: { root: true, a: false, b: false },
    domainVisible: row => row.placementKey !== 'a-hidden',
  }, cache);
  const matched = show('matched');
  const context = {escapeHtml: (value: string) => String(value)} as UIContext;
  const dom = document.createElement('div');
  dom.innerHTML = renderEditorExplorerTree(context, matched);
  expect(matched.matchCount).toBe(6);
  expect(matched.roots[0]?.descendantSearchHits).toBe(6);
  expect(matched.roots[0]?.children.every(row => row.effectiveExpanded)).toBe(true);
  expect(dom.querySelectorAll('li[data-editor-key]')).toHaveLength(6);
  expect(dom.querySelector('[data-editor-search-hit]')).toBeNull();
  expect(dom.querySelector('[data-editor-search-aggregate="root"]')?.textContent).toBe('6');
  expect(dom.querySelector('[data-editor-search-hit-count="4"]')?.textContent).toBe('4');

  const all = show('all');
  expect(all.matchCount).toBe(6);
  expect(all.roots[0]?.children.every(row => !row.effectiveExpanded)).toBe(true);
  dom.innerHTML = renderEditorExplorerTree(context, all);
  expect(dom.querySelector('li[data-editor-key="root"]')?.hasAttribute('data-editor-search-hit')).toBe(true);
  expect(dom.querySelector('li[data-editor-key="a-unmatched"]')?.hasAttribute('data-editor-search-hit')).toBe(false);
  expect(dom.querySelector('li[data-editor-key="a-hidden"]')).toBeNull();

  dom.innerHTML = renderEditorExplorerTree(context, show('all', new Set(['a'])));
  const a = dom.querySelector('li[data-editor-key="a"]');
  const count = a?.querySelector('[data-editor-search-aggregate="a"]');
  expect(count?.getAttribute('aria-pressed')).toBe('true');
  expect(count?.matches('[data-editor-expand], [data-editor-placement-select], [data-editor-explorer-action]')).toBe(false);
  expect(a?.querySelector(':scope > ul')?.hasAttribute('hidden')).toBe(false);
  expect(a?.querySelector('li[data-editor-key="a-story"]')).not.toBeNull();
  expect(a?.querySelector('li[data-editor-key="a-unmatched"]')).toBeNull();
  expect(dom.querySelector('li[data-editor-key="b-unmatched"]')).not.toBeNull();
  expect(dom.querySelectorAll(':scope > ul.editor-directory-tree')).toHaveLength(1);

  dom.innerHTML = renderEditorExplorerTree(context, show('all', new Set(['a']), ''));
  expect(dom.querySelector('[data-editor-search-aggregate], [data-editor-search-hit]')).toBeNull();
  expect(dom.querySelector('li[data-editor-key="a"] > ul')?.hasAttribute('hidden')).toBe(true);
  expect(dom.querySelector('li[data-editor-key="a-unmatched"]')).not.toBeNull();
  expect(cache.structureBuilds).toBe(1);
});

it('consumes only new detached Explorer rows, preserving focused rows across a narrowing projection', () => {
  const row = (key: string) => `<li data-editor-key="${key}" data-editor-placement-key="${key}"><button type="button">${key}</button></li>`;
  const tree = (keys: string[]) => {
    const element=document.createElement('ul');
    element.className='editor-directory-tree';
    element.innerHTML=keys.map(row).join('');
    return element;
  };
  const mounted=tree(['removed','kept']);
  document.body.append(mounted);
  try {
    const kept=mounted.querySelector('li[data-editor-key=kept]')!;
    const control=kept.querySelector('button')!;
    control.focus();
    const next=tree(['kept','new']);
    const fresh=next.lastElementChild;
    const beforeRemove=vi.fn();
    patchEditorDOM(mounted,next,beforeRemove,true);
    expect(mounted.firstElementChild).toBe(kept);
    expect(document.activeElement).toBe(control);
    expect(mounted.lastElementChild).toBe(fresh);
    expect(beforeRemove).toHaveBeenCalledTimes(1);
    expect(beforeRemove).toHaveBeenCalledWith(expect.objectContaining({ textContent:'removed' }));
    const expanded=tree(['first','kept','middle','new','last']);
    const notOwned=expanded.firstElementChild;
    patchEditorDOM(mounted,expanded,beforeRemove,true);
    expect([...mounted.children].map(x=>x.textContent)).toEqual(['first','kept','middle','new','last']);
    expect(mounted.children[1]).toBe(kept);
    expect(document.activeElement).toBe(control);
    expect(expanded.firstElementChild).toBe(notOwned);
    expect(beforeRemove).toHaveBeenCalledTimes(1);
    const live=new DOMParser().parseFromString('<ul class="editor-directory-tree"><li data-editor-key="kept" data-editor-placement-key="kept"><input value="expected"></li></ul>','text/html').body.firstElementChild! as HTMLElement;
    const original=live.cloneNode(true) as HTMLElement;
    const input=live.querySelector('input')!;
    input.value='changed without changing markup';
    patchEditorDOM(live,original,()=>{},true);
    expect(input.value).toBe('expected');
    const readOnly=tree(['later']);
    const later=readOnly.firstElementChild;
    patchEditorDOM(mounted,readOnly,()=>{});
    expect(readOnly.firstElementChild).toBe(later);
    expect(mounted.firstElementChild).not.toBe(later);
  } finally {mounted.remove();}
});

import { EditorLocationHistory, restoreEditorLocationExplorer, type EditorLocation } from '../../../src/ui/workspace/editor-location-history';
import type { BrowseInstanceId } from '../../../src/ui/workspace/browse-instance-manager';

it('remembers only a true cross-placement move and restores its temporary reveal without erasing later selections',()=>{
  const service=new EditorExplorerService(),history=new EditorLocationHistory();
  service.reveal('story','s','source-place','source');
  service.selectPlacement('story','source-place');
  service.reveal('world','old','old-place','world-source');
  service.selectPlacement('world','old-place');
  const origin:EditorLocation={activeId:'tab-a' as BrowseInstanceId,resourceKey:'s',type:'story',explorer:service.snapshot('story'),source:'source',view:'browse',folded:[]};
  expect(history.rememberMove(origin,{key:'source-place',activeId:origin.activeId,type:'story',view:'browse',leftFolded:false})).toBe(false);
  const before=service.snapshot('world');
  expect(history.rememberMove(origin,{key:'temp-place',activeId:'tab-b' as BrowseInstanceId,type:'world',destinationReveal:{type:'world',placementKey:'temp-place',previous:before}})).toBe(true);
  service.reveal('world','temp','temp-place','world-source');service.selectPlacement('world','temp-place');
  const prior=service.snapshot('world'), undo:Array<()=>void>=[];
  restoreEditorLocationExplorer(history.current()!,service,u=>undo.push(u));
  expect(service.snapshot('world').selectedPlacementKey).toBe('old-place');
  expect(service.snapshot('story').selectedPlacementKey).toBe('source-place');
  undo.reverse().forEach(fn=>fn());
  expect(service.snapshot('world')).toEqual(prior);
  service.reveal('world','new','later-place','world-source');service.selectPlacement('world','later-place');
  restoreEditorLocationExplorer(history.current()!,service,()=>{});
  expect(service.snapshot('world').selectedPlacementKey).toBe('later-place');
});

it('uses the same transparent arrow at every folder and centers the management gear in a separate icon slot', () => {
  const positions: EditorExplorerNode[] = [
    {...node('init',undefined,true),presentation:{kind:'init'},actions:[{id:'manage',label:'管理',icon:'gear'}]},
    {...node('area','init',true),presentation:{kind:'area'}},
    {...node('spot','area',true),presentation:{kind:'spot'}},
    {...node('leaf','spot'),presentation:{kind:'story'}},
  ];
  const root = document.createElement('div');
  root.innerHTML = renderEditorExplorerTree({escapeHtml:value=>String(value)}, projectEditorExplorerTree(positions,{query:''}));
  const arrows = [...root.querySelectorAll('[data-editor-expand] svg')];
  expect(arrows).toHaveLength(3);
  expect(new Set(arrows.map(svg => svg.outerHTML)).size).toBe(1);
  expect(arrows[0].getAttribute('viewBox')).toBe('0 0 24 24');
  expect(root.querySelectorAll('.editor-directory-row > .editor-entity-icon')).toHaveLength(4);
  const gear = root.querySelector('.editor-directory-manage svg')!;
  expect(gear.getAttribute('viewBox')).toBe('0 0 24 24');
  expect(gear.querySelector('circle')?.getAttribute('cx')).toBe('12');
  expect(gear.querySelector('circle')?.getAttribute('cy')).toBe('12');
});
