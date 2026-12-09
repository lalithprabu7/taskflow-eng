import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { requestCycleMiddleware } from '../src/middleware/requestCycle.js';
import {
  requireAuth,
  requireRole,
  requirePermission,
  requireOwnerOrRole,
  signToken,
  getPermissionsForRole,
} from '../src/middleware/auth.js';
import { User } from '../src/models/User.js';

function createMockRes() {
  const headers = {};
  const listeners = {};
  const res = {
    statusCode: 200,
    headersSent: false,
    body: null,
    setHeader(key, value) {
      headers[key.toLowerCase()] = value;
    },
    getHeader(key) {
      return headers[key.toLowerCase()];
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      this.headersSent = true;
      if (listeners.finish) listeners.finish.forEach((fn) => fn());
      return this;
    },
    send(payload) {
      this.body = payload;
      this.headersSent = true;
      if (listeners.finish) listeners.finish.forEach((fn) => fn());
      return this;
    },
    end(payload) {
      if (payload !== undefined) this.body = payload;
      this.headersSent = true;
      if (listeners.finish) listeners.finish.forEach((fn) => fn());
      return this;
    },
    on(event, fn) {
      listeners[event] = listeners[event] || [];
      listeners[event].push(fn);
    },
  };
  return res;
}

test('bcrypt password security hashes with 12 rounds and verifies correctly', async () => {
  const plain = 'TaskFlow@Secure2026!';
  const hash = await User.hashPassword(plain);

  assert.match(hash, /^\$2[aby]\$12\$/, 'Expected 12-round bcrypt hash');
  assert.notEqual(hash, plain);
  assert.equal(await bcrypt.compare(plain, hash), true);
  assert.equal(await bcrypt.compare('WrongPassword!', hash), false);
});

test('requestCycleMiddleware stamps X-Request-Id, X-Response-Time, X-Auth-Status, and X-RBAC-Role', async () => {
  const req = { method: 'GET', url: '/api/auth/verify', originalUrl: '/api/auth/verify', headers: {} };
  const res = createMockRes();
  let nextCalled = false;

  requestCycleMiddleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.ok(req.requestId);
  assert.equal(req.authContext.authenticated, false);
  assert.equal(req.authContext.role, 'guest');

  // Simulate downstream auth middleware updating authContext before response
  req.authContext = {
    authenticated: true,
    userId: 'user-123',
    email: 'elango@taskflow.dev',
    role: 'team_lead',
    permissions: getPermissionsForRole('team_lead'),
    authMethod: 'jwt_bearer',
  };

  res.json({ ok: true });

  assert.equal(res.getHeader('x-request-id'), req.requestId);
  assert.match(String(res.getHeader('x-response-time')), /^\d+\.\d{2}ms$/);
  assert.equal(res.getHeader('x-auth-status'), 'authenticated');
  assert.equal(res.getHeader('x-rbac-role'), 'team_lead');
});

test('requireAuth middleware rejects missing or invalid Bearer tokens with 401', async () => {
  const reqMissing = { headers: {}, requestId: 'req-1' };
  const resMissing = createMockRes();
  let nextCalled = false;

  await requireAuth(reqMissing, resMissing, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(resMissing.statusCode, 401);
  assert.equal(resMissing.body.code, 'MISSING_TOKEN');

  const reqBad = { headers: { authorization: 'Bearer invalid.jwt.token' }, requestId: 'req-2' };
  const resBad = createMockRes();

  await requireAuth(reqBad, resBad, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(resBad.statusCode, 401);
  assert.equal(resBad.body.code, 'INVALID_TOKEN');
});

test('requireAuth middleware accepts valid JWT, loads user, and populates req.authContext', async () => {
  const fakeUser = {
    _id: '65f000000000000000000001',
    email: 'elango@taskflow.dev',
    role: 'team_lead',
  };
  const token = signToken(fakeUser);

  const originalFindById = User.findById;
  User.findById = async (id) => (id === fakeUser._id ? fakeUser : null);

  try {
    const req = { headers: { authorization: `Bearer ${token}` }, requestId: 'req-3' };
    const res = createMockRes();
    let nextCalled = false;

    await requireAuth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.user.email, 'elango@taskflow.dev');
    assert.equal(req.authContext.authenticated, true);
    assert.equal(req.authContext.role, 'team_lead');
    assert.ok(req.permissions.includes('task:delete'));
  } finally {
    User.findById = originalFindById;
  }
});

test('RBAC requireRole and requirePermission enforce role boundaries', () => {
  const leadOnly = requireRole('team_lead');
  const deletePerm = requirePermission('task:delete');
  const createPerm = requirePermission('task:create');

  // Engineer blocked from team_lead route
  const reqEng = { user: { _id: 'u2', role: 'engineer' }, requestId: 'req-4' };
  const resEngRole = createMockRes();
  let passed = false;
  leadOnly(reqEng, resEngRole, () => {
    passed = true;
  });
  assert.equal(passed, false);
  assert.equal(resEngRole.statusCode, 403);
  assert.equal(resEngRole.body.code, 'FORBIDDEN_ROLE');

  // Engineer blocked from task:delete
  const resEngDel = createMockRes();
  deletePerm(reqEng, resEngDel, () => {
    passed = true;
  });
  assert.equal(passed, false);
  assert.equal(resEngDel.statusCode, 403);
  assert.equal(resEngDel.body.code, 'FORBIDDEN_PERMISSION');

  // Engineer allowed for task:create
  const resEngCreate = createMockRes();
  createPerm(reqEng, resEngCreate, () => {
    passed = true;
  });
  assert.equal(passed, true);

  // Team Lead allowed for task:delete and team_lead role
  const reqLead = { user: { _id: 'u1', role: 'team_lead' }, requestId: 'req-5' };
  const resLead = createMockRes();
  let leadPassed = false;
  leadOnly(reqLead, resLead, () => {
    leadPassed = true;
  });
  assert.equal(leadPassed, true);

  let leadDelPassed = false;
  deletePerm(reqLead, resLead, () => {
    leadDelPassed = true;
  });
  assert.equal(leadDelPassed, true);
});

test('RBAC requireOwnerOrRole allows owner or team_lead and blocks other users', async () => {
  const guard = requireOwnerOrRole((req) => req.resourceOwnerId, 'team_lead');

  const resBlocked = createMockRes();
  let passed = false;
  await guard({ user: { _id: 'u2', role: 'engineer' }, resourceOwnerId: 'u9' }, resBlocked, () => {
    passed = true;
  });
  assert.equal(passed, false);
  assert.equal(resBlocked.statusCode, 403);
  assert.equal(resBlocked.body.code, 'FORBIDDEN_OWNER_OR_ROLE');

  const resOwner = createMockRes();
  let ownerPassed = false;
  await guard({ user: { _id: 'u9', role: 'engineer' }, resourceOwnerId: 'u9' }, resOwner, () => {
    ownerPassed = true;
  });
  assert.equal(ownerPassed, true);
});
