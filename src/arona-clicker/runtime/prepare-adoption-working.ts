import { AuthorActionNotSaved, AuthorSaveUnconfirmed, AuthorWriteConflict, sameSavedStamp, type SavedStamp } from '../../data-services/datapack/author-save-contract';
import type { PackWorkingCopies, PackWorkingCopy } from '../../data-services/datapack/working-copy';

/** Pin saved targets, then seal every author draft and recheck the same capture at commit. */
export async function prepareAdoptionWorking(
 workingCopies: Pick<PackWorkingCopies,'authorSaveState'|'isAuthorView'|'flush'|'saveAuthorTarget'|'capture'|'protectSwitchDraft'|'get'|'switchDraftStillCurrent'|'isDirty'>,
 copies:ReadonlyMap<string,PackWorkingCopy>, enabled:ReadonlySet<string>, saving:readonly PackWorkingCopy[],
 expectedSaved:Map<string,SavedStamp>, formalAdoption:boolean, onProtect:()=>void,
){
      const hasAuthorConflict = (id: string) => workingCopies.authorSaveState(id) === 'conflict';
      const conflicting = [...copies.values()].filter(copy => enabled.has(copy.recordId) && hasAuthorConflict(copy.recordId));
      if (conflicting.length) return { ok: false as const, phase: 'save-working-files' as const, saveFailure: { failed: conflicting.map(copy => ({
        recordId: copy.recordId, revision: copy.revision, code: 'conflict' as const, reason: '请先处理该包的作者保存冲突。',
      })) }, message: '启用包仍有作者保存冲突，未开始采用。' };
      const outcomes = await Promise.allSettled(saving.map(async copy => {
        if (!workingCopies.isAuthorView(copy.recordId)) {
          await workingCopies.flush(copy);
          return;
        }
        const confirmed = expectedSaved.get(copy.recordId);
        const { outcome, saved } = await workingCopies.saveAuthorTarget(copy, true);
        if (outcome && outcome.status !== 'saved') throw new AuthorActionNotSaved(outcome);
        if (!saved) throw new Error('无法确定本次已保存的作者版本。');
        if (confirmed && !sameSavedStamp(confirmed, saved)
          && (!outcome || !sameSavedStamp(confirmed, outcome.receipt.before))) {
          throw new AuthorWriteConflict('head-moved', '作者底本已变化；已完成的保存保留，但本次不采用，请重新核对。');
        }
        expectedSaved.set(copy.recordId, saved);
      }));
      const failed = outcomes.flatMap((outcome, index) => outcome.status === 'rejected'
        ? [{ recordId: saving[index].recordId, revision: saving[index].revision,
          code: outcome.reason instanceof AuthorSaveUnconfirmed ? 'unconfirmed' as const
            : outcome.reason instanceof AuthorActionNotSaved && outcome.reason.outcome.status === 'superseded' ? 'superseded' as const
            : outcome.reason instanceof AuthorWriteConflict
              || outcome.reason instanceof AuthorActionNotSaved && outcome.reason.outcome.status === 'conflict' ? 'conflict' as const : 'failed' as const,
          reason: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason) }] : []);
      if (failed.length) return { ok: false as const, phase: 'save-working-files' as const, saveFailure: { failed },
        message: '未完成作者保存，未开始采用：' + failed.map(row => row.recordId + '（' + row.reason + '）').join('、') };
      onProtect();
      const capturedDrafts = formalAdoption ? [...workingCopies.capture()]
        .filter(([id]) => workingCopies.isAuthorView(id)) : [];
      const protectedDrafts = (await Promise.all(capturedDrafts.map(([id]) =>
        workingCopies.protectSwitchDraft(id))))
        .flatMap(result => result.kind === 'protected' ? [result.stamp] : []);
      const capturedIds = new Set(capturedDrafts.map(([id]) => id));
      const authorsStillClear = () => ![...enabled].some(hasAuthorConflict);
      const draftsStillCurrent = () => authorsStillClear() && capturedDrafts.every(([id, copy]) => workingCopies.get(id) === copy)
        && protectedDrafts.every(stamp => workingCopies.switchDraftStillCurrent(stamp))
        && (!formalAdoption || [...workingCopies.capture().keys()].every(id => capturedIds.has(id)
          || !workingCopies.isAuthorView(id) || !workingCopies.isDirty(id)));

      return {ok:true as const,protectedDrafts,authorsStillClear,draftsStillCurrent};
}
