import type { DiagramToExtensionMessage, ExtensionToDiagramMessage } from '../messages';
import { requireElement } from './dom';
import {
  centerOnContentPoint,
  fitIntoBox,
  fitToContainer,
  panBy,
  viewAtScale,
  visibleContentRect,
  zoomAround,
  type Point,
  type Size,
  type ViewState,
} from './panZoomMath';

const WHEEL_ZOOM_SENSITIVITY = 0.0015;
const PINCH_ZOOM_SENSITIVITY = 0.01;
const BUTTON_ZOOM_FACTOR = 1.25;
const KEY_PAN_STEP = 80;
const ACTUAL_SIZE_SCALE = 1;
const MINIMAP_MAX_SIZE: Size = { width: 200, height: 140 };

type ActionName =
  | 'zoomIn'
  | 'zoomOut'
  | 'fit'
  | 'reset'
  | 'copy'
  | 'fullscreen'
  | 'close'
  | 'panLeft'
  | 'panRight'
  | 'panUp'
  | 'panDown';

const KEY_ACTIONS: Record<string, ActionName> = {
  '+': 'zoomIn',
  '=': 'zoomIn',
  '-': 'zoomOut',
  _: 'zoomOut',
  '0': 'reset',
  f: 'fit',
  F: 'fit',
  Escape: 'close',
  ArrowLeft: 'panLeft',
  ArrowRight: 'panRight',
  ArrowUp: 'panUp',
  ArrowDown: 'panDown',
};

const vscodeApi = acquireVsCodeApi();
const viewport = requireElement<HTMLDivElement>('viewport');
const canvas = requireElement<HTMLDivElement>('canvas');
const toolbar = requireElement<HTMLDivElement>('toolbar');
const zoomLabel = requireElement<HTMLSpanElement>('zoom-label');
const minimap = requireElement<HTMLDivElement>('minimap');
const minimapContent = requireElement<HTMLDivElement>('minimap-content');
const minimapFrame = requireElement<HTMLDivElement>('minimap-frame');

let contentSize: Size | undefined;
let minimapSize: Size = MINIMAP_MAX_SIZE;
let diagramSource = '';
let view: ViewState = { scale: ACTUAL_SIZE_SCALE, x: 0, y: 0 };

function postToExtension(message: DiagramToExtensionMessage): void {
  vscodeApi.postMessage(message);
}

function getViewportSize(): Size {
  return { width: viewport.clientWidth, height: viewport.clientHeight };
}

function getViewportCenter(): Point {
  const size = getViewportSize();
  return { x: size.width / 2, y: size.height / 2 };
}

function updateMinimapFrame(): void {
  if (!contentSize) {
    return;
  }
  const visible = visibleContentRect(view, getViewportSize());
  const left = Math.max(0, visible.x);
  const top = Math.max(0, visible.y);
  const right = Math.min(contentSize.width, visible.x + visible.width);
  const bottom = Math.min(contentSize.height, visible.y + visible.height);
  const minimapScale = minimapSize.width / contentSize.width;
  minimapFrame.style.left = `${left * minimapScale}px`;
  minimapFrame.style.top = `${top * minimapScale}px`;
  minimapFrame.style.width = `${Math.max(0, right - left) * minimapScale}px`;
  minimapFrame.style.height = `${Math.max(0, bottom - top) * minimapScale}px`;
}

function applyView(nextView: ViewState): void {
  view = nextView;
  canvas.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  zoomLabel.textContent = `${Math.round(view.scale * 100)}%`;
  updateMinimapFrame();
}

function readContentSize(svg: SVGSVGElement): Size | undefined {
  const { width, height } = svg.viewBox.baseVal;
  if (!width || !height) {
    return undefined;
  }
  return { width, height };
}

function sizeSvg(svg: SVGSVGElement, size: Size): void {
  svg.setAttribute('width', String(size.width));
  svg.setAttribute('height', String(size.height));
  svg.style.maxWidth = 'none';
}

function buildMinimap(svgMarkup: string, size: Size): void {
  minimapSize = fitIntoBox(size, MINIMAP_MAX_SIZE);
  minimap.style.width = `${minimapSize.width}px`;
  minimap.style.height = `${minimapSize.height}px`;
  minimapContent.innerHTML = svgMarkup;
  const minimapSvg = minimapContent.querySelector('svg');
  if (minimapSvg) {
    sizeSvg(minimapSvg, minimapSize);
  }
}

