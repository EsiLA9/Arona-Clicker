import { setRuntimeEditorError,setRuntimeEditorProblems,type RuntimeDatapackEditorState,type RuntimeEditorProblem } from './state';
import { bindRuntimeEditorEvent } from './action-bindings';
export interface WorldFormPort {
  editor():RuntimeDatapackEditorState|null|undefined;
  stashDefinition():void;
  initProblems(editor:RuntimeDatapackEditorState):RuntimeEditorProblem[];
  openDefinition(kind:'inits'|'areas'):void;
  registryArea(id:string):{initId:string}|undefined;
  authoringAreas(id:string):readonly {duplicate:boolean;initId?:unknown}[];
}

export function bindRuntimeInitAreaActions(port:WorldFormPort, scope: ParentNode): void {
  const editor = port.editor();
  if (!editor || editor.selectedContentKind !== 'inits') return;
  const picker = scope.querySelector<HTMLElement>('[data-runtime-init-area-picker]');
  const input = picker?.querySelector<HTMLInputElement>('[data-runtime-init-area-query]');
  const menu = picker?.querySelector<HTMLElement>('[data-runtime-init-area-options]');
  const options = menu ? [...menu.querySelectorAll<HTMLButtonElement>('[data-runtime-init-area-option]')] : [];
  let activeIndex = -1;
  const closePicker = (): void => {
    if (!menu || !input) return;
    menu.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    options.forEach(option => option.removeAttribute('aria-selected'));
    activeIndex = -1;
  };
  const openPicker = (): void => {
    if (!menu || !input) return;
    const query = input.value.trim().toLocaleLowerCase();
    let firstVisible = -1;
    options.forEach((option, index) => {
      const haystack = `${option.dataset.areaLabel ?? ''} ${option.dataset.areaId ?? ''}`.toLocaleLowerCase();
      const visible = !query || haystack.includes(query);
      option.hidden = !visible;
      option.style.display = visible ? '' : 'none';
      option.removeAttribute('aria-selected');
      if (visible && !option.disabled && firstVisible < 0) firstVisible = index;
    });
    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    activeIndex = firstVisible;
    if (activeIndex >= 0) options[activeIndex].setAttribute('aria-selected', 'true');
  };
  const chooseOption = (option: HTMLButtonElement | undefined): void => {
    if (!option || !input || option.getAttribute('aria-disabled') === 'true') return;
    input.value = option.dataset.areaLabel ?? option.dataset.areaId ?? '';
    input.dataset.selectedAreaId = option.dataset.areaId ?? '';
    closePicker();
  };
  bindRuntimeEditorEvent(input,'bindRuntimeInitAreaActions:1','focus', openPicker);
  bindRuntimeEditorEvent(input,'bindRuntimeInitAreaActions:2','input', () => {
    if(!input)return;
    delete input.dataset.selectedAreaId;
    openPicker();
  });
  bindRuntimeEditorEvent(input,'bindRuntimeInitAreaActions:3','keydown', event => {
    if (event.key === 'Escape') {
      closePicker();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openPicker();
      const visible = options.filter(option => !option.hidden && !option.disabled);
      if (visible.length === 0) return;
      const current = activeIndex >= 0 ? options[activeIndex] : undefined;
      const currentVisible = current && !current.hidden ? visible.indexOf(current) : -1;
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      const next = Math.max(0, Math.min(visible.length - 1, currentVisible + offset));
      activeIndex = options.indexOf(visible[next]);
      options.forEach(option => option.removeAttribute('aria-selected'));
      visible[next].setAttribute('aria-selected', 'true');
      visible[next].scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (event.key === 'Enter' && menu && !menu.hidden) {
      event.preventDefault();
      chooseOption(activeIndex >= 0 ? options[activeIndex] : options.find(option => !option.hidden && !option.disabled));
    }
  });
  options.forEach(option => {
    bindRuntimeEditorEvent(option,'bindRuntimeInitAreaActions:4','mousedown', event => event.preventDefault());
    bindRuntimeEditorEvent(option,'bindRuntimeInitAreaActions:5','click', () => chooseOption(option));
  });
  bindRuntimeEditorEvent(input,'bindRuntimeInitAreaActions:6','blur', () => setTimeout(() => {
    if (!picker?.contains(document.activeElement)) closePicker();
  }, 0));

  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-init-area-add]'),'bindRuntimeInitAreaActions:7','click', () => {
    port.stashDefinition();
    const values = editor.formDraft ?? {};
    const selectedId = input?.dataset.selectedAreaId ?? '';
    const option = options.find(item => item.dataset.areaId === selectedId);
    const areas = Array.isArray(values.defaultAreas) ? values.defaultAreas.map(item => String(item)) : [];
    const initId = `${editor.modName}:init:${String(values.idName ?? '')}`;
    if (!option || option.getAttribute('aria-disabled') === 'true') {
      setRuntimeEditorError(editor, '请从候选列表中选择一个尚未加入的 Area。');
    } else if (areas.includes(selectedId)) {
      setRuntimeEditorError(editor, `默认区域不能重复：${selectedId}`);
    } else if (option.dataset.areaInitId && option.dataset.areaInitId !== initId) {
      setRuntimeEditorError(editor, `默认区域归属不一致：${selectedId} 属于 ${option.dataset.areaInitId}。`);
      setRuntimeEditorProblems(editor, [{ code: 'wrong-owner', path: 'init.defaultAreas', sectionId: 'areas', message: `默认区域归属不一致：${selectedId} 属于 ${option.dataset.areaInitId}。` }]);
    } else {
      editor.formDraft = { ...values, defaultAreas: [...areas, selectedId] };
      setRuntimeEditorError(editor, null);
      setRuntimeEditorProblems(editor, port.initProblems(editor));
    }
    port.openDefinition('inits');
  });

  const reorder = (index: number, delta: number): void => {
    port.stashDefinition();
    const values = editor.formDraft ?? {};
    const areas = Array.isArray(values.defaultAreas) ? values.defaultAreas.map(item => String(item)) : [];
    const target = index + delta;
    if (index < 0 || target < 0 || target >= areas.length) return;
    [areas[index], areas[target]] = [areas[target], areas[index]];
    editor.formDraft = { ...values, defaultAreas: areas };
    setRuntimeEditorError(editor, null);
    setRuntimeEditorProblems(editor, port.initProblems(editor));
    port.openDefinition('inits');
  };
  scope.querySelectorAll<HTMLElement>('[data-runtime-init-area-up]').forEach(button => bindRuntimeEditorEvent(button,'bindRuntimeInitAreaActions:8','click', () => reorder(Number(button.dataset.runtimeInitAreaUp), -1)));
  scope.querySelectorAll<HTMLElement>('[data-runtime-init-area-down]').forEach(button => bindRuntimeEditorEvent(button,'bindRuntimeInitAreaActions:9','click', () => reorder(Number(button.dataset.runtimeInitAreaDown), 1)));
  scope.querySelectorAll<HTMLElement>('[data-runtime-init-area-remove]').forEach(button => bindRuntimeEditorEvent(button,'bindRuntimeInitAreaActions:10','click', () => {
    port.stashDefinition();
    const values = editor.formDraft ?? {};
    const areas = Array.isArray(values.defaultAreas) ? values.defaultAreas.map(item => String(item)) : [];
    const index = Number(button.dataset.runtimeInitAreaRemove);
    if (!Number.isInteger(index) || index < 0 || index >= areas.length) return;
    areas.splice(index, 1);
    editor.formDraft = { ...values, defaultAreas: areas };
    setRuntimeEditorError(editor, null);
    setRuntimeEditorProblems(editor, port.initProblems(editor));
    port.openDefinition('inits');
  }));
}

