/** Application-side author preview preparation. Source pinning, build lane and
 * preparation receipt publication live here, while the runtime owns the adopted game lease. */
import { packEditingMode, type StoredPack } from '../../data-services/datapack/pack-manager';
import type { PackWorkingCopy, WorkingFileVectorReader } from '../../data-services/datapack/working-copy-contract';
import type { AuthorPackPreview } from '../../data-services/datapack/author-pack-preview';
import { ContentBuildLane } from '../../data-services/datapack/content-build-lane';
import { buildContent, type PreparedContent } from '../../data-services/datapack/content-build';
import { savedAuthorProjectInput, workingAuthorCandidateInput } from '../../data-services/datapack/content-project-input';
import { emptyStoryAuthoring, type StoryAuthoringPatch } from '../../data-services/authoring/story-authoring';
import { compileAuthorCandidate, effectiveAuthorCandidate, type AuthorCandidateCapture, type CandidateSource } from './runtime-author-candidate';
import type { StoryAuthoringPreview, StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryPackContent, TrackedStoryPreview } from '../contracts/runtime/story-authoring';

export interface PreviewPreparationLease {
  readonly activeRecords: readonly StoredPack[];
  isCurrent():boolean;
  preview(patch:StoryAuthoringPatch,target:StoryAuthoringPreviewTarget,source:StoryPackContent,
    onPrepared:(entryId:string,storyId:string)=>void,prepared:PreparedContent):StoryAuthoringPreviewResult;
}
export interface WorkingStoryPreviewPreparationHost {
  getPack(id:string): StoredPack | undefined;
  beginLease(root:StoredPack):PreviewPreparationLease;
  readonly workingCopies: WorkingFileVectorReader & {
    get(id:string): PackWorkingCopy | undefined;
    capture():ReadonlyMap<string,PackWorkingCopy>;
    authorSnapshot(id:string):AuthorPackPreview | undefined;
  };
  captureVersions(inputs:readonly StoredPack[]):AuthorCandidateCapture | Promise<AuthorCandidateCapture> | undefined;
  pinAuthors(inputs:readonly StoredPack[]):Promise<ReadonlyMap<string,AuthorPackPreview>>;
  recordPrepared(declarations:Parameters<typeof effectiveAuthorCandidate>[1],current:()=>boolean):Promise<string|undefined>;
}

export function trialPackRecords(root: StoredPack, active: readonly StoredPack[]): readonly StoredPack[] {
  const reached = new Set([root.manifest.modName]);
  const selected = new Map(active.map(record => [record.manifest.modName, record]));
  const records: StoredPack[] = [];
  const visit = (mod: string) => {
    if (reached.has(mod)) return;
    reached.add(mod);
    const record = selected.get(mod);
    if (!record) throw new Error(`依赖 Mod「${mod}」当前未载入，请先在数据包管理中应用。`);
    for (const dependency of record.manifest.dependencies) visit(dependency);
    records.push(record);
  };
  visit('base');
  for (const dependency of root.manifest.dependencies) visit(dependency);
  records.push(root);
  return records;
}

