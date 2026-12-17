import { expect, it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import { cond } from '../../../src/engine/types';

const INIT = 'watch:init:office';
const AREA = 'watch:area:entry';
const SPOT = 'watch:spot:producer';
const MONEY = 'watch:resource:money';
const PRIZE = 'watch:resource:prize';
const ID = 'watch:milestone:paper-arrived';
const LISTENER = 'watch:milestone-listener:make-envelope';
const FLAG = 'watch:flag:reward-flow';

it('a required Milestone then fault rolls back the prize, completed fact and exact watch ticket, then the unchanged retry settles once', () => {
  const pack: Datapack = {
    modName: 'watch', name: 'watch rollback', version: '1',
    inits: [{id:INIT, name:'Office', description:'', defaultAreas:[AREA]}],
    areas: [{id:AREA, initId:INIT, name:'Entry', description:'', defaultSpots:[SPOT]}],
    spots: [{id:SPOT, areaId:AREA, name:'Producer', description:'', purchaseOptions:[], tags:[],
      functionalities:[{id:'production',kind:'flow',resource:MONEY,amount:10}]}],
    resourceDefinitions:[{resourceId:MONEY,label:'Money',showWhen:'always'},{resourceId:PRIZE,label:'Prize',showWhen:'always'}],
    enhancements:[], activeStories:[], passiveStories:[], items:[], stories:[], funcletDefs:[], characters:[],
    milestones:[{id:ID,condition:cond('resource',MONEY,'>=',10)}],
    milestoneListeners:[{id:LISTENER,milestoneId:ID,areaId:AREA,then:[
      {op:'addResource',target:PRIZE,value:1},{op:'setFlag',target:FLAG,value:'finishing'},
    ]}],
  };
  const game = new GameInstance();
  try {
    game.init([pack], {enterDefaultInit:false});
    expect(game.inits.startNewGame(INIT)).toBe(true);
    expect(game.state.visitedAreas).toContain(AREA);
    const name = `milestone-runtime:${ID}:0`;
    const ticket = game.triggerSystem.ticketOf(name);
    expect(ticket).toBeDefined();
    let reached = false;
    const unhook = game.eventBus.on('flagChanged', event => {
      if (event.flag !== FLAG) return;
      reached = game.mutations.stateForRules().resources[PRIZE] === 1
        && game.mutations.stateForRules().milestoneProgress?.completed.includes(ID) === true;
      throw new Error('then writes cannot be partially kept');
    });
    expect(game.tick()).toMatchObject({status:'rejected',category:'rule-fault',
      diagnostic:{message:'then writes cannot be partially kept'}});
    expect(reached).toBe(true);
    expect(game.state.totalFrames).toBe(0);
    expect(game.inits.getResourceAmount(MONEY)).toBe(0);
    expect(game.inits.getResourceAmount(PRIZE)).toBe(0);
    expect(game.state.milestoneProgress?.completed ?? []).not.toContain(ID);
    expect(game.triggerSystem.ticketOf(name)).toEqual(ticket);

    unhook();
    expect(game.tick().status).toBe('committed');
    expect(game.state.milestoneProgress?.completed).toContain(ID);
    expect(game.triggerSystem.ticketOf(name)).toBeUndefined();
    expect(game.inits.getResourceAmount(PRIZE)).toBe(1);
    expect(game.tick().status).toBe('committed');
    expect(game.inits.getResourceAmount(PRIZE)).toBe(1);
  } finally { game.dispose(); }
});
