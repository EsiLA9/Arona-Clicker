import type { ShopSession } from '../controller/shop-session';
import type { ShopConfirmation } from '../../arona-clicker/contracts/economy/shop-query';
import type { ChatEntry, ChatTextEntry } from '../flow/flow-entry';
import type { WorkspaceLocation } from './workspace-router';

/** Mutually exclusive, temporary workspaces. Navigation owns their return location;
 * the ShopSession owns the basket, and replay history is independent of ordinary chat. */
export type WorkspaceReturnContext = WorkspaceLocation;
export type ShopReturnContext = WorkspaceLocation;

export interface ShopFeedEntry {
  kind: 'enter' | 'add' | 'remove' | 'checkout' | 'error' | 'cancel';
  text: string;
}

export interface ShopWorkspaceState {
  type: 'shop';
  spotId: string;
  shopId: string;
  session: ShopSession;
  displayedOffer?: { revision: number; confirmation: ShopConfirmation };
  /** Next view choice; the only basket remains session. */
  selectedEntryId?: string;
  rightMode?: 'detail' | 'basket';
  detailQuantity?: number;
  checkoutSubmitting?: boolean;
  checkoutUnconfirmed?: string;
  feed: ShopFeedEntry[];
  returnContext: ShopReturnContext;
  themeId: string;
}

export interface CharacterWorkspaceState {
  type: 'character';
  variantId: string;
  conversationVariantId: string | null;
  returnContext: ShopReturnContext;
}

export interface ContactsWorkspaceState {
  type: 'contacts';
  selectedVariantId: string | null;
  conversationVariantId: string | null;
  returnContext: WorkspaceReturnContext;
}

export interface StoryWorkspaceState {
  type: 'story';
  navPath: string[];
  subroute: 'overview' | 'archive';
  selectedEntryId: string | null;
  directoryEntryId?: string;
  conversationOwner: string | null;
  mode: 'overview' | 'playing';
  returnContext: WorkspaceReturnContext;
}

export interface StoryReplayState {
  /** Exact source directory for a confirmed independent replay; never persisted. */
  returnWorkspace?:StoryWorkspaceState;
  /** False for a formal channel: its entries reference the current conversation history. */
  isReplay?: boolean;
  entryId: string;
  owner: string | null;
  context?: import('../../data-services/contracts/story-node').StoryStartContext;
  replayId?: string;
  runId?: string;
  completed?: boolean;
  entries: ChatEntry[];
  chatTexts: ChatTextEntry[];
}

export interface OperationWorkspaceState {
  type: 'operation';
  runId: string;
  returnContext: WorkspaceReturnContext;
}

export type WorkspaceState = ShopWorkspaceState | CharacterWorkspaceState | ContactsWorkspaceState | StoryWorkspaceState | OperationWorkspaceState;
