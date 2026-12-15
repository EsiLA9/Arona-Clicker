import { expect, it } from 'vitest';
import type { LastAccepted } from '../../src/arona-clicker/contracts/runtime/step-retry';
import { decideStep, equalStepInput } from '../../src/arona-clicker/services/runtime/step-retry';

it('distinguishes identical, conflicting, expired and forbidden steps even at terminal state', () => {
  const accepted:LastAccepted<readonly(string|number)[],string> = {
    runId:'run-A',baseStep:2,afterStep:3,input:['scene','A','B'],operationId:'accepted',receipt:'exact result',
  };
  const owner = {runId:'run-A',currentStep:3,lastAccepted:accepted,open:false};
  const read = (baseStep:number,input:readonly(string|number)[] = ['scene','A','B'],runId = 'run-A') =>
    decideStep(owner,{runId,baseStep,input},equalStepInput);
  expect(read(2)).toEqual({kind:'replay',accepted});
  expect(read(2,['scene','B','A'])).toMatchObject({kind:'deny',reason:'StepConflict',currentStep:3});
  expect(read(2,['beat'])).toMatchObject({reason:'StepConflict'});
  expect(read(1)).toMatchObject({reason:'StepExpired'});
  expect(read(4)).toMatchObject({reason:'FutureStep'});
  expect(read(3)).toMatchObject({reason:'RunClosed'});
  expect(read(2,['scene','A','B'],'run-B')).toMatchObject({reason:'WrongRun'});
  expect(read(-1)).toMatchObject({reason:'InvalidStep'});
  expect(decideStep({...owner,open:true}, {...accepted,baseStep:3},equalStepInput)).toEqual({kind:'fresh'});
  expect(decideStep({...owner,open:true,currentStep:Number.MAX_SAFE_INTEGER}, {...accepted,baseStep:Number.MAX_SAFE_INTEGER},equalStepInput)).toMatchObject({reason:'StepExhausted'});
});
