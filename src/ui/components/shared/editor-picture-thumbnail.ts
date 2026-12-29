import {safePictureUrl} from '../../../data-services/contracts/pic';
import type {EditorExplorerNodePresentation} from '../../workspace/editor-explorer-nodes';
import {renderSelectedPicture} from './selected-picture';
export type EditorPicturePreview=NonNullable<EditorExplorerNodePresentation['picturePreview']>;
export function renderEditorPictureThumbnail(escape:(text:string)=>string,preview:EditorPicturePreview,className='editor-picture-thumb'):string{
  const art=safePictureUrl(preview.url)?renderSelectedPicture(preview.definition,preview.url,'class="editor-picture-art" loading="lazy" decoding="async"'):
    '<span aria-hidden="true">'+(preview.unavailable?'未找到图片':'…')+'</span>';
  return '<span class="'+className+'" data-editor-picture-preview="'+escape(preview.key)+'"'+(preview.unavailable?' data-picture-unavailable':'')+'>'+art+'</span>';
}
