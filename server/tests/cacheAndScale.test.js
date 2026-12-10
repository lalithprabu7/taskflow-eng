import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getCached,
  getCacheStats,
  invalidateWorkspaceCache,
  setCached,
  wsCacheKey,
} from '../src/utils/cache.js';
import { getWorkspaceFilter } from '../src/utils/workspaceScope.js';

test('TTL cache hits cleanly and invalidates per workspace scope without affecting sibling workspaces', () => {
  const wsA = '65f0000000000000000000aa';
  const wsB = '65f0000000000000000000bb';
  const keyA = wsCacheKey(wsA, 'monitor:live');
  const keyB = wsCacheKey(wsB, 'monitor:live');

  setCached(keyA, { count: 100 }, 5000);
  setCached(keyB, { count: 12 }, 5000);

  assert.deepEqual(getCached(keyA), { count: 100 });
  assert.deepEqual(getCached(keyB), { count: 12 });

  invalidateWorkspaceCache(wsA);
  assert.equal(getCached(keyA), null);
  assert.deepEqual(getCached(keyB), { count: 12 });

  const stats = getCacheStats();
  assert.ok(stats.hits >= 3);
  assert.ok(stats.entries >= 1);
});

test('getWorkspaceFilter isolates tenant queries by workspaceId when present', () => {
  assert.deepEqual(getWorkspaceFilter({ workspaceId: 'ws-123' }), { workspaceId: 'ws-123' });
  assert.deepEqual(getWorkspaceFilter({}), {});
  assert.deepEqual(getWorkspaceFilter(null), {});
});
