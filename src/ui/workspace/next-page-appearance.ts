import type { UIContext } from '../runtime/context-contracts';
import type { NextGamePageScope } from './next-page-host';
import type { NextPageVisualModel } from '../presentation/next-visual-contracts';
import { applyNextPagePaint,buildNextPagePaint,buildNextEntityPaint,paintNextPagePortal } from './game-page-theme';

type PortalOwner = {kind:'spot';id:string;opener?:HTMLElement};
interface ModalOwnership {
  owns(target:Node):boolean;
  close():void;
  presentationOpener(target:Node):HTMLElement|null|undefined;
}

/** A page scope holds the portal record; no secondary registry, document lookup or global origin fallback. */
export class NextPagePortals {
  constructor(private readonly modal:ModalOwnership,private readonly spotEligible:(id:string)=>boolean){}
  close(scope:NextGamePageScope):void {
    const panel=scope.portal?.querySelector('.modal-panel');
    if(panel?.isConnected&&this.modal.owns(panel))this.modal.close();
    this.clear(scope);
  }
  private clear(scope:NextGamePageScope){
    scope.portal=undefined;scope.portalOwner=undefined;scope.portalOpener=undefined;
  }
  reconcile(scope:NextGamePageScope):void{
    if(!scope.portal?.isConnected){this.clear(scope);return;}
    if(scope.portalOpener&&!scope.portalOpener.isConnected){
      const live=this.modal.presentationOpener(scope.portal);
      if(live&&scope.root?.contains(live))scope.portalOpener=live;
      else{this.close(scope);return;}
    }
    if(scope.portalOwner?.kind==='spot'&&!this.spotEligible(scope.portalOwner.id))this.close(scope);
  }
  paint(scope:NextGamePageScope,context:UIContext):void{
    this.reconcile(scope);
    if(scope.portal)applyNextPagePaint(scope.portal,scope.portalOwner?buildNextEntityPaint(context,scope.portalOwner):buildNextPagePaint(context));
  }
  decorator(scope:NextGamePageScope,owner:PortalOwner|undefined,lease:{
    isCurrent(root:HTMLElement):boolean;context():UIContext;pageKey():string;
  }):(panel:HTMLElement)=>void {
    const liveRoot=scope.root;
    return panel=>{
      if(!liveRoot||!lease.isCurrent(liveRoot))return;
      const context=lease.context();
      const portalOwner=owner?{kind:owner.kind,id:owner.id,hostId:'card.action'} as const:undefined;
      const vars=portalOwner?buildNextEntityPaint(context,portalOwner):buildNextPagePaint(context);
      const root=paintNextPagePortal(panel,vars,lease.pageKey());
      scope.portalOwner=portalOwner;
      scope.portalOpener=owner?.opener;
      scope.portal=root;
    };
  }
}

/** Only the currently mounted page and its visual runtime may publish paint. */
export function applyMountedPageAppearance(ports:{
  scope:NextGamePageScope|undefined;root:HTMLElement;next:boolean;screenPending:boolean;
  context():UIContext;model(context:UIContext):NextPageVisualModel|undefined;
  paintPortal(scope:NextGamePageScope,context:UIContext):void;
  publish(context:UIContext,root:HTMLElement):void;
},context?:UIContext):void{
  const scope=ports.scope,page=scope?.root;
  if(!scope||!page||!ports.root.contains(page)||!ports.next)return;
  if(ports.screenPending||scope.nativeScenePending&&!scope.motion?.updating)return;
  const ctx=context??ports.context();
  if(scope.visual){
    scope.visual.update(ctx,scope.visualInitialized?undefined:ports.model(ctx),{origin:scope.origin?.kind==='appearance'&&Date.now()<=scope.origin.expiresAt?scope.origin:undefined});
    scope.visualInitialized=true;
  }
  else{applyNextPagePaint(page,buildNextPagePaint(ctx));ports.paintPortal(scope,ctx);}
  ports.publish(ctx,page);
}
