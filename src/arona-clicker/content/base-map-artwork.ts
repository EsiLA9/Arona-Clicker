import type {AreaMapNodeDef} from '../../data-services/contracts/area-map';

const areaSymbols:Partial<Record<string,'home'|'book'|'gate'|'flag'>>={
  schale_main:'home',schale_library:'book',schale_hangar:'gate',schale_rooftop:'flag',
};

export function baseMapArtwork(id:string,primary:boolean):NonNullable<AreaMapNodeDef['appearance']>{
  return {
    symbol:areaSymbols[id]??'circle',size:40,
    shadow:{width:46,height:12,offsetX:3,offsetY:18,color:'#29456133'},
    ring:{style:primary?'solid':'dashed',width:1.5,gap:9,color:'#619aba'},
  };
}
