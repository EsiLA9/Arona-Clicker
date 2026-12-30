import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { changeWorkingDefinitions } from '../../data-services/datapack/working-definitions';
import type { UIContext } from '../runtime/context';
import type { AuthorFileView } from '../workspace/author-file-versions';
import { bindAuthorConflictControls } from '../workspace/author-save-conflicts';
import { AuthorViewSave,authorViewSaveLabel,type AuthorViewSaveState } from '../workspace/author-view-save';
import { patchEditorDOM } from '../workspace/editor-dom';
import { authorPackAvailable } from '../workspace/runtime-pack-source';
import {openNeoWorldDefaults,type WorldNeoDefaultsPort} from './neo-world-defaults';
import { createWorldAreaEdits } from "./create-world-area-edits";
import { createWorldCommonEdits } from "./create-world-common-edits";
import { createWorldDefinitionEdits } from "./create-world-definition-edits";
import { createWorldSpotEdits } from "./create-world-spot-edits";
import {professionalLocalField} from '../workspace/neo-professional-input';
import {AuthorLocalInput,bindAuthorLocalInput} from '../workspace/author-local-input';
import {createWorldRuleEdits,worldRuleLocalField,worldRuleWitness} from './neo-world-rules';
import type { WorldBrowseInstance as WorldBrowserSession } from "./world-browser-provider";
import { acceptedWorldViewEdits,mountedWorldSaves,worldSaveButtonLabel,worldWorkingFields } from "./world-edit-model";
import type { OnWorldCreated,OpenDeviceQuery,OpenWorldAction,OpenWorldCondition,OpenWorldList,WorldEditAccess } from "./world-edit-ports";

