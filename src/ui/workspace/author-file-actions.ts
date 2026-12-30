import type { ModalManager } from '../interaction/modal';
import type { ToastLevel } from '../components/shared/toast';
import type { EditorResourceOpenRequest } from './editor-resource-request';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { RuntimeWorkbenchPort } from '../../arona-clicker/runtime/runtime-ui-host';

/** Dialog-specific actions. No game object, source registry or controller can be
 * recovered from these capabilities. The file owner receives its runtime port separately. */
export interface AuthorFileActions {
  authoringIndex?(): import('../../data-services/authoring/authoring-project-index').AuthoringProjectIndex|undefined;
  readonly modal:Pick<ModalManager,'open'|'close'>;
  toast(message:string,level?:ToastLevel):void;
  refresh():void;
  preserveRuntimeDraft(id:string):void;
  blocked():boolean;
  prepareNavigation():()=>boolean;
  editorOpen():boolean;
  /** Opaque identity only; the file dialog cannot invoke provider internals. */
  markdownProvider():object|undefined;
  openResource(request:EditorResourceOpenRequest):boolean;
  openDeclaration(record:string,table:string,id:string,path?:string,locate?:boolean):boolean;
}

export interface AuthorDiagnosticActions {
  readonly modal:Pick<ModalManager,'open'|'close'>;
  openExact(runtime:RuntimeWorkbenchPort,copy:PackWorkingCopy,path:string,pointer:string|undefined,current:()=>boolean):boolean;
}
