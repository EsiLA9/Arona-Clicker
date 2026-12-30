import type {UIContext} from '../runtime/context';
import type {NaviItem,NaviProvider} from '../components/shared/navi';
import type { ModalManager } from '../interaction/modal';
import type { AuthorFileActions } from './author-file-actions';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { WorkbenchContentRuntime } from './pack-working-files';
import type { EditorExplorerStateSnapshot } from './editor-explorer-service';
import type { WorkbenchToolState } from './editor-browse-instances';
import type { EntitySection } from './entity-routes';

/** Data resolution cannot navigate or edit. Facts are re-read when the pack or working copy changes. */
export interface EntitySources {
  readonly packs:Partial<Pick<PackCatalogReadModel,'getPackRecord'|'getPackCatalog'|'getRunningPackRevision'|'getRunningPackSources'|'getEditorPackSources'|'isPackInteractionBlocked'>>;
  readonly runtime:WorkbenchContentRuntime|undefined;
  index():AuthoringProjectIndex|undefined;
}
export interface EntityWorkbenchActions extends EntitySources {
  readonly files:AuthorFileActions;
  readonly effectEditorModal?: ModalManager;
  referenceDirectory?<T extends NaviItem>(ctx:UIContext):NonNullable<NaviProvider<T>['directory']>;
  readonly loadingSources:boolean;
  explorer(section:EntitySection):EditorExplorerStateSnapshot;
  captureView(ignoreFileSource?:boolean):()=>boolean;
  canWriteDocument(state:WorkbenchToolState):boolean;
  updateDocument(state:WorkbenchToolState):void;
}
