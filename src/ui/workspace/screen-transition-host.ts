import {NextPlayMotion,defaultRippleOrigin} from './next-play-motion';
import type {GamePagePreference} from './game-page-contracts';
interface ScreenTransitionPort{
  root():HTMLElement;alive():boolean;modalOpen():boolean;preference():GamePagePreference;owner():string;intent():number|undefined;render():void;
}
/** Owns only transient cross-page visual motion; the navigation commit remains
 * the authority for which target can become interactive. */
export class ScreenTransitionHost{
  constructor(private readonly port:ScreenTransitionPort){}
  bind(signal:AbortSignal):void{
    // Capture the visible source once. Navigation and game commands keep their
    // synchronous contract; only the resulting screen projection is deferred.
    this.port.root().addEventListener('click', event=>{
      if(!event.isTrusted)return;
      this.nextScreenOrigin=undefined;
      const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-wave-navigation]'):null;
      const source=button?.closest<HTMLElement>('[data-next-page-root],[data-next-selector-page]');
      if(!button||!source||!this.port.root().contains(source)||button.disabled||button.getAttribute('aria-disabled')==='true'||event.detail===0)return;
      const origin={x:event.clientX,y:event.clientY,source};
      this.nextScreenOrigin=origin;
      this.port.root().ownerDocument.defaultView?.setTimeout(()=>{if(this.nextScreenOrigin===origin)this.nextScreenOrigin=undefined;},0);
    },{capture:true,signal:signal});
  }
  get pending(){return Boolean(this.screenMotion?.pending);}
  cancel():void{this.screenMotion?.cancel();this.nextScreenOrigin=undefined;}
  dispose():void{try{this.screenMotion?.dispose();}finally{this.screenMotion=undefined;this.nextScreenOrigin=undefined;}}
projectNextNavigation(project:()=>void):boolean {
    if(this.screenMotion?.updating)return false;
    if(this.screenMotion?.pending)return true;
    const pointer=this.nextScreenOrigin;this.nextScreenOrigin=undefined;
    const root=this.port.root(),pageSelector='[data-next-page-root],[data-next-selector-page]';
    // Callers already established an actual navigation (not a refresh). Keep
    // the Next→Next boundary even when navigation was programmatic.
    const source=root.matches(pageSelector)?root:root.querySelector<HTMLElement>(pageSelector);
    if(!source?.isConnected||this.port.preference()!=='next'||!this.port.alive()||this.port.modalOpen())return false;
    const origin=pointer?.source===source?pointer:defaultRippleOrigin(root);
    const motion=this.screenMotion??=new NextPlayMotion(root);
    const owner=this.port.owner(), intent=this.port.intent();
    return motion.runWave(origin,()=>{
      if(!this.port.alive()||owner!==this.port.owner())return;
      if(intent!==undefined&&intent!==this.port.intent()){
        // A newer request, if any, projects its own target instead of the obsolete closure.
        if(this.port.intent()!==undefined)this.port.render();
        return;
      }
      project();
    },()=>this.port.alive()&&owner===this.port.owner()&&this.port.preference()==='next'&&this.port.root().isConnected);
  }

private screenMotion?:NextPlayMotion;

private nextScreenOrigin?:{x:number;y:number;source:HTMLElement};
}