function showDiagram(svgMarkup: string, source: string): void {
  diagramSource = source;
  canvas.innerHTML = svgMarkup;
  const svg = canvas.querySelector('svg');
  const size = svg ? readContentSize(svg) : undefined;
  if (!svg || !size) {
    contentSize = undefined;
    canvas.textContent = 'This diagram has no size to display.';
    return;
  }
  contentSize = size;
  sizeSvg(svg, size);
  canvas.style.width = `${size.width}px`;
  canvas.style.height = `${size.height}px`;
  buildMinimap(svgMarkup, size);
  applyView(fitToContainer(size, getViewportSize()));
}

function zoomFromCenter(factor: number): void {
  applyView(zoomAround(view, factor, getViewportCenter()));
}

function fitView(): void {
  if (contentSize) {
    applyView(fitToContainer(contentSize, getViewportSize()));
  }
}

function showActualSize(): void {
  if (contentSize) {
    applyView(viewAtScale(ACTUAL_SIZE_SCALE, contentSize, getViewportSize()));
  }
}

const ACTION_HANDLERS: Record<ActionName, () => void> = {
  zoomIn: () => zoomFromCenter(BUTTON_ZOOM_FACTOR),
  zoomOut: () => zoomFromCenter(1 / BUTTON_ZOOM_FACTOR),
  fit: fitView,
  reset: showActualSize,
  copy: () => postToExtension({ type: 'copySource', source: diagramSource }),
  fullscreen: () => postToExtension({ type: 'toggleFullscreen' }),
  close: () => postToExtension({ type: 'close' }),
  panLeft: () => applyView(panBy(view, KEY_PAN_STEP, 0)),
  panRight: () => applyView(panBy(view, -KEY_PAN_STEP, 0)),
  panUp: () => applyView(panBy(view, 0, KEY_PAN_STEP)),
  panDown: () => applyView(panBy(view, 0, -KEY_PAN_STEP)),
};

function runAction(action: ActionName): void {
  ACTION_HANDLERS[action]();
}

function pointerPositionIn(element: HTMLElement, event: PointerEvent | WheelEvent): Point {
  const bounds = element.getBoundingClientRect();
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

function setupWheelZoom(): void {
  viewport.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const sensitivity = event.ctrlKey ? PINCH_ZOOM_SENSITIVITY : WHEEL_ZOOM_SENSITIVITY;
      const factor = Math.exp(-event.deltaY * sensitivity);
      applyView(zoomAround(view, factor, pointerPositionIn(viewport, event)));
    },
    { passive: false },
  );
}

function setupDragPanning(): void {
  let lastPointer: Point | undefined;

  viewport.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return;
    }
    lastPointer = { x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('dragging');
  });

  viewport.addEventListener('pointermove', (event) => {
    if (!lastPointer) {
      return;
    }
    applyView(panBy(view, event.clientX - lastPointer.x, event.clientY - lastPointer.y));
    lastPointer = { x: event.clientX, y: event.clientY };
  });

  const stopDragging = (): void => {
    lastPointer = undefined;
    viewport.classList.remove('dragging');
  };
  viewport.addEventListener('pointerup', stopDragging);
  viewport.addEventListener('pointercancel', stopDragging);
}

function setupMinimapNavigation(): void {
  let isNavigating = false;

  const moveViewTo = (event: PointerEvent): void => {
    if (!contentSize) {
      return;
    }
    const minimapScale = minimapSize.width / contentSize.width;
    const position = pointerPositionIn(minimap, event);
    const contentPoint = { x: position.x / minimapScale, y: position.y / minimapScale };
    applyView(centerOnContentPoint(view, getViewportSize(), contentPoint));
  };

  minimap.addEventListener('pointerdown', (event) => {
    isNavigating = true;
    minimap.setPointerCapture(event.pointerId);
    moveViewTo(event);
  });
  minimap.addEventListener('pointermove', (event) => {
    if (isNavigating) {
      moveViewTo(event);
    }
  });
  const stopNavigating = (): void => {
    isNavigating = false;
  };
  minimap.addEventListener('pointerup', stopNavigating);
  minimap.addEventListener('pointercancel', stopNavigating);
}

function setupToolbar(): void {
  toolbar.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
    if (button) {
      runAction(button.dataset.action as ActionName);
    }
  });
}

function setupKeyboard(): void {
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const action = KEY_ACTIONS[event.key];
    if (action) {
      event.preventDefault();
      runAction(action);
    }
  });
}

function listenForDiagram(): void {
  window.addEventListener('message', (event: MessageEvent<ExtensionToDiagramMessage>) => {
    if (event.data.type === 'diagram') {
      showDiagram(event.data.svg, event.data.source);
    }
  });
}

setupWheelZoom();
setupDragPanning();
setupMinimapNavigation();
setupToolbar();
setupKeyboard();
listenForDiagram();
window.addEventListener('resize', updateMinimapFrame);
postToExtension({ type: 'ready' });
