import type { UIContext } from '../runtime/context';
import type { RuntimeEditorProblemInput } from './form';
import { TAG_PROTOTYPE, renderCollection } from './collection-prototypes';

export function renderTagList(ctx: UIContext, items: readonly string[], problems: readonly RuntimeEditorProblemInput[] = []): string {
  return renderCollection(ctx, TAG_PROTOTYPE, items, problems);
}
