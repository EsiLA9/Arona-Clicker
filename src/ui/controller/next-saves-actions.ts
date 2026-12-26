import {captureNextScrolls,restoreNextScrolls,takeNextScrollTop,restoreNextScrollTop} from '../workspace/next-scroll';
import type { DurableHead } from '../../data-services/datapack/adoption-store';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts';

import type {SavedProgressInspection,SavedProgressSummary} from '../../arona-clicker/contracts/runtime/progress-port';
import {escapeHtml} from '../runtime/context';
import {renderSavedInspection,savedTitle} from '../components/shared/next-saves-page';
import {sameDurableHead} from '../../data-services/datapack/adoption-store';

/** One mounted save page. Actual formal write notifications are its only automatic
 * saved-summary refresh; no periodic reads of storage and no restore for preview. */
export interface NextSavesPorts {
  readonly positions:Map<string,number>;
  readonly progress:{
    inspectSavedProgress?():Promise<SavedProgressInspection>;
    onSavedProgressChange?(observer:()=>void):()=>void;
  };
  readonly packs:Partial<Pick<PackCatalogReadModel,'getPackConfiguration'|'getPackCombinations'>>;
  readonly modal:Pick<ModalManager,'open'|'close'>;
  readonly toast:Pick<ToastService,'show'>;
  currentSelection():{enabledIds:readonly string[];order:readonly string[]}|undefined;
  contains(root:HTMLElement):boolean;
  bindDetailActions(target:HTMLElement):void;
  decoratePortal(dialog:HTMLElement):void;
  save():Promise<void>;
  load(selected:DurableHead):Promise<void>;
  reset(selected?:DurableHead):Promise<void>;
}
export function bindNextSavesPage(ctrl:NextSavesPorts,root:HTMLElement):()=>void{
  const life=new AbortController(),port=ctrl.progress,positions=ctrl.positions;
  restoreNextScrolls(root,positions);
  let previous:SavedProgressSummary|undefined,result:SavedProgressInspection|undefined;
  let busy=false,reading=false,requested=false,dialog:HTMLElement|undefined,stamp='';
  const alive=()=>!life.signal.aborted&&root.isConnected&&ctrl.contains(root);
  const field=(name:string)=>root.querySelector<HTMLElement>('[data-saves-'+name+']');
  const save=()=>root.querySelector<HTMLButtonElement>('[data-saves-action="save"]');
  function paint(){
    if(!alive()||!result)return;
    const selection=ctrl.currentSelection()??ctrl.packs.getPackConfiguration?.();
    const row=result.summary??previous;
    const enabledOrder=(config:{enabledIds:readonly string[];order:readonly string[]})=>{
      const ids=new Set(config.enabledIds);return [...new Set([...config.order,...config.enabledIds])].filter(id=>ids.has(id));
    };
    const comparison=selection&&row
      ? JSON.stringify(enabledOrder(selection))===JSON.stringify(enabledOrder(row.selection))
        ? '当前编辑的组合与此存档的正式组合一致。':'当前数据包草案与存档组合不同，尚未应用的变化不会改变这份存档。'
      :'没有可比较的数据包草案；以上为存档实际采用的组合。';
    // Reuse the pack service's formal running source projection (0859). A
    // changed package directory alone is not evidence of a damaged checkpoint.
    const running=ctrl.packs.getPackCombinations?.().running;
    const environment=row&&running?.kind==='formal'
      ? running.adoptionId===row.identity.adoptionId
        ? '当前游戏与这份存档使用同一正式组合。'
        : '当前游戏的正式组合与这份存档不同，未自动切换。'
      :'当前运行环境缺少可核对的正式组合。';
    const view=renderSavedInspection(result,previous,escapeHtml,environment+' '+comparison);
    const nextStamp=JSON.stringify(view);
    if(stamp!==nextStamp){
      stamp=nextStamp;
      for(const key of ['recent','list','detail'] as const){const target=field(key);if(!target)continue;const scroll=takeNextScrollTop(target);target.innerHTML=view[key];restoreNextScrollTop(target,scroll);if(key==='detail')ctrl.bindDetailActions(target);}
      field('count')!.textContent=view.count;field('write-status')!.textContent=view.writeStatus;
    }
    const saveButton=save();if(saveButton)saveButton.disabled=busy||!view.canSave;
    root.querySelectorAll<HTMLButtonElement>('[data-saves-action="load"],[data-saves-action="reset"]').forEach(button=>{button.disabled=busy||reading||(button.dataset.savesAction==='load'?!(result!.status==='saved'&&result!.canRestore):!(result!.status==='temporary'||result!.status==='saved'&&result!.canRestore));});
  }
  async function refresh(){
    if(!alive())return;
    if(reading){requested=true;return;}
    reading=true;paint();
    try{
      const next:SavedProgressInspection=port.inspectSavedProgress?await port.inspectSavedProgress():{status:'temporary',canSave:false,canRestore:false} as const;
      if(!alive())return;
      result=next;if(next.status==='saved'&&next.summary)previous=next.summary;
      paint();
      if(next.changedDuringRead)requested=true;
    }catch(error){
      if(!alive())return;
      result={status:'error',canSave:false,canRestore:false,message:error instanceof Error?error.message:String(error)};paint();
    }finally{reading=false;if(requested&&alive()){requested=false;void refresh();}else if(alive())paint();}
  }
  async function perform(action:'save'|'load'|'reset',selected?:SavedProgressSummary){
    if(!alive()||busy)return;
    busy=true;paint();
    try{
      if(action==='save')await ctrl.save();
      else if(action==='load'&&selected)await ctrl.load(selected.identity);
      else if(action==='reset')await ctrl.reset(selected?.identity);
    }finally{busy=false;if(alive()){paint();void refresh();}}
  }
  function confirm(action:'load'|'reset'){
    if(!alive()||busy||dialog?.isConnected||!result)return;
    const selected=result.summary,temporary=result.status==='temporary';
    if(action==='load'&&(!selected||!result.canRestore)||action==='reset'&&!temporary&&(!selected||!result.canRestore))return;
    const title=action==='load'?'读取存档':temporary?'重置临时会话':'彻底重置正式进度';
    const body=action==='load'?'<p>即将读取 <strong>'+escapeHtml(savedTitle(selected!))+'</strong> 的正式存档。当前现场未保存的变化会被覆盖。</p>'
      :temporary?'<p>此操作将清空本次临时进度，不写入正式存档。</p>':'<p>此操作将清空当前正式进度并返回世界线选择，已有数据包仍保留。不是删除一张普通卡片，无法撤销。</p>';
    dialog=ctrl.modal.open({title,body,mount:({panel,publish})=>{ctrl.decoratePortal(panel);publish();},footer:'<button type="button" class="modal-close">取消</button><button type="button" class="primary-button'+(action==='reset'?' primary-button--danger':'')+'" data-modal-action="saves-confirm">'+(action==='load'?'确认读取':'确认重置')+'</button>',
      onAction:event=>{
        if(event!=='saves-confirm'||!dialog?.isConnected||!alive()||busy)return;
        const owned=dialog;dialog=undefined;ctrl.modal.close();
        if(!owned||!alive())return;
        if(selected&&(!result?.summary||!sameDurableHead(selected.identity,result.summary.identity)||!result.canRestore)){
          ctrl.toast.show('存档已更新，请重新检查后确认。','info');void refresh();return;
        }
        void perform(action,selected);
      }});
  }
  root.addEventListener('click',e=>{
    const target=e.target instanceof Element?e.target.closest<HTMLButtonElement>('button[data-saves-action],button[data-saves-select]'):null;
    if(!target||!root.contains(target)||target.disabled||!alive())return;
    if(target.hasAttribute('data-saves-select')){
      const card=root.querySelector<HTMLButtonElement>('[data-saves-list] [data-saves-select]');
      card?.focus({preventScroll:true});card?.scrollIntoView({block:'nearest'});return;
    }
    switch(target.dataset.savesAction){case 'refresh':void refresh();break;case 'save':if(result?.canSave)void perform('save');break;case 'load':confirm('load');break;case 'reset':confirm('reset');break;}
  },{signal:life.signal});
  const off=port.onSavedProgressChange?.(()=>void refresh());
  void refresh();
  return ()=>{captureNextScrolls(root,positions);life.abort();off?.();if(dialog?.isConnected)ctrl.modal.close();dialog=undefined;};
}
