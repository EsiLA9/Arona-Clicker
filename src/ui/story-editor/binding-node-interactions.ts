export interface NodeInteractionPorts {
  handleSceneCard(root:HTMLElement,event:MouseEvent):void;
  updateLinkedStoryInput(field:HTMLInputElement):void;
  linkedStoryIsCurrent(field:HTMLInputElement):boolean;
}

/** Shared scene/reference interaction; NEO rows own all insertion and drag actions. */
export class StoryNodeInteractions {
  handlers(root:HTMLElement,ports:NodeInteractionPorts){
    const doubleClick = (event: MouseEvent) => ports.handleSceneCard(root, event);
    const linkedStoryComposition = (event: CompositionEvent) => {
      const field = event.target;
      if (field instanceof HTMLInputElement && field.hasAttribute('data-linked-story-query')) ports.updateLinkedStoryInput(field);
    };
    const linkedStoryFocus = (event: FocusEvent) => {
      const field = event.target;
      if (field instanceof HTMLInputElement && field.hasAttribute('data-linked-story-query')
        && !ports.linkedStoryIsCurrent(field)) field.select();
    };

    return {doubleClick,linkedStoryComposition,linkedStoryFocus};
  }
}
