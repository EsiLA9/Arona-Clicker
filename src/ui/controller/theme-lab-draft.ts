import {
  css, defaultRecipe, resolveScheme, roles, validateRecipe,
  type Ink, type Recipe, type SchemeInput, type Slot, type ThemeSpec,
} from '../../engine/theme-next';

export interface LabSurfaceDiagnostic {
  id: string;
  label: string;
  ink: Readonly<Record<string, Ink>>;
}

export const LAB_PALETTES = {
  blue: ['#3b82f6', '#70c7ed', '#a6b7e2'],
  yellow: ['#e2ad3f', '#bd773b', '#f6e1ad'],
  pink: ['#d65b91', '#9970c7', '#f5bece'],
  gray: ['#686f7a', '#98a2ae', '#cbd0d5'],
} as const;
export type LabPreset = keyof typeof LAB_PALETTES;

export function presetSlots(key: LabPreset): Slot[] {
  return LAB_PALETTES[key].map((hex, index) => ({
    id: 'recipe-' + (index + 1), color: {kind:'literal', hex},
    role: index === 0 ? 'primary' : index === 1 ? 'secondary' : 'accent',
  }));
}

/**
 * Projection only: do not mutate the running area's declaration, group or author draft.
 * Both comparison and live request use this exact function and the same input.
 * A user-edited palette replaces the declared palette/root anchor, not other local roles or surfaces.
 */
export function withRecipePalette<T extends SchemeInput>(input:T, palette?:readonly Slot[]):T {
  if (!palette?.length) return input;
  const roleSlots = palette.filter(s=>s.enabled!==false);
  const chosen = roleSlots.find(s=>s.role==='primary') ?? roleSlots[0];
  if (!chosen) return input;
  const local:ThemeSpec = {
    id: input.local?.id ?? 'lab-context',
    revision: input.local?.revision ?? 'lab-ephemeral',
    surfaces: input.local?.surfaces ?? [],
    omitCanvasBase: input.local?.omitCanvasBase ?? false,
    palette: palette.map(s=>({...s,color:{...s.color}})),
    roles: {...input.local?.roles,primary:{kind:'slot',id:chosen.id}},
  };
  // Surface/role references to slots already declared must remain resolvable. If they
  // conflict, the explicit source references win. Temporary IDs are scoped to this session.
  const requested = new Set(palette.map(s=>s.id));
  const originalSlots = [...(input.local?.palette??[])];
  for(const groupSlot of (input.local?.groupId ? input.groups?.get(input.local.groupId)?.palette : undefined)??[]) {
    if(!originalSlots.some(s=>s.id===groupSlot.id)) originalSlots.push(groupSlot);
  }
  const joined = [...local.palette,...originalSlots.filter(s=>!requested.has(s.id)).map(s=>({...s,role:undefined}))];
  return {...input,local:{...local,palette:joined}};
}

export class RecipeDraft {
  readonly baseline: Recipe = {...defaultRecipe};
  draft: Recipe = {...defaultRecipe};
  lastValid: Recipe = {...defaultRecipe};
  recipeRevision = 0;
  palette?: Slot[];
  selectedPalette: 'current' | LabPreset | 'custom' = 'current';
  livePreview = false;
  private nextSlot = 4;
  constructor() {}

  setParameter(key: Exclude<keyof Recipe,'version'>, value:number) {
    const next = {...this.draft,[key]:value};
    this.draft = next;
    const validation = validateRecipe(next);
    if (validation.ok) {
      this.lastValid = {...validation.value};
      this.recipeRevision++;
    }
    return validation;
  }

  selectPalette(key: 'current' | LabPreset) {
    this.selectedPalette = key;
    this.palette = key==='current'?undefined:presetSlots(key);
    this.recipeRevision++;
  }

  setSlot(index:number, hex:string) {
    if(!this.palette || !this.palette[index] || !/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    this.palette[index]={...this.palette[index],color:{kind:'literal',hex}};
    this.selectedPalette='custom';
    this.recipeRevision++;
  }
  addSlot() {
    if(!this.palette) this.palette=presetSlots('blue');
    this.palette.push({id:'recipe-'+this.nextSlot++,color:{kind:'literal',hex:'#8b9daf'}});
    this.selectedPalette='custom'; this.recipeRevision++;
  }
  removeSlot(index:number) {
    if(!this.palette || this.palette.length<2) return;
    this.palette.splice(index,1);
    this.selectedPalette='custom'; this.normalizeOrder();
  }
  moveSlot(index:number, delta:number) {
    if(!this.palette || index+delta<0 || index+delta>=this.palette.length) return;
    this.palette.splice(index+delta,0,this.palette.splice(index,1)[0]);
    this.selectedPalette='custom'; this.normalizeOrder();
  }
  private normalizeOrder() {
    this.palette=this.palette?.map((s,index)=>({...s,role:index===0?'primary':index===1?'secondary':index===2?'accent':undefined}));
    this.recipeRevision++;
  }

  reset() {
    this.draft={...this.baseline}; this.lastValid={...this.baseline};
    this.recipeRevision++; this.livePreview=false;
  }

  compare(input:SchemeInput) {
    const common=withRecipePalette(input,this.palette);
    return { input:common, baseline:resolveScheme(common,this.baseline), draft:resolveScheme(common,this.lastValid) };
  }

  export(input:SchemeInput, surfaces:readonly LabSurfaceDiagnostic[]) {
    const compared=this.compare(input);
    const summary = Object.fromEntries(roles.map(key=>[key,{
      value:css(compared.draft.roles[key].value), origin:compared.draft.roles[key].origin,
    }]));
    const declarations={local:compared.input.local,init:compared.input.init,groups:[...(compared.input.groups??new Map())]};
    const data={version:this.lastValid.version,recipeRevision:this.recipeRevision,recipe:this.lastValid,input:declarations,slots:this.palette,
      roles:summary,actualSurfaceDiagnostics:this.livePreview?surfaces:[]};
    // Plain data, no imported script evaluation or implicit file write.
    return 'export const themeRecipe = '+JSON.stringify(this.lastValid,null,2)+' as const;\n\nexport const themeRecipeReplay = '+JSON.stringify(data,null,2)+' as const;\n';
  }
}

