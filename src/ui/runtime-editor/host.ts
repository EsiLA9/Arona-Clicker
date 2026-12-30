import type {PanelState} from '../workspace/panel-state';
import type {RuntimeUiReadModel} from '../../arona-clicker/contracts/runtime/ui-read-model';
import type {WorkbenchContentRuntime} from '../workspace/pack-working-files';

/** Narrow port retained for capturing any still-mounted author form before file handoff. */
interface RuntimeEditorPlatform {
  panelState:Pick<PanelState,'runtimeDatapackEditor'>;
  game:RuntimeUiReadModel;
  workbenchContentRuntime:WorkbenchContentRuntime|undefined;
}
export class RuntimeEditorHost {
  constructor(private readonly platform:RuntimeEditorPlatform){}
  get panelState(){return this.platform.panelState;}
  get game(){return this.platform.game;}
  get workbenchContentRuntime(){return this.platform.workbenchContentRuntime;}
}
