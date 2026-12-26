// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { StoryAuthoringPreviewProjection } from '../../../src/arona-clicker/contracts/runtime/story-authoring';
import { renderUIHost,refreshLegacyHostVisual } from '../../../src/ui/presentation/presentation-service';
import { renderWorkspaceColumn, syncWorkspaceSlotIntent } from '../../../src/ui/components/shared/workspace-frame';
import { renderPanelTabsRegion } from '../../../src/ui/components/shared/tabs';
import { renderHeaderButton } from '../../../src/ui/components/shared/header';
import { renderChatEntry, renderChatTexts, renderStoryClickAppearance } from '../../../src/ui/components/story/story';
import { refreshPreviewLegacyTheme } from '../../../src/ui/story-editor/preview-view';

function context(next=false) {
  const backgroundForHost=vi.fn(()=>({layers:[{kind:'solid',value:'#123456',opacity:1}],cornerRadius:19,skewXDeg:0}));
  const presentationHostState=vi.fn(()=>({textColorMode:'auto',source:'auto'}));
  const ctx={next:next?{}:undefined,escapeHtml:(s:string)=>s,presentation:{hasHost:()=>true},
    backgroundForHost,presentationHostState,textColorModeForHost:()=> 'auto',
    hoverTextColorModeForHost:()=> 'auto',game:{pics:{urlOf:()=>undefined,defOf:()=>undefined}}} as unknown as UIContext;
  return {ctx,backgroundForHost,presentationHostState};
}
function dom(markup:string) {
  const root=document.createElement('div');
  root.innerHTML=markup;
  return root;
}
// Test the actual shared host operation directly, not the retired page-wide adapter.
function refreshPresentationHostElementsIn(root:ParentNode,ctx:UIContext){
  root.querySelectorAll<HTMLElement>('[data-theme-host-id]').forEach(host=>refreshLegacyHostVisual(ctx,host));
}

