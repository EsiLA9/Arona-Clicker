import type { PackWorkingCopy, PackWorkingCopies } from '../../data-services/datapack/working-copy';
import { AuthorViewSave, type AuthorViewSavePort, type AuthorViewSaveResult } from '../workspace/author-view-save';
import type { StoryEditorTarget } from './model';
import type { StoryBrowseInstanceState } from './workspace-session';

type SaveCopies=AuthorViewSavePort & Pick<PackWorkingCopies,'subscribePersistence'>;
export type StoryWorkingDocumentSource={copies:SaveCopies;copy:PackWorkingCopy}&StoryEditorTarget;
interface WorkingDocumentSavePorts {
  session():object|undefined;
  open():boolean;
  owner():StoryBrowseInstanceState;
  revision():number|undefined;
  currentSource():StoryWorkingDocumentSource|undefined;
  refresh():void;
}
interface SaveLease {
  readonly session:object;
  readonly owner:StoryBrowseInstanceState;
  readonly key:string;
  readonly copies:SaveCopies;
  readonly lease:AuthorViewSave;
  readonly release:()=>void;
}

/** A view borrows publication of native save receipts, never ownership of the
 * accepted storage action. Scope includes session, exact store, browse owner
 * and logical source identity. Input generations are separate from file revisions. */
export class StoryWorkingDocumentSaveSession {
  private current?:SaveLease;
  private readonly actions=new WeakMap<StoryBrowseInstanceState,{readonly key:string;readonly copy:PackWorkingCopy;readonly copies:SaveCopies}>();
  private readonly generations=new WeakMap<StoryBrowseInstanceState,number>();
  constructor(private readonly ports:WorkingDocumentSavePorts){}
  get binding(){return this.current;}
  key(source:StoryWorkingDocumentSource):string{
    return JSON.stringify([source.copy.recordId,source.kind==='entry'?source.table??source.kind:source.kind,source.id,this.ports.revision()]);
  }
  recordAction(owner:StoryBrowseInstanceState,key:string,copy:PackWorkingCopy,copies:SaveCopies):void{this.actions.set(owner,{key,copy,copies});}
  acceptedAction(owner:StoryBrowseInstanceState){return this.actions.get(owner);}
  inputGeneration(owner:StoryBrowseInstanceState):number|undefined{return this.generations.get(owner);}
  noteInput(owner:StoryBrowseInstanceState):void{this.generations.set(owner,(this.generations.get(owner)??0)+1);}
  release():void{
    const old=this.current;this.current=undefined;
    old?.lease.dispose();
    old?.release();
  }
  lease(source:StoryWorkingDocumentSource):SaveLease|undefined{
    const session=this.ports.session();
    if(!session||!this.ports.open())return;
    const owner=this.ports.owner(),key=this.key(source);
    const old=this.current;
    if(old?.session===session&&old.owner===owner&&old.key===key&&old.copies===source.copies)return old;
    this.release();
    const next:SaveLease={session,owner,key,copies:source.copies,lease:new AuthorViewSave(source.copies),
      release:source.copies.subscribePersistence(source.copy.recordId,copy=>{
        if(this.current!==next||this.ports.session()!==session||!this.ports.open()||this.ports.owner()!==owner)return;
        const active=this.ports.currentSource();
        if(active?.copies===source.copies&&active.copy===copy&&this.key(active)===key)this.ports.refresh();
      })};
    this.current=next;return next;
  }
  async save(source:StoryWorkingDocumentSource|undefined,canWrite:()=>boolean,documentExists:()=>boolean):Promise<AuthorViewSaveResult|undefined>{
    const binding=source&&this.lease(source);
    if(!source||!binding||!documentExists())return;
    const generation=this.inputGeneration(binding.owner);
    const observer={
      current:()=>{
        const active=this.ports.currentSource();
        return canWrite()&&this.current===binding&&this.ports.session()===binding.session&&this.ports.open()
          &&this.ports.owner()===binding.owner&&this.inputGeneration(binding.owner)===generation
          &&active?.copies===binding.copies&&active.copy===source.copy&&this.key(active)===binding.key;
      },
      publish:()=>this.ports.refresh(),
    };
    const state=binding.lease.state(source.copy);
    return state.kind==='failed'||state.kind==='checking'?binding.lease.retry(source.copy,observer):binding.lease.save(source.copy,observer);
  }
  releaseIfInactive(source:StoryWorkingDocumentSource|undefined):void{
    if(!source||!this.ports.open()||this.current?.owner!==this.ports.owner()
      ||this.current.session!==this.ports.session()||this.current.copies!==source.copies||this.current.key!==this.key(source))this.release();
  }
}
