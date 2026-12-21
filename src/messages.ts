export interface PreviewUpdateMessage {
  type: 'update';
  uri: string;
  html: string;
}

export type ExtensionToPreviewMessage = PreviewUpdateMessage;

export type PreviewToExtensionMessage =
  | { type: 'ready' }
  | { type: 'openDiagram'; svg: string; source: string }
  | { type: 'copySource'; source: string };

export interface DiagramShowMessage {
  type: 'diagram';
  svg: string;
  source: string;
}

export type ExtensionToDiagramMessage = DiagramShowMessage;

export type DiagramToExtensionMessage =
  | { type: 'ready' }
  | { type: 'copySource'; source: string }
  | { type: 'toggleFullscreen' }
  | { type: 'close' };
