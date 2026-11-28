import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatDate, formatINR, formatNumber } from '../lib/formatters';
import {
  ANNUAL_DISCOUNT_PERCENT,
  calculateSocietySubscription,
  GST_PERCENT,
  SOCIETY_SIZE_TIERS,
} from '../lib/pricing';
import { SaasBillingCycle, Society } from '../types/models';
import {
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  StatusText,
  toneForStatus,
} from '../components/ui/Primitives';

const FEATURE_MATRIX = [
  {
    category: 'Gate Security & Visitor Management',
    items: [
      { label: 'Visitor OTP Pre-Approval & Guard Console', gate: true, erp: true },
      { label: 'Daily Help Attendance, Passcodes & Ratings', gate: true, erp: true },
      { label: 'Leave-at-Gate Parcels, Material & Child Exit Passes', gate: true, erp: true },
      { label: 'FASTag / Vehicle Directory & Wrong-Parking Alerts', gate: true, erp: true },
      { label: 'Emergency SOS Panic Alerts & Patrol Checkpoints', gate: true, erp: true },
    ],
  },
  {
    category: 'Society ERP, Billing & Governance',
    items: [
      { label: 'Automated Monthly Maintenance Billing & Razorpay UPI', gate: false, erp: true },
      { label: 'Full Double-Entry Financial Ledger & Budget Tracking', gate: false, erp: true },
      { label: 'Helpdesk SLA Tickets, Asset Register & AMC Tracker', gate: false, erp: true },
      { label: 'Clubhouse Facility Booking, AGM Minutes & Community Polls', gate: true, erp: true },
      { label: 'Private Cloud Firestore Isolation & AI Society Assistant', gate: true, erp: true },
    ],
  },
];

