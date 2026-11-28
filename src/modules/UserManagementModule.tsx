import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  Lock,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatDate } from '../lib/formatters';
import { ROLE_DESCRIPTIONS } from '../lib/rbac';
import { UserRole } from '../types/models';
import {
  FieldLabel,
  INPUT_CLS,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusText,
  toneForStatus,
} from '../components/ui/Primitives';

const NORMAL_USER_ROLES: UserRole[] = [
  'Resident / Flat Owner',
  'Tenant',
  'Committee Member',
  'Facility Manager',
  'Security Supervisor',
  'Security Guard',
  'Accountant',
  'Vendor',
];

const INVITABLE_ROLES: UserRole[] = ['Society Admin', ...NORMAL_USER_ROLES];

const ALL_ROLES: UserRole[] = ['Platform Super Admin', ...INVITABLE_ROLES];

type RoleFilter = 'all' | 'admins' | 'normal';

function isAdminRole(role: UserRole): boolean {
  return role === 'Society Admin' || role === 'Platform Super Admin';
}

export function UserManagementModule() {
  const {
    state,
    isSuperAdmin,
    hasSocieties,
    activeSociety,
    activeUser,
    capabilities,
    scopedInvitations,
    switchSociety,
    openSocietyDashboard,
    createInvitation,
    updateSocietyMember,
    deleteSocietyMember,
    revokeInvitation,
    requestConfirm,
    notify,
  } = useSociety();

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyMemberUid, setBusyMemberUid] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    societyId: activeSociety.id,
    name: '',
    username: '',
    email: '',
    phone: '+91',
    role: 'Society Admin' as UserRole,
    designation: '',
    flatNumber: '',
  });

  const openCreateModal = (defaultRole: UserRole) => {
    setForm({
      societyId: activeSociety.id,
      name: '',
      username: '',
      email: '',
      phone: '+91',
      role: defaultRole,
      designation: defaultRole === 'Society Admin' ? 'Society Admin' : '',
      flatNumber: '',
    });
    setModalOpen(true);
  };

  const societyMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.users.filter((u) => {
      if (roleFilter === 'admins' && !isAdminRole(u.role)) return false;
      if (roleFilter === 'normal' && isAdminRole(u.role)) return false;
      if (!q) return true;
      return [u.name, u.email, u.username, u.phone, u.role, u.flatNumber, u.designation]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [state.users, roleFilter, search]);

  const filteredInvitations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedInvitations.filter((inv) => {
      if (roleFilter === 'admins' && inv.role !== 'Society Admin') return false;
      if (roleFilter === 'normal' && inv.role === 'Society Admin') return false;
      if (!q) return true;
      return [inv.name, inv.email, inv.username, inv.phone, inv.role, inv.flatNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [scopedInvitations, roleFilter, search]);

  const counts = useMemo(() => {
    const activeAdmins = state.users.filter((u) => u.role === 'Society Admin').length;
    const activeNormal = state.users.filter((u) => !isAdminRole(u.role)).length;
    const pendingAdmins = scopedInvitations.filter((i) => i.status === 'Pending' && i.role === 'Society Admin').length;
    const pendingNormal = scopedInvitations.filter((i) => i.status === 'Pending' && i.role !== 'Society Admin').length;
    return { activeAdmins, activeNormal, pendingAdmins, pendingNormal };
  }, [state.users, scopedInvitations]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email.trim() || !form.phone.trim()) return;
    setSubmitting(true);
    try {
      const targetSocietyId = (isSuperAdmin && form.societyId) || activeSociety.id;
      const cleanEmail = form.email.trim().toLowerCase();
      const cleanUsername = (form.username.trim() || cleanEmail.split('@')[0])
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      await createInvitation({
        societyId: targetSocietyId,
        name: form.name.trim() || cleanUsername,
        username: cleanUsername,
        email: cleanEmail,
        phone: form.phone.trim(),
        role: form.role,
        designation: form.designation.trim() || form.role,
        flatNumber: form.flatNumber.trim() || undefined,
      });
      if (isSuperAdmin && targetSocietyId && targetSocietyId !== activeSociety.id) {
        switchSociety(targetSocietyId);
      }
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeMemberRole = async (memberUid: string, nextRole: UserRole) => {
    setBusyMemberUid(memberUid);
    try {
      await updateSocietyMember(memberUid, { role: nextRole });
    } finally {
      setBusyMemberUid(null);
    }
  };

  const handleToggleMemberStatus = async (memberUid: string, currentStatus: 'Active' | 'Invited' | 'Suspended') => {
    setBusyMemberUid(memberUid);
    try {
      const nextStatus = currentStatus === 'Suspended' ? 'Active' : 'Suspended';
      await updateSocietyMember(memberUid, { membershipStatus: nextStatus });
    } finally {
      setBusyMemberUid(null);
    }
  };

  const handleDeleteMember = (member: (typeof state.users)[number]) => {
    const memberUid = (member as unknown as { uid?: string }).uid || member.id;
    requestConfirm({
      title: `Delete ${member.name} from ${activeSociety.name}?`,
      description: `This immediately removes ${member.email} (${member.role}) from ${activeSociety.name} and revokes their access to this society's dashboard and data.`,
      confirmLabel: 'Delete User',
      destructive: true,
      onConfirm: () => {
        setBusyMemberUid(memberUid);
        deleteSocietyMember(memberUid).finally(() => setBusyMemberUid(null));
      },
    });
  };

  const copyInviteUrl = async (inv: (typeof scopedInvitations)[number]) => {
    let urlStr = inv.inviteUrl;
    if (!urlStr) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://housingpilot.ai.studio';
      const url = new URL('/', origin);
      url.searchParams.set('society', activeSociety.id);
      url.searchParams.set('invite', inv.id);
      url.searchParams.set('email', inv.email);
      if (inv.username) url.searchParams.set('username', inv.username);
      urlStr = url.toString();
    }
    try {
      await navigator.clipboard.writeText(urlStr);
      setCopiedInviteId(inv.id);
      notify('success', 'Society Portal URL Copied', `Share with ${inv.email}`);
      window.setTimeout(() => setCopiedInviteId(null), 2500);
    } catch {
      notify('info', 'Portal URL', urlStr);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Society Admins & Users"
        subtitle={`Create, update, and delete Society Admin and Normal User accounts strictly inside ${activeSociety.name}`}
        actions={
          capabilities.canManageUsers && hasSocieties && (
            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton onClick={() => openCreateModal('Resident / Flat Owner')}>
                <UserPlus className="w-4 h-4" />
                Create Normal User
              </SecondaryButton>
              <PrimaryButton onClick={() => openCreateModal('Society Admin')}>
                <Plus className="w-4 h-4" />
                Create Society Admin
              </PrimaryButton>
            </div>
          )
        }
      />

      {/* Super Admin Society Selector Bar */}
      {isSuperAdmin && state.societies.length > 0 && (
        <div className="bg-[#091628] text-white border border-teal-500/30 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Building2 className="w-4 h-4 text-[#E2A93B] shrink-0" />
            <span className="font-semibold text-slate-200">Managing Accounts for Society:</span>
            <select
              aria-label="Select society for user management"
              value={activeSociety.id}
              onChange={(e) => switchSociety(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-white/10 border border-white/20 text-white text-xs font-semibold focus:outline-none focus:border-teal-400 cursor-pointer"
            >
              {state.societies.map((soc) => (
                <option key={soc.id} value={soc.id} className="text-slate-900">
                  {soc.name} ({soc.city})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => openSocietyDashboard(activeSociety.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-semibold text-white cursor-pointer self-start sm:self-auto"
          >
            Open {activeSociety.name} Dashboard <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Account Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Society Admins</div>
          <div className="font-display text-2xl font-bold text-[#091628] dark:text-white mt-1 tabular-nums">
            {counts.activeAdmins}
          </div>
          <div className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
            {counts.pendingAdmins} pending activation
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Normal Users</div>
          <div className="font-display text-2xl font-bold text-[#091628] dark:text-white mt-1 tabular-nums">
            {counts.activeNormal}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {counts.pendingNormal} pending activation
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Society Accounts</div>
          <div className="font-display text-2xl font-bold text-[#091628] dark:text-white mt-1 tabular-nums">
            {state.users.length + scopedInvitations.filter((i) => i.status === 'Pending').length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            Scoped to {activeSociety.name}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Login Security</div>
          <div className="font-display text-sm font-bold text-teal-700 dark:text-teal-400 mt-2">
            Password + SMS OTP
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Google login disabled
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 self-start">
          {(
            [
              { id: 'all', label: 'All Accounts' },
              { id: 'admins', label: 'Society Admins' },
              { id: 'normal', label: 'Normal Users' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                roleFilter === tab.id
                  ? 'bg-[#091628] dark:bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, username, phone..."
            className="h-9 pl-8 pr-3 text-xs rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-600 w-full sm:w-64"
          />
        </div>
      </div>

      {/* Active Society Members Table */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200/90 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-[#091628] dark:text-white">
              Active Members in {activeSociety.name} ({societyMembers.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active Admin and Normal User accounts with live access to {activeSociety.name}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-teal-700 dark:text-teal-400 font-semibold">
            <Users className="w-4 h-4" />
            {state.users.length} Active
          </span>
        </div>

        {societyMembers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No matching active members in {activeSociety.name}. Use <strong>Create Society Admin</strong> or <strong>Create Normal User</strong> above to add accounts.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-stone-50 dark:bg-slate-800/70 border-b border-stone-200/90 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-3 px-4">User &amp; Credentials</th>
                  <th className="py-3 px-4">Account Type &amp; Role</th>
                  <th className="py-3 px-4">Flat / Phone</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {societyMembers.map((u) => {
                  const memberUid = (u as unknown as { uid?: string }).uid || u.id;
                  const isCurrent = memberUid === activeUser.id;
                  const isProtectedSuperAdmin = u.role === 'Platform Super Admin';
                  const canModify = capabilities.canManageUsers && !isCurrent && !isProtectedSuperAdmin;
                  const isBusy = busyMemberUid === memberUid;
                  return (
                    <tr key={memberUid} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#091628] dark:text-white">
                          {u.name}
                          {u.username ? (
                            <span className="ml-1.5 font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                              @{u.username}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {u.email}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="mb-1">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              isProtectedSuperAdmin
                                ? 'text-amber-700 dark:text-amber-400'
                                : u.role === 'Society Admin'
                                  ? 'text-teal-700 dark:text-teal-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {isProtectedSuperAdmin
                              ? 'Platform Owner'
                              : u.role === 'Society Admin'
                                ? 'Society Admin'
                                : 'Normal User'}
                          </span>
                        </div>
                        {canModify ? (
                          <select
                            aria-label={`Change role for ${u.name}`}
                            disabled={isBusy}
                            value={u.role}
                            onChange={(e) => handleChangeMemberRole(memberUid, e.target.value as UserRole)}
                            className="h-8 px-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-[#091628] dark:text-white cursor-pointer disabled:opacity-50"
                          >
                            <optgroup label="Society Administration">
                              <option value="Society Admin">Society Admin</option>
                            </optgroup>
                            <optgroup label="Normal Users & Staff">
                              {NORMAL_USER_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        ) : (
                          <span className="font-semibold text-teal-700 dark:text-teal-400">
                            {u.role}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                        <div>{u.flatNumber ? `Flat ${u.flatNumber}` : activeSociety.name}</div>
                        {u.phone && <div className="text-[11px] text-slate-500">OTP: {u.phone}</div>}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText label={u.membershipStatus} tone={toneForStatus(u.membershipStatus)} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <UserCheck className="w-3.5 h-3.5" /> You
                          </span>
                        ) : canModify ? (
                          <div className="inline-flex items-center justify-end gap-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleMemberStatus(memberUid, u.membershipStatus)}
                              className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                                u.membershipStatus === 'Suspended'
                                  ? 'text-emerald-700 dark:text-emerald-400 hover:underline'
                                  : 'text-amber-700 dark:text-amber-400 hover:underline'
                              }`}
                            >
                              {u.membershipStatus === 'Suspended' ? (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5" /> Activate
                                </>
                              ) : (
                                <>
                                  <PauseCircle className="w-3.5 h-3.5" /> Suspend
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteMember(u)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50"
                              title={`Delete ${u.name} from ${activeSociety.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Protected Owner</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Created / Pending User Invitations Table */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200/90 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-[#091628] dark:text-white">
              Created &amp; Pending User Accounts ({filteredInvitations.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Accounts created for {activeSociety.name}. Users activate with Username/Email, Password, and 6-digit SMS OTP at <span className="font-mono">/</span>.
            </p>
          </div>
          <Mail className="w-4 h-4 text-teal-600" />
        </div>

        {filteredInvitations.length === 0 ? (
          <div className="p-7 text-center text-xs text-slate-500 dark:text-slate-400">
            No pending user accounts for {activeSociety.name}. Click <strong>Create Society Admin</strong> or <strong>Create Normal User</strong> above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-stone-50 dark:bg-slate-800/70 border-b border-stone-200/90 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-3 px-4">User &amp; Username</th>
                  <th className="py-3 px-4">Email &amp; OTP Mobile</th>
                  <th className="py-3 px-4">Account Type &amp; Role</th>
                  <th className="py-3 px-4">Expires</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {filteredInvitations.map((inv) => (
                  <tr key={inv.id} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold text-[#091628] dark:text-white">
                        {inv.name || inv.username || inv.email.split('@')[0]}
                      </div>
                      {inv.username && (
                        <div className="font-mono text-slate-500 dark:text-slate-400">
                          @{inv.username}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">
                      <div className="font-semibold text-[#091628] dark:text-white">{inv.email}</div>
                      {inv.phone && (
                        <div className="text-slate-500 dark:text-slate-400">OTP: {inv.phone}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold text-teal-700 dark:text-teal-400">
                        {inv.role === 'Society Admin' ? 'Society Admin' : `Normal User · ${inv.role}`}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {inv.flatNumber ? `Flat ${inv.flatNumber}` : inv.designation || 'Society Scope'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {inv.expiresAt ? formatDate(inv.expiresAt) : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText label={inv.status} tone={toneForStatus(inv.status)} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        {inv.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => copyInviteUrl(inv)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                          >
                            {copiedInviteId === inv.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedInviteId === inv.id ? 'Copied' : 'Copy Portal URL'}
                          </button>
                        )}
                        {capabilities.canManageUsers && (
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirm({
                                title: 'Delete User Account Invitation?',
                                description: `${inv.email} (${inv.role}) will be removed from ${activeSociety.name} and can no longer claim access.`,
                                confirmLabel: 'Delete Account',
                                destructive: true,
                                onConfirm: () => {
                                  revokeInvitation(inv.id);
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tenant Isolation Security Callout */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300">
        <Lock className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#091628] dark:text-white">Strict Per-Society Tenant Isolation Active:</strong>{' '}
          Admins and Normal Users created here have access <strong>exclusively to {activeSociety.name}</strong> and must complete Username/Email + Password + 6-digit SMS OTP verification. Deleting a user immediately revokes their Cloud Firestore access.
        </div>
      </div>

      {/* 10 Roles Reference Grid */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="w-4 h-4 text-teal-600" />
          <h3 className="font-display text-sm font-bold text-[#091628] dark:text-white">
            Role-Based Access Control Matrix (10 Platform Roles)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ALL_ROLES.map((role) => (
            <div
              key={role}
              className="p-3.5 bg-[#F8F7F4] dark:bg-slate-800/60 border border-stone-200/80 dark:border-slate-700/80 rounded-lg"
            >
              <div className="text-xs font-bold text-[#091628] dark:text-white">{role}</div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{ROLE_DESCRIPTIONS[role]}</p>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          form.role === 'Society Admin'
            ? 'Create Society Admin Account'
            : 'Create Normal User Account'
        }
        subtitle="Assigns the user to a single housing complex with mandatory Password + 6-digit SMS OTP login"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          {isSuperAdmin && state.societies.length > 0 && (
            <div>
              <FieldLabel required>Target Housing Complex / Society</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.societyId || activeSociety.id}
                onChange={(e) => setForm({ ...form, societyId: e.target.value })}
              >
                {state.societies.map((soc) => (
                  <option key={soc.id} value={soc.id}>
                    {soc.name} ({soc.city})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Quick Account Type Selector */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setForm({ ...form, role: 'Society Admin', designation: 'Society Admin' })}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                form.role === 'Society Admin'
                  ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                  : 'border-stone-200 dark:border-slate-700 hover:bg-stone-50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="text-xs font-bold text-[#091628] dark:text-white">Society Admin</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Full control inside this society only
              </div>
            </button>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  role: form.role === 'Society Admin' ? 'Resident / Flat Owner' : form.role,
                  designation: form.designation === 'Society Admin' ? '' : form.designation,
                })
              }
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                form.role !== 'Society Admin'
                  ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                  : 'border-stone-200 dark:border-slate-700 hover:bg-stone-50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="text-xs font-bold text-[#091628] dark:text-white">Normal User</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Resident, Tenant, Guard, Staff, Vendor
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Full Name</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                placeholder="e.g., Priya Nair"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel required>Username (for Login)</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                placeholder="e.g., priya_admin"
                value={form.username}
                onChange={(e) =>
                  setForm({
                    ...form,
                    username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                  })
                }
              />
            </div>
            <div>
              <FieldLabel required>Email Address</FieldLabel>
              <input
                type="email"
                className={INPUT_CLS}
                required
                placeholder="name@society.in"
                value={form.email}
                onChange={(e) => {
                  const nextEmail = e.target.value;
                  const suggested =
                    !form.username && nextEmail.includes('@')
                      ? nextEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '')
                      : form.username;
                  setForm({ ...form, email: nextEmail, username: suggested });
                }}
              />
            </div>
            <div>
              <FieldLabel required>Mobile Number (Required for SMS OTP)</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                placeholder="+919876543210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel required>Assigned Society Role</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              >
                <optgroup label="Society Administration">
                  <option value="Society Admin">Society Admin</option>
                </optgroup>
                <optgroup label="Normal Users & Staff">
                  {NORMAL_USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <FieldLabel>Flat Number (if Resident / Tenant)</FieldLabel>
              <input
                className={INPUT_CLS}
                placeholder="e.g., A-202"
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Designation / Committee Title</FieldLabel>
              <input
                className={INPUT_CLS}
                placeholder="e.g., Hon. Secretary, Society Admin, Resident, Security Supervisor"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
              />
            </div>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-400 bg-[#F8F7F4] dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 rounded-lg p-3 leading-relaxed">
            <strong>Strict Society Scope:</strong>{' '}
            {form.role === 'Society Admin'
              ? 'Admins added here can manage users, residents, billing, and operations ONLY inside the selected society.'
              : 'Normal users added here can access ONLY the selected society according to their assigned role.'}{' '}
            They sign in at <span className="font-mono">https://housingpilot.ai.studio/</span> with Password + 6-digit SMS OTP and can never access <span className="font-mono">/superadmin</span> or other societies.
          </div>

          <div className="pt-4 border-t border-stone-200 dark:border-slate-800 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting}>
              {submitting
                ? 'Creating Account & Sending Portal URL...'
                : form.role === 'Society Admin'
                  ? 'Create Society Admin'
                  : 'Create Normal User'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
