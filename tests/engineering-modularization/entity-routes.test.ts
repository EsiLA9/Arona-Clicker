import { expect, it } from 'vitest';
import { DATAPACK_LIST_FIELDS, DATAPACK_SINGLETON_FIELDS } from '../../src/data-services/datapack/fragment-parser';
import { entityFields, entityRoute } from '../../src/ui/workspace/entity-routes';

it('routes every persisted table exactly once without registering query aliases', () => {
  expect(entityFields.map(x => x.table).sort()).toEqual([...DATAPACK_LIST_FIELDS, ...DATAPACK_SINGLETON_FIELDS, 'extras'].sort());
  expect(entityRoute('resourceDefinitions')?.identity).toBe('resourceId');
  expect(entityRoute('gearConfig')?.identity).toBe('config');
  expect(entityRoute('storyEntries')).toBeUndefined();
});
