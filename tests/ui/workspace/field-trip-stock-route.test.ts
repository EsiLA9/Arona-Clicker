// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {gameplayBMapDatapack,GAMEPLAY_B_MAP_SPOT_ID} from '../../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import {RUINS_TRIP_ID} from '../../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import {UIController} from '../../../src/ui/controller/controller';
import {resolveAppRoute} from '../../../src/ui/workspace/app-route';
import '../../../src/ui/runtime/service-definitions';

/**
 * Stock user path after the welcome dialogue, without a modified map,
 * injected roster, virtual coordinates, old quick-console or custom rules.
 * Happy DOM only: this proves dispatch/state/identity, not screen geometry.
 */
it('free Base recruitment and the actual terminal supply a real three-student Next trip through the ordinary player controls',async()=>{
  const game=new GameInstance();
  const root=document.body.appendChild(document.createElement('div'));
  let ui:UIController|undefined;
  try{
    game.init([structuredClone(defaultDatapack),structuredClone(gameplayBMapDatapack)],{enterDefaultInit:false});
    expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
    // This test begins at the end of the unrelated opening story.
    game.storyService.resetPlayback();
    ui=new UIController(game,root);ui.mount();ui.commands.stop();ui.render();
    const q=(selector:string)=>{
      const node=root.querySelector<HTMLElement>(selector);
      expect(node,selector).not.toBeNull();
      return node!;
    };
    const click=(selector:string)=>q(selector).click();
    const recruit='base:spot:abydos_student_recruitment';
    expect(game.state.roster?.["base:variant:hoshino"]).toBeUndefined();
    expect(game.state.roster?.["base:variant:serika"]).toBeUndefined();
    expect(game.state.roster?.["base:variant:shiroko"]).toBeUndefined();
    click('[data-next-spot-focus="'+recruit+'"]');
    click('[data-upgrade="'+recruit+'"]');
    expect(Object.keys(game.state.roster??{})).toEqual(expect.arrayContaining(["base:variant:hoshino","base:variant:serika","base:variant:shiroko"]));
    expect(game.mapRun.getFieldTrip()).toBeNull();
    click('[data-next-spot-focus="'+GAMEPLAY_B_MAP_SPOT_ID+'"]');
    click('[data-upgrade="'+GAMEPLAY_B_MAP_SPOT_ID+'"]');
    expect(game.state.spotLevels[GAMEPLAY_B_MAP_SPOT_ID]).toBeGreaterThan(0);
    const mapButton='[data-map-entry-open="'+RUINS_TRIP_ID+'"]';
    for(let attempt=0;attempt<30&&!root.querySelector(mapButton);attempt++)await new Promise(resolve=>setTimeout(resolve,20));
    if(!root.querySelector(mapButton))throw Error(JSON.stringify({
      route:resolveAppRoute(ui.panelState),source:ui.panelState.nextAreaSpotId,
      blocked:game.storyService.isBlockingInteraction(),spot:game.registry.spots.get(GAMEPLAY_B_MAP_SPOT_ID),
      text:root.innerText.slice(-1600)
    }));
    click(mapButton);
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map-entry',mapId:RUINS_TRIP_ID});
    expect(game.mapRun.getFieldTrip()).toBeNull();
    expect(root.querySelectorAll('[data-trip-seat-list] [data-trip-select][aria-pressed="true"]')).toHaveLength(3);
    const roster=q('[data-trip-seat-list]'),summary=q('[data-trip-selected-list]');
    expect(q('.trip-mission-cover [data-pic-id]').getAttribute('data-pic-id')).toBe('base:trip-art(pic):notebook');
    expect(q('[data-field-trip-entry]').querySelectorAll('.trip-briefing-layout > .next-area-column')).toHaveLength(3);
    const membership=(id:string)=>q('[data-trip-row-toggle="'+id+'"]').closest<HTMLElement>('[data-trip-row]')!.dataset.tripRow;
    expect(membership('hoshino')).toBe('front');
    expect(membership('serika')).toBe('back');
    click('[data-trip-row-toggle="serika"]');
    expect(membership('serika')).toBe('front');expect(game.mapRun.getFieldTrip()).toBeNull();
    expect(q('[data-trip-selected-list]')).toBe(summary);
    const first=roster.querySelector<HTMLButtonElement>('[data-trip-select]')!;
    first.click();expect(q('[data-trip-selected-count]').textContent).toBe('2/3');
    expect(q('[data-trip-seat-list]')).toBe(roster);
    first.click();expect(q('[data-trip-selected-count]').textContent).toBe('3/3');
    click('[data-trip-start]');
    const run=game.mapRun.getFieldTrip()!;
    expect(run.party.map(seat=>seat.characterId)).toEqual(expect.arrayContaining(['hoshino','serika','shiroko']));
    expect(run.party).toHaveLength(3);
    expect(run.party.find(m=>m.characterId==='serika')?.row).toBe('front');
    expect(q('[data-trip-actor="party:serika"] .trip-row-tag').textContent).toBe('前排');
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map',runId:run.runId});
    expect(q('[data-field-trip-page]').querySelectorAll('.trip-layout>.next-area-column')).toHaveLength(3);
    expect(root.querySelectorAll('[data-trip-click]')).toHaveLength(1);
    expect(run.actors.find(actor=>actor.specId==='gate')?.hp).toBe(10);
    expect(run.actors.find(actor=>actor.specId==='crate')?.hp).toBe(6);
    // No fake time or simulated battle is used by the UI; skip merely finishes the presentation.
    vi.spyOn(window,'matchMedia').mockReturnValue({matches:true} as MediaQueryList);
    const flow=q('[data-trip-flow]');
    const speaker=run.party.find(x=>x.name===run.flow[0].speaker)!;
    expect(q('[data-flow-entry-key]').dataset.storySpeakerVariant).toBe(speaker.variantId);
    if(speaker.portrait)expect(q('[data-flow-entry-key] .chat-avatar img').getAttribute('src')).toBe(speaker.portrait);
    expect(q('.trip-tags').textContent).toContain('探索');
    expect(q('.trip-scene').textContent).toContain('打开铁门');
    expect(q('[data-trip-card] .trip-card-art svg')).toBeTruthy();
    expect(q('[data-trip-card] [data-trip-art-type]').dataset.tripArtType).toBe('default');
    expect(q('[data-trip-card] .trip-card-center [data-pic-id]').getAttribute('data-pic-id')).toMatch(/^base:trip-art\(pic\):/);
    expect(q('[data-pic-id="base:trip-item(pic):0"]')).toBeTruthy();
    // Actual route hand uses the same rank/fusion and context band as the owned
    // training cards. Intent and waiting slots never invent a student grade.
    const rankCard=run.hand.find(c=>c.kind==='normal')!;
    const cardNode=[...root.querySelectorAll<HTMLElement>('[data-trip-card]')].find(node=>node.dataset.tripCard===rankCard.id)!;
    const face=cardNode.querySelector<HTMLElement>('.trip-card-face')!;
    expect(face.dataset.grade).toBe('B');
    expect([...face.querySelectorAll<HTMLElement>('.training-fusion [data-weight]')].reduce((n,node)=>n+Number(node.dataset.weight),0)).toBe(100);
    expect(face.querySelector('.trip-card-heading .training-affinity [data-stat]')).toBeTruthy();
    expect(face.querySelector('.trip-card-info .trip-card-target')?.textContent).toBeTruthy();
    expect(face.querySelector('.trip-card-info .trip-card-family,.trip-card-info .trip-card-extra')).toBeNull();
    expect(face.querySelector('.trip-card-info .trip-card-live-target')?.textContent).toBe(run.actors.find(actor=>actor.id===rankCard.targetId)?.name);
    cardNode.click();
    expect(cardNode.parentElement?.dataset.expanded).toBe('true');
    expect(cardNode.querySelector('.trip-card-face')).toBe(face);
    expect(face.querySelector('.trip-card-detail')?.textContent).toBe(rankCard.description);
    expect(game.mapRun.getFieldTrip()).toEqual(run);
    cardNode.click();
    expect(q('[data-trip-items]').hidden).toBe(true);
    click('[data-trip-items-toggle]');expect(q('[data-trip-items]').hidden).toBe(false);
    expect(q('[data-trip-items-toggle]').getAttribute('aria-expanded')).toBe('true');
    click('[data-trip-items-close]');expect(q('[data-trip-items]').hidden).toBe(true);
    expect(game.mapRun.getFieldTrip()).toEqual(run);
    click('[data-trip-click]');
    expect(game.mapRun.getFieldTrip()?.step).toBe(run.step+1);
    expect(q('[data-trip-flow]')).toBe(flow);
  }finally{ui?.destroy();game.dispose();root.remove();localStorage.clear();vi.restoreAllMocks();}
});

