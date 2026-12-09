export const ROLES = ['team_lead', 'engineer', 'qa', 'devops'];

export const ROLE_PERMISSIONS = {
  team_lead: [
    'task:create',
    'task:read',
    'task:update',
    'task:delete',
    'task:assign',
    'task:verify',
    'project:create',
    'project:update',
    'project:delete',
    'session:manage',
    'monitor:read',
    'monitor:nudge',
    'standup:create',
    'activity:read',
    'rbac:inspect',
    'user:manage',
  ],
  engineer: [
    'task:create',
    'task:read',
    'task:update',
    'session:manage',
    'monitor:read',
    'standup:create',
    'activity:read',
    'rbac:inspect',
  ],
  qa: [
    'task:create',
    'task:read',
    'task:update',
    'task:verify',
    'session:manage',
    'monitor:read',
    'standup:create',
    'activity:read',
    'rbac:inspect',
  ],
  devops: [
    'task:create',
    'task:read',
    'task:update',
    'project:create',
    'project:update',
    'session:manage',
    'monitor:read',
    'standup:create',
    'activity:read',
    'rbac:inspect',
  ],
};

export function getPermissionsForRole(role) {
  return ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(role, permission) {
  const perms = getPermissionsForRole(role);
  return perms.includes('*') || perms.includes(permission);
}

/**
 * RBAC Middleware: Restrict route access to one or more explicit roles.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'UNAUTHENTICATED',
        requestId: req.requestId || null,
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}`,
        code: 'FORBIDDEN_ROLE',
        requiredRoles: allowedRoles,
        currentRole: req.user.role,
        requestId: req.requestId || null,
      });
    }

    return next();
  };
}

/**
 * RBAC Middleware: Restrict route access by fine-grained permission(s).
 */
export function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'UNAUTHENTICATED',
        requestId: req.requestId || null,
      });
    }

    const granted = getPermissionsForRole(req.user.role);
    const missing = requiredPermissions.filter((perm) => !hasPermission(req.user.role, perm));

    if (missing.length > 0) {
      return res.status(403).json({
        error: `Insufficient permissions. Missing: ${missing.join(', ')}`,
        code: 'FORBIDDEN_PERMISSION',
        requiredPermissions,
        missingPermissions: missing,
        currentRole: req.user.role,
        grantedPermissions: granted,
        requestId: req.requestId || null,
      });
    }

    return next();
  };
}

/**
 * RBAC Middleware: Allow either resource owner or users with an elevated role.
 */
export function requireOwnerOrRole(getOwnerId, ...allowedRoles) {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'UNAUTHENTICATED',
          requestId: req.requestId || null,
        });
      }

      if (allowedRoles.includes(req.user.role)) {
        return next();
      }

      const ownerId = await getOwnerId(req);
      if (ownerId && ownerId.toString() === req.user._id.toString()) {
        return next();
      }

      return res.status(403).json({
        error: 'Access denied. Only the resource owner or an authorized role may perform this action.',
        code: 'FORBIDDEN_OWNER_OR_ROLE',
        allowedRoles,
        currentRole: req.user.role,
        requestId: req.requestId || null,
      });
    } catch (err) {
      return next(err);
    }
  };
}
