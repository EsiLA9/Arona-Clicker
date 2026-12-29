import type {AreaMapNodeDef} from '../../data-services/contracts/area-map';

const areaSymbols:Partial<Record<string,'home'|'book'|'gate'|'flag'>>={
  schale_main:'home',schale_library:'book',schale_hangar:'gate',schale_rooftop:'flag',
};

export function baseMapArtwork(id:string,primary:boolean):NonNullable<AreaMapNodeDef['appearance']>{
  if(id==='millennium_lab'||id==='millennium_server'){
    const lab=id==='millennium_lab';
    return {art:lab?{kind:'picture',picId:'base:map-node(pic):school'}:{kind:'shape',shape:'diamond'},size:40,plate:{shape:'circle',expand:5},compensateScale:true,
      elevation:lab?96:-84,elevationDecoration:{style:'both'},
      ring:{style:'solid',width:2,gap:11,color:'#529dbc'}};
  }
  if(id==='millennium_canteen')return {art:{kind:'picture',picId:'base:map-node(pic):shop'},size:40,plate:{shape:'circle',expand:5},ring:{gap:11,style:'dashed'}};
  return {
    art:areaSymbols[id]?{kind:'picture',picId:'base:map-node(pic):'+areaSymbols[id]}:{kind:'shape',shape:'circle'},size:40,
    shadow:{width:46,height:12,offsetX:3,offsetY:18,color:'#29456133'},
    ring:{style:primary?'solid':'dashed',width:1.5,gap:9,color:'#619aba'},
  };
}
