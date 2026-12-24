import { LocalStorageAdapter, type StorageAdapter } from '../../data-services/persistence/storage-adapter';
import type { GamePagePreference } from './game-page-contracts';

/** A player preference is not a mounted page or a color-engine session. */
export const gamePagePreferenceKey='acprogram.game-page-renderer.v1';
const preferenceStorage=new LocalStorageAdapter();
/** This browser's player choice, independent of a game's data and the current page capability. */
export function readGamePagePreference(storage:Pick<StorageAdapter,'get'>=preferenceStorage):GamePagePreference{
  try{return storage.get(gamePagePreferenceKey)==='next'?'next':'legacy';}
  catch{return 'legacy';}
}
export function rememberGamePagePreference(preference:GamePagePreference,storage:Pick<StorageAdapter,'set'>=preferenceStorage):boolean{
  try{storage.set(gamePagePreferenceKey,preference);return true;}
  catch{return false; /* A blocked preference must never interrupt the working page. */}
}
