import {parsePicId,isZipPicSrc,zipPathOf} from '../contracts/pic';
import { resolvePicSrc } from './pic-resolver';
import type { ImageStore, ResolvedImageEntry } from './image-store';
import type { PicDef } from '../contracts/pic';
import type { PicDefinitionMap } from './pic-resolver';

/** 通用图片资产服务：只处理 PicDef 查询、解析与运行时资源登记。 */
export class PicService {
  private listeners=new Set<(ids:readonly string[])=>void>();
  onChanged(watch:(ids:readonly string[])=>void){this.listeners.add(watch);return ()=>{this.listeners.delete(watch);};}
  constructor(
    private readonly pics: PicDefinitionMap,
    private readonly imageStore: ImageStore,
  ) {}

  urlOf(ref: string | undefined): string | undefined {
    return resolvePicSrc(this.pics, this.imageStore, ref);
  }

  defOf(ref: string): PicDef | undefined {
    return this.pics.get(ref);
  }

  list(): readonly PicDef[] {
    return [...this.pics.values()];
  }

  register(mod: string, entries: readonly ResolvedImageEntry[]): void {
    const changed=new Set(entries.filter(e=>this.imageStore.get(mod,e.path)!==e.url).map(e=>e.path));
    this.imageStore.registerAll(mod, entries);
    if(changed.size&&this.listeners.size){const ids=[];for(const ref of this.pics.values())if(parsePicId(ref.id)?.mod===mod&&changed.has(isZipPicSrc(ref.src)?zipPathOf(ref.src):ref.src))ids.push(ref.id);
      if(ids.length)for(const notify of this.listeners)notify(ids);}
  }
}
