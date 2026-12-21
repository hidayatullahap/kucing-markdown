import * as path from 'node:path';
import * as vscode from 'vscode';
import { copyDiagramSource, openDiagramPanel } from './diagramPanel';
import { renderMarkdown } from './markdownRenderer';
import type { ExtensionToPreviewMessage, PreviewToExtensionMessage } from './messages';
import { getDistUri, getMediaUri, renderWebviewPage } from './webviewAssets';

const UPDATE_DELAY_MS = 250;
const EXTERNAL_SOURCE_PATTERN = /^(https?:|data:)/i;
const SEARCH_BAR_HTML = `<div id="search" role="search" hidden>
  <input id="search-input" type="text" placeholder="Find" aria-label="Find in preview" spellcheck="false" autocomplete="off">
  <span id="search-count" aria-live="polite"></span>
  <button id="search-previous" type="button" title="Previous match (Shift+Enter)" aria-label="Previous match">&#8593;</button>
  <button id="search-next" type="button" title="Next match (Enter)" aria-label="Next match">&#8595;</button>
  <button id="search-close" type="button" title="Close (Escape)" aria-label="Close search">&#10005;</button>
</div>`;

export function getResourceRoots(extensionUri: vscode.Uri, document: vscode.TextDocument): vscode.Uri[] {
  const workspaceRoots = (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri);
  const documentFolder = vscode.Uri.file(path.dirname(document.uri.fsPath));
  return [getDistUri(extensionUri), getMediaUri(extensionUri), documentFolder, ...workspaceRoots];
}

export class PreviewSession {
  private readonly disposables: vscode.Disposable[] = [];
  private updateTimer: NodeJS.Timeout | undefined;
  private isWebviewReady = false;

  constructor(
    private readonly webview: vscode.Webview,
    private readonly extensionUri: vscode.Uri,
    private document: vscode.TextDocument,
  ) {
    this.applyOptions();
    this.webview.html = renderWebviewPage(this.webview, this.extensionUri, {
      title: 'Markdown preview',
      scriptName: 'preview.js',
      styleName: 'preview.css',
      bodyHtml: SEARCH_BAR_HTML + '<main id="content"></main>',
    });
    this.disposables.push(
      this.webview.onDidReceiveMessage((message: PreviewToExtensionMessage) =>
        this.handleWebviewMessage(message),
      ),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document === this.document) {
          this.scheduleRender();
        }
      }),
    );
  }

  setDocument(document: vscode.TextDocument): void {
    this.document = document;
    this.applyOptions();
    this.render();
  }

  dispose(): void {
    clearTimeout(this.updateTimer);
    this.disposables.forEach((disposable) => disposable.dispose());
  }

  private applyOptions(): void {
    this.webview.options = {
      enableScripts: true,
      localResourceRoots: getResourceRoots(this.extensionUri, this.document),
    };
  }

  private handleWebviewMessage(message: PreviewToExtensionMessage): void {
    switch (message.type) {
      case 'ready':
        this.isWebviewReady = true;
        this.render();
        return;
      case 'openDiagram':
        openDiagramPanel(this.extensionUri, message.svg, message.source);
        return;
      case 'copySource':
        copyDiagramSource(message.source);
        return;
    }
  }

  private scheduleRender(): void {
    clearTimeout(this.updateTimer);
    this.updateTimer = setTimeout(() => this.render(), UPDATE_DELAY_MS);
  }

  private render(): void {
    if (!this.isWebviewReady) {
      return;
    }
    const documentFolder = vscode.Uri.file(path.dirname(this.document.uri.fsPath));
    const html = renderMarkdown(this.document.getText(), {
      resolveImageSrc: (source) => {
        if (EXTERNAL_SOURCE_PATTERN.test(source)) {
          return source;
        }
        return this.webview.asWebviewUri(vscode.Uri.joinPath(documentFolder, decodeURI(source))).toString();
      },
    });
    const message: ExtensionToPreviewMessage = {
      type: 'update',
      uri: this.document.uri.toString(),
      html,
    };
    void this.webview.postMessage(message);
  }
}
