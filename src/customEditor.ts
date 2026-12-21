import * as vscode from 'vscode';
import { PreviewSession } from './previewSession';

export const CUSTOM_EDITOR_VIEW_TYPE = 'kucingMarkdown.editor';

export class KucingMarkdownEditorProvider implements vscode.CustomTextEditorProvider {
  constructor(private readonly extensionUri: vscode.Uri) {}

  resolveCustomTextEditor(document: vscode.TextDocument, panel: vscode.WebviewPanel): void {
    const session = new PreviewSession(panel.webview, this.extensionUri, document);
    panel.onDidDispose(() => session.dispose());
  }
}
