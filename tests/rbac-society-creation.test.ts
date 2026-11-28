import { describe, expect, it } from 'vitest';
import { getRoleCapabilities } from '../src/lib/rbac.ts';
import type { UserRole } from '../src/types/models.ts';
import { isRegisteredSuperAdmin, resetSuperAdminRegistryForTests } from '../server/middleware/auth.ts';

describe('Credential-Based Role Recognition & Super-Admin-Only Society Creation', () => {
  it('allows ONLY Platform Super Admin to create or view all societies', () => {
    const superCaps = getRoleCapabilities('Platform Super Admin');
    expect(superCaps.canCreateSociety).toBe(true);
    expect(superCaps.canViewAllSocieties).toBe(true);
    expect(superCaps.canSwitchSocieties).toBe(true);

    const nonSuperRoles: UserRole[] = [
      'Society Admin',
      'Committee Member',
      'Facility Manager',
      'Security Supervisor',
      'Security Guard',
      'Accountant',
      'Resident / Flat Owner',
      'Tenant',
      'Vendor',
    ];

    for (const role of nonSuperRoles) {
      const caps = getRoleCapabilities(role);
      expect(caps.canCreateSociety).toBe(false);
      expect(caps.canViewAllSocieties).toBe(false);
      expect(caps.canSwitchSocieties).toBe(false);
    }

    // Society Admin can still manage their own society and add users/co-admins inside it
    const societyAdminCaps = getRoleCapabilities('Society Admin');
    expect(societyAdminCaps.canManageSociety).toBe(true);
    expect(societyAdminCaps.canManageUsers).toBe(true);
  });

  it('recognizes Super Admin credentials with password sign-in directly and treats other emails as non-Super-Admin', () => {
    resetSuperAdminRegistryForTests();
    expect(isRegisteredSuperAdmin('uid-1', 'housingpilot@gmail.com', true)).toBe(true);
    expect(isRegisteredSuperAdmin('uid-1b', 'housingpilot@gmail.com', false, 'password')).toBe(true);
    expect(isRegisteredSuperAdmin('uid-2', 'tridipraj@gmail.com', true)).toBe(true);
    expect(isRegisteredSuperAdmin('uid-2b', 'tridipraj@gmail.com', false, 'password')).toBe(true);
    expect(isRegisteredSuperAdmin('uid-3', 'housingpilot@gmail.com', false)).toBe(false);
    expect(isRegisteredSuperAdmin('uid-4', 'societyadmin@palmgrove.in', false, 'password')).toBe(false);
    expect(isRegisteredSuperAdmin('uid-5', 'resident@palmgrove.in', true)).toBe(false);
  });
});
