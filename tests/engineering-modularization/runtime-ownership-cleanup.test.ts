import {expect,it,vi} from 'vitest';
import {RuntimeOwnership,type OwnedGame,type CandidateGame} from '../../src/arona-clicker/runtime/runtime-ownership';
import {GameWriteGate} from '../../src/arona-clicker/runtime/game-write-gate';
import type {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import type {PreparedContent} from '../../src/data-services/datapack/content-build';

it('retires the old gate and disposes the old instance even if metadata and unsubscribe both fail',()=>{
 const dispose=vi.fn();
 const disconnect=vi.fn(()=>{throw new Error('unsubscribe');});
 const oldGame={mutations:{commandCommit:{isBusy:false}},dispose} as unknown as GameInstance;
 const candidateGame={dispose:vi.fn()} as unknown as GameInstance;
 const ownership=new RuntimeOwnership((game,write,id)=>({game,write,id,disconnect} as unknown as OwnedGame));
 const oldWrite=new GameWriteGate('preparing');
 ownership.initialize(oldGame,oldWrite);
 const expected=ownership.current;
 const nextWrite=new GameWriteGate('preparing');
 const next={game:candidateGame,write:nextWrite,id:2,disconnect:vi.fn()} as unknown as OwnedGame;
 const candidate:CandidateGame={owner:next,expected,content:{} as PreparedContent,datapacks:[],sources:[],consumed:false};
 ownership.beginWriteBarrier(expected,false);
 expect(()=>ownership.activate(candidate,false,false,()=>{throw new Error('metadata');})).toThrow('metadata');
 expect(ownership.current).toBe(next);
 expect(candidate.consumed).toBe(true);
 expect(()=>oldWrite.assertWritable()).toThrow('Revoked');
 expect(()=>nextWrite.assertWritable()).toThrow('Fenced');
 expect(disconnect).toHaveBeenCalledTimes(1);
 expect(dispose).toHaveBeenCalledTimes(1);
 ownership.discard(candidate);
 expect(candidateGame.dispose).not.toHaveBeenCalled();
});
