import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export interface AuthUserPayload {
  userId: string;
  email: string;
  role: 'commuter' | 'admin';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
      sessionToken?: string;
    }
  }
}

export const AUTH_COOKIE_NAME = 'movesmart_token';

export function signAuthToken(payload: AuthUserPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const token = cookieToken || bearerToken;

  const sessionHeader = req.headers['x-session-token'];
  if (typeof sessionHeader === 'string' && sessionHeader.trim().length >= 6) {
    req.sessionToken = sessionHeader.trim().slice(0, 100);
  }

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthUserPayload;
    if (decoded && decoded.userId && decoded.role) {
      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      };
    }
  } catch {
    // Invalid/expired token is treated as unauthenticated on optionalAuth routes
  }

  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    return next(new UnauthorizedError('Authentication is required for this action'));
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const adminKeyHeader = req.headers['x-admin-key'];
  if (
    env.adminApiKey &&
    typeof adminKeyHeader === 'string' &&
    adminKeyHeader.trim() === env.adminApiKey
  ) {
    return next();
  }

  if (!req.user) {
    return next(new UnauthorizedError('Admin authentication is required'));
  }
  if (req.user.role !== 'admin') {
    return next(new ForbiddenError('Moderator privileges are required'));
  }
  next();
}
