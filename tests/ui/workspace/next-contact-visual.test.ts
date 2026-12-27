// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {createNextUIContext} from '../../../src/ui/runtime/context';
import {ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';
import {withRecipePalette} from '../../../src/ui/controller/theme-lab-draft';
import {buildNextVariantAvatarStack,buildNextVisualStacks,buildNextItemIconStack,type NextVisualStack} from '../../../src/ui/components/world/next-visual-layers';
import {NextAreaVisualRuntime} from '../../../src/ui/workspace/next-area-visual';
import {prepareNextLocalPaint,resolveNextLocalScheme} from '../../../src/ui/workspace/game-page-theme';
import {characterFacts} from '../../../src/ui/presentation/character-facts';
import {serialize} from '../../../src/engine/theme-next/color';
import {checked} from '../../../src/engine/theme-next/types';
import type {ThemeDef} from '../../../src/engine/types/theme';
import {zipPathOf,isZipPicSrc} from '../../../src/data-services/contracts/pic';

const a='base:variant:test_contact_avatar',b='base:variant:test_contact_color',hidden='base:variant:test_contact_hidden',pic='base:avatar(pic):hoshino';
const left='contact-avatar:'+a,right='contact-summary-avatar:'+a;
const owner=(id:string)=>({kind:'variant' as const,id,hostId:'card'});
const theme=(hex:string):ThemeDef=>({roleColors:{primary:{kind:'literal',hex}}});
const color=(scheme:ReturnType<typeof resolveNextLocalScheme>)=>checked(serialize(scheme.roles.primary.value));
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
function fixture(itemIcon=false){
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  if(itemIcon)pack.items.find(item=>item.id==='base:item:field_note')!.icon=pic;
  const template=pack.characterVariants!.find(v=>v.id==="base:variant:hoshino")!;
  for(const [id,hex,group] of [[a,'#b52840',undefined],[b,'#198041','base:colorgroup:shiroko-duotone'],[hidden,'#6a31a8',undefined]] as const){
    const variant={...structuredClone(template),id,name:id,displayName:id,isDefault:false,avatar:pic,colorGroupId:group,theme:theme(hex),
      presentation:{default:{name:id,description:'test',theme:theme(hex)}}};
    pack.characterVariants!.push(variant);
  }
  game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  const def=game.pics.defOf(pic)!;game.pics.register('base',[{path:isZipPicSrc(def.src)?zipPathOf(def.src):def.src,url:'/test-contact-avatar.png'}]);
  const cache=new ConsumerThemeCache();
  const context=(characterId?:string,preview=false)=>{
    const raw=game.colorSystem.selectThemeInput({viewId:'next-contact-visual',mode:'game',characterId,contentRevision:'1',sessionRevision:1});
    return createNextUIContext(game,preview?withRecipePalette(raw,[{id:'test-recipe',role:'primary',color:{kind:'literal',hex:'#c29121'}}]):raw,undefined,undefined,undefined,cache);
  };
  return {game,context};
}
it('Variant source behind actual acquisition and SVG priority; local paint uses effective declaration and preserves selected root preview',()=>{
  const {game,context}=fixture();
  try{
    let ctx=context();
    expect(characterFacts(game,{kind:'variant',id:a},'owned')).toBeUndefined();
    expect(buildNextVariantAvatarStack(ctx,a,left)).toBeUndefined();
    expect(buildNextVisualStacks(ctx,{kind:'variant',id:hidden},{background:[{kind:'image',value:pic}]}).every(stack=>stack.layers.length===0)).toBe(true);
    expect(resolveNextLocalScheme(ctx,owner(hidden))).toBe(ctx.next!.root);
    game.mutations.acquireCharacter(a,'story');game.mutations.acquireCharacter(b,'story');
    ctx=context();
    const stack=buildNextVariantAvatarStack(ctx,a,left)!;
    expect(stack.layers[0].paint).toMatchObject({kind:'image',picId:pic});
    expect(stack.entity).toEqual({kind:'variant',id:a});expect(stack.part).toBe(left);
    expect(buildNextVariantAvatarStack(ctx,b,'contact-avatar:'+b)).toBeUndefined();
    expect(characterFacts(game,{kind:'variant',id:b},'owned')?.avatarColors).toBeTruthy();
    expect(color(resolveNextLocalScheme(ctx,owner(a)))).toBe('#b52840');
    expect(color(resolveNextLocalScheme(ctx,owner(b)))).toBe('#198041');
    const preview=context(a,true);
    expect(resolveNextLocalScheme(preview,owner(a))).toBe(preview.next!.root);
    expect(prepareNextLocalPaint(preview,owner(a))).toEqual({});
    expect(color(resolveNextLocalScheme(preview,owner(b)))).toBe('#198041');
    const equipment='base:colorequipment:schale-badge';
    game.mutations.collectEquipment(equipment);expect(game.mutations.equipEquipment(a,equipment).ok).toBe(true);
    const equipped=context();
    expect(characterFacts(game,{kind:'variant',id:a},'owned')?.avatarColors).toBeTruthy();
    expect(buildNextVariantAvatarStack(equipped,a,left)).toBeUndefined();
    expect(color(resolveNextLocalScheme(equipped,owner(a)))).not.toBe('#b52840');
    game.mutations.setEntityThemeSlot('variant:'+a,{kind:'custom',customTheme:theme('#7122b2')});
    expect(color(resolveNextLocalScheme(context(),owner(a)))).toBe('#7122b2');
  }finally{game.dispose();}
});
it('actual native roster and inspector avatar parts share one decode and release independently',async()=>{
  const {game,context}=fixture();
  const root=document.body.appendChild(document.createElement('main'));
  const jobs:{url:string;signal:AbortSignal;finish:(success:boolean)=>void}[]=[];
  const runtime=new NextAreaVisualRuntime(root,{}, {load:(url,signal)=>new Promise(finish=>jobs.push({url,signal,finish}))});
  const append=(part:string)=>{
    const slot=document.createElement('span');slot.dataset.nextImagePart=part;slot.dataset.nextImageEntity='variant:'+a;
    root.append(slot);return slot;
  };
  const update=(sources:NextVisualStack[])=>runtime.update(context(),{sources}, {immediate:true});
  try{
    game.mutations.acquireCharacter(a,'story');
    const list=append(left),profile=append(right),ctx=context();
    const listStack=buildNextVariantAvatarStack(ctx,a,left)!,profileStack=buildNextVariantAvatarStack(ctx,a,right)!;
    update([listStack,profileStack]);await flush();
    expect(jobs).toHaveLength(1);expect(jobs[0].url).toBe('/test-contact-avatar.png');
    expect(list.hasAttribute('data-next-image-ready')).toBe(false);
    profile.remove();update([listStack]);expect(jobs[0].signal.aborted).toBe(false);
    jobs[0].finish(true);await flush();
    expect(list.querySelector('[data-next-layer-pic]')?.getAttribute('data-next-layer-pic')).toBe(pic);
    expect(profile.querySelector('[data-next-managed-layer]')).toBeNull();
    expect(list.hasAttribute('data-next-image-ready')).toBe(true);
  }finally{runtime.dispose();game.dispose();root.remove();}
});

it('targeted avatar replacement keeps the unrelated Variant receipt and ignores its own retired layer',async()=>{
  const {game,context}=fixture();
  const root=document.body.appendChild(document.createElement('main'));
  const jobs:{url:string;signal:AbortSignal;finish:(success:boolean)=>void}[]=[];
  const runtime=new NextAreaVisualRuntime(root,{}, {load:(url,signal)=>new Promise(finish=>jobs.push({url,signal,finish}))});
  const append=(part:string,id:string)=>{
    const slot=document.createElement('span');slot.dataset.nextImagePart=part;slot.dataset.nextImageEntity='variant:'+id;
    root.append(slot);return slot;
  };
  try{
    game.mutations.acquireCharacter(a,'story');game.mutations.acquireCharacter(hidden,'story');
    const otherPart='contact-avatar:'+hidden;
    const list=append(left,a),other=append(otherPart,hidden),ctx=context();
    const model={sources:[buildNextVariantAvatarStack(ctx,a,left)!,buildNextVariantAvatarStack(ctx,hidden,otherPart)!],
      overviewAllowed:true,destinations:[],spots:[],stories:[]};
    runtime.update(ctx,model,{immediate:true});await flush();
    expect(jobs).toHaveLength(1);
    const equipment='base:colorequipment:schale-badge';
    game.mutations.collectEquipment(equipment);
    expect(game.mutations.equipEquipment(a,equipment).ok).toBe(true);
    expect(buildNextVariantAvatarStack(context(),a,left)).toBeUndefined();
    list.remove(); // the actual next row uses its generated SVG instead
    runtime.update(context(),{...model,sources:[],visualVariantId:a},{immediate:true});
    expect(jobs[0].signal.aborted).toBe(false);
    jobs[0].finish(true);await flush();
    expect(list.querySelector('[data-next-managed-layer]')).toBeNull();
    expect(other.hasAttribute('data-next-image-ready')).toBe(true);
    const layer=other.querySelector('[data-next-managed-layer]');
    expect(layer).not.toBeNull();
    runtime.update(context(),{...model,sources:[],visualVariantId:a},{immediate:true});
    expect(other.querySelector('[data-next-managed-layer]')).toBe(layer);
    expect(jobs).toHaveLength(1);
  }finally{runtime.dispose();game.dispose();root.remove();}
});
it('registered item icon enters the existing decoder once for the two real slots, and retired detail is ignored',async()=>{
  const {game,context}=fixture(true),id='base:item:field_note',ctx=context();
  const root=document.body.appendChild(document.createElement('main'));
  const jobs:{url:string;signal:AbortSignal;finish:(success:boolean)=>void}[]=[];
  const runtime=new NextAreaVisualRuntime(root,{}, {load:(url,signal)=>new Promise(finish=>jobs.push({url,signal,finish}))});
  const append=(part:string)=>{
    const slot=document.createElement('span');slot.dataset.nextImagePart=part;slot.dataset.nextImageEntity='item:'+id;
    root.append(slot);return slot;
  };
  try {
    const grid=append('inventory-grid:'+id),detail=append('inventory-detail:'+id);
    const a=buildNextItemIconStack(ctx,id,grid.dataset.nextImagePart!)!,b=buildNextItemIconStack(ctx,id,detail.dataset.nextImagePart!)!;
    expect(a.entity).toEqual({kind:'item',id});expect(a.layers[0].paint).toMatchObject({kind:'image',picId:pic,fit:'contain'});
    expect(buildNextItemIconStack(ctx,'base:item:energy_drink','ordinary')).toBeUndefined();
    runtime.update(ctx,{sources:[a,b]},{immediate:true});await flush();
    expect(jobs).toHaveLength(1);expect(jobs[0].url).toBe('/test-contact-avatar.png');
    detail.remove();runtime.update(ctx,{sources:[a]},{immediate:true});
    expect(jobs[0].signal.aborted).toBe(false);
    jobs[0].finish(true);await flush();
    expect(grid.querySelector('[data-next-layer-pic]')?.getAttribute('data-next-layer-pic')).toBe(pic);
    expect(detail.querySelector('[data-next-managed-layer]')).toBeNull();
  }finally{runtime.dispose();root.remove();game.dispose();}
});
