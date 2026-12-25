// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { formatNumber,escapeHtml } from '../../../src/ui/presentation/view-format';
import { renderEntityThemeOptions } from '../../../src/ui/components/presentation/entity-theme-options';
import { renderRegionDecoration, renderUIHost, type HostPresentationContext } from '../../../src/ui/presentation/presentation-service';
import { renderFieldTripPage } from '../../../src/ui/components/map/field-trip-page';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { PanelState } from '../../../src/ui/workspace/panel-state';
import { bindThemeActions,type ThemeActionHost } from '../../../src/ui/controller/controller-actions-theme';
import { bindEntityPresentationActions,type EntityPresentationActionHost } from '../../../src/ui/controller/controller-actions-presentation';

it('renders pure visual templates and an unmounted map fallback with no application or controller',()=>{
  expect(formatNumber(1234.99)).toBe('1,234');
  expect(escapeHtml('<x&>')).toBe('&lt;x&amp;&gt;');
  const host:HostPresentationContext={
    presentation:{hasHost:()=>false},backgroundForHost:()=>({layers:[]}),
    presentationHostState:()=>({textColorMode:'auto'}),textColorModeForHost:()=> 'auto',hoverTextColorModeForHost:()=> 'auto',
  };
  const legacy=renderUIHost(host,{hostId:'test',content:'content',surface:'panel'});
  expect(legacy).toContain('data-theme-text-mode="auto"');
  expect(legacy).toContain('--presentation-corner-radius');
  const next=renderUIHost({...host,next:{}},{hostId:'test',content:'content',surface:'panel'});
  expect(next).not.toContain('--presentation-corner-radius');
  expect(renderEntityThemeOptions({escapeHtml},'x',[])).toContain('entity-design-options');
  const getFieldTrip=vi.fn(()=>undefined);
  const fallback=renderFieldTripPage({game:{mapRun:{getFieldTrip}}} as unknown as UIContext,{} as PanelState,{kind:'map',runId:'missing'});
  expect(getFieldTrip).toHaveBeenCalledWith('missing');
  expect(fallback).toContain('本次旅程已结束或无法继续');
  expect(fallback).toContain('data-service="game"');
  expect(fallback).not.toContain('data-trip-click');
});

it('binds theme actions without an application controller; editor denial does not mutate player state',()=>{
  const root=document.createElement('div');
  root.innerHTML='<button data-theme-lab></button><button data-theme-float-close></button><button data-open-user-theme></button><button data-activate-group="blue"></button><button data-activate-custom-theme="custom"></button>';
  const close=vi.fn();root.querySelector<HTMLButtonElement>('[data-theme-float-close]')!.onclick=close;
  const editor=vi.fn<ThemeActionHost['applyEditorTheme']>().mockReturnValue(undefined);
  let allowed=true;
  const host:ThemeActionHost={
    root,ownsAction:element=>allowed && root.contains(element),commands:{activateTheme:vi.fn(()=>true),activateCustomTheme:vi.fn(()=>true),setEntityThemeSlot:vi.fn(()=>true)},
    toast:{show:vi.fn()},openLab:vi.fn(),requestUserTheme:vi.fn(),applyEditorTheme:editor,
    refreshTheme:vi.fn(),clearServiceTheme:vi.fn(),scheduleRender:vi.fn()
  };
  bindThemeActions(host);bindThemeActions(host);
  const click=(selector:string)=>root.querySelector<HTMLButtonElement>(selector)!.click();
  click('[data-theme-lab]');expect(close).toHaveBeenCalledOnce();expect(host.openLab).toHaveBeenCalledOnce();
  click('[data-open-user-theme]');expect(host.requestUserTheme).toHaveBeenCalledWith(root.querySelector('[data-open-user-theme]'));
  editor.mockReturnValue(false);click('[data-activate-group]');expect(host.commands.activateTheme).not.toHaveBeenCalled();expect(host.refreshTheme).not.toHaveBeenCalled();
  editor.mockReturnValue(true);click('[data-activate-group]');expect(host.refreshTheme).toHaveBeenCalledOnce();
  editor.mockReturnValue(undefined);click('[data-activate-custom-theme]');expect(host.commands.activateCustomTheme).toHaveBeenCalledWith('custom');
  expect(host.clearServiceTheme).toHaveBeenCalledOnce();expect(host.scheduleRender).toHaveBeenCalledOnce();
  allowed=false;click('[data-activate-custom-theme]');click('[data-theme-lab]');expect(host.openLab).toHaveBeenCalledOnce();expect(host.scheduleRender).toHaveBeenCalledOnce();
});

it('invalid or rejected entity presentation selection never schedules a refresh',()=>{
  const root=document.createElement('div');
  const button=document.createElement('button');root.append(button);
  button.dataset.entityPresentationSelect=JSON.stringify({entityKey:'spot:test',optionId:'missing'});
  const host:EntityPresentationActionHost={
    root,commands:{setEntityPresentationSelection:vi.fn(()=>false),clearEntityPresentationSelection:vi.fn(()=>true)},
    toast:{show:vi.fn()},scheduleRender:vi.fn()
  };
  bindEntityPresentationActions(host);button.click();expect(host.scheduleRender).not.toHaveBeenCalled();
  expect(host.toast.show).toHaveBeenCalledWith('该表现内容当前不可用','error');
  button.dataset.entityPresentationSelect=JSON.stringify({entityKey:'spot:test',optionId:null});
  button.click();expect(host.commands.clearEntityPresentationSelection).toHaveBeenCalledWith('spot:test');expect(host.scheduleRender).toHaveBeenCalledOnce();
});
