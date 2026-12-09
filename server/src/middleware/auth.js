import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import {
  ROLES,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  hasPermission,
  requireRole,
  requirePermission,
  requireOwnerOrRole,
} from './rbac.js';

const JWT_SECRET = () => process.env.JWT_SECRET || 'taskflow_dev_secret';

export function signToken(user) {
  const permissions = getPermissionsForRole(user.role);
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
      permissions,
    },
    JWT_SECRET(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'MISSING_TOKEN',
        requestId: req.requestId || null,
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET());
    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({
        error: 'User no longer exists',
        code: 'USER_NOT_FOUND',
        requestId: req.requestId || null,
      });
    }

    const permissions = getPermissionsForRole(user.role);
    req.user = user;
    req.tokenPayload = decoded;
    req.permissions = permissions;
    req.authContext = {
      authenticated: true,
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      permissions,
      authMethod: 'jwt_bearer',
    };

    return next();
  } catch (err) {
    return res.status(401).json({
      error: 'Invalid or expired token',
      code: err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
      requestId: req.requestId || null,
    });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) return next();

    const decoded = jwt.verify(token, JWT_SECRET());
    const user = await User.findById(decoded.sub);
    if (user) {
      const permissions = getPermissionsForRole(user.role);
      req.user = user;
      req.tokenPayload = decoded;
      req.permissions = permissions;
      req.authContext = {
        authenticated: true,
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
        permissions,
        authMethod: 'jwt_bearer',
      };
    }
  } catch {
    // Ignore invalid optional token and continue as guest
  }
  return next();
}

export const requireTeamLead = requireRole('team_lead');

export {
  ROLES,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  hasPermission,
  requireRole,
  requirePermission,
  requireOwnerOrRole,
};
