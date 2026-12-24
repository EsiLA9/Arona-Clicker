import type { UIContext } from '../runtime/context';
import { renderStoryIdentityPreview, resolveStoryIdentity } from '../components/story/story-identity';
import type { PackCatalogCommands, PackCatalogReadModel } from '../../arona-clicker/contracts';
import type { ToastService } from '../components/shared/toast';
import {
  suggestedRuntimeDefaultAreaIdName,setRuntimeEditorError,setRuntimeEditorNotice,selectRuntimeEditorDefinition,
  restoreRuntimeEditorDefinition,setRuntimeEditorFilter,selectRuntimeEditorSpot,prepareRuntimeEditorForNewSpot,
  prepareRuntimeEditorForNewDefinition,type RuntimeEditorContentKind,type RuntimeDatapackEditorState,type RuntimeEditorFilter,
} from './state';
export type RuntimeSurface='mod'|'browser'|'codex'|'definition'|'spot';
interface EditorReader {editor():RuntimeDatapackEditorState|undefined|null;}
interface DraftCapturePort extends EditorReader {
  readModFields():boolean;stashSpot():void;stashDefinition():void;scheduleDraft():void;
  openReference(label:string,field:HTMLInputElement|HTMLSelectElement):void;context():UIContext;
}
interface ChromePort extends EditorReader {
  flushDraft():boolean;closePanel():void;clearDialogs():void;refreshPanel():void;refreshWorkspace():void;
  exportPack():Promise<void>;openPack(id:string):boolean;setSurface(surface:RuntimeSurface):void;
  launcherOpen():boolean;closeLauncher():void;refreshLauncher():void;openLauncher():void;
  withStyles(trigger:Element,open:()=>void):void;stashSpot():void;stashDefinition():void;
  openEditor():void;openSpot():void;openDefinition(kind:RuntimeEditorContentKind):void;closeEditing():void;
}
interface SubmitPort extends EditorReader {
  writeReady(editor:RuntimeDatapackEditorState):boolean;readModFields():boolean;loadedNames():ReadonlySet<string>;
  runtimeMod():ReturnType<NonNullable<PackCatalogReadModel['getRuntimeMod']>>|undefined;
  setMetadata?:PackCatalogCommands['setRuntimeModMetadata'];toast:ToastService['show'];openMod():void;refreshCreate():void;
  openEditor():void;saveSpot(reopen?:boolean):boolean;saveDefinition(reopen?:boolean):boolean;
}
interface RowPort extends EditorReader {
  saveSpot(reopen?:boolean):boolean;saveDefinition(reopen?:boolean):boolean;apply(ids?:string[],source?:'spot'|'datapack'):void;
  openDefinition(kind:RuntimeEditorContentKind):void;confirmDefinitionDelete(kind:RuntimeEditorContentKind,id:string):void;
  toast:ToastService['show'];openEditor():void;surface():RuntimeSurface;browserPanel():HTMLElement|null;filterBrowser(panel:HTMLElement):void;
  openSpot():void;confirmSpotDelete(id?:string):void;stashSpot():void;stashDefinition():void;currentArea():string|undefined|null;
  withStyles(trigger:Element,open:()=>void):void;openLoadedSpot(id?:string):void;removeSpot(preserve:boolean):void;
}
const bindings=new WeakMap<EventTarget,Map<string,EventListener>>();
/** A retained element owns exactly one handler per action. Rebinding updates
 * its closure without retaining an older scope or controller. */
