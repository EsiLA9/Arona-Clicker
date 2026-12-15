import { describe, expect, it } from 'vitest';
import { jsonArchiveEntry,writeZipArchive } from '../../src/data-services/archive/archive-writer';
import { checkCurrentFragment,currentContentSchema } from '../../src/data-services/authoring/schema/read';
import { declarationOrder } from '../../src/data-services/datapack/declarations';
import { parsePackWithProject } from '../../src/data-services/datapack/pack-parser';
import { openZipPackSource } from '../../src/data-services/datapack/source';
import { validateOperationDatapackContent } from '../../src/data-services/registry/operation-content-validation';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';

const manifest = {
  modName: 'scene-authoring',
  name: 'PB24 Scene authoring fixture',
  version: '1.0.0',
  author: 'Test',
  dependencies: ['base'],
};

const OPERATION_TABLES = new Set([
  'operationEvents',
  'operationLocations',
  'operationActions',
  'studentOperationProfiles',
  'operationStrategyProfiles',
  'operationCardPools',
]);

function makePack(): Record<string, unknown> {
  const action = (id: string, title: string, actorKinds: string[]) => ({
    id,
    title,
    allowedParticipantKinds: actorKinds,
    requiredCapabilityIds: [],
    reasonIds: [],
    tagIds: [],
    target: { kind: 'none' },
    effects: [{ kind: 'eventTrackDelta', trackId: 'progress', amount: 1 }],
  });
  return {
    modName: manifest.modName,
    name: manifest.name,
    version: manifest.version,
    inits: [{ id: 'base:init:scene-test', name: 'Scene Test', description: '', defaultAreas: [] }],
    areas: [],
    spots: [],
    // The current Registry context supplies the dependency's character identity.
    operationEvents: [{
      id: 'sceneauthoring:event:demo',
      title: 'Authoring Demo',
      description: 'Two scenes with exact M/N, purchase and route references.',
      initId: 'base:init:scene-test',
      resumeVersion: 1,
      locationIds: ['sceneauthoring:location:choose', 'sceneauthoring:location:exit'],
      initialLocationId: 'sceneauthoring:location:choose',
      maxLocationVisits: 3,
      tracks: [{ id: 'progress', initial: 0, min: 0, max: 3 }],
      factIds: ['water-purchased'],
      knownFactIds: [],
      itemIds: ['route-key'],
      cardPoolIds: ['sceneauthoring:pool:demo'],
      heldItemIds: [],
      actors: [{ id: 'student-a', type: 'student', hp: { initial: 5, min: 0, max: 5 } }],
      participants: [{ actorId: 'student-a', kind: 'student', profileId: 'sceneauthoring:studentprofile:demo' }],
      playerRouteState: { playerCost: 10 },
    }],
    operationLocations: [
      {
        id: 'sceneauthoring:location:choose',
        stage: 'scene',
        enabledActionIds: ['sceneauthoring:action:inspect'],
        combinationRules: [],
        scenes: [{
          id: 'choose-and-buy',
          title: 'Choose and buy',
          description: 'Pick one of two actions and optionally purchase supplies.',
          enabledActionIds: ['sceneauthoring:action:inspect'],
          actionMode: 'global',
          sceneActionBatches: 1,
          sceneActions: [
            { id: 'inspect-a', actionId: 'sceneauthoring:action:inspect', scope: 'global', playerCost: 1 },
            { id: 'inspect-b', actionId: 'sceneauthoring:action:assist', scope: 'global', playerCost: 1 },
          ],
          sceneActionChoice: { candidateSceneActionIds: ['inspect-a', 'inspect-b'], chooseExactly: 1 },
          purchaseOffers: [{
            id: 'water-offer',
            actionId: 'sceneauthoring:action:buy-water',
            playerCost: 2,
            purchaseFactId: 'water-purchased',
            title: 'Buy water',
          }],
          completion: { kind: 'track', trackId: 'progress', operator: 'gte', value: 1 },
        }],
        objectives: [{
          id: 'scene-finished',
          description: 'The authored Scene work is complete.',
          kind: 'primary',
          predicate: { kind: 'track', trackId: 'progress', operator: 'gte', value: 1 },
        }],
        routeEdges: [{
          id: 'continue',
          targetLocationId: 'sceneauthoring:location:exit',
          label: 'Continue',
          description: 'Continue to the final scene.',
          requiredHeldItemId: 'route-key',
        }],
      },
      {
        id: 'sceneauthoring:location:exit',
        stage: 'scene',
        enabledActionIds: [],
        combinationRules: [],
        objectives: [{
          id: 'exit-ready',
          description: 'The completed work has reached the exit.',
          kind: 'primary',
          predicate: { kind: 'track', trackId: 'progress', operator: 'gte', value: 1 },
        }],
        routeEdges: [],
      },
    ],
    operationActions: [
      action('sceneauthoring:action:inspect', 'Inspect', ['student']),
      action('sceneauthoring:action:assist', 'Assist', ['student']),
      action('sceneauthoring:action:buy-water', 'Buy water', ['student']),
    ],
    studentOperationProfiles: [{
      id: 'sceneauthoring:studentprofile:demo',
      characterId: 'arona',
      candidateActionIds: ['sceneauthoring:action:inspect'],
      actionPriorityIds: ['sceneauthoring:action:inspect'],
      capabilityIds: [],
      reasonIds: [],
      strategyProfileId: 'sceneauthoring:strategy:steady',
      cardPoolIds: ['sceneauthoring:pool:demo'],
    }],
    operationStrategyProfiles: [{
      id: 'sceneauthoring:strategy:steady',
      biases: [{ tagId: 'steady', biasBps: 100 }],
    }],
    operationCardPools: [{
      id: 'sceneauthoring:pool:demo',
      entries: [{ actionId: 'sceneauthoring:action:inspect', weight: 1 }],
    }],
  };
}


