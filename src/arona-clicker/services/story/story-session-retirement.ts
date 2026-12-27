import type { StoryCursorCollection, StoryCursorSnapshot } from '../../../engine/contracts/story-cursor';
import type { Registry } from '../../../data-services/registry/registry';
import type { PlayerState } from '../../types/state';
import { childReturnId, isStoryCursorSnapshot, ownerFromCursorKey } from './story-cursor-recovery';
import { canonicalStoryValue, documentFingerprints } from './story-playback-snapshot';

const sourceOf = (row: StoryCursorSnapshot) => row.finishing?.source ?? row.playback.run?.source;

/** A saved execution can outlive its author document. Never synthesize a
 * replacement execution, advance an instruction or infer a completion here. */
export function retireChangedStorySessions(collection: StoryCursorCollection, registry: Registry,
  progress: Pick<PlayerState, 'worldProgressId'|'storyLog'>): StoryCursorCollection {
  const roots = [collection.global, ...Object.values(collection.chats)];
  const retired = new Set<string>();
  const seen = new Set<string>();
  function inspect(row: StoryCursorSnapshot, owner: string|null) {
    if (!isStoryCursorSnapshot(row)) throw new Error('InvalidStoryCursorSnapshot');
    const source = sourceOf(row);
    if (!source) return;
    const history = source.historyId;
    if (!history || seen.has(history) || source.owner !== owner || !source.entryId || !source.rootStoryId ||
        row.finishing && row.playback.run) throw new Error('InvalidStoryCursorSource');
    seen.add(history);
    const documents = row.documents;
    if (!documents || !Object.prototype.hasOwnProperty.call(documents,source.rootStoryId) ||
        Object.values(documents).some(hash => typeof hash !== 'string' || !/^story-doc-v1:[a-f0-9]{16}$/.test(hash)))
      throw new Error('InvalidStoryDocumentBinding');
    const continuation = row.continuation;
    if (continuation?.state === 'running' && !collection.child) throw new Error('MissingStoryChild');
    if (continuation?.state === 'returned') {
      const returned = progress.storyLog.find(log => log.completionId[1] === continuation.childHistoryId);
      if (!returned || row.called !== true || continuation.returnId !== childReturnId(
          continuation.waitKey, continuation.childHistoryId, returned.operationId)) throw new Error('StoryChildReturnReceiptMissing');
    }
    const receipt = progress.storyLog.find(log => log.completionId[1] === history);
    const finish = row.finishing;
    if (finish?.phase === 'committed') {
      if (!receipt || finish.completionId?.[0] !== progress.worldProgressId || finish.completionId?.[1] !== history ||
          receipt.operationId !== finish.operationId || receipt.entryId !== source.entryId ||
          receipt.rootStoryId !== source.rootStoryId || receipt.terminalStoryId !== finish.terminalStoryId ||
          receipt.settlementStoryId !== finish.settlementStoryId) throw new Error('StoryCompletionReceiptMissing');
    } else if (receipt) throw new Error('DuplicateStoryHistory');
    if (registry.storyEntries.get(source.entryId)?.storyId !== source.rootStoryId ||
        !registry.stories.has(source.rootStoryId) ||
        canonicalStoryValue(documents) !== canonicalStoryValue(documentFingerprints(registry.stories,source.rootStoryId)))
      retired.add(history);
  }
  inspect(collection.global,null);
  for (const [key,row] of Object.entries(collection.chats)) inspect(row,ownerFromCursorKey(key));
  const child = collection.child;
  if (child) {
    const source = sourceOf(child);
    const parent = roots.find(row => sourceOf(row)?.historyId === source?.parentHistoryId);
    if (!source?.parentHistoryId || !parent || parent.continuation?.state !== 'running' ||
        parent.continuation.childHistoryId !== source.historyId) throw new Error('OrphanStoryChild');
    inspect(child,source.owner);
    if (retired.has(source.parentHistoryId) || retired.has(source.historyId!)) {
      retired.add(source.parentHistoryId);
      retired.add(source.historyId!);
    }
  }
  if (!retired.size) return collection;
  const clear = (row: StoryCursorSnapshot): StoryCursorSnapshot => {
    const output = {...row.output, entries: row.output.entries.filter(entry => !retired.has(entry.historyId))};
    if (!retired.has(sourceOf(row)?.historyId ?? '')) return {...row,output};
    return {playback:{format:'story-nodes-v2',run:null}, isReplay:false,
      lastChoiceIndex:-1,lastChoiceStoryId:null,flags:[],output};
  };
  // A delayed handoff is valid only while its original finishing owner exists.
  const pendingStarts = collection.pendingStarts.filter(request => {
    const target = request.owner === null ? collection.global : collection.chats['variant:' + request.owner];
    const finishing = target?.finishing;
    return !finishing || finishing.phase !== 'committed' || !retired.has(finishing.source.historyId!);
  });
  const {child: _child, ...rest} = collection;
  return {...rest, pendingStarts, global:clear(collection.global),
    chats:Object.fromEntries(Object.entries(collection.chats).map(([key,row])=>[key,clear(row)])),
    ...(child && !retired.has(sourceOf(child)!.historyId!) ? {child:clear(child)} : {})};
}