export function bindRuntimeEditorEvent<K extends keyof HTMLElementEventMap>(node:EventTarget|null|undefined,slot:string,type:K,handler:(event:HTMLElementEventMap[K])=>void):void{
  if(!node)return;
  let owned=bindings.get(node);if(!owned){owned=new Map();bindings.set(node,owned);}
  const key=slot+':'+type,previous=owned.get(key);
  if(previous)node.removeEventListener(type,previous);
  const attached=node instanceof Node&&node.isConnected;
  const listener=(event:Event)=>{if(attached&&node instanceof Node&&!node.isConnected)return;handler(event as HTMLElementEventMap[K]);};
  owned.set(key,listener);node.addEventListener(type,listener);
}
export function bindRuntimeDraftCapture(port:DraftCapturePort,scope:ParentNode):void{
  const isPanelScope = scope instanceof HTMLElement && scope.matches('.runtime-editor-panel');
  if (isPanelScope) {
    scope.dataset.runtimeEditorPersistenceBound = '1';
    const captureDraft = (event: Event): void => {
      if (event.target instanceof HTMLElement && event.target.matches('[data-runtime-editor-browser-search]')) return;
      const editor = port.editor();
      if (!editor) return;
      if (scope.querySelector('[data-runtime-editor-mod-field]')) port.readModFields();
      if (scope.querySelector('[data-runtime-editor-spot-form]')) port.stashSpot();
      else if (scope.querySelector('[data-runtime-editor-definition-form]')) port.stashDefinition();
      port.scheduleDraft();
    };
    bindRuntimeEditorEvent(scope,'bindRuntimeDraftCapture:1','input', captureDraft);
    bindRuntimeEditorEvent(scope,'bindRuntimeDraftCapture:2','change', captureDraft);
  }
  for (const button of scope.querySelectorAll<HTMLButtonElement>('[data-runtime-story-reference]')) {
    const row = button.closest('.runtime-story-reference-field');
    const field = row?.querySelector<HTMLInputElement | HTMLSelectElement>('[data-runtime-editor-field]');
    if (!field) continue;
    button.onclick = () => port.openReference(field.getAttribute('aria-label') || 'Story', field);
    const preview = row?.querySelector<HTMLElement>('[data-runtime-story-preview]');
    if (!preview) continue;
    const update = () => {
      const ctx = port.context();
      const { stories, storyEntries } = ctx.game.registry;
      const identity = resolveStoryIdentity({ kind: storyEntries.has(field.value) ? 'entry' : 'story', id: field.value }, stories, storyEntries);
      preview.hidden = !identity;
      preview.innerHTML = identity ? renderStoryIdentityPreview(ctx, identity) : '';
    };
    field.onchange = update;
    update();
  }
  const defaultAreaInput = scope.querySelector<HTMLInputElement>('[data-runtime-editor-default-area-id-name]');
  const initIdInput = scope.querySelector<HTMLInputElement>('[data-runtime-editor-field="idName"]');
  bindRuntimeEditorEvent(defaultAreaInput,'bindRuntimeDraftCapture:3','input', () => {
    const editor = port.editor();
    if (!editor || !defaultAreaInput) return;
    editor.formDraft = { ...(editor.formDraft ?? {}), __defaultAreaIdName: defaultAreaInput.value, __defaultAreaTouched: true };
  });
  bindRuntimeEditorEvent(initIdInput,'bindRuntimeDraftCapture:4','input', () => {
    const editor = port.editor();
    if (!editor || editor.formDraft?.__defaultAreaTouched === true || !defaultAreaInput || !initIdInput) return;
    defaultAreaInput.value = suggestedRuntimeDefaultAreaIdName(initIdInput.value);
  });
}

export function bindRuntimeChromeActions(port:ChromePort,scope:ParentNode):void{
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-panel-close]'),'bindRuntimeChromeActions:1','click', () => {
    port.flushDraft();
    port.closePanel();
    port.clearDialogs();
    port.refreshPanel();
    port.refreshWorkspace();
  });
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-export]'),'bindRuntimeChromeActions:2','click', () => {
    void port.exportPack();
  });
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-open-working-files]'),'bindRuntimeChromeActions:3','click', () => {
    const packId = port.editor()?.packRecordId;
    if (packId) port.openPack(packId);
  });
  bindRuntimeEditorEvent(scope.querySelector<HTMLSelectElement>('[data-runtime-editor-target-pack]'),'bindRuntimeChromeActions:4','change', event => {
    const target = event.currentTarget as HTMLSelectElement;
    if (!target.value) return;
    if (!port.openPack(target.value)) {
      target.value = port.editor()?.packRecordId ?? '';
    }
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-surface]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeChromeActions:5','click', () => {
      const surface = button.dataset.runtimeEditorSurface as RuntimeSurface | undefined;
      if (!surface) return;
      if (surface === 'browser' && !port.editor()?.enabled) return;
      port.setSurface(surface);
      port.refreshPanel();
    });
  });
  bindRuntimeEditorEvent(scope.querySelector('#runtime-editor-launch'),'bindRuntimeChromeActions:6','click', event => {
    if (port.launcherOpen()) {
      port.closeLauncher();
      port.refreshLauncher();
    } else port.withStyles(event.currentTarget as Element, () => port.openLauncher());
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-kind-tab]').forEach(tab => {
    bindRuntimeEditorEvent(tab,'bindRuntimeChromeActions:7','click', () => {
      const kind = tab.dataset.runtimeEditorKindTab as RuntimeEditorContentKind | undefined;
      const editor = port.editor();
      if (!kind || !editor) return;
      const currentKind = editor.selectedContentKind;
      if (currentKind === 'spots') port.stashSpot();
      else port.stashDefinition();
      editor.selectedContentKind = kind;
      editor.selectedDefinitionId = null;
      editor.selectedSpotId = null;
      editor.activeSection = null;
      editor.formDraft = null;
      port.openEditor();
    });
  });
  // 左侧 Switch：页互相隔离（只渲染当前页）；切页前先把本页值并入表单暂存。
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-section-tab]').forEach(tab => {
    bindRuntimeEditorEvent(tab,'bindRuntimeChromeActions:8','click', () => {
      const id = tab.dataset.runtimeEditorSectionTab;
      const editor = port.editor();
      if (!id || !editor) return;
      if (editor.selectedContentKind === 'spots') port.stashSpot();
      else port.stashDefinition();
      editor.activeSection = id;
      if (editor.selectedContentKind === 'spots') port.openSpot();
      else port.openDefinition(editor.selectedContentKind);
    });
  });
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-close]'),'bindRuntimeChromeActions:9','click', () => {
    port.closeEditing();
  });
}