export function bindWorldEditor(ctx: UIContext, session: WorldBrowserSession, copies: RuntimeWorkingCopyPort,
  center: HTMLElement, signal: AbortSignal, renderFields: () => string, view?: AuthorFileView,
  onSaveError?: (message: string) => void, openCondition?: OpenWorldCondition,
  openList?: OpenWorldList, openAction?: OpenWorldAction, onCreated?: OnWorldCreated, openDeviceQuery?: OpenDeviceQuery, neoDefaults?:WorldNeoDefaultsPort,
  bindReferences?:(write:(name:string,value:string)=>boolean)=>()=>void, liveIndex?:WorldNeoDefaultsPort["index"]) {
  const root=center;
  const local=session.state.localInput??=new AuthorLocalInput();
  // Direct scalar fields accept normal input immediately. During IME the
  // raw value is not an accepted file change until compositionend; guard the
  // owning instance throughout that interval using the same local-input hold.
  const composingDirect=new Map<HTMLElement,string>();
  const owned=(event:Event)=>event.target instanceof Element&&center.contains(event.target);
  const packId = session.state.provider.packRecordId;
  const query = ctx.game as Partial<PackCatalogReadModel>;
  const available = () => center.isConnected && root.isConnected && !signal.aborted && (view?.canWrite() ?? true)
    && Boolean(packId && authorPackAvailable(query, packId) && copies.owns(packId));
  const save = new AuthorViewSave(copies);
  mountedWorldSaves.set(session.state, save);
  const workingFields = () => available() ? worldWorkingFields(session, copies) : undefined;
  const editWorkingDefinitions = (...args: Parameters<typeof changeWorkingDefinitions>) => {
    if(local.pending)throw new Error('请先确认或放弃未完成的局部编辑。');
    if (!available()) throw new Error('当前视图已离开工作稿，未修改文件。');
    const before = copies.get(args[1]);
    const next = changeWorkingDefinitions(...args);
    if (next !== before) acceptedWorldViewEdits.set(session.state, next);
    return next;
  };
  for (const name of ['click', 'change', 'input', 'compositionend']) {
    root.addEventListener(name, event => {
      if (!owned(event)||!packId || available()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { signal, capture: true });
  }
  if (packId) bindAuthorConflictControls(center, copies, packId, signal, available);
  const report = (error: unknown) => onSaveError?.(error instanceof Error ? error.message : String(error));
  let localBinding:AbortController|undefined;
  let restoreLocal:(()=>void)|undefined;
  const updatePending=(blocked=false)=>{
    const notice=root.querySelector<HTMLElement>('[data-world-local-status]');
    if(notice)notice.textContent=blocked?'请先确认或放弃另一项输入。':local.pending?'存在未确认的局部输入。':'';
    const discard=root.querySelector<HTMLElement>('[data-world-local-discard]');if(discard)discard.hidden=!local.pending;
  };
  const directGroup=(target:EventTarget|null):string|undefined=>{
    if(!(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement)||target.disabled||professionalLocalField(target)||worldRuleLocalField(target))return;
    if(!target.matches('[data-ias-working-field],[data-spot-function-field],[data-spot-field],[data-runtime-collection-field],[data-runtime-collection-input],[data-area-visit-key]'))return;
    return JSON.stringify(['world-direct-ime',target.dataset.editorKey??target.getAttributeNames().filter(name=>name.startsWith('data-')).map(name=>[name,target.getAttribute(name)])]);
  };
  root.addEventListener('compositionstart',event=>{
    const target=event.target,group=directGroup(target);
    if(!group||!(target instanceof HTMLElement)||!available()||local.pending)return;
    composingDirect.set(target,group);local.begin(group,'value');target.setAttribute('data-author-composing','');updatePending();
  },{signal,capture:true});
  root.addEventListener('compositionend',event=>{
    const target=event.target;if(!(target instanceof HTMLElement))return;
    const group=composingDirect.get(target);if(!group)return;
    composingDirect.delete(target);local.end(group,'value');target.removeAttribute('data-author-composing');updatePending();
  },{signal,capture:true});
  const bindLocal=()=>{
    localBinding?.abort();localBinding=new AbortController();
    restoreLocal=bindAuthorLocalInput(root,localBinding.signal,local,worldRuleWitness(workingFields()),control=>professionalLocalField(control)??worldRuleLocalField(control),available,updatePending);
    updatePending();
  };
  const refreshFields=()=>{
    const fields=root.querySelector<HTMLElement>('[data-ias-working-fields]');
    if(fields){const next=fields.cloneNode(false) as HTMLElement;next.innerHTML=renderFields();patchEditorDOM(fields,next,()=>{});}
    if(!local.composing)bindLocal();
  };
  bindLocal();
  const unsubscribe = packId && copies.subscribe(packId, () => {
    if(!available())return;
    refreshFields();
  });
  const refreshSave = (state: AuthorViewSaveState): void => {
    if (!available() || copies.get(state.copy.recordId) !== state.copy) return;
    const status = root.querySelector<HTMLElement>('[data-ias-save-status]');
    if (status) status.textContent = authorViewSaveLabel(state);
    const button = root.querySelector<HTMLButtonElement>('[data-ias-save-action]');
    if (button) {
      button.disabled = state.kind === 'conflict';
      button.textContent = worldSaveButtonLabel(state);
    }
  };
  const unsubscribePersistence = packId && copies.subscribePersistence(packId, persisted => {
    if (copies.get(packId) !== persisted || !available()) return;
    refreshSave(save.state(persisted));
  });
  root.addEventListener('click', event => {
    if (!owned(event)||!(event.target instanceof Element) || !event.target.closest('[data-ias-save-action]')) return;
    if(local.pending){updatePending(true);return;}
    const working = workingFields();
    if (!working) return;
    const copy = working.copy;
    const observer = { current: () => available() && workingFields()?.copy === copy, publish: refreshSave };
    const state = save.state(copy);
    void (state.kind === 'failed' || state.kind === 'checking' ? save.retry(copy, observer) : save.save(copy, observer));
  }, { signal });

  const access: WorldEditAccess = {copies, signal, workingFields, editWorkingDefinitions, report};
  const {editTags, editDefaults, editEnterCondition, editWorkingList, editReveal, editField: editCommonField,editScalar} =
    createWorldCommonEdits(ctx, access, () => session.state.provider.target?.kind, openCondition, openList,neoDefaults?.view,neoDefaults?.index);
  const releaseReferences=bindReferences?.(editScalar);
  const {editSpotCollection, editSpotPayment} = createWorldSpotEdits(ctx, access, openCondition,neoDefaults?.index,
    neoDefaults?selection=>{session.state.neoFunction=selection;}:undefined);
  const {editAreaEdge, editAreaInformation} = createWorldAreaEdits(ctx, root, access, openCondition, openAction,neoDefaults?.index);
  const {editDefinition} = createWorldDefinitionEdits(ctx, access, available,
    next => acceptedWorldViewEdits.set(session.state, next), openAction, openDeviceQuery, onCreated, onSaveError,neoDefaults?.index??liveIndex);
  const rules=createWorldRuleEdits(ctx,access,next=>acceptedWorldViewEdits.set(session.state,next),openCondition,openList,neoDefaults?.index,local);
  root.addEventListener('click', event => {
    if(!owned(event))return;
    const target = event.target instanceof Element ? event.target : null;
    if(target?.closest('[data-world-local-discard]')){if(local.composing)return;local.discard();refreshFields();return;}
    const rule=target?.closest<HTMLButtonElement>('button[data-world-rule-action],button[data-world-rule-condition],button[data-world-rule-clear],[data-world-rule-effects] button[data-working-list]');
    if(rule&&!rule.disabled){rules.handle(rule);restoreLocal?.();updatePending();return;}
    if(local.pending&&target?.closest('button[data-working-init-action],button[data-spot-function-command],button[data-spot-pool-command],button[data-spot-command],button[data-area-edge-action],button[data-world-reveal-action],button[data-working-list],button[data-working-condition],button[data-runtime-collection-add],button[data-runtime-collection-remove],button[data-neo-world-default-add],button[data-ias-move-default],button[data-ias-remove-default]')){updatePending(true);return;}
    const addDefault=target?.closest<HTMLButtonElement>('[data-neo-world-default-add]');
    if(addDefault&&!addDefault.disabled&&root.contains(addDefault)&&neoDefaults){openNeoWorldDefaults(ctx,access,addDefault,neoDefaults);return;}
    const initAction = target?.closest<HTMLButtonElement>('[data-working-init-action]');
    if (initAction && !initAction.disabled && root.contains(initAction)) { editDefinition(initAction); return; }
    const spot = target?.closest<HTMLButtonElement>('button[data-spot-function-command], button[data-spot-pool-command], button[data-working-condition^="spotFunction:"], button[data-working-clear-condition^="spotFunction:"]');
    if (spot && !spot.disabled && root.contains(spot)) { editSpotCollection(spot); return; }
    const payment = target?.closest<HTMLButtonElement>('button[data-spot-command], button[data-working-condition^="spotRule:"], button[data-working-clear-condition^="spotRule:"]');
    if (payment && !payment.disabled && root.contains(payment)) { editSpotPayment(payment); return; }
    const edge = target?.closest<HTMLButtonElement>('[data-area-edge-action]');
    if (edge && !edge.disabled && root.contains(edge)) { editAreaEdge(edge); return; }
    const areaInfo = target?.closest<HTMLButtonElement>('button[data-working-condition^="areaReveal:"], button[data-area-visit-reset]');
    if (areaInfo && !areaInfo.disabled && root.contains(areaInfo)) { editAreaInformation(areaInfo); return; }
    const revealAction = target?.closest<HTMLButtonElement>('button[data-world-reveal-action], button[data-working-condition^="revealTriggers:"], button[data-working-clear-condition^="revealTriggers:"]');
    if (revealAction && !revealAction.disabled && root.contains(revealAction)) { editReveal(revealAction); return; }
    const listButton = target?.closest<HTMLButtonElement>('[data-working-list]');
    if (listButton && !listButton.disabled && root.contains(listButton)) {
      editWorkingList(listButton);
      return;
    }
    const conditionButton = target?.closest<HTMLButtonElement>('[data-working-condition="enterCondition"], [data-working-clear-condition="enterCondition"]');
    if (conditionButton && !conditionButton.disabled && root.contains(conditionButton)) {
      editEnterCondition(conditionButton);
      return;
    }
    const tagButton = target?.closest('button');
    if (tagButton?.closest<HTMLElement>('[data-runtime-collection]')?.dataset.runtimeCollection === 'tag-list') {
      if (tagButton.hasAttribute('data-runtime-collection-add')) editTags({ kind: 'add' });
      else if (tagButton.hasAttribute('data-runtime-collection-remove')) {
        editTags({ kind: 'remove', index: Number(tagButton.closest<HTMLElement>('[data-runtime-collection-row]')?.dataset.runtimeCollectionIndex) });
      }
      return;
    }
    const move = target?.closest<HTMLButtonElement>('[data-ias-move-default]');
    if (move && !move.disabled && root.contains(move) && move.dataset.iasDefaultId !== undefined) {
      editDefaults({ index: Number(move.dataset.iasDefaultIndex), id: move.dataset.iasDefaultId, direction: move.dataset.iasMoveDefault === 'up' ? -1 : 1 });
      return;
    }
    const button = target?.closest<HTMLElement>('[data-ias-remove-default]');
    if (button && root.contains(button) && button.dataset.iasDefaultId !== undefined) {
      editDefaults({ index: Number(button.dataset.iasRemoveDefault), id: button.dataset.iasDefaultId });
    }
  }, { signal });
  root.addEventListener('change', event => {
    if(!owned(event))return;
    const select = event.target;
    if(select instanceof HTMLElement&&professionalLocalField(select))return;
    if((select instanceof HTMLSelectElement||select instanceof HTMLInputElement)&&select.hasAttribute('data-world-rule-property')){if(!local.composing)rules.handle(select);restoreLocal?.();updatePending();return;}
    if(local.pending){if(!local.composing)refreshFields();updatePending(true);return;}
    if (select instanceof HTMLSelectElement && select.matches('[data-spot-function-field], [data-spot-pool-add]')) editSpotCollection(select);
    if(select instanceof HTMLInputElement&&select.dataset.spotFunctionField==='id')editSpotCollection(select);
    if (select instanceof HTMLSelectElement && select.hasAttribute('data-ias-add-default')) editDefaults({ add: select.value });
    if (select instanceof HTMLSelectElement && select.hasAttribute('data-world-reveal-target')) editReveal(select);
    if (select instanceof HTMLSelectElement && select.hasAttribute('data-area-reveal-mode')
      || select instanceof HTMLInputElement && select.hasAttribute('data-area-visit-key')) editAreaInformation(select);
  }, { signal });
  const editField = (event: Event) => {
    if(!owned(event))return;
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
    if(field.hasAttribute('data-world-rule-property')||professionalLocalField(field))return;
    if(local.pending){if(!local.composing&&field.matches('[data-ias-working-field],[data-spot-function-field],[data-spot-field],[data-runtime-collection-field],[data-area-visit-key]'))refreshFields();updatePending(true);return;}
    if (field instanceof HTMLInputElement && field.hasAttribute('data-spot-function-field') && event.type === 'input') {
      if(field.dataset.spotFunctionField!=='id')editSpotCollection(field);
      return;
    }
    if (field instanceof HTMLInputElement && field.hasAttribute('data-spot-field') && event.type === 'input') {
      editSpotPayment(field);
      return;
    }
    editCommonField(event);
  };
  root.addEventListener('input', event => {
    if (!(event instanceof InputEvent) || !event.isComposing) editField(event);
  }, { signal });
  root.addEventListener('compositionend', editField, { signal });
  root.addEventListener('change', editField, { signal });
  return Object.assign(() => {
    for(const [control,group] of composingDirect){local.end(group,'value');control.removeAttribute('data-author-composing');}composingDirect.clear();
    localBinding?.abort();
    releaseReferences?.();
    save.dispose();
    if (mountedWorldSaves.get(session.state) === save) mountedWorldSaves.delete(session.state);
    if (unsubscribe) unsubscribe();
    if (unsubscribePersistence) unsubscribePersistence();
  },{afterContentUpdate(){restoreLocal?.();updatePending();}});
}
