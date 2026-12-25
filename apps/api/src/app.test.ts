import { PassThrough } from 'node:stream';
import { schema } from '@smi/db';
import { expect, it } from 'vitest';
import { createTestServer } from './test-server.ts';

it('keeps the values of a failed query out of the answer and of the logs', async () => {
  let logs = '';
  const stream = new PassThrough().on('data', (chunk) => (logs += String(chunk)));
  const server = await createTestServer({ logger: { level: 'trace', stream } });
  try {
    server.app.get('/api/broken', { config: { public: true } }, async () => {
      const id = 'personal value';
      await server.database.db.insert(schema.profile).values({
        userId: id,
        alsaceMoselle: false,
        csgRate: 'standard',
      });
    });
    const response = await server.browser().send('GET', '/api/broken');
    expect(response.statusCode).toBe(500);
    expect(logs).toContain('FOREIGN KEY constraint failed');
    expect(response.body + logs).not.toContain('personal value');
  } finally {
    await server.close();
  }
});
