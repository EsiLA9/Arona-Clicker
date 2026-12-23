import type { PaintPart, ThemeReach } from '../types/theme';
import { paletteDocumentIssues } from './palette-document';
import type { Issue, PaletteSpecV2, PaintColor, Role } from './types';

const themeFields = ['reach','colorGroupId','palette','paletteV2','roleColors','tokens','nodes','background','backgroundVariants','presentation','systemColorLayerIgnored'];
const parts: readonly PaintPart[] = ['background','backgroundEffect','decoration','edge','body','muted','icon','protection'];
export const isThemeReach = (value: unknown): value is ThemeReach => value==='self'||value==='group'||value==='subtree';
export const isLayerAttachment = (value:unknown):value is 'scroll'|'fixed'|'local' =>
  value==='scroll'||value==='fixed'||value==='local';
export const isComponentFit = (value:unknown):value is 'cover'|'contain'|'natural' =>
  value==='cover'||value==='contain'||value==='natural';
export const isComponentOffsetUnit = (value:unknown):value is 'percent'|'px' =>
  value==='percent'||value==='px';
export const isComponentSizeUnit = (value:unknown):value is 'percent'|'px'|'auto' =>
  isComponentOffsetUnit(value)||value==='auto';
export const isFiniteComponentNumber = (value:unknown):value is number => typeof value==='number'&&Number.isFinite(value);
const asRecord = (v: unknown): Record<string,unknown> | undefined =>
  v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:undefined;
