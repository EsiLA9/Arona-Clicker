import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { rejected } from '../../src/arona-clicker/contracts/runtime/command-outcome';
import { ready } from '../../src/arona-clicker/runtime/command-commit';
import { Resource } from '../../src/arona-clicker/types/ids';
import { collect, setParent } from '../../src/engine/expression/game-num-build';
import { GameNumSystem, type GameNum } from '../../src/engine/expression/game-num';
import { AffectorEngine } from '../../src/engine/effect/affector-engine';
import { EventBus } from '../../src/engine/core/event-bus';
import { ANY_RESOURCE_INPUT, ResourceReaders, type ResourceInput } from '../../src/engine/expression/resource-readers';
import { Expr, value } from '../../src/engine/types';
import type { AffectorBindRequest, MountId } from '../../src/engine/contracts/affector';

const SPOT = 'base:spot:credit_printer';
const INPUT = 'test:resource:paper';
const BASE = 12;
const games: GameInstance[] = [];
const resourceValue = (id: string) => Expr.val(value('res', { resource: id }));

function start(): GameInstance {
  const game = new GameInstance();
  games.push(game);
  const pack = structuredClone(defaultDatapack);
  (pack.resourceDefinitions ??= []).push({ resourceId: INPUT, label: 'Paper' });
  game.init([pack]);
  return game;
}

function attach(game: GameInstance, owner: string, input: string, factor = 1) {
  const request: AffectorBindRequest = {
    rule: {
      id: 'test:affector:expression',
      entries: [{
        id: 'credit', effects: [], zoneModifiers: [{
          target: { kind:'entity', ref:{ kind:'spot', id:SPOT } },
          category:'flat', resource:Resource.Credit,
          value: Expr.mul(resourceValue(input), Expr.const(factor)),
        }],
      }],
    },
    source: { family:'test-coupon', owner:[owner], grantKey:'expression', ownerScope:{kind:'account'} },
    host: { kind:'spot', id:SPOT },
  };
  return game.affectorEngine.mount(request);
}

const gain = (g: GameInstance) => g.gameNumSystem.evaluateResourceGain(Resource.Credit, g.state);

afterEach(() => {
  for (const game of games.splice(0)) game.dispose();
  vi.restoreAllMocks();
});