const chooseId='sceneauthoring:location:choose';
const context = {characterIds:new Set(['arona'])};

function first(data:Record<string,unknown>) {
  const locations=data.operationLocations as Array<Record<string,unknown>>;
  const scene=(locations[0].scenes as Array<Record<string,unknown>>)[0];
  const sceneActions=scene.sceneActions as Array<Record<string,unknown>>;
  const offers=scene.purchaseOffers as Array<Record<string,unknown>>;
  const choice=scene.sceneActionChoice as Record<string,unknown>;
  const routes=locations[0].routeEdges as Array<Record<string,unknown>>;
  return {locations,scene,sceneActions,offers,choice,routes};
}
async function parse(data:Record<string,unknown>) {
  expect(checkCurrentFragment(data)).toEqual([]);
  const bytes=await writeZipArchive({entries:[
    jsonArchiveEntry('datapack.json',{...manifest,formatVersion:2,definitions:['content.json'],order:declarationOrder(data)}),
    jsonArchiveEntry('content.json',data),
  ]});
  return parsePackWithProject(await openZipPackSource(bytes));
}
async function semantic(data:Record<string,unknown>) {
  return validateOperationDatapackContent((await parse(data)).parsed.datapack,context);
}

describe('0575 retained PB24 Operation author contracts, without the independent editor',()=>{
  it('loads all six real tables through v2 ZIP, retains nested fields, and locates current named/locally bound references',async()=>{
    expect([...OPERATION_TABLES].every(table=>currentContentSchema().roots[table])).toBe(true);
    const source=makePack();
    const before=await parse(source);
    expect(validateOperationDatapackContent(before.parsed.datapack,context)).toEqual([]);
    const index=createAuthoringProjectIndex([{recordId:'test',revision:0,label:'Test',project:before.project}],'search')!;
    const choice=index.candidates('operationLocations',chooseId)[0];
    const refs=index.references(choice.declaration).outgoing;
    expect(refs).toContainEqual(expect.objectContaining({ value:'sceneauthoring:action:assist',
      source:expect.objectContaining({source:expect.objectContaining({documentPointer:'/operationLocations/0/scenes/0/sceneActions/1/actionId'})}) }));
    expect(refs).toContainEqual(expect.objectContaining({ value:'inspect-a',status:'resolved',
      source:expect.objectContaining({source:expect.objectContaining({documentPointer:'/operationLocations/0/scenes/0/sceneActionChoice/candidateSceneActionIds/0'})}) }));
    first(source).sceneActions[0].title='Revised through current author source';
    const after=await parse(source);
    expect(after.parsed.manifest).toMatchObject(manifest);
    for(const table of OPERATION_TABLES) if(table!=='operationLocations') {
      expect(Reflect.get(after.parsed.datapack,table)).toEqual(Reflect.get(before.parsed.datapack,table));
    }
    expect(after.parsed.datapack.operationLocations?.[0].scenes?.[0]).toMatchObject({
      sceneActions:[{id:'inspect-a',title:'Revised through current author source'},{id:'inspect-b'}],
      sceneActionChoice:{chooseExactly:1,candidateSceneActionIds:['inspect-a','inspect-b']},
      purchaseOffers:[{id:'water-offer',purchaseFactId:'water-purchased'}],
    });
    expect(validateOperationDatapackContent(after.parsed.datapack,context)).toEqual([]);
  });

  it('refuses a missing Action, SceneAction, Event fact, excessive choice and route at their actual fields',async()=>{
    const bad=makePack();
    const {sceneActions,offers,choice,routes}=first(bad);
    sceneActions[0].actionId='sceneauthoring:action:missing';
    choice.candidateSceneActionIds=['inspect-a','missing-choice'];
    choice.chooseExactly=3;
    offers[0].purchaseFactId='missing-fact';
    routes[0].targetLocationId='sceneauthoring:location:missing';
    const errors=await semantic(bad);
    expect(errors).toEqual(expect.arrayContaining([
      expect.stringMatching(/sceneActions.*actionId.*sceneauthoring:action:missing/),
      expect.stringMatching(/candidateSceneActionIds.*missing-choice/),
      expect.stringMatching(/chooseExactly.*candidate count/),
      expect.stringMatching(/purchaseFactId.*missing-fact/),
      expect.stringMatching(/routeEdges.*sceneauthoring:location:missing/),
    ]));
  });

  it('does not confuse a global Location with a member of the current Event',async()=>{
    const bad=makePack();
    const {locations,routes}=first(bad);
    const foreign='sceneauthoring:location:foreign';
    locations.push({id:foreign,stage:'scene',enabledActionIds:[],combinationRules:[],routeEdges:[]});
    routes[0].targetLocationId=foreign;
    expect(await semantic(bad)).toContainEqual(expect.stringMatching(/routeEdges.*sceneauthoring:location:foreign/));
  });

  it('requires an actual Scene progress source and terminal condition, but accepts explicit automatic Characters',async()=>{
    const noProgress=makePack();
    const {locations,scene}=first(noProgress);
    delete scene.actionMode;
    delete scene.sceneActions;
    delete scene.sceneActionChoice;
    delete scene.purchaseOffers;
    delete locations[0].objectives;
    expect(await semantic(noProgress)).toEqual(expect.arrayContaining([
      expect.stringMatching(/scenes.*no SceneAction or PurchaseOffer batch progress source/),
      expect.stringMatching(/explicit Scene sequence but no Location completion/),
    ]));
    const auto=makePack();
    const target=first(auto).scene;
    target.autoCharacterActions=true;
    for(const key of ['actionMode','sceneActions','sceneActionChoice','purchaseOffers']) delete target[key];
    expect(await semantic(auto)).toEqual([]);
  });
});
