export class RegistryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RegistryError';
  }
}

export function assertOnlyRegistryFields(
  value: Record<string, unknown>,
  allowedFields: readonly string[],
  path: string,
): void {
  const allowed = new Set(allowedFields);
  const extraField = Object.keys(value).find(field => !allowed.has(field));
  if (extraField !== undefined) {
    throw new RegistryError(`${path} 含合同外字段 "${extraField}"`);
  }
}
