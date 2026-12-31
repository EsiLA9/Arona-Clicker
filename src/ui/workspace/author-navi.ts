import { bindNaviChooser, renderNaviChooser, type NaviChooserState, type NaviItem } from '../components/shared/navi';
import { bindOverlayScrollbars } from '../interaction/overlay-scrollbar';
import { escapeHtml } from '../presentation/view-format';
import { linkedStoryNaviResults, naviResults, type NaviRow } from './author-navi-query';

type NaviSelect = (row: NaviRow) => boolean;

function bindResultKeys(input: HTMLInputElement, results: HTMLElement, selectable: (value: string) => boolean): void {
  const navigate = (event: KeyboardEvent) => {
    if (event.isComposing || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const buttons = [...results.querySelectorAll<HTMLButtonElement>('button[data-nv-value]:not(:disabled)')]
      .filter(button => selectable(button.dataset.nvValue ?? ''));
    if (!buttons.length) return;
    const current = buttons.findIndex(button => button === document.activeElement);
    const next = current < 0 ? (event.key === 'ArrowDown' ? 0 : buttons.length - 1)
      : current + (event.key === 'ArrowDown' ? 1 : -1);
    event.preventDefault();
    event.stopPropagation();
    (buttons[next] ?? input).focus();
  };
  input.addEventListener('keydown', navigate);
  results.addEventListener('keydown', navigate);
}

// A synchronous snapshot binds both result views. Validate again at the caller's write boundary.
export function openAuthorNavi(rows: NaviRow[], kind: string, select: NaviSelect,
  stage?: string | null, live: () => boolean = () => true): () => void {
  // A group's id or a Story id is not a file/report identity. Keep the actual
  // row behind a local chooser key and never pass that key to author writes.
  const key = (row: NaviRow) => JSON.stringify([row.kind,row.source,row.path,row.occurrence,row.value,row.stage??null]);
  type Choice = NaviItem & { original: NaviRow };
  const counts = new Map<string,number>();
  for(const row of rows) counts.set(key(row),(counts.get(key(row))??0)+1);
  const choices: Choice[] = rows.map(original=>({
    value:key(original),displayValue:original.value,label:original.label,source:original.source,
    sourceLabel:original.sourceLabel,path:original.path,occurrence:original.occurrence,
    note:kind==='group'?original.stage??'未设阶段':undefined,
    disabled:original.disabled||counts.get(key(original))!==1,original,
  }));
  const byRow = new Map(choices.map(choice=>[choice.original,choice]));
  const stageLabel = (name: string|null) => name===null?'未设阶段':'阶段：'+name;
  const stages = [null,...new Set(rows.flatMap(row=>row.stage?[row.stage]:[]))];
  const title = kind==='group'?'搜索意群':'搜索关联剧情';
  const panel = document.createElement('dialog');
  panel.dataset.authorNaviDialog = '';
  panel.className = 'modal-panel editor-modal-panel nv-picker';
  panel.setAttribute('aria-label', title);
  const trigger=document.activeElement;
  const state:NaviChooserState<Choice>={
    f:{key:'author-'+kind,kind,label:title,scope:'author-selection',owner:'author-selection',values:[],required:true,recent:false},
    p:{escape:escapeHtml,rows:()=>choices,
      ...(kind==='group'?{filters:async()=>stages.map(stage=>({label:stageLabel(stage),matches:(row:Choice)=>(row.original.stage??null)===stage}))}:{}),
    },
    rows:choices,
    matches:query=>(kind==='story'?linkedStoryNaviResults(rows,query):naviResults(rows,kind,query)).map(row=>byRow.get(row)!),
    initialFilter:kind==='group'&&stage!==undefined?stageLabel(stage):undefined,
    valid:()=>panel.isConnected&&live(),
    commit(values){
      const candidates=choices.filter(row=>row.value===values[0]&&!row.disabled);
      if(!panel.isConnected||!live()||values.length!==1||candidates.length!==1||!select(candidates[0].original))
        return '来源或编辑位置已变化，请重新搜索。';
      close();return '';
    },
  };
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  panel.innerHTML='<header class="modal-head"><span class="eyebrow">'+escapeHtml(title)+'</span></header>'
    +'<div class="modal-body">'+renderNaviChooser(state,'',true)+'</div>';
  if(kind==='group'){
    const label=panel.querySelector('[data-filter]')!.parentElement!;
    label.firstChild!.textContent='阶段筛选';
    panel.querySelector('[data-filter]')!.setAttribute('aria-label','阶段筛选');
  }
  document.body.append(panel);
  panel.showModal();
  const binding=bindNaviChooser(panel,state,()=>close());
  const bars=bindOverlayScrollbars(panel,true);
  const observer=new MutationObserver(()=>{if(!live())close();});
  observer.observe(document.body,{childList:true,subtree:true});
  const input=panel.querySelector<HTMLInputElement>('input[type=search]')!;
  bindResultKeys(input,panel.querySelector<HTMLElement>('[data-nv-hits]')!,value=>choices.some(row=>row.value===value&&!row.disabled));
  let closed=false;
  function cleanup(){
    if(closed)return;closed=true;observer.disconnect();binding.release();bars.dispose();panel.remove();
    if(trigger instanceof HTMLElement&&trigger.isConnected&&live())trigger.focus({preventScroll:true});
  }
  function close(){if(panel.open)panel.close();cleanup();}
  panel.addEventListener('close',cleanup,{once:true});
  return close;
}