export function SubscriptionPlansModule() {
  const {
    state,
    hasSocieties,
    activeSociety,
    isSuperAdmin,
    capabilities,
    setActiveSection,
    switchSociety,
  } = useSociety();

  const [flats, setFlats] = useState<number>(activeSociety.totalFlats > 0 ? activeSociety.totalFlats : 180);
  const [billingCycle, setBillingCycle] = useState<SaasBillingCycle>('Yearly');
  const [planTier, setPlanTier] = useState<'Smart Gate' | 'Complete ERP'>('Complete ERP');

  const quote = useMemo(
    () =>
      calculateSocietySubscription({
        totalFlats: flats,
        planTier,
        billingCycle,
      }),
    [flats, planTier, billingCycle]
  );

  // Portfolio metrics for Platform Super Admin across all onboarded societies
  const portfolioSummary = useMemo(() => {
    const rows = state.societies.map((soc) => {
      const cycle: SaasBillingCycle = soc.billingCycle ?? 'Yearly';
      const q = calculateSocietySubscription({
        totalFlats: Math.max(1, soc.totalFlats || 1),
        planTier: soc.planTier,
        billingCycle: cycle,
      });
      const monthlyEff = cycle === 'Yearly' ? q.effectiveMonthlyOnYearlyInr : q.monthlySubtotalInr;
      const annualRev = cycle === 'Yearly' ? q.yearlySubtotalInr : q.yearlyRawInr;
      return {
        society: soc,
        quote: q,
        cycle,
        monthlyEff,
        annualRev,
      };
    });

    const totalFlatsManaged = rows.reduce((sum, r) => sum + (r.society.totalFlats || 0), 0);
    const totalMrr = rows.reduce((sum, r) => sum + r.monthlyEff, 0);
    const totalArr = rows.reduce((sum, r) => sum + r.annualRev, 0);
    const totalClientSavings = rows.reduce((sum, r) => sum + r.quote.annualSavingsVsMyGateInr, 0);

    return { rows, totalFlatsManaged, totalMrr, totalArr, totalClientSavings };
  }, [state.societies]);

  const activeSocietyQuote = useMemo(() => {
    if (!hasSocieties) return null;
    return calculateSocietySubscription({
      totalFlats: Math.max(1, activeSociety.totalFlats || 1),
      planTier: activeSociety.planTier,
      billingCycle: activeSociety.billingCycle ?? 'Yearly',
    });
  }, [hasSocieties, activeSociety]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Society Subscription Plans & Pricing"
        subtitle="Transparent size-based monthly & yearly billing — priced at 50% of MyGate.com India market benchmarks"
        actions={
          capabilities.canCreateSociety && (
            <PrimaryButton onClick={() => setActiveSection('society')}>
              <Plus className="w-4 h-4" />
              Onboard Society with This Plan
            </PrimaryButton>
          )
        }
      />

      {/* Executive Interactive Calculator & MyGate 50% Advantage Hero */}
      <section className="rounded-2xl overflow-hidden border border-stone-200/90 dark:border-slate-800 bg-gradient-to-br from-[#091628] via-[#0E223D] to-[#0B1C31] text-white">
        <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          {/* Left Controls */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#E2A93B]">
                <TrendingDown className="w-4 h-4" />
                50% Lower Than MyGate.com India Benchmarks
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Size-Based Pricing That Scales With Every Society
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                Industry benchmarks for MyGate.com in India range between{' '}
                <span className="font-mono text-white">₹20–₹50 / flat / month</span> depending on flat count and Gate vs. Full ERP suite. HousingPilot charges an exact{' '}
                <strong className="text-white">50% half-price rate</strong> — plus an extra{' '}
                <strong className="text-[#E2A93B]">{ANNUAL_DISCOUNT_PERCENT}% savings</strong> on annual commitments.
              </p>
            </div>

            {/* Suite & Billing Cycle Selectors */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Module Suite</p>
                <div className="inline-flex p-1 rounded-xl bg-white/8 border border-white/12">
                  {(['Smart Gate', 'Complete ERP'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPlanTier(tier)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        planTier === tier
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tier === 'Complete ERP' ? 'Complete ERP + Gate' : 'Smart Gate Only'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Billing Cycle</p>
                <div className="inline-flex p-1 rounded-xl bg-white/8 border border-white/12">
                  {(['Monthly', 'Yearly'] as SaasBillingCycle[]).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => setBillingCycle(cycle)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        billingCycle === cycle
                          ? 'bg-[#C88A1E] text-white shadow-xs'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cycle === 'Yearly' ? `Yearly (Save ${ANNUAL_DISCOUNT_PERCENT}%)` : 'Monthly'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Flat Count Slider & Input */}
            <div className="bg-white/6 border border-white/12 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label htmlFor="flat-count-slider" className="text-xs font-semibold text-slate-200">
                    Society Size (Total Flats)
                  </label>
                  <p className="text-xs text-teal-300 mt-0.5">
                    Matched Band: <strong>{quote.sizeTier.label}</strong> ({quote.sizeTier.rangeText}) · {quote.sizeTier.includedGates}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={flats}
                    onChange={(e) => setFlats(Math.max(1, Number(e.target.value) || 1))}
                    aria-label="Total flats count"
                    className="w-24 px-3 py-1.5 rounded-lg bg-[#091628] border border-white/20 text-right font-mono font-bold text-base text-white tabular-nums focus:outline-none focus:border-teal-400"
                  />
                  <span className="text-xs text-slate-300">Flats</span>
                </div>
              </div>
              <input
                id="flat-count-slider"
                type="range"
                min={20}
                max={1200}
                step={10}
                value={Math.min(1200, flats)}
                onChange={(e) => setFlats(Number(e.target.value))}
                className="w-full accent-teal-400 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                <span>20</span>
                <span>100</span>
                <span>300</span>
                <span>750</span>
                <span>1,200+</span>
              </div>
            </div>
          </div>

          {/* Right Live Quote Summary Card */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl p-6 border border-white/20 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 dark:border-slate-800 pb-4">
              <div>
                <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {quote.sizeTier.label} · {quote.suiteType}
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-display text-3xl font-extrabold text-[#091628] dark:text-white tabular-nums">
                    ₹{quote.housingPilotPerFlatMonthlyInr}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">/ flat / month</span>
                  <span className="text-xs font-mono text-slate-400 line-through tabular-nums">
                    MyGate ₹{quote.myGatePerFlatMonthlyInr}
                  </span>
                </div>
              </div>
              <span className="text-xs font-bold font-mono text-[#B47916] dark:text-[#E2A93B]">
                50% OFF
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400">
                  {billingCycle === 'Yearly'
                    ? `Annual Base (${formatNumber(quote.flats)} flats × ₹${quote.housingPilotPerFlatMonthlyInr} × 12)`
                    : `Monthly Base (${formatNumber(quote.flats)} flats × ₹${quote.housingPilotPerFlatMonthlyInr})`}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatINR(billingCycle === 'Yearly' ? quote.yearlyRawInr : quote.monthlySubtotalInr)}
                </span>
              </div>

              {billingCycle === 'Yearly' && (
                <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-400">
                  <span>Yearly Commitment Discount ({ANNUAL_DISCOUNT_PERCENT}%)</span>
                  <span className="font-mono font-semibold tabular-nums">− {formatINR(quote.yearlyDiscountInr)}</span>
                </div>
              )}

              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400">Subtotal (Excl. GST)</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatINR(quote.payableNowSubtotalInr)}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-400">GST ({GST_PERCENT}%)</span>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {formatINR(quote.payableNowGstInr)}
                </span>
              </div>

              <div className="pt-3 mt-2 border-t border-stone-200 dark:border-slate-800 flex justify-between items-baseline">
                <div>
                  <div className="text-xs font-bold text-[#091628] dark:text-white">
                    Total Payable ({billingCycle})
                  </div>
                  {billingCycle === 'Yearly' && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Effective {formatINR(quote.effectiveMonthlyOnYearlyInr)} / month before GST
                    </div>
                  )}
                </div>
                <span className="font-display text-2xl font-extrabold text-teal-700 dark:text-teal-400 tabular-nums">
                  {formatINR(quote.payableNowTotalInr)}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#FBF6EA] dark:bg-amber-950/35 border border-[#E2A93B]/35 p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#9A630F] dark:text-[#E2A93B]">
                  Annual Savings vs. MyGate.com
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                  MyGate Est: {formatINR(quote.myGateYearlySubtotalInr)}/yr
                </div>
              </div>
              <div className="font-display text-xl font-extrabold text-[#9A630F] dark:text-[#E2A93B] tabular-nums">
                {formatINR(quote.annualSavingsVsMyGateInr)}
              </div>
            </div>

            {capabilities.canCreateSociety && (
              <PrimaryButton onClick={() => setActiveSection('society')} className="w-full justify-center">
                <Sparkles className="w-4 h-4" />
                Provision New Society at ₹{quote.housingPilotPerFlatMonthlyInr}/flat
              </PrimaryButton>
            )}
          </div>
        </div>
      </section>

      {/* Active Society Plan Card (For Society Admins / Committee / Accountants) */}
      {!isSuperAdmin && hasSocieties && activeSocietyQuote && (
        <section className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <Lock className="w-3.5 h-3.5" />
              Private Subscription — Visible Only To {activeSociety.name}
            </div>
            <h3 className="font-display text-lg font-bold text-[#091628] dark:text-white">
              {activeSociety.name} · {activeSocietyQuote.sizeTier.label} ({activeSociety.planTier})
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {formatNumber(activeSociety.totalFlats)} flats · Billed{' '}
              <strong>{activeSociety.billingCycle ?? 'Yearly'}</strong> at{' '}
              <strong className="font-mono">₹{activeSocietyQuote.housingPilotPerFlatMonthlyInr}/flat/mo</strong> (50% below MyGate benchmark ₹{activeSocietyQuote.myGatePerFlatMonthlyInr}/flat/mo).
              {activeSociety.nextRenewalDate ? ` Next renewal: ${formatDate(activeSociety.nextRenewalDate)}.` : ''}
            </p>
          </div>
          <div className="flex items-center gap-6 shrink-0">
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">Current Subscription</div>
              <div className="font-display text-xl font-bold text-[#091628] dark:text-white tabular-nums">
                {formatINR(activeSocietyQuote.payableNowSubtotalInr)}
                <span className="text-xs font-normal text-slate-500">
                  /{(activeSociety.billingCycle ?? 'Yearly') === 'Yearly' ? 'yr' : 'mo'}
                </span>
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">
                Saving {formatINR(activeSocietyQuote.annualSavingsVsMyGateInr)}/yr vs. MyGate
              </div>
            </div>
            <StatusText
              label={activeSociety.subscriptionStatus ?? 'Active'}
              tone={toneForStatus(activeSociety.subscriptionStatus ?? 'Active')}
            />
          </div>
        </section>
      )}

      {/* 4-Band Size-Based Rate Card */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#091628] dark:text-white">
              4-Tier Size-Based Rate Card (Half of MyGate.com)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Per-flat monthly rates automatically adjust downward as society flat count grows
            </p>
          </div>
          <SegmentedControl
            value={planTier}
            onChange={setPlanTier}
            options={[
              { value: 'Smart Gate', label: 'Smart Gate Suite' },
              { value: 'Complete ERP', label: 'Complete ERP + Gate' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {SOCIETY_SIZE_TIERS.map((tier) => {
            const isMatched = quote.sizeTier.id === tier.id;
            const spRate =
              planTier === 'Complete ERP' ? tier.housingPilotErpPerFlatInr : tier.housingPilotGatePerFlatInr;
            const mgRate =
              planTier === 'Complete ERP' ? tier.myGateErpPerFlatInr : tier.myGateSecurityPerFlatInr;
            const yearlyEffRate = Number((spRate * (1 - ANNUAL_DISCOUNT_PERCENT / 100)).toFixed(1));

            return (
              <div
                key={tier.id}
                className={`rounded-xl p-5 flex flex-col justify-between transition-all bg-white dark:bg-slate-900 border ${
                  isMatched
                    ? 'border-teal-600 ring-1 ring-teal-600/30 shadow-md'
                    : 'border-stone-200/90 dark:border-slate-800 hover:border-stone-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {tier.rangeText}
                    </span>
                    {isMatched && (
                      <span className="text-[11px] font-semibold text-[#B47916] dark:text-[#E2A93B]">
                        Selected Band
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#091628] dark:text-white mt-1.5">
                    {tier.label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{tier.audience}</p>

                  <div className="mt-5 pb-4 border-b border-stone-100 dark:border-slate-800">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl font-extrabold text-[#091628] dark:text-white tabular-nums">
                        ₹{billingCycle === 'Yearly' ? yearlyEffRate : spRate}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">/ flat / mo</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="text-slate-400 line-through font-mono tabular-nums">
                        MyGate Est. ₹{mgRate}/flat
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Save {billingCycle === 'Yearly' ? '57.5%' : '50%'}
                      </span>
                    </div>
                  </div>

                  <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>{tier.includedGates}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>{tier.supportSla}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>Dedicated Firestore isolated tenant workspace</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>Self-managed Society Admin &amp; resident portal</span>
                    </li>
                  </ul>
                </div>

                <SecondaryButton
                  onClick={() => setFlats(tier.maxFlats ? Math.round((tier.minFlats + tier.maxFlats) / 2) : 900)}
                  className="mt-5 w-full justify-center text-xs"
                >
                  Simulate {tier.rangeText}
                </SecondaryButton>
              </div>
            );
          })}
        </div>
      </section>

      {/* Super Admin Live Multi-Society SaaS Revenue Portfolio */}
      {isSuperAdmin && (
        <section className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-200/90 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#091628] dark:text-white">
                Super Admin SaaS Subscription Portfolio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live recurring revenue across all independently managed societies (only visible to Platform Super Admin)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Portfolio MRR</span>
                <span className="font-mono font-bold text-sm text-[#091628] dark:text-white tabular-nums">
                  {formatINR(portfolioSummary.totalMrr)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Portfolio ARR</span>
                <span className="font-mono font-bold text-sm text-teal-700 dark:text-teal-400 tabular-nums">
                  {formatINR(portfolioSummary.totalArr)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Flats Billed</span>
                <span className="font-mono font-bold text-sm text-[#091628] dark:text-white tabular-nums">
                  {formatNumber(portfolioSummary.totalFlatsManaged)}
                </span>
              </div>
            </div>
          </div>

          {portfolioSummary.rows.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <Building2 className="w-8 h-8 text-teal-600 mx-auto" />
              <p className="text-sm font-semibold text-[#091628] dark:text-white">
                No societies subscribed yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Onboard your first residential society to automatically assign its flat-based 50%-off subscription plan and hand over self-management to its Society Admin.
              </p>
              <PrimaryButton onClick={() => setActiveSection('society')}>
                <Plus className="w-4 h-4" /> Onboard First Society
              </PrimaryButton>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-stone-50 dark:bg-slate-800/70 border-b border-stone-200/90 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-3 px-4">Society</th>
                    <th className="py-3 px-4">Size Band &amp; Suite</th>
                    <th className="py-3 px-4 text-right">Flats</th>
                    <th className="py-3 px-4 text-right">Rate / Flat</th>
                    <th className="py-3 px-4">Cycle</th>
                    <th className="py-3 px-4 text-right">Subscription (Ex. GST)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                  {portfolioSummary.rows.map(({ society, quote: q, cycle }) => (
                    <tr key={society.id} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#091628] dark:text-white">{society.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {society.city} · Admin: {society.primaryAdminEmail || society.contactEmail || 'Unassigned'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{q.sizeTier.label}</div>
                        <div className="text-slate-500 dark:text-slate-400">{q.suiteType}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                        {formatNumber(society.totalFlats)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs">
                        <span className="font-bold text-teal-700 dark:text-teal-400">
                          ₹{q.housingPilotPerFlatMonthlyInr}
                        </span>
                        <span className="block text-[11px] text-slate-400 line-through">
                          ₹{q.myGatePerFlatMonthlyInr}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {cycle}
                        {society.nextRenewalDate && (
                          <div className="text-[11px] text-slate-500 font-mono">
                            Renews {formatDate(society.nextRenewalDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#091628] dark:text-white">
                        {formatINR(q.payableNowSubtotalInr)}
                        <span className="block text-[11px] font-normal text-slate-500">
                          +{GST_PERCENT}% GST ({formatINR(q.payableNowTotalInr)})
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText
                          label={society.subscriptionStatus ?? society.status}
                          tone={toneForStatus(society.subscriptionStatus ?? society.status)}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            switchSociety(society.id);
                            setActiveSection('society');
                          }}
                          className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Suite Comparison Matrix */}
      <section className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200/90 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#091628] dark:text-white">
              Included Capabilities by Suite
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Every plan includes strict Cloud Firestore multi-tenant data isolation — zero visibility across societies
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            Zero Cross-Tenant Leakage
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-stone-50 dark:bg-slate-800/70 border-b border-stone-200/90 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <tr>
                <th className="py-3 px-5">Platform Module</th>
                <th className="py-3 px-5 text-center">Smart Gate Suite</th>
                <th className="py-3 px-5 text-center">Complete ERP + Gate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
              {FEATURE_MATRIX.map((group) => (
                <React.Fragment key={group.category}>
                  <tr className="bg-stone-50/60 dark:bg-slate-800/35">
                    <td colSpan={3} className="py-2.5 px-5 text-xs font-bold text-[#091628] dark:text-slate-200">
                      {group.category}
                    </td>
                  </tr>
                  {group.items.map((item) => (
                    <tr key={item.label}>
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
                        {item.label}
                      </td>
                      <td className="py-3 px-5 text-center">
                        {item.gate ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 mx-auto" />
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-center">
                        {item.erp ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 mx-auto" />
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
