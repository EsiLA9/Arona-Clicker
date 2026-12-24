// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { selectGamePage } from '../../../src/ui/workspace/game-page-renderers';
import { resolveAppRoute } from '../../../src/ui/components/shared/app-shell';
import '../../../src/ui/runtime/service-definitions';
const printer='base:spot:credit_printer', main='base:area:schale_main';
function setup(){
  localStorage.clear();
  const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
  game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root);
  ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
  const q=<T extends HTMLElement=HTMLElement>(s:string)=>{const n=root.querySelector<T>(s);expect(n,s).not.toBeNull();return n!;};
  const click=(s:string)=>q<HTMLButtonElement>(s).click();
  const clean=()=>{ui.destroy();game.dispose();root.remove();localStorage.clear();};
  return {game,root,ui,q,click,clean};
}
describe('Next contacts actual Play',()=>{
  it('retains the real three-column shell, selects actual Variant, keeps rows and restores the precise source after character tools',()=>{
    const {game,ui,root,q,click,clean}=setup();
    try{
      const shell=q('[data-next-area-page]');
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      click('[data-next-area-right-tab="enh"]');
      click('[data-workspace-navigation="contacts"]');
      expect(ui.gamePageRenderer).toBe('next');expect(q('[data-next-area-page]')).toBe(shell);
      expect(q('[data-next-area-page]').dataset.nextAreaMode).toBe('contacts');
      expect(root.querySelector('[data-chat-owner]')).toBeNull();
      expect(q('[data-next-contacts-roster]').textContent).toContain('通讯录暂时为空');
      click('[data-contacts-workspace-leave]');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:main});expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(ui.panelState.rightTab).toBe('enh');
      game.mutations.acquireCharacter('Hoshino','gacha');game.mutations.acquireCharacter('Shiroko','gacha');
      game.storyService.resetPlayback();ui.render();
      click('[data-workspace-navigation="contacts"]');
      const first=q<HTMLButtonElement>('[data-select-variant="Hoshino"]');
      const second=q<HTMLButtonElement>('[data-select-variant="Shiroko"]');
      const activate=vi.spyOn(game.story,'activateOwner');
      first.click();
      expect(ui.panelState.conversationVariantId).toBe('Hoshino');
      expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe('Hoshino');
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe('Hoshino');
      expect(q('[data-chat-owner]').dataset.chatOwner).toBe('Hoshino');
      expect(root.querySelectorAll('[data-send]')).toHaveLength(1);
      const count=activate.mock.calls.length;first.click();expect(activate.mock.calls.length).toBe(count);
      expect(q('[data-select-variant="Hoshino"]')).toBe(first);
      const oldSend=q<HTMLButtonElement>('[data-chat-owner="Hoshino"] [data-send]');
      // A ready story may restrict switching: finish/clear the setup story while testing the UI owner boundary.
      game.storyService.resetPlayback();ui.refreshChatPanel();
      second.click();
      expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe('Shiroko');
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe('Shiroko');
      expect(q('[data-chat-owner]').dataset.chatOwner).toBe('Shiroko');
      expect(q('[data-select-variant="Hoshino"]')).toBe(first);
      expect(oldSend.isConnected).toBe(false);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      click('[data-next-character-inspect]');
      expect(ui.gamePageRenderer).toBe('legacy');
      click('[data-character-workspace-leave]');
      expect(ui.gamePageRenderer).toBe('next');expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe('Shiroko');
      click('[data-contacts-workspace-leave]');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:main});expect(ui.panelState.nextAreaSpotId).toBe(printer);expect(ui.panelState.rightTab).toBe('enh');
      expect(activate).toHaveBeenLastCalledWith(null,undefined);
      click('[data-next-spot-back]');click('[data-area-workspace-leave]');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'game'});expect(root.querySelectorAll('[data-send]')).toHaveLength(1);
    }finally{clean();}
  });
  it('keeps true replay outside the Next main contacts surface and rejects hidden or stale variants',()=>{
    const {game,ui,root,q,click,clean}=setup();
    try{
      click('[data-workspace-navigation="contacts"]');
      expect(root.querySelector('[data-select-variant]')).toBeNull();
      game.mutations.acquireCharacter('Hoshino','gacha');ui.render();
      const row=q<HTMLButtonElement>('[data-select-variant="Hoshino"]');
      const state=ui.panelState;
      const route={kind:'contacts' as const};
      expect(selectGamePage('legacy',route,undefined,state).renderer).toBe('legacy');
      expect(selectGamePage('next',route,undefined,state).renderer).toBe('next');
      const channel={entryId:'test',owner:'Hoshino',replayId:'test-channel',isReplay:false,entries:[],chatTexts:[]};
      expect(selectGamePage('next',route,undefined,{...state,storyReplay:channel}).renderer).toBe('legacy');
      const workspace=state.workspace!;
      if(workspace.type!=='contacts')throw Error('wrong workspace');
      const selected={...state,workspace:{...workspace,selectedVariantId:'Hoshino',conversationVariantId:'Hoshino'}};
      expect(selectGamePage('next',route,undefined,{...selected,storyReplay:channel}).renderer).toBe('next');
      expect(selectGamePage('next',route,undefined,{...selected,storyReplay:{...channel,isReplay:true}}).renderer).toBe('legacy');
      state.storyGate={storyId:'pending',owner:null,mode:'replay'};
      ui.refreshPanels(['left','right']);
      expect(q<HTMLButtonElement>('[data-select-variant="Hoshino"]').disabled).toBe(true);
      expect(q('[data-next-contact-blocked]').textContent).toContain('确认');
      state.storyGate=null;ui.refreshPanels(['left','right']);
      click('[data-contacts-workspace-leave]');
      row.click();expect(resolveAppRoute(ui.panelState)).toEqual({kind:'game'});
    }finally{clean();}
  });
});
