import { VariantTranslationService } from '../services/character/variant-translation-service';
import { VariantTrainingService } from '../services/character/variant-training-service';
import type { VariantTranslationContentResolver,VariantTranslationPort } from '../contracts/character/variant-translation';
import type { VariantTrainingPort } from '../contracts/character/variant-training';
import type { PlayerState } from '../types/state';

interface RuntimeVariantDependencies {
  content?:VariantTranslationContentResolver;
  getState():PlayerState;
  getVariant(id:string):{readonly id:string;readonly proto:string;readonly displayName?:string;readonly name?:string}|undefined;
  authorize<T>(work:()=>T):T;
}

/** Separate private owners and public capabilities. Every write-like action
 * is checked against the originating runtime's gate, including deferred use. */
export function createRuntimeVariantBindings(deps:RuntimeVariantDependencies){
  const translation=new VariantTranslationService({
    content:deps.content,getState:deps.getState,
    getVariant:id=>{const variant=deps.getVariant(id);return variant?{id:variant.id,proto:variant.proto}:undefined;},
  });
  try{
    const training=new VariantTrainingService({getState:deps.getState,getVariant:deps.getVariant});
    const translationPort=Object.freeze<VariantTranslationPort>({
      preview:request=>deps.authorize(()=>translation.preview(request)),
      confirm:token=>deps.authorize(()=>translation.confirm(token)),
      restore:snapshot=>deps.authorize(()=>translation.restore(snapshot)),
    });
    const trainingPort=Object.freeze<VariantTrainingPort>({
      getView:()=>training.getView(),
      preview:source=>deps.authorize(()=>training.preview(source)),
      start:token=>deps.authorize(()=>training.start(token)),
      commitRound:version=>deps.authorize(()=>training.commitRound(version)),
      save:()=>training.save(),
      load:checkpoint=>deps.authorize(()=>training.load(checkpoint)),
    });
    return {translation,training,translationPort,trainingPort};
  }catch(error){translation.invalidatePreviews();throw error;}
}
