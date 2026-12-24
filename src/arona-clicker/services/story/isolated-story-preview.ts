/** Standalone author-preview execution. The adopted instance only supplies read snapshots and
 * an isolated factory; every cursor/condition/visual subscription is owned by the candidate. */
import { storyEntryType, type StoryEntryDef } from '../../../data-services/contracts/story-entry';
import { emptyStoryAuthoring, type StoryAuthoringPatch, type StoryAuthoringResult } from '../../../data-services/authoring/story-authoring';
import { prepareCompiledDatapacks, type PreparedContent } from '../../../data-services/datapack/content-build';
import type { Registry } from '../../../data-services/registry/registry';
import type { PicService } from '../../../data-services/assets/pic-service';
import type { EventBus } from '../../../engine/core/event-bus';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { StoryOutputEntry } from '../../../engine/contracts/story-playback-state';
import type { RuntimeThemeManager } from '../../../engine/core/theme-runtime';
import type { PlayerState } from '../../types/state';
import type { SaveData } from '../../contracts/runtime/save-data';
import type { StoryAuthoringPreview, StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryAuthoringPreviewProjection, StoryPackContent } from '../../contracts/runtime/story-authoring';
import { previewEntryCheck, StoryPreviewConditions } from './story-preview-conditions';
import type { StoryService } from './story-service';
import type { StoryNodePresentationHost } from './story-node-presentation-host';
import type { ColorSystem } from '../progression/color-system';

export interface StoryPreviewSandbox {
  readonly state: Readonly<PlayerState>;
  readonly registry: Pick<Registry,'inits'|'areas'|'characterVariants'|'stories'|'storyEntries'|'saveStoryAuthoring'>;
  readonly pics: Pick<PicService,'register'>;
  readonly conditionSystem: ConditionSystem;
  readonly eventBus: Pick<EventBus,'observe'>;
  readonly inits: { startNewGame(initId:string): unknown };
  readonly storyService: Pick<StoryService,'resetPlayback'|'useAuthoringPreview'|'replayStory'|'getReplayPlaybackView'|'getReplayStoryView'|'getReplaySendState'|'submitReplayStoryInput'|'continueReplayStory'|'accelerateReplayStoryPresentation'>;
  readonly colorSystem: Pick<ColorSystem,'popSceneTheme'|'resolveEntityTheme'|'pushSceneTheme'|'selectThemeInput'> & { readonly runtime: Pick<RuntimeThemeManager,'resolve'> };
  readonly storyPresentation: Pick<StoryNodePresentationHost,'activate'|'snapshotForRun'>;
  bindContent(content:PreparedContent, options:{enterDefaultInit:false}):void;
  applyStoryAuthoring(patch:StoryAuthoringPatch):StoryAuthoringResult;
  save():SaveData;
  load(save:SaveData):void;
  dispose():void;
}
export interface StoryPreviewInput {
  validatePatch(patch:StoryAuthoringPatch):StoryAuthoringResult;
  snapshotAuthoring():StoryAuthoringPatch;
  captureSaveData():SaveData;
  boundContent?:PreparedContent;
  createSandbox():StoryPreviewSandbox;
}