/** 集合的增删与条目子编辑：原型驱动；新增一类可变列表无需修改这里。 */
export function bindRuntimeAreaTopologyActions(port:WorldFormPort, scope: ParentNode): void {
  const picker = scope.querySelector<HTMLElement>('[data-runtime-area-topology-picker]');
  const input = picker?.querySelector<HTMLInputElement>('[data-runtime-area-topology-area]');
  const menu = picker?.querySelector<HTMLElement>('[data-runtime-area-topology-options]');
  const options = menu ? [...menu.querySelectorAll<HTMLButtonElement>('[data-runtime-area-topology-option]')] : [];
  const empty = menu?.querySelector<HTMLElement>('[data-runtime-area-topology-empty]');
  let activeIndex = -1;
  const closePicker = () => {
    if (!menu || !input) return;
    menu.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    options.forEach(option => option.removeAttribute('aria-selected'));
    activeIndex = -1;
  };
  const openPicker = () => {
    if (!menu || !input) return;
    const query = input.value.trim().toLocaleLowerCase();
    let firstVisible = -1;
    options.forEach((option, index) => {
      const haystack = `${option.dataset.areaLabel ?? ''} ${option.dataset.areaId ?? ''}`.toLocaleLowerCase();
      const visible = !query || haystack.includes(query);
      option.hidden = !visible;
      option.style.display = visible ? '' : 'none';
      if (visible && firstVisible < 0) firstVisible = index;
      option.removeAttribute('aria-selected');
    });
    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (empty) empty.hidden = firstVisible < 0;
    activeIndex = firstVisible;
    if (activeIndex >= 0) options[activeIndex].setAttribute('aria-selected', 'true');
  };
  const chooseOption = (option: HTMLButtonElement | undefined) => {
    if (!option || option.disabled || !input) return;
    input.value = option.dataset.areaId ?? '';
    input.dataset.selectedAreaId = option.dataset.areaId ?? '';
    closePicker();
  };
  bindRuntimeEditorEvent(input,'bindRuntimeAreaTopologyActions:1','focus', openPicker);
  bindRuntimeEditorEvent(input,'bindRuntimeAreaTopologyActions:2','input', () => {
    if(!input)return;
    if (input.dataset.selectedAreaId && input.value !== input.dataset.selectedAreaId) delete input.dataset.selectedAreaId;
    openPicker();
  });
  bindRuntimeEditorEvent(input,'bindRuntimeAreaTopologyActions:3','keydown', event => {
    if (event.key === 'Escape') {
      closePicker();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openPicker();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const visible = options.filter(option => !option.hidden);
      if (visible.length === 0) return;
      const current = activeIndex >= 0 ? options[activeIndex] : undefined;
      const next = Math.max(0, Math.min(visible.length - 1, Math.max(0, visible.indexOf(current!) + direction)));
      activeIndex = options.indexOf(visible[next]);
      options.forEach(option => option.removeAttribute('aria-selected'));
      visible[next].setAttribute('aria-selected', 'true');
      visible[next].scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (event.key === 'Enter' && menu && !menu.hidden) {
      event.preventDefault();
      chooseOption(activeIndex >= 0 ? options[activeIndex] : options.find(option => !option.hidden));
    }
  });
  options.forEach(option => {
    bindRuntimeEditorEvent(option,'bindRuntimeAreaTopologyActions:4','mousedown', event => event.preventDefault());
    bindRuntimeEditorEvent(option,'bindRuntimeAreaTopologyActions:5','click', () => chooseOption(option));
  });
  bindRuntimeEditorEvent(input,'bindRuntimeAreaTopologyActions:6','blur', () => setTimeout(() => {
    if (!picker?.contains(document.activeElement)) closePicker();
  }, 0));
  bindRuntimeEditorEvent(scope.querySelector('[data-runtime-area-topology-add]'),'bindRuntimeAreaTopologyActions:7','click', () => {
    const editor = port.editor();
    if (!editor || editor.selectedContentKind !== 'areas') return;
    port.stashDefinition();
    const areaId = scope.querySelector<HTMLInputElement>('[data-runtime-area-topology-area]')?.value.trim() ?? '';
    const type = scope.querySelector<HTMLSelectElement>('[data-runtime-area-topology-type]')?.value === 'twoWay' ? 'twoWay' : 'oneWay';
    const topology = Array.isArray(editor.formDraft?.topology) ? [...editor.formDraft.topology as Array<{ areaId: string; type: 'oneWay' | 'twoWay' }>] : [];
    if (!areaId) setRuntimeEditorError(editor, '请先搜索并选择一个 Area。');
    else if (areaId === `${editor.modName}:area:${String(editor.formDraft?.idName ?? '')}`) setRuntimeEditorError(editor, '不能把当前 Area 连接到自身。');
    else if (topology.some(item => item.areaId === areaId)) setRuntimeEditorError(editor, `拓扑中已经存在 Area：${areaId}`);
    else {
      const currentInitId = typeof editor.formDraft?.initId === 'string' ? editor.formDraft.initId : '';
      const registryArea = port.registryArea(areaId);
      const draftArea = editor.areas.find(area => `${editor.modName}:area:${area.idName}` === areaId);
      const authoringAreas = port.authoringAreas(areaId);
      if (authoringAreas.length > 1 || authoringAreas.some(area => area.duplicate)) {
        setRuntimeEditorError(editor, `作者文件中存在多个 ${areaId} 声明，无法确定拓扑目标。`);
      } else {
        const authoringValue = authoringAreas[0];
        const targetInitId = registryArea?.initId ?? draftArea?.initId
          ?? (typeof authoringValue?.initId === 'string' ? authoringValue.initId : '');
        if (currentInitId && targetInitId && currentInitId !== targetInitId) {
        setRuntimeEditorError(editor, `拓扑连接必须属于同一 Init：当前为 ${currentInitId}，目标属于 ${targetInitId}。`);
        } else {
          topology.push({ areaId, type });
          editor.formDraft = { ...editor.formDraft, topology };
          setRuntimeEditorError(editor, null);
        }
      }
    }
    port.openDefinition('areas');
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-area-topology-remove]').forEach(button => {
    bindRuntimeEditorEvent(button,'bindRuntimeAreaTopologyActions:8','click', () => {
      const editor = port.editor();
      if (!editor || editor.selectedContentKind !== 'areas') return;
      port.stashDefinition();
      const index = Number(button.dataset.runtimeAreaTopologyRemove);
      const topology = Array.isArray(editor.formDraft?.topology) ? [...editor.formDraft.topology as Array<{ areaId: string; type: 'oneWay' | 'twoWay' }>] : [];
      if (!Number.isInteger(index) || index < 0 || index >= topology.length) return;
      topology.splice(index, 1);
      editor.formDraft = { ...editor.formDraft, topology };
      setRuntimeEditorError(editor, null);
      port.openDefinition('areas');
    });
  });
}