export class WorkingStoryPreviewPreparation {
  private readonly lane = new ContentBuildLane<Awaited<ReturnType<typeof compileAuthorCandidate>>>();
  private closed=false;
  close():void { this.closed=true; this.lane.close(); }
  async create(host:WorkingStoryPreviewPreparationHost,copy:PackWorkingCopy,target:StoryAuthoringPreviewTarget,tracked?:TrackedStoryPreview):Promise<StoryAuthoringPreviewResult>{
    let unpublished:StoryAuthoringPreview|undefined;
    try {
      const root = host.getPack(copy.recordId);
      if (!root) throw new Error('找不到工作文件所属的数据包。');
      const lease = host.beginLease(root);
      const inputs = trialPackRecords(root, lease.activeRecords);
      const projects = new Map(inputs.map(record => [record.id, host.getPack(record.id)]));
      let versions: AuthorCandidateCapture | undefined;
      const current = () => !this.closed && lease.isCurrent()
        && versions?.isActive() !== false && tracked?.current() !== false
        && [...projects].every(([id, source]) => host.getPack(id) === source);
      if (!current() || host.workingCopies.get(root.id) !== copy) throw new Error('试播文件或来源已变化，请重新打开试播。');

      // The click pins its accepted drafts now. Waiting for an unopened pack's
      // remembered modes must not move the boundary to a later form edit.
      const work = host.workingCopies.capture();
      const selection = host.captureVersions(inputs);
      versions = selection instanceof Promise ? await selection : selection;
      if (!current()) throw new Error('试播已经失效，请重新打开。');
      const unopened = inputs.filter(record => !work.has(record.id) && projects.get(record.id)?.authorFiles);
      const pinned = await host.pinAuthors(unopened.map(record => projects.get(record.id)!));
      const sources: CandidateSource[] = inputs.flatMap(inputRecord => {
        const record = projects.get(inputRecord.id);
        if (!record || packEditingMode(record) !== 'editing') return [];
        const authored = work.get(record.id);
        if (authored) {
          const input = workingAuthorCandidateInput(host.workingCopies, authored, record, true);
          return [{ record, input, epoch: host.workingCopies.authorSnapshot(record.id)?.root?.recordEpoch,
            revision: authored.revision, compile: input.compile }];
        }
        const snapshot = pinned.get(record.id);
        if (snapshot?.root) {
          // Unopened dependencies have no local editor-session input to override their saved files.
          const input = savedAuthorProjectInput(record, snapshot, { savedOnly: true });
          return [{ record, input, epoch: snapshot.root.recordEpoch, revision: snapshot.root.head, compile: input.compile }];
        }
        if (record.authorFiles) throw new Error('无法固定试播的作者依赖：' + record.manifest.name);
        return [];
      });
      const result = await this.lane.run({ inputs: sources.map(source => source.input), stillCurrent: current,
        build: snapshots => compileAuthorCandidate(inputs, sources, snapshots, versions) });
      if (result.kind === 'failed') throw result.error;
      if (result.kind !== 'published') throw new Error('试播已经失效，请重新打开。');
      const candidate = buildContent(result.value.input, 'prepare');
      if (candidate.kind !== 'prepared') throw new Error(candidate.report.problems[0] ?? '内容不能组织为试播。');
      if (!current()) throw new Error('试播已经失效，请重新打开。');
      const unsubmitted = tracked?.unsubmittedInput || sources.some(source =>
        work.get(source.record.id)?.fieldInputs?.length || pinned.get(source.record.id)?.recovery?.length);
      const scopeNotice = unsubmitted ? '试播使用已受理的内容；尚未提交的输入留在编辑器，未进入这次试播。' : '';
      const content = { datapacks: candidate.ordered.map(pack => pack.datapack), issues: [], images: candidate.ordered };
      const declarations = effectiveAuthorCandidate(candidate.report, result.value.declarations);
      let publication: Promise<string | undefined> | undefined;
      const preview = lease.preview(emptyStoryAuthoring(), target, content,
        () => { publication = host.recordPrepared(declarations, current); }, candidate.content);
      if (preview.ok) unpublished = preview.preview;
      const warning = await publication;
      if (warning && current()) tracked?.onRecordError?.(new Error(warning));
      if (!current() && preview.ok) {
        preview.preview.close();
        unpublished = undefined;
        throw new Error('试播已经失效，请重新打开。');
      }
      const preparationNotice = [scopeNotice, warning].filter(Boolean).join(' ');
      unpublished = undefined;
      return !preparationNotice ? preview : preview.ok ? { ...preview, preparationNotice }
        : { ...preview, message: preview.message + ' ' + preparationNotice };
    } catch (error) {
      unpublished?.close();
      return { ok: false as const, message: error instanceof Error ? error.message : String(error) };
    }
  }
}
