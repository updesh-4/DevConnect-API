/**
 * Unit tests for the in-memory cache fallback and auth utilities.
 * These run with zero external services (no Redis, no DB).
 */
import { jest } from '@jest/globals';
import { initCache, getCache } from '../src/cache/cache.js';
import { signToken, verifyToken, hashPassword, verifyPassword } from '../src/utils/auth.js';

describe('cache (in-memory fallback)', () => {
  beforeAll(() => { initCache(); });

  test('set and get a value', async () => {
    const cache = getCache();
    await cache.set('k1', { a: 1 });
    expect(await cache.get('k1')).toEqual({ a: 1 });
  });

  test('expires values after TTL', async () => {
    const cache = getCache();
    await cache.set('k2', 'v', 0.05); // 50ms
    expect(await cache.get('k2')).toBe('v');
    await new Promise((r) => setTimeout(r, 80));
    expect(await cache.get('k2')).toBeNull();
  });

  test('wildcard deletion invalidates by prefix', async () => {
    const cache = getCache();
    await cache.set('questions:list:p1', 1);
    await cache.set('questions:list:p2', 2);
    await cache.set('questions:detail:9', 9);
    await cache.del('questions:list:*');
    expect(await cache.get('questions:list:p1')).toBeNull();
    expect(await cache.get('questions:list:p2')).toBeNull();
    expect(await cache.get('questions:detail:9')).toBe(9);
  });

  test('incrWithExpiry increments counters (rate limiting)', async () => {
    const cache = getCache();
    expect(await cache.incrWithExpiry('rl:ip', 60)).toBe(1);
    expect(await cache.incrWithExpiry('rl:ip', 60)).toBe(2);
  });
});

describe('auth utils', () => {
  test('JWT sign + verify round-trips', () => {
    const token = signToken({ id: 7, username: 'tester' });
    const decoded = verifyToken(token);
    expect(decoded.id).toBe(7);
    expect(decoded.username).toBe('tester');
  });

  test('invalid token returns null', () => {
    expect(verifyToken('garbage')).toBeNull();
  });

  test('password hash verifies correctly', async () => {
    const hash = await hashPassword('secret123');
    expect(await verifyPassword('secret123', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });
});
