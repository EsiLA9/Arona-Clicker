import { dialogue } from './cast-model';
import type { EditorExplorerDescription } from '../workspace/editor-explorer-column';
import type { StoryExplorerState } from './pack-source';
import type { UIContext } from '../runtime/context';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import type { StoryDraftNode, StorySender } from './model';

export function castExplorer(state: StoryExplorerState, tools: string, ctx: UIContext, explorer: EditorExplorerStateSnapshot,
  nodes: readonly StoryDraftNode[], selected: string | undefined, avatar: (ctx: UIContext, sender: StorySender) => string, senders: readonly StorySender[]): EditorExplorerDescription {
  const variants = ctx.game.registry.characterVariants;
  const schools = new Map<string, string[]>();
  for (const variant of variants.values()) {
    const school = variant.school || '其他';
    if (!schools.has(school)) schools.set(school, []);
    schools.get(school)!.push(variant.id);
  }
  const byKey = new Map(senders.filter(item => item.speaker).map(item => [item.speaker!, item]));
  const used = new Set<string>();
  for (const node of nodes) {
    const speaker = dialogue(node)?.speaker;
    if (speaker && byKey.has(speaker)) used.add(speaker);
  }
  const positions: EditorExplorerNode[] = [];
  let selectedPlacementKey: string | undefined;
  const group = (parentKey: string, label: string, ids: Iterable<string>) => {
    positions.push({ placementKey: parentKey, label, folder: {}, searchableText: [label] });
    for (const id of ids) {
      const variant = variants.get(id);
      const sender = byKey.get(id);
      if (!sender) continue;
      const placementKey = JSON.stringify([parentKey, id]);
      if (selected === sender.id) selectedPlacementKey ??= placementKey;
      positions.push({ placementKey, parentKey, label: sender.label,
        searchableText: [label, variant?.school ?? label, sender.label, variant?.name ?? sender.label, id],
        presentation: { sender: { id: sender.id, avatar: avatar(ctx, sender) }, tooltip: sender.label + ' · ' + id },
        selectDisabledReason: selected === undefined ? '请先打开可编辑的 Story。' : undefined });
    }
  };
  if (used.size) group('cast:current', '本篇角色', used);
  const local = senders.filter(item => item.id.startsWith('cast:') && !used.has(item.speaker!));
  if (local.length) group('cast:local', '本篇未出场', local.map(item => item.speaker!));
  const npcs = senders.filter(item => item.id.startsWith('npc:') || item.id === 'teacher');
  if (npcs.length) group('cast:npc', '公共人物', npcs.map(item => item.speaker!));
  for (const [label, ids] of schools) group('cast:school:' + label, label, ids);
  const ratio = state.castRatio ?? 50;
  return {
    title: '演出角色', treeOnly: true, leaveAction: 'data-column-back',
    className: 'story-editor-column story-editor-left',
    panes: [{
      key: 'story-cast', title: '演出角色', scrollKey: 'story-cast', listKey: 'story-cast',
      tools,
      search: { channel: 'story-cast', label: '搜索演出角色', placeholder: '名称、学校或变体 ID' },
      tree: { positions, emptyMessage: '暂无角色变体', noMatchMessage: '没有匹配的角色变体',
        options: { selectedPlacementKey, expandedOverrides: explorer.expandedOverrides,
          searchExpandedOverrides: explorer.searchExpandedOverrides, defaultExpanded: node => node.placementKey === 'cast:current' } },
      wrapDirectory: (search, scroll) => `<div class="neo-cast" style="--cast-ratio:${ratio}%">
        <section aria-label="角色变体">${search}${scroll}</section>
        <div class="neo-cast-divider" role="separator" tabindex="0" aria-label="调整上下区域比例" aria-orientation="horizontal"
          aria-valuemin="15" aria-valuemax="85" aria-valuenow="${ratio}" title="拖动调整比例，双击均分"></div>
        <section aria-label="最近节点"></section>
      </div>`,
      mount(root, { signal }) {
        const body = root.querySelector<HTMLElement>('.neo-cast')!;
        const grip = body.querySelector<HTMLElement>('.neo-cast-divider')!;
        const resize = (value: number) => {
          const percent = Math.max(15, Math.min(85, Math.round(value)));
          state.castRatio = percent;
          body.style.setProperty('--cast-ratio', percent + '%');
          grip.setAttribute('aria-valuenow', String(percent));
        };
        let drag: { id: number; y: number; start: number } | undefined;
        grip.addEventListener('pointerdown', event => {
          if (event.button !== 0 || !event.isPrimary) return;
          grip.setPointerCapture(event.pointerId);
          drag = { id: event.pointerId, y: event.clientY, start: state.castRatio ?? 50 };
        }, { signal });
        grip.addEventListener('pointermove', event => {
          if (drag?.id === event.pointerId)
            resize(drag.start + 100 * (event.clientY - drag.y) / Math.max(1, body.clientHeight));
        }, { signal });
        grip.addEventListener('lostpointercapture', () => { drag = undefined; }, { signal });
        grip.addEventListener('dblclick', () => resize(50), { signal });
        grip.addEventListener('keydown', event => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          resize((state.castRatio ?? 50) + (event.key === 'ArrowUp' ? -5 : 5));
        }, { signal });
      },
    }],
  };
}
