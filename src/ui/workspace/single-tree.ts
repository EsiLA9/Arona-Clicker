import type { EditorExplorerDescription, ExplorerPane } from './editor-explorer-column';
import { unfilteredExplorerState, type EditorExplorerStateSnapshot } from './editor-explorer-service';
import type { EditorExplorerNode } from './editor-explorer-nodes';
import type { EntitySection } from './entity-routes';


const primary: Partial<Record<EntitySection,string>> = {
  story: '章节目录', world: '世界结构', datapacks: '内容目录',
};

/** Combine registered positions before rendering. Only the selected projection owns a viewport. */
export function singleTree(type: EntitySection, state: EditorExplorerStateSnapshot,
  extra: { pane: ExplorerPane; choices: {value: string; label: string}[] },
  base?: EditorExplorerDescription): EditorExplorerDescription {
  if (base?.treeOnly) return base;
  state = unfilteredExplorerState(state);
  const main = base?.panes[0];
  const sender = base?.panes.find(p => p.key === 'sidebar-senders');
  const options = [{value:'',label:'全部'}];
  if (main) options.push({value:'directory',label:primary[type] ?? main.title});
  if (type === 'story') options.push({value:'stories',label:'Story'}, {value:'entries',label:'Entry'});
  options.push(...extra.choices);
  if (sender) options.push({value:'senders',label:'发出方'});
  const requested = state.reveal ? '' : base?.views?.value === 'senders' ? 'senders' : '';
  const value = options.find(o => o.value === requested)?.value ?? '';
  const onlyExtra = !main || extra.choices.some(o => o.value === value);
  const sending = value === 'senders' && !!sender;
  const pane = sending ? sender : onlyExtra ? extra.pane : main!;
  const includeExtra = !!main && !value;
  const tree = pane.tree;
  const secondary = extra.pane.tree;
  const positions = [...(tree?.positions ?? [])];
  const secondaryKeys = new Set<string>();
  if (includeExtra && secondary) {
    const settings = type === 'datapacks';
    if (settings && secondary.positions.length) {
      positions.push({placementKey:'group:settings',label:'包级设置',folder:{},searchableText:['包级设置']});
      secondaryKeys.add('group:settings');
    }
    for (const node of secondary.positions) {
      secondaryKeys.add(node.placementKey);
      positions.push(settings && !node.parentKey ? {...node,parentKey:'group:settings'} : node);
    }
  }
  const nodeOptions = (node:EditorExplorerNode) => secondaryKeys.has(node.placementKey) ? secondary?.options : tree?.options;
  const kind = value === 'stories' || value === 'entries' ? value : '';
  const facets = pane.filters?.facets.filter(f => type !== 'story' || f.key !== 'kind') ?? [];
  const source = !onlyExtra && !sending ? base?.source : undefined;
  const channel = sending ? 'senders' : main?.search?.channel === 'entries' ? 'stories' : main?.search?.channel ?? pane.search?.channel ?? 'default';
  const search = {...pane.search, channel, attributes: sending ? 'data-editor-sender-search' :
    type === 'story' ? 'data-sidebar-search' : main?.search?.attributes};
  const scrollKey = main?.scrollKey ?? pane.scrollKey;
  const sourceKey = source?.value || (facets.some(f => f.key === 'record') && state.filters.record) || '';
  return {
    title: sending ? pane.title : base?.title ?? pane.title, treeOnly: true, leaveAction:base?.leaveAction, className:base?.className,
    contentClass:base?.contentClass, categories:{value,options}, source,
    sourceWarning:source ? base?.sourceWarning : undefined,
    panes:[{
      ...pane, hidden:false, tools: sending ? '<button type="button" class="mini-action" data-editor-explorer-control="view" value="directory">返回目录</button>' : pane.tools, key:main?.key ?? pane.key, navigationAttribute:main?.navigationAttribute,
      scrollKey: value || sourceKey ? JSON.stringify([scrollKey,value,sourceKey]) : scrollKey,
      listKey:'resource-list', search, list:undefined,
      filters: facets.length || source ? {id:type+'-conditions',facets} : undefined,
      tree:{
        positions, emptyMessage:tree?.emptyMessage ?? '当前目录不可用。',
        noMatchMessage:tree?.noMatchMessage ?? '没有匹配项。',
        semanticHits: tree?.semanticHits,
        options:{
          expandedOverrides:state.expandedOverrides, searchExpandedOverrides:state.searchExpandedOverrides,
          selectedPlacementKey:state.selectedPlacementKey, ...tree?.options,
          revealPlacementKey:tree?.options.revealPlacementKey ?? (includeExtra ? secondary?.options.revealPlacementKey : undefined),
          defaultExpanded:node => !secondaryKeys.has(node.placementKey) && !!tree?.options.defaultExpanded?.(node),
          domainVisible:node => {
            if (!(nodeOptions(node)?.domainVisible?.(node) ?? true)) return false;
            if (!kind) return true;
            const kinds = node.filterValues?.kind;
            return typeof kinds === 'string' ? kinds === kind : !!kinds?.includes(kind);
          },
        },
      },
    }],
  };
}
