import { expect, it } from 'vitest';
import { decodeSpotContent, encodeFunctionalityList, validateFunctionalityList } from '../../src/data-services/authoring/content-policy-dsl';
import type { SpotDef } from '../../src/data-services/contracts/world';

it('round-trips a Spot expedition entrance through the existing author collection codec', () => {
  const draft = {
    id: 'ruins', kind: 'mapEntry', mapId: 'gameplay-b:map:ruins-field-trip', mapEntryLabel: '废墟调查', requiresOwned: false,
  };
  expect(validateFunctionalityList([draft], 'functionalities')).toBeUndefined();
  const loaded = encodeFunctionalityList([draft]);
  expect(loaded).toEqual([{ ...draft, id: 'runtime:mapEntry:ruins' }]);
  const decoded = decodeSpotContent({ functionalities: loaded } as SpotDef);
  expect(decoded.unsupportedFunctionalityIds).toBeUndefined();
  expect(decoded.functionalities).toEqual([draft]);
});

it('rejects retired event entries and malformed route references at the field', () => {
  expect(validateFunctionalityList([{ id: 'ruins', kind: 'operationEntry' }], 'functionalities')?.path).toBe('functionalities[0].kind');
  expect(validateFunctionalityList([{ id: 'ruins', kind: 'mapEntry', mapId: 'base:area:foo' }], 'functionalities')?.path).toBe('functionalities[0].mapId');
  expect(validateFunctionalityList([{ id: 'ruins', kind: 'mapEntry', mapId: 'base:map:route', mapEntryLabel: '' }], 'functionalities')?.path).toBe('functionalities[0].mapEntryLabel');
});
