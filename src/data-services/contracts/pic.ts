export type PicId = string;
export type PicKind = string;

export interface PicDef {
  id: PicId;
  src: string;
  label?: string;
  /** @label 替代文本 */
  alt?: string;
  /** @label 表现角色 */
  role?: 'avatar' | 'background' | 'overlay' | 'icon' | 'sticker' | 'banner';
  /** @label 视觉焦点 */
  focalPoint?: { x: number; y: number };
  /** @label 默认适配 */
  defaultFit?: 'cover' | 'contain' | 'natural';
  /** @label 随主题换色 */
  tintable?: boolean;
  /** @label 预加载 */
  preload?: boolean;
}

export interface PicRefParts { mod: string; type: string; id: string; }

const PIC_REF_RE = /^([^:]+):([^(]+)\(pic\):([^:]+)$/;

export function parsePicId(ref: string): PicRefParts | undefined {
  const m = PIC_REF_RE.exec(ref);
  if (!m) return undefined;
  const [, mod, type, id] = m;
  if (!mod || !type || !id) return undefined;
  return { mod, type, id };
}

export function isPicRef(ref: string): boolean { return parsePicId(ref) !== undefined; }
export function buildPicId(mod: string, type: string, id: string): string { return `${mod}:${type}(pic):${id}`; }

const DIRECT_URL_RE = /^(https?:|data:|blob:|file:|\/|\.\/|\.\.\/)/i;
export function isDirectUrl(src: string): boolean { return DIRECT_URL_RE.test(src); }
export function safePictureUrl(url:string|undefined):url is string {
  return !!url && !/[\u0000-\u001f\u007f]/.test(url)
    && (/^data:image\/[a-z0-9.+-]+[;,]/i.test(url) || /^(https?:|blob:|\/|\.\.?\/)/i.test(url));
}
/** Resolve through the supplied Pic reader first; missing IDs never become direct URLs. */
export function pictureSource(ref:string|undefined, lookup:(id:string)=>string|undefined, allowDirect=false):string|undefined {
  if(!ref)return;
  return lookup(ref)??(allowDirect&&!isPicRef(ref)&&isDirectUrl(ref)?ref:undefined);
}
export function pictureUrl(ref:string|undefined, lookup:(id:string)=>string|undefined, allowDirect=false):string|undefined {
  const url=pictureSource(ref,lookup,allowDirect);
  return safePictureUrl(url)?url:undefined;
}
export const ZIP_PREFIX = 'zip:';
export function isZipPicSrc(src: string): boolean { return src.startsWith(ZIP_PREFIX); }
export function zipPathOf(src: string): string { return src.startsWith(ZIP_PREFIX) ? src.slice(ZIP_PREFIX.length) : ''; }
