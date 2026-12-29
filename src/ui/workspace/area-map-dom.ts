import {runtimeMapResources,mapThemeStyle} from '../components/map/map-theme';
import {refreshMapEdgeInsets} from '../components/map/map-node-art';
import {mapLayers,layer} from '../components/map/area-map-layers';
import {nodeVisualScale} from '../components/map/area-map-geometry';
import type { UIContext } from '../runtime/context';

import type { AreaMapSession } from './area-map-session';
import { type CanvasResources, type MapCanvas, renderAreaMapCollection, renderAreaMapEdges, renderAreaMapNode, renderAreaMapSurface, renderMapFunctionActions } from '../components/map/area-map-workspace';

interface Overlays {
  dismissBeforeRootMutation(scope: ParentNode): void;
  retainIfAnchored(): void;
}

function attributes(current: Element, next: Element): void {
  for (const attr of [...current.attributes]) if (!next.hasAttribute(attr.name)) current.removeAttribute(attr.name);
  for (const attr of [...next.attributes]) if (current.getAttribute(attr.name) !== attr.value) current.setAttribute(attr.name, attr.value);
}

/** Patches only a node's simple SVG children; the interactive g remains the same anchor. */
function patchNode(current: Element, next: Element, overlays: Pick<Overlays,"dismissBeforeRootMutation">): void {
  const key=current.getAttribute('data-map-art-key');
  if(key&&next.getAttribute('data-map-art-key')===key&&current.hasAttribute('data-map-art-state'))return;
  attributes(current, next);
  const children = [...current.children], retained=new Set<Element>();
  for (const [index,desired] of [...next.children].entries()) {
    const key = desired.tagName+':'+(desired.getAttribute('class')??'');
    const child=children.find(item=>!retained.has(item)&&item.tagName+':'+(item.getAttribute('class')??'')===key);
    if(child){
      retained.add(child);
      if(desired.children.length||child.children.length)patchNode(child,desired,overlays);
      else {attributes(child,desired);if(child.textContent!==desired.textContent)child.textContent=desired.textContent;}
    }
    const layer=child??desired;
    if(current.children[index]!==layer)current.insertBefore(layer,current.children[index]??null);
  }
  for(const child of children)if(!retained.has(child)){overlays.dismissBeforeRootMutation(child);child.remove();}
}

/** Reconcile authored star geometry by local identity without touching live camera or CSS animation. */
function starKey(el:Element):string {
  if(el.hasAttribute('data-constellation-body'))return 'constellation-body';
  return el.getAttribute('data-star-key')??el.getAttribute('data-star-edge')??el.getAttribute('class')??el.tagName;
}
function patchStars(current:Element,next:Element):void {
  const live=current.hasAttribute('data-constellation-body'), liveTransform=current.getAttribute('transform');
  if(live) {
    for(const attr of [...next.attributes])if(current.getAttribute(attr.name)!==attr.value)current.setAttribute(attr.name,attr.value);
    if(liveTransform!==null)current.setAttribute('transform',liveTransform);
  } else attributes(current,next);
  const children=[...current.children],retained=new Set<Element>();
  for(const [index,wanted] of [...next.children].entries()){
    const child=children.find(c=>!retained.has(c)&&c.tagName===wanted.tagName&&starKey(c)===starKey(wanted));
    if(child){retained.add(child);patchStars(child,wanted);}
    if(current.children[index]!== (child??wanted)) current.insertBefore(child??wanted,current.children[index]??null);
  }
  for(const child of children)if(!retained.has(child))child.remove();
}
function svgFragment(markup: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.innerHTML = markup;
  return svg;
}

