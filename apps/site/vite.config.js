import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const workspaceRoot = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig({
  // Relative addresses: GitHub Pages serves the site from a subfolder.
  base: './',
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  plugins: [
    {
      // The page uses images of the documentation and of the application. The build finds them, but
      // the development server cannot serve a relative path that leaves this folder.
      name: 'serve-shared-images',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html
            .replaceAll('"../../docs/', `"/@fs${workspaceRoot}docs/`)
            .replaceAll('"../web/', `"/@fs${workspaceRoot}apps/web/`),
      },
    },
  ],
});
