import type { StoryAdvanceResult } from '../../contracts/runtime/results';
import type { StoryPresentationView } from '../../contracts/runtime/story-presentation';
import type { StoryNodeSession } from './story-node-session';
import { detachReceipt } from '../../runtime/command-commit';

interface InputReceipt {
  token: string;
  input: string | undefined;
  runId: string | undefined;
  worldProgressId: string | undefined;
  result: StoryAdvanceResult;
}
interface InputPorts {
  isBusy(): boolean;
  view(): StoryPresentationView | null;
  worldProgressId(): string | undefined;
  session(): StoryNodeSession | undefined;
  failedEffect(): string | undefined;
  transact(work: () => StoryAdvanceResult): StoryAdvanceResult;
  retryEffect(session: StoryNodeSession): StoryAdvanceResult;
  resumeFinishing(session: StoryNodeSession): StoryAdvanceResult;
  advance(optionId: string | undefined, allowClick: boolean): StoryAdvanceResult;
  markProgressChanged(): void;
}

/** Deduplicates input by exact run, world, channel, token and command signature. */
export class StoryInputReceipts {
  private readonly receipts = new Map<string, InputReceipt>();
  constructor(private readonly ownerKey: (owner: string | null) => string) {}
  clear(): void { this.receipts.clear(); }
  previousToken(owner: string | null): string | undefined { return this.receipts.get(this.ownerKey(owner))?.token; }
  accept(owner: string | null, token: string, phase: 'input' | 'continue',
    optionId: string | undefined, replayId: string | undefined, ports: InputPorts,
  ): StoryAdvanceResult {
    if (ports.isBusy()) return { success:false,error:'Busy' };
    const channel = replayId ? JSON.stringify(['isolated',replayId]) : this.ownerKey(owner);
    const view = ports.view();
    const input = phase === 'continue' ? undefined : JSON.stringify(['input',optionId ?? null]);
    const last = this.receipts.get(channel);
    if (token && last?.token === token && last.worldProgressId === ports.worldProgressId() && (!view?.runId || last.runId === view.runId)) {
      if (input !== last.input) return {success:false,error:'StepConflict'};
      const prior = last.result;
      return prior.success && prior.finished && prior.settlement?.status === 'committed'
        ? detachReceipt({ ...prior, settlement: { ...prior.settlement, replayed:true } }) : prior;
    }
    if (!token || view?.token !== token) return { success:false,error:'StaleToken' };
    if (view.phase !== phase) return { success:false,error:'PresentationPending' };
    const session = ports.session();
    if (!session) return { success:false,error:'NoActiveStory' };
    const retryTerminal = phase === 'continue' && session.finishing?.phase === 'terminal';
    const retryEffect = phase === 'continue' && ports.failedEffect();
    const result = ports.transact(() => retryEffect ? ports.retryEffect(session)
      : phase === 'continue' && session.finishing
        ? ports.resumeFinishing(session)
        : ports.advance(optionId, phase === 'input'));
    if (result.success && !(retryTerminal && result.finished && result.settlement?.status === 'rejected')) {
      this.receipts.delete(channel);
      this.receipts.set(channel,{token,input,runId:view.runId,worldProgressId:ports.worldProgressId(),result:detachReceipt(result)});
      if (this.receipts.size > 128) this.receipts.delete(this.receipts.keys().next().value!);
      ports.markProgressChanged();
    }
    return result;
  }

}
