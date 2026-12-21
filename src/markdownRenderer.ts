import hljs from 'highlight.js/lib/common';
import MarkdownIt from 'markdown-it';

const MERMAID_LANGUAGE = 'mermaid';

export type RenderEnvironment = {
  resolveImageSrc: (src: string) => string;
};

function highlightCode(code: string, language: string): string {
  if (!language || !hljs.getLanguage(language)) {
    return '';
  }
  return hljs.highlight(code, { language, ignoreIllegals: true }).value;
}

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  highlight: highlightCode,
});

const renderCodeFence = markdown.renderer.rules.fence!;
const renderImage = markdown.renderer.rules.image!;

markdown.renderer.rules.fence = (tokens, index, options, environment, renderer) => {
  const token = tokens[index];
  const language = token.info.trim().split(/\s+/)[0];
  if (language !== MERMAID_LANGUAGE) {
    return renderCodeFence(tokens, index, options, environment, renderer);
  }
  const escapedSource = markdown.utils.escapeHtml(token.content);
  return [
    `<div class="mermaid-block" data-source="${escapedSource}">`,
    '<div class="mermaid-toolbar">',
    '<button type="button" data-action="fullscreen" title="Open fullscreen">Fullscreen</button>',
    '<button type="button" data-action="copy" title="Copy diagram source">Copy source</button>',
    '</div>',
    '<div class="mermaid-canvas"></div>',
    '</div>',
  ].join('');
};

markdown.renderer.rules.image = (tokens, index, options, environment, renderer) => {
  const token = tokens[index];
  const { resolveImageSrc } = environment as RenderEnvironment;
  token.attrSet('src', resolveImageSrc(String(token.attrGet('src') ?? '')));
  return renderImage(tokens, index, options, environment, renderer);
};

export function renderMarkdown(text: string, environment: RenderEnvironment): string {
  return markdown.render(text, environment);
}