export function bindRuntimeSubmitActions(port:SubmitPort,scope:ParentNode):void{
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-create]'),'bindRuntimeSubmitActions:1','click', () => {
    const editor = port.editor();
    if (!editor) return;
    if (!port.writeReady(editor)) return;
    const normalizedModName = port.readModFields();
    setRuntimeEditorNotice(editor, normalizedModName ? `modName 含大写字母，已自动转为小写：${editor.modName}` : null);
    const loaded = port.loadedNames();
    const currentRuntimeMod = port.runtimeMod();
    if (!/^[a-z0-9-]+$/.test(editor.modName)) setRuntimeEditorError(editor, 'modName 只能包含小写字母、数字和连字符。');
    else if (loaded.has(editor.modName) && currentRuntimeMod?.modName !== editor.modName) setRuntimeEditorError(editor, `modName 已被已加载数据包占用：${editor.modName}`);
    else if (!editor.displayName) setRuntimeEditorError(editor, '请填写 Mod 显示名称。');
    else if (port.setMetadata) {
      const result = port.setMetadata({
        modName: editor.modName,
        displayName: editor.displayName,
        version: editor.version,
        author: editor.author,
        description: editor.description,
        ...(editor.packRecordId ? { targetPackRecordId: editor.packRecordId } : {}),
      });
      setRuntimeEditorError(editor, result.ok ? null : result.message);
      if (!result.ok) {
        port.openMod();
        port.refreshCreate();
        return;
      }
    } else setRuntimeEditorError(editor, null);
    port.toast('Mod 信息已保存。', 'success');
    // 重新渲染同一页面即可，不能把 Mod 设定保存自动转成 Spot 创建页。
    port.openMod();
    port.refreshCreate();
  });
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-create-spot]'),'bindRuntimeSubmitActions:2','click', () => {
    const editor = port.editor();
    if (!editor) return;
    if (!editor.modName || !editor.displayName) {
      setRuntimeEditorError(editor, '请先完成 Mod 元信息。');
      port.openEditor();
      port.refreshCreate();
      return;
    }
    port.saveSpot();
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-save-definition]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeSubmitActions:3','click', () => {
      const editor = port.editor();
      if (!editor) return;
      port.saveDefinition();
    });
  });
}

