import type { NextGamePage, NextPageOwnerKey, OwnPageResource, PageMount } from '../workspace/game-page-contracts';
import type { NextGamePageScope } from '../workspace/next-page-host';

export type PageOwnerMount=(scope:NextGamePageScope,root:HTMLElement,own:OwnPageResource)=>()=>void;
export type PageMountRegistry=Readonly<Record<NextPageOwnerKey,PageOwnerMount>>;

/** The host selects a single concrete owner and tracks every successful binding.
 * Static read-only pages need neither an empty owner nor a dummy release. */
export function bindRegisteredPage(page:NextGamePage,mounts:PageMountRegistry,scope:NextGamePageScope,root:HTMLElement,own:OwnPageResource):void {
  const selected=page.owner&&mounts[page.owner];
  if(page.owner&&!selected)throw new Error('未登记的页面挂载：'+page.owner);
  const local:PageMount=(node,register)=>selected?selected(scope,node,register):()=>{};
  if(page.bind)own(page.bind(root,local,own));
  else if(selected)own(local(root,own));
}
