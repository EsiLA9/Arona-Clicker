export interface StoryContentTable {
  categories: StoryContentCategoryDef[];
}

export interface StoryContentCategoryDef {
  id: string;
  name: string;
  parts: StoryContentPartDef[];
}

export interface StoryContentPartDef {
  id: string;
  name: string;
  chapters?: StoryContentChapterDef[];
  items?: StoryContentItem[];
}

export interface StoryContentChapterDef {
  id: string;
  name: string;
  items: StoryContentItem[];
}

export interface StoryContentItem {
  id: string;
  name?: string;
  entryId: string;
  replayable?: boolean;
  catalogAutoOrder?: number;
}