const pointer = (s:string) => s.replace(/~/g,'~0').replace(/\//g,'~1');

/** The scope and permission contract is shared by compilation and author ingress.
 * Template paint capabilities are validated when real instances are bound; CSS
 * selectors, custom writers and arbitrary effect parameters are never inputs.
 * Paths below are relative to the original theme declaration, not an instance. */
export function themeScopeIssues(value:unknown, ownerId:string, extraThemeFields:readonly string[]=[]):Issue[]{
  const issues:Issue[]=[];
  const add=(code:string,path:string,refs:readonly string[]=[])=>issues.push({code,ownerId,path,refs});
  const fields=(v:Record<string,unknown>,allow:readonly string[],path:string)=>{
    for(const key of Object.keys(v))if(!allow.includes(key))add('unsupported-field',path+pointer(key));
  };
  const reach=(v:unknown,path:string)=>{
    if(v!==undefined&&!isThemeReach(v))add('invalid-reach',path,[String(v)]);
  };
  const theme=asRecord(value);
  if(!theme){add('invalid-theme','');return issues;}
  fields(theme,[...themeFields,...extraThemeFields],'');reach(theme.reach,'reach');
  const layerFields=['id','kind','value','opacity','position','size','repeat','blendMode','attachment','scale','rotation','enabled'];
  const decorationFields=['color','width','inset','opacity','style'];
  const layers=(raw:unknown,path:string,regional=false)=>{
    if(!Array.isArray(raw))return;
    raw.forEach((value,i)=>{
      const layer=asRecord(value),lp=path+'/'+i;
      if(!layer)return; // Remaining historical shapes are the formal schema's responsibility.
      fields(layer,regional?[...layerFields,'region']:layerFields,lp+'/');
      if(layer.attachment!==undefined&&!isLayerAttachment(layer.attachment))
        add('invalid-layer-attachment',lp+'/attachment');
    });
  };
  layers(theme.background,'background');
  if(Array.isArray(theme.backgroundVariants))theme.backgroundVariants.forEach((value,i)=>{
    const variant=asRecord(value);if(variant)layers(variant.layers,'backgroundVariants/'+i+'/layers');
  });
  const presentation=asRecord(theme.presentation);
  if(!presentation)return issues;
  fields(presentation,['layers','components','panels','infoItems','motions','states','hosts'],'presentation/');
  layers(presentation.layers,'presentation/layers',true);
  if(Array.isArray(presentation.panels))presentation.panels.forEach((value,i)=>{
    const panel=asRecord(value);if(panel)layers(panel.layers,'presentation/panels/'+i+'/layers',true);
  });
  const placement=(component:Record<string,unknown>,path:string)=>{
    if(component.fit!==undefined&&!isComponentFit(component.fit))add('invalid-component-fit',path+'/fit');
    const offset=asRecord(component.offset);
    if(offset){
      fields(offset,['x','y','unit'],path+'/offset/');
      if(!isComponentOffsetUnit(offset.unit))add('invalid-component-unit',path+'/offset/unit');
      for(const axis of ['x','y'])if(!isFiniteComponentNumber(offset[axis]))add('invalid-component-number',path+'/offset/'+axis);
    }else if(component.offset!==undefined)add('invalid-component-offset',path+'/offset');
    const size=asRecord(component.size);
    if(size){
      fields(size,['width','height','unit'],path+'/size/');
      if(!isComponentSizeUnit(size.unit))add('invalid-component-unit',path+'/size/unit');
      for(const axis of ['width','height'])if(size[axis]!==undefined&&!isFiniteComponentNumber(size[axis]))add('invalid-component-number',path+'/size/'+axis);
    }else if(component.size!==undefined)add('invalid-component-size',path+'/size');
  };
  if(Array.isArray(presentation.components))presentation.components.forEach((value,i)=>{
    const component=asRecord(value),path='presentation/components/'+i;
    if(!component)return;
    fields(component,['id','parent','asset','anchor','offset','size','fit','visibleWhen','responsive'],path+'/');
    placement(component,path);
    const responsive=asRecord(component.responsive),narrow=asRecord(responsive?.narrow);
    if(responsive)fields(responsive,['narrow'],path+'/responsive/');
    if(narrow){fields(narrow,['anchor','offset','size','fit','visible'],path+'/responsive/narrow/');placement(narrow,path+'/responsive/narrow');}
  });
  if(!Array.isArray(presentation.hosts))return issues;
  const parents=new Map<string,{parent?:string,index:number}>();
  const appearance=(v:Record<string,unknown>,path:string)=>{
    layers(v.layers,path+'/layers');
    const decoration=asRecord(v.decoration);
    if(decoration)fields(decoration,decorationFields,path+'/decoration/');
  };
  for(const [i,input] of presentation.hosts.entries()){
    const path='presentation/hosts/'+i,h=asRecord(input);
    if(!h){add('invalid-host',path);continue;}
    fields(h,['id','parent','layers','layerOrder','opacity','shape','cornerRadius','skewXDeg','decoration','textColorMode','states','localTheme','paintPolicy'],path+'/');
    appearance(h,path);
    const states=asRecord(h.states);
    if(states)for(const [name,state] of Object.entries(states)){
      const sp=path+'/states/'+pointer(name),p=asRecord(state);
      if(!['default','active','inactive','disabled'].includes(name)){add('invalid-host-state',sp);continue;}
      if(p){fields(p,['layers','decoration','layerOrder','textColorMode'],sp+'/');appearance(p,sp);}
    }
    if(typeof h.id==='string'){
      if(parents.has(h.id))add('duplicate-host',path+'/id',[h.id]);else parents.set(h.id,{parent:typeof h.parent==='string'?h.parent:undefined,index:i});
    }
    if(h.localTheme!==undefined){
      const local=asRecord(h.localTheme),lp=path+'/localTheme';
      if(!local)add('invalid-local-theme',lp);
      else {
        fields(local,['reach','paletteV2','roleColors'],lp+'/');reach(local.reach,lp+'/reach');
        const palette=asRecord(local.paletteV2);
        if(palette){
          fields(palette,['version','entries'],lp+'/paletteV2/');
          if(Array.isArray(palette.entries))for(const [j,entry] of palette.entries.entries()){
            const slot=asRecord(entry);
            if(slot)fields(slot,['id','color','role','enabled'],lp+'/paletteV2/entries/'+j+'/');
            const color=asRecord(slot?.color);
            if(color)fields(color,color.kind==='slot'?['kind','id']:['kind','hex'],lp+'/paletteV2/entries/'+j+'/color/');
          }
        }
        const colors=asRecord(local.roleColors);
        if(colors)for(const [role,v] of Object.entries(colors)){
          const color=asRecord(v);
          if(color)fields(color,color.kind==='slot'?['kind','id']:['kind','hex'],lp+'/roleColors/'+pointer(role)+'/');
        }
        // Do not borrow root/group slots for local declarations. The palette
        // validator also checks malformed paints, duplicate/missing slots and cycles.
        const problems=paletteDocumentIssues({
          paletteV2:local.paletteV2 as PaletteSpecV2|undefined,
          roleColors:local.roleColors as Partial<Record<Role,PaintColor>>|undefined},ownerId);
        for(const problem of problems){
          let suffix=problem.path.split('.').map(pointer).join('/');
          if(problem.path.startsWith('palette.')){
            const id=problem.path.slice('palette.'.length);
            const entries=Array.isArray(palette?.entries)?palette.entries:[];
            const index=entries.findIndex(entry=>asRecord(entry)?.id===id);
            if(index>=0)suffix='paletteV2/entries/'+index+'/color';
          }
          add(problem.code,lp+'/'+suffix,problem.refs);
        }
      }
    }
    if(h.paintPolicy!==undefined){
      const p=asRecord(h.paintPolicy),pp=path+'/paintPolicy';
      if(!p){add('invalid-paint-policy',pp);continue;}
      reach(p.reach,pp+'/reach');
      if(p.mode!=='patch'&&p.mode!=='follow'&&p.mode!=='own')add('invalid-paint-mode',pp+'/mode',[String(p.mode)]);
      fields(p,p.mode==='patch'?['mode','reach','take']:['mode','reach'],pp+'/');
      if(p.mode==='patch'){
        if(!Array.isArray(p.take)||!p.take.length)add('empty-paint-parts',pp+'/take');
        else {
          const seen=new Set<unknown>();
          p.take.forEach((part,index)=>{
            const at=pp+'/take/'+index;
            if(!parts.includes(part as PaintPart))add('invalid-paint-part',at,[String(part)]);
            else if(seen.has(part))add('duplicate-paint-part',at,[String(part)]);
            seen.add(part);
          });
        }
      }
    }
  }
  // Only intra-declaration cycles are checked here: a declared parent may be a
  // built-in host omitted from this file. It never becomes an instance parent.
  for(const [id,info] of parents){
    const visited=new Set<string>([id]);
    let cursor=info.parent;
    while(cursor&&parents.has(cursor)){
      if(visited.has(cursor)){add('host-parent-cycle','presentation/hosts/'+info.index+'/parent',[...visited,cursor]);break;}
      visited.add(cursor);cursor=parents.get(cursor)?.parent;
    }
  }
  return issues;
}
