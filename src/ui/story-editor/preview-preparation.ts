

import type { StoryDocumentSession } from './document-session';

import type { StoryAuthoringPreviewTarget } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { StoryEditorHost } from './host';

import { type PackWorkingCopy } from '../../data-services/datapack/working-copy';

interface WorkingStoryPreviewPort{documents:StoryDocumentSession;runtime():StoryEditorHost['workbenchContentRuntime'];open():boolean;recordError():void;}
export function prepareStoryWorkingPreview(port:WorkingStoryPreviewPort,copy:PackWorkingCopy,target:StoryAuthoringPreviewTarget){
    const canWrite=port.documents.authorViewGuard(),visit=port.documents.visitGuard(),version=port.documents.authorFileView;
    const canPreview=()=>visit()&&(canWrite()||Boolean(version?.declaration?.choice
      &&version.generation===port.documents.authorFileView?.generation&&version.declaration.choice===port.documents.authorFileView.declaration?.choice));
    if(!canPreview())return;
    const runtime=port.runtime();
    if(!runtime)return;
    const browse=port.documents.activeBrowseInstance,source=port.documents.readWorkingTarget(),authorSession=runtime.workingCopies.workingStamp(copy);
    const sameView=()=>{
      if(!canPreview()||!port.open()||port.documents.activeBrowseInstance.id!==browse.id||port.documents.activeBrowseInstance.state!==browse.state)return false;
      const live=port.documents.workingTargetSource();
      if(!live||live.copy.recordId!==copy.recordId||live.id!==source?.id||live.kind!==source?.kind)return false;
      const session=runtime.workingCopies.workingStamp(live.copy);
      return session?.recordEpoch===authorSession?.recordEpoch&&session?.sessionId===authorSession?.sessionId;
    };
    return {sameView,start:(current:()=>boolean)=>runtime.createWorkingStoryAuthoringPreview(copy,target,source&&{
      path:source.path,kind:source.kind,id:source.id,current,
      onRecordError:()=>port.recordError(),
    })};
  }