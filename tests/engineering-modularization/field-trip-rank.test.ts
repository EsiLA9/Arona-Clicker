import {describe,expect,it} from 'vitest';
import {ruinsFieldTrip as def} from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import {tripCardRank,tripRankedActions} from '../../src/arona-clicker/contracts/map/field-trip-rank';
import {beginFieldTrip,advanceFieldTrip,chooseFieldTripCard,chooseFieldTripTarget,checkFieldTripSave} from '../../src/arona-clicker/services/map/field-trip';
import {validateFieldTrip} from '../../src/data-services/validation/field-trip';

const strike=def.cards.find(c=>c.id==='strike')!;
const aim=def.cards.find(c=>c.id==='aim-shot')!;
const seat={characterId:'shiroko',variantId:'shiroko',name:"base:variant:shiroko",cards:['strike','inspect']};
const verify=(value:unknown)=>validateFieldTrip(value,'ruins',new Set(['shiroko','hoshino','serika','yuuka','iori']));

describe('authored field trip card grade',()=>{
  it('weights current six stats, caps authored curves, leaves unknown and fixed cards unchanged',()=>{
    expect(tripCardRank(strike,[100,600,0,0,0,0])).toMatchObject({value:450,index:4,grade:'B',parts:[{stat:1,weight:70},{stat:0,weight:30}]});
    expect(tripCardRank(aim,[900,900,900,900,900,900])).toMatchObject({index:4,maxIndex:4,grade:'B'});
    expect(tripRankedActions(aim,8)).toEqual(aim.actions);
    expect(tripCardRank(strike).index).toBe(-1);
    expect(tripRankedActions(strike,-1)).toBe(strike.actions);
    const rest=def.cards.find(c=>c.id==='rest')!;
    expect(tripRankedActions(rest,8)).toBe(rest.actions);
    for(const card of def.cards)expect(tripRankedActions(card,tripCardRank(card,def.party.stats).index)).toEqual(card.actions);
  });
  it('picker, save restore and actual round use the same seat grade without rerolling',()=>{
    const first=def.locations[0].scenes[0];
    const route={...def,locations:[{...def.locations[0],scenes:[
      {...first,units:[{...first.units[0],unit:{...first.units[0].unit!,hp:50},cardIds:[]},first.units[1]]},...def.locations[0].scenes.slice(1)
    ]},...def.locations.slice(1)]};
    for(const [stats,amount] of [[undefined,6],[[0,0,0,0,0,0],2],[[800,800,800,800,800,800],12]] as const){
      let run=beginFieldTrip(route,'ruins','rank',[{...seat,stats}],23);
      const slot=run.hand.find(c=>c.ownerId==='party:shiroko')!;
      if(slot.actionId!=='strike'){
        expect(slot.replacements.find(c=>c.actionId==='strike')?.effectText).toContain(String(amount));
        run=chooseFieldTripCard(route,run,run.revision,slot.id,'strike');
      }
      const gate=run.actors.find(a=>a.specId==='gate')!;
      run=chooseFieldTripTarget(route,run,run.revision,slot.id,gate.id);
      expect(run.hand.find(c=>c.id===slot.id)?.effectText).toContain(String(amount));
      const save=structuredClone(run);
      save.hand.find(c=>c.id===slot.id)!.effectText='stale';
      const restored=checkFieldTripSave(route,save);
      expect(restored).toEqual(run);
      const next=advanceFieldTrip(route,restored,restored.revision);
      const receipt=next.lastRound!.steps.find(s=>s.cardId===slot.id)!;
      expect(receipt.changes.find(c=>c.id===gate.id)?.after.hp).toBe(50-amount);
      expect(next.actors.find(a=>a.id===gate.id)?.hp).toBe(50-amount);
    }
  });
  it('rejects invalid grade weights, cap and energy/action references at the declaration boundary',()=>{
    expect(()=>verify(def)).not.toThrow();
    const invalid=(card:unknown)=>({...def,cards:[card,...def.cards.slice(1)]});
    for(const weights of [[100],[100,1,0,0,0,0],[101,-1,0,0,0,0]])expect(()=>verify(invalid({...strike,rank:{weights}}))).toThrow('rank.weights');
    for(const scale of [{actionIndex:1,amounts:[1]},{actionIndex:0,amounts:[]},{actionIndex:0,amounts:Array(10).fill(1)},{actionIndex:0,amounts:[1,-1]}])
      expect(()=>verify(invalid({...strike,rank:{weights:strike.rank!.weights,scale}}))).toThrow('rank.scale');
    expect(()=>verify(invalid({...strike,actions:[{type:'recover',resource:'sCost',target:'self',amount:1}]}))).toThrow('rank.scale.actionIndex');
  });
});
