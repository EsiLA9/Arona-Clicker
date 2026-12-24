/** Authored palette vocabulary shared by declaration readers and theme derivation. No rendering inputs. */
export type ThemeNodeName =
  | 'primary' | 'primaryStrong' | 'bg' | 'bgAlt' | 'panel' | 'panelLight'
  | 'text' | 'muted' | 'line' | 'active' | 'highlight'
  | 'success' | 'warning' | 'danger' | 'accent' | 'playerBubble' | 'npcBubble';
export type ThemeReach = 'self' | 'group' | 'subtree';
export type Role = ThemeNodeName | 'icon' | 'edge';
export type PaletteRole = 'primary'|'secondary'|'accent'|'highlight'|'shadow'|'edge';
export type PaintColor = {kind:'literal';hex:string}|{kind:'slot';id:string};
export type Slot = Readonly<{id:string;color:PaintColor;role?:PaletteRole;enabled?:boolean}>;
export type PaletteSpecV2 = {version:2;entries:readonly Slot[]};
