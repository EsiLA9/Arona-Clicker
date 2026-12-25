import { describe, expect, it } from 'vitest';
import { createPanelState, resetPanelSessionState } from '../../../src/ui/workspace/panel-state';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import { createInventoryWorkspaceState } from '../../../src/ui/utilities/inventory-view';
import { selectGamePage, isNextPlayPage } from '../../../src/ui/workspace/game-page-policy';
import type { NextGamePage } from '../../../src/ui/workspace/game-page-contracts';

describe('DOM-independent player panel composition', () => {
  it('starts with an isolated default navigation/chat state', () => {
    const first = createPanelState(), second = createPanelState();
    first.storyNavPath.push('main');
    first.chatEntries.push({id:1, timestamp:0, kind:'system', text:'old'});
    first.studentChats.variant = [];
    expect(second.storyNavPath).toEqual([]);
    expect(second.chatEntries).toEqual([]);
    expect(second.studentChats).toEqual({});
    expect(resolveAppRoute(second)).toEqual({kind:'game'});
    expect([second.leftTab,second.centerTab,second.rightTab]).toEqual(['area','chat','spot']);
  });
  it('resets transient work, replay and gate state in place while retaining owner callbacks and resetting the instance route', () => {
    const state = createPanelState();
    state.getUnread = () => 3;
    state.service = 'saves';
    state.workspaceNavigation = { current:{kind:'service',page:'saves'} };
    state.nextAreaSpotId = 'old-spot';
    state.inventoryWorkspace = createInventoryWorkspaceState();
    state.conversationVariantId = 'old-variant';
    state.selectedVariantId = 'old-variant';
    state.studentChats['old-variant'] = [{id:1,timestamp:0,kind:'system',text:'old'}];
    state.storyReplay = {entryId:'old-entry',owner:null,entries:[],chatTexts:[]};
    state.storyGate = {storyId:'old-story',owner:null,mode:'active'};
    state.sendGate = 'typing';
    state.openingBanner = {title:'old',startedAt:0};
    const unread = state.getUnread;
    resetPanelSessionState(state);
    expect(state.getUnread).toBe(unread);
    expect(state.service).toBe('game');
    expect(state.workspaceNavigation).toEqual({current:{kind:'game'}});
    expect([state.leftTab,state.centerTab,state.rightTab]).toEqual(['area','chat','spot']);
    expect([state.selectedVariantId,state.conversationVariantId]).toEqual([null,null]);
    expect([state.inventoryWorkspace,state.nextAreaSpotId,state.storyReplay]).toEqual([undefined,undefined,undefined]);
    expect([state.storyGate,state.sendGate,state.openingBanner]).toEqual([null,null,null]);
    expect(state.studentChats).toEqual({});
    // The host then navigates to game only after accepted save recovery.
    state.service = 'game';
    expect(resolveAppRoute(state)).toEqual({kind:'game'});
  });
  it('uses supplied implementations, supports checks and stable Play capability without loading concrete pages', () => {
    const state = createPanelState();
    const play:NextGamePage = { render:()=>'',playPage:true,supports:s=>s.centerTab==='chat' };
    const other:NextGamePage = { render:()=>'' };
    const registry = { game:play, area:play, 'service:records':other };
    const route = {kind:'game'} as const;
    expect(isNextPlayPage(selectGamePage('next',route,registry,state))).toBe(true);
    expect(selectGamePage('legacy',route,registry,state).renderer).toBe('legacy');
    state.centerTab = 'log';
    expect(selectGamePage('next',route,registry,state)).toEqual({renderer:'legacy',preference:'next',route});
    const missing = {kind:'service',page:'saves'} as const;
    expect(selectGamePage('next',missing,registry,state)).toEqual({renderer:'legacy',preference:'next',route:missing});
    expect(isNextPlayPage(selectGamePage('next',{kind:'service',page:'records'},registry,state))).toBe(false);
  });
});
