import type { GameCommands } from '../../arona-clicker/contracts/index';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { ProjectRead } from '../../data-services/datapack/project-source';
import type { UIContext } from '../runtime/context';
import type { ModalManager } from '../interaction/modal';
import type { PopoverManager } from '../interaction/popovers';
import type { ToastService } from '../components/shared/toast';
import type { EditorWorkbench, EditorWorkbenchProjection } from '../workspace/editor-workbench';
import type { WorkspaceColumns } from '../workspace/workspace-columns';
import type { EditorWorkspaceTheme } from '../workspace/editor-workspace-appearance';
import type { EditorWorkspaceChrome } from '../workspace/editor-workspace';
import type { WorkbenchContentRuntime } from '../workspace/pack-working-files';
import type { EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import type { BrowseInstanceSeed, BrowseInstanceId } from '../workspace/browse-instance-manager';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import type { UIUpdateRequest } from '../update/ui-update-types';
import type { StoryDirectoryBrowseState } from './directory-instance';

/** Story documents need source projections, workbench operations and shared
 * interactions; they neither receive nor recover the game controller. */
export interface StoryEditorHost {
  readonly root: HTMLElement;
  readonly game: RuntimeUiReadModel;
  readonly commands: Pick<GameCommands, 'saveStoryDefinition'|'themeContentEditor'|'createStoryAuthoringPreview'|'validateStoryAuthoring'|'applyStoryAuthoring'|'saveStoryAuthoringToPack'|'renameStoryInPack'>;
  readonly host: {readonly packs: ReturnType<typeof createRuntimeUiHost>['packs']};
  readonly modal: ModalManager;
  readonly toast: Pick<ToastService,'show'>;
  readonly popovers: Pick<PopoverManager,'dismissBeforeRootMutation'>;
  readonly columns: Pick<WorkspaceColumns,'node'|'mount'|'update'>;
  readonly workbench: Pick<EditorWorkbench,'projectActive'|'navigation'|'explorer'|'session'|'authorFileView'|'isOpen'|'activeExplorerType'|'saveDescriptions'|'transitionInProgress'>;
  readonly browseInstances: EditorWorkbench['browseInstances'];
  readonly workbenchContentRuntime: WorkbenchContentRuntime | undefined;
  readonly nextTheme: boolean;
  readonly legacyAuthoringRetired: boolean;
  themedContext(): UIContext;
  activeEditorTheme(): EditorWorkspaceTheme | undefined;
  authoringProjectIndex(): AuthoringProjectIndex | undefined;
  authorStoryWorkingProjects(): ReadonlyMap<string,{copy:{revision:number};project?:ProjectRead;error?:string}>;
  captureActiveWorkbenchView(ignoreFileSource?: boolean):()=>boolean;
  closeEditorWorkspace():void;
  createEditorWorkbenchProjection(ctx:UIContext):EditorWorkbenchProjection;
  dispatchEditorResource(request:EditorResourceOpenRequest):boolean;
  enterEditorRoute(kind:'story-editor'):boolean;
  navigateEditorResource(request:EditorResourceOpenRequest):boolean;
  openAuthorDeclaration(record:string,table:string,id:string,path?:string,locate?:boolean):boolean;
  openManagedStoryDocument(seed:BrowseInstanceSeed<EditorBrowseInstanceState>,duplicate?:boolean,replace?:BrowseInstanceId):boolean;
  openStoryDirectoryResource(resource:StoryDirectoryBrowseState['management']['resource'],target?:StoryDirectoryBrowseState['management']['archiveTarget']):boolean;
  reflectWorkbenchChrome(ctx:UIContext,shell:HTMLElement,chrome:EditorWorkspaceChrome):boolean;
  refreshWorkbenchFileView():void;
  refreshTheme():void;
  render():void;
  requestUIUpdate(request:UIUpdateRequest):void;
  openPackManager():void;
}
