import './frame-inspector.css';
import type { AuthorPackPreview } from '../../data-services/datapack/pack-authoring-source';
import type { WitnessDeclaration, WitnessRecord } from '../../engine/contracts/witness';
import { workingFileText } from '../../data-services/datapack/working-copy';
import type { RuntimeWorkbenchPort } from '../../arona-clicker/runtime/runtime-ui-host';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { mountFrameInspector, type WitnessPort } from './frame-inspector';

function sameFileSource(source: WitnessDeclaration, other?: WitnessDeclaration): boolean {
  return other !== undefined && source.location.kind === 'file' && other.location.kind === 'file'
    && source.recordId === other.recordId && Boolean(source.recordEpoch) && source.recordEpoch === other.recordEpoch
    && source.table === other.table && source.key === other.key && source.occurrence === other.occurrence
    && source.location.path === other.location.path && source.location.pointer === other.location.pointer
    && source.location.fileRevision === other.location.fileRevision;
}

interface InspectionHost {
  startEngineWitness: WitnessPort['start'];
  stopEngineWitness: WitnessPort['stop'];
  listEngineWitness: WitnessPort['list'];
  pinEngineWitness: WitnessPort['pin'];
  getAppliedContent(): { readonly reportId: string } | undefined;
  currentWitnessDeclaration(table: string, key: string): WitnessDeclaration | undefined;
  previewAuthorFilePack(recordId: string): Promise<AuthorPackPreview>;
}

export interface FrameInspectorNavigation {
  readonly document:Document;
  author():RuntimeWorkbenchPort|undefined;
  openExact(author:RuntimeWorkbenchPort,copy:PackWorkingCopy,path:string,pointer:string|undefined,current:()=>boolean):boolean;
}
export function mountRuntimeFrameInspector(game: InspectionHost, navigation:FrameInspectorNavigation): () => void {
  return mountFrameInspector(navigation.document.body, {
    start: request => game.startEngineWitness(request),
    stop: handle => game.stopEngineWitness(handle),
    list: handle => game.listEngineWitness(handle),
    pin: (handle, key) => game.pinEngineWitness(handle, key),
    openSource: async (source: WitnessDeclaration, scope: WitnessRecord['scope'], current) => {
      const author = navigation.author();
      const location = source.location;
      if (!author || location.kind !== 'file') return '没有可核对的作者文件。';
      const unchanged = () => current() && game.getAppliedContent()?.reportId === scope.reportId
        && sameFileSource(source, game.currentWitnessDeclaration(source.table, source.key));
      if (!unchanged()) return '运行来源已更换或无法核对。保留历史地址，不按同名 ID 跳转。';
      const preview = await game.previewAuthorFilePack(source.recordId);
      const file = preview.files.find(row => row.path === location.path);
      if (!unchanged() || preview.root?.recordEpoch !== source.recordEpoch || file?.fileRevision !== location.fileRevision) {
        return file && unchanged()
          ? `当前作者文件 r${file.fileRevision} 与运行时 r${location.fileRevision} 不同。声明连续性未经证实，不会跳转。`
          : '作者原文件或运行来源已不可用。不会跳转。';
      }
      const copy = await author.openAuthoringWorkingView(source.recordId, unchanged);
      const candidate = copy.baseline.find(row => row.path === location.path);
      const unchangedBytes = candidate && !candidate.blob && (await file.bytes.text()) === workingFileText(copy, candidate);
      const sameMount = () => unchanged() && author.workingCopies.get(copy.recordId) === copy
        && author.workingCopies.workingStamp(copy)?.recordEpoch === source.recordEpoch;
      if (!unchangedBytes || !sameMount()) return '工作稿与当时运行文件不同，或工作副本已更换。不会跳转。';
      return navigation.openExact(author, copy, location.path, location.pointer, unchanged)
        ? '作者原文与运行证据一致，已打开。' : '无法打开这个准确位置。';
    },
  });
}
