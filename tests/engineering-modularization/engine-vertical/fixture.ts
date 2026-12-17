import { jsonArchiveEntry, writeZipArchive, type ArchiveEntry } from '../../../src/data-services/archive/archive-writer';
import type { GameplayMapDef } from '../../../src/data-services/contracts/gameplay-map';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import type { StoryDef } from '../../../src/data-services/contracts/story';
import type { ActiveStoryEntry } from '../../../src/data-services/contracts/story-entry';
import type { SpotDef } from '../../../src/data-services/contracts/world';
import { declarationOrder } from '../../../src/data-services/datapack/declarations';
import { parsePackFromZipBuffer } from '../../../src/data-services/datapack/pack-parser';
import { and, cond } from '../../../src/engine/types';
import { trigger } from '../../../src/engine/def-factory/trigger';

const M = 'vertical-main';
const O = 'vertical-cover';
const V = 'vertical-activity';

export const ID = {
  M: M + '@1', O: O + '@1', V: V + '@1',
  map: M + ':map:walk', optionalMap: V + ':map:side-desk',
  operation: V + ':operation-event:relay', operationReward:'base:resource:credit', room: V + ':operation-location:relay',
  turn: V + ':operation-action:record', profile: V + ':student-operation-profile:shiroko',
  init: M + ':init:archive', area: M + ':area:reading-room', J: M + ':init:reserve',
  spot: M + ':spot:sorter', X: M + ':resource:paper', C: M + ':resource:stamp',
  P: M + ':resource:first-letter', Q: M + ':resource:production-mark',
  H: M + ':story:first-letter', E1: M + ':activestory:first-letter',
  E2: M + ':activestory:alternate-letter', E3: M + ':activestory:credit-note',
  voucher: M + ':affector:night-voucher', voucherRule: M + ':trigger:night-voucher',
  productionRule: M + ':trigger:production-mark',
} as const;

export const EXPECTED = {
  M: { name: '档案室', gain: 10 },
  r1: { name: '夜班档案室', gain: 10 },
  r2: { name: '扩建档案室', gain: 13 },
  r3: { name: '自动档案室', gain: 17 },
  unopened: { paper: 0, stamp: 15, firstLetter: 0, productionMark: 0 },
  firstAward: 7,
  deadline: { each: [15,15,15,10,10], total: 65, once: 1 },
} as const;

export const COVER_SPOT = 'world/sorter.json';
export const MOVED_SPOT = 'world/after/sorter.json';

function facility(name: string, amount: number, areaId: string = ID.area): SpotDef {
  return {
    id: ID.spot, areaId, name, description: '仅向当前世界生产纸张。',
    purchaseOptions: [], tags: [],
    functionalities: [{ id: 'paper', kind: 'flow', resource: ID.X, amount }],
  };
}

const display = (label: string) => ({ resourceId:ID.X, label, showWhen:'always' as const });

function page(id: string, heading: string, text: string): StoryDef {
  return {
    id, name: heading, startContext: {type:'area',areaId:ID.area}, stages:{a:{advance:'input'}},
    nodes:[
      {id:'paper',type:'talklet',stageId:'a',content:{kind:'narration',text}},
      {id:'confirm',type:'click',stageId:'a',interaction:{kind:'button', text:'收好'}},
    ],
  };
}

function entry(id: string, storyId: string, resourceId: string, amount: number): ActiveStoryEntry {
  return {
    id, storyId, availableInits:[ID.init], replayable:true, triggerCondition:and(), activation:{kind:'active'},
    completionReward:{first:[{op:'addResource',target:resourceId,value:amount}]},
  };
}

