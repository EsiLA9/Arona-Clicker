import type { DatapackWorkspaceSelection } from './datapack-workspace-state';
import type { EditorWorkspaceTheme } from './editor-workspace-appearance';
import type { EditorReturn } from './editor-return';
import { createEditorBrowseInstanceManager } from './editor-browse-instances';
import { EditorExplorerService } from './editor-explorer-service';
import { createEditorWorkspaceColumn, createEditorWorkspaceFrame } from './editor-workspace-frame';
import { editorLayout, editorToolIcon, editorWorkspaceEdges, type EditorLayoutState, type EditorWorkspaceChrome, type EditorWorkspaceView } from './editor-workspace';
import type { WorkspaceColumnSpec } from '../components/shared/workspace-frame';
import type { UIContext } from '../runtime/context';
import type { BrowseInstanceSnapshot } from './browse-instance-manager';
import type { EditorExplorerStateSnapshot } from './editor-explorer-service';
import { createEditorExplorerColumn, type EditorExplorerProvider } from './editor-explorer-column';

export const editorExplorerTypes = [
  { id: 'datapacks', name: 'Datapacks', icon: editorToolIcon('pack') },
  { id: 'story', name: 'Storys', get icon() { return storyWorkIcon; } },
  { id: 'world', name: 'IAS', icon: editorToolIcon('locate') },
] as const;

export const packManagementWorkType = 'pack-management';
const packManagementPage = { id: packManagementWorkType, name: '数据包管理', icon: editorToolIcon('apply') };

export type EditorExplorerType = typeof editorExplorerTypes[number]['id'];

export interface EditorWorkbenchExternalSession {
  readonly theme: EditorWorkspaceTheme;
  readonly returnTo: EditorReturn;
}

export interface EditorWorkbenchBusinessChrome {
  readonly commands: string;
  readonly status: string;
  readonly canDuplicate: boolean;
  readonly temporaryView?: boolean;
  readonly viewOverride?: EditorWorkspaceView;
  readonly instancesVisible?: boolean;
}

export interface EditorWorkbenchBusinessProjection extends EditorWorkbenchBusinessChrome {
  readonly columns: readonly WorkspaceColumnSpec[];
  /** Only a scoped temporary scene such as Story preview may replace the Explorer slot. */
  readonly leftColumnOwner?: typeof packManagementWorkType;
  readonly temporaryLeftColumn?: { readonly owner: 'story-preview'; readonly column: WorkspaceColumnSpec };
}

export interface EditorWorkbenchProjection {
  readonly context: EditorWorkbenchCompositionContext;
  readonly chrome: EditorWorkspaceChrome;
  readonly frame: ReturnType<typeof createEditorWorkspaceFrame>;
}

/** Short-lived read view assembled from the three authoritative services for one render/update. */
export interface EditorWorkbenchCompositionContext {
  readonly activeExplorerType: EditorExplorerType;
  readonly packManagement?: 'active' | 'background';
  readonly explorerState: EditorExplorerStateSnapshot;
  readonly browseInstances: BrowseInstanceSnapshot<unknown>;
  readonly layout: Readonly<EditorLayoutState>;
}

const storyWorkIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h4.5A2.5 2.5 0 0 1 10 6.5V17a3.2 3.2 0 0 0-2.5-1.3H3zm14 0h-4.5A2.5 2.5 0 0 0 10 6.5V17a3.2 3.2 0 0 1 2.5-1.3H17z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

