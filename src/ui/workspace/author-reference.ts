/** Candidate discovery and source precedence stay with the owning Provider. */
export interface ReferenceCandidate {
  value: string;
  label: string;
  inScope?: boolean;
  disabled?: boolean;
}

export const referenceFields = {
  startArea: { kind: 'area', required: false },
  startCharacter: { kind: 'variant', required: false },
  linkedStory: { kind: 'story', required: true },
} as const;

export function resolveReference<T extends ReferenceCandidate>(
  field: typeof referenceFields[keyof typeof referenceFields], id: string, rows: readonly T[], readOnly = false,
) {
  const matching = rows.filter(row => row.value === id);
  const scoped = matching.filter(row => row.inScope !== false);
  const enabled = scoped.filter(row => !row.disabled);
  const target = id && enabled.length === 1 ? enabled[0] : undefined;
  const status = !id ? 'empty' : !matching.length ? 'missing' : !scoped.length ? 'outside'
    : target ? 'ready' : 'ambiguous';
  return { id, kind: field.kind, status, target, label: target?.label ?? id,
    canNavigate: Boolean(target), canChoose: !readOnly && (id ? Boolean(target) : !field.required) } as const;
}
