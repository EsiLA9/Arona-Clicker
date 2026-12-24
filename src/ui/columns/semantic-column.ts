import type { UIContext } from '../runtime/context';
import type { WorkspaceColumnSpec } from '../workspace/workspace-frame-contracts';

/** Recomputes dynamic semantic content from its original explicit binding and options. */
export type SemanticColumnRefresh = (ctx: UIContext) => WorkspaceColumnSpec;

export interface SemanticColumnSpec extends WorkspaceColumnSpec {
  semanticRefresh?: SemanticColumnRefresh;
}
