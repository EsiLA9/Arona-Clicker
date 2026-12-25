import {renderFieldTripCultivation} from './field-trip-cultivation';
import {renderGearSlotCard} from './contacts';
import type { SemanticColumnSpec } from '../../columns/semantic-column';
import { createChatColumn, createContactsColumn, createCharacterColumn } from '../../columns';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type CharacterPanelState = Pick<PanelState, 'chatEntries' | 'chatTexts' | 'getUnread' | 'openingBanner' | 'sendGate' | 'storyGate' | 'studentChatTexts' | 'studentChats'>;

import type { CharacterWorkspaceState } from '../../workspace/workspace-state';
import { renderWorkspaceFrame } from '../shared/workspace-frame';
import type { WorkspaceFrameSpec } from '../../workspace/workspace-frame-contracts';
import { renderPanelHeaderRegion } from '../shared/tabs';

function tabs(ctx: UIContext, panel: 'left' | 'center' | 'right', title: string, back = false, toggle?:'story'|'training'): string {
  const content = back
    ? '<button class="ui-control ui-control--tab switch-tab active" data-character-workspace-leave data-workspace-back>← 返回游戏</button>'
    : `<span class="character-workspace__title">${ctx.escapeHtml(title)}</span>`;
  return renderPanelHeaderRegion(ctx, panel, `<div class="switch-tabs"><div class="switch-tabs-content">${content}${toggle?`<button type="button" class="ui-control ui-control--tab switch-tab" data-character-pane="${toggle}">${toggle==='training'?'行动牌与培养':'学生故事'}</button>`:''}</div></div>`);
}

function trainingColumn(ctx:UIContext,variantId:string,slot:'left'|'center'):SemanticColumnSpec{
  const gear=slot==='left',key=gear?'training-gear':'training-hand',title=gear?'装备':'行动牌';
  const body=gear?'<div class="gear-slots">'+(ctx.game.gearSystem.viewOf(ctx.game.state,variantId).map(row=>renderGearSlotCard(ctx,variantId,row)).join('')||'<p>没有可装备的槽位。</p>')+'</div>':renderFieldTripCultivation(ctx,variantId);
  return {key,definitionId:'character',bindingKey:variantId,slot,width:gear?'var(--workspace-left-width)':'var(--workspace-center-width)',role:key,workspaceOwner:'character',hostId:gear?'leftPanel.character.contacts':'centerPanel.character.story',themeScope:gear?'left.character.contacts':'center.character.story',surface:'panel',scroll:'content',className:'character-workspace__'+slot,
    header:tabs(ctx,slot,title,gear,!gear?'story':undefined),
    content:`<div data-character-owner="${ctx.escapeHtml(variantId)}" class="panel-body" data-scroll-owner="content-region">${body}</div>`,
    semanticRefresh:next=>trainingColumn(next,variantId,slot)};
}

/** 角色服务工作区：通讯录与学生故事共同接管中栏、右栏。 */
export function createCharacterWorkspaceFrame(ctx: UIContext, workspace: CharacterWorkspaceState, state: CharacterPanelState): WorkspaceFrameSpec {
  if(workspace.mode==='training'){
    return {id:'character',layout:{responsive:'single-column'},columns:[
      trainingColumn(ctx,workspace.variantId,'left'),trainingColumn(ctx,workspace.variantId,'center'),
      createCharacterColumn(ctx,{variantId:workspace.variantId,showGear:false,heading:tabs(ctx,'right','角色成长'),bodyClassName:'character-workspace__right-body panel-body',appearance:{key:'progression',width:'var(--workspace-right-width)',slot:'right',workspaceOwner:'character',role:'progression',hostId:'rightPanel.character.progression',themeScope:'right.character.progression',surface:'panel',className:'character-workspace__right',scroll:'content'}})
    ]};
  }
  const conversationId = workspace.conversationVariantId;
  const center = '<div class="character-workspace__empty panel-body"><p>选择一名学生开始查看她的故事。</p></div>';

  return { id: 'character',
    layout: { responsive: 'single-column' },
    columns: [createContactsColumn(ctx, { selectedVariantId: workspace.variantId, chats: state.studentChats, getUnread: state.getUnread, heading: tabs(ctx, 'left', '通讯录', true), bodyClassName: 'character-workspace__left-body', appearance: { key: 'contacts', width: 'var(--workspace-left-width)', slot: 'left', workspaceOwner: 'character', role: 'contacts', hostId: 'leftPanel.character.contacts', themeScope: 'left.character.contacts', surface: 'panel', className: 'character-workspace__left', scroll: 'content' } }),
      conversationId ? createChatColumn(ctx, { owner: conversationId, entries: conversationId ? state.studentChats[conversationId] ?? [] : state.chatEntries, chatTexts: conversationId ? state.studentChatTexts[conversationId] ?? [] : state.chatTexts, sendState: ctx.game.story.getSendState(conversationId ?? undefined), sendGate: state.sendGate, storyGate: state.storyGate, openingBanner: state.openingBanner, heading: tabs(ctx, 'center', conversationId ? '学生故事' : '学生详情',false,'training'), appearance: { key: 'story', width: 'var(--workspace-center-width)', slot: 'center', workspaceOwner: 'character', role: 'story', hostId: 'centerPanel.character.story', themeScope: 'center.character.story', surface: 'panel', className: 'character-workspace__center', scroll: 'none' } }) : { key: 'story', width: 'var(--workspace-center-width)', slot: 'center', workspaceOwner: 'character', role: 'story', hostId: 'centerPanel.character.story', themeScope: 'center.character.story', surface: 'panel', className: 'character-workspace__center', header: tabs(ctx, 'center', '学生详情',false,'training'), content: center, scroll: 'none' },
      createCharacterColumn(ctx, { variantId: workspace.variantId, heading: tabs(ctx, 'right', '角色成长'), bodyClassName: 'character-workspace__right-body panel-body', appearance: { key: 'progression', width: 'var(--workspace-right-width)', slot: 'right', workspaceOwner: 'character', role: 'progression', hostId: 'rightPanel.character.progression', themeScope: 'right.character.progression', surface: 'panel', className: 'character-workspace__right', scroll: 'content' } })]
  };
}

export function renderCharacterWorkspace(ctx: UIContext, workspace: CharacterWorkspaceState, state: CharacterPanelState): string {
  return renderWorkspaceFrame(ctx, createCharacterWorkspaceFrame(ctx, workspace, state));
}
