import type { UIContext } from '../runtime/context';
import { css, literal, over } from '../../engine/theme-next/color';
import { chooseInk } from '../../engine/theme-next/foreground';
import { checked, type Color } from '../../engine/theme-next/types';

/** Paint belongs to the mounted page, not the document or Legacy theme host graph. */
export function buildNextPagePaint(ctx: UIContext): Readonly<Record<string,string>> {
  const scheme = ctx.next?.root;
  if (!scheme) throw Error('Next page paint requires a Next UI context');
  const roles = scheme.roles;
  const vars: Record<string,string> = {};
  const put = (name:string,color:Color) => { vars['--record-'+name]=css(color); };
  const composite = (base:Color,paint:Color) => checked(over(base,paint));
  const readable = (name:string,fill:Color) => {
    const ink = chooseInk({colors:[fill],confidence:'known',causes:[]},roles.text.value,scheme.recipe.textMin);
    const effective = ink.plate ?? fill;
    put(name,effective); put(name+'-ink',ink.color);
    const muted = chooseInk({colors:[effective],confidence:'known',causes:[]},roles.muted.value,scheme.recipe.textMin);
    put(name+'-muted',muted.plate ? ink.color : muted.color);
    return effective;
  };
  const canvas = readable('canvas',composite(literal('#ffffff'),roles.bg.value));
  const panel = readable('panel',composite(canvas,roles.panel.value));
  readable('surface',composite(panel,roles.panelLight.value));
  readable('accent',composite(panel,roles.primaryStrong.value));
  readable('active',composite(panel,roles.active.value));
  readable('success',composite(panel,roles.success.value));
  readable('warning',composite(panel,roles.warning.value));
  put('line',roles.line.value);
  put('primary',roles.primary.value);
  put('shadow',{...roles.text.value,a:.12});
  put('scrim',{...roles.text.value,a:.40});
  return Object.freeze(vars);
}

export function applyNextPagePaint(host:HTMLElement,vars:Readonly<Record<string,string>>):void {
  for (const [key,value] of Object.entries(vars)) {
    if (key.startsWith('--record-') && host.style.getPropertyValue(key)!==value) host.style.setProperty(key,value);
  }
}

/** A body-level portal receives the same paint as its owner without installing global aliases. */
export function paintNextPagePortal(panel:HTMLElement,vars:Readonly<Record<string,string>>):void {
  const root = panel.closest<HTMLElement>('.app-modal');
  if (!root) return;
  root.dataset.nextPagePortal='records';
  applyNextPagePaint(root,vars);
}
