// @vitest-environment happy-dom
import {measurePageAction} from '../pipeline-measure';
import {afterEach,expect,it,vi} from 'vitest';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {UIController} from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

const owner="base:variant:shiroko",entry='base:activestory:shiroko_drink',init='base:init:schale_office';
const cleanup:Array<()=>void>=[];
afterEach(()=>{cleanup.splice(0).reverse().forEach(fn=>fn());vi.restoreAllMocks();localStorage.clear();});
function fixture(){
  localStorage.clear();
  const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
  game.inits.startNewGame(init);game.storyService.resetPlayback();game.mutations.acquireCharacter(owner,'story');
  const root=document.body.appendChild(document.createElement('main')),ctrl=new UIController(game,root);
  cleanup.push(()=>{ctrl.destroy();game.dispose();root.remove();});
  ctrl.mount();ctrl.commands.stop();ctrl.render();
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const el=root.querySelector<T>(selector);expect(el,selector).not.toBeNull();return el!;};
  const click=(selector:string)=>q(selector).click();
  click('[data-workspace-navigation="contacts"]');click('[data-select-variant="'+owner+'"]');
  if(!game.story.getPlaybackView(owner).runId)expect(ctrl.commands.triggerAffectionPush(owner).success).toBe(true);
  for(let n=0;n<12;n++){
    const view=game.story.getPlaybackView(owner);if(view.phase==='input')break;
    if(!view.token)throw Error('No current story token: '+view.phase);
    if(view.phase==='typing'||view.phase==='thinking')ctrl.commands.accelerateStoryPresentation(owner,view.token);
    else if(view.phase==='continue')ctrl.commands.continueStory(owner,view.token);
  }
  ctrl.refreshChatPanel();expect(ctrl.gamePageRenderer).toBe('next');
  const card=()=>q('[data-chat-owner="'+owner+'"] [data-story-card-token]');
  const open=()=>{card().click();expect(ctrl.panelState.storyGate?.storyId).toBe(entry);};
  return {game,ctrl,root,q,click,card,open};
}
it('old confirm/cancel from a replaced card gate cannot consume the new gate; real token is consumed once',()=>{
  const {game,ctrl,q,open}=fixture();
  const submit=vi.spyOn(game.story,'submitStoryInput'),cardStart=vi.spyOn(game.story,'startCardStory');
  open();
  const oldConfirm=q('[data-story-gate-confirm]'),oldCancel=q('.story-gate-cancel');
  oldCancel.click();expect(ctrl.panelState.storyGate).toBeNull();expect(submit).not.toHaveBeenCalled();
  open();
  const gate=ctrl.panelState.storyGate;
  oldConfirm.dispatchEvent(new MouseEvent('click',{bubbles:true}));oldCancel.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  expect(ctrl.panelState.storyGate).toBe(gate);expect(submit).not.toHaveBeenCalled();expect(cardStart).not.toHaveBeenCalled();
  const live=q('[data-story-gate-confirm]');
  measurePageAction('story-confirm',ctrl.root,()=>live.click());live.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  ctrl.flushUIUpdates();
  expect(submit).toHaveBeenCalledTimes(1);expect(submit).toHaveBeenCalledWith(owner,gate!.sourceToken,undefined);
  expect(cardStart).not.toHaveBeenCalled();
  expect(ctrl.panelState.storyReplay?.entryId).toBe(entry);
});
it('a detached old token card cannot open a confirmation after switching screen',()=>{
  const {game,ctrl,root,card}=fixture();
  const stale=card(),oldToken=stale.dataset.storyCardToken;
  expect(oldToken).toBeTruthy();
  const commands=vi.spyOn(game.story,'submitStoryInput');
  ctrl.openStoryWorkspace();ctrl.render();expect(stale.isConnected).toBe(false);
  stale.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  expect(ctrl.panelState.storyGate).toBeNull();expect(root.querySelector('[data-story-gate]')).toBeNull();
  expect(commands).not.toHaveBeenCalled();
});
it('a real accepted isolated channel cannot fall through to ordinary input after its DOM channel identity is lost',()=>{
  const {game,ctrl,root,q,open}=fixture();
  open();q('[data-story-gate-confirm]').click();ctrl.flushUIUpdates();ctrl.render();
  const replay=ctrl.panelState.storyReplay;
  expect(replay).toMatchObject({entryId:entry,isReplay:false});expect(replay!.replayId).toBeTruthy();
  for(let n=0;n<12&&!root.querySelector('[data-story-replay-id] [data-send]');n++){const view=game.story.getReplayPlaybackView(replay!.replayId!)!;if(!view.token||view.phase==='input')break;if(view.phase==='typing'||view.phase==='thinking')ctrl.commands.accelerateReplayStoryPresentation(replay!.replayId!,view.token);else if(view.phase==='continue')ctrl.commands.continueReplayStory(replay!.replayId!,view.token);ctrl.flushUIUpdates();ctrl.render();}
  const channel=replay!.replayId!;
  for(let n=0;n<12;n++){
    const view=game.story.getReplayPlaybackView(channel)!;if(view.phase==='input')break;
    if(!view.token)throw Error('No channel token: '+view.phase);
    if(view.phase==='typing'||view.phase==='thinking')ctrl.commands.accelerateReplayStoryPresentation(channel,view.token);
    else if(view.phase==='continue')ctrl.commands.continueReplayStory(channel,view.token);
  }
  ctrl.refreshChatPanel();
  const pane=q('[data-story-replay-id="'+channel+'"]');
  const send=pane.querySelector<HTMLElement>('[data-story-choice-id="coffee"]');
  expect(send).not.toBeNull();
  const old=game.story.getReplayPlaybackView(channel);
  const ordinary=vi.spyOn(game.story,'clickSend'),submit=vi.spyOn(game.story,'submitStoryInput'),cont=vi.spyOn(game.story,'continueStory'),isolated=vi.spyOn(game.story,'submitReplayStoryInput'),isolatedContinue=vi.spyOn(game.story,'continueReplayStory');
  pane.removeAttribute('data-story-replay-id');send!.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  expect(ordinary).not.toHaveBeenCalled();expect(submit).not.toHaveBeenCalled();expect(cont).not.toHaveBeenCalled();
  expect(isolated).not.toHaveBeenCalled();expect(isolatedContinue).not.toHaveBeenCalled();
  expect(game.story.getReplayPlaybackView(replay!.replayId!)).toEqual(old);
  expect(root.contains(pane)).toBe(true);
});

