import type { UIContext } from '../runtime/context-contracts';
import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import type { StoryDraft, StoryDraftNode, StoryEditorState, StoryEditorTarget } from './model';
import type { PropertyPath } from './property-model';
export type StoryInput = HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement;
export interface BindingState {readonly state:StoryEditorState;requestRefresh():void;}
export interface WorkingNodeBinding {
  mutateWorkingNode(mutate:(draft:StoryDraft,node:StoryDraftNode,state:StoryEditorState)=>boolean,accepts:(node:StoryDraftNode)=>boolean,options?:{nodeId?:string|null;fileOnly?:boolean}):boolean|undefined;
  mutateWorkingOperation(mutate:(draft:StoryDraft,node:StoryDraftNode,state:StoryEditorState)=>boolean):boolean|undefined;
}
export interface StoryReadBinding {
  editorContext():UIContext;
  readonly registry:ContentCatalogQueryPort;
  readonly writeBlocked:boolean;
}
export interface PropertyBinding {parsePropertyPath(raw?:string):PropertyPath|null;}
