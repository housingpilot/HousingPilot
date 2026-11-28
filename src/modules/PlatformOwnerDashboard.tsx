import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  CreditCard,
  Crown,
  PauseCircle,
  PlayCircle,
  PlugZap,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatINR, formatNumber } from '../lib/formatters';
import { calculateSocietySubscription } from '../lib/pricing';
import type { Society } from '../types/models';
import {
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusText,
  toneForStatus,
} from '../components/ui/Primitives';

interface PlatformOwnerDashboardProps {
  onEnterComplex: (societyId: string) => void;
}

export function PlatformOwnerDashboard({ onEnterComplex }: PlatformOwnerDashboardProps) {
  const {
    state,
    activeSociety,
    setActiveSection,
    switchSociety,
    updateSocietyStatus,
    deleteSociety,
    requestConfirm,
    notify,
  } = useSociety();

  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const portfolio = useMemo(() => {
    const rows = state.societies.map((soc) => {
      const cycle = soc.billingCycle ?? 'Yearly';
      const quote = calculateSocietySubscription({
        totalFlats: Math.max(1, soc.totalFlats || 1),
        planTier: soc.planTier,
        billingCycle: cycle,
      });
      const monthlyRevenue =
        soc.status === 'Suspended'
          ? 0
          : cycle === 'Yearly'
            ? quote.effectiveMonthlyOnYearlyInr
            : quote.monthlySubtotalInr;
      const annualRevenue =
        soc.status === 'Suspended'
          ? 0
          : cycle === 'Yearly'
            ? quote.yearlySubtotalInr
            : quote.yearlyRawInr;
      return { society: soc, quote, cycle, monthlyRevenue, annualRevenue };
    });

    const activeCount = rows.filter((r) => r.society.status === 'Active').length;
    const suspendedCount = rows.filter((r) => r.society.status === 'Suspended').length;
    const totalFlats = rows.reduce((sum, r) => sum + (r.society.totalFlats || 0), 0);
    const totalMrr = rows.reduce((sum, r) => sum + r.monthlyRevenue, 0);
    const totalArr = rows.reduce((sum, r) => sum + r.annualRevenue, 0);

    return { rows, activeCount, suspendedCount, totalFlats, totalMrr, totalArr };
  }, [state.societies]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return portfolio.rows;
    return portfolio.rows.filter(({ society }) =>
      [
        society.name,
        society.city,
        society.state,
        society.primaryAdminEmail,
        society.primaryAdminName,
        society.primaryAdminUsername,
        society.registrationNumber,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [portfolio.rows, search]);

  const copyPortalLink = async (soc: Society) => {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://housingpilot.ai.studio';
    const url = new URL('/', base);
    url.searchParams.set('society', soc.id);
    if (soc.primaryAdminEmail) url.searchParams.set('email', soc.primaryAdminEmail);
    if (soc.primaryAdminUsername) url.searchParams.set('username', soc.primaryAdminUsername);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedId(soc.id);
      notify('success', 'Complex Admin Login URL Copied', `Share with ${soc.name}'s Admin to sign in.`);
      window.setTimeout(() => setCopiedId(null), 2500);
    } catch {
      notify('info', 'Complex Login URL', url.toString());
    }
  };

  const handleOpenMembers = (soc: Society) => {
    switchSociety(soc.id);
    setActiveSection('users');
  };

  const handleDeleteComplex = (soc: Society) => {
    requestConfirm({
      title: `Delete ${soc.name}?`,
      description:
        'This permanently removes the housing complex record from your platform portfolio. To temporarily block login without losing data, use Suspend instead.',
      confirmLabel: 'Delete Complex',
      destructive: true,
      onConfirm: () => deleteSociety(soc.id),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Owner Control Center"
        subtitle="Website Owner (Super Admin) · Sell HousingPilot to client housing complexes, manage their Admin & User accounts, and control every workspace"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <SecondaryButton onClick={() => setActiveSection('plans-pricing')}>
              <CreditCard className="w-4 h-4" />
              Plans &amp; Pricing
            </SecondaryButton>
            <SecondaryButton onClick={() => setActiveSection('platform-integrations')}>
              <PlugZap className="w-4 h-4" />
              Integrations
            </SecondaryButton>
            <PrimaryButton onClick={() => setActiveSection('society')}>
              <Plus className="w-4 h-4" />
              Add / Sell Housing Complex
            </PrimaryButton>
          </div>
        }
      />

      {/* Owner Architecture Summary Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-[#091628] via-[#0E223D] to-[#0B1C31] text-white border border-white/10 p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-8 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#E2A93B]">
              <Crown className="w-4 h-4" />
              Master Website Owner Authority
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              You Own &amp; Control Every Housing Complex on HousingPilot
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              Onboard each client housing complex here and assign its Complex Admin. Each complex operates in an isolated workspace for its own <strong>Admins</strong> and <strong>Users</strong>—while you can enter any complex, manage its accounts, change plans, suspend/reactivate access, or control all platform integrations from this console.
            </p>
          </div>
          <div className="lg:col-span-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-white/8 border border-white/10 p-3">
              <div className="text-[11px] text-slate-300">Tier 1</div>
              <div className="text-xs font-bold text-[#E2A93B] mt-0.5">Super Admin</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Owns &amp; Controls All</div>
            </div>
            <div className="rounded-xl bg-white/8 border border-white/10 p-3">
              <div className="text-[11px] text-slate-300">Tier 2</div>
              <div className="text-xs font-bold text-teal-300 mt-0.5">Complex Admin</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Manages 1 Complex</div>
            </div>
            <div className="rounded-xl bg-white/8 border border-white/10 p-3">
              <div className="text-[11px] text-slate-300">Tier 3</div>
              <div className="text-xs font-bold text-white mt-0.5">Complex Users</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Residents &amp; Staff</div>
            </div>
          </div>
        </div>
      </section>

      {/* Owner SaaS KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Housing Complexes Sold</div>
          <div className="font-display text-2xl font-bold text-[#091628] dark:text-white mt-1 tabular-nums">
            {formatNumber(state.societies.length)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {portfolio.activeCount} active · {portfolio.suspendedCount} suspended
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Flats Billed</div>
          <div className="font-display text-2xl font-bold text-[#091628] dark:text-white mt-1 tabular-nums">
            {formatNumber(portfolio.totalFlats)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Across all client complexes
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Recurring Revenue</div>
          <div className="font-display text-2xl font-bold text-teal-700 dark:text-teal-400 mt-1 tabular-nums">
            {formatINR(portfolio.totalMrr)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Active client subscriptions
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Annual Contract Value</div>
          <div className="font-display text-2xl font-bold text-[#091628] dark:text-white mt-1 tabular-nums">
            {formatINR(portfolio.totalArr)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            50% below MyGate market rate
          </div>
        </div>
      </section>

      {/* Client Housing Complexes Master Directory */}
      <section className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200/90 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#091628] dark:text-white flex items-center gap-2">
              <Building2 className="w-4.5 h-4.5 text-teal-600" />
              Client Housing Complexes ({state.societies.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enter any housing complex to control its full operations, manage its Admin &amp; User accounts, or suspend/activate its subscription.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {state.societies.length > 0 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search complexes or admin..."
                  className="h-9 pl-8 pr-3 text-xs rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-600 w-52"
                />
              </div>
            )}
            <PrimaryButton onClick={() => setActiveSection('society')} className="!min-h-[36px] !px-3.5 text-xs">
              <Plus className="w-3.5 h-3.5" /> Add Complex
            </PrimaryButton>
          </div>
        </div>

        {state.societies.length === 0 ? (
          <div className="p-10 text-center max-w-lg mx-auto space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6 text-teal-700 dark:text-teal-400" />
            </div>
            <div className="space-y-1">
              <h4 className="font-display text-lg font-bold text-[#091628] dark:text-white">
                Ready to Onboard Your First Client Housing Complex
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Click <strong>Add / Sell Housing Complex</strong> to register a housing complex, set its flat-based subscription plan, and automatically issue login credentials &amp; portal access for its Complex Admin.
              </p>
            </div>
            <div className="pt-1 flex flex-wrap justify-center gap-2.5">
              <PrimaryButton onClick={() => setActiveSection('society')}>
                <Plus className="w-4 h-4" /> Add First Housing Complex
              </PrimaryButton>
              <SecondaryButton onClick={() => setActiveSection('platform-integrations')}>
                <PlugZap className="w-4 h-4" /> Configure SMS, Email &amp; Razorpay
              </SecondaryButton>
            </div>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No housing complexes match &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-stone-50 dark:bg-slate-800/70 border-b border-stone-200/90 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-3 px-4">Housing Complex</th>
                  <th className="py-3 px-4">Complex Admin Account</th>
                  <th className="py-3 px-4 text-right">Flats</th>
                  <th className="py-3 px-4">SaaS Plan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Owner Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {filteredRows.map(({ society, quote, cycle }) => {
                  const isSuspended = society.status === 'Suspended';
                  const isSelected = society.id === activeSociety.id;
                  return (
                    <tr key={society.id} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#091628] dark:text-white">{society.name}</span>
                          {isSelected && (
                            <span className="text-[10px] font-semibold text-teal-700 dark:text-teal-400">
                              • Selected
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {society.city}, {society.state}
                          {society.registrationNumber ? ` · ${society.registrationNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {society.primaryAdminName || society.contactPerson || 'Complex Admin'}
                        </div>
                        <div className="font-mono text-slate-600 dark:text-slate-300">
                          {society.primaryAdminEmail || society.contactEmail || 'Not assigned'}
                        </div>
                        {society.primaryAdminPhone && (
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            OTP: {society.primaryAdminPhone}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                        {formatNumber(society.totalFlats)}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-semibold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                          {formatINR(quote.payableNowSubtotalInr)}/{cycle === 'Yearly' ? 'yr' : 'mo'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {society.planTier} · ₹{quote.housingPilotPerFlatMonthlyInr}/flat
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText label={society.status} tone={toneForStatus(society.status)} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onEnterComplex(society.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#091628] dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                            title="Open this society's dedicated dashboard"
                          >
                            Open Dashboard <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenMembers(society)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="Create or delete Admin & Normal User accounts in this society"
                          >
                            <Users className="w-3.5 h-3.5" /> Admins &amp; Users
                          </button>
                          <button
                            type="button"
                            onClick={() => copyPortalLink(society)}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                            title="Copy Admin & User sign-in link for this complex"
                          >
                            {copiedId === society.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedId === society.id ? 'Copied' : 'URL'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSocietyStatus(society.id, isSuspended ? 'Active' : 'Suspended')}
                            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                              isSuspended
                                ? 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                            }`}
                            title={isSuspended ? 'Reactivate housing complex' : 'Suspend housing complex'}
                          >
                            {isSuspended ? (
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
                            onClick={() => handleDeleteComplex(society)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Delete housing complex"
                            aria-label={`Delete ${society.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Security & Multi-Tenant Guarantee Footer */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4.5 h-4.5 text-teal-600 shrink-0" />
          <span>
            Every housing complex is strictly isolated in Cloud Firestore: Complex Admins &amp; Users only see their own complex and can never add new complexes or view other clients.
          </span>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('society')}
          className="font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
        >
          Open Full Complex Portfolio →
        </button>
      </div>
    </div>
  );
}
