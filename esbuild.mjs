import { build, context } from 'esbuild';

const isWatching = process.argv.includes('--watch');

const sharedOptions = {
  bundle: true,
  minify: !isWatching,
  sourcemap: isWatching,
  logLevel: 'info',
};

const buildConfigs = [
  {
    ...sharedOptions,
    entryPoints: { extension: 'src/extension.ts' },
    outdir: 'dist',
    platform: 'node',
    format: 'cjs',
    external: ['vscode'],
  },
  {
    ...sharedOptions,
    entryPoints: { preview: 'src/webview/preview.ts', diagram: 'src/webview/diagram.ts' },
    outdir: 'dist',
    platform: 'browser',
    format: 'iife',
  },
];

if (isWatching) {
  const contexts = await Promise.all(buildConfigs.map((config) => context(config)));
  await Promise.all(contexts.map((buildContext) => buildContext.watch()));
} else {
  await Promise.all(buildConfigs.map((config) => build(config)));
}