export function bindRuntimeRowActions(port:RowPort,scope:ParentNode):void{
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-apply]'),'bindRuntimeRowActions:1','click', () => {
    const editor = port.editor();
    if (!editor) return;
    const applyingFromSpot = Boolean(scope.querySelector('[data-runtime-editor-spot-form]'));
    // Spot 页按当前 Switch 分页渲染，idName 不一定存在于当前 DOM；
    // 只要来源是 Spot 表单，就必须先汇总 formDraft，再直接应用。
    if (applyingFromSpot) {
      if (!port.saveSpot(false)) return;
    } else if (scope.querySelector('[data-runtime-editor-definition-form]')) {
      if (!port.saveDefinition(false)) return;
    }
    port.apply(editor.selectedSpotId ? [editor.selectedSpotId] : undefined, applyingFromSpot ? 'spot' : 'datapack');
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-definition-edit]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:2','click', () => {
      const editor = port.editor();
      const kind = button.dataset.runtimeEditorKind as RuntimeEditorContentKind | undefined;
      const idName = button.dataset.runtimeEditorDefinitionId;
      if (!editor || !kind || !idName || !selectRuntimeEditorDefinition(editor, kind, idName)) return;
      port.openDefinition(kind);
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-definition-remove]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:3','click', () => {
      const kind = button.dataset.runtimeEditorKind as RuntimeEditorContentKind | undefined;
      const idName = button.dataset.runtimeEditorDefinitionId;
      if (!kind || kind === 'spots' || !idName) return;
      port.confirmDefinitionDelete(kind, idName);
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-definition-restore]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:4','click', () => {
      const editor = port.editor();
      const kind = button.dataset.runtimeEditorKind as RuntimeEditorContentKind | undefined;
      const idName = button.dataset.runtimeEditorDefinitionId;
      if (!editor || !kind || kind === 'spots' || !idName) return;
      if (!restoreRuntimeEditorDefinition(editor, kind, idName)) return;
      port.toast(`已撤销删除 ${kind === 'inits' ? 'Init' : kind === 'areas' ? 'Area' : 'AreaMap'}：${idName}`, 'info');
      port.openEditor();
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-filter]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:5','click', () => {
      const editor = port.editor();
      if (!editor) return;
      setRuntimeEditorFilter(editor, (button.dataset.runtimeEditorFilter ?? 'all') as RuntimeEditorFilter);
      if (port.surface()==='browser') {
        const panel = port.browserPanel();
        panel?.querySelectorAll<HTMLElement>('[data-runtime-editor-filter]').forEach(item => item.classList.toggle('is-active', item === button));
        if (panel) port.filterBrowser(panel);
      } else port.openEditor();
    });
  });
  bindRuntimeEditorEvent(scope.querySelector<HTMLInputElement>('[data-runtime-editor-browser-search]'),'bindRuntimeRowActions:6','input', () => {
    const panel = port.browserPanel();
    if (panel) port.filterBrowser(panel);
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-entry-edit]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:7','click', () => {
      const editor = port.editor();
      if (!editor) return;
      const idName = button.dataset.runtimeEditorEntryEdit;
      if (!idName || !selectRuntimeEditorSpot(editor, idName)) return;
      port.openSpot();
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-entry-remove]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:8','click', () => {
      const editor = port.editor();
      const idName = button.dataset.runtimeEditorEntryRemove;
      if (!editor || !idName) return;
      selectRuntimeEditorSpot(editor, idName);
      port.confirmSpotDelete(`${editor.modName}:spot:${idName}`);
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-diagnostic]').forEach(item => {
    const focusDiagnostic = (): void => {
      const editor = port.editor();
      if (!editor) return;
      const key = item.dataset.runtimeEditorDiagnostic;
      const sectionId = item.dataset.runtimeEditorDiagnosticSection;
      const kind = (scope.querySelector<HTMLElement>('[data-runtime-editor-definition-form]')?.dataset.runtimeEditorContentKind ?? editor.selectedContentKind) as RuntimeEditorContentKind;
      if (sectionId && editor.activeSection !== sectionId) {
        if (kind === 'spots') port.stashSpot();
        else port.stashDefinition();
        editor.activeSection = sectionId;
        if (kind === 'spots') port.openSpot();
        else port.openDefinition(kind);
        return;
      }
      if (key) scope.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-runtime-editor-field="${key}"]`)?.focus();
      const index = item.dataset.runtimeEditorDiagnosticPath?.match(/defaultAreas\[(\d+)\]/)?.[1];
      if (index) scope.querySelector<HTMLElement>(`[data-runtime-init-area-row][data-runtime-init-area-index="${index}"] button`)?.focus();
    };
    bindRuntimeEditorEvent(item,'bindRuntimeRowActions:9','click', focusDiagnostic);
    bindRuntimeEditorEvent(item,'bindRuntimeRowActions:10','keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        focusDiagnostic();
      }
    });
  });
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-delete-spot]'),'bindRuntimeRowActions:11','click', () => {
    port.confirmSpotDelete();
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-delete-definition]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:12','click', () => {
      const editor = port.editor();
      const kind = button.dataset.runtimeEditorDeleteDefinition as RuntimeEditorContentKind | undefined;
      const idName = button.dataset.runtimeEditorDefinitionId ?? editor?.selectedDefinitionId;
      if (!editor || !kind || kind === 'spots' || !idName) return;
      port.confirmDefinitionDelete(kind, idName);
    });
  });
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-editor-new-spot]'),'bindRuntimeRowActions:13','click', () => {
    const editor = port.editor();
    if (!editor) return;
    const areaId = editor.selectedAreaId ?? port.currentArea();
    if (!areaId) return;
    prepareRuntimeEditorForNewSpot(editor, areaId);
    port.openSpot();
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-new-definition]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:14','click', () => {
      const editor = port.editor();
      const kind = button.dataset.runtimeEditorNewDefinition as RuntimeEditorContentKind | undefined;
      if (!editor || !kind || kind === 'spots') return;
      prepareRuntimeEditorForNewDefinition(editor, kind);
      port.openDefinition(kind);
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-spot-edit]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:15','click', () => {
      port.withStyles(button, () => port.openLoadedSpot(button.dataset.runtimeSpotEdit));
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-spot-delete]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeRowActions:16','click', () => {
      port.withStyles(button, () => port.confirmSpotDelete(button.dataset.runtimeSpotDelete));
    });
  });
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-delete-preserve]'),'bindRuntimeRowActions:17','click', () => port.removeSpot(true));
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-delete-clean]'),'bindRuntimeRowActions:18','click', () => port.removeSpot(false));
}
