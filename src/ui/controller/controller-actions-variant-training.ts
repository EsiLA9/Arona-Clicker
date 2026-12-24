import type { ToastLevel } from '../components/shared/toast';
import type { SpotDef } from '../../data-services/contracts/world';
import type { ConditionGroup } from '../../engine/types/expression';
import type { SpotFunctionalityView } from '../../engine/contracts/spot-functionality-query';

export interface VariantTrainingActionPort {
  readonly root:HTMLElement;
  withStyles(button:HTMLElement, open:()=>void):void;
  spot(id:string):SpotDef|undefined;
  currentAreaId():string|null;
  utilityKnown(spot:SpotDef):boolean;
  functionalities(spot:SpotDef):readonly SpotFunctionalityView[];
  conditionMet(condition:ConditionGroup):boolean;
  enter(spotId:string,functionalityId:string): {runId:string};
  showMap(runId:string):void;
  toast(message:string,level?:ToastLevel):void;
}
const rootBindings = new WeakMap<HTMLElement,VariantTrainingActionPort>();

/** Stable root delegation survives Spot card acquisition and subsequent card refreshes. */
export function bindVariantTrainingActions(ctrl: VariantTrainingActionPort): void {
  const root=ctrl.root, alreadyBound=rootBindings.has(root);
  rootBindings.set(root,ctrl);
  if (alreadyBound)return;
  root.addEventListener('click', event => {
    const ctrl=rootBindings.get(root)!;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('[data-open-variant-training]');
    if (!button || !ctrl.root.contains(button)) return;
    event.preventDefault();
    ctrl.withStyles(button, () => enterTraining(ctrl, button));
  });
}

function enterTraining(ctrl: VariantTrainingActionPort, button: HTMLButtonElement): void {
  if (button.disabled) return;
  const spotId = button.dataset.openVariantTraining ?? '';
  const functionalityId = button.dataset.variantTrainingFunctionality ?? '';
  const entry = validateEntry(ctrl,spotId,functionalityId);
  if ('reason' in entry) {
    ctrl.toast(entry.reason, 'error');
    return;
  }
  try {
    const run = ctrl.enter(spotId, functionalityId);
    ctrl.showMap(run.runId);
  } catch (error) {
    const message = error instanceof Error && error.message.trim()
      ? error.message
      : '演练场暂时无法进入，请检查入口和队伍准入。';
    ctrl.toast(message, 'error');
  }
}

type ValidEntry = { readonly spotId: string; readonly functionalityId: string };
type EntryValidation = ValidEntry | { readonly reason: string };

function validateEntry(ctrl:VariantTrainingActionPort,spotId:string,functionalityId:string):EntryValidation {
  const spot=ctrl.spot(spotId);
  if(!spot)return {reason:'这个演练场入口已经不可用。'};
  if(spot.areaId!==ctrl.currentAreaId())return {reason:'请先回到演练场所在区域。'};
  if(!ctrl.utilityKnown(spot))return {reason:'演练场功能尚未解锁。'};
  const functionality=ctrl.functionalities(spot).find(fn=>fn.id===functionalityId&&fn.kind==='variantTrainingEntry');
  if(!functionality)return {reason:'演练场功能当前不可用，请检查设施状态。'};
  if(functionality.condition&&!ctrl.conditionMet(functionality.condition))return {reason:'演练场条件尚未满足。'};
  return {spotId,functionalityId};
}
