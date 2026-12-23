import type { PaintPart, ThemeReach } from '../types/theme';
import { paletteDocumentIssues } from './palette-document';
import type { Issue, PaletteSpecV2, PaintColor, Role } from './types';

const themeFields = ['reach','colorGroupId','palette','paletteV2','roleColors','tokens','nodes','background','backgroundVariants','presentation','systemColorLayerIgnored'];
const parts: readonly PaintPart[] = ['background','backgroundEffect','decoration','edge','body','muted','icon','protection'];
export const isThemeReach = (value: unknown): value is ThemeReach => value==='self'||value==='group'||value==='subtree';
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
  const presentation=asRecord(theme.presentation);
  if(!presentation)return issues;
  fields(presentation,['layers','components','panels','infoItems','motions','states','hosts'],'presentation/');
  if(!Array.isArray(presentation.hosts))return issues;
  const parents=new Map<string,{parent?:string,index:number}>();
  const layerFields=['id','kind','value','opacity','position','size','repeat','blendMode','attachment','scale','rotation','enabled'];
  const decorationFields=['color','width','inset','opacity','style'];
  const appearance=(v:Record<string,unknown>,path:string)=>{
    if(Array.isArray(v.layers))v.layers.forEach((l,i)=>{
      const layer=asRecord(l);if(layer)fields(layer,layerFields,path+'/layers/'+i+'/');
    });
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
