import { describe,it,expect } from 'vitest';
import { compareNextPlayScenes,nextPlayOwnerKey,nextPlayScene,nextPlayScrollKey } from '../../../src/ui/workspace/next-play-scene';

const owner=(revision=1,worldProgressId='run-a')=>nextPlayOwnerKey({generation:'instance-1',progressId:'save-a',activeInit:'office',worldProgressId,revision});
const initial=nextPlayScene(owner(),'main',{kind:'game'},{nextAreaSpotId:'stale',conversationVariantId:null});
const area=nextPlayScene(owner(),'main',{kind:'area',areaId:'main'},{conversationVariantId:null});
describe('Next Play: separate route, physical Area and owner',()=>{
  it('keeps the same run shell while changing chat, region and focus',()=>{
    expect(initial.focusId).toBe('');
    expect(compareNextPlayScenes(initial,area)).toMatchObject({sameOwner:true,areaChanged:false,modeChanged:true});
    const a=nextPlayScene(owner(),'main',{kind:'area',areaId:'main'},{nextAreaSpotId:'printer',conversationVariantId:null});
    const b=nextPlayScene(owner(),'main',{kind:'area',areaId:'main'},{nextAreaSpotId:'terminal',conversationVariantId:null});
    expect(compareNextPlayScenes(a,b)).toMatchObject({sameOwner:true,areaChanged:false,modeChanged:false,focusChanged:true});
    expect(nextPlayScrollKey(a,'next-area-left')).toBe(nextPlayScrollKey(b,'next-area-left'));
    expect(nextPlayScrollKey(a,'next-area-detail')).not.toBe(nextPlayScrollKey(b,'next-area-detail'));
    expect(compareNextPlayScenes(b,b).sceneChanged).toBe(false);
    const enhancement=nextPlayScene(owner(),'main',{kind:'area',areaId:'main'},{nextAreaEnhancementId:'terminal',conversationVariantId:null});
    expect(compareNextPlayScenes(b,enhancement).focusChanged).toBe(true);
    expect(nextPlayScrollKey(b,'next-area-detail')).not.toBe(nextPlayScrollKey(enhancement,'next-area-detail'));
    expect(nextPlayScrollKey(b,'next-area-right')).toBe(nextPlayScrollKey(enhancement,'next-area-right'));
  });
  it('same Area IDs in another run or content revision are not the same scene',()=>{
    const library=nextPlayScene(owner(),'library',{kind:'game'},{conversationVariantId:null});
    expect(compareNextPlayScenes(initial,library)).toMatchObject({sameOwner:true,areaChanged:true});
    for(const key of [owner(2),owner(1,'run-b')]){
      const revived=nextPlayScene(key,'main',{kind:'game'},{conversationVariantId:null});
      expect(compareNextPlayScenes(initial,revived)).toMatchObject({sameOwner:false,areaChanged:true,chatChanged:true});
      expect(nextPlayScrollKey(initial,'next-area-left')).not.toBe(nextPlayScrollKey(revived,'next-area-left'));
    }
  });
});

it('separates selected Variant, actual private owner, real channel and side scroll',()=>{
  const route={kind:'contacts'} as const;
  const workspace={type:'contacts' as const,selectedVariantId:'same-name-A',conversationVariantId:'same-name-A',returnContext:{leftTab:'area',centerTab:'chat',rightTab:'spot',selectedVariantId:null,conversationVariantId:null}};
  const first=nextPlayScene(owner(),'main',route,{conversationVariantId:'mirror',selectedVariantId:'mirror',workspace});
  expect(first.chatOwner).toBe('same-name-A');
  const second=nextPlayScene(owner(),'main',route,{conversationVariantId:null,workspace:{...workspace,selectedVariantId:'same-name-B',conversationVariantId:'same-name-B'}});
  expect(compareNextPlayScenes(first,second)).toMatchObject({modeChanged:false,chatChanged:true,selectionChanged:true});
  expect(nextPlayScrollKey(first,'next-contacts-left')).toBe(nextPlayScrollKey(second,'next-contacts-left'));
  expect(nextPlayScrollKey(first,'next-contacts-right')).not.toBe(nextPlayScrollKey(second,'next-contacts-right'));
  const channel=nextPlayScene(owner(),'main',route,{conversationVariantId:'same-name-A',workspace,storyReplay:{entryId:'story',owner:'same-name-A',replayId:'real-channel',isReplay:false,entries:[],chatTexts:[]}});
  expect(compareNextPlayScenes(first,channel)).toMatchObject({modeChanged:false,chatChanged:true,selectionChanged:false});
});