it('real isolated choice advances only once; the other previously rendered option cannot act after consumption',()=>{
  const {game,ctrl,q,open}=fixture();
  open();q('[data-story-gate-confirm]').click();ctrl.flushUIUpdates();ctrl.render();
  const channel=ctrl.panelState.storyReplay!.replayId!;
  for(let n=0;n<12;n++){
    const view=game.story.getReplayPlaybackView(channel)!;if(view.phase==='input')break;
    if(!view.token)throw Error('No channel token: '+view.phase);
    if(view.phase==='typing'||view.phase==='thinking')ctrl.commands.accelerateReplayStoryPresentation(channel,view.token);
    else if(view.phase==='continue')ctrl.commands.continueReplayStory(channel,view.token);
  }
  ctrl.refreshChatPanel();
  const pane='[data-story-replay-id="'+channel+'"]';
  const choose=q(pane+' [data-story-choice-id="coffee"]'),other=q(pane+' [data-story-choice-id="juice"]');
  const submit=vi.spyOn(game.story,'submitReplayStoryInput'),ordinary=vi.spyOn(game.story,'submitStoryInput');
  const token=choose.dataset.storyToken;
  choose.click();choose.dispatchEvent(new MouseEvent('click',{bubbles:true}));other.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  expect(submit).toHaveBeenCalledTimes(1);expect(submit).toHaveBeenCalledWith(channel,token,'coffee');
  expect(ordinary).not.toHaveBeenCalled();
  expect(game.story.getReplayPlaybackView(channel)?.token).not.toBe(token);
});

