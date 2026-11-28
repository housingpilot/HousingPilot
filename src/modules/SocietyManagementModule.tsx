import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Lock,
  Mail,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import courtyardHeroImg from '../assets/images/luxury_society_courtyard_1795778096513.jpg';
import clubhouseLoungeImg from '../assets/images/community_clubhouse_lounge_1795778097511.jpg';
import { useSociety } from '../context/SocietyContext';
import { formatDate, formatINR, formatNumber } from '../lib/formatters';
import {
  ANNUAL_DISCOUNT_PERCENT,
  calculateSocietySubscription,
  computeNextRenewalDate,
  GST_PERCENT,
} from '../lib/pricing';
import { SaasBillingCycle, Society } from '../types/models';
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

const EMPTY_FORM = {
  name: '',
  registrationNumber: '',
  address: '',
  city: '',
  state: '',
  country: 'India',
  postalCode: '',
  numberOfBlocks: 2,
  totalFlats: 120,
  contactPerson: '',
  contactEmail: '',
  primaryAdminName: '',
  primaryAdminUsername: '',
  primaryAdminEmail: '',
  primaryAdminPhone: '+91',
  contactPhone: '',
  emergencyHelpline: '',
  billingCycleDay: 1,
  defaultLateFeePercent: 1.5,
  planTier: 'Complete ERP' as Society['planTier'],
  billingCycle: 'Yearly' as SaasBillingCycle,
  status: 'Active' as Society['status'],
};

