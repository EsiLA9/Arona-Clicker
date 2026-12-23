/** Theme VII independent expected behavior. Test-only; never imported by production. */
export const expectations = Object.freeze({
  '#vii-readable-text': {entry:'Independent content host on opaque panel fixture',role:'content',allowed:['body'],forbidden:['background','radius','padding'],fixed:'Known readable text requires no protection'},
  '#vii-none': {entry:'renderWorkspaceColumn(surface:none)', role:'structure', allowed:[], forbidden:['background','box-shadow','position','isolation'], fixed:'No own paint; solid backing is visible'},
  '#vii-panel': {entry:'renderWorkspaceColumn(surface:panel)', role:'surface', allowed:['background','edge','content'], forbidden:['position','isolation','padding'], fixed:'One panel paint'},
  '#vii-plain': {entry:'Unregistered wrapper around marked shell', role:'structure', allowed:[], forbidden:['background','box-shadow'], fixed:'No own paint'},
  '#vii-shell': {entry:'Registered shell around palette button', role:'structure', allowed:[], forbidden:['background','box-shadow','position','isolation'], fixed:'Business rgb(30,40,50) backing'},
  '#theme-palette-btn': {entry:'Top bar actual palette button', role:'surface', allowed:['background','ink','edge'], forbidden:['position','padding'], fixed:'Sticky fixture; actual button state'},
  '.chat-narration-text': {entry:'Actual office narration', role:'content', allowed:['body','necessary local protection'], forbidden:['unconditional background','padding','radius'], fixed:'Normal readable text has no permanent plate'},
  '.selector-shell': {entry:'Selector shell', role:'structure', allowed:['scope'], forbidden:['background','radius'], fixed:'No own shape'},
  '.selector-workspace': {entry:'Selector workspace', role:'structure', allowed:['scope'], forbidden:['background','radius'], fixed:'No own shape'},
  '[data-selector-workbench]': {entry:'Selector workbench', role:'template', allowed:['scope','template fixed paint'], forbidden:['generic duplicate surface'], fixed:'Product border/radius'},
  '.switch-tabs': {entry:'Tab inner arrangement', role:'structure', allowed:[], forbidden:['background','border'], fixed:'Container strip may paint a single separator; inner alignment not a panel'},
  '.switch-tab': {entry:'Tab item', role:'surface', allowed:['background','ink','edge'], forbidden:['position','padding'], fixed:'Active/hover/disabled states'},
  '.app-modal': {entry:'Production portal overlay', role:'template backing', allowed:['fixed scrim','scope'], forbidden:['duplicate background'], fixed:'Actual scrim contributes to panel backing'},
  '.app-modal .modal-panel': {entry:'Production portal panel', role:'surface', allowed:['background','edge','body'], forbidden:['unowned position','padding'], fixed:'One visible panel'},
  '[data-ui-spot-card]': {entry:'Production operation card', role:'surface or trusted own', allowed:['background','edge','ink'], forbidden:['unowned geometry'], fixed:'Own declaration respected'},
  '[data-open-spot-gacha]': {entry:'Production recruitment button', role:'surface', allowed:['background','edge','ink'], forbidden:['unowned geometry'], fixed:'Independently interactive'},
});
export async function mountColumns(){
  const [{renderWorkspaceColumn},{createThemedUIContext},{renderUIHost}]=await Promise.all([
    import('/src/ui/components/shared/workspace-frame.ts'),import('/src/ui/controller/controller-theme.ts'),import('/src/ui/presentation/presentation-service.ts')]);
  const context=createThemedUIContext(__ui);
  for(const [type,left] of [['none',25],['panel',325]]){
    const box=document.createElement('aside');box.id='vii-box-'+type;
    box.style.cssText='position:fixed;left:'+left+'px;top:200px;width:280px;height:120px;display:grid;z-index:9999;background:rgb(50,20,30)';
    box.innerHTML=renderWorkspaceColumn(context,{key:'vii-'+type,className:'vii-'+type,hostId:'rightPanel.spot',surface:type,
      content:'<input aria-label="audit" value="unchanged" style="position:absolute;width:75px;height:20px;left:4px;top:4px" />'},'theme-ownership');
    box.firstElementChild.id='vii-'+type;__ui.root.append(box);
  }
  const known=document.createElement('aside');known.id='vii-readable-box';
  known.style.cssText='position:fixed;left:625px;top:200px;width:280px;height:120px;display:grid;z-index:9999;background:rgb(50,20,30)';
  known.innerHTML=renderUIHost(context,{hostId:'vii-proof-panel',surface:'panel',className:'vii-proof-readable',
    attributes:{'data-next-instance':'vii-proof-readable-panel'},
    content:'<span id="vii-readable-text" class="chat-narration-text" data-next-host-id="narration" data-next-instance="vii-readable-ink" data-ui-host-intent="body" data-next-ink="body">Known readable ink</span>'});
  __ui.root.append(known);
  const b=document.querySelector('#theme-palette-btn');if(!b)throw Error('Actual palette button missing');
  b.style.position='sticky';const plain=document.createElement('div'),w=document.createElement('div');
  plain.id='vii-plain';w.id='vii-shell';w.dataset.themeHostId='shell';w.dataset.uiHostIntent='structure';w.dataset.uiHostBacking='unknown';w.style.background='rgb(30,40,50)';
  b.before(plain);plain.append(w);w.append(b);
  globalThis.viiButton=b;globalThis.viiNone=document.querySelector('#vii-none');
}
export function removeColumns(){
  for(const type of ['none','panel'])document.querySelector('#vii-box-'+type)?.remove();
  document.querySelector('#vii-readable-box')?.remove();
  const plain=document.querySelector('#vii-plain');if(plain&&globalThis.viiButton){plain.before(globalThis.viiButton);plain.remove();}
  if(globalThis.viiButton)globalThis.viiButton.style.removeProperty('position');
  delete globalThis.viiButton;delete globalThis.viiNone;
}
/** Same actual game and trusted own gacha template, never the active user profile. */
export async function mountOwnModalCase(){
  const [{defaultDatapack},{GameInstance},{UIController}]=await Promise.all([
    import('/src/arona-clicker/content/default-datapack.ts'),
    import('/src/arona-clicker/runtime/runtime-game-instance.ts'),
    import('/src/ui/controller/controller.ts')]);
  __ui.destroy();const root=document.querySelector('#app');root.replaceChildren();
  const base=structuredClone(defaultDatapack);
  const spot=base.spots.find(row=>row.id==='base:spot:credit_printer');
  const theme={presentation:{hosts:[{id:'card',localTheme:{reach:'subtree',roleColors:{primary:{kind:'literal',hex:'#b52840'}}},
    paintPolicy:{mode:'own',reach:'subtree'},layers:[{kind:'image',value:'base:background(pic):hoshino',opacity:.5}],opacity:1}]}};
  spot.theme=theme;if(spot.presentation?.default)spot.presentation.default.theme=theme;
  const game=new GameInstance();game.init([base]);game.inits.startNewGame('base:init:schale_office');
  game.storyService.resetPlayback();game.mutations.changeResource('base:resource:credit',1000,'adjustment');
  game.mutations.setSpotLevel(spot.id,1);game.mutations.addEnhancement('base:enhancement:user-theme-editor');
  const ctrl=new UIController(game,root);ctrl.mount();ctrl.commands.stop();ctrl.render();
  globalThis.viiOwn={ctrl,game};
  return {spot:spot.id,draft:theme};
}
