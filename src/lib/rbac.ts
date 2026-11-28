import { NavSectionId, UserRole } from '../types/models';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  group: 'Overview' | 'Community' | 'Operations' | 'Security & Access' | 'Finance & Bookings' | 'Governance & AI' | 'Administration';
  allowedRoles: UserRole[];
}

const ALL_ROLES: UserRole[] = [
  'Platform Super Admin',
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

const ADMIN_AND_COMMITTEE: UserRole[] = [
  'Platform Super Admin',
  'Society Admin',
  'Committee Member',
];

const OPS_ROLES: UserRole[] = [
  'Platform Super Admin',
  'Society Admin',
  'Committee Member',
  'Facility Manager',
];

export const NAV_ITEMS: NavItemConfig[] = [
  // Overview
  {
    id: 'dashboard',
    label: 'Dashboard',
    group: 'Overview',
    allowedRoles: ALL_ROLES,
  },
  // Community
  {
    id: 'society',
    label: 'Society Management',
    group: 'Community',
    allowedRoles: ['Platform Super Admin', 'Society Admin', 'Committee Member', 'Facility Manager', 'Accountant'],
  },
  {
    id: 'plans-pricing',
    label: 'Plans & Pricing',
    group: 'Administration',
    allowedRoles: ['Platform Super Admin', 'Society Admin', 'Committee Member', 'Accountant'],
  },
  {
    id: 'blocks-flats',
    label: 'Blocks & Flats',
    group: 'Community',
    allowedRoles: ['Platform Super Admin', 'Society Admin', 'Committee Member', 'Facility Manager', 'Security Supervisor', 'Accountant'],
  },
  {
    id: 'residents',
    label: 'Resident Directory',
    group: 'Community',
    allowedRoles: [
      'Platform Super Admin',
      'Society Admin',
      'Committee Member',
      'Facility Manager',
      'Security Supervisor',
      'Accountant',
      'Resident / Flat Owner',
      'Tenant',
    ],
  },
  {
    id: 'community-hub',
    label: 'Community & SOS',
    group: 'Community',
    allowedRoles: ALL_ROLES,
  },
  // Operations
  {
    id: 'complaints',
    label: 'Complaint Management',
    group: 'Operations',
    allowedRoles: [
      'Platform Super Admin',
      'Society Admin',
      'Committee Member',
      'Facility Manager',
      'Security Supervisor',
      'Resident / Flat Owner',
      'Tenant',
      'Vendor',
    ],
  },
  {
    id: 'vendors',
    label: 'Vendor Management',
    group: 'Operations',
    allowedRoles: [...OPS_ROLES, 'Accountant', 'Vendor'],
  },
  {
    id: 'assets',
    label: 'Asset Management',
    group: 'Operations',
    allowedRoles: [...OPS_ROLES, 'Vendor'],
  },
  {
    id: 'amc',
    label: 'AMC Management',
    group: 'Operations',
    allowedRoles: [...OPS_ROLES, 'Accountant', 'Vendor'],
  },
  {
    id: 'preventive-maintenance',
    label: 'Preventive Maintenance',
    group: 'Operations',
    allowedRoles: [...OPS_ROLES, 'Vendor'],
  },
  // Security & Access
  {
    id: 'security',
    label: 'Security Management',
    group: 'Security & Access',
    allowedRoles: [...OPS_ROLES, 'Security Supervisor', 'Security Guard'],
  },
  {
    id: 'visitors',
    label: 'Visitor Management',
    group: 'Security & Access',
    allowedRoles: [
      ...OPS_ROLES,
      'Security Supervisor',
      'Security Guard',
      'Resident / Flat Owner',
      'Tenant',
    ],
  },
  {
    id: 'daily-help',
    label: 'Daily Help & Staff',
    group: 'Security & Access',
    allowedRoles: [
      ...OPS_ROLES,
      'Security Supervisor',
      'Security Guard',
      'Resident / Flat Owner',
      'Tenant',
    ],
  },
  {
    id: 'deliveries-passes',
    label: 'Parcels & Gate Passes',
    group: 'Security & Access',
    allowedRoles: [
      ...OPS_ROLES,
      'Security Supervisor',
      'Security Guard',
      'Resident / Flat Owner',
      'Tenant',
    ],
  },
  {
    id: 'vehicles-parking',
    label: 'Vehicles & Parking',
    group: 'Security & Access',
    allowedRoles: [
      ...OPS_ROLES,
      'Security Supervisor',
      'Security Guard',
      'Resident / Flat Owner',
      'Tenant',
    ],
  },
  // Finance & Bookings
  {
    id: 'billing',
    label: 'Maintenance Billing',
    group: 'Finance & Bookings',
    allowedRoles: [
      ...ADMIN_AND_COMMITTEE,
      'Accountant',
      'Resident / Flat Owner',
      'Tenant',
    ],
  },
  {
    id: 'financials',
    label: 'Financial Management',
    group: 'Finance & Bookings',
    allowedRoles: [...ADMIN_AND_COMMITTEE, 'Accountant'],
  },
  {
    id: 'facilities',
    label: 'Facility Booking',
    group: 'Finance & Bookings',
    allowedRoles: [
      ...OPS_ROLES,
      'Resident / Flat Owner',
      'Tenant',
    ],
  },
  // Governance & AI
  {
    id: 'announcements',
    label: 'Announcements',
    group: 'Governance & AI',
    allowedRoles: ALL_ROLES,
  },
  {
    id: 'meetings',
    label: 'Meetings & Minutes',
    group: 'Governance & AI',
    allowedRoles: [...ADMIN_AND_COMMITTEE, 'Facility Manager', 'Accountant', 'Resident / Flat Owner'],
  },
  {
    id: 'ai-assistant',
    label: 'AI Society Assistant',
    group: 'Governance & AI',
    allowedRoles: [...OPS_ROLES, 'Accountant'],
  },
  {
    id: 'reports',
    label: 'Reports',
    group: 'Governance & AI',
    allowedRoles: [...OPS_ROLES, 'Accountant', 'Security Supervisor'],
  },
  // Administration
  {
    id: 'mobile-app',
    label: 'Mobile App & Stores',
    group: 'Administration',
    allowedRoles: ALL_ROLES,
  },
  {
    id: 'users',
    label: 'User Management',
    group: 'Administration',
    allowedRoles: ADMIN_AND_COMMITTEE,
  },
  {
    id: 'platform-integrations',
    label: 'Platform Integrations',
    group: 'Administration',
    allowedRoles: ['Platform Super Admin'],
  },
  {
    id: 'settings',
    label: 'Settings',
    group: 'Administration',
    allowedRoles: ADMIN_AND_COMMITTEE,
  },
];

export const NAV_GROUPS: NavItemConfig['group'][] = [
  'Overview',
  'Community',
  'Operations',
  'Security & Access',
  'Finance & Bookings',
  'Governance & AI',
  'Administration',
];

export interface RoleCapabilities {
  canCreateSociety: boolean;
  canViewAllSocieties: boolean;
  canSwitchSocieties: boolean;
  canManageSociety: boolean;
  canManageFlats: boolean;
  canViewResidentPII: boolean;
  canManageResidents: boolean;
  canAssignComplaints: boolean;
  canManageVendors: boolean;
  canManageAssetsAndAmc: boolean;
  canManageSecurity: boolean;
  isGuardConsoleDefault: boolean;
  canManageBilling: boolean;
  canManageFinancials: boolean;
  canApproveFacilities: boolean;
  canPublishAnnouncements: boolean;
  canManageMeetings: boolean;
  canManageUsers: boolean;
  isResidentScoped: boolean;
  isVendorScoped: boolean;
}

export function getRoleCapabilities(role: UserRole): RoleCapabilities {
  return {
    canCreateSociety: role === 'Platform Super Admin',
    canViewAllSocieties: role === 'Platform Super Admin',
    canSwitchSocieties: role === 'Platform Super Admin',
    canManageSociety: role === 'Platform Super Admin' || role === 'Society Admin',
    canManageFlats:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Committee Member',
    canViewResidentPII:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Committee Member' ||
      role === 'Facility Manager' ||
      role === 'Accountant',
    canManageResidents:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Committee Member',
    canAssignComplaints:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Committee Member' ||
      role === 'Facility Manager',
    canManageVendors:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Facility Manager',
    canManageAssetsAndAmc:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Facility Manager',
    canManageSecurity:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Facility Manager' ||
      role === 'Security Supervisor',
    isGuardConsoleDefault: role === 'Security Guard',
    canManageBilling:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Accountant',
    canManageFinancials:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Accountant' ||
      role === 'Committee Member',
    canApproveFacilities:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Committee Member' ||
      role === 'Facility Manager',
    canPublishAnnouncements:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Committee Member' ||
      role === 'Facility Manager',
    canManageMeetings:
      role === 'Platform Super Admin' ||
      role === 'Society Admin' ||
      role === 'Committee Member',
    canManageUsers:
      role === 'Platform Super Admin' || role === 'Society Admin',
    isResidentScoped:
      role === 'Resident / Flat Owner' || role === 'Tenant',
    isVendorScoped: role === 'Vendor',
  };
}

export function getVisibleNavItems(role: UserRole): NavItemConfig[] {
  return NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));
}

export function getDefaultSectionForRole(role: UserRole): NavSectionId {
  if (role === 'Security Guard') return 'security';
  return 'dashboard';
}

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  'Platform Super Admin': 'Cross-tenant SaaS operator with visibility across all onboarded societies.',
  'Society Admin': 'Full administrative control over assigned residential society, billing, and users.',
  'Committee Member': 'Managing committee oversight across governance, finances, complaints, and approvals.',
  'Facility Manager': 'Daily operations lead for complaints, vendors, assets, AMCs, PM schedules, and security.',
  'Security Supervisor': 'Manages security agency rosters, gate operations, patrol audits, and incident logs.',
  'Security Guard': 'Simplified gate operations console for visitor check-in/out, patrols, and emergencies.',
  'Accountant': 'Manages monthly maintenance billing, income/expense ledgers, budgets, and vendor payouts.',
  'Resident / Flat Owner': 'Flat-scoped view for maintenance bills, complaints, visitor approvals, and facility bookings.',
  'Tenant': 'Occupant-scoped view for complaints, visitor pre-approvals, facility bookings, and notices.',
  'Vendor': 'Service partner view scoped to assigned complaints, work orders, AMCs, and PM checklists.',
};
