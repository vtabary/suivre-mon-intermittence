import { existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

/** Serves the built interface, whose pages are all handled by `index.html` in the browser. */
export function registerWeb(app: FastifyInstance, folder: string): void {
  if (!existsSync(join(folder, 'index.html'))) {
    throw new Error(`No built interface in WEB_DIR: ${folder}`);
  }

  app.register(fastifyStatic, {
    root: folder,
    cacheControl: false,
    setHeaders: (reply, path) => {
      // Vite puts a content hash in the name of these files: a given name never changes.
      const hashed = relative(folder, path).startsWith(`assets${sep}`);
      reply.header('cache-control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });

  app.setNotFoundHandler((request, reply) => {
    // Only page views get the interface: a missing API route or file must remain an error.
    const isPageView =
      request.method === 'GET' &&
      !/^\/api([/?]|$)/.test(request.url) &&
      request.headers.accept?.includes('text/html');
    if (isPageView) return reply.sendFile('index.html');
    return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not Found' });
  });
}
