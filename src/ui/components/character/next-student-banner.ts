export const profileSky=`<svg viewBox="0 0 260 120" preserveAspectRatio="xMaxYMax slice" class="next-contact-sky" aria-hidden="true">
 <path fill="#fff" opacity=".45" d="M60 87Q72 70 92 75Q121 41 155 69Q163 47 182 51Q220 12 238 38L260 37V120H25Z"/>
 <path d="M100 117V83H142V61H156V78H181V47H202V87H250V120" fill="var(--game-primary,#8ddcff)"/>
 <g fill="#e9faff"><path d="M169 120V52L196 42V120ZM206 120V71L265 56V120ZM95 120V96L165 76V120Z"/><path d="M194 42L206 48V120H194ZM165 76L173 80V120H165Z" fill="var(--game-primary,#80c3ff)"/></g>
 <path d="M182 47V15M184 26H199M177 33H190" stroke="#fff" stroke-width="2"/>
 <path d="M213 80L260 69M213 91L260 80M213 102L260 92M111 102L165 88M111 112L165 99M176 70L189 66M176 81L189 77M176 92L189 88" stroke="var(--game-primary,#87c8fd)" stroke-width="6" stroke-dasharray="9 3"/>
 <path d="M0 110L260 0M145 0L70 120" stroke="#fff" opacity=".3"/>
 <path fill="white" d="M226 9L229 18 238 21 229 24 226 33 223 24 214 21 223 18ZM138 23l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></svg>`;
/** Same five-point geometry for earned and unearned stars; the curve supplies capacity. */
export function studentStars(stars:number,maximum=stars):string{
  const count=Math.max(stars,maximum),label='星级 '+stars+(count>0?' / '+count:'');
  const star=(filled:boolean)=>'<svg viewBox="0 0 24 24" aria-hidden="true" class="'+(filled?'is-earned':'is-empty')+'"><path d="M12 2.4 14.82 8.12 21.13 9.04 16.57 13.49 17.65 19.78 12 16.81 6.35 19.78 7.43 13.49 2.87 9.04 9.18 8.12Z" stroke-linejoin="round" stroke-width="1.5"/></svg>';
  const content=count>7?star(stars>0)+'<small>'+stars+' / '+count+'</small>':count>0?Array.from({length:count},(_,i)=>star(i<stars)).join(''):'<small>0</small>';
  return '<strong class="next-contact-stars" role="img" aria-label="'+label+'" title="'+label+'">'+content+'</strong>';
}
export function affectionBadge(level:number):string{
  const label='好感等级 '+level;
  return `<span class="next-contact-affection" role="img" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 41C20 38 3 26 3 15A11.5 11.5 0 0 1 24 8A11.5 11.5 0 0 1 45 15C45 26 28 38 24 41Z" fill="currentColor" stroke="white" stroke-width="3" stroke-linejoin="round"/></svg>
    <b>${level}</b></span>`;
}
