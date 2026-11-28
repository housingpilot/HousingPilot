import React, { useState } from 'react';
import {
  AlertOctagon,
  BarChart3,
  Bot,
  Boxes,
  Briefcase,
  Building,
  Building2,
  CalendarCheck,
  Car,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  ExternalLink,
  FileCheck2,
  FileText,
  Home,
  Landmark,
  Lock,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessagesSquare,
  MessageSquareWarning,
  Moon,
  Package,
  PlugZap,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  UserCheck,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import appIconImg from '../../assets/images/housingpilot_app_icon_1795776232958.jpg';
import { useSociety } from '../../context/SocietyContext';
import { useTheme } from '../../hooks/useTheme';
import { getVisibleNavItems, NAV_GROUPS } from '../../lib/rbac';
import { NavSectionId } from '../../types/models';
import { OfflineIndicator, PWAInstallButton } from '../pwa/PWAInstallButton';
import { ConfirmDialog, Modal, PrimaryButton, SecondaryButton, SkeletonTable, ToastContainer } from '../ui/Primitives';

const NAV_ICONS: Record<NavSectionId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  society: Building2,
  'blocks-flats': Building,
  residents: Users,
  complaints: MessageSquareWarning,
  vendors: Briefcase,
  assets: Boxes,
  amc: FileCheck2,
  'preventive-maintenance': Wrench,
  security: ShieldCheck,
  visitors: UserCheck,
  'daily-help': Users,
  'deliveries-passes': Package,
  'vehicles-parking': Car,
  billing: Receipt,
  financials: Landmark,
  facilities: CalendarCheck,
  announcements: Megaphone,
  'community-hub': MessagesSquare,
  meetings: FileText,
  'ai-assistant': Bot,
  reports: BarChart3,
  users: UserCog,
  'plans-pricing': CreditCard,
  'platform-integrations': PlugZap,
  'mobile-app': Smartphone,
  settings: Settings,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    hasSocieties,
    isSuperAdmin,
    activeSociety,
    activeUser,
    capabilities,
    activeSection,
    setActiveSection,
    superAdminDashboardView,
    openPlatformOwnerDashboard,
    openSocietyDashboard,
    switchSociety,
    logout,
    isSwitchingContext,
    toasts,
    dismissToast,
    confirmDialog,
    closeConfirm,
    scopedComplaints,
    scopedSosAlerts,
    myPendingInvites,
    acceptPendingInvite,
    inviteLinkContext,
    lastInviteDispatch,
    clearLastInviteDispatch,
  } = useSociety();

  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [claimingInviteId, setClaimingInviteId] = useState<string | null>(null);
  const [copiedPortalUrl, setCopiedPortalUrl] = useState(false);

  const visibleNav = getVisibleNavItems(activeUser.role);
  const activeNavMeta = visibleNav.find((n) => n.id === activeSection);
  const openComplaintsCount = scopedComplaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Closed'
  ).length;
  const activeSosCount = scopedSosAlerts.filter((a) => a.status === 'Active').length;

  const handleNavClick = (id: NavSectionId) => {
    if (isSuperAdmin && id === 'dashboard') {
      openPlatformOwnerDashboard();
    } else {
      setActiveSection(id);
    }
    setMobileMenuOpen(false);
  };

  const handleOpenSocietyDashboard = (societyId: string) => {
    openSocietyDashboard(societyId);
    setMobileMenuOpen(false);
  };

  const mobileTabs: Array<{
    id: NavSectionId;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Home', Icon: Home },
    { id: 'visitors', label: 'Gate', Icon: UserCheck },
    { id: 'daily-help', label: 'Help', Icon: Users },
    { id: 'billing', label: 'Pay', Icon: Receipt },
    { id: 'community-hub', label: 'Hub', Icon: MessagesSquare, badge: activeSosCount },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#091628] via-[#0D213A] to-[#081526] text-slate-100 border-r border-white/8">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <img
            src={appIconImg}
            alt="HousingPilot emblem"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
          />
          <div className="min-w-0">
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap block leading-none">
              HousingPilot
            </span>
            <span
              className={`text-[10px] font-semibold tracking-wide block mt-0.5 ${
                isSuperAdmin ? 'text-[#E2A93B]' : 'text-teal-300/95'
              }`}
            >
              {isSuperAdmin
                ? 'Super Admin Panel'
                : activeUser.role === 'Society Admin'
                  ? 'Society Admin Panel'
                  : `${activeUser.role} Portal`}
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Navigation Groups */}
      <nav className="flex-1 overflow-y-auto sidebar-scroll py-4 px-3 space-y-5" aria-label="Primary navigation">
        {isSuperAdmin && (
          <div>
            <div className="px-2.5 mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-[#E2A93B] tracking-wide">
                Society Dashboards ({state.societies.length})
              </p>
              <button
                type="button"
                onClick={() => handleNavClick('society')}
                className="text-[10px] font-semibold text-teal-300 hover:text-teal-200 cursor-pointer"
                title="Add a new housing complex"
              >
                + Add
              </button>
            </div>
            <ul className="space-y-0.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    openPlatformOwnerDashboard();
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer text-left ${
                    activeSection === 'dashboard' && superAdminDashboardView === 'owner'
                      ? 'bg-[#C88A1E] text-white shadow-xs'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <LayoutDashboard className="w-4 h-4 shrink-0" />
                    <span className="truncate">All Societies Overview</span>
                  </span>
                </button>
              </li>
              {state.societies.map((soc) => {
                const isThisSocDash =
                  activeSection === 'dashboard' &&
                  superAdminDashboardView === 'society' &&
                  activeSociety.id === soc.id;
                const isSelectedContext = activeSociety.id === soc.id;
                return (
                  <li key={soc.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenSocietyDashboard(soc.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer text-left ${
                        isThisSocDash
                          ? 'bg-teal-600/95 text-white shadow-xs'
                          : isSelectedContext
                            ? 'bg-white/10 text-teal-200 hover:bg-white/15'
                            : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                      title={`Open dedicated dashboard for ${soc.name}`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            soc.status === 'Suspended'
                              ? 'bg-rose-400'
                              : isThisSocDash
                                ? 'bg-white'
                                : 'bg-teal-400'
                          }`}
                        />
                        <span className="truncate">{soc.name}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0 truncate max-w-[54px]">
                        {soc.city}
                      </span>
                    </button>
                  </li>
                );
              })}
              {state.societies.length === 0 && (
                <li className="px-2.5 py-1.5 text-[11px] text-slate-400">
                  No societies added yet.
                </li>
              )}
            </ul>
          </div>
        )}

        {NAV_GROUPS.map((group) => {
          const items = visibleNav
            .filter((n) => n.group === group)
            .filter((n) => !(isSuperAdmin && n.id === 'dashboard'));
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <p className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-400 tracking-wide">
                {group}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = NAV_ICONS[item.id];
                  const isActive = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer text-left ${
                          isActive
                            ? 'bg-teal-600/95 text-white shadow-xs'
                            : 'text-slate-300 hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.id === 'complaints' && openComplaintsCount > 0 && (
                          <span
                            className={`text-[11px] font-mono tabular-nums shrink-0 ${
                              isActive ? 'text-teal-50' : 'text-teal-400'
                            }`}
                          >
                            {openComplaintsCount}
                          </span>
                        )}
                        {item.id === 'community-hub' && activeSosCount > 0 && (
                          <span className="text-[11px] font-mono font-bold tabular-nums shrink-0 text-orange-400">
                            SOS {activeSosCount}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Authenticated Firebase Account Footer */}
      <div className="p-3.5 border-t border-white/10 bg-[#061121] shrink-0 space-y-2">
        <div>
          <div className="text-xs font-semibold text-white truncate">{activeUser.name}</div>
          <div className="text-[11px] text-slate-400 truncate mt-0.5">
            {activeUser.role}
            {activeUser.flatNumber ? ` · Flat ${activeUser.flatNumber}` : ''}
          </div>
          <div className="text-[10px] text-teal-400/90 mt-1 truncate font-mono">
            {activeUser.email}
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-white/8 hover:bg-white/14 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  const showBlankOnboarding =
    !hasSocieties &&
    !(isSuperAdmin && activeSection === 'dashboard') &&
    activeSection !== 'platform-integrations' &&
    activeSection !== 'plans-pricing' &&
    activeSection !== 'society' &&
    activeSection !== 'mobile-app' &&
    activeSection !== 'settings';

  const isSuspendedForTenant =
    !isSuperAdmin && hasSocieties && activeSociety.status === 'Suspended';

  return (
    <div className="min-h-screen flex bg-[#F8F7F4] dark:bg-[#070D19] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/65"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Single-Row Top Header Bar */}
        <header className="h-14 lg:h-16 bg-white/95 dark:bg-[#091222]/95 backdrop-blur-sm border-b border-stone-200/90 dark:border-slate-800 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2.5 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#091628] dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 truncate max-w-[210px]">
                {isSuperAdmin && activeSection === 'dashboard' && superAdminDashboardView === 'owner'
                  ? 'HousingPilot Super Admin'
                  : hasSocieties
                    ? activeSociety.name
                    : 'HousingPilot Workspace'}
              </span>
              <ChevronRight className="hidden sm:inline w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-semibold text-[#091628] dark:text-white truncate">
                {isSuperAdmin && activeSection === 'dashboard'
                  ? superAdminDashboardView === 'owner'
                    ? 'All Societies Overview'
                    : 'Society Dashboard'
                  : activeNavMeta?.label ?? 'Dashboard'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeSosCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveSection('community-hub')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                title="View active emergency SOS alerts"
              >
                <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums">SOS ({activeSosCount})</span>
              </button>
            )}

            {hasSocieties ? (
              capabilities.canSwitchSocieties || state.societies.length > 1 ? (
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor="society-switcher">
                    Switch Housing Complex Dashboard
                  </label>
                  <select
                    id="society-switcher"
                    value={
                      isSuperAdmin && activeSection === 'dashboard' && superAdminDashboardView === 'owner'
                        ? '__OWNER__'
                        : activeSociety.id
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__OWNER__') {
                        openPlatformOwnerDashboard();
                      } else if (isSuperAdmin && activeSection === 'dashboard') {
                        openSocietyDashboard(val);
                      } else {
                        switchSociety(val);
                      }
                    }}
                    className="h-9 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-stone-50 dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg hover:border-stone-300 dark:hover:border-slate-600 focus:outline-none focus:border-teal-600 max-w-[175px] sm:max-w-[245px] truncate cursor-pointer"
                  >
                    {isSuperAdmin && (
                      <option value="__OWNER__">All Societies Overview (Platform)</option>
                    )}
                    {state.societies.map((soc) => (
                      <option key={soc.id} value={soc.id}>
                        {soc.name} ({soc.city}){soc.status === 'Suspended' ? ' · Suspended' : ''}
                      </option>
                    ))}
                  </select>
                  {isSuperAdmin && (
                    <PrimaryButton
                      onClick={() => setActiveSection('society')}
                      className="!px-2.5 !py-1.5 !min-h-[36px] text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">Add Complex</span>
                    </PrimaryButton>
                  )}
                </div>
              ) : (
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 dark:text-teal-300">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  Isolated Society
                </span>
              )
            ) : (
              isSuperAdmin && (
                <PrimaryButton onClick={() => setActiveSection('society')} className="!px-3 !py-1.5 !min-h-[36px] text-xs">
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Add Housing Complex</span>
                  <span className="sm:hidden">Add</span>
                </PrimaryButton>
              )
            )}

            <div className="hidden md:block">
              <PWAInstallButton variant="compact" />
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {isSuperAdmin && activeSection !== 'platform-integrations' && (
              <SecondaryButton
                onClick={() => setActiveSection('platform-integrations')}
                className="hidden xl:inline-flex !min-h-[36px] !px-3 !py-1.5 text-xs"
              >
                <PlugZap className="w-3.5 h-3.5" /> Integrations
              </SecondaryButton>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-20 lg:pb-7 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Notice when Super Admin opens a Society Admin invitation URL while signed in */}
          {isSuperAdmin && inviteLinkContext?.inviteId && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200">
              <span>
                You opened a dedicated <strong>Society Admin Portal</strong> invite link ({inviteLinkContext.email || inviteLinkContext.inviteId}) while signed in as <strong>Platform Super Admin</strong>. Sign out to test the invited Society Admin&apos;s Username/Password + OTP login flow.
              </span>
              <SecondaryButton onClick={logout} className="!min-h-[34px] !px-3 text-xs shrink-0">
                <LogOut className="w-3.5 h-3.5" /> Sign Out to Test Invite
              </SecondaryButton>
            </div>
          )}

          {/* Pending Society Invitations Claim Banner (Zero-Leakage Handover) */}
          {myPendingInvites.length > 0 && (
            <div className="bg-gradient-to-r from-[#091628] to-[#0F2744] text-white border border-teal-500/30 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E2A93B]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                You Have {myPendingInvites.length === 1 ? 'a Society Invitation' : `${myPendingInvites.length} Society Invitations`} Waiting
              </div>
              <div className="space-y-2.5">
                {myPendingInvites.map((invite) => (
                  <div
                    key={invite.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/8 border border-white/12 rounded-xl px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base text-white truncate">
                        {invite.societyName}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        Assigned Role: <strong className="text-teal-300">{invite.role}</strong>
                        {invite.flatNumber ? ` · Flat ${invite.flatNumber}` : ''} · Strictly isolated society workspace
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={claimingInviteId === invite.id}
                      onClick={async () => {
                        setClaimingInviteId(invite.id);
                        await acceptPendingInvite(invite);
                        setClaimingInviteId(null);
                      }}
                      className="px-4 py-2 min-h-[40px] rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors shrink-0"
                    >
                      {claimingInviteId === invite.id ? 'Joining Society...' : 'Accept & Enter Society'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isSwitchingContext ? (
            <SkeletonTable rows={8} />
          ) : isSuspendedForTenant ? (
            <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 rounded-2xl p-8 max-w-xl mx-auto mt-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <h1 className="font-display text-xl font-bold text-[#091628] dark:text-white">
                {activeSociety.name} Access Suspended
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                This housing complex&apos;s workspace has been temporarily suspended by the HousingPilot Platform Super Admin (website owner). Please contact your HousingPilot administrator to reactivate your subscription.
              </p>
              <div className="pt-2">
                <SecondaryButton onClick={logout}>
                  <LogOut className="w-4 h-4" /> Sign Out
                </SecondaryButton>
              </div>
            </div>
          ) : showBlankOnboarding ? (
            <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-2xl p-8 max-w-2xl mx-auto mt-6 text-center space-y-5">
              <img
                src={appIconImg}
                alt="HousingPilot"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl mx-auto object-cover border border-stone-200 dark:border-slate-700"
              />
              <div className="space-y-1.5">
                <h1 className="font-display text-xl font-bold text-[#091628] dark:text-white">
                  {isSuperAdmin ? 'Select or Add a Housing Complex First' : 'Awaiting Your Housing Complex Invitation'}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isSuperAdmin
                    ? 'Add your first client housing complex to manage its flats, residents, maintenance billing, security, and Admin/User accounts.'
                    : 'Your account is authenticated. To keep every housing complex private, you will enter your complex workspace automatically once the Super Admin or your Complex Admin invites your email address.'}
                </p>
              </div>
              {isSuperAdmin && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <PrimaryButton onClick={() => setActiveSection('society')}>
                    <Plus className="w-4 h-4" /> Add First Housing Complex
                  </PrimaryButton>
                  <SecondaryButton onClick={() => setActiveSection('plans-pricing')}>
                    <CreditCard className="w-4 h-4" /> Plans &amp; Pricing (50% Off)
                  </SecondaryButton>
                  <SecondaryButton onClick={() => setActiveSection('platform-integrations')}>
                    <PlugZap className="w-4 h-4" /> Platform Integrations
                  </SecondaryButton>
                </div>
              )}
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile App Thumb-Zone Bottom Tab Bar (< 1024px) */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
          {mobileTabs.map(({ id, label, Icon, badge }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#0A192F] dark:hover:text-white'
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {badge !== undefined && badge > 0 && (
                    <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                      {badge}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <ConfirmDialog dialog={confirmDialog} onClose={closeConfirm} />

      {/* Society Admin Invitation & Dedicated Portal URL Handover Modal */}
      {lastInviteDispatch && (
        <Modal
          open={Boolean(lastInviteDispatch)}
          onClose={() => {
            setCopiedPortalUrl(false);
            clearLastInviteDispatch();
          }}
          title={`${lastInviteDispatch.role} Portal Invitation Ready`}
          subtitle={`Dedicated Society Admin Portal link strictly scoped to ${lastInviteDispatch.societyName}`}
          maxWidth="max-w-xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8F7F4] dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 rounded-xl p-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Society Workspace</div>
                <div className="font-semibold text-[#091628] dark:text-white mt-0.5">
                  {lastInviteDispatch.societyName}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Assigned Role</div>
                <div className="font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                  {lastInviteDispatch.role} (No Super Admin access)
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Username &amp; Email</div>
                <div className="font-mono text-[#091628] dark:text-white mt-0.5 break-all">
                  @{lastInviteDispatch.username} · {lastInviteDispatch.recipientEmail}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Mobile (Required for OTP)</div>
                <div className="font-mono text-[#091628] dark:text-white mt-0.5">
                  {lastInviteDispatch.recipientPhone || 'Not provided'}
                </div>
              </div>
            </div>

            {/* Honest Email & SMS Dispatch Status */}
            <div className="space-y-2 text-xs">
              <div
                className={`rounded-lg p-3 border ${
                  lastInviteDispatch.emailStatus === 'sent'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                    : lastInviteDispatch.emailStatus === 'not_configured'
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-950 dark:text-amber-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200'
                }`}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  Email Delivery: {lastInviteDispatch.emailStatus === 'sent' ? 'Sent' : lastInviteDispatch.emailStatus === 'not_configured' ? 'Server Email Provider Not Configured Yet' : 'Delivery Failed'}
                </div>
                <p className="mt-1 leading-relaxed">{lastInviteDispatch.emailMessage}</p>
              </div>
              {lastInviteDispatch.smsStatus === 'sent' && (
                <div className="rounded-lg p-2.5 border bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200">
                  <strong>SMS Delivered:</strong> {lastInviteDispatch.smsMessage}
                </div>
              )}
            </div>

            {/* Direct Society Admin Portal URL */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Dedicated Admin &amp; User Portal URL (Redirects strictly to / — never /superadmin)
              </label>
              <div className="font-mono text-[11px] bg-stone-50 dark:bg-slate-950 border border-stone-200 dark:border-slate-700 rounded-lg p-3 break-all text-slate-800 dark:text-slate-200">
                {lastInviteDispatch.inviteUrl}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-stone-200 dark:border-slate-800">
              <SecondaryButton
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(lastInviteDispatch.inviteUrl);
                    setCopiedPortalUrl(true);
                    window.setTimeout(() => setCopiedPortalUrl(false), 2500);
                  } catch {
                    // Clipboard API unavailable
                  }
                }}
              >
                {copiedPortalUrl ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copiedPortalUrl ? 'Portal URL Copied' : 'Copy Portal URL'}
              </SecondaryButton>
              {/^https?:\/\//i.test(lastInviteDispatch.inviteUrl) && (
                <a
                  href={`mailto:${encodeURIComponent(lastInviteDispatch.recipientEmail)}?subject=${encodeURIComponent(
                    `HousingPilot ${lastInviteDispatch.role} Portal for ${lastInviteDispatch.societyName}`
                  )}&body=${encodeURIComponent(
                    `Hello,\n\nYou have been registered as ${lastInviteDispatch.role} for ${lastInviteDispatch.societyName}.\n\nOpen your dedicated Society Admin Portal:\n${lastInviteDispatch.inviteUrl}\n\nUsername: ${lastInviteDispatch.username}\nEmail: ${lastInviteDispatch.recipientEmail}\nRegistered Mobile (for OTP): ${lastInviteDispatch.recipientPhone || 'Verify on login'}\n\nSet your password and complete 6-digit OTP verification to manage your society.`
                  )}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#091628] hover:bg-[#132f56] text-white text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Send via Email App
                </a>
              )}
              <PrimaryButton
                onClick={() => {
                  setCopiedPortalUrl(false);
                  clearLastInviteDispatch();
                }}
              >
                Done
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
