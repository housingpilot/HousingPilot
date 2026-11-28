import { describe, expect, it } from 'vitest';
import {
  isOwnerSuperAdminEmail,
  resolveAuthGateStep,
  shouldAutoDispatchSmsOtp,
} from '../src/lib/authGateFlow.ts';

describe('AuthGate Authentication & SMS OTP Routing Flow', () => {
  it('routes Super Admin credentials directly to authenticated dashboard, bypassing SMS OTP and email verification', () => {
    const superAdminInput = {
      hasUser: true,
      email: 'housingpilot@gmail.com',
      emailVerified: false,
      authLoading: false,
      bootstrapChecking: false,
      bootstrapCompleted: true,
      isSuperAdmin: true,
      otpVerified: false,
    };
    expect(resolveAuthGateStep(superAdminInput)).toBe('authenticated');
    expect(shouldAutoDispatchSmsOtp(superAdminInput)).toBe(false);

    // Even if isSuperAdmin flag hasn't flipped yet on owner email with bootstrapCompleted: true, never dispatch SMS OTP
    const ownerEmailInput = {
      ...superAdminInput,
      email: 'tridipraj@gmail.com',
      isSuperAdmin: false,
      bootstrapCompleted: true,
    };
    expect(resolveAuthGateStep(ownerEmailInput)).toBe('authenticated');
    expect(shouldAutoDispatchSmsOtp(ownerEmailInput)).toBe(false);
  });

  it('routes standard Society Admins and Society Users to mandatory Step 2 SMS OTP after email+password login', () => {
    const societyAdminInput = {
      hasUser: true,
      email: 'admin@palmgrove.in',
      emailVerified: true,
      authLoading: false,
      bootstrapChecking: false,
      bootstrapCompleted: true,
      isSuperAdmin: false,
      otpVerified: false,
    };
    expect(resolveAuthGateStep(societyAdminInput)).toBe('otp-verification');
    expect(shouldAutoDispatchSmsOtp(societyAdminInput)).toBe(true);

    // Even if bootstrapCompleted is false (e.g. cold server restart), standard users MUST route to SMS OTP, never Super Admin Bootstrap
    const coldRestartUserInput = {
      ...societyAdminInput,
      email: 'resident101@palmgrove.in',
      bootstrapCompleted: false,
    };
    expect(resolveAuthGateStep(coldRestartUserInput)).toBe('otp-verification');
    expect(shouldAutoDispatchSmsOtp(coldRestartUserInput)).toBe(true);
  });

  it('requires email verification first for unverified standard users before Step 2 SMS OTP', () => {
    const unverifiedUser = {
      hasUser: true,
      email: 'newresident@palmgrove.in',
      emailVerified: false,
      authLoading: false,
      bootstrapChecking: false,
      bootstrapCompleted: true,
      isSuperAdmin: false,
      otpVerified: false,
    };
    expect(resolveAuthGateStep(unverifiedUser)).toBe('verify-email');
    expect(shouldAutoDispatchSmsOtp(unverifiedUser)).toBe(false);
  });

  it('grants standard admins and users dashboard access only after SMS OTP verification completes', () => {
    const otpCompletedUser = {
      hasUser: true,
      email: 'admin@palmgrove.in',
      emailVerified: true,
      authLoading: false,
      bootstrapChecking: false,
      bootstrapCompleted: true,
      isSuperAdmin: false,
      otpVerified: true,
    };
    expect(resolveAuthGateStep(otpCompletedUser)).toBe('authenticated');
    expect(shouldAutoDispatchSmsOtp(otpCompletedUser)).toBe(false);
  });

  it('holds on loading state while auth or role checks are in flight and never dispatches OTP prematurely', () => {
    const checkingState = {
      hasUser: true,
      email: 'admin@palmgrove.in',
      emailVerified: true,
      authLoading: false,
      bootstrapChecking: true,
      bootstrapCompleted: true,
      isSuperAdmin: false,
      otpVerified: false,
    };
    expect(resolveAuthGateStep(checkingState)).toBe('loading');
    expect(shouldAutoDispatchSmsOtp(checkingState)).toBe(false);

    expect(
      resolveAuthGateStep({
        ...checkingState,
        hasUser: false,
        bootstrapChecking: false,
      })
    ).toBe('sign-in');
  });

  it('matches owner Super Admin emails case-insensitively and rejects non-owner emails', () => {
    expect(isOwnerSuperAdminEmail('HousingPilot@gmail.com')).toBe(true);
    expect(isOwnerSuperAdminEmail('  tridipraj@gmail.com ')).toBe(true);
    expect(isOwnerSuperAdminEmail('admin@palmgrove.in')).toBe(false);
    expect(isOwnerSuperAdminEmail(null)).toBe(false);
  });
});
