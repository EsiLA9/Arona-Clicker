import type { UIContext } from '../runtime/context';
import type { StoryEditorState } from './model';
import { storyRelationsForView, storyRelationTarget, relationEntry, relationStory, sameStoryRelationTarget, storyRelationKey } from './relations-model';
import { buildStoryFlagCatalog, storyFlagNames, type StoryFlagUse } from './flag-catalog';
import { renderStoryEditorTarget, storyEditorTargetColor } from './target-view';
import { renderStoryIdentityInline } from '../components/story/story-identity';
import { authorStoryIssue } from './author-story-analysis';
import { storyEntryType } from '../../data-services/contracts/story-entry';

export function currentStoryFlagCatalog(ctx: UIContext, state: StoryEditorState) {
  return state.target ? buildStoryFlagCatalog(state, storyRelationsForView(ctx, state), storyRelationTarget(state,state.target)) : { uses: [], boundaries: [], missing: [] };
}

export function currentRelatedFlagCatalog(ctx: UIContext, state: StoryEditorState) {
  return state.target ? buildStoryFlagCatalog(state,storyRelationsForView(ctx, state),storyRelationTarget(state,state.target),true) : {uses:[],boundaries:[],missing:[]};
}
