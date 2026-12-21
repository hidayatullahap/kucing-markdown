export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}

export interface ViewState {
  scale: number;
  x: number;
  y: number;
}

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 20;
export const MAX_FIT_SCALE = 3;
export const FIT_PADDING = 48;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function zoomAround(view: ViewState, factor: number, anchor: Point): ViewState {
  const scale = clampScale(view.scale * factor);
  const appliedFactor = scale / view.scale;
  return {
    scale,
    x: anchor.x - (anchor.x - view.x) * appliedFactor,
    y: anchor.y - (anchor.y - view.y) * appliedFactor,
  };
}

export function panBy(view: ViewState, deltaX: number, deltaY: number): ViewState {
  return { ...view, x: view.x + deltaX, y: view.y + deltaY };
}

export function centerOnContentPoint(view: ViewState, container: Size, point: Point): ViewState {
  return {
    scale: view.scale,
    x: container.width / 2 - point.x * view.scale,
    y: container.height / 2 - point.y * view.scale,
  };
}

export function viewAtScale(scale: number, content: Size, container: Size): ViewState {
  const centerOfContent = { x: content.width / 2, y: content.height / 2 };
  return centerOnContentPoint({ scale, x: 0, y: 0 }, container, centerOfContent);
}

export function fitToContainer(content: Size, container: Size): ViewState {
  const availableWidth = Math.max(1, container.width - FIT_PADDING * 2);
  const availableHeight = Math.max(1, container.height - FIT_PADDING * 2);
  const fitScale = Math.min(availableWidth / content.width, availableHeight / content.height);
  const scale = Math.min(MAX_FIT_SCALE, clampScale(fitScale));
  return viewAtScale(scale, content, container);
}

export function visibleContentRect(view: ViewState, container: Size): Rect {
  return {
    x: -view.x / view.scale,
    y: -view.y / view.scale,
    width: container.width / view.scale,
    height: container.height / view.scale,
  };
}

export function fitIntoBox(content: Size, box: Size): Size {
  const scale = Math.min(box.width / content.width, box.height / content.height);
  return { width: content.width * scale, height: content.height * scale };
}
