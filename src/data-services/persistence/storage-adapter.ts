/** 普通工作区与编辑器偏好的最小存储读写接口。正式游戏进度不经过此接口。 */
export interface StorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** 浏览器 LocalStorage 适配器。 */
export class LocalStorageAdapter implements StorageAdapter {
  get(key: string): string | null { return localStorage.getItem(key); }
  set(key: string, value: string): void { localStorage.setItem(key, value); }
  remove(key: string): void { localStorage.removeItem(key); }
}