describe('0573 exact numeric invalidation', () => {
  it('counts overlapping direct and wildcard reads once and keeps another owner after one removal', () => {
    const readers = new ResourceReaders<string>();
    const direct = new Set<ResourceInput>([INPUT]);
    const directAndAny = new Set<ResourceInput>([INPUT, ANY_RESOURCE_INPUT]);
    readers.update('reader', direct, 1);
    readers.update('reader', directAndAny, 1);
    readers.update('literal-star', new Set(['*']), 1);

    function visits(input: string) {
      const names: string[] = [];
      readers.visit(input, name => names.push(name));
      return names;
    }

    expect(visits(INPUT)).toEqual(['reader']);
    expect(visits('other')).toEqual(['reader']);
    expect(visits('*')).toEqual(['literal-star','reader']);
    readers.update('reader', directAndAny, -1);
    expect(visits(INPUT)).toEqual(['reader']);
    expect(visits('other')).toEqual([]);
    readers.update('reader', direct, -1);
    expect(visits(INPUT)).toEqual([]);
    expect(visits('*')).toEqual(['literal-star']);
    expect(() => readers.update('reader', directAndAny, -1)).toThrow('Unbalanced');
    expect(visits('*')).toEqual(['literal-star']);
  });

  it('sees each real write once before the first rule read and never uses a stale local mirror of a global account', () => {
    vi.spyOn(console,'debug').mockImplementation(() => {});
    const game = start();
    // Deliberately stale local mirror: canonical reads and price checks must ignore this.
    game.state.resources[Resource.Pyroxene] = 99;
    attach(game, 'A', Resource.Pyroxene, 2);
    expect(gain(game)).toBe(BASE);
    const invalidation = vi.spyOn(game.gameNumSystem, 'onResourceChanged');

    const output = game.gameNumSystem.getGainNode(Resource.Credit)!;
    const other = game.gameNumSystem.getGainNode(Resource.Pyroxene)!;
    game.gameNumSystem.evaluate(other,game.state);
    const creditMul = game.gameNumSystem.zoneNodes.find(node =>
      node.resource === Resource.Credit && node.scope.kind === 'spot' && node.scope.id === SPOT && node.part === 'mul')!;
    expect(creditMul.dirty).toBe(false);

    const observed: number[] = [];
    const off = game.eventBus.on('resourceChanged', event => {
      if (event.resource === Resource.Pyroxene) observed.push(gain(game));
    });
    try {
      game.mutations.changeResource(Resource.Pyroxene, 3);
      expect(gain(game)).toBe(18);
      expect(output.dirty).toBe(false);
      expect(other.dirty).toBe(false);
      expect(creditMul.dirty).toBe(false);
      game.mutations.changeResource(Resource.Pyroxene, 2);
      expect(gain(game)).toBe(22);
      expect(observed).toEqual([18,22]);
      expect(invalidation.mock.calls).toEqual([[Resource.Pyroxene],[Resource.Pyroxene]]);
    } finally { off(); }
  });

  it('does not cache draft values or clear dirty with a published read inside the pending command', () => {
    vi.spyOn(console,'debug').mockImplementation(() => {});
    const game = start();
    const g = game.gameNumSystem;
    game.mutations.setResource(INPUT, 2);
    attach(game,'A',INPUT,2);
    expect(gain(game)).toBe(16);

    const seen: number[][] = [];
    const off = game.eventBus.on('resourceChanged', event => {
      if (event.resource !== INPUT) return;
      const during = g.evaluateResourceGain(Resource.Credit, game.mutations.stateForRules());
      const stillPublished = gain(game);
      seen.push([during, stillPublished]);
    });
    try {
      const committed = game.mutations.commandCommit.execute('profile-resource-write', () => {
        game.mutations.setResource(INPUT, 3);
        game.mutations.setResource(INPUT, 5);
        return ready({ balance:5 });
      });
      expect(committed.status).toBe('committed');
      expect(seen).toEqual([[18,16],[22,16]]);
      expect(gain(game)).toBe(22);

      // Failure precedes the public resource event, not just observer delivery.
      const throwBeforeFact = vi.spyOn(game.statsService,'recordResourceFlow').mockImplementationOnce(() => {
        expect(g.evaluateResourceGain(Resource.Credit, game.mutations.stateForRules())).toBe(32);
        expect(gain(game)).toBe(22);
        throw new Error('before resource fact');
      });
      const rejected = game.mutations.commandCommit.execute('profile-resource-write', () => {
        game.mutations.setResource(INPUT, 10);
        return ready({ balance:10 });
      });
      expect(throwBeforeFact).toHaveBeenCalledTimes(1);
      expect(rejected.status).toBe('rejected');
      expect(game.state.resources[INPUT]).toBe(5);
      expect(gain(game)).toBe(22);
      expect(seen).toHaveLength(2);
    } finally { off(); }
  });

  it('rebinds tagged readers to the committed tag set, without trusting a rejected overlay', () => {
    vi.spyOn(console,'debug').mockImplementation(() => {});
    const game = start();
    game.mutations.setResource(INPUT,2);
    const tag = ['base:profile-rebind'];
    game.affectorEngine.mount({
      host:{kind:'spot',id:SPOT}, source:{ownerScope:{kind:'account'},family:'test',owner:['tag'],grantKey:'binding'},
      rule:{id:'test:affector:tag',entries:[{id:'tag',effects:[],zoneModifiers:[{
        target:{kind:'tag',tag}, category:'flat', resource:Resource.Credit, value:resourceValue(INPUT),
      }]}]},
    });
    expect(gain(game)).toBe(12);
    expect(game.mutations.commandCommit.execute('tag-edit',() => {
      game.mutations.applySpotTagChange(SPOT,tag,true);
      expect(game.gameNumSystem.evaluateResourceGain(Resource.Credit,game.mutations.stateForRules())).toBe(14);
      return ready(null);
    }).status).toBe('committed');
    expect(gain(game)).toBe(14);
    game.mutations.setResource(INPUT,5);
    expect(gain(game)).toBe(17);

    expect(game.mutations.commandCommit.execute('tag-edit',() => {
      game.mutations.applySpotTagChange(SPOT,tag,false);
      expect(game.gameNumSystem.evaluateResourceGain(Resource.Credit,game.mutations.stateForRules())).toBe(12);
      return rejected('denied','InjectedTagRejection');
    }).status).toBe('rejected');
    expect(gain(game)).toBe(17);
    game.mutations.setResource(INPUT,6);
    expect(gain(game)).toBe(18);
  });

  it('only walks the parents of the actual changed node and propagates a new edge to an already warm parent', () => {
    vi.spyOn(console,'debug').mockImplementation(() => {});
    const game = start();
    const g = game.gameNumSystem;
    game.mutations.setResource(INPUT,2);
    const a: GameNum = { kind:'expr',id:'same',expr:resourceValue(INPUT) };
    const b: GameNum = { kind:'const',id:'same',value:1 };
    const aRoot: GameNum = { kind:'add',id:'a',children:[a] };
    const bRoot: GameNum = { kind:'add',id:'b',children:[b] };
    collect(g,aRoot); collect(g,bRoot);
    setParent(g,a,aRoot); setParent(g,b,bRoot);
    expect(g.evaluate(aRoot,game.state)).toBe(2);
    expect(g.evaluate(bRoot,game.state)).toBe(1);
    game.mutations.setResource(INPUT,3);
    expect(aRoot.dirty).toBe(true);
    expect(bRoot.dirty).toBe(false);
    expect(g.evaluate(aRoot,game.state)).toBe(3);
    game.mutations.setResource(INPUT,4);
    expect(a.dirty).toBe(true);
    bRoot.children.push(a);
    setParent(g,a,bRoot);
    expect(g.evaluate(bRoot,game.state)).toBe(5);
  });

  it('keeps declared resource order, sorts extra keys and preserves an in-progress frame enumeration', () => {
    vi.spyOn(console,'debug').mockImplementation(() => {});
    const game = start();
    const g = game.gameNumSystem;
    game.state.resources['test:resource:z'] = 1;
    game.state.resources['test:resource:a'] = 1;
    g.buildAll(game.state);
    const original = g.getResources();
    const defined = [...game.registry.resourceDefinitions.keys()];
    expect(original).toEqual([...defined,'test:resource:a','test:resource:z']);
    // Intentionally corrupt the raw state to exercise the generic engine enumeration,
    // without opening a product write route for resources that were never declared.
    game.state.resources['test:resource:m'] = 1;
    g.buildAll(game.state);
    expect(g.getResources()).toEqual([...defined,'test:resource:a','test:resource:m','test:resource:z']);
    expect(original).toEqual([...defined,'test:resource:a','test:resource:z']);
  });

  it('matches independent recomputation and arithmetic through 100 writes and three full detach cycles', () => {
    vi.spyOn(console,'debug').mockImplementation(() => {});
    const current = start(), oracle = start();
    const ids = new Map<number, readonly [MountId,MountId]>();
    let seed = 573, local = 2, global = 3;
    const next = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0);
    for (const game of [current, oracle]) {
      game.mutations.setResource(INPUT,local);
      game.mutations.setResource(Resource.Pyroxene,global);
    }
    const getInput = (key:number) => key % 2 ? INPUT : Resource.Pyroxene;
    const write = (key:string, amount:number) => {
      current.mutations.setResource(key,amount);
      oracle.mutations.setResource(key,amount);
    };
    function teardown() {
      for (const handles of ids.values()) {
        current.affectorEngine.unmount(handles[0]);
        oracle.affectorEngine.unmount(handles[1]);
      }
      ids.clear();
      const reads: unknown[] = [];
      for (const resource of [INPUT,Resource.Pyroxene]) {
        current.gameNumSystem.zoneReaders.visit(resource,key=>reads.push(key));
      }
      expect(reads).toEqual([]);
      expect(current.gameNumSystem.zoneRowsByMount.size).toBe(0);
      expect(gain(current)).toBe(BASE);
    }
    for (let step = 0; step < 100; step++) {
      const key = (next() >>> 10) % 10;
      const op = (next() >>> 10) % 4;
      if (op === 0 && !ids.has(key)) {
        ids.set(key, [attach(current,String(key),getInput(key),key+1).instanceId,
          attach(oracle,String(key),getInput(key),key+1).instanceId]);
      }
      if (op === 1 && ids.has(key)) {
        const [a,b] = ids.get(key)!;
        ids.delete(key);
        current.affectorEngine.unmount(a);
        oracle.affectorEngine.unmount(b);
      }
      if (op === 2) write(INPUT, local = (next() >>> 10) % 21);
      if (op === 3) write(Resource.Pyroxene, global = (next() >>> 10) % 21);
      const expected = BASE + [...ids.keys()].reduce((sum,key) => sum + (key+1)*(key % 2 ? local : global),0);
      oracle.gameNumSystem.buildAll(oracle.state);
      expect(gain(current),'incremental step ' + step).toBe(expected);
      expect(gain(oracle),'independent rebuild step ' + step).toBe(expected);
      if (step === 32 || step === 65 || step === 99) teardown();
    }
    current.dispose();
    expect(current.gameNumSystem.allNodes.size).toBe(0);
    expect(current.gameNumSystem.zoneIndex.size).toBe(0);
    expect(current.gameNumSystem.parents.size).toBe(0);
    expect(gain(oracle)).toBe(BASE);
  });
});

