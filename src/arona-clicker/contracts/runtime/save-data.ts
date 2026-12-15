import type { SavedTimedAffectorEffects } from '../../../engine/contracts/timed-affector';
import type { VisibilitySnapshot } from '../../../engine/contracts/reveal';
import type { PersistedStats } from '../../../engine/contracts/stats';
import type { StoryCursorCollection } from '../../../engine/contracts/story-cursor';
import type { PlayerState } from '../../types/state';
import type { TagOverrideResidue } from '../../state/tag-residue';
import type { OperationRunSaveSnapshot } from '../operation/operation-save';
import type { MapRunSaveSnapshot } from '../map/map-run';

/** AronaClicker 产品存档 DTO；数据服务只负责将其作为 JSON 文档保存。 */
export interface SaveData {
  version: string;
  timestamp: number;
  playerState: PlayerState;
  timedEffects?: SavedTimedAffectorEffects;
  visibility: VisibilitySnapshot;
  timers?: Record<string, unknown>;
  /** 每owner的新节点执行快照；开发期全量替换，不解释旧pendingStory字段。 */
  storyPlayback: StoryCursorCollection;
  chatHistories?: Record<string, unknown[]>;
  stats?: PersistedStats;
  /** 当前 Registry 不识别的动态 Tag 覆盖；原样保留，供重新启用 mod 后复活。 */
  retained?: TagOverrideResidue;
  /** Optional bounded Gameplay B checkpoint; trusted content is rebuilt from the current Registry. */
  operationRun?: OperationRunSaveSnapshot;
  /** Optional active MapRun checkpoint; content is rebuilt from the current Registry. */
  mapRun?: MapRunSaveSnapshot;
}
