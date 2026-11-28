import type { NextFunction, Request, Response } from 'express';
import { verifyFirebaseIdToken } from '../lib/firebaseAdmin.ts';
import { logEvent } from '../lib/logger.ts';

export const SUPER_ADMIN_EMAIL = 'housingpilot@gmail.com';
export const OWNER_BOOTSTRAP_EMAIL = 'tridipraj@gmail.com';
export const SUPER_ADMIN_OWNER_EMAILS = [SUPER_ADMIN_EMAIL, OWNER_BOOTSTRAP_EMAIL] as const;

export function isOwnerSuperAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return SUPER_ADMIN_OWNER_EMAILS.some((allowed) => allowed === normalized);
}

export interface AuthenticatedPrincipal {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isSuperAdmin: boolean;
  role?: string;
  societyId?: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedPrincipal;
      rawBody?: Buffer;
    }
  }
}

// Runtime registry of active platform super admins hydrated via bootstrap/session
const activeSuperAdminUids = new Set<string>();

export function registerSuperAdminUid(uid: string): void {
  activeSuperAdminUids.add(uid);
}

export function isRegisteredSuperAdmin(
  uid: string,
  email: string,
  emailVerified: boolean,
  signInProvider?: string
): boolean {
  if (activeSuperAdminUids.has(uid)) return true;
  if (isOwnerSuperAdminEmail(email) && (emailVerified || signInProvider === 'password')) {
    return true;
  }
  return false;
}

export function resetSuperAdminRegistryForTests(): void {
  activeSuperAdminUids.clear();
}

export type TokenVerifierFn = (token: string) => Promise<{
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  role?: string;
  societyId?: string;
  firebase?: {
    sign_in_provider?: string;
  };
}>;

let customTokenVerifier: TokenVerifierFn | null = null;

export function setTokenVerifierForTests(fn: TokenVerifierFn | null): void {
  customTokenVerifier = fn;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer ID token.' });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Authentication required. Empty Bearer token.' });
    return;
  }

  try {
    const decoded = customTokenVerifier
      ? await customTokenVerifier(idToken)
      : await verifyFirebaseIdToken(idToken);

    const signInProvider = decoded.firebase?.sign_in_provider;
    if (signInProvider === 'google.com') {
      logEvent('WARNING', 'authMiddleware', 'Rejected Google sign-in token (Google login disabled)', {
        uid: decoded.uid,
        path: req.path,
      });
      res.status(403).json({
        error: 'Google sign-in is disabled. Please sign in with your Username/Email and Password.',
      });
      return;
    }

    const email = (decoded.email ?? '').toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    const isSuperAdmin = isRegisteredSuperAdmin(decoded.uid, email, emailVerified, signInProvider);

    req.authUser = {
      uid: decoded.uid,
      email,
      emailVerified,
      name: (decoded.name as string | undefined) || email.split('@')[0] || 'User',
      isSuperAdmin,
      role: typeof decoded.role === 'string' ? decoded.role : isSuperAdmin ? 'Platform Super Admin' : undefined,
      societyId: typeof decoded.societyId === 'string' ? decoded.societyId : undefined,
    };

    next();
  } catch (error) {
    logEvent('WARNING', 'authMiddleware', 'Rejected invalid Firebase ID token', {
      path: req.path,
      reason: error instanceof Error ? error.message : 'Unknown verification error',
    });
    res.status(401).json({ error: 'Invalid or expired Firebase authentication token.' });
  }
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!req.authUser.isSuperAdmin) {
    logEvent('WARNING', 'authMiddleware', 'Blocked non-SuperAdmin access to privileged endpoint', {
      uid: req.authUser.uid,
      path: req.path,
    });
    res.status(403).json({ error: 'Forbidden. Platform Super Admin privileges are required.' });
    return;
  }
  next();
}
