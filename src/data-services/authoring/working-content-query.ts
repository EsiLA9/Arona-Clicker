import { ContentBuildLane, type BuildLaneInput } from '../datapack/content-build-lane';
import { compiledProject } from '../datapack/compiled-project';
import { inspectWorkingProject, savedAuthorProjectInput, workingProjectInput } from '../datapack/content-project-input';
import type { WorkingStamp } from '../datapack/author-save-contract';
import type { AuthorPackPreview } from '../datapack/author-pack-preview';
import { packEditingMode, type StoredPack } from '../datapack/pack-record';
import type { PackWorkingCopies } from '../datapack/working-copy';
import type { PackWorkingCopy } from '../datapack/working-copy-contract';
import { createAuthoringProjectIndex } from './authoring-project-index';
import { createContentQueryProjection, type ContentGap, type ContentQuery, type ContentQuerySource } from './content-query';

type SourcePlan = {
  readonly record: StoredPack;
  readonly selected: boolean;
  readonly copy?: PackWorkingCopy;
  readonly pinned?: AuthorPackPreview;
};

export type WorkingQueryOpen =
  | { readonly kind: 'ready'; readonly query: ContentQuery }
  | { readonly kind: 'stale' | 'unavailable'; readonly reason: string };

/** One latest-result slot for the workbench, distinct from release, adoption and runtime scopes. */
export class WorkingContentQueries {
  private readonly lane = new ContentBuildLane<ReturnType<typeof createContentQueryProjection>>();
  private sequence = 0;
  private closed = false;

  constructor(private readonly copies: PackWorkingCopies) {}

  begin(): number {
    return ++this.sequence;
  }

  current(generation: number): boolean { return !this.closed && this.sequence === generation; }

  async publish(generation: number, selectionId: string, plans: readonly SourcePlan[], stillCurrent: () => boolean, renameRecordId?: string, protectedPicIds?: readonly string[]): Promise<WorkingQueryOpen> {
    const current = () => this.current(generation) && stillCurrent();
    if (!current()) return { kind: 'stale', reason: '工作内容已变化。' };
    const inputs: BuildLaneInput[] = [];
    const workVector: WorkingStamp[] = [];
    const gaps: ContentGap[] = [];
    const modeled = plans.map(plan => {
      const { copy, pinned, record, selected } = plan;
      if (copy) {
        const stamp = this.copies.workingStamp(copy);
        const input = workingProjectInput(this.copies, copy);
        if (stamp) workVector.push(stamp);
        const snapshot = inputs.push(input) - 1;
        return { record, selected, snapshot, files: input.proof?.files, epoch: stamp?.recordEpoch,
          writable: Boolean(stamp) && packEditingMode(record) === 'editing' && (!renameRecordId || record.id === renameRecordId), revision: copy.revision };
      }
      if (pinned) {
        const input = savedAuthorProjectInput(record, pinned);
        const snapshot = inputs.push(input) - 1;
        return { record, selected, snapshot, files: input.proof?.files, epoch: pinned.root?.recordEpoch,
          writable: false, revision: pinned.root?.head ?? 0 };
      }
      if (record.authorFiles) {
        gaps.push({ code: 'source-incomplete', source: record.id, message: '作者文件尚未在该报告读取。' });
        return { record, selected, writable: false, revision: 0, unavailable: true };
      }
      return { record, selected, writable: false, revision: 0 };
    });
    const reportId = 'working:' + crypto.randomUUID();
    const run = await this.lane.run({ inputs, stillCurrent: current, build: async snapshots => {
      const real = await Promise.all(modeled.filter(row => !row.unavailable).map(async row => ({
        plan: row, project: row.snapshot === undefined ? compiledProject(row.record) : await inspectWorkingProject(snapshots[row.snapshot]),
      })));
      const sourceLabels = real.map(({ plan, project }) => ({
        recordId: plan.record.id, project, revision: plan.revision,
        label: plan.record.manifest.modName + '@' + plan.record.manifest.version,
      }));
      const linked = createAuthoringProjectIndex(sourceLabels, 'link', {
        selectedIds: new Set(real.filter(row => row.plan.selected).map(row => row.plan.record.id)), includeShadowedMentions: true,
      });
      const boundSources: ContentQuerySource[] = real.map(({ plan, project }, i) => ({
        packageRef: project.packageRef, recordId: plan.record.id, label: sourceLabels[i].label, selected: plan.selected,
        recordEpoch: plan.epoch, writable: plan.writable, revision: plan.revision,
        ...(plan.snapshot === undefined ? { digest: plan.record.contentDigest } : { files: plan.files }),
      }));
      return createContentQueryProjection(reportId, linked, boundSources, gaps);
    } });
    if (run.kind === 'obsolete' || !current()) return { kind: 'stale', reason: '较新的编辑替换了此报告。' };
    if (run.kind === 'failed') return { kind: 'unavailable', reason: run.error instanceof Error ? run.error.message : String(run.error) };
    return { kind: 'ready', query: run.value.open({ kind: 'working', reportId, selectionId, workVector, renameRecordId, protectedPicIds }, current) };
  }

  close(): void {
    this.closed = true;
    this.lane.close();
  }
}