it('0573 sets the exact new balance and exposes the true old and new account facts', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const game = start();
  game.mutations.setResource(INPUT, 10 ** 16);
  const facts: { oldValue: number; newValue: number }[] = [];
  const off = game.eventBus.observe('resourceChanged',event => {
    if (event.resource === INPUT) facts.push({oldValue:event.oldValue,newValue:event.newValue});
  });
  try {
    const result = game.mutations.commandCommit.execute('test-exact-resource-set', () =>
      ready(game.mutations.setResource(INPUT,1)));
    expect(result).toMatchObject({status:'committed',result:1});
    expect(game.state.resources[INPUT]).toBe(1);
    expect(facts).toEqual([{oldValue:10 ** 16,newValue:1}]);
    expect(() => game.mutations.setResource(INPUT,Infinity)).toThrow('InvalidResourceValue');
    expect(game.state.resources[INPUT]).toBe(1);
    expect(facts).toHaveLength(1);
  } finally { off(); }
});

it('0573 neither invalidates nor publishes for equal assignments or increments too small to change the stored value', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const game = start();
  const existing = 10 ** 16;
  game.mutations.setResource(INPUT,existing);
  const invalidator = vi.spyOn(game.gameNumSystem,'onResourceChanged');
  const stats = vi.spyOn(game.statsService,'recordResourceFlow');
  const observe = vi.fn(), rule = vi.fn();
  const off = game.eventBus.observe('resourceChanged',observe);
  const unrule = game.eventBus.on('resourceChanged',rule);
  try {
    const result = game.mutations.commandCommit.execute('test-resource-noop', context => {
      expect(game.mutations.setResource(INPUT,existing)).toBe(existing);
      expect(game.mutations.changeResource(INPUT,0.25)).toBe(existing);
      expect(game.mutations.changeResource(INPUT,0)).toBe(existing);
      return ready(context.facts());
    });
    expect(result).toMatchObject({status:'committed',result:[]});
    expect(game.state.resources[INPUT]).toBe(existing);
    expect(invalidator).not.toHaveBeenCalled();
    expect(stats).not.toHaveBeenCalled();
    expect(rule).not.toHaveBeenCalled();
    expect(observe).not.toHaveBeenCalled();
  } finally { off(); unrule(); }
});

