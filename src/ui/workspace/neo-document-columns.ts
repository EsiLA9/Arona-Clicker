import {hasUnconfirmedAuthorInput} from '../interaction/modal';
import type { UIContext } from '../runtime/context';
import type { WorkspaceColumnSpec,WorkspaceColumnBindingResult } from './workspace-frame-contracts';
import { switchTabs } from '../components/shared/switch-tabs';
import type { TabDef } from '../components/shared/tabs';
import { bindOverlayScrollbars,renderOverlayViewport } from '../interaction/overlay-scrollbar';

type Slot='center'|'right';
interface DocumentPane {
  column:WorkspaceColumnSpec;
  body:string;
  label:string;
  viewportClass?:string;
  bind?:WorkspaceColumnSpec['bind'];
}

/** Ordinary editor documents share two independent viewports. The caller owns
 * the selected page, author identity, write commands and domain-specific body. */
export function neoDocumentColumns<T extends string>(ctx:UIContext,
  spec:{key:string;center:DocumentPane;right:DocumentPane;tabs?:{group:string;label:string;
    items:readonly (TabDef&{id:T})[];active:T;select:(id:T)=>void}}):WorkspaceColumnSpec[]{
  const tabs=spec.tabs&&switchTabs(ctx,'center',spec.tabs.group,spec.tabs.label,spec.tabs.items,spec.tabs.active);
  return (['center','right'] as const).map((slot:Slot)=>{
    const {column,body,label,viewportClass,bind}=spec[slot];
    return {...column,className:[column.className,'neo-document-column','neo-controls'].filter(Boolean).join(' '),
      header:(column.header??'')+(slot==='center'&&tabs?tabs.html:''),
      scroll:'content' as const,
      bindingKey:spec.key+':'+column.bindingKey,
      content:renderOverlayViewport(['neo-document-viewport',viewportClass].filter(Boolean).join(' '),
        'data-scroll-owner="content-region" data-scroll-key="'+ctx.escapeHtml(spec.key+'-'+slot)+'" aria-label="'+ctx.escapeHtml(label)+'"',
        '<div data-overlay-scrollbar-content>'+body+'</div>'),
      bind(root:HTMLElement,signal:AbortSignal):WorkspaceColumnBindingResult{
        const scrollbars=bindOverlayScrollbars(root,true);
        let releaseTabs:(()=>void)|undefined;
        try {
          releaseTabs=slot==='center'&&spec.tabs?tabs?.bind(root,id=>{if(!hasUnconfirmedAuthorInput()&&!root.querySelector('[data-author-composing]'))spec.tabs!.select(id);}):undefined;
          const domain=bind?.(root,signal);
          return {afterContentUpdate(){if(typeof domain==='object')domain.afterContentUpdate?.();},
            dispose(){try{if(typeof domain==='function')domain();else domain?.dispose();}
              finally{try{releaseTabs?.();}finally{scrollbars.dispose();}}}};
        } catch(error) {
          try{releaseTabs?.();}finally{scrollbars.dispose();}
          throw error;
        }
      }
    };
  });
}
