import type { Datapack } from '../../data-services/contracts/datapack';
import type { PreparedContent } from '../../data-services/datapack/content-build';
import type { StoredPack } from '../../data-services/datapack/pack-manager';
import type { RuntimeContentCoordinator } from '../services/runtime/runtime-content-coordinator';
import type { RuntimeWorldContentCoordinator } from '../services/world/runtime-world-content-coordinator';
import type { RuntimeDefinitionEditor } from '../services/world/spot-content-service';
import type { ThemeContentEditorService } from '../services/presentation/theme-content-editor-service';
import type { GameInstanceOptions } from './runtime-options';
import type { GameInstance } from './runtime-game-instance';
import { GameWriteGate } from './game-write-gate';
import { createPreparedGame, type GameStart, type PreparedPictures } from './runtime-installation';

export interface OwnedGame {
  readonly id: number;
  readonly game: GameInstance;
  readonly write: GameWriteGate;
  readonly runtimeContent: RuntimeContentCoordinator;
  readonly runtimeWorldContent: RuntimeWorldContentCoordinator;
  readonly runtimeDefinitionEditor: RuntimeDefinitionEditor;
  readonly themeContentEditor: ThemeContentEditorService;
  readonly disconnect: () => void;
}

export interface CandidateGame {
  readonly owner: OwnedGame;
  readonly content: PreparedContent;
  readonly datapacks: readonly Datapack[];
  readonly sources: readonly StoredPack[];
  readonly expected: OwnedGame;
  consumed: boolean;
}

/** Sole publication slot. Candidate construction and cleanup are detached from
 * the app's adopted metadata, while the live write gate changes exactly once. */
export class RuntimeOwnership {
  private owner?:OwnedGame;
  private sequence=1;
  private fenced=false;
  constructor(private readonly connect:(game:GameInstance,write:GameWriteGate,id:number)=>OwnedGame){}
  get currentOrUndefined(){return this.owner;}
  get current():OwnedGame{
    if(!this.owner)throw new Error('游戏宿主尚未拥有实例。');
    return this.owner;
  }
  get writeBarrier():boolean{return this.fenced;}
  initialize(game:GameInstance,write:GameWriteGate):void{
    if(this.owner)throw new Error('游戏宿主已拥有实例。');
    this.owner=this.connect(game,write,this.sequence++);
    write.activate(false);
  }
  beginWriteBarrier(owner:OwnedGame,observing:boolean):void{
    if(this.current!==owner||observing||owner.game.mutations.commandCommit.isBusy)throw new Error('当前操作尚未稳定，不能切换游戏。');
    this.setWriteBarrier(true);
  }
  setWriteBarrier(fenced:boolean):void{
    if(this.fenced===fenced)return;
    if(fenced)this.current.write.fence();else this.current.write.reopen();
    this.fenced=fenced;
  }
  stage(content:PreparedContent,datapacks:readonly Datapack[],sources:readonly StoredPack[],start:GameStart,
    options:GameInstanceOptions,pictures:readonly PreparedPictures[],destroyed:boolean):CandidateGame{
    if(destroyed)throw new Error('游戏宿主已退出。');
    const expected=this.current,write=new GameWriteGate('preparing');
    const game=createPreparedGame(content,start,options,write,pictures);
    try{return {owner:this.connect(game,write,this.sequence++),content,datapacks:[...datapacks],sources:[...sources],expected,consumed:false};}
    catch(error){game.dispose();throw error;}
  }
  discard(candidate:CandidateGame):void{
    if(candidate.consumed)return;
    candidate.consumed=true;
    try { candidate.owner.disconnect(); } finally { candidate.owner.game.dispose(); }
  }
  activate(candidate:CandidateGame,destroyed:boolean,observing:boolean,publishMetadata:(old:OwnedGame)=>void):void{
    if(candidate.consumed||destroyed||candidate.expected!==this.current)throw new Error('候选游戏已失效。');
    const old=this.current;
    if(observing||old.game.mutations.commandCommit.isBusy)throw new Error('当前操作尚未稳定，不能接管游戏。');
    candidate.owner.write.activate(this.fenced);
    old.write.revoke();
    candidate.consumed=true;
    this.owner=candidate.owner;
    // Metadata is published only when the active write owner has been exchanged;
    // the retired gate can never reopen (even if metadata publication fails).
    let failed=false;
    try { publishMetadata(old); } catch(error) { failed=true; throw error; }
    finally {
      // Never leak the revoked owner if a metadata/author unsubscribe hook fails.
      try { try { old.disconnect(); } finally { old.game.dispose(); } }
      catch(error){ if(!failed) throw error; }
    }
  }
}
