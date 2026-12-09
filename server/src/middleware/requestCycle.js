import crypto from 'crypto';

const MAX_CYCLE_HISTORY = 50;
const recentCycles = [];

export function getRecentRequestCycles(limit = 20) {
  return recentCycles.slice(0, Math.min(limit, MAX_CYCLE_HISTORY));
}

export function clearRecentRequestCycles() {
  recentCycles.length = 0;
}

/**
 * Request-Response Cycle Middleware:
 * - Assigns a unique X-Request-Id to every incoming request.
 * - Initializes req.authContext so downstream auth & RBAC middleware can populate identity/role.
 * - Measures exact request-response latency using hrtime.bigint().
 * - Injects X-Request-Id, X-Response-Time, X-Auth-Status, and X-RBAC-Role headers before response flush.
 * - Logs and records structured cycle telemetry on response finish.
 */
export function requestCycleMiddleware(req, res, next) {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  const startedAtNs = process.hrtime.bigint();
  const startedAtIso = new Date().toISOString();

  req.requestId = requestId;
  req.requestStartedAt = startedAtIso;
  req.authContext = {
    authenticated: false,
    userId: null,
    email: null,
    role: 'guest',
    permissions: [],
    authMethod: 'none',
  };

  res.setHeader('X-Request-Id', requestId);

  let headersStamped = false;
  const stampCycleHeaders = () => {
    if (headersStamped || res.headersSent) return;
    headersStamped = true;
    const durationMs = Number(process.hrtime.bigint() - startedAtNs) / 1e6;
    res.setHeader('X-Response-Time', `${durationMs.toFixed(2)}ms`);
    res.setHeader('X-Auth-Status', req.authContext?.authenticated ? 'authenticated' : 'anonymous');
    res.setHeader('X-RBAC-Role', req.authContext?.role || 'guest');
  };

  // Hook response methods so timing and auth headers are stamped right before sending
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    stampCycleHeaders();
    return originalJson(body);
  };

  const originalSend = res.send.bind(res);
  res.send = (body) => {
    stampCycleHeaders();
    return originalSend(body);
  };

  const originalEnd = res.end.bind(res);
  res.end = (...args) => {
    stampCycleHeaders();
    return originalEnd(...args);
  };

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAtNs) / 1e6;
    const entry = {
      requestId,
      method: req.method,
      path: req.originalUrl || req.url,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      authenticated: Boolean(req.authContext?.authenticated),
      userId: req.authContext?.userId || null,
      email: req.authContext?.email || null,
      role: req.authContext?.role || 'guest',
      timestamp: startedAtIso,
    };

    recentCycles.unshift(entry);
    if (recentCycles.length > MAX_CYCLE_HISTORY) {
      recentCycles.length = MAX_CYCLE_HISTORY;
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `[REQ-CYCLE] ${requestId.slice(0, 8)} ${entry.method} ${entry.path} -> ${entry.statusCode} (${entry.durationMs}ms) | auth=${entry.authenticated ? 'yes' : 'no'} role=${entry.role}`
      );
    }
  });

  next();
}
