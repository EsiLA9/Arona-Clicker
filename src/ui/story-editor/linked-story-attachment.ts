import type { UIContext } from '../runtime/context';
import type { StoryCardGradient } from '../../data-services/contracts/story-card-gradient';
import { renderStoryEditorTarget } from './target-view';

export type SelectedStoryReference =
  | { readonly status: 'ready'; readonly id: string; readonly recordId: string; readonly title: string; readonly gradient?: StoryCardGradient; readonly token: string }
  | { readonly status: 'empty' | 'missing' | 'ambiguous' | 'outside' | 'pending' | 'invalid'; readonly id: string };

const statusLabel = {
  empty: '尚未选择剧情',
  missing: '找不到已关联的剧情',
  ambiguous: '剧情 ID 冲突，无法打开',
  outside: '剧情来源不在当前包及已加载依赖内',
  pending: '正在读取关联剧情，暂不能打开',
  invalid: '关联剧情所选版本无法读取',
};

/** This attachment uses the resolved field value, not the search box or a provisional selection. */
export function prepareLinkedStoryAttachment(root: ParentNode, ctx: UIContext, value: SelectedStoryReference): void {
  const host = root.querySelector<HTMLElement>('[data-linked-story-attachment]');
  if (!host) return;
  const ready = value.status === 'ready' ? value : undefined;
  host.dataset.linkedStoryState = value.status;
  host.innerHTML = renderStoryEditorTarget(ctx, 'story', value.id, ready?.title ?? '', Boolean(ready), {
    gradient: ready?.gradient,
    unavailableLabel: value.status === 'ready' ? undefined : statusLabel[value.status],
  });
  const card = host.querySelector<HTMLButtonElement>('button')!;
  card.dataset.linkedStoryTarget = ready?.token ?? '';
  card.dataset.editorKey = 'linked-story-attachment-card';
}
