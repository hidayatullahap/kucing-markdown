import * as path from 'node:path';
import * as vscode from 'vscode';
import { getResourceRoots, PreviewSession } from './previewSession';

export const PREVIEW_VIEW_TYPE = 'kucingMarkdown.preview';
const MARKDOWN_LANGUAGE_ID = 'markdown';

export interface PersistedPreviewState {
  uri?: string;
}

export class MarkdownPreview {
  private static current: MarkdownPreview | undefined;

  private readonly session: PreviewSession;
  private readonly disposables: vscode.Disposable[] = [];
  private document: vscode.TextDocument;

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    document: vscode.TextDocument,
  ) {
    this.document = document;
    this.session = new PreviewSession(panel.webview, extensionUri, document);
    this.panel.title = this.buildTitle();
    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        if (editor?.document.languageId === MARKDOWN_LANGUAGE_ID && editor.document !== this.document) {
          this.showDocument(editor.document);
        }
      }),
      this.panel.onDidDispose(() => this.dispose()),
    );
  }

  static show(extensionUri: vscode.Uri, document: vscode.TextDocument): void {
    if (MarkdownPreview.current) {
      MarkdownPreview.current.showDocument(document);
      MarkdownPreview.current.panel.reveal(undefined, true);
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      PREVIEW_VIEW_TYPE,
      '',
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: getResourceRoots(extensionUri, document),
      },
    );
    MarkdownPreview.current = new MarkdownPreview(panel, extensionUri, document);
  }

  static async restore(
    panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    state: PersistedPreviewState | undefined,
  ): Promise<void> {
    if (!state?.uri) {
      panel.dispose();
      return;
    }
    try {
      const document = await vscode.workspace.openTextDocument(vscode.Uri.parse(state.uri));
      MarkdownPreview.current = new MarkdownPreview(panel, extensionUri, document);
    } catch (error) {
      panel.dispose();
      const reason = error instanceof Error ? error.message : String(error);
      void vscode.window.showWarningMessage(`Could not restore the Markdown preview: ${reason}`);
    }
  }

  private buildTitle(): string {
    return `Preview ${path.basename(this.document.uri.fsPath)}`;
  }

  private showDocument(document: vscode.TextDocument): void {
    this.document = document;
    this.panel.title = this.buildTitle();
    this.session.setDocument(document);
  }

  private dispose(): void {
    MarkdownPreview.current = undefined;
    this.session.dispose();
    this.disposables.forEach((disposable) => disposable.dispose());
  }
}
