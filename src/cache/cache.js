/**
 * Caching layer (NoSQL key-value).
 *
 * Uses Redis when REDIS_URL is reachable; otherwise transparently falls back
 * to an in-memory TTL cache so the API runs anywhere with zero setup.
 * Both backends implement the same interface: get / set / del / incr / withTtl.
 */
import Redis from 'ioredis';
import { config } from '../config/env.js';

class MemoryCache {
  constructor() {
    this.store = new Map(); // key -> { value, expiresAt }
  }
  async get(key) {
    const e = this.store.get(key);
    if (!e) return null;
    if (e.expiresAt && e.expiresAt < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return e.value;
  }
  async set(key, value, ttlSeconds) {
    this.store.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }
  async del(pattern) {
    // supports trailing '*' prefix deletion for cache invalidation
    if (pattern.endsWith('*')) {
      const prefix = pattern.slice(0, -1);
      for (const k of this.store.keys()) if (k.startsWith(prefix)) this.store.delete(k);
    } else {
      this.store.delete(pattern);
    }
  }
  async incrWithExpiry(key, ttlSeconds) {
    const cur = (await this.get(key)) || 0;
    const next = cur + 1;
    await this.set(key, next, ttlSeconds);
    return next;
  }
}

class RedisCache {
  constructor(client) {
    this.client = client;
    // If Redis is unreachable for any op, degrade gracefully to memory
    // instead of failing the request.
    this.fallback = new MemoryCache();
  }
  async get(key) {
    try {
      const raw = await this.client.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return this.fallback.get(key);
    }
  }
  async set(key, value, ttlSeconds) {
    try {
      const raw = JSON.stringify(value);
      if (ttlSeconds) await this.client.set(key, raw, 'EX', ttlSeconds);
      else await this.client.set(key, raw);
    } catch {
      return this.fallback.set(key, value, ttlSeconds);
    }
  }
  async del(pattern) {
    try {
      if (pattern.endsWith('*')) {
        const keys = await this.client.keys(pattern);
        if (keys.length) await this.client.del(keys);
      } else {
        await this.client.del(pattern);
      }
    } catch {
      return this.fallback.del(pattern);
    }
  }
  async incrWithExpiry(key, ttlSeconds) {
    try {
      const n = await this.client.incr(key);
      if (n === 1) await this.client.expire(key, ttlSeconds);
      return n;
    } catch {
      return this.fallback.incrWithExpiry(key, ttlSeconds);
    }
  }
}

let cache;
let backend = 'memory';

export function initCache() {
  if (config.redisUrl) {
    try {
      const client = new Redis(config.redisUrl, {
        lazyConnect: false,
        maxRetriesPerRequest: 1,
        retryStrategy: () => null, // don't spam reconnects in dev
      });
      client.on('error', () => {/* swallow — fallback handles availability */});
      cache = new RedisCache(client);
      backend = 'redis';
    } catch {
      cache = new MemoryCache();
      backend = 'memory';
    }
  } else {
    cache = new MemoryCache();
    backend = 'memory';
  }
  return cache;
}

export function getCache() {
  if (!cache) initCache();
  return cache;
}

export function cacheBackend() {
  return backend;
}
