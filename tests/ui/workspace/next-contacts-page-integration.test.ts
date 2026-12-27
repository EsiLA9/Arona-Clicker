import {NextPlayMotion} from '../../../src/ui/workspace/next-play-motion';
// @vitest-environment happy-dom
import { gamePageRenderers } from '../../../src/ui/workspace/game-page-renderers';
import { describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { bindContactsActions } from '../../../src/ui/pages/contacts-actions';
import { selectGamePage } from '../../../src/ui/workspace/game-page-policy';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import '../../../src/ui/runtime/service-definitions';
const printer='base:spot:credit_printer', main='base:area:schale_main';
function setup(){
  localStorage.clear();
  const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
  game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root);
  ui.mount();ui.commands.stop();ui.render();
  const q=<T extends HTMLElement=HTMLElement>(s:string)=>{const n=root.querySelector<T>(s);expect(n,s).not.toBeNull();return n!;};
  const click=(s:string)=>q<HTMLButtonElement>(s).click();
  const clean=()=>{ui.destroy();game.dispose();root.remove();localStorage.clear();};
  return {game,root,ui,q,click,clean};
}
describe('Next contacts actual Play',()=>{
  it('uses the equipment click position for both training palette changes',()=>{
    const {game,ui,q,click,clean}=setup();
    const wave=vi.spyOn(NextPlayMotion.prototype,'runWave').mockReturnValue(false);
    try{
      game.mutations.acquireCharacter("base:variant:shiroko",'gacha');
      for(const id of game.registry.colorEquipments.keys())game.mutations.collectEquipment(id);
      game.storyService.resetPlayback();ui.render();
      click('[data-workspace-navigation="contacts"]');
      click("[data-select-variant=\"base:variant:shiroko\"]");
      game.storyService.resetPlayback();ui.refreshChatPanel();
      click('[data-next-character-inspect]');
      for(const [selector,x] of [['[data-equip-equipment]',91],['[data-unequip-equipment]',142]] as const){
        wave.mockClear();
        q(selector).dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:x,clientY:205}));
        expect(wave).toHaveBeenCalledTimes(1);
        expect(wave.mock.calls[0][0]).toMatchObject({x,y:205});
      }
    }finally{wave.mockRestore();clean();}
  });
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
      game.mutations.acquireCharacter("base:variant:hoshino",'gacha');game.mutations.acquireCharacter("base:variant:shiroko",'gacha');
      game.storyService.resetPlayback();ui.render();
      click('[data-workspace-navigation="contacts"]');
      const first=q<HTMLButtonElement>("[data-select-variant=\"base:variant:hoshino\"]");
      const second=q<HTMLButtonElement>("[data-select-variant=\"base:variant:shiroko\"]");
      const activate=vi.spyOn(game.story,'activateOwner');
      first.click();
      expect(ui.panelState.conversationVariantId).toBe("base:variant:hoshino");
      expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe("base:variant:hoshino");
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe("base:variant:hoshino");
      expect(q('[data-chat-owner]').dataset.chatOwner).toBe("base:variant:hoshino");
      expect(root.querySelectorAll('[data-send]')).toHaveLength(1);
      const count=activate.mock.calls.length;first.click();expect(activate.mock.calls.length).toBe(count);
      expect(q("[data-select-variant=\"base:variant:hoshino\"]")).toBe(first);
      const contactScroll=()=>q('[data-ui-scroll-key="next-contacts-left"]');
      const summaryScroll=()=>q('[data-ui-scroll-key="next-contacts-right"]');
      const left=contactScroll(),firstAvatar=first.querySelector('.next-contact-avatar');
      expect(first.hasAttribute('data-next-motion-retain')).toBe(true);
      expect(second.hasAttribute('data-next-motion-retain')).toBe(true);
      left.scrollTop=77;
      summaryScroll().scrollTop=133;
      const oldSend=q<HTMLButtonElement>("[data-chat-owner=\"base:variant:hoshino\"] [data-send]");
      // A ready story may restrict switching: finish/clear the setup story while testing the UI owner boundary.
      game.storyService.resetPlayback();ui.refreshChatPanel();
      second.click();
      expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe("base:variant:shiroko");
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe("base:variant:shiroko");
      expect(q('[data-chat-owner]').dataset.chatOwner).toBe("base:variant:shiroko");
      expect(q("[data-select-variant=\"base:variant:hoshino\"]")).toBe(first);
      expect(oldSend.isConnected).toBe(false);
      expect(contactScroll()).toBe(left);
      expect(first.querySelector('.next-contact-avatar')).toBe(firstAvatar);
      expect(q("[data-select-variant=\"base:variant:shiroko\"]")).toBe(second);
      expect(summaryScroll().scrollTop).toBe(0);
      expect(contactScroll().scrollTop).toBe(77);
      summaryScroll().scrollTop=249;
      game.storyService.resetPlayback();ui.refreshChatPanel();
      first.click();
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe("base:variant:hoshino");
      expect(summaryScroll().scrollTop).toBe(133);
      expect(contactScroll().scrollTop).toBe(77);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      second.click();
      expect(q('[data-next-contact-summary]').dataset.nextContactSummary).toBe("base:variant:shiroko");
      expect(summaryScroll().scrollTop).toBe(249);
      expect(contactScroll().scrollTop).toBe(77);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      click('[data-next-character-inspect][data-next-wave-navigation]');
      expect(ui.gamePageRenderer).toBe('next');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'character',variantId:"base:variant:shiroko"});
      expect(q('[data-next-training-page]').querySelectorAll('.training-layout>.next-area-column')).toHaveLength(3);
      expect(q('.training-equipment .training-equipment-art')).toBeTruthy();
      expect(q('.training-layout').dataset.nextVisualOwnerId).toBe("base:variant:shiroko");
      expect(q('.training-student .next-contact-profile-caption').textContent).toBe('角色成长');
      expect(q('.training-name.next-contact-profile-heading strong').textContent).toBeTruthy();
      expect(q('.training-student .next-contact-affection')).toBeTruthy();
      expect(q('[data-training-profile]').querySelectorAll('.training-growth-row .next-area-small')).toHaveLength(3);
      expect(q('.training-layout').querySelectorAll('.training-column > .overlay-scrollbar > .training-scroll:not(.training-history)')).toHaveLength(3);
      expect(q('[data-training-gear] .training-colors')).toBeTruthy();
      expect(q('[data-training-profile]').querySelector('.character-history-detail,.equipment-slots')).toBeNull();
      const shelf=q('[data-training-cards]');
      click('[data-training-history-toggle]');
      expect(q('[data-training-history-toggle]').getAttribute('aria-pressed')).toBe('true');
      expect(q('.training-layout').querySelectorAll('.training-history')).toHaveLength(3);
      click('[data-training-history-toggle]');
      expect(q('[data-training-history-toggle]').getAttribute('aria-pressed')).toBe('false');
      expect(q('[data-training-cards]')).toBe(shelf);
      expect(q('.training-column-head .training-size-choices')).toBeTruthy();
      click('[data-character-story][data-next-wave-navigation]');
      expect(ui.gamePageRenderer).toBe('next');expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe("base:variant:shiroko");
      expect(summaryScroll().scrollTop).toBe(249);
      expect(contactScroll().scrollTop).toBe(77);
      click('[data-next-area-back="contacts"]');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:main});expect(ui.panelState.nextAreaSpotId).toBe(printer);expect(ui.panelState.rightTab).toBe('enh');
      expect(activate).toHaveBeenLastCalledWith(null,undefined);
      expect(q('[data-next-area-back]').getAttribute('aria-label')).toBe('回聊天');
      click('[data-next-area-back="overview"]');
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'game'});expect(root.querySelectorAll('[data-send]')).toHaveLength(1);
    }finally{clean();}
  });
  it('only offers the debug atlas at the area root and preserves the current Init',()=>{
    const {game,ui,root,q,click,clean}=setup();
    try{
      game.mutations.acquireCharacter("base:variant:hoshino",'gacha');game.storyService.resetPlayback();ui.render();
      click('[data-workspace-navigation="contacts"]');
      click("[data-select-variant=\"base:variant:hoshino\"]");
      game.storyService.resetPlayback();ui.refreshChatPanel();
      const owner=game.state.worldProgressId,area=game.state.currentAreaId,init=game.state.activeInit;
      const exit=q<HTMLButtonElement>('[data-topbar-action="world-lines"]');
      expect(exit.hidden).toBe(true);
      exit.click();
      expect(root.querySelector('[data-next-selector-page]')).toBeNull();
      expect(q('[data-next-contact-thread]').dataset.nextContactThread).toBe("base:variant:hoshino");
      click('[data-next-area-back="contacts"]');
      expect(exit.hidden).toBe(false);
      expect(exit.disabled).toBe(false);
      exit.click();
      expect(root.querySelector('[data-next-selector-page]')).not.toBeNull();
      click('[data-init="'+init+'"]:not([data-init-confirm])');
      expect(ui.selectorPage.previewedInitId).toBe(init);
      click('[data-selector-level-back]');
      click('[data-selector-level-back]');
      expect(root.querySelector('[data-next-selector-page]')).toBeNull();
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'game'});
      expect(game.state.worldProgressId).toBe(owner);
      expect(game.state.currentAreaId).toBe(area);expect(game.state.activeInit).toBe(init);
    }finally{clean();}
  });
  it('keeps replay in Next while rejecting hidden or stale variants',()=>{
    const {game,ui,root,q,click,clean}=setup();
    try{
      click('[data-workspace-navigation="contacts"]');
      expect(root.querySelector('[data-select-variant]')).toBeNull();
      game.mutations.acquireCharacter("base:variant:hoshino",'gacha');ui.render();
      const row=q<HTMLButtonElement>("[data-select-variant=\"base:variant:hoshino\"]");
      const state=ui.panelState;
      const route={kind:'contacts' as const};
      expect(selectGamePage(route,gamePageRenderers,state).renderer).toBe('next');
      const channel={entryId:'test',owner:"base:variant:hoshino",replayId:'test-channel',isReplay:false,entries:[],chatTexts:[]};
      expect(selectGamePage(route,gamePageRenderers,{...state,storyReplay:channel}).renderer).toBe('next');
      const workspace=state.workspace!;
      if(workspace.type!=='contacts')throw Error('wrong workspace');
      const selected={...state,workspace:{...workspace,selectedVariantId:"base:variant:hoshino",conversationVariantId:"base:variant:hoshino"}};
      expect(selectGamePage(route,gamePageRenderers,{...selected,storyReplay:channel}).renderer).toBe('next');
      expect(selectGamePage(route,gamePageRenderers,{...selected,storyReplay:{...channel,isReplay:true}}).renderer).toBe('next');
      state.storyGate={storyId:'pending',owner:null,mode:'replay'};
      ui.refreshPanels(['left','right']);
      expect(q<HTMLButtonElement>("[data-select-variant=\"base:variant:hoshino\"]").disabled).toBe(true);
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
      game.mutations.acquireCharacter("base:variant:hoshino",'gacha');
      click('[data-workspace-navigation="contacts"]');
      const original=q<HTMLButtonElement>("[data-select-variant=\"base:variant:hoshino\"]");
      const group=original.parentElement;
      const avatar=original.querySelector('.next-contact-avatar');
      const roster=q('[data-next-contacts-roster]');
      const select=vi.spyOn(ui.contactsPage,'select');
      game.mutations.acquireCharacter("base:variant:shiroko",'gacha');
      ui.render();
      const added=q<HTMLButtonElement>("[data-select-variant=\"base:variant:shiroko\"]");
      expect(added.parentElement).toBe(group);
      expect(group!.firstElementChild).toBe(added); // rarity order naturally moved the original row
      expect(q('[data-next-contacts-roster]')).toBe(roster);
      expect(q("[data-select-variant=\"base:variant:hoshino\"]")).toBe(original);
      expect(original.querySelector('.next-contact-avatar')).toBe(avatar);
      added.click();
      console.info('incremental contact baseline: selected actions',select.mock.calls.length,'owner',ui.panelState.conversationVariantId);
      expect(select.mock.calls).toEqual([["base:variant:shiroko"]]);
      expect(ui.panelState.conversationVariantId).toBe("base:variant:shiroko");
      game.storyService.resetPlayback();ui.refreshChatPanel();
      original.querySelector<HTMLElement>('.next-contact-avatar')!.click();
      expect(select.mock.calls).toEqual([["base:variant:shiroko"],["base:variant:hoshino"]]);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      added.querySelector<HTMLElement>('.next-contact-name')!.click();
      expect(select.mock.calls).toEqual([["base:variant:shiroko"],["base:variant:hoshino"],["base:variant:shiroko"]]);
      const listener=vi.spyOn(added,'addEventListener');
      bindContactsActions(ui.contactsPage.actions(),group!);bindContactsActions(ui.contactsPage.actions(),added);
      expect(listener.mock.calls.filter(call=>call[0]==='click')).toHaveLength(0);
      added.click();expect(select).toHaveBeenCalledTimes(3);
      game.storyService.resetPlayback();ui.refreshChatPanel();
      original.disabled=true;original.querySelector<HTMLElement>('.next-contact-name')!.click();
      original.disabled=false;original.setAttribute('aria-disabled','true');original.click();
      expect(select).toHaveBeenCalledTimes(3);original.removeAttribute('aria-disabled');
      game.mutations.acquireCharacter("base:variant:yuuka",'gacha');ui.render();
      const other=q<HTMLButtonElement>("[data-select-variant=\"base:variant:yuuka\"]");
      expect(other.parentElement).not.toBe(group);other.click();expect(select).toHaveBeenLastCalledWith("base:variant:yuuka");
      game.storyService.resetPlayback();ui.refreshChatPanel();
      const reads=game.rosterSystem.contactGroups.bind(game.rosterSystem);
      const groups=vi.spyOn(game.rosterSystem,'contactGroups').mockImplementation(state=>reads(state).map(g=>({...g,entries:g.entries.filter(row=>row.variant.id!=="base:variant:shiroko")})));
      ui.render();expect(added.isConnected).toBe(false);
      const before=select.mock.calls.length;added.click();expect(select).toHaveBeenCalledTimes(before);
      groups.mockRestore();ui.render();const rebuilt=q<HTMLButtonElement>("[data-select-variant=\"base:variant:shiroko\"]");
      expect(rebuilt).not.toBe(added);rebuilt.click();expect(select).toHaveBeenCalledTimes(before+1);
      expect(select).toHaveBeenLastCalledWith("base:variant:shiroko");
      game.storyService.resetPlayback();ui.refreshChatPanel();
      ui.panelState.storyGate={storyId:'pending',owner:null,mode:'replay'};
      ui.refreshPanels(['left','right']);
      const gated=q<HTMLButtonElement>("[data-select-variant=\"base:variant:hoshino\"]");
      expect(gated.disabled).toBe(true);
      gated.querySelector<HTMLElement>('.next-contact-name')!.click();
      expect(select).toHaveBeenCalledTimes(before+1);
    }finally{clean();}
  });
});
