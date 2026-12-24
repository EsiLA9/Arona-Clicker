import { isStoryHierarchy, parseCharacterStoryDirectoryId, type StoryDirectoryDef } from '../../data-services/contracts/story-directory';
import type { StoryDirectoryNode } from '../../arona-clicker/contracts/story/story-directory-view';
import type { StoryDirectoryWorkingState } from './directory-management-state';

type DraftPlan = {ok:true; directory: StoryDirectoryDef; newDefinition:boolean; hierarchyString?:string} | {ok:false; message:string};

/** Prepares a declaration; no write to the currently open source or navigation. */
export function planDirectoryDesign(
  create: StoryDirectoryWorkingState['create'], node: StoryDirectoryNode | undefined, currentDefinition: StoryDirectoryDef | undefined,
  initId:string, modName:string, fieldEditing:boolean, values:ReadonlyMap<string,string>, exists:(id:string)=>boolean,
): DraftPlan {
    const pathNode = node?.source === 'Path';
    const read = (key:string, fallback?:string|number) => (values.get(key) ?? String(fallback ?? '')).trim() || undefined;
    const selected = (key:string, fallback?:boolean) => values.has(key) ? values.get(key) === 'true' : fallback;
    const pathForm = create === 'path' || create === 'design' || !create && pathNode;
    const definition = currentDefinition;
    const shortId = read('id');
    const hierarchyString = create === 'path' ? read('new-hierarchy', pathNode ? `${node!.hierarchyString}/` : '') : pathForm ? node!.hierarchyString : undefined;
    if (pathForm && !isStoryHierarchy(hierarchyString)) { return {ok:false, message:'请填写有效的层级路径，各级用 / 分隔。'}; }
    const newDefinition = Boolean(create);
    if (newDefinition && (!shortId || !/^[a-z0-9_-]+$/.test(shortId))) { return {ok:false, message:'短名使用小写字母、数字、下划线或连字符。'}; }
    const id = newDefinition ? `${modName}:${pathForm ? 'story-hierarchy' : 'story-directory'}:${shortId}` : currentDefinition?.id ?? node!.id;
    if (newDefinition && exists(id)) { return {ok:false, message:'该 Mod 已有同 ID 的目录资料。'}; }
    const characterId = !create && node?.source === 'AutoCreated' ? node.definition?.characterId ?? parseCharacterStoryDirectoryId(node.id)?.characterId : undefined;
    const directory: StoryDirectoryDef = { id, initId,
      title: fieldEditing && newDefinition && !pathForm ? shortId
        : read('title', definition?.title ?? (!create && node?.source === 'Manual' ? node.title : undefined)),
      description: read('description', definition?.description),
      coverPicId: read('cover', definition?.coverPicId), themeDesignId: read('theme', definition?.themeDesignId),
      order: create ? undefined : currentDefinition?.order, public: selected('public', definition?.public),
      ...(pathForm ? { hierarchyString, primary: create ? undefined : currentDefinition?.primary }
        : { characterId, parentId: create ? node?.id : node?.definition?.parentId,
          acceptExternalEntries: selected('external', definition?.acceptExternalEntries) }) };
    return {ok:true, directory, newDefinition, hierarchyString};
}
