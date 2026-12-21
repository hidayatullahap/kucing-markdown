import mermaid from 'mermaid';
import type {
  ExtensionToPreviewMessage,
  PreviewToExtensionMessage,
  PreviewUpdateMessage,
} from '../messages';
import { requireElement } from './dom';
import { createSearch } from './search';

interface PreviewState {
  uri?: string;
  scrollPositions: Record<string, number>;
}

const SCROLL_SAVE_DELAY_MS = 200;
const MERMAID_BLOCK_SELECTOR = '.mermaid-block';
const MERMAID_CANVAS_SELECTOR = '.mermaid-canvas';
const ACTION_SELECTOR = '[data-action]';

const vscodeApi = acquireVsCodeApi<PreviewState>();
const content = requireElement<HTMLElement>('content');
const search = createSearch(content);
const diagramCache = new Map<string, string>();

let renderVersion = 0;
let diagramCounter = 0;
let scrollSaveTimer: number | undefined;

function postToExtension(message: PreviewToExtensionMessage): void {
  vscodeApi.postMessage(message);
}

function readState(): PreviewState {
  return vscodeApi.getState() ?? { scrollPositions: {} };
}

function saveScrollPosition(): void {
  const state = readState();
  if (!state.uri) {
    return;
  }
  vscodeApi.setState({
    ...state,
    scrollPositions: { ...state.scrollPositions, [state.uri]: window.scrollY },
  });
}

function getCanvas(block: HTMLElement): HTMLElement {
  const canvas = block.querySelector<HTMLElement>(MERMAID_CANVAS_SELECTOR);
  if (!canvas) {
    throw new Error('Mermaid block has no canvas');
  }
  return canvas;
}

function showCachedDiagram(block: HTMLElement): boolean {
  const svg = diagramCache.get(block.dataset.source ?? '');
  if (!svg) {
    return false;
  }
  getCanvas(block).innerHTML = svg;
  return true;
}

function showDiagramError(canvas: HTMLElement, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const errorElement = document.createElement('pre');
  errorElement.className = 'mermaid-error';
  errorElement.textContent = `Mermaid error: ${message}`;
  canvas.replaceChildren(errorElement);
}

async function renderDiagram(block: HTMLElement): Promise<void> {
  const source = block.dataset.source ?? '';
  const canvas = getCanvas(block);
  try {
    await mermaid.parse(source);
    const { svg } = await mermaid.render(`diagram-${diagramCounter++}`, source);
    diagramCache.set(source, svg);
    canvas.innerHTML = svg;
  } catch (error) {
    showDiagramError(canvas, error);
  }
}

function pruneDiagramCache(blocks: HTMLElement[]): void {
  const sourcesInUse = new Set(blocks.map((block) => block.dataset.source ?? ''));
  for (const source of diagramCache.keys()) {
    if (!sourcesInUse.has(source)) {
      diagramCache.delete(source);
    }
  }
}

async function showDocument(message: PreviewUpdateMessage): Promise<void> {
  renderVersion += 1;
  const version = renderVersion;
  const state = readState();
  const scrollTarget =
    state.uri === message.uri ? window.scrollY : (state.scrollPositions[message.uri] ?? 0);
  vscodeApi.setState({ ...state, uri: message.uri });

  content.style.minHeight = `${content.offsetHeight}px`;
  content.innerHTML = message.html;
  const blocks = Array.from(content.querySelectorAll<HTMLElement>(MERMAID_BLOCK_SELECTOR));
  const pendingBlocks = blocks.filter((block) => !showCachedDiagram(block));
  search.refresh();
  window.scrollTo(0, scrollTarget);

  for (const block of pendingBlocks) {
    if (version !== renderVersion) {
      return;
    }
    await renderDiagram(block);
  }
  if (version !== renderVersion) {
    return;
  }
  pruneDiagramCache(blocks);
  content.style.minHeight = '';
  window.scrollTo(0, scrollTarget);
}

function handleContentClick(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  const block = target.closest<HTMLElement>(MERMAID_BLOCK_SELECTOR);
  if (!block) {
    return;
  }
  const source = block.dataset.source ?? '';
  const action = target.closest<HTMLElement>(ACTION_SELECTOR)?.dataset.action;
  if (action === 'copy') {
    postToExtension({ type: 'copySource', source });
    return;
  }
  const isOpenRequest = action === 'fullscreen' || target.closest(MERMAID_CANVAS_SELECTOR) !== null;
  const svg = diagramCache.get(source);
  if (isOpenRequest && svg) {
    postToExtension({ type: 'openDiagram', svg, source });
  }
}

function handleScroll(): void {
  window.clearTimeout(scrollSaveTimer);
  scrollSaveTimer = window.setTimeout(saveScrollPosition, SCROLL_SAVE_DELAY_MS);
}

mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'strict' });

window.addEventListener('message', (event: MessageEvent<ExtensionToPreviewMessage>) => {
  if (event.data.type === 'update') {
    void showDocument(event.data);
  }
});
window.addEventListener('scroll', handleScroll);
content.addEventListener('click', handleContentClick);
postToExtension({ type: 'ready' });
