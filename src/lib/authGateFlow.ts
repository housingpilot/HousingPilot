export const SUPER_ADMIN_OWNER_EMAILS = ['housingpilot@gmail.com', 'tridipraj@gmail.com'] as const;

export function isOwnerSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return SUPER_ADMIN_OWNER_EMAILS.some((allowed) => allowed === normalized);
}

export type AuthGateStep =
  | 'loading'
  | 'sign-in'
  | 'verify-email'
  | 'bootstrap'
  | 'otp-verification'
  | 'authenticated';

export interface AuthGateFlowInput {
  hasUser: boolean;
  email?: string | null;
  emailVerified: boolean;
  authLoading: boolean;
  bootstrapChecking: boolean;
  bootstrapCompleted: boolean;
  isSuperAdmin: boolean;
  otpVerified: boolean;
}

/**
 * Deterministic single-source-of-truth router for AuthGate & App.tsx.
 *
 * Guarantees:
 * - While auth or role resolution is in flight -> 'loading' (never flashes OTP or triggers auto-OTP).
 * - Super Admin credentials bypass email verification, bootstrap gates, and SMS OTP completely -> 'authenticated'.
 * - Standard Society Admins & Users must complete email verification (if unverified) and mandatory Step 2 SMS OTP -> 'otp-verification'.
 * - Non-Super-Admin accounts are NEVER routed to the Super Admin bootstrap screen.
 */
export function resolveAuthGateStep(input: AuthGateFlowInput): AuthGateStep {
  if (input.authLoading || input.bootstrapChecking) {
    return 'loading';
  }
  if (!input.hasUser) {
    return 'sign-in';
  }

  // Super Admin bypasses email verification, bootstrap gate, and SMS OTP completely
  if (input.isSuperAdmin) {
    return 'authenticated';
  }

  // Fallback only if an owner Super Admin email somehow has not completed bootstrap yet
  const isOwnerEmail = isOwnerSuperAdminEmail(input.email);
  if (isOwnerEmail && !input.bootstrapCompleted) {
    return 'bootstrap';
  }
  if (isOwnerEmail) {
    return 'authenticated';
  }

  // Standard Society Admins & Society Users: verify email (when present) then mandatory Step 2 SMS OTP
  if (Boolean(input.email) && !input.emailVerified) {
    return 'verify-email';
  }
  if (!input.otpVerified) {
    return 'otp-verification';
  }

  return 'authenticated';
}

export function shouldAutoDispatchSmsOtp(input: AuthGateFlowInput): boolean {
  return resolveAuthGateStep(input) === 'otp-verification';
}