describe('0750 template ownership boundaries',()=>{
  for (const next of [false,true]) it('does not give the same hostId painting rights without an explicit surface, Next='+next,()=>{
    const {ctx,backgroundForHost,presentationHostState}=context(next);
    const spec={hostId:'rightPanel.spot',slot:'right' as const,content:'<button>Keep</button>'};
    const root=dom(renderWorkspaceColumn(ctx,{...spec,key:'plain',surface:'none'},'test')+
      renderWorkspaceColumn(ctx,{...spec,key:'visible',surface:'panel'},'test'));
    const plain=root.querySelector<HTMLElement>('[data-column-key="plain"]')!;
    const panel=root.querySelector<HTMLElement>('[data-column-key="visible"]')!;
    expect(plain.dataset.uiHostIntent).toBe('structure');
    expect(plain.classList.contains('presentation-host-target')).toBe(false);
    expect(plain.querySelector(':scope > .presentation-host-background')).toBeNull();
    expect(plain.style.length).toBe(0);
    expect(panel.dataset.uiHostIntent).toBe('panel');
    expect(panel.dataset.uiHostFallback).toBe('rightPanel');
    expect(panel.classList.contains('panel')).toBe(true);
    expect(Boolean(panel.querySelector(':scope > .presentation-host-background'))).toBe(!next);
    backgroundForHost.mockClear();
    presentationHostState.mockClear();
    const only=dom(renderUIHost(ctx,{hostId:'rightPanel',content:'content'}));
    expect(only.querySelector('[data-ui-host-intent="structure"]')).not.toBeNull();
    expect(backgroundForHost).not.toHaveBeenCalled();
    expect(presentationHostState).not.toHaveBeenCalled();
    if(!next){
      refreshPresentationHostElementsIn(root,ctx);
      expect(plain.querySelector(':scope > .presentation-host-background')).toBeNull();
      expect(panel.querySelectorAll(':scope > .presentation-host-background')).toHaveLength(1);
      expect(plain.style.length).toBe(0);
    }
  });

  it('changes the workspace slot intent in place, without replacing inputs or IDs',()=>{
    const {ctx}=context();
    const root=dom(renderWorkspaceColumn(ctx,{hostId:'rightPanel.spot',surface:'panel',slot:'right',themeScope:'right.spot',content:'<input value="keep">'},'test'));
    const panel=root.firstElementChild as HTMLElement;
    const input=panel.querySelector('input')!;
    const slot=panel.querySelector<HTMLElement>('.workspace-column__slot')!;
    const id=panel.dataset.columnInstance;
    panel.style.position='sticky';
    slot.dataset.workspaceSurface='none';
    expect(syncWorkspaceSlotIntent(slot)).toBe(panel);
    refreshPresentationHostElementsIn(root,ctx);
    expect(panel.dataset.uiHostIntent).toBe('scope');
    expect(panel.dataset.uiHostFallback).toBeUndefined();
    expect(panel.classList.contains('presentation-host-target')).toBe(false);
    expect(panel.querySelector(':scope > .presentation-host-background')).toBeNull();
    expect(panel.style.position).toBe('sticky');
    expect(panel.querySelector('input')).toBe(input);
    slot.dataset.workspaceSurface='panel';
    expect(syncWorkspaceSlotIntent(slot)).toBe(panel);
    refreshPresentationHostElementsIn(root,ctx);
    expect(panel.dataset.uiHostIntent).toBe('panel');
    expect(panel.dataset.uiHostFallback).toBe('rightPanel');
    expect(panel.dataset.columnInstance).toBe(id);
    expect(panel.querySelectorAll(':scope > .presentation-host-background')).toHaveLength(1);
    expect(panel.style.position).toBe('sticky');
    expect(panel.querySelector('input')).toBe(input);
  });

  for (const next of [false,true]) it('keeps actual tab and button surfaces but not their inner arrangement or narration, Next='+next,()=>{
    const {ctx}=context(next);
    const root=dom(renderPanelTabsRegion(ctx,'left',[{id:'a',label:'A'},{id:'b',label:'B'}],'a')+
      renderHeaderButton(ctx,{id:'theme-palette-btn',content:'Palette'})+
      renderChatEntry(ctx,{kind:'narration',text:'plain'})+
      renderChatTexts(ctx,[{id:'p',x:.5,y:.5,align:'center',timestamp:1,talklet:{kind:'narration',text:'overlay'}}],{preview:true}));
    expect(root.querySelector('.panel-tabs-region')?.getAttribute('data-ui-host-intent')).toBe('tabs');
    expect(root.querySelectorAll('.switch-tab[data-ui-host-intent="tab"]')).toHaveLength(2);
    expect(root.querySelector('.switch-tabs-content')?.hasAttribute('data-ui-host-intent')).toBe(false);
    expect(root.querySelector('#theme-palette-btn')?.getAttribute('data-ui-host-intent')).toBe('palette-button');
    expect(root.querySelectorAll('.chat-narration-text[data-ui-host-intent="body"]')).toHaveLength(2);
    expect(root.querySelectorAll('.chat-narration-text .presentation-host-background')).toHaveLength(0);
  });

  it('keeps author fixed text and explicit backing on both narration paths and preserves only declared bubble/choice parts',()=>{
    const {ctx}=context();
    const style={color:'#ffffff',backgroundColor:'#172033'};
    const root=dom(renderChatEntry(ctx,{kind:'narration',text:'styled',performance:{style}})+
      renderChatTexts(ctx,[{id:'p',x:.5,y:.5,align:'center',timestamp:1,talklet:{kind:'narration',text:'styled overlay'},style}],{preview:true}));
    expect(root.querySelectorAll('.chat-narration-text[data-ui-host-intent="fixed-content"][data-ui-host-backing="unknown"]')).toHaveLength(2);
    for(const el of root.querySelectorAll<HTMLElement>('.chat-narration-text')){
      expect(el.dataset.uiHostFixedInk).toBe('#ffffff');
      expect(el.style.color).not.toBe('');
      expect(el.style.background).not.toBe('');
    }
    const bubbleRoot=dom(renderChatEntry(ctx,{kind:'talk',text:'styled talk',noAvatar:true,performance:{style}}));
    const bubble=bubbleRoot.querySelector<HTMLElement>('.chat-bubble')!;
    expect(bubble.dataset.uiHostIntent).toBe('npc-bubble');
    expect(bubble.dataset.uiHostFixedParts?.split(' ')).toEqual(['body','muted','icon','protection','background','backgroundEffect','decoration']);
    expect(bubble.dataset.uiHostBacking).toBe('unknown');
    expect(bubble.querySelector(':scope > .presentation-host-background')).toBeNull();
    const oldColor=bubble.style.color, oldBackground=bubble.style.background;
    refreshPresentationHostElementsIn(bubbleRoot,ctx);
    expect(bubble.querySelector(':scope > .presentation-host-background')).toBeNull();
    expect(bubble.style.color).toBe(oldColor);
    expect(bubble.style.background).toBe(oldBackground);
    const choices=renderStoryClickAppearance('<div class="choice-card" data-next-host-id="card"><button class="choice-option" data-next-host-id="card.action">A</button></div>',{style:{background:false}});
    const choiceRoot=dom(choices);
    for(const el of choiceRoot.querySelectorAll<HTMLElement>('[data-ui-host-fixed-parts]')){
      expect(el.dataset.uiHostFixedParts?.split(' ')).toEqual(['background','backgroundEffect','decoration','edge']);
      expect(el.dataset.uiHostBacking).toBe('pass-through');
      expect(el.style.getPropertyValue('background')).toBe('transparent');
    }
    const inkOnly=dom(renderStoryClickAppearance('<button class="choice-option">A</button>',{style:{color:'#ffffff'}}));
    expect((inkOnly.firstElementChild as HTMLElement).dataset.uiHostFixedParts?.split(' ')).toEqual(['body','muted','icon','protection']);
    expect((inkOnly.firstElementChild as HTMLElement).dataset.uiHostBacking).toBeUndefined();
  });

  it('recreates only the independent preview background when Legacy resumes',()=>{
    const {ctx}=context();
    const root=dom('<div data-editor-key="preview-stage" style="position:relative"><input value="keep"></div>');
    const stage=root.firstElementChild as HTMLElement;
    const input=stage.querySelector('input')!;
    const projection={theme:{tokens:{primary:'#aa0022',accent:'#ffeedd'},background:[{kind:'solid',value:'#aa0022'}]}} as unknown as StoryAuthoringPreviewProjection;
    refreshPreviewLegacyTheme(root,projection,ctx.game.pics);
    expect(stage.querySelectorAll(':scope > .story-editor-preview-background')).toHaveLength(1);
    expect(stage.style.getPropertyValue('--primary')).toBe('#aa0022');
    const projection2={theme:{tokens:{primary:'#eeeeff'},background:[{kind:'solid',value:'#eeeeff'}]}} as unknown as StoryAuthoringPreviewProjection;
    refreshPreviewLegacyTheme(root,projection2,ctx.game.pics);
    expect(stage.querySelectorAll(':scope > .story-editor-preview-background')).toHaveLength(1);
    expect(stage.style.getPropertyValue('--accent')).toBe('');
    expect(stage.style.getPropertyValue('--primary')).toBe('#eeeeff');
    expect(stage.style.position).toBe('relative');
    expect(stage.querySelector('input')).toBe(input);
  });
});
