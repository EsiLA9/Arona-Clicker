/** All tunables are finite numbers; only this TS recipe is used for released themes. */
import { fail,ok,type Result } from './types';
export type Recipe = Readonly<{version:number;canvas:number;panel:number;chroma:number;step:number;textMin:number;controlMin:number;minStateDistance:number}>;
export const defaultRecipe:Recipe=Object.freeze({version:1,canvas:.957,panel:.99,chroma:.032,step:.08,textMin:4.5,controlMin:3,minStateDistance:.035});
export const recipeParameters={
  canvas:{min:0,max:1,step:.01,unit:'OKLCH L',purpose:'画布底色明度'},
  panel:{min:0,max:1,step:.01,unit:'OKLCH L',purpose:'面板明度'},
  chroma:{min:0,max:1,step:.004,unit:'OKLCH C',purpose:'浅表面色度上限'},
  step:{min:0,max:1,step:.01,unit:'OKLCH L',purpose:'默认与交互态间明度差'},
  textMin:{min:1,max:21,step:.1,unit:'WCAG',purpose:'正文最低对比'},
  controlMin:{min:1,max:21,step:.1,unit:'WCAG',purpose:'图标与边界最低对比'},
  minStateDistance:{min:0,max:1,step:.01,unit:'OKLab ΔE',purpose:'视觉可区分的控件状态距离'},
} as const;
export function validateRecipe(input:Recipe):Result<Recipe>{
  const loc={ownerId:'recipe',path:'version'};
  if(!input||input.version!==1)return fail('invalid-recipe-version',loc);
  for(const key of Object.keys(recipeParameters) as (keyof typeof recipeParameters)[]){
    const {min,max}=recipeParameters[key],v=input[key];
    if(!Number.isFinite(v)||v<min||v>max)return fail('invalid-recipe-parameter',{...loc,path:key},[String(v)]);
  }
  return ok(input);
}
/** Role slot, base lightness, maximum chroma. Lightness null preserves the selected color.
 * Canvas/panel use the explicit recipe values; semantic signals use distinct hue families. */
export const roleParameters={
  primary:{slot:'primary',l:null,c:null},
  primaryStrong:{slot:'primary',l:.48,c:.19},
  bg:{slot:'primary',l:null,c:null},
  bgAlt:{slot:'secondary',l:null,c:null},
  panel:{slot:'primary',l:null,c:.012},
  panelLight:{slot:'primary',l:.93,c:null},
  text:{slot:'primary',l:.23,c:null},
  muted:{slot:'shadow',l:.45,c:null},
  line:{slot:'edge',l:.69,c:null},
  active:{slot:'secondary',l:.63,c:.18},
  highlight:{slot:'highlight',l:.82,c:.14},
  success:{slot:'accent',l:.48,c:.16},
  warning:{slot:'accent',l:.55,c:.16},
  danger:{slot:'accent',l:.48,c:.18},
  accent:{slot:'accent',l:null,c:null},
  playerBubble:{slot:'primary',l:.72,c:.15},
  npcBubble:{slot:'primary',l:.96,c:null},
  icon:{slot:'primary',l:.35,c:null},
  edge:{slot:'edge',l:.57,c:null},
} as const;
