// @vitest-environment happy-dom
import {measurePageAction} from '../pipeline-measure';
import { expect,it,vi } from 'vitest';
import { createAppRuntimeWithLibrary,loadDefaultDatapack } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import { gamePagePreferenceKey } from '../../../src/ui/workspace/game-page-renderers';
import '../../../src/ui/runtime/service-definitions';

const init='base:init:schale_office';
function click(ui:UIController,selector:string){const el=ui.root.querySelector<HTMLButtonElement>(selector);expect(el,selector+" | "+ui.root.firstElementChild?.outerHTML.slice(0,380)).not.toBeNull();el!.click();return el!;}
function withUi(test:(ui:UIController,game:ReturnType<typeof createAppRuntimeWithLibrary>['game'])=>void){
 const prev=localStorage.getItem(gamePagePreferenceKey),{game,configuration}=createAppRuntimeWithLibrary();loadDefaultDatapack(game);
 const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root,undefined,configuration),mute=vi.spyOn(console,'debug').mockImplementation(()=>{});
 try{ui.mount();ui.requestThemePipeline(true);test(ui,game);}finally{ui.destroy();game.dispose();root.remove();mute.mockRestore();if(prev===null)localStorage.removeItem(gamePagePreferenceKey);else localStorage.setItem(gamePagePreferenceKey,prev);}
}
function settings(ui:UIController){click(ui,'[data-next-hud-menu-toggle]');click(ui,'[data-next-hud-menu] [data-service="settings"]');expect(ui.root.querySelector('[data-next-settings-page]')).not.toBeNull();}
it('opens settings in the real cold lobby and preserves its selected atlas overview and Next preference',()=>withUi((ui,game)=>{
 ui.selectorPage.select({kind:'init',entityId:init});click(ui,`[data-init-purchase="${init}"]`);click(ui,`[data-init="${init}"]:not([data-init-confirm])`);
 expect(ui.selectorPage.previewedInitId).toBe(init);settings(ui);const page=ui.root.querySelector('[data-next-settings-page]');const stale=click(ui,'[data-next-settings-section="appearance"]');expect(ui.root.querySelector('[data-next-settings-page]')).toBe(page);
 click(ui,'[data-next-settings-section="home"]');click(ui,'[data-next-settings-home] [data-service="saves"]');expect(ui.panelState.service).toBe('saves');expect(game.state.activeInit).toBe('');click(ui,'[data-service="game"]');expect(ui.panelState.service).toBe('settings');
 click(ui,'.next-hud-round');expect(ui.selectorPage.previewedInitId).toBe(init);expect(ui.root.querySelector('[data-next-selector-page]')?.getAttribute('data-next-selector-mode')).toBe('overview');stale.click();expect(game.state.activeInit).toBe('');expect(ui.gamePagePreference).toBe('next');
}));
it('direct advanced settings uses existing renderer choice and returns to actual game',()=>withUi((ui,game)=>{
 ui.selectorPage.select({kind:'init',entityId:init});click(ui,`[data-init-purchase="${init}"]`);click(ui,`[data-init="${init}"]:not([data-init-confirm])`);click(ui,`[data-init="${init}"][data-init-confirm]`);expect(game.state.activeInit).toBe(init);
 settings(ui);const p=ui.root.querySelector('[data-next-settings-page]');click(ui,'[data-next-settings-section="help"]');expect(ui.root.querySelector('[data-next-settings-page]')).toBe(p);expect(ui.root.querySelector('#help-modal')).not.toBeNull();
 ui.requestThemePipeline(false);expect(ui.root.querySelector('[data-workspace-frame="settings"]')).not.toBeNull();ui.requestThemePipeline(true);expect(ui.root.querySelector('[data-next-settings-page]')).not.toBeNull();click(ui,'.next-hud-round');expect(ui.root.querySelector('[data-next-area-page]')).not.toBeNull();expect(game.state.activeInit).toBe(init);
}));

it('shows actual running packs separately from a retained draft and current save capability',()=>withUi((ui,game)=>{settings(ui);expect(ui.root.querySelector('[data-settings-running-packs]')?.textContent).toMatch(/实际装载包|暂不可读/);const initial=ui.root.querySelector('[data-settings-running-packs]')?.textContent;const draft=ui.packConfiguration.read();if(draft){ui.packConfiguration.validate({ok:false,errors:['bad'],warnings:[]});ui.render();expect(ui.root.textContent).toContain('草案有待处理的问题');expect(ui.root.querySelector('[data-settings-running-packs]')?.textContent).toBe(initial);}expect(ui.root.textContent).toContain('临时会话');expect(game.state.activeInit).toBe('');}));

it('executes the real renderer preference and selects explanations without switching game',()=>withUi((ui,game)=>{settings(ui);click(ui,'[data-next-settings-section="appearance"]');measurePageAction('settings-help',ui.root,()=>click(ui,'[data-settings-help="theme"]'));expect(ui.root.querySelector('[data-next-settings-right]')?.textContent).toContain('色彩组');const owned=ui.game.colorSystem.ownedGroups(ui.game.state);expect(ui.root.querySelectorAll('[data-next-settings-page] [data-activate-group]').length).toBe(owned.length+1);click(ui,'[data-settings-pipeline="legacy"]');expect(ui.gamePagePreference).toBe('legacy');expect(localStorage.getItem(gamePagePreferenceKey)).toBe('legacy');ui.requestThemePipeline(true);expect(ui.gamePagePreference).toBe('next');expect(localStorage.getItem(gamePagePreferenceKey)).toBe('next');expect(game.state.activeInit).toBe('');expect(ui.root.querySelector('[data-settings-pipeline="next"]')?.getAttribute('aria-pressed')).toBe('true');}));

it('system children restore the source classification, scrolling and original play route, not the game home',()=>withUi((ui,game)=>{ui.selectorPage.select({kind:'init',entityId:init});click(ui,`[data-init-purchase="${init}"]`);click(ui,`[data-init="${init}"]:not([data-init-confirm])`);click(ui,`[data-init="${init}"][data-init-confirm]`);settings(ui);const scroller=ui.root.querySelector<HTMLElement>('[data-ui-scroll-key="settings-right"]')!;scroller.scrollTop=64;click(ui,'[data-next-settings-home] [data-service="records"]');expect(ui.panelState.service).toBe('records');click(ui,'[data-next-records-category="groups"]');click(ui,'.next-hud-round');expect(ui.panelState.service).toBe('settings');expect(ui.root.querySelector<HTMLElement>('[data-ui-scroll-key="settings-right"]')?.scrollTop).toBe(64);click(ui,'[data-next-settings-home] [data-service="records"]');expect(ui.root.querySelector('[data-next-records-category="groups"]')?.getAttribute('aria-pressed')).toBe('true');click(ui,'.next-hud-round');click(ui,'.next-hud-round');expect(ui.panelState.service).toBe('game');expect(game.state.activeInit).toBe(init);}));
