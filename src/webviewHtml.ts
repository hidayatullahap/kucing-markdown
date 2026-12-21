export interface WebviewPage {
  title: string;
  cspSource: string;
  nonce: string;
  scriptUri: string;
  styleUri: string;
  bodyHtml: string;
}

function buildContentSecurityPolicy(cspSource: string, nonce: string): string {
  return [
    "default-src 'none'",
    `img-src ${cspSource} https: data:`,
    `style-src ${cspSource} 'unsafe-inline'`,
    `font-src ${cspSource}`,
    `script-src 'nonce-${nonce}'`,
  ].join('; ');
}

export function buildWebviewHtml(page: WebviewPage): string {
  const policy = buildContentSecurityPolicy(page.cspSource, page.nonce);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${page.styleUri}">
<title>${page.title}</title>
</head>
<body>
${page.bodyHtml}
<script nonce="${page.nonce}" src="${page.scriptUri}"></script>
</body>
</html>`;
}
