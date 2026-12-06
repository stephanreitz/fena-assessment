import Fastify from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Db } from './db';
import { customerRoutes } from './routes/customers';
import { healthRoutes } from './routes/health';
import { orderRoutes } from './routes/orders';
import { productRoutes } from './routes/products';
import { attachRequestId } from './request-id';

// One error format for the whole API (D-16): { error: { code, message, details } }.
function errorBody(code: string, message: string, details: unknown = null) {
  return { error: { code, message, details } };
}

export function buildApp({ db, logger = false }: { db: Db; logger?: boolean }) {
  const app = Fastify({ logger }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Root-level hook so every route sees X-Request-Id (D-22; avoid plugin encapsulation).
  attachRequestId(app);

  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const details = error.validation.map((issue) => ({
        path: issue.instancePath,
        message: issue.message,
      }));
      return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Invalid request', details));
    }
    request.log.error(error);
    return reply.status(500).send(errorBody('INTERNAL_ERROR', 'Unexpected error'));
  });

  app.setNotFoundHandler((request, reply) =>
    reply
      .status(404)
      .send(errorBody('NOT_FOUND', `Route ${request.method} ${request.url} not found`)),
  );

  app.register(healthRoutes, { db });
  app.register(productRoutes, { db });
  app.register(customerRoutes, { db });
  app.register(orderRoutes, { db });

  return app;
}
