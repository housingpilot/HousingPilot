import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowUpRight,
  Car,
  CreditCard,
  Crown,
  Package,
  Plus,
  RefreshCw,
  Smartphone,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import courtyardHeroImg from '../assets/images/luxury_society_courtyard_1795778096513.jpg';
import { useSociety } from '../context/SocietyContext';
import { daysUntil, formatDate, formatINR, formatNumber, isOverdue } from '../lib/formatters';
import { PageHeader, PrimaryButton, SecondaryButton, StatusText, toneForStatus } from '../components/ui/Primitives';
import { PlatformOwnerDashboard } from './PlatformOwnerDashboard';

const COMPLAINT_COLORS: Record<string, string> = {
  New: '#0D9488',
  Assigned: '#0A192F',
  'In Progress': '#D97706',
  'On Hold': '#64748B',
  Resolved: '#059669',
  Closed: '#94A3B8',
};

export function DashboardModule() {
  const {
    state,
    hasSocieties,
    isSuperAdmin,
    activeSociety,
    activeUser,
    setActiveSection,
    superAdminDashboardView,
    openPlatformOwnerDashboard,
    openSocietyDashboard,
    scopedBlocks,
    scopedFlats,
    scopedResidents,
    scopedComplaints,
    scopedWorkOrders,
    scopedVendors,
    scopedAssets,
    scopedAmcs,
    scopedPMs,
    scopedInvoices,
    scopedTransactions,
    scopedActivities,
    scopedDailyHelp,
    scopedParcelsAndPasses,
    scopedSosAlerts,
    scopedInvitations,
    notify,
  } = useSociety();

  const activeSosCount = useMemo(
    () => scopedSosAlerts.filter((a) => a.status === 'Active').length,
    [scopedSosAlerts]
  );

  const dailyHelpInsideCount = useMemo(
    () => scopedDailyHelp.filter((d) => d.insideStatus === 'Inside').length,
    [scopedDailyHelp]
  );

  const pendingParcelsCount = useMemo(
    () =>
      scopedParcelsAndPasses.filter(
        (p) => p.status === 'At Gate' || p.status === 'Pre-Approved' || p.status === 'Pending Parent Approval'
      ).length,
    [scopedParcelsAndPasses]
  );

  const kpis = useMemo(() => {
    const occupiedFlats = scopedFlats.filter((f) => f.occupancyStatus !== 'Vacant').length;
    const vacantFlats = scopedFlats.length - occupiedFlats;
    const openComplaints = scopedComplaints.filter(
      (c) => c.status !== 'Resolved' && c.status !== 'Closed'
    ).length;
    const overdueComplaints = scopedComplaints.filter((c) => isOverdue(c.dueDate, c.status)).length;
    const pendingWorkOrders = scopedWorkOrders.filter(
      (w) => w.status === 'Pending' || w.status === 'In Progress'
    ).length;
    const activeVendors = scopedVendors.filter((v) => v.status !== 'Inactive').length;
    const assetsUnderMaint = scopedAssets.filter(
      (a) => a.status === 'Under Maintenance' || a.status === 'Out of Service'
    ).length;
    const outstandingDues = scopedInvoices.reduce(
      (sum, inv) => sum + Math.max(0, inv.totalAmount - inv.amountPaid),
      0
    );

    return [
      { label: 'Total Blocks', value: formatNumber(scopedBlocks.length), sub: `${activeSociety.city} Campus`, nav: 'blocks-flats' as const },
      { label: 'Total Flats', value: formatNumber(scopedFlats.length), sub: `${Math.round((occupiedFlats / Math.max(1, scopedFlats.length)) * 100)}% occupancy`, nav: 'blocks-flats' as const },
      { label: 'Occupied Flats', value: formatNumber(occupiedFlats), sub: `${scopedFlats.filter((f) => f.occupancyStatus === 'Tenant Occupied').length} tenant-occupied`, nav: 'blocks-flats' as const },
      { label: 'Vacant Flats', value: formatNumber(vacantFlats), sub: 'Ready for handover', nav: 'blocks-flats' as const },
      { label: 'Total Residents', value: formatNumber(scopedResidents.length), sub: `${scopedResidents.reduce((s, r) => s + r.familyMembers, 0)} family members`, nav: 'residents' as const },
      { label: 'Open Complaints', value: formatNumber(openComplaints), sub: overdueComplaints > 0 ? `${overdueComplaints} overdue SLA` : 'All within SLA', nav: 'complaints' as const, alert: overdueComplaints > 0 },
      { label: 'Pending Work Orders', value: formatNumber(pendingWorkOrders), sub: `${scopedWorkOrders.length} total orders`, nav: 'vendors' as const },
      { label: 'Active Vendors', value: formatNumber(activeVendors), sub: `${scopedVendors.length} registered`, nav: 'vendors' as const },
      { label: 'Assets Under Maintenance', value: formatNumber(assetsUnderMaint), sub: `${scopedAssets.length} total assets`, nav: 'assets' as const, alert: assetsUnderMaint > 0 },
      { label: 'Outstanding Dues', value: formatINR(outstandingDues), sub: `${scopedInvoices.filter((i) => i.status === 'Overdue').length} overdue invoices`, nav: 'billing' as const, alert: outstandingDues > 0 },
    ];
  }, [
    activeSociety.city,
    scopedBlocks,
    scopedFlats,
    scopedResidents,
    scopedComplaints,
    scopedWorkOrders,
    scopedVendors,
    scopedAssets,
    scopedInvoices,
  ]);

  const complaintDistData = useMemo(() => {
    const statuses = ['New', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed'];
    return statuses
      .map((s) => ({
        name: s,
        value: scopedComplaints.filter((c) => c.status === s).length,
      }))
      .filter((d) => d.value > 0);
  }, [scopedComplaints]);

  const vendorCompletionData = useMemo(() => {
    return scopedVendors.slice(0, 6).map((v) => ({
      name: v.name.split(' ').slice(0, 2).join(' '),
      rate: Math.round((v.tasksCompleted / Math.max(1, v.tasksTotal)) * 100),
      completed: v.tasksCompleted,
      total: v.tasksTotal,
    }));
  }, [scopedVendors]);

  const assetStatusSummary = useMemo(() => {
    return [
      { status: 'Operational', count: scopedAssets.filter((a) => a.status === 'Operational').length, color: 'bg-emerald-600' },
      { status: 'Under Maintenance', count: scopedAssets.filter((a) => a.status === 'Under Maintenance').length, color: 'bg-red-600' },
      { status: 'Needs Inspection', count: scopedAssets.filter((a) => a.status === 'Needs Inspection').length, color: 'bg-amber-500' },
      { status: 'Out of Service', count: scopedAssets.filter((a) => a.status === 'Out of Service').length, color: 'bg-slate-600' },
    ];
  }, [scopedAssets]);

  const upcomingAmcs = useMemo(() => {
    return [...scopedAmcs]
      .sort((a, b) => a.endDate.localeCompare(b.endDate))
      .slice(0, 5);
  }, [scopedAmcs]);

  const upcomingPMs = useMemo(() => {
    return [...scopedPMs]
      .filter((p) => p.status !== 'Completed')
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
      .slice(0, 5);
  }, [scopedPMs]);

  // Real Firestore cashflow aggregation from scopedTransactions (zero synthetic fallback data)
  const cashflowSeries = useMemo(() => {
    const bucket = new Map<string, { month: string; sortKey: string; Collection: number; Expenditure: number }>();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (const tx of scopedTransactions) {
      const parsed = new Date(tx.date);
      if (Number.isNaN(parsed.getTime())) continue;
      const sortKey = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
      const label = `${monthNames[parsed.getMonth()]} ${String(parsed.getFullYear()).slice(-2)}`;
      const entry = bucket.get(sortKey) ?? { month: label, sortKey, Collection: 0, Expenditure: 0 };
      if (tx.type === 'Income') {
        entry.Collection += tx.amount;
      } else {
        entry.Expenditure += tx.amount;
      }
      bucket.set(sortKey, entry);
    }

    return Array.from(bucket.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-6);
  }, [scopedTransactions]);

  if (isSuperAdmin && (superAdminDashboardView === 'owner' || !hasSocieties)) {
    return (
      <PlatformOwnerDashboard
        onEnterComplex={(societyId) => {
          openSocietyDashboard(societyId);
        }}
      />
    );
  }

  const pendingInvitesCount = scopedInvitations.filter((i) => i.status === 'Pending').length;

  return (
    <div className="space-y-6">
      {isSuperAdmin && hasSocieties && (
        <div className="bg-[#091628] text-white border border-teal-500/30 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Crown className="w-4 h-4 text-[#E2A93B] shrink-0" />
              <span>
                <strong>Super Admin Society Dashboard:</strong>{' '}
                <strong className="text-teal-300">{activeSociety.name}</strong> ({activeSociety.city} · {activeSociety.status})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('users')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-semibold text-white cursor-pointer"
              >
                <UserCog className="w-3.5 h-3.5" />
                Manage Admins &amp; Users ({state.users.length}
                {pendingInvitesCount > 0 ? ` + ${pendingInvitesCount} pending` : ''})
              </button>
              <button
                type="button"
                onClick={openPlatformOwnerDashboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> All Societies Overview
              </button>
            </div>
          </div>

          {state.societies.length > 1 && (
            <div className="pt-2.5 border-t border-white/10 flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0 mr-1">
                Switch Society Dashboard:
              </span>
              {state.societies.map((soc) => {
                const isCurrent = soc.id === activeSociety.id;
                return (
                  <button
                    key={soc.id}
                    type="button"
                    onClick={() => openSocietyDashboard(soc.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      isCurrent
                        ? 'bg-teal-600 text-white'
                        : 'bg-white/8 text-slate-200 hover:bg-white/16'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        soc.status === 'Suspended' ? 'bg-rose-400' : 'bg-emerald-300'
                      }`}
                    />
                    {soc.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <PageHeader
        title={`${activeSociety.name} — Dashboard`}
        subtitle={`${activeSociety.city}, ${activeSociety.state} · Isolated Society Workspace · Signed in as ${activeUser.name} (${activeUser.role})`}
        actions={
          <>
            {isSuperAdmin && (
              <SecondaryButton onClick={() => setActiveSection('users')}>
                <UserCog className="w-4 h-4" />
                Create / Delete Users
              </SecondaryButton>
            )}
            <SecondaryButton onClick={() => notify('info', 'Dashboard refreshed', 'Live Firestore snapshots are synced for this society.')}>
              <RefreshCw className="w-4 h-4" />
              Refresh
            </SecondaryButton>
            <PrimaryButton onClick={() => setActiveSection('complaints')}>
              <Plus className="w-4 h-4" />
              Log Complaint
            </PrimaryButton>
          </>
        }
      />

      {/* Architectural Gated Community Banner & Smart Gate Launchpad */}
      <section className="relative rounded-2xl overflow-hidden border border-stone-200/90 dark:border-slate-800 bg-[#091628] text-white shadow-sm">
        <img
          src={courtyardHeroImg}
          alt={`${activeSociety.name} gated community overview`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#091628]/95 via-[#0D213A]/80 to-[#091628]/55" />

        <div className="relative z-10 p-5 sm:p-6 lg:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#E2A93B]">
              Smart Gate &amp; Community Command · Isolated Tenant
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {activeSociety.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              Live gate pulse: <strong className="font-mono text-white">{dailyHelpInsideCount}</strong> domestic staff inside ·{' '}
              <strong className="font-mono text-white">{pendingParcelsCount}</strong> parcels/passes active ·{' '}
              <strong className={`font-mono ${activeSosCount > 0 ? 'text-orange-400' : 'text-teal-300'}`}>
                {activeSosCount}
              </strong>{' '}
              active SOS alerts.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveSection('visitors')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              Pre-Approve Visitor
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('deliveries-passes')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Package className="w-4 h-4 shrink-0 text-teal-300" />
              Leave at Gate
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('daily-help')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 shrink-0 text-teal-300" />
              Daily Help
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('vehicles-parking')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Car className="w-4 h-4 shrink-0 text-teal-300" />
              Vehicles &amp; Parking
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('community-hub')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <AlertOctagon className="w-4 h-4 shrink-0" />
              Emergency SOS
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('plans-pricing')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#C88A1E]/25 hover:bg-[#C88A1E]/40 border border-[#E2A93B]/40 text-amber-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4 shrink-0 text-[#E2A93B]" />
              Plans (50% Off)
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('mobile-app')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Smartphone className="w-4 h-4 shrink-0 text-teal-300" />
              Mobile App
            </button>
          </div>
        </div>
      </section>

      {/* 10 Executive KPI Cards in a Clean 5x2 Grid */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => setActiveSection(kpi.nav)}
            className="text-left bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 hover:border-teal-600/60 dark:hover:border-teal-500/60 hover:shadow-xs rounded-xl p-4 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{kpi.label}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors shrink-0" />
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-[#091628] dark:text-white tabular-nums font-display">
              {kpi.value}
            </div>
            <div className={`mt-1 text-xs truncate ${kpi.alert ? 'text-amber-700 dark:text-amber-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
              {kpi.sub}
            </div>
          </button>
        ))}
      </section>

      {/* Primary Charts Row: Collection vs Expenditure + Complaint Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Maintenance Collection vs Society Expenditure */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0A192F] dark:text-white">
                Monthly Maintenance Collection vs. Expenditure
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live aggregation from recorded Firestore ledger vouchers (INR)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('financials')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              Open Financial Ledger →
            </button>
          </div>
          {cashflowSeries.length === 0 ? (
            <div className="h-[270px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <p className="text-sm font-semibold text-[#0A192F] dark:text-white">No financial vouchers recorded yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                Record maintenance receipts or society expenses in Financial Management to populate real monthly cashflow comparisons.
              </p>
              <SecondaryButton onClick={() => setActiveSection('financials')} className="mt-4">
                Record First Voucher
              </SecondaryButton>
            </div>
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashflowSeries} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.25} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Collection" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Expenditure" fill="#334155" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Complaint Status Distribution */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-[#0A192F] dark:text-white">Complaint Status Distribution</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{scopedComplaints.length} total tickets</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('complaints')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              View All →
            </button>
          </div>
          {complaintDistData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-xs text-slate-500 dark:text-slate-400">
              No helpdesk complaints logged yet.
            </div>
          ) : (
            <>
              <div className="h-[195px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={complaintDistData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {complaintDistData.map((entry) => (
                        <Cell key={entry.name} fill={COMPLAINT_COLORS[entry.name] ?? '#64748B'} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                {complaintDistData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400 truncate">{item.name}</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Secondary Analytics Row: Vendor Task Completion + Asset Maintenance Status */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Vendor Task Completion */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0A192F] dark:text-white">Vendor Task Completion Rate</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Percentage of scheduled work orders closed on time</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('vendors')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              Vendor Directory →
            </button>
          </div>
          {vendorCompletionData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              No vendors onboarded yet. Add service vendors to track SLA completion rates.
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={vendorCompletionData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.25} horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${v}%`} />
                  <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => `${Number(v ?? 0)}% completed`}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Bar dataKey="rate" fill="#059669" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Asset Maintenance Status */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#0A192F] dark:text-white">Asset Maintenance Status</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{scopedAssets.length} tracked infrastructure assets</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('assets')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 whitespace-nowrap cursor-pointer"
              >
                Asset Register →
              </button>
            </div>
            <div className="space-y-4">
              {assetStatusSummary.map((row) => {
                const pct = Math.round((row.count / Math.max(1, scopedAssets.length)) * 100);
                return (
                  <div key={row.status}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{row.status}</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        <strong className="text-slate-900 dark:text-white">{row.count}</strong> ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full ${row.color} rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Lifts, CCTV, DG Sets, Fire, STP &amp; Pumps</span>
            <span className="font-mono tabular-nums font-medium text-[#0A192F] dark:text-white">
              {scopedAssets.filter((a) => a.status === 'Operational').length}/{scopedAssets.length} Nominal
            </span>
          </div>
        </div>
      </section>

      {/* Operational Watchlists Row: AMC Expirations, Upcoming PM, Recent Activities */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Upcoming AMC Expirations */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Upcoming AMC Expirations</h2>
            <button
              type="button"
              onClick={() => setActiveSection('amc')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 cursor-pointer"
            >
              Manage →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {upcomingAmcs.length === 0 ? (
              <p className="p-5 text-xs text-slate-500 dark:text-slate-400">No AMC contracts tracked for this society yet.</p>
            ) : (
              upcomingAmcs.map((amc) => {
                const days = daysUntil(amc.endDate);
                return (
                  <div key={amc.id} className="px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{amc.serviceCategory}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{amc.vendorName}</p>
                      </div>
                      <StatusText label={amc.status} tone={toneForStatus(amc.status)} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>Ends {formatDate(amc.endDate)}</span>
                      <span className={days !== null && days <= 30 ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>
                        {days !== null ? (days < 0 ? `${Math.abs(days)}d overdue` : `${days}d left`) : '—'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Upcoming Preventive Maintenance */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Upcoming Preventive Maintenance</h2>
            <button
              type="button"
              onClick={() => setActiveSection('preventive-maintenance')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 cursor-pointer"
            >
              Checklists →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {upcomingPMs.length === 0 ? (
              <p className="p-5 text-xs text-slate-500 dark:text-slate-400">All preventive maintenance schedules are up to date.</p>
            ) : (
              upcomingPMs.map((pm) => (
                <div key={pm.id} className="px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">{pm.title}</p>
                    <StatusText label={pm.status} tone={toneForStatus(pm.status)} />
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{pm.frequency}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{pm.vendorName}</span>
                  </div>
                  <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    Due {formatDate(pm.nextDueDate)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Society Activities */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Recent Society Activities</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">Audit Trail</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {scopedActivities.length === 0 ? (
              <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
                No audit events logged yet for this society.
              </p>
            ) : (
              scopedActivities.slice(0, 6).map((act) => (
                <div key={act.id} className="px-5 py-3.5">
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">{act.summary}</p>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-teal-700 dark:text-teal-400">{act.module}</span>
                    <span aria-hidden="true">·</span>
                    <span>{act.actor}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{act.timestamp}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
