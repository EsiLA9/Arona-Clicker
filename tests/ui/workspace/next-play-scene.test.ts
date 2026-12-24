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
  });
  it('same Area IDs in another run or content revision are not the same scene',()=>{
    const library=nextPlayScene(owner(),'library',{kind:'game'},{conversationVariantId:null});
    expect(compareNextPlayScenes(initial,library)).toMatchObject({sameOwner:true,areaChanged:true});
    for(const key of [owner(2),owner(1,'run-b')]){
      const revived=nextPlayScene(key,'main',{kind:'game'},{conversationVariantId:null});
      expect(compareNextPlayScenes(initial,revived)).toMatchObject({sameOwner:false,areaChanged:true,chatChanged:true});
    }
  });
});