export function SocietyManagementModule() {
  const {
    state,
    hasSocieties,
    activeSociety,
    capabilities,
    switchSociety,
    openSocietyDashboard,
    saveSociety,
    updateSocietyStatus,
    deleteSociety,
    requestConfirm,
    setActiveSection,
    notify,
  } = useSociety();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [copiedSocId, setCopiedSocId] = useState<string | null>(null);

  const liveQuote = useMemo(
    () =>
      calculateSocietySubscription({
        totalFlats: Math.max(1, form.totalFlats || 1),
        planTier: form.planTier,
        billingCycle: form.billingCycle,
      }),
    [form.totalFlats, form.planTier, form.billingCycle]
  );

  const activeQuote = useMemo(() => {
    if (!hasSocieties) return null;
    return calculateSocietySubscription({
      totalFlats: Math.max(1, activeSociety.totalFlats || 1),
      planTier: activeSociety.planTier,
      billingCycle: activeSociety.billingCycle ?? 'Yearly',
    });
  }, [hasSocieties, activeSociety]);

  const openCreate = () => {
    if (!capabilities.canCreateSociety) {
      notify('error', 'Super Admin Only', 'Only Platform Super Admin can add a new society.');
      return;
    }
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (soc: Society) => {
    setEditingId(soc.id);
    setForm({
      name: soc.name,
      registrationNumber: soc.registrationNumber,
      address: soc.address,
      city: soc.city,
      state: soc.state,
      country: soc.country,
      postalCode: soc.postalCode,
      numberOfBlocks: soc.numberOfBlocks,
      totalFlats: soc.totalFlats,
      contactPerson: soc.contactPerson,
      contactEmail: soc.contactEmail,
      primaryAdminName: soc.primaryAdminName || soc.contactPerson || '',
      primaryAdminUsername: soc.primaryAdminUsername || '',
      primaryAdminEmail: soc.primaryAdminEmail || soc.contactEmail || '',
      primaryAdminPhone: soc.primaryAdminPhone || soc.contactPhone || '+91',
      contactPhone: soc.contactPhone,
      emergencyHelpline: soc.emergencyHelpline,
      billingCycleDay: soc.billingCycleDay,
      defaultLateFeePercent: soc.defaultLateFeePercent,
      planTier: soc.planTier,
      billingCycle: soc.billingCycle ?? 'Yearly',
      status: soc.status,
    });
    setModalOpen(true);
  };

  const copySocietyPortalUrl = async (soc: Society) => {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    const url = new URL('/', base || 'https://housingpilot.ai.studio');
    url.searchParams.set('society', soc.id);
    if (soc.primaryAdminEmail) url.searchParams.set('email', soc.primaryAdminEmail);
    if (soc.primaryAdminUsername) url.searchParams.set('username', soc.primaryAdminUsername);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedSocId(soc.id);
      notify('success', 'Society Admin Portal URL Copied', `Share with ${soc.name}'s Society Admin.`);
      window.setTimeout(() => setCopiedSocId(null), 2500);
    } catch {
      notify('info', 'Portal URL', url.toString());
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (!editingId && !capabilities.canCreateSociety) {
      notify('error', 'Super Admin Only', 'Only Platform Super Admin can add a new society.');
      setModalOpen(false);
      return;
    }
    const computed = calculateSocietySubscription({
      totalFlats: Math.max(1, form.totalFlats || 1),
      planTier: form.planTier,
      billingCycle: form.billingCycle,
    });
    const cleanEmail = form.primaryAdminEmail.trim().toLowerCase() || form.contactEmail.trim().toLowerCase();
    const cleanUsername = (
      form.primaryAdminUsername.trim() ||
      (cleanEmail ? cleanEmail.split('@')[0] : '')
    )
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');

    saveSociety({
      ...form,
      id: editingId ?? undefined,
      primaryAdminName: form.primaryAdminName.trim() || form.contactPerson.trim() || undefined,
      primaryAdminUsername: cleanUsername || undefined,
      primaryAdminEmail: cleanEmail,
      primaryAdminPhone: form.primaryAdminPhone.trim() || form.contactPhone.trim() || undefined,
      sizeTierLabel: computed.sizeTier.label,
      ratePerFlatMonthlyInr: computed.housingPilotPerFlatMonthlyInr,
      myGateBenchmarkPerFlatInr: computed.myGatePerFlatMonthlyInr,
      monthlySubscriptionInr: computed.monthlySubtotalInr,
      yearlySubscriptionInr: computed.yearlySubtotalInr,
      subscriptionStatus: 'Active',
      nextRenewalDate: computeNextRenewalDate(form.billingCycle),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={capabilities.canViewAllSocieties ? 'Society Portfolio & Onboarding' : 'My Society Profile'}
        subtitle={
          capabilities.canViewAllSocieties
            ? 'Provision isolated residential societies, assign dedicated Society Admins, and set 50%-off size-based subscriptions'
            : 'Manage your society profile, statutory registration, and billing defaults in your private isolated workspace'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <SecondaryButton onClick={() => setActiveSection('plans-pricing')}>
              <CreditCard className="w-4 h-4" />
              Plans &amp; Pricing
            </SecondaryButton>
            {capabilities.canManageSociety && hasSocieties && (
              <SecondaryButton onClick={() => openEdit(activeSociety)}>
                <Edit3 className="w-4 h-4" />
                Edit Active Society
              </SecondaryButton>
            )}
            {capabilities.canCreateSociety && (
              <PrimaryButton onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Onboard New Society
              </PrimaryButton>
            )}
          </div>
        }
      />

      {!hasSocieties ? (
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 relative min-h-[240px]">
            <img
              src={clubhouseLoungeImg}
              alt="Luxury residential society clubhouse"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#091628]/85 via-[#091628]/25 to-transparent p-6 flex flex-col justify-end text-white">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#E2A93B]">
                Zero-Leakage Multi-Tenant SaaS
              </p>
              <p className="font-display text-lg font-bold mt-1">
                Each Society Runs Independently
              </p>
            </div>
          </div>
          <div className="lg:col-span-7 p-8 flex flex-col justify-center space-y-4">
            <Building2 className="w-8 h-8 text-teal-600" />
            <h2 className="font-display text-xl font-bold text-[#091628] dark:text-white">
              {capabilities.canCreateSociety ? 'No Residential Societies Onboarded Yet' : 'No Assigned Society Yet'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {capabilities.canCreateSociety ? (
                <>
                  Your Cloud Firestore database is intentionally blank. As Platform Super Admin, click{' '}
                  <strong>Onboard New Society</strong> to create a dedicated, isolated tenant workspace, calculate its 50%-off flat-based subscription, and automatically issue a Society Admin handover invite.
                </>
              ) : (
                <>
                  Only Platform Super Admin can add new societies. Once your Platform Super Admin or Society Admin invites your account to a society, your isolated society workspace will appear here automatically.
                </>
              )}
            </p>
            {capabilities.canCreateSociety && (
              <div className="pt-2">
                <PrimaryButton onClick={openCreate}>
                  <Plus className="w-4 h-4" /> Onboard First Society
                </PrimaryButton>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Active Society Architectural Overview Card */
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[260px] bg-[#091628]">
            <img
              src={courtyardHeroImg}
              alt={`${activeSociety.name} residential campus courtyard`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#091628]/92 via-[#091628]/35 to-transparent flex flex-col justify-end p-6 text-white">
              <p className="text-[11px] font-mono uppercase tracking-wider text-teal-300">
                Isolated Tenant · {activeSociety.id}
              </p>
              <h2 className="font-display text-2xl font-bold mt-0.5">{activeSociety.name}</h2>
              <p className="text-xs text-slate-200 mt-1">
                {activeSociety.city}, {activeSociety.state}, {activeSociety.country} — {activeSociety.postalCode}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-stone-100 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Registration Number</p>
                  <p className="text-sm font-mono font-semibold text-[#091628] dark:text-white mt-0.5">
                    {activeSociety.registrationNumber || 'Pending Registration Number'}
                  </p>
                </div>
                <StatusText
                  label={`${activeSociety.status} · ${activeSociety.planTier} (${activeSociety.billingCycle ?? 'Yearly'})`}
                  tone={toneForStatus(activeSociety.status)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5 text-sm">
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Registered Address</p>
                      <p className="text-slate-800 dark:text-slate-200 font-medium">{activeSociety.address}</p>
                      <p className="text-slate-600 dark:text-slate-400 text-xs">
                        {activeSociety.city}, {activeSociety.state} {activeSociety.postalCode}, {activeSociety.country}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Phone className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Office &amp; Emergency Helpline</p>
                      <p className="text-slate-800 dark:text-slate-200 font-mono text-xs">{activeSociety.contactPhone || '—'}</p>
                      <p className="text-red-700 dark:text-red-400 font-mono text-xs">
                        Emergency: {activeSociety.emergencyHelpline || '—'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Mail className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Society Admin Handover (2FA OTP)</p>
                      <p className="text-slate-800 dark:text-slate-200 font-medium">
                        {activeSociety.primaryAdminName || activeSociety.contactPerson || 'Society Committee'}
                        {activeSociety.primaryAdminUsername ? (
                          <span className="font-mono text-xs text-slate-500 ml-1.5">
                            (@{activeSociety.primaryAdminUsername})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-teal-700 dark:text-teal-400 font-mono text-xs">
                        {activeSociety.primaryAdminEmail || activeSociety.contactEmail || 'Assign via User Management'}
                      </p>
                      {activeSociety.primaryAdminPhone && (
                        <p className="text-slate-600 dark:text-slate-400 font-mono text-xs">
                          OTP Mobile: {activeSociety.primaryAdminPhone}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="pt-1 flex flex-wrap items-center gap-5">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Blocks</p>
                      <p className="text-lg font-bold text-[#091628] dark:text-white tabular-nums font-display">
                        {activeSociety.numberOfBlocks}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Total Flats</p>
                      <p className="text-lg font-bold text-[#091628] dark:text-white tabular-nums font-display">
                        {formatNumber(activeSociety.totalFlats)}
                      </p>
                    </div>
                    {activeQuote && (
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">SaaS Charge (50% Off)</p>
                        <p className="text-sm font-bold text-teal-700 dark:text-teal-400 tabular-nums font-mono">
                          ₹{activeQuote.housingPilotPerFlatMonthlyInr}/flat · {formatINR(activeQuote.payableNowSubtotalInr)}/
                          {(activeSociety.billingCycle ?? 'Yearly') === 'Yearly' ? 'yr' : 'mo'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                <Lock className="w-3.5 h-3.5" />
                Zero Cross-Society Visibility Enforced in Firestore Rules
              </span>
              {activeSociety.nextRenewalDate && (
                <span className="font-mono tabular-nums">
                  Next Renewal: {formatDate(activeSociety.nextRenewalDate)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Tenant Society Directory Table — STRICTLY Platform Super Admin Only */}
      {capabilities.canViewAllSocieties ? (
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-200/90 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-[#091628] dark:text-white">
                All Onboarded Societies (Platform Super Admin Directory)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Only you (Platform Super Admin) can view this multi-society portfolio. Each society&apos;s admin and members see strictly their own society.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {state.societies.length} {state.societies.length === 1 ? 'Society' : 'Societies'}
            </span>
          </div>
          {state.societies.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No societies added yet. Click <strong>Onboard New Society</strong> to register your first client society.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-stone-50 dark:bg-slate-800/70 border-b border-stone-200/90 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-3 px-4">Society Name</th>
                    <th className="py-3 px-4">Location &amp; Admin</th>
                    <th className="py-3 px-4 text-right">Flats</th>
                    <th className="py-3 px-4">Subscription (50% Off MyGate)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                  {state.societies.map((soc) => {
                    const isCurrent = soc.id === activeSociety.id;
                    const q = calculateSocietySubscription({
                      totalFlats: Math.max(1, soc.totalFlats || 1),
                      planTier: soc.planTier,
                      billingCycle: soc.billingCycle ?? 'Yearly',
                    });
                    return (
                      <tr key={soc.id} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#091628] dark:text-white">{soc.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {soc.registrationNumber || soc.id}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <div className="text-slate-800 dark:text-slate-200 font-medium">
                            {soc.city}, {soc.state}
                          </div>
                          <div className="text-slate-600 dark:text-slate-300 font-mono">
                            {soc.primaryAdminUsername ? `@${soc.primaryAdminUsername} · ` : ''}
                            {soc.primaryAdminEmail || soc.contactEmail || 'Not set'}
                          </div>
                          {soc.primaryAdminPhone && (
                            <div className="text-slate-500 dark:text-slate-400 font-mono">
                              OTP: {soc.primaryAdminPhone}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                          {formatNumber(soc.totalFlats)}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <div className="font-semibold text-teal-700 dark:text-teal-400 font-mono tabular-nums">
                            ₹{q.housingPilotPerFlatMonthlyInr}/flat · {formatINR(q.payableNowSubtotalInr)}/
                            {(soc.billingCycle ?? 'Yearly') === 'Yearly' ? 'yr' : 'mo'}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            {q.sizeTier.label} · {q.suiteType}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusText label={soc.status} tone={toneForStatus(soc.status)} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2.5">
                            <button
                              type="button"
                              onClick={() => copySocietyPortalUrl(soc)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                              title="Copy dedicated Housing Complex Admin & User Portal URL"
                            >
                              {copiedSocId === soc.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedSocId === soc.id ? 'Copied' : 'Admin URL'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                switchSociety(soc.id);
                                setActiveSection('users');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                              title="Manage this housing complex's Admin & User accounts"
                            >
                              <Users className="w-3.5 h-3.5" /> Accounts
                            </button>
                            <button
                              type="button"
                              onClick={() => openSocietyDashboard(soc.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                              title={`Open dedicated dashboard for ${soc.name}`}
                            >
                              {isCurrent && <CheckCircle2 className="w-3.5 h-3.5" />}
                              Open Dashboard
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(soc)}
                              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#091628] dark:hover:text-white cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSocietyStatus(soc.id, soc.status === 'Suspended' ? 'Active' : 'Suspended')
                              }
                              className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                                soc.status === 'Suspended'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {soc.status === 'Suspended' ? (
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
                              onClick={() =>
                                requestConfirm({
                                  title: `Delete ${soc.name}?`,
                                  description:
                                    'This permanently removes this housing complex from your platform portfolio. To temporarily block logins, use Suspend instead.',
                                  confirmLabel: 'Delete Complex',
                                  destructive: true,
                                  onConfirm: () => deleteSociety(soc.id),
                                })
                              }
                              className="text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Delete housing complex"
                              aria-label={`Delete ${soc.name}`}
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
        </div>
      ) : (
        hasSocieties && (
          <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[#091628] dark:text-white">
                  Independent Self-Managed Workspace
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Your society data is isolated inside <span className="font-mono">{activeSociety.id}</span>. Invite your Committee Members, Facility Manager, Guards, Accountants, and Residents from User Management — no other society can view any of your records.
                </p>
              </div>
            </div>
            <SecondaryButton onClick={() => setActiveSection('users')} className="shrink-0">
              <UserPlus className="w-4 h-4" /> Manage Society Members
            </SecondaryButton>
          </div>
        )
      )}

      {/* Add / Edit Society Modal with Live 50% MyGate Subscription Calculator */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Society Profile & Subscription' : 'Onboard New Residential Society'}
        subtitle="Creates an isolated Firestore tenant and automatically invites the Society Admin"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Society Name</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Palm Grove Residency CHS"
              />
            </div>

            <div className="sm:col-span-2 bg-[#F8F7F4] dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
              <div>
                <p className="text-xs font-bold text-[#091628] dark:text-white">
                  Society Admin Handover Credentials (Dedicated Society Admin Portal)
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  This admin receives the dedicated Admin &amp; User portal URL (<span className="font-mono">https://housingpilot.ai.studio/</span>) by email and must log in with Username/Email, Password, and 6-Digit OTP. They can manage only this society and can add other Society Admins &amp; users — never new societies.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <FieldLabel required={!editingId}>Society Admin Full Name</FieldLabel>
                  <input
                    className={INPUT_CLS}
                    required={!editingId}
                    value={form.primaryAdminName}
                    onChange={(e) => setForm({ ...form, primaryAdminName: e.target.value })}
                    placeholder="e.g., Rajesh Kulkarni"
                  />
                </div>
                <div>
                  <FieldLabel required={!editingId}>Society Admin Username</FieldLabel>
                  <input
                    className={INPUT_CLS}
                    required={!editingId}
                    value={form.primaryAdminUsername}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        primaryAdminUsername: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                      })
                    }
                    placeholder="e.g., admin_palmgrove"
                  />
                </div>
                <div>
                  <FieldLabel required>Society Admin Email</FieldLabel>
                  <input
                    type="email"
                    required
                    className={INPUT_CLS}
                    value={form.primaryAdminEmail}
                    onChange={(e) => {
                      const nextEmail = e.target.value;
                      const suggestedUsername =
                        !form.primaryAdminUsername && nextEmail.includes('@')
                          ? nextEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '')
                          : form.primaryAdminUsername;
                      setForm({
                        ...form,
                        primaryAdminEmail: nextEmail,
                        primaryAdminUsername: suggestedUsername,
                      });
                    }}
                    placeholder="secretary@palmgrove.in"
                  />
                </div>
                <div>
                  <FieldLabel required={!editingId}>Society Admin Mobile (for OTP Login)</FieldLabel>
                  <input
                    className={INPUT_CLS}
                    required={!editingId}
                    value={form.primaryAdminPhone}
                    onChange={(e) => setForm({ ...form, primaryAdminPhone: e.target.value })}
                    placeholder="+919876543210"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-2">
              <FieldLabel>Registration Number</FieldLabel>
              <input
                className={INPUT_CLS}
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                placeholder="MH/PUNE/HSG/2026/..."
              />
            </div>

            <div>
              <FieldLabel required>Number of Blocks / Towers</FieldLabel>
              <input
                type="number"
                min={1}
                required
                className={INPUT_CLS}
                value={form.numberOfBlocks}
                onChange={(e) => setForm({ ...form, numberOfBlocks: Math.max(1, Number(e.target.value) || 1) })}
              />
            </div>

            <div>
              <FieldLabel required>Total Flats (Determines Size Band)</FieldLabel>
              <input
                type="number"
                min={1}
                required
                className={INPUT_CLS}
                value={form.totalFlats}
                onChange={(e) => setForm({ ...form, totalFlats: Math.max(1, Number(e.target.value) || 1) })}
              />
            </div>

            <div>
              <FieldLabel required>Subscription Suite</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.planTier}
                onChange={(e) => setForm({ ...form, planTier: e.target.value as Society['planTier'] })}
              >
                <option value="Complete ERP">Complete ERP + Smart Gate (Recommended)</option>
                <option value="Smart Gate">Smart Gate Security Suite Only</option>
              </select>
            </div>

            <div>
              <FieldLabel required>Billing Cycle</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.billingCycle}
                onChange={(e) => setForm({ ...form, billingCycle: e.target.value as SaasBillingCycle })}
              >
                <option value="Yearly">Yearly (Extra {ANNUAL_DISCOUNT_PERCENT}% Off)</option>
                <option value="Monthly">Monthly</option>
              </select>
            </div>
          </div>

          {/* Live 50% Half-Price Subscription Summary Banner */}
          <div className="rounded-xl bg-[#F8F7F4] dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#091628] dark:text-white">
                  Auto-Calculated Charge: {liveQuote.sizeTier.label} ({liveQuote.sizeTier.rangeText})
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  HousingPilot Rate:{' '}
                  <strong className="font-mono text-teal-700 dark:text-teal-400">
                    ₹{liveQuote.housingPilotPerFlatMonthlyInr}/flat/mo
                  </strong>{' '}
                  <span className="line-through text-slate-400 font-mono">
                    (MyGate Est. ₹{liveQuote.myGatePerFlatMonthlyInr}/flat/mo)
                  </span>
                </p>
              </div>
              <div className="text-right">
                <div className="font-display text-lg font-extrabold text-[#091628] dark:text-white tabular-nums">
                  {formatINR(liveQuote.payableNowTotalInr)}{' '}
                  <span className="text-xs font-normal text-slate-500">incl. {GST_PERCENT}% GST</span>
                </div>
                <div className="text-[11px] font-semibold text-[#B47916] dark:text-[#E2A93B] tabular-nums">
                  Client saves {formatINR(liveQuote.annualSavingsVsMyGateInr)}/year vs. MyGate
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Street Address</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel required>City</FieldLabel>
              <input className={INPUT_CLS} required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>State</FieldLabel>
              <input className={INPUT_CLS} required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Country</FieldLabel>
              <input className={INPUT_CLS} required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Postal Code</FieldLabel>
              <input className={INPUT_CLS} required value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Primary Contact Person</FieldLabel>
              <input className={INPUT_CLS} value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Contact Email</FieldLabel>
              <input type="email" className={INPUT_CLS} value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Office Phone</FieldLabel>
              <input className={INPUT_CLS} value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Emergency Helpline</FieldLabel>
              <input className={INPUT_CLS} value={form.emergencyHelpline} onChange={(e) => setForm({ ...form, emergencyHelpline: e.target.value })} />
            </div>
          </div>

          <div className="pt-4 border-t border-stone-200 dark:border-slate-800 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">
              {editingId ? 'Save Society Changes' : 'Create Society & Issue Admin Invite'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
