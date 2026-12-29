import {describe,expect,it} from 'vitest';
import {interactionAvailability as decide} from '../../src/engine/visibility/interaction-availability';

describe('one public result per action, never a node-wide permission', () => {
  const known={exists:true,disclosed:true};
  it.each([
    [{exists:false},'hidden'], [{disclosed:false,authorized:true},'hidden'],
    [{authorized:false},'disabled'], [{conditionMet:false},'disabled'],
    [{conditionMet:false,hideOnConditionFailure:true},'hidden'],
    [{domainFailure:'NoRoute'},'disabled'], [{},'available'],
  ] as const)('facts %j → %s', (extra,state) => {
    expect(decide({...known,...extra}).state).toBe(state);
  });
  it.each(['InsufficientResource','NotAdjacent','Locked','NotAuthorized'])('does not publish %s unless disclosed',reason=>{
    expect(decide({...known,domainFailure:reason})).toEqual({state:'disabled',reason:'Unavailable'});
    expect(decide({...known,domainFailure:reason,reasonDisclosed:true})).toEqual({state:'disabled',reason});
  });
  it('revoking one source cannot lock the other action or remove its host',()=>{
    const project=(supplied:boolean,pass:boolean)=>({node:'station',actions:[
      decide({...known,exists:supplied}),decide({...known,conditionMet:pass}),
    ].filter(a=>a.state!=='hidden')});
    expect(project(true,false).actions.map(a=>a.state)).toEqual(['available','disabled']);
    expect(project(false,false)).toEqual({node:'station',actions:[{state:'disabled',reason:'Unavailable'}]});
  });
});
