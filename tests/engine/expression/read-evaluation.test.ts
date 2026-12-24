import { expect, it } from 'vitest';
import type { Condition, ValueExpression } from '../../../src/engine/contracts/expression';
import type { GameNum } from '../../../src/engine/contracts/game-num-node';
import type { ExtraCompound } from '../../../src/engine/contracts/extra';
import type { ConditionState } from '../../../src/engine/contracts/state-query';
import { ConditionSystem } from '../../../src/engine/expression/condition-system';
import { ConditionDepIndex } from '../../../src/engine/expression/condition-deps';
import { ValueSystem } from '../../../src/engine/expression/value-system';
import { evaluateGameNum, type GameNumEvalDeps } from '../../../src/engine/expression/game-num-eval';
import { getAtPath, parseExtraPath } from '../../../src/engine/extra/extra-navigation';
import { mergeExtra } from '../../../src/engine/extra/extra-merge';

it('reads merged nested values consistently, without requiring a GameNumSystem', () => {
  const root: ExtraCompound = { t: 'dict', v: { count: { t: 'dict', v: {
    total: {t:'int',v:1}, retained: {t:'bool',v:true}
  } } } };
  const overlay: ExtraCompound = { t:'dict', v:{ count:{t:'dict',v:{total:{t:'float',v:3.5}}} } };
  mergeExtra(root, overlay);
  expect(getAtPath(root, 'count/retained')).toEqual({t:'bool',v:true});
  expect(getAtPath(root, 'count/missing')).toBeUndefined();
  expect(() => parseExtraPath('count//total')).toThrow('empty segment');
  const readExtra = (path: string) => getAtPath(root,path);
  const state: ConditionState = {resources:{coins:7},spotLevels:{},flags:{},unlockedEnhancements:[],storyLog:[]};
  const values = new ValueSystem();
  values.setExtraReader(readExtra);
  const conditions = new ConditionSystem();
  conditions.setExtraReader(readExtra);
  conditions.setStatReader(key => key === '$Count' ? 4 : null);

  const deps: GameNumEvalDeps = {
    valueSystem: { evaluate: (expr, s, writer) => values.evaluate(expr,s,writer) },
    registry: {spots:new Map(),areas:new Map(),inits:new Map(),enhancements:new Map(),effectiveSpotTags:()=>[]},
    affectorFlowSources:new Map(), zoneRows:new Map()
  };
  const expr: ValueExpression = {type:'value',value:{type:'value',source:'data',params:{path:'count/total'}}};
  const compare: Condition = {target:'extra',key:'count/total',comparator:'==',value:3.5};
  const node: GameNum = {id:'value',kind:'expr',expr};
  expect(conditions.evaluate(compare,state)).toBe(true);
  expect(values.evaluate(expr,state)).toBe(3.5);
  expect(evaluateGameNum(node,state,deps)).toBe(3.5);
  expect(conditions.evaluate({...compare,key:'count/missing',value:0},state)).toBe(true);
  expect(conditions.evaluate({target:'stat',key:'$Count',comparator:'==',value:4},state)).toBe(true);
  expect(conditions.evaluate({target:'stat',key:'missing',comparator:'==',value:0},state)).toBe(true);

  const index = new ConditionDepIndex<string>();
  index.register('count-reader',compare);
  index.register('other-reader',{...compare,key:'other'});
  // Replacing a parent invalidates its nested reader, unrelated paths do not.
  expect(index.affected({type:'extraChanged',path:'count'})).toEqual(new Set(['count-reader']));
  expect(index.affected({type:'extraChanged',path:'other'})).toEqual(new Set(['other-reader']));
  index.unregister('count-reader');
  expect(index.affected({type:'extraChanged',path:'count/total'}).size).toBe(0);
  mergeExtra(root,{t:'dict',v:{count:{t:'dict',v:{total:{t:'int',v:8}}}}});
  expect(evaluateGameNum(node,state,deps)).toBe(3.5); // caller owns invalidation
  node.dirty = true;
  expect(evaluateGameNum(node,state,deps)).toBe(8);
  expect(evaluateGameNum(node,state,deps,false)).toBe(8);
  expect(conditions.evaluate({...compare,value:8},state)).toBe(true);
});
