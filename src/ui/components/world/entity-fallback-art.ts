import type {AreaDef,SpotDef} from '../../../data-services/contracts/world';
import type {EnhancementDef} from '../../../data-services/contracts/enhancement';
import type {AffectorPackDef} from '../../../engine/contracts/affector';
import type {TagPath} from '../../../engine/core/tag';

import {fallbackArtCatalog,type AreaFallback,type SpotFallback,type EnhancementFallback,type EntityFallback} from '../../../arona-clicker/content/world-pics';
import {renderBuiltinSvg} from '../../../data-services/builtin-svg';
import {safePictureUrl,type PicDef} from '../../../data-services/contracts/pic';
import type {PicQueryPort} from '../../../arona-clicker/contracts/presentation/pic-query';
import {renderSelectedPicture,matchedBuiltinSvg,svgPictureMask} from '../shared/selected-picture';
import {escapeHtml} from '../../presentation/view-format';
export {fallbackArtCatalog};
export type {AreaFallback,SpotFallback,EnhancementFallback,EntityFallback};

function tags(paths:readonly TagPath[]|undefined):Set<string>{
  return new Set((paths??[]).flatMap(path=>path.map(segment=>segment.replace(/^.*:/,'').toLowerCase())));
}
const contains=(set:Set<string>,...values:string[])=>values.some(value=>set.has(value));
const matches=(name:string,pattern:RegExp)=>pattern.test(name);

// Areas often have no tags in the shipped content. Common vocabulary is a
// low-priority visual hint, never a dependency on any built-in entity ID.
export function areaFallback(def?:Pick<AreaDef,'name'|'tags'>):AreaFallback{
  if(!def)return 'area:generic';
  const t=tags(def.tags),n=def.name;
  if(contains(t,'ruins','abandoned','derelict'))return 'area:ruins';
  if(contains(t,'campus','school','academy','classroom'))return 'area:campus';
  if(contains(t,'office','archive','administration','library'))return 'area:office';
  if(contains(t,'laboratory','research','tech','server'))return 'area:research';
  if(contains(t,'commercial','shop','market','dining'))return 'area:commerce';
  if(contains(t,'industrial','hangar','factory','transport','logistics','vehicle'))return 'area:industrial';
  if(contains(t,'outdoor','park','field','rooftop','waterfront'))return 'area:outdoor';
  if(contains(t,'culture','faith','church','hall','tea'))return 'area:cultural';
  if(matches(n,/废弃|废墟|遗迹|荒废|ruin|abandoned/i))return 'area:ruins';
  if(matches(n,/校舍|校园|教室|学校|学园|campus|school|academy/i))return 'area:campus';
  if(matches(n,/办公室|主厅|资料室|档案|本部|行政|office|archive|library|headquarters/i))return 'area:office';
  if(matches(n,/实验|研究|服务器|机房|数据中心|laborator|research|server/i))return 'area:research';
  if(matches(n,/商业|食堂|商场|商店|市场|街区|market|shop|canteen|commercial/i))return 'area:commerce';
  if(matches(n,/机库|工厂|车站|车库|工业|轨道|hangar|factory|station|depot/i))return 'area:industrial';
  if(matches(n,/天台|堤防|公园|广场|海岸|草地|rooftop|park|embankment|outdoor/i))return 'area:outdoor';
  if(matches(n,/圣堂|礼堂|茶话|茶室|剧院|cathedral|chapel|tea room|theater/i))return 'area:cultural';
  return 'area:generic';
}

export function spotFallback(def?:Pick<SpotDef,'name'|'tags'|'functionalities'>,effectiveTags?:readonly TagPath[]):SpotFallback{
  if(!def)return 'spot:generic';
  const t=tags(effectiveTags??def.tags),n=def.name,kind=new Set(def.functionalities?.map(f=>f.kind));
  // Explicit operation types and specific tags override generic income/tech.
  if(kind.has('mapEntry')||contains(t,'investigation','field','exploration'))return 'spot:investigation';
  if(kind.has('shop')||contains(t,'shop','business','market'))return 'spot:shop';
  if(kind.has('retireInitRun')||contains(t,'maintenance','reset'))return 'spot:maintenance';
  if(contains(t,'vehicle','logistics','transport'))return 'spot:transport';
  if(contains(t,'archive','book','library'))return 'spot:archive';
  if(contains(t,'training','sport'))return 'spot:training';
  if(contains(t,'rest','tea','cafe'))return 'spot:rest';
  if(contains(t,'credit','production','manufacturing','resource'))return 'spot:production';
  if(contains(t,'communication','comms','network','link')||matches(n,/通讯|联络|信号|通信|communication|comms|radio/i))return 'spot:communication';
  if(contains(t,'recruitment','gacha')||kind.has('gacha'))return 'spot:recruitment';
  if(contains(t,'tactical','combat','intel'))return 'spot:investigation';
  if(contains(t,'tech','research','math','game','display','theme'))return 'spot:research';
  if(kind.has('parkInit'))return 'spot:communication';
  if(matches(n,/训练|体育|练习|training|gym/i))return 'spot:training';
  if(matches(n,/研究|实验|分析|终端|计算|research|laborator|computer/i))return 'spot:research';
  if(kind.has('flow')||kind.has('linearYield')||kind.has('clickYield'))return 'spot:production';
  return 'spot:generic';
}

