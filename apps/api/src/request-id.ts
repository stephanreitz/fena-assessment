import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';

const HEADER = 'x-request-id';

/** Accept or generate X-Request-Id; echo on the response; bind to request logs (D-22). */
export function attachRequestId(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    const incoming = request.headers[HEADER];
    const requestId =
      typeof incoming === 'string' && incoming.trim().length > 0
        ? incoming.trim().slice(0, 128)
        : randomUUID();

    reply.header(HEADER, requestId);
    request.log = request.log.child({ requestId });
  });
}
