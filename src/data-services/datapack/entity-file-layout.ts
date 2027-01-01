import { declarationKey } from './declarations';
import { validateAuthorPaths } from './pack-file-storage';
import { normalizeProjectPath } from './source-snapshot';
import { DATAPACK_LIST_FIELDS, DATAPACK_SINGLETON_FIELDS, isListField, isSingletonField, parseFragmentValue, type DatapackListField, type DatapackSingletonField } from './fragment-parser';

const directories: Partial<Record<DatapackListField, string>> = {
  inits: 'world/inits', areas: 'world/areas', spots: 'world/spots', maps: 'world/maps', areaMaps: 'world/area-maps',
  stories: 'story/stories', activeStories: 'story/entries/active', passiveStories: 'story/entries/passive',
  passivePools: 'story/pools', storyDirectories: 'story/directories', themes: 'visual/themes', views: 'visual/views',
};
export const configPaths: Readonly<Record<DatapackSingletonField | 'extras', string>> = {
  gearConfig: 'config/gear.json', characterPersistConfig: 'config/character-persist.json',
  affectionConfig: 'config/affection.json', extras: 'config/extras.json',
};

export function entityFileDirectory(table: DatapackListField): string { return directories[table] ?? table; }

export function entityFilePath(table: DatapackListField, id: string, _modName?: string): string {
  // Encode the full declaration identity, including type and case, without changing its value.
  const filename = encodeURIComponent(id).replace(/%[0-9A-F]{2}|[A-Z.!'()*~]/g,
    token => token.startsWith('%') ? token : '%' + token.charCodeAt(0).toString(16).toUpperCase())
    .replace(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i, value => `%${value.charCodeAt(0).toString(16)}${value.slice(1)}`);
  if (!filename || filename.length > 250) throw new Error('Invalid entity filename: '+id);
  return `${entityFileDirectory(table)}/${filename}.json`;
}

export function planEntityFragments(datapack: object): {path:string;value:Record<string,unknown>}[] {
  const raw = datapack as Record<string,unknown>;
  const unsupported = Object.keys(raw).filter(field => raw[field] !== undefined
    && !['name','version','modName','extras'].includes(field) && !isListField(field) && !isSingletonField(field));
  if (unsupported.length) throw new Error(`解析记录含无法分册的字段：${unsupported.sort().join('、')}。`);
  const fragments: {path:string;value:Record<string,unknown>}[] = [];
  for (const table of DATAPACK_LIST_FIELDS) {
    const rows = raw[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new Error('Invalid declaration list: ' + table);
    for (const row of rows) {
      const key = declarationKey(table,row);
      if (!key) throw new Error('Missing declaration identity: ' + table);
      fragments.push({path:entityFilePath(table,key),value:{[table]:[row]}});
    }
  }
  for (const table of [...DATAPACK_SINGLETON_FIELDS,'extras'] as const) {
    const value = raw[table];
    if (value === undefined || table === 'extras' && !Object.keys(value as object).length) continue;
    fragments.push({path:configPaths[table],value:{[table]:value}});
  }
  validateAuthorPaths(fragments.map(file=>normalizeProjectPath(file.path).normalize('NFC').toLowerCase()));
  for (const file of fragments) parseFragmentValue(file.path,file.value);
  return fragments;
}

export function validateEntityFile(path: string, raw: unknown, modName: string, requireCanonical = true): void {
  const entries = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : [];
  const [[table, value] = []] = entries;
  if (entries.length === 1 && typeof table === 'string') {
    const config = Object.prototype.hasOwnProperty.call(configPaths, table)
      ? configPaths[table as keyof typeof configPaths] : undefined;
    if (config && value && typeof value === 'object' && !Array.isArray(value)) {
      if (!requireCanonical || path === config) return;
      throw new Error(`全包配置 ${table} 应保存到 ${config}。`);
    }
    if (isListField(table) && Array.isArray(value) && value.length === 1) {
      const id = declarationKey(table,value[0]);
      if (typeof id === 'string' && id.length > 0) {
        const expected = entityFilePath(table, id, modName);
        if (!requireCanonical || path === expected) return;
        throw new Error(`声明 ${id} 应保存到 ${expected}。`);
      }
    }
  }
  throw new Error('每个实体文件须包含一条带 ID 的声明，全包配置须位于 config/。');
}