export function createEditorWorkbenchChrome(context: EditorWorkbenchCompositionContext,
  business?: EditorWorkbenchBusinessChrome): EditorWorkspaceChrome {
  return {
    layout: context.layout, edges: editorWorkspaceEdges(['left', 'center', 'right']),
    temporaryView: business?.temporaryView ?? false, viewOverride: business?.viewOverride,
    instancesVisible: business?.instancesVisible,
    workTypes: [
      ...editorExplorerTypes.map(type => ({ ...type, active: context.packManagement !== 'active' && context.activeExplorerType === type.id })),
      { ...packManagementPage, active: context.packManagement === 'active' },
    ],
    instances: [...context.browseInstances.instances.map(instance => ({
      id: instance.id, title: instance.presentation.title,
      typeLabel: instance.presentation.typeLabel, label: instance.presentation.title,
      icon: instance.presentation.icon, status: instance.presentation.status,
      active: context.packManagement !== 'active' && instance.id === context.browseInstances.activeBrowseInstanceId,
    })), ...(context.packManagement ? [{
      id: packManagementPage.id, title: packManagementPage.name, icon: packManagementPage.icon,
      active: context.packManagement === 'active', locatable: false,
    }] : [])],
    canDuplicate: business?.canDuplicate ?? false,
    commands: business?.commands ?? '', status: business?.status ?? '尚未打开浏览实例',
  };
}

/** Owns one advanced-editor session and its shared instance manager. Geometry remains in EditorLayoutService. */
export class EditorWorkbench {
  readonly browseInstances = createEditorBrowseInstanceManager();
  readonly explorer = new EditorExplorerService();
  activeExplorerType: EditorExplorerType = 'story';
  packManagement?: 'active' | 'background';
  readonly packManagementSelection: DatapackWorkspaceSelection = { section: 'all', mode: 'classic', selectedPackId: null };
  private current?: EditorWorkbenchExternalSession;

  get session(): EditorWorkbenchExternalSession | undefined { return this.current; }
  get isOpen(): boolean { return Boolean(this.current); }
  get activeTheme(): EditorWorkspaceTheme | undefined { return this.current?.theme; }

  composition(): EditorWorkbenchCompositionContext {
    return {
      activeExplorerType: this.activeExplorerType, packManagement: this.packManagement, explorerState: this.explorer.snapshot(this.activeExplorerType),
      browseInstances: this.browseInstances.snapshot(), layout: editorLayout.state,
    };
  }

  /** Compose only the common frame and chrome; provider columns/commands are read from this call's live projection. */
  project(ctx: UIContext, provider: EditorExplorerProvider, business?: EditorWorkbenchBusinessProjection): EditorWorkbenchProjection {
    const composition = this.composition();
    const businessColumns = business?.columns ?? [];
    const businessLeft = businessColumns.find(column => column.slot === 'left');
    if (businessLeft && (business?.leftColumnOwner !== packManagementWorkType || this.packManagement !== 'active')) throw new Error('Business projection cannot provide a persistent Workbench Explorer column.');
    if (business?.temporaryLeftColumn && (!business.temporaryView || business.temporaryLeftColumn.owner !== 'story-preview'
      || business.temporaryLeftColumn.column.slot !== 'left')) {
      throw new Error('A temporary left-column override requires an owner and an active temporary view.');
    }
    const columns = [businessLeft ?? business?.temporaryLeftColumn?.column ?? createEditorExplorerColumn(ctx, this.activeExplorerType, this.explorer, provider),
      businessColumns.find(column => column.slot === 'center') ?? createEditorWorkspaceColumn(ctx, { key: 'editor-content', slot: 'center', bindingKey: 'empty-workbench',
        workspaceOwner: 'editor-workbench', hostId: 'editor-content', themeScope: 'center.editor', title: '内容',
        content: '<p class="editor-workbench-empty" role="status">从左侧目录打开资源，或切换工作类型。</p>' }),
      businessColumns.find(column => column.slot === 'right') ?? createEditorWorkspaceColumn(ctx, { key: 'editor-inspector', slot: 'right', bindingKey: 'empty-workbench',
        workspaceOwner: 'editor-workbench', hostId: 'editor-inspector', themeScope: 'right.editor', title: '属性',
        visible: editorLayout.state.mode === 'advanced', content: '' })];
    const chrome = createEditorWorkbenchChrome(composition, business);
    return { context: composition, chrome, frame: createEditorWorkspaceFrame('editor-workbench', columns) };
  }

  enter(session: EditorWorkbenchExternalSession): boolean {
    if (this.current) return false;
    this.current = session;
    return true;
  }

  leave(): EditorWorkbenchExternalSession | undefined {
    const session = this.current;
    this.current = undefined;
    if (this.packManagement === 'active') this.packManagement = 'background';
    return session;
  }
}
