import { type AuthorContentSession, type AuthorCandidateProject, type FrozenAuthorDeclaration,
  freezeCurrentAuthorCandidate, overlayAuthorFile } from '../../data-services/authoring/author-content-session';
import { contentIdKey } from '../../data-services/authoring/content-id';
import type { AuthorLastRunnable } from '../../data-services/datapack/author-last-runnable';
import { buildContent, type ContentInput } from '../../data-services/datapack/content-build';
import type { BuildLaneInput } from '../../data-services/datapack/content-build-lane';
import { readDeclaredLocations, type DeclaredProjectOverlay } from '../../data-services/datapack/declared-project';
import type { SourceSnapshot } from '../../data-services/datapack/source-snapshot';
import type { StoredPack } from '../../data-services/datapack/pack-manager';
import { isZipPicSrc,zipPathOf,safePictureUrl } from '../../data-services/contracts/pic';

export type AuthorCandidateCapture = ReturnType<AuthorContentSession['capture']>;
export type CandidateSource = {
  readonly input: BuildLaneInput;
  readonly record: StoredPack;
  readonly epoch?: string;
  readonly revision: number;
  compile(snapshot: SourceSnapshot, overlay?: DeclaredProjectOverlay): Promise<ContentInput>;
};

function describes(source: CandidateSource, project: AuthorCandidateProject['project']): AuthorCandidateProject | undefined {
  const { record, epoch, revision } = source;
  if (!epoch) return;
  const label = record.manifest.name + ' · ' + record.manifest.version;
  return { recordId: record.id, recordEpoch: epoch, revision, label, project };
}

function overlays(rows: readonly FrozenAuthorDeclaration[]): DeclaredProjectOverlay {
  const byPath = new Map<string, FrozenAuthorDeclaration[]>();
  for (const row of rows) {
    const previous = byPath.get(row.placement.path);
    if (previous) previous.push(row);
    else byPath.set(row.placement.path, [row]);
  }
  return new Map([...byPath].map(([path, rows]) => [path, raw => overlayAuthorFile(raw, rows)]));
}

function freeze(capture: AuthorCandidateCapture | undefined, projects: readonly AuthorCandidateProject[]) {
  const frozen = capture ? capture.freeze(projects) : freezeCurrentAuthorCandidate(projects);
  if (frozen.kind === 'ready') return frozen.declarations;
  throw new Error(frozen.issues.map(({ key, message }) => key.mod + ' · ' + key.type + ' · ' + key.id + '：' + message).join('；'));
}

/** Assemble once per request; effective historical and current values share the canonical parser. */
export async function compileAuthorCandidate(
  fixed: readonly StoredPack[], sources: readonly CandidateSource[], snapshots: readonly SourceSnapshot[],
  selected?: AuthorCandidateCapture,
) {
  const use = new Map<string, DeclaredProjectOverlay>();
  if (selected?.choices.length) {
    const owners = new Set(selected.choices.map(choice => choice.source.recordId));
    const inspected = (await Promise.all(sources.map(async (entry, i) => owners.has(entry.record.id)
      ? describes(entry, await readDeclaredLocations(snapshots[i])) : undefined)))
      .filter((entry): entry is AuthorCandidateProject => entry !== undefined);
    const byOwner = new Map<string, FrozenAuthorDeclaration[]>();
    for (const row of freeze(selected, inspected)) {
      if (row.mode === 'current') continue;
      const previous = byOwner.get(row.source.recordId);
      if (previous) previous.push(row);
      else byOwner.set(row.source.recordId, [row]);
    }
    for (const [id, rows] of byOwner) use.set(id, overlays(rows));
  }
  const compiled = await Promise.all(sources.map((source, i) => source.compile(snapshots[i], use.get(source.record.id))));
  const input = new Map(compiled.map(row => [row.record.id, row]));
  const compiledProjects = new Map(compiled.map(row => [row.record.id, row.project]));
  const candidates = sources.flatMap(source => {
    const project = compiledProjects.get(source.record.id);
    const result = project && describes(source, project);
    return result ? [result] : [];
  });
  const declarations = freeze(selected, candidates).map(row=>{
    if(row.mode!=='current'||row.key.type!=='pics')return row;
    const src=(row.value as {src?:unknown}|undefined)?.src;
    if(typeof src!=='string')return row;
    const pictureUrl=input.get(row.source.recordId)?.record.images.find(image=>image.path===(isZipPicSrc(src)?zipPathOf(src):src))?.url
      ?? (/^data:image\//i.test(src)?src:undefined);
    if(!safePictureUrl(pictureUrl)||!/^data:image\//i.test(pictureUrl))return row;
    return Object.freeze({...row,source:Object.freeze({...row.source,pictureUrl})});
  });
  return { input: fixed.map(record => input.get(record.id) ?? { record }), declarations };
}

const placement = (recordId: string, path: string, pointer: string | undefined) => JSON.stringify([recordId, path, pointer]);

/** Only declarations that actually survive link selection are eligible for the organized receipt. */
export function effectiveAuthorCandidate(report: ReturnType<typeof buildContent>['report'],
  declarations: readonly FrozenAuthorDeclaration[]) {
  const effective = new Set([...report.index?.link?.effective ?? []].flatMap(row => {
    const origin = report.index!.address(row)?.recordId;
    return origin ? [placement(origin, row.record.source.path, row.record.source.documentPointer)] : [];
  }));
  return declarations.filter(row => effective.has(placement(row.source.recordId, row.placement.path, row.placement.documentPointer)));
}

export function authorCandidateSelections(declarations: readonly FrozenAuthorDeclaration[]): readonly string[] {
  return [...new Map(declarations.filter(row => row.mode !== 'current').map(row => [
    contentIdKey(row.key), row.key.id + '（' + (row.mode === 'baseline' ? '上一大版本' : '上次可运行') + '）',
  ])).values()];
}

export function authorLastRunnable(declarations: readonly FrozenAuthorDeclaration[], preparedAt: number): readonly AuthorLastRunnable[] {
  return declarations.filter(row => row.mode === 'current').map(({ key, value, source }) => ({
    key, value, recordId: source.recordId, recordEpoch: source.recordEpoch, path: source.path,
    documentPointer: source.documentPointer, label: source.label, preparedAt,
    ...(source.pictureUrl&&{pictureUrl:source.pictureUrl}),
  }));
}
