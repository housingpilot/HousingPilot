import crypto from 'node:crypto';
import { getBootstrapSecret } from '../config/secrets.ts';
import { logEvent } from '../lib/logger.ts';
import { isOwnerSuperAdminEmail, registerSuperAdminUid } from '../middleware/auth.ts';

export interface BootstrapState {
  completed: boolean;
  bootstrappedByUid: string | null;
  bootstrappedByEmail: string | null;
  completedAt: string | null;
}

let bootstrapState: BootstrapState = {
  completed: false,
  bootstrappedByUid: null,
  bootstrappedByEmail: null,
  completedAt: null,
};

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getBootstrapState(): BootstrapState & { requiresSecret: boolean } {
  return {
    ...bootstrapState,
    requiresSecret: getBootstrapSecret().length > 0,
  };
}

export function markBootstrapCompletedFromClient(uid: string, email: string, completedAt: string): void {
  if (!bootstrapState.completed) {
    bootstrapState = {
      completed: true,
      bootstrappedByUid: uid,
      bootstrappedByEmail: email,
      completedAt,
    };
    registerSuperAdminUid(uid);
  }
}

export function claimSuperAdminBootstrap(params: {
  uid: string;
  email: string;
  emailVerified: boolean;
  bootstrapSecret?: string;
}): { ok: boolean; status: number; error?: string; state?: BootstrapState } {
  if (bootstrapState.completed) {
    logEvent('WARNING', 'bootstrapService', 'Blocked attempt to re-run completed Super Admin bootstrap', {
      uid: params.uid,
    });
    return {
      ok: false,
      status: 409,
      error: 'Platform Super Admin bootstrap is already completed and permanently disabled.',
    };
  }

  if (!params.emailVerified) {
    return {
      ok: false,
      status: 403,
      error: 'A verified email address is required to claim Platform Super Admin.',
    };
  }

  const configuredSecret = getBootstrapSecret();
  const isOwner = isOwnerSuperAdminEmail(params.email);

  if (configuredSecret) {
    if (!params.bootstrapSecret || !timingSafeMatch(params.bootstrapSecret.trim(), configuredSecret)) {
      logEvent('WARNING', 'bootstrapService', 'Rejected invalid bootstrap secret', { uid: params.uid });
      return {
        ok: false,
        status: 403,
        error: 'Invalid bootstrap secret. Public accounts cannot claim Platform Super Admin.',
      };
    }
  } else if (!isOwner) {
    logEvent('WARNING', 'bootstrapService', 'Blocked non-owner bootstrap attempt', {
      uid: params.uid,
      email: params.email,
    });
    return {
      ok: false,
      status: 403,
      error: 'Only the platform owner account (or a holder of BOOTSTRAP_SECRET) can complete one-time Super Admin bootstrap.',
    };
  }

  bootstrapState = {
    completed: true,
    bootstrappedByUid: params.uid,
    bootstrappedByEmail: params.email,
    completedAt: new Date().toISOString(),
  };
  registerSuperAdminUid(params.uid);

  logEvent('INFO', 'bootstrapService', 'One-time Platform Super Admin bootstrap completed', {
    uid: params.uid,
    email: params.email,
  });

  return { ok: true, status: 200, state: { ...bootstrapState } };
}

export function resetBootstrapStateForTests(): void {
  bootstrapState = {
    completed: false,
    bootstrappedByUid: null,
    bootstrappedByEmail: null,
    completedAt: null,
  };
}
