// @vitest-environment happy-dom
import { expect,test,vi } from 'vitest';
import { app } from '../../engineering-modularization/r1-regressions-fixture';
import { createNextUIContext } from '../../../src/ui/runtime/context';
import { collectNextConsumerPlans } from '../../../src/ui/presentation/next-consumer-bindings';
import { applyPlan,clearPlan } from '../../../src/ui/presentation/next-render-plan';
import { EditorWorkspaceTheme } from '../../../src/ui/workspace/editor-workspace-appearance';

test('separate card instances inherit resolved parent surfaces and preserve commands while switching',()=>{
  const {game,controller,root}=app();
  try {
    const input={display:{viewId:'test',contentRevision:'abc',sessionRevision:1},groups:new Map()};
    const ctx=createNextUIContext(controller.game,input);
    root.innerHTML='<section data-column-instance="left" data-theme-host-id="leftPanel" data-ui-host-intent="panel" data-theme-scope="left"><article data-ui-spot-card="one" data-theme-host-id="card" data-ui-host-intent="card"><button data-theme-host-id="card.action" data-ui-host-intent="button" data-upgrade="one" data-theme-state="inactive">一次</button></article></section><section data-column-instance="right" data-theme-host-id="rightPanel" data-ui-host-intent="panel"><article data-ui-spot-card="one" data-theme-host-id="card" data-ui-host-intent="card"><button data-theme-host-id="card.action" data-ui-host-intent="button" data-upgrade="one" data-theme-state="disabled" disabled>两次</button></article></section>';
    const plans=collectNextConsumerPlans(root,ctx);
    expect(plans).toHaveLength(6);
    expect(new Set(plans.map(p=>JSON.stringify(p.plan!.key))).size).toBe(6);
    const button=root.querySelector<HTMLButtonElement>('button')!;
    const click=vi.fn();button.addEventListener('click',click);
    for(const {host,plan} of plans)applyPlan(host,plan!);
    expect(root.querySelector('button')).toBe(button);
    button.click();expect(click).toHaveBeenCalledTimes(1);
    expect(root.querySelectorAll('button[disabled]')).toHaveLength(1);
    for(const {host} of plans)clearPlan(host);
    expect(button.hasAttribute('data-upgrade')).toBe(true);
    expect(button.hasAttribute('data-next-surface')).toBe(false);
  } finally { controller.destroy(); root.remove(); game.dispose(); }
});
test('independent author editor never resolves Legacy, preview survives pipeline change and cancel does not persist',()=>{
  const {game,controller,root}=app();
  try {
    const legacy=vi.fn(()=>{throw Error('not allowed');});
    let independent=true;
    const open=()=>new EditorWorkspaceTheme(controller.game,legacy,()=>{}, {tokens:{primary:'#A0C0E0'}},()=>independent);
    const theme=open();
    expect(legacy).not.toHaveBeenCalled();
    expect(theme.selectDefinition({tokens:{primary:'#203040'}},'chosen')).toBe(true);
    const revision=theme.revision;
    theme.preview({version:1,tokens:{primary:'#A03050'}});
    expect(theme.rawTheme().tokens?.primary).toBe('#A03050');
    expect(theme.rawTheme(false).tokens?.primary).toBe('#203040');
    expect(theme.revision).toBeGreaterThan(revision);
    expect(open().rawTheme().tokens?.primary).toBe('#203040');
    independent=false;
    expect(theme.projectViews().theme.tokens.primary?.toLowerCase()).toBe('#a03050');
    independent=true;theme.preview(null);
    expect(theme.rawTheme().tokens?.primary).toBe('#203040');
    expect(legacy).not.toHaveBeenCalled();
  } finally { controller.destroy();root.remove();game.dispose();localStorage.clear(); }
});

test('a stale editor session cannot commit and closing it cannot remove a newer preview',()=>{
  const {game,controller,root}=app();
  try {
    const theme=new EditorWorkspaceTheme(controller.game,undefined,()=>{}, {tokens:{primary:'#112233'}},()=>true);
    const stale=theme.beginEdit(), fresh=theme.beginEdit();
    fresh.draft.tokens={primary:'#AABBCC'};
    expect(theme.apply(fresh.draft,fresh.id)).toEqual([]);
    const current=theme.beginEdit();
    current.draft.tokens={primary:'#abcdef'};theme.preview(current.draft,current.id);
    stale.draft.tokens={primary:'#FF0000'};
    expect(theme.apply(stale.draft,stale.id)).not.toEqual([]);
    theme.discard(stale.id);
    expect(theme.rawTheme().tokens?.primary).toBe('#abcdef');
    theme.discard(current.id);
    expect(theme.rawTheme().tokens?.primary).toBe('#AABBCC');
  }finally{controller.destroy();root.remove();game.dispose();localStorage.clear();}
});