import { contrast,literal,mixPerceptual,validColor } from './color';
import { checked,type Color,type Ink,type Samples } from './types';
const black=literal('#000000'),white=literal('#ffffff'),deep=literal('#172033');
function minimum(samples:Samples,color:Color):number|null{
  if(samples.confidence==='unknown'||!samples.colors.length||!validColor(color)||samples.colors.some(c=>!validColor(c)||c.a!==1))return null;
  return Math.min(...samples.colors.map(bg=>checked(contrast(color,bg))));
}
/** Pure evaluation: a caller must render any returned plate locally behind the identified ink. */
export function chooseInk(samples:Samples,preferred:Color,target=4.5,fixed=false,region='body'):Ink{
  if(!validColor(preferred)||!Number.isFinite(target)||target<1||target>21)throw Error('invalid-foreground-input');
  const beforeMinimum=minimum(samples,preferred);
  const original=(status:Ink['status'],reason:string):Ink=>({color:preferred,target,minimum:beforeMinimum,
    confidence:beforeMinimum===null?'unknown':samples.confidence,status,reason,fixed,beforeMinimum,region});
  if(beforeMinimum!==null&&beforeMinimum>=target)return original('pass','preferred-valid');
  if(fixed)return original(beforeMinimum===null?'unknown':'risk','fixed-ink');
  const candidates=[deep,white,black];
  // A solid preferred candidate is preferred; otherwise choose an obvious dark/light alternative
  // before attempting a protection plate. Retain alpha if the preferred candidate already passes.
  for(const color of candidates){
    const score=minimum(samples,color);
    if(score!==null&&score>=target) return {...original('pass','alternate-ink'),color,minimum:score};
  }
  // For future unusually high targets, try a small calibrated lightness change.
  for(const end of [black,white]){
    for(const t of [.15,.3,.5,.75]){
      const color=checked(mixPerceptual(preferred,end,t)),score=minimum(samples,color);
      if(score!==null&&score>=target)return {...original('pass','adjusted-ink'),color,minimum:score};
      }
  }
  // Unknown imagery requires opaque protection. The renderer may use it only behind the named ink.
  // Fully opaque also guarantees the requested ratio for sampled gradients with conflicting extremes.
  const plate=white,color=black;
  return {color,plate,target,minimum:checked(contrast(color,plate)),confidence:'known',status:'pass',
    beforeMinimum,fixed,region,reason:beforeMinimum===null?'unknown-background-protected':'conflicting-background-protected'};
}
