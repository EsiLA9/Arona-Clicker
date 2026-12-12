import { isListField, type DatapackListField, type DatapackSingletonField } from './fragment-parser';

const directories: Partial<Record<DatapackListField, string>> = {
  inits: 'world/inits', areas: 'world/areas', spots: 'world/spots', maps: 'world/maps', areaMaps: 'world/area-maps',
  stories: 'story/stories', activeStories: 'story/entries', passiveStories: 'story/entries',
  passivePools: 'story/pools', storyDirectories: 'story/directories',
};
export const configPaths: Readonly<Record<DatapackSingletonField | 'extras', string>> = {
  gearConfig: 'config/gear.json', characterPersistConfig: 'config/character-persist.json',
  affectionConfig: 'config/affection.json', extras: 'config/extras.json',
};

export function entityFileDirectory(table: DatapackListField): string { return directories[table] ?? table; }

export function entityFilePath(table: DatapackListField, id: string, modName: string): string {
  const name = id.startsWith(`${modName}:`) ? id.split(':').slice(2).join(':') || id : id;
  const filename = encodeURIComponent(name).replace(/\./g, '%2E')
    .replace(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i, value => `%${value.charCodeAt(0).toString(16)}${value.slice(1)}`);
  return `${entityFileDirectory(table)}/${filename}.json`;
}

export function validateEntityFile(path: string, raw: unknown, modName: string): void {
  const entries = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : [];
  const [[table, value] = []] = entries;
  if (entries.length === 1 && typeof table === 'string') {
    const config = Object.prototype.hasOwnProperty.call(configPaths, table)
      ? configPaths[table as keyof typeof configPaths] : undefined;
    if (config && value && typeof value === 'object' && !Array.isArray(value)) {
      if (path === config) return;
      throw new Error(`全包配置 ${table} 应保存到 ${config}。`);
    }
    if (isListField(table) && Array.isArray(value) && value.length === 1) {
      const id = value[0]?.id ?? value[0]?.resourceId;
      if (typeof id === 'string' && id.length > 0) {
        const expected = entityFilePath(table, id, modName);
        if (path === expected) return;
        throw new Error(`声明 ${id} 应保存到 ${expected}。`);
      }
    }
  }
  throw new Error('每个实体文件须包含一条带 ID 的声明，全包配置须位于 config/。');
}