export function enhancementFallback(def?:Pick<EnhancementDef,'name'|'tags'|'effects'|'addsFunctionalities'>,packs:readonly AffectorPackDef[]=[]):EnhancementFallback{
  if(!def)return 'enhancement:generic';
  const t=tags(def.tags),n=def.name,entries=packs.flatMap(pack=>pack.entries);
  const ops=new Set([...def.effects,...entries.flatMap(entry=>[...entry.effects,...(entry.perTickEffects??[])])].map(effect=>effect.op));
  if(contains(t,'theme','appearance')||ops.has('setTheme'))return 'enhancement:theme';
  if(contains(t,'medical','health','heal'))return 'enhancement:medical';
  if(contains(t,'character','training','affinity','recruitment')||ops.has('grantCharacter')||def.addsFunctionalities?.some(fn=>fn.kind==='gacha'))return 'enhancement:character';
  if(contains(t,'unlock','capability')||ops.has('unlockInit')||ops.has('revealInformation')||ops.has('acquireAreaMap')||packs.some(pack=>pack.capabilities?.length))return 'enhancement:unlock';
  if(contains(t,'defense','combat','tactical','security'))return 'enhancement:defense';
  if(contains(t,'logistics','vehicle','transport','area')||entries.some(entry=>entry.areaConnections?.length||entry.areaTransitNetworks?.length))return 'enhancement:logistics';
  if(contains(t,'intel','tech','network','research'))return 'enhancement:technology';
  if(contains(t,'credit','economy','resource','income')||ops.has('addResource')||ops.has('setResource')||entries.some(entry=>entry.flows?.length))return 'enhancement:economy';
  if(matches(n,/财政|信用|拨款|投资|基金|速采|finance|income|grant|fund/i))return 'enhancement:economy';
  if(matches(n,/训练|学生|角色|好感|training|affinity/i))return 'enhancement:character';
  if(matches(n,/解锁|权限|开放|unlock|access/i))return 'enhancement:unlock';
  if(matches(n,/庇护|防护|安全|shield|defen[cs]e/i))return 'enhancement:defense';
  if(matches(n,/部署|后勤|物流|供应链|logistics|deploy/i))return 'enhancement:logistics';
  if(contains(t,'efficiency','core','field')||entries.some(entry=>entry.zoneModifiers?.length))return 'enhancement:efficiency';
  return 'enhancement:generic';
}

/** A single geometry works in both light and dark contexts. Banner framing
 * leaves the text half free; neither the picture nor its type consumes clicks. */
/** The same small illustration slot in navigation and the facility ledger.
 * The caller supplies an escaped semantic image identity only when disclosed. */
export function renderFallbackIconSlot(key:EntityFallback,cssClass:string,identity?:{part:string;entity:string},pics?:PicQueryPort):string{
  return `<span class="${cssClass} next-area-image-slot" data-next-typed-fallback data-next-image-fallback="${key}"${identity?` data-next-image-part="${identity.part}" data-next-image-entity="${identity.entity}"`:''} aria-hidden="true"><span data-next-image-placeholder>${renderFallbackArt(key,'icon',identity?undefined:pics)}</span></span>`;
}
export function renderFallbackArt(key:EntityFallback,format:'icon'|'banner'='icon',pics?:PicQueryPort):string{
  const picture=fallbackArtCatalog[key],definition=pics?.defOf(picture.id);
  return renderPreparedFallback(key,format,definition,definition?pics?.urlOf(picture.id):undefined);
}
/** Managed slots may supply the already decoded URL from visual readiness. */
export function renderPreparedFallback(key:EntityFallback,format:'icon'|'banner',definition?:PicDef,url?:string):string{
  const picture=fallbackArtCatalog[key];
  const selected=matchedBuiltinSvg(definition,url);
  // The same currently adopted resource drives both the square icon and
  // its composed banner. Missing bytes retain the original trusted fallback.
  const bannerArt=safePictureUrl(url)
    ?selected?renderBuiltinSvg(selected,'width="64" height="64"')
      :svgPictureMask(definition,url,'width="64" height="64"')||`<image href="${escapeHtml(url)}" width="64" height="64" preserveAspectRatio="xMidYMid meet"/>`
    :renderBuiltinSvg(picture,'width="64" height="64"');
  if(format==='banner')return `<svg class="next-area-art next-entity-fallback-art" data-next-image-placeholder="" data-fallback-kind="${key}" data-fallback-pic="${picture.id}" viewBox="0 0 500 200" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
    <path d="M250 200 395 0h105L355 200ZM195 200 340 0h24L220 200Z" fill="var(--fallback-accent,#46bcf3)" opacity=".10"/>
    <path d="M258 171 380 6m50 181 67-91M295 193h182" stroke="var(--fallback-ink,#294561)" stroke-width="1.5" opacity=".15" fill="none"/>
    <g transform="translate(322 19) scale(2.56)">${bannerArt}</g>
    <path d="m316 33 4 9 9 4-9 4-4 9-4-9-9-4 9-4ZM476 19l3 6 6 3-6 3-3 6-3-6-6-3 6-3Z" fill="var(--fallback-spark,#ffe83f)" opacity=".85"/>
  </svg>`;
  const attrs=`class="next-entity-fallback-art" data-fallback-kind="${key}" data-fallback-pic="${picture.id}" aria-hidden="true" focusable="false"`;
  return renderSelectedPicture(definition,url,attrs)||renderBuiltinSvg(picture,attrs);
}