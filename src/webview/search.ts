import { requireElement } from './dom';

const MATCH_HIGHLIGHT = 'kucing-search-match';
const CURRENT_HIGHLIGHT = 'kucing-search-current';
const EXCLUDED_SELECTOR = '.mermaid-block';

export interface Search {
  open(): void;
  close(): void;
  /** Finds the matches again after the document content was replaced. */
  refresh(): void;
}

/** Returns the start offset of every case-insensitive match of `query` in `text`. */
export function findMatchOffsets(text: string, query: string): number[] {
  const haystack = text.toLowerCase();
  const needle = query.toLowerCase();
  if (!needle || haystack.length !== text.length) {
    return [];
  }
  const offsets: number[] = [];
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    offsets.push(index);
    index = haystack.indexOf(needle, index + needle.length);
  }
  return offsets;
}

function collectRanges(root: HTMLElement, query: string): Range[] {
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(EXCLUDED_SELECTOR) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const offset of findMatchOffsets(node.nodeValue ?? '', query)) {
      const range = document.createRange();
      range.setStart(node, offset);
      range.setEnd(node, offset + query.length);
      ranges.push(range);
    }
  }
  return ranges;
}

function clearHighlights(): void {
  CSS.highlights.delete(MATCH_HIGHLIGHT);
  CSS.highlights.delete(CURRENT_HIGHLIGHT);
}

export function createSearch(content: HTMLElement): Search {
  const bar = requireElement<HTMLElement>('search');
  const input = requireElement<HTMLInputElement>('search-input');
  const count = requireElement<HTMLElement>('search-count');
  const previousButton = requireElement<HTMLButtonElement>('search-previous');
  const nextButton = requireElement<HTMLButtonElement>('search-next');
  const closeButton = requireElement<HTMLButtonElement>('search-close');

  let ranges: Range[] = [];
  let currentIndex = 0;

  function isOpen(): boolean {
    return !bar.hidden;
  }

  function paint(scrollToCurrent: boolean): void {
    clearHighlights();
    const hasQuery = input.value.length > 0;
    count.textContent = !hasQuery ? '' : ranges.length === 0 ? 'No results' : `${currentIndex + 1} / ${ranges.length}`;
    bar.classList.toggle('no-results', hasQuery && ranges.length === 0);
    previousButton.disabled = nextButton.disabled = ranges.length === 0;
    if (ranges.length === 0) {
      return;
    }
    CSS.highlights.set(MATCH_HIGHLIGHT, new Highlight(...ranges));
    const current = new Highlight(ranges[currentIndex]);
    current.priority = 1;
    CSS.highlights.set(CURRENT_HIGHLIGHT, current);
    if (scrollToCurrent) {
      ranges[currentIndex].startContainer.parentElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
  }

  function find(resetIndex: boolean, scrollToCurrent: boolean): void {
    ranges = collectRanges(content, input.value);
    currentIndex = resetIndex ? 0 : Math.min(currentIndex, Math.max(ranges.length - 1, 0));
    paint(scrollToCurrent);
  }

  function step(direction: 1 | -1): void {
    if (ranges.length === 0) {
      return;
    }
    currentIndex = (currentIndex + direction + ranges.length) % ranges.length;
    paint(true);
  }

  function open(): void {
    const selection = window.getSelection()?.toString().trim() ?? '';
    if (selection && !selection.includes('\n')) {
      input.value = selection;
    }
    bar.hidden = false;
    input.focus();
    input.select();
    find(true, true);
  }

  function close(): void {
    bar.hidden = true;
    ranges = [];
    clearHighlights();
  }

  input.addEventListener('input', () => find(true, true));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      step(event.shiftKey ? -1 : 1);
    }
  });
  previousButton.addEventListener('click', () => step(-1));
  nextButton.addEventListener('click', () => step(1));
  closeButton.addEventListener('click', close);
  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      open();
    } else if (event.key === 'Escape' && isOpen()) {
      close();
    }
  });

  return {
    open,
    close,
    refresh: () => {
      if (isOpen()) {
        find(false, false);
      }
    },
  };
}
