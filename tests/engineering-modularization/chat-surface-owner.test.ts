// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {ChatSurfaceCoordinator} from '../../src/ui/presentation/chat-surface-coordinator';
import {ChatStream} from '../../src/ui/presentation/chat-stream';
import {ScrollManager} from '../../src/ui/interaction/scroll';
import {createPanelState} from '../../src/ui/workspace/panel-state';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';

it('owns delayed reward timing by conversation, flushes before next Story, and disposes its timer',()=>{
  vi.useFakeTimers();
  const game=new GameInstance();
  game.init([defaultDatapack]);
  const state=createPanelState(),chat=new ChatStream(),scroll=new ScrollManager(),refresh=vi.fn();
  let playing=true;
  const coordinator=new ChatSurfaceCoordinator({root:document.createElement('main'),state:()=>state,story:game.storyService,
    hasStory:owner=>owner==='student'&&playing,chat,scroll,scheduleRefresh:refresh,destroyed:()=>false,
    context:()=>{throw Error('no render expected');},mountedChatRoots:()=>[],nextChatRoots:()=>[],mapEntryGate:()=>{},
    dismissBeforeMutation:()=>{},bindStory:()=>{},applyTheme:()=>{},setPresentation:(gate,banner)=>{state.sendGate=gate;state.openingBanner=banner;}});
  try{
    coordinator.rewards.push({owner:'student',text:'student-reward'},{owner:null,text:'global-reward'});
    coordinator.scheduleRewards();coordinator.scheduleRewards();
    vi.advanceTimersByTime(800);
    expect(state.chatEntries.map(x=>x.text)).toEqual(['global-reward']);
    expect(state.studentChats.student??[]).toHaveLength(0);
    expect(coordinator.rewards).toHaveLength(1);expect(refresh).toHaveBeenCalledTimes(1);
    playing=false;coordinator.flushRewards();
    expect(state.studentChats.student.map(x=>x.text)).toEqual(['student-reward']);
    vi.advanceTimersByTime(800);expect(refresh).toHaveBeenCalledTimes(1);
    coordinator.rewards.push({owner:null,text:'cancelled'});coordinator.scheduleRewards();coordinator.dispose();
    vi.advanceTimersByTime(800);expect(state.chatEntries.map(x=>x.text)).toEqual(['global-reward']);
  }finally{coordinator.dispose();game.dispose();vi.useRealTimers();}
});
