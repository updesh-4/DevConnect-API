import { createApp } from './app.js';
import { initCache, cacheBackend } from './cache/cache.js';
import { config } from './config/env.js';

initCache();

const app = await createApp();

app.listen(config.port, () => {
  console.log(`\n  DevConnect API running on http://localhost:${config.port}`);
  console.log(`  REST     -> http://localhost:${config.port}/api`);
  console.log(`  GraphQL  -> http://localhost:${config.port}/graphql`);
  console.log(`  Cache    -> ${cacheBackend()}\n`);
});