function reconcileAreaMapCollection(toolbar: HTMLElement, ctx: UIContext): void {
  const template = document.createElement('template');
  template.innerHTML = renderAreaMapCollection(ctx);
  const desired = template.content.firstElementChild as HTMLElement | null;
  if (!desired) return;
  let current = toolbar.querySelector<HTMLElement>('.area-map-collection');
  if (!current) { toolbar.append(desired); return; }
  current.setAttribute('role', 'group');
  current.setAttribute('aria-label', '已收录地图');
  let label = current.querySelector('span');
  if (!label) { label = document.createElement('span'); current.prepend(label); }
  label.textContent = desired.querySelector('span')?.textContent ?? '图册';
  const wantedButtons = [...desired.querySelectorAll<HTMLButtonElement>('[data-area-map-switch]')];
  if (wantedButtons.length) {
    current.querySelector('small')?.remove();
    for (const wanted of wantedButtons) {
      const index = wanted.dataset.areaMapSwitch;
      let button = [...current.querySelectorAll<HTMLButtonElement>('[data-area-map-switch]')]
        .find(candidate => candidate.dataset.areaMapSwitch === index);
      if (!button) { button = document.createElement('button'); button.type = 'button'; current.append(button); }
      attributes(button, wanted);
      if (button.textContent !== wanted.textContent) button.textContent = wanted.textContent;
    }
    const wantedIndexes = new Set(wantedButtons.map(button => button.dataset.areaMapSwitch));
    for (const button of current.querySelectorAll<HTMLButtonElement>('[data-area-map-switch]')) {
      if (!wantedIndexes.has(button.dataset.areaMapSwitch)) button.remove();
    }
    return;
  }
  for (const button of current.querySelectorAll('[data-area-map-switch]')) button.remove();
  let empty = current.querySelector('small');
  if (!empty) { empty = document.createElement('small'); current.append(empty); }
  empty.textContent = desired.querySelector('small')?.textContent ?? '暂无已收录地图';
}