it('accepts the engine-confirmed successor on a reused channel and refuses the predecessor before any UI write',async()=>{
  const {game,ctrl,q,open}=fixture();
  open();q('[data-story-gate-confirm]').click();ctrl.flushUIUpdates();
  await Promise.resolve();
  const previous=ctrl.panelState.storyReplay!,ch=previous.replayId!,a=previous.runId!,b=a+'-successor';
  const actual=game.story.getReplayPlaybackView(ch)!;
  const original=game.story.getReplayPlaybackView.bind(game.story);
  vi.spyOn(game.story,'getReplayPlaybackView').mockImplementation(id=>id===ch?{...actual,runId:b}:original(id));
  const publish=game.eventBus.publishObservation.bind(game.eventBus);
  const data={owner,runId:b,replayId:ch},context={type:'chara' as const,characterId:owner};
  const channel=game.story.getActiveStoryChannel()!;
  vi.spyOn(game.story,'getActiveStoryChannel').mockReturnValue({...channel,owner,context,runId:b});
  publish({type:'storyTriggered',storyId:previous.entryId,isolated:true,isReplay:false,context,...data});
  expect(ctrl.panelState.storyReplay?.runId).toBe(b);
  ctrl.flushUIUpdates();await Promise.resolve();await Promise.resolve();
  publish({type:'chatTextShown',id:'live',text:'保留新场文字',...data});
  const saved=ctrl.panelState.storyReplay!,saveNav=ctrl.workspaceLocation(),activate=vi.spyOn(game.story,'activateOwner');
  for(const type of ['chatTextClearedAll','chatFlowCleared'] as const)publish({type, ...data,runId:a});
  publish({type:'storyContextMoved',...data,runId:a,owner:null,context:{type:'area',areaId:'base:area:schale_rooftop'}});
  publish({type:'storyRunEnded',...data,runId:a,reason:'completed',isReplay:false});
  publish({type:'storyTriggered',storyId:previous.entryId,isolated:true,context,...data,runId:a});
  expect(ctrl.panelState.storyReplay).toBe(saved);expect(saved.context).toEqual(context);
  expect(ctrl.workspaceLocation()).toEqual(saveNav);expect(saved.chatTexts.some(t=>t.id==='live')).toBe(true);
  await Promise.resolve();expect(activate.mock.calls.filter(args=>args[0]===null&&args[1]===ch)).toHaveLength(0);
  publish({type:'storyContextMoved',...data,owner:null,context:{type:'area',areaId:'base:area:schale_rooftop'}});
  expect(saved.context?.type).toBe('area');publish({type:'chatTextShown',owner:null,id:'ordinary',text:'普通展示'});
  expect(ctrl.panelState.chatTexts.some(t=>t.id==='ordinary')).toBe(true);
  publish({type:'storyRunEnded',...data,owner:null,reason:'completed',isReplay:false});
  expect(saved.chatTexts.some(t=>t.id==='live')).toBe(false);
  expect(ctrl.panelState.storyReplay).toBeUndefined();
  expect(ctrl.panelState.chatTexts.some(t=>t.id==='ordinary')).toBe(true);
});

import {reconcileStoryChatPane} from '../../../src/ui/presentation/chat-surface-coordinator';

it('keeps scroll wrapper and history for a new action owner, but retires all old action nodes',()=>{
 const fixture=(witness:string,token:string)=>{const p=document.createElement('div');p.dataset.chatOwner='';p.dataset.chatInputOwner=witness;p.innerHTML='<div class="chat-stream" data-flow-stream-key="chat:global"><p data-flow-entry-key="history-1">history</p><button data-story-token="'+token+'">choice</button></div><button data-send data-story-token="'+token+'">Click</button>';return p;};
 const current=fixture('run-a','a');document.body.append(current);
 const stream=current.querySelector<HTMLElement>('.chat-stream')!,history=stream.querySelector('p')!,oldChoice=stream.querySelector('button')!,oldSend=current.querySelector('[data-send]')!;
 const wrapper=document.createElement('div');wrapper.className='flow-scroll-region';stream.replaceWith(wrapper);wrapper.append(stream);
 const release=vi.fn();
 try{
  expect(reconcileStoryChatPane(current,fixture('run-a','a'),release)).toBe('unchanged');
  expect(release).not.toHaveBeenCalled();expect(current.querySelector('[data-send]')).toBe(oldSend);
  expect(reconcileStoryChatPane(current,fixture('run-b','b'),release)).toBe('patch');
  expect(current.querySelector('.flow-scroll-region')).toBe(wrapper);
  expect(current.querySelector('.chat-stream')).toBe(stream);expect(stream.querySelector('p')).toBe(history);
  expect(oldChoice.isConnected).toBe(false);expect(oldSend.isConnected).toBe(false);
  expect(current.querySelector('[data-send]')?.getAttribute('data-story-token')).toBe('b');
  expect(release).toHaveBeenCalledTimes(1);
 }finally{current.remove();}
});
