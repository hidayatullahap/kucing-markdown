import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import { buildWebviewHtml } from './webviewHtml';

const NONCE_BYTE_COUNT = 16;
const DIST_FOLDER = 'dist';
const MEDIA_FOLDER = 'media';

export interface WebviewPageSource {
  title: string;
  scriptName: string;
  styleName: string;
  bodyHtml: string;
}

export function getDistUri(extensionUri: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(extensionUri, DIST_FOLDER);
}

export function getMediaUri(extensionUri: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(extensionUri, MEDIA_FOLDER);
}

export function renderWebviewPage(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  source: WebviewPageSource,
): string {
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(getDistUri(extensionUri), source.scriptName));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(getMediaUri(extensionUri), source.styleName));
  return buildWebviewHtml({
    title: source.title,
    cspSource: webview.cspSource,
    nonce: randomBytes(NONCE_BYTE_COUNT).toString('hex'),
    scriptUri: scriptUri.toString(),
    styleUri: styleUri.toString(),
    bodyHtml: source.bodyHtml,
  });
}