export function reconcileAreaMapCanvas(viewport:SVGSVGElement, ctx:CanvasResources, session:MapCanvas,
  overlays:Pick<Overlays,'dismissBeforeRootMutation'> = {dismissBeforeRootMutation() {}}):void {
  viewport.setAttribute('aria-label', session.view.name);
  if(ctx.themeVars)viewport.setAttribute('style',mapThemeStyle(ctx.themeVars));else viewport.removeAttribute('style');
  let world = viewport.querySelector('[data-area-map-world]');
  if (!world) {
    world = svgFragment('<g data-area-map-world><g data-area-map-edges></g><g data-area-map-nodes></g></g>').firstElementChild!;
    viewport.prepend(world);
  }
  for (const layer of ['edges', 'nodes']) if (!world.querySelector(`[data-area-map-${layer}]`)) {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute(`data-area-map-${layer}`, ''); world.append(group);
  }
  if(session.atlas){
    const current=world.querySelector('.selector-graph-backdrop'),next=svgFragment(session.atlas.backdrop).firstElementChild;
    if(!next)current?.remove();else if(!current)world.querySelector('[data-map-layer="previews"]')?.before(next);else if(current.getAttribute('data-constellation-id')===next.getAttribute('data-constellation-id'))patchStars(current,next);else current.replaceWith(next);
  }
  const layers=mapLayers(ctx,session);
  const before={fixed:world,background:world.querySelector('[data-area-map-edges]'),previews:world.querySelector('[data-area-map-edges]'),
    ground:world.querySelector('[data-area-map-edges]'),heights:world.querySelector('[data-area-map-nodes]')};
  for(const name of Object.keys(layers) as (keyof typeof layers)[]){
    const markup=layers[name];
    const current=viewport.querySelector('[data-map-layer="'+name+'"]');
    const desired=svgFragment(layer(name,markup)).firstElementChild!;
    // The live grid bounds belong to the camera, not to the declaration.
    const grid=current?.querySelector('[data-map-grid]');
    const nextGrid=desired.querySelector('[data-map-grid]');
    if(grid && nextGrid)for(const attr of ['x','y','width','height']){
      nextGrid.setAttribute(attr,grid.getAttribute(attr)!);
    }
    if(!current)before[name]?.before(desired);
    else if(name==='previews'){
      const existing=[...current.children],keep=new Set<Element>();
      for(const [index,wanted] of [...desired.children].entries()){
        const child=existing.find(c=>c.getAttribute('data-preview')===wanted.getAttribute('data-preview'));
        if(child){keep.add(child);patchStars(child,wanted);}
        if(current.children[index]!== (child??wanted))current.insertBefore(child??wanted,current.children[index]??null);
      }
      for(const child of existing)if(!keep.has(child))child.remove();
    }
    else if(!current.isEqualNode(desired)){
      const count=desired.childElementCount;
      const old=[...current.children];
      for(const [index,child] of [...desired.children].entries()){
        if(!old[index])current.append(child);
        else if(!old[index].isEqualNode(child))old[index].replaceWith(child);
      }
      for(const extra of old.slice(count))if(extra.parentNode===current)extra.remove();
    }
  }
  const nodeLayer = world.querySelector('[data-area-map-nodes]')!;
  const existing = [...nodeLayer.children];
  const nodeIndex = new Map(existing.map(el => [JSON.stringify([el.getAttribute('data-area-map-id'),el.getAttribute('data-area-map-node')]), el]));
  const retained = new Set<Element>();
  for (const node of session.view.nodes) {
    const desired = svgFragment(renderAreaMapNode(ctx, session, node,Number(viewport.dataset.cameraScale)||1)).firstElementChild!;
    const current = nodeIndex.get(JSON.stringify([session.currentMapId,node.id]));
    if (current) { retained.add(current); patchNode(current, desired, overlays); }
    else nodeLayer.append(desired);
  }
  for (const node of existing) if (!retained.has(node)) { overlays.dismissBeforeRootMutation(node); node.remove(); }
  const edgeLayer = world.querySelector('[data-area-map-edges]')!;
  const edges = [...edgeLayer.children];
  const edgeIndex = new Map(edges.map(el => [el.getAttribute('data-area-map-edge'), el]));
  const keepEdges = new Set<Element>();
  for (const desired of [...svgFragment(renderAreaMapEdges(session,Number(viewport.dataset.cameraScale)||1)).children]) {
    const current = edgeIndex.get(desired.getAttribute('data-area-map-edge'));
    if (current) { keepEdges.add(current); attributes(current, desired); }
    else edgeLayer.append(desired);
  }
  for (const edge of edges) if (!keepEdges.has(edge)) edge.remove();
  let empty = viewport.querySelector('[data-area-map-empty]');
  if (!empty) { empty = svgFragment('<text data-area-map-empty x="500" y="350" text-anchor="middle">这张地图暂无可见节点</text>').firstElementChild!; viewport.append(empty); }
  empty.toggleAttribute('hidden', session.view.nodes.length > 0);
  if(session.view.nodes.length)empty.setAttribute('display','none');else empty.removeAttribute('display');
}

