import * as vscode from 'vscode';
import { CUSTOM_EDITOR_VIEW_TYPE, KucingMarkdownEditorProvider } from './customEditor';
import { MarkdownPreview, PREVIEW_VIEW_TYPE, type PersistedPreviewState } from './previewPanel';

const OPEN_PREVIEW_COMMAND = 'kucingMarkdown.openPreview';
const MARKDOWN_LANGUAGE_ID = 'markdown';

function findActiveEditorUri(): vscode.Uri | undefined {
  const activeInput = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
  if (activeInput instanceof vscode.TabInputText || activeInput instanceof vscode.TabInputCustom) {
    return activeInput.uri;
  }
  return vscode.window.activeTextEditor?.document.uri;
}

async function openPreview(extensionUri: vscode.Uri, requestedUri?: vscode.Uri): Promise<void> {
  const uri = requestedUri ?? findActiveEditorUri();
  if (!uri) {
    void vscode.window.showInformationMessage('Open a Markdown file first.');
    return;
  }
  const document = await vscode.workspace.openTextDocument(uri);
  if (document.languageId !== MARKDOWN_LANGUAGE_ID) {
    void vscode.window.showInformationMessage('Open a Markdown file first.');
    return;
  }
  MarkdownPreview.show(extensionUri, document);
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(OPEN_PREVIEW_COMMAND, (uri?: vscode.Uri) =>
      openPreview(context.extensionUri, uri),
    ),
    vscode.window.registerCustomEditorProvider(
      CUSTOM_EDITOR_VIEW_TYPE,
      new KucingMarkdownEditorProvider(context.extensionUri),
      { webviewOptions: { retainContextWhenHidden: true } },
    ),
    vscode.window.registerWebviewPanelSerializer(PREVIEW_VIEW_TYPE, {
      deserializeWebviewPanel: (panel, state: unknown) =>
        MarkdownPreview.restore(panel, context.extensionUri, state as PersistedPreviewState | undefined),
    }),
  );
}

export function deactivate(): void {}
