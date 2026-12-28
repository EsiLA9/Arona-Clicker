import type { UIContext } from '../../runtime/context';
import { renderOverlayScrollbar } from '../../interaction/overlay-scrollbar';
import { renderTabs,type TabDef } from './tabs';

/** Listen only to this group, leaving its page to commit selection and refresh. */
export function bindSwitchTabs<T extends string>(root:HTMLElement,group:string,ids:readonly T[],select:(id:T)=>void,signal?:AbortSignal):()=>void{
  const prefix=group+':';
  const click=(event:MouseEvent)=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[role="tab"]'):null;
    if(!button||button.closest<HTMLElement>('[data-switch-tabs]')?.dataset.switchTabs!==group)return;
    const id=ids.find(item=>prefix+item===button.dataset.columnAction);
    if(id===undefined)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(!button.disabled&&button.getAttribute('aria-selected')!=='true')select(id);
  };
  root.addEventListener('click',click,{signal});
  return ()=>root.removeEventListener('click',click);
}

/** Controlled group. Mount in a column header or alongside a local section.
 * The containing view owns selection and binds its overlay scrollbars. */
export function switchTabs<T extends string>(ctx: UIContext, panel: 'left' | 'center' | 'right',
  group: string, label: string, items: readonly (TabDef & {id:T})[], active: T,
  layout: 'scroll' | 'wrap' = 'scroll') {
  const prefix = group + ':';
  const buttons = renderTabs(ctx, panel, items.map(item => ({ ...item, action: prefix + item.id })), active, label);
  return {
    html: layout === 'wrap'
      ? `<div class="switch-tabs-region switch-tabs-region--wrap"><div class="switch-tabs-viewport" data-switch-tabs="${ctx.escapeHtml(group)}">${buttons}</div></div>`
      : renderOverlayScrollbar(`<div class="switch-tabs-viewport overlay-scrollbar__viewport" data-switch-tabs="${ctx.escapeHtml(group)}"><div data-overlay-scrollbar-content>${buttons}</div></div>`, 'switch-tabs-region', 'horizontal'),
    setActive(root: HTMLElement, id: T) {
      // Local changes need not replace the workspace or remount the tab controls.
      for(const button of root.querySelectorAll<HTMLButtonElement>('[data-switch-tabs] button[role="tab"]')){
        if(button.closest<HTMLElement>('[data-switch-tabs]')?.dataset.switchTabs!==group)continue;
        const selected=button.dataset.columnAction===prefix+id;
        button.classList.toggle('active',selected);button.classList.toggle('ui-control--active',selected);
        button.setAttribute('aria-selected',String(selected));button.setAttribute('aria-pressed',String(selected));
        button.dataset.themeState=selected?'active':'inactive';
        button.dataset.themeTextMode=ctx.textColorModeForHost?.(`${panel}Panel.tab`,selected?'active':'inactive')??'auto';
      }
    },
    bind(root: HTMLElement, select: (id: T) => void) {
      return bindSwitchTabs(root,group,items.map(item=>item.id),select);
    },
  };
}