export function applyAreaMapCamera(root: ParentNode, session: Pick<AreaMapSession,'currentMapId'|'viewports'>): void {
  const camera = session.viewports.get(session.currentMapId)!;
  const world=root.querySelector<SVGGElement>('[data-area-map-world]');
  const viewport=world?.ownerSVGElement;
  if(viewport){
    viewport.dataset.cameraScale=String(camera.scale);
    const grid=viewport.querySelector('[data-map-grid]');
    if(grid){
      const rect=viewport.getBoundingClientRect();
      const unit=Math.min(rect.width/1000,rect.height/700)||1;
      const width=(rect.width||1000)/unit,height=(rect.height||700)/unit;
      grid.setAttribute('x',String((500-width/2-camera.x)/camera.scale));
      grid.setAttribute('y',String((350-height/2-camera.y)/camera.scale));
      grid.setAttribute('width',String(width/camera.scale));
      grid.setAttribute('height',String(height/camera.scale));
    }
    refreshMapEdgeInsets(viewport,camera.scale);
    for(const node of viewport.querySelectorAll<SVGElement>('[data-map-anchor]')){
      node.setAttribute('transform',node.dataset.mapAnchor+' scale('+nodeVisualScale(camera.scale)/camera.scale+')');
    }
  }
  world?.setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.scale})`);
}

/** Returns false only when the workspace identity is absent; subregion loss is repaired locally. */
export function reconcileAreaMapDOM(root: HTMLElement, ctx: UIContext, session: AreaMapSession, overlays: Overlays, canTravel: boolean, next:{detail(ctx:UIContext,session:AreaMapSession):string;patchDetail(current:HTMLElement,desired:HTMLElement):void}): boolean {
  const frame = root.matches('[data-workspace-frame="area-map"]')?root:root.querySelector<HTMLElement>('[data-workspace-frame="area-map"]');
  if (!frame) return false;
  const required = [
    ['[data-area-map-viewport]', 'center'], ['[data-area-map-detail-scroll]', 'right'],
    ['[data-area-map-actions]', 'right'], ['.area-map-toolbar', 'center'],
  ];
  let recovery: HTMLTemplateElement | undefined;
  for (const [selector, column] of required) if (!frame.querySelector(selector)) {
    recovery ??= document.createElement('template');
    if (!recovery.innerHTML) {const map=renderAreaMapSurface(ctx,session);recovery.innerHTML=map.center+map.right+map.actions;}
    const desired = recovery.content.querySelector(selector);
    if (!desired) return false;
    {
      const body=frame.querySelector('[data-next-area-map-'+column+']');
      if(!body)return false;
      if(selector==='.area-map-toolbar')body.prepend(desired.cloneNode(true));
      else if(selector==='[data-area-map-detail-scroll]'){
        // Restore the entire floating-scroll region, not an orphaned viewport.
        const region=desired.closest('[data-overlay-scrollbar]')??desired;
        body.querySelector(':scope > [data-overlay-scrollbar]')?.remove();
        body.insertBefore(region.cloneNode(true),body.querySelector('[data-area-map-actions]'));
      }
      else body.append(desired.cloneNode(true));
    }
  }
  const viewport = frame.querySelector<SVGSVGElement>('[data-area-map-viewport]')!;
  if (viewport.dataset.areaMapSession !== session.sessionId) return false;
  reconcileAreaMapCollection(frame.querySelector<HTMLElement>('.area-map-toolbar')!, ctx);
  reconcileAreaMapCanvas(viewport,runtimeMapResources(ctx,session.currentMapId,session.view.nameKnown),session,overlays);
  const detail = frame.querySelector<HTMLElement>('[data-area-map-detail]');
  if (!detail) {
    const scroll = frame.querySelector('[data-area-map-detail-scroll]')!;
    const replacement = document.createElement('section'); replacement.dataset.areaMapDetail = ''; scroll.append(replacement);
  }
  const content = frame.querySelector<HTMLElement>('[data-area-map-detail]')!;
  const html = next.detail(ctx,session);
  if (content.innerHTML !== html) {
    const desired=content.cloneNode(false) as HTMLElement;
    desired.innerHTML=html;
    next.patchDetail(content,desired);
  }
  const actions=frame.querySelector<HTMLElement>('[data-area-map-actions]')!;
  const template=document.createElement('template');
  template.innerHTML=renderMapFunctionActions(ctx,session);
  if(!canTravel)for(const btn of template.content.querySelectorAll<HTMLButtonElement>('[data-area-map-action="travel"]'))btn.disabled=true;
  const old=[...actions.querySelectorAll('[data-area-map-function]')];
  const nextButtons=[...template.content.children];
  if(old.map(e=>e.outerHTML).join('')!==nextButtons.map(e=>e.outerHTML).join('')){
    old.forEach(e=>e.remove());for(const btn of nextButtons)actions.insertBefore(btn,actions.querySelector('[data-area-map-feedback]'));
  }
  frame.querySelector<HTMLButtonElement>('[data-area-map-action="back"]')!.disabled = session.history.length === 0;
  frame.querySelector('[data-area-map-title]')!.textContent = session.view.name;
  const feedback = frame.querySelector('[data-area-map-feedback]')!;
  feedback.textContent = session.feedback?.mapId === session.currentMapId ? session.feedback.text : '';
  applyAreaMapCamera(frame, session);
  overlays.retainIfAnchored();
  return true;
}
