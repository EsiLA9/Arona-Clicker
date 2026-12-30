import {renderSelectedPicture} from './selected-picture';
import { pictureUrl } from '../../../data-services/contracts/pic';
import { renderReferenceLabel } from './reference-preview';
import type { StoryCardGradient } from '../../../data-services/contracts/story-card-gradient';
import type { UIContext } from '../../runtime/context';
import { renderStoryIdentityPreview, type StoryIdentity } from '../story/story-identity';
import { naviIcon, type NaviItem, type NaviField } from './navi';

// Types are shared across Navi pickers; a StoryEntry can belong to either declaration table.
const tables:Readonly<Record<string,readonly string[]>>={
  story:['stories'],entry:['activeStories','passiveStories'],activeEntry:['activeStories'],passiveEntry:['passiveStories'],
  init:['inits'],area:['areas'],areaMap:['areaMaps'],spot:['spots'],enhancement:['enhancements'],
  item:['items'],resource:['resourceDefinitions'],character:['characters'],variant:['characterVariants'],
  image:['pics'],colorGroup:['colorGroups'],theme:['themes'],funclet:['funcletDefs'],
};
export function referenceTables(kind:string):readonly string[]{return tables[kind]??[];}

const icons:Record<string,string>={
  tag:'M3 4h9l9 9-8 8-10-10z M8 8h1v1H8z',
  init:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2q-9 10 0 20 9-10 0-20',
  story:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
  character:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 8 0 0 1 16 0',
};
export function entityNaviIcon(field:NaviField):string {
  return naviIcon(icons[field.kind==='variant'?'character':field.kind]??icons.tag);
}

/** Entity-dependent preview shared by the normal Navi field and the condition field. */
export function renderEntityNaviCard(ctx:UIContext,field:Pick<NaviField,'kind'>,item:NaviItem & {gradient?:StoryCardGradient;avatar?:string;picture?:string;storyIdentity?:StoryIdentity}):string|undefined {
  const e=ctx.escapeHtml;
  if(field.kind==='image'&&ctx.historicalAuthorFile)return renderReferenceLabel(ctx,item.value,item.label+' · 图片请在对应历史声明中查阅');
  if(item.disabled)return renderReferenceLabel(ctx,item.value,item.warning??item.label);
  if(['area','spot','enhancement','item'].includes(field.kind)){
    const data=!item.source?(field.kind==='area'?ctx.game.registry.areas.get(item.value):
      field.kind==='spot'?ctx.game.registry.spots.get(item.value):field.kind==='enhancement'?ctx.game.registry.enhancements.get(item.value):ctx.game.registry.items.get(item.value)):undefined;
    const ref=item.picture??(data&&('coverPicId' in data?data.coverPicId:'iconPicId' in data?data.iconPicId:undefined));
    const url=pictureUrl(ref,id=>ctx.game.pics.urlOf(id));
    if(url)return `<span class="nv-visual">${renderSelectedPicture(ref?ctx.game.pics.defOf(ref):undefined,url,'class="nv-picture"')}<span>${e(item.label)}<code>${e(item.value)}</code></span></span>`;
  }
  if(field.kind==='image'||field.kind==='variant'||field.kind==='character'){
    const variants=ctx.game.registry.characterVariants;
    const variant=field.kind==='variant'?variants.get(item.value):field.kind==='character'?[...variants.values()].find(v=>v.proto===item.value):undefined;
    const pic=field.kind==='image'?item.value:item.avatar??(!item.source?variant?.avatar:undefined);
    const url=pictureUrl(pic,id=>ctx.game.pics.urlOf(id),field.kind!=='image');
    const def=pic?ctx.game.pics.defOf(pic):undefined;
    return `<span class="nv-visual">${renderSelectedPicture(def,url,'class="nv-picture"')}<span>${e(item.label)}<code>${e(item.value)}</code>${field.kind==='image'&&def?.tintable?'<small>随主题换色</small>':''}</span></span>`;
  }
  if(['story','entry','activeEntry','passiveEntry'].includes(field.kind)){
    if(item.storyIdentity)return renderStoryIdentityPreview(ctx,item.storyIdentity);
    const gradient=item.gradient??(!item.source&&field.kind==='story'?ctx.game.registry.stories.get(item.value)?.cardGradient:undefined);
    return renderStoryIdentityPreview(ctx,{kind:field.kind==='story'?'story':'entry',id:item.value,title:item.label,gradient});
  }
  return renderReferenceLabel(ctx,item.value,item.label);
}
