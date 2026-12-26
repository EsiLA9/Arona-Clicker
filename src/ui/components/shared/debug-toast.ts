import type {createRuntimeUiHost} from '../../../arona-clicker/runtime/runtime-ui-host';
import {ToastService} from './toast';

type Problems=ReturnType<ReturnType<typeof createRuntimeUiHost>['diagnostics']>;
/** Development-only visual projection of the existing logs, not a second diagnostic ledger. */
export class DebugToast {
  private readonly stack=new ToastService('debug');
  constructor(private readonly enabled:boolean){}
  refresh(read:()=>Problems):void {
    if(!this.enabled)return;
    const {changed,entries,failures}=read();
    if(changed)this.stack.clear();
    for(const entry of entries)this.stack.show(`[${entry.source}] ${entry.message}${entry.details?'\n'+entry.details:''}`,'error');
    for(const failure of failures){
      if(entries.some(entry=>entry.source==='command'&&entry.details?.includes(failure.message)))continue;
      this.stack.show(`[表现送达] ${failure.eventType} · ${failure.observer}\n${failure.message}`,'error');
    }
  }
  clear():void{this.stack.clear();}
  dispose():void{this.stack.dispose();}
}
