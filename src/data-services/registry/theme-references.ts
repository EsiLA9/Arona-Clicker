import type { ThemeDef } from '../../engine/types/theme';
import type { Datapack } from '../contracts/datapack';
import type { ThemeDeclaration, ColorGroupDef } from '../contracts/color';
import type { EntityPresentationDef } from '../contracts/entity-presentation';
import { resolveThemeDeclarations } from './play-theme';
import { RegistryError } from '../validation/registry-error';

export const themeOwnerTables = ['inits', 'areas', 'spots', 'enhancements', 'characterVariants', 'shops', 'colorEquipments'] as const;
type ThemeFields = { theme?: ThemeDef; themeId?: string };
type ThemeOwner = ThemeFields & { id: string; presentation?: EntityPresentationDef };

function checkThemeFields(fields: ThemeFields | undefined, label: string, known: ReadonlyMap<string, ThemeDeclaration>) {
  if (fields?.themeId === undefined) return;
  if (typeof fields.themeId !== 'string' || !fields.themeId.trim() || fields.theme !== undefined) {
    throw new RegistryError(label + ': themeId must be a non-empty ID, without an inline theme.');
  }
  if (!known.has(fields.themeId)) throw new RegistryError(label + ': unknown theme ' + fields.themeId);
}

/** Validate the raw author declarations; effective projections never enter this check. */
export function authoredThemeFields(pack: Datapack) {
  const rows: {fields: ThemeFields | undefined; label: string}[] = [];
  for (const table of themeOwnerTables) for (const row of pack[table] ?? []) {
    const owner = row as ThemeOwner;
    const label = table + '/' + owner.id;
    rows.push({fields:owner,label}, {fields:owner.presentation?.default,label:label+'/presentation/default'});
    for (const option of owner.presentation?.additions ?? []) rows.push({fields:option.override,label:label+'/presentation/'+option.id});
  }
  for(const map of pack.areaMaps??[])rows.push({fields:map,label:'areaMaps/'+map.id});
  return rows;
}

export function validateThemeDeclarations(pack: Datapack, prior: ReadonlyMap<string, ThemeDeclaration>, priorGroups:ReadonlyMap<string,ColorGroupDef>) {
  const known = new Map(prior);
  for (const def of pack.themes ?? []) {
    if ((!def.theme && !def.baseThemeId && !def.colorId) || def.theme!==undefined && (!def.theme || typeof def.theme !== 'object' || Array.isArray(def.theme))
        || def.baseThemeId!==undefined && (typeof def.baseThemeId !=='string'||!def.baseThemeId.trim())
        || def.colorId!==undefined && (typeof def.colorId!=='string'||!def.colorId.trim())
        || def.colorId!==undefined && def.theme?.colorGroupId!==undefined
        || Object.keys(def).some(key => !['id','theme','baseThemeId','colorId'].includes(key))) {
      throw new RegistryError('Invalid Theme declaration: ' + def.id);
    }
    known.set(def.id, def);
  }
  const groups=new Map(priorGroups);for(const group of pack.colorGroups??[])groups.set(group.id,group);
  resolveThemeDeclarations(known,groups);
  for (const {fields,label} of authoredThemeFields(pack)) checkThemeFields(fields,label,known);
}

function project<T extends ThemeFields>(fields: T, known: ReadonlyMap<string, ThemeDeclaration>): T {
  if (!fields.themeId) return fields;
  const theme = known.get(fields.themeId)?.theme;
  if (!theme) return fields; // Incomplete author-scoped previews remain readable; strict Registry load validates first.
  return { ...fields, theme };
}

/** The compiler owns this detached projection. Raw author records keep only themeId. */
export function projectThemeOwner<T extends ThemeOwner>(owner: T, known: ReadonlyMap<string, ThemeDeclaration>): T {
  const row = project(owner, known);
  const old = row.presentation;
  if (!old) return row;
  const base = old.default ? project(old.default, known) : undefined;
  const additions = old.additions?.map(option => {
    const override = project(option.override, known);
    return override === option.override ? option : { ...option, override };
  });
  if (base === old.default && additions?.every((option, i) => option === old.additions![i]) !== false) return row;
  return { ...row, presentation: { ...old, ...(base ? { default: base } : {}), ...(additions ? { additions } : {}) } };
}
