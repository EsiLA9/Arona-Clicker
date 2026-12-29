import {mapNodeShapes} from './area-map';
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const symbols=['pin','home','school','book','shop','gate','flag','train'] as const;
// Only old fields identify legacy artwork. Common fields by themselves do not
// imply a bottom plate, ring or elevation decoration in the current format.
export function migrateMapAppearance(value:unknown):unknown {
  if(!object(value))return value;
  const legacy=['kind','symbol','iconPicId','footprint','pillar'].some(key=>key in value)||typeof value.plate==='boolean'
    ||object(value.ring)&&(value.ring.style==='none'||value.ring.style===undefined);
  if(!legacy||'art' in value||'elevationDecoration' in value)return value;
  const {kind,symbol,iconPicId,footprint,pillar,plate,ring,...rest}=value;
  const next:Record<string,unknown>={...rest};
  const validKind=kind===undefined||['point','landmark','portal'].includes(String(kind));
  const validSymbol=symbol===undefined||[...mapNodeShapes,...symbols].includes(symbol as never);
  if(!validKind||!validSymbol||[footprint,pillar].some(v=>v!==undefined&&typeof v!=='boolean'))return value;
  const chosen=symbol??(kind==='portal'?'gate':kind==='landmark'?'pin':'circle');
  next.art=iconPicId!==undefined?{kind:'picture',picId:iconPicId}:mapNodeShapes.includes(chosen as never)
    ?{kind:'shape',shape:chosen}:{kind:'picture',picId:'base:map-node(pic):'+chosen};
  if(plate===true)next.plate={shape:'circle',expand:5};
  else if(plate!==undefined&&plate!==false)next.plate=plate;
  if(ring!==undefined&&(!object(ring)||ring.style!=='none'))next.ring=object(ring)?{...ring,style:ring.style??'solid'}:ring;
  if(footprint===true||pillar===true){
    next.elevation=rest.elevation??0;
    next.elevationDecoration={style:footprint===true&&pillar===true?'both':footprint===true?'projection':'support'};
  }
  return next;
}
export function migrateMapNodeArt<T>(map:T):T {return normalizeAreaMap(map)}
export function normalizeAreaMap<T>(map:T):T {
  if(!object(map)||!Array.isArray(map.nodes))return map;
  let changed=false;
  const nodes=map.nodes.map(node=>{
    if(!object(node))return node;
    const appearance=migrateMapAppearance(node.appearance);
    const legacy='action' in node||'actionCondition' in node;
    if(appearance===node.appearance&&!legacy)return node;
    changed=true;
    const next:Record<string,unknown>={...node,...(appearance!==undefined?{appearance}:{})};
    if(!legacy||'functionalities' in node)return next;
    const action=node.action;
    if(action!==undefined&&!object(action))return next;
    if((!action||action.kind==='inspect')&&node.actionCondition!==undefined)return next;
    if(action&&action.kind!=='inspect'){
      if(!['selectInit','selectEnhancement','attemptAreaTravel','openMap'].includes(String(action.kind))||'id' in action||'condition' in action)return next;
      next.functionalities=[{...action,id:'main',...(node.actionCondition!==undefined?{condition:node.actionCondition}:{})}];
    }
    delete next.action;delete next.actionCondition;
    return next;
  });
  return changed?{...map,nodes} as T:map;
}

/** Missing files are cosmetic only when every actual reference is a node main picture. */
export function nodeArtPicturePath(table:string,path:string|undefined):boolean {
  return table==='areaMaps'&&!!path&&/^\$\.nodes\[\d+\]\.appearance\.(art\.picId|iconPicId)$/.test(path);
}