it('0891 preserves no-state construction, dynamic flow attachment, projection replacement and sorted rebuilds', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const game=start();
  // Generic engine has no product-owned validation for privately mounted resources.
  const affector=new AffectorEngine(game.conditionSystem,game.mutations,new EventBus());
  affector.setState(game.state);
  const g=new GameNumSystem({valueSystem:game.valueSystem,registry:game.registry,affectorEngine:affector});
  try {
    g.buildAll(game.state);
    const out='test:resource:flow-only', early='test:resource:aaa-flow', oldOrder=g.getResources();
    game.mutations.setResource(INPUT,3);
    const mount=(resource:string,owner:string,factor:number)=>affector.mount({
      source:{family:'test-coupon',owner:[owner],grantKey:'flow',ownerScope:{kind:'account'}},
      host:{kind:'spot',id:SPOT},
      rule:{id:'test:affector:flow',entries:[{id:'flow',effects:[],flows:[{
        resource,target:{kind:'spot',id:SPOT},value:Expr.mul(resourceValue(INPUT),Expr.const(factor)),
      }]}]},
    });
    const before=g.evaluateSpotYield(SPOT,game.state);
    const a=mount(out,'flow-a',2);
    expect(g.getResources()).toEqual([...oldOrder,out]);
    expect(g.evaluateResourceGain(out,game.state)).toBe(6);
    expect(g.evaluateSpotYield(SPOT,game.state)).toBe(before+6);
    const b=mount(early,'flow-b',1);
    expect(g.getResources()).toEqual([...oldOrder,early,out]);
    expect(oldOrder.includes(out)).toBe(false);
    expect(g.evaluateSpotYield(SPOT,game.state)).toBe(before+9);
    g.onAffectorInstancesChanged([a.instanceId,a.instanceId,b.instanceId]);
    game.mutations.setResource(INPUT,4);
    g.onResourceChanged(INPUT);
    expect(g.evaluateResourceGain(out,game.state)).toBe(8);
    expect(g.evaluateResourceGain(early,game.state)).toBe(4);
    expect(g.evaluateSpotYield(SPOT,game.state)).toBe(before+12);
    const readers:GameNum[]=[];
    g.nodeReaders.visit(INPUT,node=>readers.push(node));
    expect(readers).toHaveLength(2);
    const order=g.getResources();
    g.buildAll();
    expect(g.getResources()).toEqual(order);
    expect(g.flowNodesByInstance.size).toBe(0);
    expect(g.affectorFlowSources.size).toBe(0);
    expect(g.evaluateResourceGain(out,game.state)).toBe(0);
    g.buildAll(game.state);
    expect(g.getResources()).toEqual(order);
    expect(g.evaluateResourceGain(out,game.state)).toBe(8);
    expect(g.evaluateSpotYield(SPOT,game.state)).toBe(before+12);
    affector.unmount(a.instanceId);
    expect(g.evaluateResourceGain(out,game.state)).toBe(0);
    expect(g.evaluateSpotYield(SPOT,game.state)).toBe(before+4);
    affector.unmount(b.instanceId);
    const remaining:GameNum[]=[];
    g.nodeReaders.visit(INPUT,node=>remaining.push(node));
    expect(remaining).toEqual([]);
    expect(g.evaluateSpotYield(SPOT,game.state)).toBe(before);
    g.buildAll(game.state);
    expect(g.getResources()).toEqual(oldOrder);
    expect(g.evaluateSpotYield(SPOT,game.state)).toBe(before);
  } finally {g.dispose();affector.dispose();}
});
