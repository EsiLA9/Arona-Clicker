import book from './assets/book.svg?raw';
import clapperboard from './assets/clapperboard.svg?raw';

export type EditorEntryIconType = 'active' | 'passive';
export type EditorWorldIconType = 'init' | 'area' | 'spot';

function svgBody(asset: string): string {
  return asset.slice(asset.indexOf('>') + 1, asset.lastIndexOf('</svg>'));
}

const entryLetters: Record<EditorEntryIconType, string> = {
  active: 'm15.9 20.9 2.3-5.4 2.3 5.4m-3.9-1.7h3.2',
  passive: 'M16.4 20.9v-5.4h2a1.5 1.5 0 0 1 0 3h-2',
};

const artwork = new Map<string, string>([
  ['directory', '<path d="M3 4.5h7.5l2 2h8a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 19V6a1.5 1.5 0 0 1 1-1.5Zm.8 2v12.2h16.4V8.3h-8.4l-2-1.8Z"/>'],
  ['document', '<path d="M6 3h8.2L20 8.8V21H4V3Zm0 2v14h12V10h-5V5Zm9 1.2V8h1.8Z"/>'],
  ['story', svgBody(book)],
  ['entry', svgBody(clapperboard)],
  ['init', '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>'],
  ['area', '<path d="m2.5 19 6.7-10 3.1 4.2L16 6l5.5 13zM7.3 12l1.9 1.5 2-1.8M14.2 9.5l1.8 1.7 1.8-1.7"/>'],
  ['spot', '<path d="m2.5 11.5 9.5-8 9.5 8M5 10v10h14V10m-9 10v-6h4v6"/>'],
]);

export function renderEditorEntityIcon(kind: string | undefined, entryType?: EditorEntryIconType): string {
  const body = kind && artwork.get(kind);
  if (!body) return '';
  const badge = kind === 'entry' && entryType
    ? `<g class="editor-entity-icon__badge" data-entry-type="${entryType}"><rect x="13.4" y="13" width="9.6" height="10.2" rx="2.3"/><path d="${entryLetters[entryType]}"/></g>`
    : '';
  return `<svg class="editor-entity-icon" data-entity-icon="${kind}" viewBox="0 0 24 24" aria-hidden="true"><g class="editor-entity-icon__art" fill-rule="evenodd">${body}</g>${badge}</svg>`;
}

// All tree controls share the same 24px coordinate system. A single radial
// tooth profile gives the gear eight identical teeth around its centered bore.
const gearOutline = Array.from({ length: 8 }, (_, tooth) =>
  ([[-22.5, 7.8], [-12, 7.8], [-9, 10], [9, 10], [12, 7.8]] as const).map(([offset, radius]) => {
    const angle = (tooth * 45 + offset - 90) * Math.PI / 180;
    return `${(12 + radius * Math.cos(angle)).toFixed(3)} ${(12 + radius * Math.sin(angle)).toFixed(3)}`;
  })
).flat().join(' L');
const directoryControls = {
  expand: '<path d="m8 4 8 8-8 8"/>',
  gear: `<path d="M${gearOutline}Z"/><circle cx="12" cy="12" r="3.3"/>`,
} as const;
export function renderEditorDirectoryIcon(kind: keyof typeof directoryControls): string {
  return `<svg class="${kind === 'expand' ? 'editor-directory-chevron' : 'editor-directory-gear'}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${directoryControls[kind]}</svg>`;
}
