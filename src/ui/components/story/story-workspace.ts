import { createChatColumn } from '../../columns';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type StoryPanelState = Pick<PanelState, 'chatEntries' | 'chatTexts' | 'openingBanner' | 'sendGate' | 'storyGate' | 'storyReplay' | 'studentChatTexts' | 'studentChats'>;

import type { StoryWorkspaceState } from '../../workspace/workspace-state';
import { renderStoryNavigation } from '../../columns';
import { renderStoryDirectoryEntryDetails, renderStoryDirectoryOverview, storyDirectoryTrail } from '../../columns/story-navigation';
import { renderWorkspaceFrame } from '../shared/workspace-frame';
import type { WorkspaceFrameSpec } from '../../workspace/workspace-frame-contracts';
import { renderWorkspaceTitlebar } from '../shared/workspace-titlebar';

function placeholder(detail: string): string {
  return '<div class="workspace-placeholder"><p>'
    + detail
    + '</p></div>';
}

export function createStoryWorkspaceFrame(
  ctx: UIContext,
  workspace: StoryWorkspaceState,
  state: StoryPanelState,
): WorkspaceFrameSpec {
  const owner = workspace.conversationOwner;
  const hasConversation = workspace.subroute === 'overview'
    && (workspace.selectedEntryId !== null || workspace.mode === 'playing');
  const directory = ctx.game.story.getStoryDirectory();
  const currentDirectory = storyDirectoryTrail(directory, workspace.navPath).at(-1);
  const directoryEntry = currentDirectory?.entries.find(row => row.id === workspace.directoryEntryId);
  const left = '<div class="story-workspace__navigation" data-scroll-owner="content-region">'
    + renderStoryNavigation(ctx, workspace.navPath, directory, directoryEntry?.id)
    + '</div>';
  const centerContent = workspace.subroute === 'archive'
    ? '<div class="story-workspace__archive">'
      + '<div class="workspace-placeholder"><h2>故事档案</h2><p>档案内容将在 Records Service 或 Story 子路由中继续设计。</p>'
      + '<button type="button" class="toolbar-button" data-story-archive-back>返回故事</button></div></div>'
    : renderStoryDirectoryOverview(ctx, currentDirectory);
  const right = directoryEntry && workspace.subroute === 'overview' ? renderStoryDirectoryEntryDetails(ctx, directoryEntry, currentDirectory) : placeholder(
        workspace.selectedEntryId
          ? '当前故事的详情与辅助信息将在此 Workspace 内继续设计。'
          : '故事详情、档案和统计的归属正在规划中。',
      );

  return { id: 'story',
    layout: { responsive: 'single-column' },
    columns: [{ key: 'navigation', width: 'var(--workspace-left-width)',
        slot: 'left',
        role: 'navigation',
        workspaceOwner: 'story',
        hostId: 'leftPanel.service.story.navigation',
        themeScope: 'left.story.navigation',
        surface: 'panel',
        className: 'story-workspace__left',
        header: renderWorkspaceTitlebar(ctx, 'left', '故事导航', 'data-story-workspace-leave'),
        content: left,
        scroll: 'content',
      },
      hasConversation && workspace.subroute !== 'archive' ? createChatColumn(ctx, { owner: owner, entries: state.storyReplay?.entryId === workspace.selectedEntryId && state.storyReplay.replayId ? state.storyReplay.entries : owner ? state.studentChats[owner] ?? [] : state.chatEntries, chatTexts: state.storyReplay?.entryId === workspace.selectedEntryId && state.storyReplay.replayId ? state.storyReplay.chatTexts : owner ? state.studentChatTexts[owner] ?? [] : state.chatTexts, sendState: state.storyReplay?.entryId === workspace.selectedEntryId && state.storyReplay.replayId ? ctx.game.story.getReplaySendState(state.storyReplay.replayId) : ctx.game.story.getSendState(owner ?? undefined), sendGate: state.sendGate, storyGate: state.storyGate, openingBanner: state.openingBanner, replayId: state.storyReplay?.entryId === workspace.selectedEntryId ? state.storyReplay.replayId : undefined, readOnly: state.storyReplay?.entryId === workspace.selectedEntryId && state.storyReplay.completed === true, heading: renderWorkspaceTitlebar(ctx, 'center', '故事内容'), appearance: { key: 'primary', width: 'var(--workspace-center-width)', slot: 'center', role: 'primary', workspaceOwner: 'story', hostId: 'centerPanel.service.story.main', themeScope: 'center.story.main', surface: 'panel', className: 'story-workspace__center', scroll: 'none' } }) : { key: 'primary', width: 'var(--workspace-center-width)',
        slot: 'center',
        role: 'primary',
        workspaceOwner: 'story',
        hostId: 'centerPanel.service.story.main',
        themeScope: 'center.story.main',
        surface: 'panel',
        className: 'story-workspace__center',
        header: renderWorkspaceTitlebar(ctx, 'center', '故事内容'),
        content: centerContent,
        scroll: 'content',
      },
      { key: 'inspector', width: 'var(--workspace-right-width)',
        slot: 'right',
        role: 'inspector',
        workspaceOwner: 'story',
        hostId: 'rightPanel.service.story.inspector',
        themeScope: 'right.story.inspector',
        surface: 'panel',
        className: 'story-workspace__right',
        header: renderWorkspaceTitlebar(ctx, 'right', '故事详情'),
        content: right,
        scroll: 'content',
      }]
  };
}

export function renderStoryWorkspace(
  ctx: UIContext,
  workspace: StoryWorkspaceState,
  state: StoryPanelState,
): string {
  return renderWorkspaceFrame(ctx, createStoryWorkspaceFrame(ctx, workspace, state));
}
