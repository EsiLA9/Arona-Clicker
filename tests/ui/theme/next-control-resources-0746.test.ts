// @vitest-environment happy-dom
import {describe,it,expect,vi} from 'vitest';
import type {ThemeInput} from '../../../src/arona-clicker/services/presentation/next-theme-input';
import type {GameReadModel} from '../../../src/arona-clicker/contracts/runtime/runtime';
import {NextThemeSession,type NextThemeSessionHost} from '../../../src/ui/controller/next-theme-session';
import {collectNextConsumerPlans,ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';
import {createNextUIContext} from '../../../src/ui/runtime/context';
import {PicService} from '../../../src/data-services/assets/pic-service';
import {ImageStore} from '../../../src/data-services/assets/image-store';

const picId='demo:background(pic):test', imagePath='test.png';
const settle=async()=>{await new Promise<void>(r=>setTimeout(r,30));};
function setup(siblings=10){
  const root=document.createElement('main');
  const canvas=document.createElement('div');
  canvas.id='ui-background-layer';
  document.body.append(canvas,root);
  root.innerHTML=`<div data-next-host-id="card" data-ui-host-intent="card" id="card" data-next-control-group="new"><span id="old-ink" data-next-ink="body">Read</span><div data-next-host-id="bare" id="transparent"><span data-next-ink="body">Child</span></div></div><section data-next-host-id="other" data-ui-host-intent="panel" id="destination" data-next-control-group="new"></section>${Array.from({length:siblings},(_,i)=>`<button data-next-host-id="unchanged" data-ui-host-intent="button" id="other-${i}">Button</button>`).join('')}`;
  const pics=new PicService(new Map([[picId,{id:picId,src:'zip:'+imagePath}]]),new ImageStore());
  const game={registry:{colorGroups:new Map()},getView:()=>({}),pics} as unknown as GameReadModel;
  const toast=vi.fn();
  let themeSource='';
  const host:NextThemeSessionHost={root,game,nextActive:()=>true,editorInput:()=>undefined,hasEditorTheme:()=>false,
    currentScene:()=>({owner:null}),selector:()=>({kind:'init'}),isSelectorMounted:()=>false,contentRevision:()=>0,
    previewInput:()=>undefined,syncEditorControls:()=>{},
    modal:{owns:()=>false,presentationOpener:()=>undefined,closeIfOriginLost:()=>{}},tool:{panel:()=>undefined,checkpoint:()=>()=>{},publish:()=>{}},
    getSource:()=>themeSource,setSource:source=>{themeSource=source;},reportError:toast};
  const session=new NextThemeSession(host);
  const input:ThemeInput={display:{viewId:session.viewId,mode:'game',contentRevision:'1',sessionRevision:0},
    groups:new Map(),sourceKind:'test',issues:[],fieldMaps:[],components:[],
    local:{id:'demo',revision:'1',palette:[],roles:{},omitCanvasBase:false,surfaces:[
      {hostId:'card',base:{layers:[{id:'test-background',paint:{kind:'image',picId,fit:'cover',position:[.5,.5]}}]}},
      {hostId:'other',base:{layers:[{id:'different-color',paint:{kind:'solid',color:{kind:'literal',hex:'#321146'}}}]}}
    ]}};
  vi.spyOn(session,'readScene').mockImplementation(()=>input);
  const get=(id:string)=>root.querySelector<HTMLElement>('#'+id)!;
  const full=()=>collectNextConsumerPlans(root,createNextUIContext(game,input,undefined,undefined,undefined,undefined,new ConsumerThemeCache()),undefined,{
    root:document.documentElement,canvas,placements:[
      {host:document.documentElement,hostId:'global',instanceId:'root',intent:'scope',independent:true},
      {host:canvas,hostId:'global',instanceId:'canvas',intent:'canvas',logicalParent:document.documentElement}]});
  const compare=()=>{
    for(const fresh of full()){
      const actual=session.receipt(fresh.host)!;
      expect(actual?.control?.key).toEqual(fresh.node.key);
      expect(actual?.control?.themeParent).toEqual(fresh.node.themeParent);
      expect(actual?.control?.backingParent).toEqual(fresh.node.backingParent);
      expect(actual?.control?.groupRoot).toEqual(fresh.node.groupRoot);
      expect(actual?.samples).toEqual(fresh.samples);
      // Numeric shared-Scheme fingerprints are cache-local, so compare their actual semantic output.
      expect(actual?.plan?.vars).toEqual(fresh.plan?.vars);
      expect(actual?.plan?.styles).toEqual(fresh.plan?.styles);
      expect(actual?.plan?.attrs).toEqual(fresh.plan?.attrs);
      expect(actual?.plan?.children).toEqual(fresh.plan?.children);
      expect(actual?.sourceChains?.colors).toEqual(fresh.colorSources);
    }
  };
  const cleanup=()=>{session.dispose();root.remove();canvas.remove();};
  return {root,pics,session,toast,get,compare,cleanup};
}

describe('0746 source-local resource and structural refresh',()=>{
  it('receives PicService resource notifications, restores unknown/known backing and matches a fresh full resolve without visiting unrelated siblings',async()=>{
    const f=setup(100);
    try{
      const {session,get,pics,toast,compare}=f;
      const card=get('card'),child=get('transparent'),other=get('other-99');
      session.refresh();await settle();
      compare();
      expect(session.receipt(card)?.samples?.confidence).toBe('known');
      expect(session.receipt(child)?.samples?.confidence).toBe('known');
      const originalOther=session.receipt(other)?.plan;
      const initialFull=session.work.full, visited0=session.work.visited;
      for(const [url,confidence] of [['/first.png','unknown'],['/second.png','unknown'],['','known']] as const){
        pics.register('demo',[{path:imagePath,url}]);
        // Deliberately let the production resource subscription schedule the update.
        await settle();
        expect(toast).not.toHaveBeenCalled();
        expect(session.work.full).toBe(initialFull);
        expect(session.receipt(card)?.samples?.confidence).toBe(confidence);
        expect(session.receipt(child)?.samples?.confidence).toBe(confidence);
        expect(session.receipt(card)?.plan?.styles['background-image']).toEqual(
          url?expect.stringContaining(url):'none');
        expect(session.receipt(other)?.plan).toBe(originalOther);
        compare();
      }
      expect(session.work.visited-visited0).toBeLessThan(100);
      const before={...session.work};
      pics.register('demo',[{path:imagePath,url:''}]); session.refresh();await settle();
      expect(session.work).toEqual(before);
      expect(session.lastWork?.reason).toBe('unchanged-input');
    }finally{f.cleanup();}
  });
  it.each([1,100,1000])('reparents one registered owner and replaces a same-frame anchor with %i unrelated siblings',async(count)=>{
    const f=setup(count);
    try{
      const {session,get,toast,compare}=f;session.refresh();await settle();compare();
      const card=get('card'),child=get('transparent'),dest=get('destination'),anchor=get('old-ink');
      // First move the transparent child across groups; its logical and physical
      // parent must both become the destination. Replace an ink anchor in the same batch.
      const before={...session.work},previous=session.receipt(get('other-0'))?.plan;
      dest.append(child);
      const newAnchor=document.createElement('span');
      newAnchor.dataset.nextInk='body';newAnchor.textContent='Replacement';
      anchor.replaceWith(newAnchor);
      session.refresh();await settle();
      expect(toast).not.toHaveBeenCalled();
      compare();
      expect(session.receipt(child)?.control?.themeParent).toEqual(session.receipt(dest)?.control?.key);
      expect(session.receipt(child)?.samples).toEqual(session.receipt(dest)?.samples);
      expect(newAnchor.dataset.nextDrawnPart).toBe('body');
      expect(anchor.hasAttribute('data-next-drawn-part')).toBe(false);
      expect(session.receipt(get('other-0'))?.plan).toBe(previous);
      expect(session.work.full).toBe(before.full);
      expect(session.work.visited-before.visited).toBeLessThan(30);
      expect(session.receipt(card)).toBeDefined();
    }finally{f.cleanup();}
  });
});