import { WorkingDefinitionCreationError } from '../../data-services/datapack/working-definitions';

export function clearCreationFeedback(root: ParentNode, status: HTMLElement): void {
  for (const field of root.querySelectorAll('[aria-invalid="true"][data-creation-field]')) field.removeAttribute('aria-invalid');
  status.hidden = true;
  status.textContent = '';
}

export function showCreationFeedback(root: ParentNode, status: HTMLElement, error: unknown): void {
  status.textContent = error instanceof Error ? error.message : String(error);
  status.hidden = false;
  if (error instanceof WorkingDefinitionCreationError) {
    const field = [...root.querySelectorAll<HTMLElement>('[data-creation-field]')]
      .find(input => input.dataset.creationField === error.field.split('.')[0]);
    field?.setAttribute('aria-invalid','true');
    field?.focus();
  }
}
