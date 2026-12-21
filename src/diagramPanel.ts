import * as vscode from 'vscode';
import type { DiagramToExtensionMessage, ExtensionToDiagramMessage } from './messages';
import { getDistUri, getMediaUri, renderWebviewPage } from './webviewAssets';

const DIAGRAM_VIEW_TYPE = 'kucingMarkdown.diagram';
const DIAGRAM_TITLE = 'Mermaid diagram';
const TOGGLE_FULLSCREEN_COMMAND = 'workbench.action.toggleZenMode';
const COPIED_MESSAGE_DURATION_MS = 2000;

const DIAGRAM_BODY_HTML = `
<div id="viewport"><div id="canvas"></div></div>
<div id="toolbar">
  <button type="button" data-action="zoomOut" title="Zoom out (-)">&minus;</button>
  <span id="zoom-label">100%</span>
  <button type="button" data-action="zoomIn" title="Zoom in (+)">+</button>
  <button type="button" data-action="fit" title="Fit to screen (F)">Fit</button>
  <button type="button" data-action="reset" title="Actual size (0)">100%</button>
  <button type="button" data-action="copy" title="Copy diagram source">Copy source</button>
  <button type="button" data-action="fullscreen" title="Hide VS Code panels and go fullscreen">Fullscreen</button>
  <button type="button" data-action="close" title="Close (Esc)">Close</button>
</div>
<div id="minimap"><div id="minimap-content"></div><div id="minimap-frame"></div></div>
<div id="hint">Scroll to zoom &middot; Drag to pan &middot; Arrow keys to move &middot; F fit &middot; 0 actual size &middot; Esc close</div>`;

export function copyDiagramSource(source: string): void {
  void vscode.env.clipboard.writeText(source);
  vscode.window.setStatusBarMessage('Diagram source copied', COPIED_MESSAGE_DURATION_MS);
}

export function openDiagramPanel(extensionUri: vscode.Uri, svg: string, source: string): void {
  const panel = vscode.window.createWebviewPanel(
    DIAGRAM_VIEW_TYPE,
    DIAGRAM_TITLE,
    vscode.ViewColumn.Active,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [getDistUri(extensionUri), getMediaUri(extensionUri)],
    },
  );

  panel.webview.html = renderWebviewPage(panel.webview, extensionUri, {
    title: DIAGRAM_TITLE,
    scriptName: 'diagram.js',
    styleName: 'diagram.css',
    bodyHtml: DIAGRAM_BODY_HTML,
  });

  panel.webview.onDidReceiveMessage((message: DiagramToExtensionMessage) => {
    switch (message.type) {
      case 'ready': {
        const diagramMessage: ExtensionToDiagramMessage = { type: 'diagram', svg, source };
        void panel.webview.postMessage(diagramMessage);
        return;
      }
      case 'copySource':
        copyDiagramSource(message.source);
        return;
      case 'toggleFullscreen':
        void vscode.commands.executeCommand(TOGGLE_FULLSCREEN_COMMAND);
        return;
      case 'close':
        panel.dispose();
        return;
    }
  });
}