function executePreview(host:StoryPreviewInput, patch:StoryAuthoringPatch,target:StoryAuthoringPreviewTarget,
  source?:StoryPackContent,onPrepared?:(entryId:string,storyId:string)=>void,prepared?:PreparedContent):StoryAuthoringPreviewResult {
    // The sandbox uses the runtime's enabled packs, while a draft may target an unapplied directory.
    patch = { ...patch,
      stories: patch.stories.map(({ directoryId, hierarchyString, ...story }) => story),
      activeStories: patch.activeStories.map(({ directoryPlacements, ...entry }) => entry),
      passiveStories: patch.passiveStories.map(({ directoryPlacements, ...entry }) => entry),
    };
    if (!source) {
      const checked = host.validatePatch(patch);
      if (!checked.ok) return checked;
    }
    const sandbox = host.createSandbox();
    const unsubscribe: (() => void)[] = [];
    let disposed = false;
    const dispose = (): void => {
      if (disposed) return;
      disposed = true;
      try { unsubscribe.forEach(remove => remove()); }
      finally { sandbox.dispose(); }
    };
    try {
      const content = prepared ?? (source ? prepareCompiledDatapacks(source.datapacks) : host.boundContent);
      if (!content) throw new Error('当前没有可试播的内容。');
      sandbox.bindContent(content, { enterDefaultInit: false });
      for (const pack of source?.images ?? []) sandbox.pics.register(pack.manifest.modName, pack.images);
      if (!source) {
        const snapshot = host.snapshotAuthoring();
        const copied = sandbox.applyStoryAuthoring(snapshot); if (!copied.ok) throw new Error(copied.message);
      }
      const saved = host.captureSaveData();
      // Live cursors may refer to another copy of the same Story.
      saved.storyPlayback = sandbox.save().storyPlayback;
      if (source && saved.playerState.activeInit && !sandbox.registry.inits.has(saved.playerState.activeInit)) {
        const firstInit = sandbox.registry.inits.keys().next().value;
        if (firstInit) sandbox.inits.startNewGame(firstInit);
      } else sandbox.load(saved);
      sandbox.storyService.resetPlayback();
      const applied = sandbox.applyStoryAuthoring(patch); if (!applied.ok) throw new Error(applied.message);
      const sourceEntry = typeof target === 'string' ? sandbox.registry.storyEntries.get(target) : undefined;
      if (typeof target === 'string' && !sourceEntry) throw new Error('试播 Entry 已不存在，请重新选择。');
      const storyId = sourceEntry?.storyId ?? (typeof target === 'string' ? undefined : target.storyId);
      if (!storyId || !sandbox.registry.stories.has(storyId)) throw new Error('找不到要试播的 Story。');
      let temporaryId = 'preview:activestory:body';
      for (let suffix = 1; !sourceEntry && sandbox.registry.storyEntries.has(temporaryId); suffix += 1) {
        temporaryId = `preview:activestory:body_${suffix}`;
      }
      const entry: StoryEntryDef = sourceEntry ? { ...sourceEntry, replayable: true } : {
        id: temporaryId, storyId, replayable: true, availableInits: [],
        triggerCondition: { type: 'AND' as const, conditions: [] }, activation: { kind: 'active' as const },
      };
      const entryId = entry.id;
      sandbox.registry.saveStoryAuthoring({ ...emptyStoryAuthoring(), [storyEntryType(entry) === 'active' ? 'activeStories' : 'passiveStories']: [entry] });
      const startScene = (storyId: string): StoryAuthoringPreviewProjection['scene'] => {
        const startContext = sandbox.registry.stories.get(storyId)?.startContext;
        return startContext?.type === 'chara'
          ? { type: 'chara', id: startContext.characterId }
          : { type: 'area', id: startContext?.type === 'area' ? startContext.areaId : '' };
      };
      let scene = startScene(entry.storyId);
      const projectScene = (next: typeof scene): void => {
        sandbox.colorSystem.popSceneTheme('area'); sandbox.colorSystem.popSceneTheme('student');
        const scope = next.type === 'area' ? 'area' as const : 'student' as const;
        const entityKey = next.type === 'area' ? `area:${next.id}` : `variant:${next.id}`;
        const entity = next.type === 'area' ? sandbox.registry.areas.get(next.id) : sandbox.registry.characterVariants.get(next.id);
        const declaredTheme = entity && 'theme' in entity ? entity.theme : entity && 'colorGroupId' in entity && entity.colorGroupId ? { colorGroupId: entity.colorGroupId } : undefined;
        const theme = sandbox.colorSystem.resolveEntityTheme(sandbox.state,entityKey,{declaredTheme}).theme;
        if(theme) sandbox.colorSystem.pushSceneTheme({id:`story-authoring-scene:${entityKey}`,sourceId:`story-authoring-scene:${entityKey}`,scope,groupId:theme.colorGroupId as never,palette:theme.palette,tokens:theme.tokens,nodeOverrides:theme.nodes,background:theme.background,presentation:theme.presentation});
        scene = { ...next };
      };
      const storyName = (id: string) => sandbox.registry.stories.get(id)?.name || id;
      const entryTitle = entry.openingTitle || storyName(entry.storyId);
      const decisions = new StoryPreviewConditions(entryId, entryTitle, storyName);
      sandbox.storyService.useAuthoringPreview(decisions);
      projectScene(scene);
      let rootChannel: string | undefined;
      let channel: string | undefined;
      const scenes = new Map<string, typeof scene>();
      const priorEntries = new Map<string, StoryOutputEntry>();
      const selectChannel = (id: string, next: typeof scene): void => {
        if (channel && channel !== id) {
          const prior = sandbox.storyService.getReplayPlaybackView(channel);
          for (const output of prior?.entries ?? []) {
            if (output.performance?.layout?.mode !== 'positioned') priorEntries.set(output.id, output);
          }
        }
        channel = id;
        scenes.set(id, next);
        projectScene(next);
        sandbox.storyPresentation.activate(id);
      };
      const fromContext = (context: import('../../../data-services/contracts/story-node').StoryStartContext): typeof scene =>
        context.type === 'area' ? { type: 'area', id: context.areaId } : { type: 'chara', id: context.characterId };
      unsubscribe.push(
        sandbox.eventBus.observe('storyTriggered', event => {
          if (!event.replayId || !event.isReplay) return;
          const target = sandbox.registry.storyEntries.get(event.storyId);
          selectChannel(event.replayId, event.context ? fromContext(event.context)
            : scenes.get(event.replayId) ?? startScene(target?.storyId ?? entry.storyId));
        }),
        sandbox.eventBus.observe('storyRunEnded', event => {
          if (event.replayId === channel && rootChannel && channel !== rootChannel) selectChannel(rootChannel, scenes.get(rootChannel) ?? startScene(entry.storyId));
        }),
        sandbox.eventBus.observe('storyContextMoved', event => {
          if (channel && event.replayId === channel) selectChannel(channel, fromContext(event.context));
        }),
      );
      const startPlayback = (): StoryAuthoringResult => {
        const start = sandbox.storyService.replayStory(entryId);
        if (!start.success || !start.replayId) return { ok: false, message: start.success ? '试播未创建通道' : start.detail ?? start.error };
        rootChannel = start.replayId;
        return { ok: true, message: '' };
      };
      // The engine has bound and organized the exact candidate. Conditions and the actual run are separate from preparation.
      onPrepared?.(entryId, entry.storyId);
      const entryCheck = previewEntryCheck(entry, sandbox.conditionSystem, sandbox.state, entryTitle);
      if (entryCheck) decisions.pause({ kind: 'entry', entryId, storyId: entry.storyId, items: [entryCheck] }, adopted =>
        adopted[entryId] ? startPlayback() : { ok: true, message: '入口资格未通过，试播未开播。' });
      else {
        const started = startPlayback();
        if (!started.ok) throw new Error(started.message);
      }
      let closed = false;
      return { ok: true, preview: {
        getView: () => {
          const view = !closed && channel ? sandbox.storyService.getReplayPlaybackView(channel) : null;
          return view && priorEntries.size ? { ...view, entries: [...priorEntries.values(), ...view.entries.filter(output => !priorEntries.has(output.id))] } : view;
        },
        getStory: () => !closed && channel ? sandbox.storyService.getReplayStoryView(channel) : null,
        getProjection: (visual = 'legacy') => {
          if (closed) return null;
          const view = channel ? sandbox.storyService.getReplayPlaybackView(channel) : null;
          const revision=view?.revision??0;
          const raw=visual==='next'?sandbox.colorSystem.selectThemeInput({
            viewId:'author-preview:'+entryId,mode:'replay',initId:sandbox.state.activeInit??undefined,
            areaId:scene.type==='area'?scene.id:undefined,characterId:scene.type==='chara'?scene.id:undefined,
            owner:channel??null,contentRevision:entryId,sessionRevision:revision,
          }):undefined;
          const theme=visual==='legacy'?sandbox.colorSystem.runtime.resolve():undefined;
          return {
            revision,scene:{...scene},themeInput:raw,
            theme:theme?{ tokens:{...theme.tokens},palette:[...theme.palette],background:theme.background.map(layer=>({...layer})) }
              :{tokens:{},palette:[],background:[]},
            presentation: sandbox.storyPresentation.snapshotForRun(view?.runId),
          };
        },
        getSendState: () => !closed && channel && !decisions.pending
          ? sandbox.storyService.getReplaySendState(channel) : { mode: 'idle', reason: 'noStory' },
        getDecisions: () => sourceEntry ? decisions.getView() : { ...decisions.getView(), directStory: true },
        decide: (id, choices) => closed ? { ok: false, message: '试播已关闭。' } : decisions.decide(id, choices),
        advance: (optionId, expectedToken) => {
          if (closed) return { ok: false, message: '试播已关闭。' };
          if (decisions.pending) return { ok: false, message: '请先确认当前条件。' };
          const view = channel ? sandbox.storyService.getReplayPlaybackView(channel) : null;
          if (!channel || !view?.token) return { ok: false, message: '播放已结束或正在呈现。' };
          if (expectedToken !== undefined && view.token !== expectedToken) return { ok: false, message: '该试播输入已失效。' };
          decisions.message = undefined;
          try {
            const result = view.phase === 'input' ? sandbox.storyService.submitReplayStoryInput(channel, view.token, optionId)
              : view.phase === 'continue' ? sandbox.storyService.continueReplayStory(channel, view.token)
              : { success: sandbox.storyService.accelerateReplayStoryPresentation(channel, view.token), error: '请等待演出完成。' };
            if (result.success) return { ok: true, message: '' };
            const message = ('denialMessage' in result && result.denialMessage) || ('detail' in result && result.detail) || result.error;
            return { ok: false, message };
          } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
        },
        close: () => {
          if (closed) return;
          closed = true;
          decisions.close();
          scenes.clear();
          priorEntries.clear();
          dispose();
        },
      } };
    } catch (error) { dispose(); return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
}

/** Per-adopted-instance owner. Explicit finish is idempotent; disposing an adopted
 * instance also releases live detached readers that were not closed by their UI. */
export class IsolatedStoryPreviewOwner {
  private readonly sessions=new Set<StoryAuthoringPreview>();
  private closed=false;
  open(host:StoryPreviewInput,patch:StoryAuthoringPatch,target:StoryAuthoringPreviewTarget,source?:StoryPackContent,
    onPrepared?:(entryId:string,storyId:string)=>void,prepared?:PreparedContent):StoryAuthoringPreviewResult{
    if(this.closed)return {ok:false,message:'试播来源已关闭。'};
    const result=executePreview(host,patch,target,source,onPrepared,prepared);
    if(!result.ok)return result;
    if(this.closed){result.preview.close();return {ok:false,message:'试播来源已关闭。'};}
    const isolated=result.preview;
    const reader:StoryAuthoringPreview={...isolated,close:()=>{
      if(!this.sessions.delete(reader))return;
      isolated.close();
    }};
    this.sessions.add(reader);
    return {...result,preview:reader};
  }
  close():void{
    if(this.closed)return;
    this.closed=true;
    let failure:unknown;
    for(const reader of [...this.sessions])try{reader.close();}catch(error){failure??=error;}
    if(failure!==undefined)throw failure;
  }
}
