import express from 'express';
import cors from 'cors';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';

import { typeDefs } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';
import { router as restRouter } from './rest/routes.js';
import { authenticate, rateLimit, errorHandler } from './rest/middleware.js';
import { userFromAuthHeader } from './utils/auth.js';
import { cacheBackend } from './cache/cache.js';
import { config } from './config/env.js';

/** Build the Express app with both REST (/api) and GraphQL (/graphql). */
export async function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.set('trust proxy', true);

  // Health / meta
  app.get('/health', (_req, res) =>
    res.json({ status: 'ok', cache: cacheBackend(), graphql: '/graphql', rest: '/api' })
  );

  // REST API — authenticate + rate limit, then routes
  app.use('/api', authenticate, rateLimit, restRouter);

  // GraphQL API — shares the same auth context
  const apollo = new ApolloServer({ typeDefs, resolvers });
  await apollo.start();
  app.use(
    '/graphql',
    expressMiddleware(apollo, {
      context: async ({ req }) => ({ user: userFromAuthHeader(req.headers.authorization) }),
    })
  );

  app.use(errorHandler);
  return app;
}
