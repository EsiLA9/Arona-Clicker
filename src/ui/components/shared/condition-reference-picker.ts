import type { ModalManager } from '../../interaction/modal';
import type { UIContext } from '../../runtime/context';
import { bindOverlayScrollbars } from '../../interaction/overlay-scrollbar';
import { renderStoryIdentityPreview, type StoryIdentity } from '../story/story-identity';
import { bindNaviChooser, naviMatches, renderNaviChooser, type NaviChooserState, type NaviProvider } from './navi';

export interface ConditionReferenceRow {
  value: string;
  label: string;
  disabled?: boolean;
  initIds: readonly string[] | null;
  scope: string;
  description?: string;
  storyIdentity?: StoryIdentity;
}

export function storyReferenceRow(
  ctx: UIContext,
  row: { value: string; label: string; disabled?: boolean },
  initId?: string,
  storyIdentity?: StoryIdentity,
): ConditionReferenceRow {
  return { ...row, initIds: initId ? [initId] : null, scope: initId ? ctx.game.registry.inits.get(initId)?.name || initId : '其他', storyIdentity };
}

interface PickerOptions {
  otherLabel?: string;
  cancelLabel?: string;
  navigate?(id: string): void;
  kind?: string;
  scope?: string;
  directory?: NaviProvider<ConditionReferenceRow>['directory'];
}

/** A nested editor uses the very same Navi content; confirmation only changes
 * its local draft, not the working file. The parent still owns saving. */
export function createConditionReferencePicker(ctx: UIContext, label: string, rows: readonly ConditionReferenceRow[], value: string, select: (id: string) => void, options: PickerOptions = {}) {
  const candidates=rows.map(row=>({...row,label:row.label.split(' · '+row.value)[0],note:row.scope,sourceLabel:row.scope}));
  const state:NaviChooserState<ConditionReferenceRow>={
    f:{kind:options.kind??'story',scope:options.scope??'condition',owner:'condition',key:'key',label,values:value?[value]:[],required:true,recent:false},
    rows:candidates,
    p:{context:ctx,escape:ctx.escapeHtml,rows:()=>candidates,directory:options.directory,save:()=>false,
      card:(_,row)=>row.storyIdentity?renderStoryIdentityPreview(ctx,row.storyIdentity):undefined,
      canBrowse:row=>!!options.navigate&&!row.disabled,browse:(_,row)=>options.navigate?.(row.value)},
    matches:query=>naviMatches(candidates,query),
    commit(values){
      const id=values[0], matches=rows.filter(row=>row.value===id&&!row.disabled);
      if(matches.length!==1)return '请先选择唯一可用的目标。';
      select(id);return '';
    }
  };
  return {
    render:()=>renderNaviChooser(state,'',true),
    bind(root:HTMLElement,back:()=>void){
      const scroll=bindOverlayScrollbars(root,true);
      const binding=bindNaviChooser(root,state,back);
      return ()=>{binding.release();scroll.dispose();};
    }
  };
}

export function openStoryReferencePicker(
  modal: ModalManager, ctx: UIContext, label: string, rows: readonly ConditionReferenceRow[], value: string,
  select: (id: string) => void,
  options: { close(): void; navigate?(id: string): void; overlay?:boolean; kind?:string; scope?:string; directory?:PickerOptions['directory'] },
): void {
  const picker = createConditionReferencePicker(ctx,label,rows,value,select,options);
  let release:(()=>void)|undefined;
  const panel=modal.open({appearance:'editor',title:`选择${label}`,panelClass:'nv-picker',overlayScrollbar:true,
    body:picker.render(),onClose:()=>{release?.();options.close();}});
  release=bindConditionReferencePicker(panel,picker,()=>modal.close());
}

export function bindConditionReferencePicker(panel:HTMLElement,picker:ReturnType<typeof createConditionReferencePicker>,back:()=>void):()=>void{
  panel.classList.add('nv-picker');
  return picker.bind(panel,back);
}
