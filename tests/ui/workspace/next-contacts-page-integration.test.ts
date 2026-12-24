// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { bindContactsActions } from '../../../src/ui/controller/controller-actions-contacts';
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
      const contactScroll=()=>q('[data-ui-scroll-key="next-contacts-left"]');
      const summaryScroll=()=>q('[data-ui-scroll-key="next-contacts-right"]');
      contactScroll().scrollTop=77;
      summaryScroll().scrollTop=133;
      const oldSend=q<HTMLButtonElement>('[data-chat-owner="Hoshino"] [data-send]');
      // A ready story may restrict switching: finish/clear the setup story while testing the UI owner boundary.
      game.storyService.resetPlayback();ui.refreshChatPanel();
      second.click();
      expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe('Shiroko');
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe('Shiroko');
      expect(q('[data-chat-owner]').dataset.chatOwner).toBe('Shiroko');
      expect(q('[data-select-variant="Hoshino"]')).toBe(first);
      expect(oldSend.isConnected).toBe(false);
      expect(summaryScroll().scrollTop).toBe(0);
      expect(contactScroll().scrollTop).toBe(77);
      summaryScroll().scrollTop=249;
      game.storyService.resetPlayback();ui.refreshChatPanel();
      first.click();
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe('Hoshino');
      expect(summaryScroll().scrollTop).toBe(133);
      expect(contactScroll().scrollTop).toBe(77);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      second.click();
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe('Shiroko');
      expect(summaryScroll().scrollTop).toBe(249);
      expect(contactScroll().scrollTop).toBe(77);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      click('[data-next-character-inspect]');
      expect(ui.gamePageRenderer).toBe('legacy');
      click('[data-character-workspace-leave]');
      expect(ui.gamePageRenderer).toBe('next');expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe('Shiroko');
      expect(summaryScroll().scrollTop).toBe(249);
      expect(contactScroll().scrollTop).toBe(77);
      click('[data-contacts-workspace-leave]');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:main});expect(ui.panelState.nextAreaSpotId).toBe(printer);expect(ui.panelState.rightTab).toBe('enh');
      expect(activate).toHaveBeenLastCalledWith(null,undefined);
      click('[data-next-spot-back]');click('[data-area-workspace-leave]');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'game'});expect(root.querySelectorAll('[data-send]')).toHaveLength(1);
    }finally{clean();}
  });
  it('returns from Atlas to the same real contact and scroll positions without entering a world',()=>{
    const {game,ui,root,q,click,clean}=setup();
    try{
      game.mutations.acquireCharacter('Hoshino','gacha');game.storyService.resetPlayback();ui.render();
      click('[data-workspace-navigation="contacts"]');
      click('[data-select-variant="Hoshino"]');
      game.storyService.resetPlayback();ui.refreshChatPanel();
      const route=resolveAppRoute(ui.panelState),workspace=ui.panelState.workspace;
      const owner=game.state.worldProgressId,area=game.state.currentAreaId,init=game.state.activeInit;
      const left=()=>q('[data-ui-scroll-key="next-contacts-left"]');
      const right=()=>q('[data-ui-scroll-key="next-contacts-right"]');
      left().scrollTop=77;right().scrollTop=133;
      click('[data-topbar-action="world-lines"]');
      expect(root.querySelector('[data-next-selector-page]')).not.toBeNull();
      expect(resolveAppRoute(ui.panelState)).toEqual(route);
      expect(ui.panelState.workspace).toBe(workspace);
      expect(ui.panelState.conversationVariantId).toBe('Hoshino');
      click('[data-init="'+init+'"]:not([data-init-confirm])');
      expect(ui.selectorPage.previewedInitId).toBe(init);
      click('[data-selector-level-back]');
      click('[data-selector-level-back]');
      expect(root.querySelector('[data-next-selector-page]')).toBeNull();
      expect(resolveAppRoute(ui.panelState)).toEqual(route);
      expect(ui.panelState.workspace).toBe(workspace);
      expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe('Hoshino');
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe('Hoshino');
      expect(left().scrollTop).toBe(77);expect(right().scrollTop).toBe(133);
      expect(game.state.worldProgressId).toBe(owner);
      expect(game.state.currentAreaId).toBe(area);expect(game.state.activeInit).toBe(init);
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

describe('Next contact incremental action binding',()=>{
  it('binds inserted rows in an existing school once, including their descendants',()=>{
    const {game,ui,root,q,click,clean}=setup();
    try{
      game.mutations.acquireCharacter('Hoshino','gacha');
      click('[data-workspace-navigation="contacts"]');
      const original=q<HTMLButtonElement>('[data-select-variant="Hoshino"]');
      const group=original.parentElement;
      const avatar=original.querySelector('.next-contact-avatar');
      const roster=q('[data-next-contacts-roster]');
      const select=vi.spyOn(ui,'selectContactsVariant');
      game.mutations.acquireCharacter('Shiroko','gacha');
      ui.render();
      const added=q<HTMLButtonElement>('[data-select-variant="Shiroko"]');
      expect(added.parentElement).toBe(group);
      expect(group!.firstElementChild).toBe(added); // rarity order naturally moved the original row
      expect(q('[data-next-contacts-roster]')).toBe(roster);
      expect(q('[data-select-variant="Hoshino"]')).toBe(original);
      expect(original.querySelector('.next-contact-avatar')).toBe(avatar);
      added.click();
      console.info('incremental contact baseline: selected actions',select.mock.calls.length,'owner',ui.panelState.conversationVariantId);
      expect(select.mock.calls).toEqual([['Shiroko']]);
      expect(ui.panelState.conversationVariantId).toBe('Shiroko');
      game.storyService.resetPlayback();ui.refreshChatPanel();
      original.querySelector<HTMLElement>('.next-contact-avatar')!.click();
      expect(select.mock.calls).toEqual([['Shiroko'],['Hoshino']]);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      added.querySelector<HTMLElement>('.next-contact-name')!.click();
      expect(select.mock.calls).toEqual([['Shiroko'],['Hoshino'],['Shiroko']]);
      const listener=vi.spyOn(added,'addEventListener');
      bindContactsActions(ui,group!);bindContactsActions(ui,added);
      expect(listener.mock.calls.filter(call=>call[0]==='click')).toHaveLength(0);
      added.click();expect(select).toHaveBeenCalledTimes(3);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      original.disabled=true;original.querySelector<HTMLElement>('.next-contact-name')!.click();
      original.disabled=false;original.setAttribute('aria-disabled','true');original.click();
      expect(select).toHaveBeenCalledTimes(3);original.removeAttribute('aria-disabled');
      game.mutations.acquireCharacter('Yuuka','gacha');ui.render();
      const other=q<HTMLButtonElement>('[data-select-variant="Yuuka"]');
      expect(other.parentElement).not.toBe(group);other.click();expect(select).toHaveBeenLastCalledWith('Yuuka');
      game.storyService.resetPlayback();ui.refreshChatPanel();
      const reads=game.rosterSystem.contactGroups.bind(game.rosterSystem);
      const groups=vi.spyOn(game.rosterSystem,'contactGroups').mockImplementation(state=>reads(state).map(g=>({...g,entries:g.entries.filter(row=>row.variant.id!=='Shiroko')})));
      ui.render();expect(added.isConnected).toBe(false);
      const before=select.mock.calls.length;added.click();expect(select).toHaveBeenCalledTimes(before);
      groups.mockRestore();ui.render();const rebuilt=q<HTMLButtonElement>('[data-select-variant="Shiroko"]');
      expect(rebuilt).not.toBe(added);rebuilt.click();expect(select).toHaveBeenCalledTimes(before+1);
      expect(select).toHaveBeenLastCalledWith('Shiroko');
      game.storyService.resetPlayback();ui.refreshChatPanel();
      ui.panelState.storyGate={storyId:'pending',owner:null,mode:'replay'};
      ui.refreshPanels(['left','right']);
      const gated=q<HTMLButtonElement>('[data-select-variant="Hoshino"]');
      expect(gated.disabled).toBe(true);
      gated.querySelector<HTMLElement>('.next-contact-name')!.click();
      expect(select).toHaveBeenCalledTimes(before+1);
    }finally{clean();}
  });
});