const icon = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="${fill}"/></svg>`;

function packFiles(modName: string, documents: readonly [string, Partial<Datapack>][],
  options: { dependencies: string[]; fill: string; includeDraft?: boolean; version?: string }): ArchiveEntry[] {
  const policy = declarationOrder(Object.assign({}, ...documents.map(([, contents]) => contents)));
  return [
    jsonArchiveEntry('datapack.json', {
      name: modName, modName, version:options.version ?? '1', formatVersion:2, dependencies:options.dependencies,
      definitions: documents.map(([path]) => path), order: policy, icon:'assets/archive.svg',
    }),
    ...documents.map(([path,definition])=>jsonArchiveEntry(path,definition)),
    {path:'assets/archive.svg',content:icon(options.fill)},
    ...(options.includeDraft ? [{path:'scratch/broken.json',content:'{ intentionally unselected' }] : []),
  ];
}

function map(id: string, name: string, initialPlayerCost: number): GameplayMapDef {
  return {
    id, name, executionContractId:'AG-1', resumeVersion:1,
    startNodeId:'entry', exitNodeIds:['exit'], partyCharacterIds:['shiroko'],
    initialPartyHp:[{characterId:'shiroko',initialHp:10,maxHp:10}], initialPlayerCost,
    nodes:[{id:'entry',title:'进门'},{id:'desk',title:'随手翻阅'},{id:'exit',title:'离开'}],
    edges:[{fromNodeId:'entry',toNodeId:'desk'},{fromNodeId:'desk',toNodeId:'exit'}],
  };
}

export function mainFiles(options: { authorVoucher?: boolean } = {}): ArchiveEntry[] {
  const credit = M + ':story:credit-note';
  return packFiles(M, [
    ['world/init.json', { inits:[
      {id:ID.init,name:'夜间档案室',description:'引擎验收世界',defaultAreas:[ID.area],
        enterEffects:[{first:true, effects:[
          {op:'addResource',target:ID.C,value:15},{op:'grantCharacter',target:'Shiroko',value:1},
        ]}]},
      {id:ID.J,name:'备用档案室',description:'两笔同种货币用于原子支付验收',defaultAreas:[],
        purchaseCost:[{resourceId:ID.C,amount:10},{resourceId:ID.C,amount:10}]},
    ] }],
    ['world/area.json', { areas:[{id:ID.area,initId:ID.init,name:'阅卷台',description:'',defaultSpots:[ID.spot]}] }],
    ['world/sorter.json', { spots:[facility('档案室',10)] }],
    ['world/walk.json', { maps:[map(ID.map,'档案室路线',3)] }],
    ['world/resources.json', { resourceDefinitions:[
      display('普通档案纸'),
      {resourceId:ID.C,label:'印花',showWhen:'always'},
      {resourceId:ID.P,label:'剧情凭证',showWhen:'always'},
      {resourceId:ID.Q,label:'产出标记',showWhen:'always'},
    ] }],
    ['story/pages.json', { stories:[
      page(ID.H,'第一封信','信已经送到了。'),page(credit,'印花补条','这里还有五枚印花。'),
    ] }],
    ['story/entries.json', { activeStories:[entry(ID.E1,ID.H,ID.P,7),entry(ID.E2,ID.H,ID.P,7),entry(ID.E3,credit,ID.C,5)] }],
    ['rules/production.json', { triggerDefs:[
      trigger(ID.productionRule)
        .onResource(ID.X).when(cond('resource', ID.X, '>=', 30))
        .effects({op:'addResource',target:ID.Q,value:1}).once().build(),
      ...(options.authorVoucher ? [trigger(ID.voucherRule)
        .onResource(ID.C).when(cond('resource',ID.C,'>=',20))
        .effects({
          op:'applyAffector',target:ID.voucher,value:{
            host:{kind:'spot',id:ID.spot},target:{kind:'spot',id:ID.spot},grantKey:'night',stackGroup:'night',
            policy:'independent',duration:{kind:'frames',count:3},binding:'independentOfOwner',
          },
        }).once().build()] : []),
    ],affectorPacks:[{id:ID.voucher,entries:[{
      id:'ink',effects:[],flows:[{resource:ID.X,value:5,target:{kind:'spot',id:ID.spot}}],
    }]}] }],
  ], {dependencies:['base'],fill:'#185b82'});
}

export function coverFiles(edition: 'r1'|'r2'|'r3'|'invalid' = 'r1'): ArchiveEntry[] {
  const content = {
    r1: { name:'夜班档案室', gain:10 }, r2:{ name:'扩建档案室', gain:13 },
    r3:{ name:'自动档案室', gain:17 }, invalid:{ name:'破损的自动档案室', gain:17 },
  }[edition];
  const path = edition === 'r3' || edition === 'invalid' ? MOVED_SPOT : COVER_SPOT;
  const slots = [facility(content.name,content.gain,edition === 'invalid' ? M + ':area:missing' : ID.area)];
  return packFiles(O, [
    [path, {spots:slots,maps:[map(ID.map,content.name+'路线',3)]}],
    ['world/resources.json', {resourceDefinitions:[display('夜班档案纸')]}],
  ], {dependencies:[M],fill:'#7bc7ff',includeDraft:true});
}

export function activityFiles(wrongOrigin = false, withTerminalReward = false): ArchiveEntry[] {
  return packFiles(V, [
    ['world/optional-walk.json', {maps:[map(ID.optionalMap,'交接路线',wrongOrigin ? 4 : 3)]}],
    ['activity/relay.json', {operationEvents:[{
      id:ID.operation, title:'交接档案', description:'依序登记接收的档案。',
      initId:ID.init, resumeVersion:1, locationIds:[ID.room], initialLocationId:ID.room, maxLocationVisits:2,
      tracks:[{id:'log',initial:0,min:0,max:3}], factIds:[], knownFactIds:[], itemIds:[], heldItemIds:[],
      actors:[{id:'desk',type:'environment',hp:{initial:1,min:0,max:1}},
        {id:'assistant',type:'student',hp:{initial:5,min:0,max:5}}],
      participants:[{actorId:'desk',kind:'environment',candidateActionIds:[]},
        {actorId:'assistant',kind:'student',profileId:ID.profile}],
      playerRouteState:{playerCost:withTerminalReward ? 3 : 2}, randomSeed:572,
      ...(withTerminalReward && {
        objectives:[{id:'finish',description:'整个交接任务需要三次登记',kind:'primary' as const,
          predicate:{kind:'track' as const,trackId:'log',operator:'gte' as const,value:3}}],
        rewards:{success:{kind:'resource' as const,resourceId:ID.operationReward,amount:7}},
      }),
    }]}],
    ['activity/venue.json',{operationLocations:[{
      id:ID.room, stage:'scene',enabledActionIds:[],combinationRules:[], routeEdges:[],
      objectives:[{id:'work',description:'记录三份档案',kind:'primary',predicate:{kind:'track',trackId:'log',operator:'gte',value:3}}],
      actionMode:'global',sceneActions:['record','copy-alt'].map(id => ({
        id,actionId:ID.turn,scope:'global' as const,playerCost:1,performerPolicy:'none' as const,
      })),
    }]}],
    ['activity/student.json',{studentOperationProfiles:[{
      id:ID.profile,characterId:'shiroko',candidateActionIds:[],actionPriorityIds:[],capabilityIds:[],reasonIds:[],
    }]}],
    ['activity/actions.json',{operationActions:[{
      id:ID.turn,title:'登记一次',allowedParticipantKinds:['environment'],requiredCapabilityIds:[],reasonIds:[],tagIds:[],
      target:{kind:'none'},effects:[{kind:'eventTrackDelta',trackId:'log',amount:wrongOrigin ? 2 : 1}],
    }]}],
  ],{dependencies:[M],fill:'#5e888f',version:wrongOrigin ? '2' : '1'});
}

export async function parseFixture(entries: readonly ArchiveEntry[]) {
  return parsePackFromZipBuffer(await writeZipArchive({ entries }));
}