it('ordinary selection → assigned ranks → run → recoverable fork; only the chosen exit is committed',async()=>{
  const game=new GameInstance(),root=document.body.appendChild(document.createElement('div'));
  let ui:UIController|undefined;
  const mountGame=(instance:GameInstance)=>{
    instance.init([structuredClone(defaultDatapack),structuredClone(gameplayBMapDatapack)],{enterDefaultInit:false});
    expect(instance.inits.startNewGame('base:init:schale_office')).toBe(true);instance.storyService.resetPlayback();
  };
  const q=(sel:string)=>{const n=root.querySelector<HTMLElement>(sel);expect(n,sel).not.toBeNull();return n!;};
  const button=(sel:string)=>q(sel).click();
  try{
    mountGame(game);ui=new UIController(game,root);ui.mount();ui.commands.stop();ui.render();
    const recruit='base:spot:abydos_student_recruitment';
    button('[data-next-spot-focus="'+recruit+'"]');button('[data-upgrade="'+recruit+'"]');
    button('[data-next-spot-focus="'+GAMEPLAY_B_MAP_SPOT_ID+'"]');button('[data-upgrade="'+GAMEPLAY_B_MAP_SPOT_ID+'"]');
    const entry='[data-map-entry-open="'+RUINS_TRIP_ID+'"]';
    for(let i=0;i<30&&!root.querySelector(entry);i++)await new Promise(r=>setTimeout(r,20));
    button(entry);
    button('[data-trip-row-toggle="serika"]');
    // Optional, local-only evidence: actual markup at each milestone (not screenshots).
    const snapshot=async(name:string)=>{
      if(!process.env.AC_TRIP_SNAPSHOTS)return;
      const {mkdir,writeFile}=await import('node:fs/promises'),{join}=await import('node:path');
      const dir=process.env.AC_TRIP_SNAPSHOTS;await mkdir(dir,{recursive:true});
      await writeFile(join(dir,name+'.html'),root.outerHTML);
    };
    await snapshot('01-formation');
    button('[data-trip-start]');await snapshot('02-en-route');
    vi.spyOn(window,'matchMedia').mockReturnValue({matches:true} as MediaQueryList);
    const run=()=>game.mapRun.getFieldTrip()!,cmd=ui.commands;
    const prior=run(),flow=q('[data-trip-flow]'),partySide=q('[data-trip-party]');
    const member=prior.party.find(p=>p.characterId==='serika')!;
    button('[data-trip-move="serika"]');
    const moved=run();
    expect(moved.party.find(p=>p.characterId==='serika')?.row).not.toBe(member.row);
    expect(moved.actors).toEqual(prior.actors);expect(moved.rngCursor).toBe(prior.rngCursor);expect(moved.step).toBe(prior.step);
    expect(q('[data-trip-flow]')).toBe(flow);expect(q('[data-trip-party]')).toBe(partySide);
    expect(cmd.moveFieldTripSeat(prior.runId,prior.revision,'serika',member.row).status).toBe('rejected');
    expect(run()).toEqual(moved);
    await snapshot('02a-shifted');
    const ranks=run().party.map(p=>[p.characterId,p.row]);
    // Choose legal cards on the stock map through the normal command surface. Render and Click remain real.
    for(let i=0;i<35&&(run().sceneId!=='rest'||run().phase!=='continue');i++){
      const r=run();expect(r.status).toBe('inProgress');
      if(r.phase==='ready'&&(r.sceneId==='entrance'||r.sceneId==='guard')){
        const goal=r.sceneId==='entrance'?r.actors.find(a=>a.specId==='gate'):r.actors.find(a=>a.side==='opponent'&&!a.retired);
        for(const original of r.hand.filter(c=>c.kind==='normal')){
          let c=run().hand.find(x=>x.id===original.id)!;
          if(c.actionId!=='strike'&&c.replacements.some(x=>x.actionId==='strike')){
            expect(cmd.swapFieldTrip(r.runId,run().revision,c.id,'strike').status).toBe('committed');
            c=run().hand.find(x=>x.id===c.id)!;
          }
          if(goal&&c.retarget&&c.targets.includes(goal.id)&&c.targetId!==goal.id)
            expect(cmd.aimFieldTrip(r.runId,run().revision,c.id,goal.id).status).toBe('committed');
        }
      }
      ui.render();button('[data-trip-click]');
    }
    const fork=run();expect([fork.sceneId,fork.phase]).toEqual(['rest','continue']);
    expect(q('[data-trip-click]').textContent).toContain('选择下一步');
    const feed=q('[data-trip-flow]');expect(cmd.moveFieldTripSeat(fork.runId,fork.revision,'serika','front').status).toBe('rejected');button('[data-trip-click]');
    expect([...root.querySelectorAll<HTMLElement>('[data-trip-exit]')].map(n=>n.dataset.tripExit)).toEqual(['terminal','student']);
    await snapshot('03-choose-route');expect(run()).toEqual(fork);
    button('[data-trip-swap-cancel]');expect(run()).toEqual(fork);
    const pending=game.save();
    const cold=new GameInstance();
    try{
      mountGame(cold);cold.load(pending,{strictResume:true});expect(cold.mapRun.getFieldTrip()).toEqual(fork);
      expect(cold.advanceFieldTrip(fork.runId,fork.revision).status).toBe('rejected');
      expect(cold.advanceFieldTrip(fork.runId,fork.revision,'evacuation').status).toBe('rejected');
      expect(cold.mapRun.getFieldTrip()).toEqual(fork);
      expect(cold.advanceFieldTrip(fork.runId,fork.revision,'terminal').status).toBe('committed');
      expect(cold.mapRun.getFieldTrip()!.sceneId).toBe('terminal');
      expect(cold.advanceFieldTrip(fork.runId,fork.revision,'student').status).toBe('rejected');
      expect(cold.advanceFieldTrip(fork.runId,fork.revision,'terminal')).toMatchObject({replayed:true});
    }finally{cold.dispose();}
    button('[data-trip-click]');button('[data-trip-exit="student"]');
    const entered=run();expect(entered.sceneId).toBe('student');expect(entered.revision).toBe(fork.revision+1);
    expect(entered.actors.find(a=>a.specId==='stranger')?.hp).toBe(10); // no terminal interview evidence
    expect(entered.outcomes.some(o=>o.sceneId==='terminal')).toBe(false);
    expect(entered.party.map(p=>[p.characterId,p.row])).toEqual(ranks);expect(q('[data-trip-flow]')).toBe(feed);
    expect(entered.items).toEqual(fork.items);
    expect(entered.skin).toBe('debate');
    expect(q('[data-trip-party]').textContent).toContain('可信度');
    expect(q('[data-trip-party]').textContent).toContain('主辩');
    expect(q('[data-trip-party]').textContent).toContain('辅辩');
    expect(q('[data-trip-objective]').textContent).toContain('校园辩论');
    await snapshot('04-side-passage');
    button('[data-trip-return]');expect(root.querySelector('[data-trip-row-toggle]')).toBeNull();await snapshot('05-resume');
    button('[data-trip-resume]');expect(run()).toEqual(entered);
    const after=new GameInstance();
    try{
      mountGame(after);after.load(game.save(),{strictResume:true});expect(after.mapRun.getFieldTrip()).toEqual(entered);
      expect(after.advanceFieldTrip(fork.runId,fork.revision,'student')).toMatchObject({status:'committed',replayed:true});
      expect(after.advanceFieldTrip(fork.runId,fork.revision,'terminal').status).toBe('rejected');
      expect(after.mapRun.getFieldTrip()).toEqual(entered);
    }finally{after.dispose();}
    const debateRun=run(),card=debateRun.hand.find(c=>c.ownerId.startsWith('party:')&&(c.actionId==='ask'||c.replacements.some(x=>x.actionId==='ask')))!;
    if(card.actionId!=='ask')expect(cmd.swapFieldTrip(debateRun.runId,debateRun.revision,card.id,'ask').status).toBe('committed');
    ui.render();expect(q('[data-trip-party]').textContent).toContain('请求澄清');
    await snapshot('06-debate-ready');
    button('[data-trip-click]');
    expect(run().lastRound?.steps.some(step=>step.name==='请求澄清'&&step.text.includes('请求澄清'))).toBe(true);
    expect(q('[data-trip-flow]').textContent).toContain('请求澄清');
    await snapshot('07-debate-receipt');
  }finally{ui?.destroy();game.dispose();root.remove();localStorage.clear();vi.restoreAllMocks();}
});
