import { VariantTranslationService } from '../services/character/variant-translation-service';
import type { VariantTranslationContentResolver,VariantTranslationPort } from '../contracts/character/variant-translation';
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
    const translationPort=Object.freeze<VariantTranslationPort>({
      preview:request=>deps.authorize(()=>translation.preview(request)),
      confirm:token=>deps.authorize(()=>translation.confirm(token)),
      restore:snapshot=>deps.authorize(()=>translation.restore(snapshot)),
    });
    return {translation,translationPort};
  }catch(error){translation.invalidatePreviews();throw error;}
}
