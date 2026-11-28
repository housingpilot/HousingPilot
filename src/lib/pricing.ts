import { SaasBillingCycle, Society } from '../types/models';

/**
 * HousingPilot Size-Based Subscription Rate Card
 * Benchmarked against Indian gated community market estimates for MyGate.com
 * (typically ₹20–₹50/flat/month depending on society flat count and Gate vs. Full ERP suite)
 * and priced at an exact 50% advantage (half of MyGate market charges), with an
 * additional 15% savings on Yearly commitments.
 */

export interface SocietySizeTier {
  id: 'boutique' | 'midsize' | 'large' | 'township';
  label: string;
  audience: string;
  minFlats: number;
  maxFlats: number | null;
  rangeText: string;
  myGateSecurityPerFlatInr: number;
  myGateErpPerFlatInr: number;
  housingPilotGatePerFlatInr: number;
  housingPilotErpPerFlatInr: number;
  includedGates: string;
  supportSla: string;
}

export const SOCIETY_SIZE_TIERS: SocietySizeTier[] = [
  {
    id: 'boutique',
    label: 'Boutique Residency',
    audience: 'For standalone towers & compact apartments',
    minFlats: 1,
    maxFlats: 100,
    rangeText: '1 – 100 Flats',
    myGateSecurityPerFlatInr: 40,
    myGateErpPerFlatInr: 50,
    housingPilotGatePerFlatInr: 20,
    housingPilotErpPerFlatInr: 25,
    includedGates: 'Up to 2 Guard Consoles',
    supportSla: 'Priority WhatsApp & Email (24h)',
  },
  {
    id: 'midsize',
    label: 'Community Estate',
    audience: 'For mid-size multi-block gated societies',
    minFlats: 101,
    maxFlats: 300,
    rangeText: '101 – 300 Flats',
    myGateSecurityPerFlatInr: 32,
    myGateErpPerFlatInr: 42,
    housingPilotGatePerFlatInr: 16,
    housingPilotErpPerFlatInr: 21,
    includedGates: 'Up to 5 Guard Consoles',
    supportSla: 'Dedicated Onboarding + 12h SLA',
  },
  {
    id: 'large',
    label: 'Grand Enclave',
    audience: 'For large high-rise complexes & clubhouses',
    minFlats: 301,
    maxFlats: 750,
    rangeText: '301 – 750 Flats',
    myGateSecurityPerFlatInr: 26,
    myGateErpPerFlatInr: 34,
    housingPilotGatePerFlatInr: 13,
    housingPilotErpPerFlatInr: 17,
    includedGates: 'Up to 12 Guard Consoles',
    supportSla: 'Dedicated Account Manager (4h SLA)',
  },
  {
    id: 'township',
    label: 'Mega Township',
    audience: 'For integrated townships & multi-phase RWAs',
    minFlats: 751,
    maxFlats: null,
    rangeText: '751+ Flats',
    myGateSecurityPerFlatInr: 20,
    myGateErpPerFlatInr: 28,
    housingPilotGatePerFlatInr: 10,
    housingPilotErpPerFlatInr: 14,
    includedGates: 'Unlimited Gates & Boom Barriers',
    supportSla: '24×7 Dedicated Success Engineer',
  },
];

export const ANNUAL_DISCOUNT_PERCENT = 15;
export const GST_PERCENT = 18;

export function getSizeTierForFlats(totalFlats: number): SocietySizeTier {
  const safeFlats = Math.max(1, Math.round(totalFlats || 1));
  return (
    SOCIETY_SIZE_TIERS.find(
      (tier) => safeFlats >= tier.minFlats && (tier.maxFlats === null || safeFlats <= tier.maxFlats)
    ) ?? SOCIETY_SIZE_TIERS[SOCIETY_SIZE_TIERS.length - 1]
  );
}

export function isFullErpPlan(planTier: Society['planTier']): boolean {
  return (
    planTier === 'Complete ERP' ||
    planTier === 'Enterprise' ||
    planTier === 'Enterprise Plus' ||
    planTier === 'Professional'
  );
}

export interface SubscriptionQuote {
  flats: number;
  sizeTier: SocietySizeTier;
  suiteType: 'Smart Gate' | 'Complete ERP';
  billingCycle: SaasBillingCycle;
  myGatePerFlatMonthlyInr: number;
  housingPilotPerFlatMonthlyInr: number;
  monthlySubtotalInr: number;
  monthlyGstInr: number;
  monthlyTotalWithGstInr: number;
  yearlyRawInr: number;
  yearlyDiscountInr: number;
  yearlySubtotalInr: number;
  yearlyGstInr: number;
  yearlyTotalWithGstInr: number;
  effectiveMonthlyOnYearlyInr: number;
  myGateMonthlySubtotalInr: number;
  myGateYearlySubtotalInr: number;
  annualSavingsVsMyGateInr: number;
  payableNowSubtotalInr: number;
  payableNowGstInr: number;
  payableNowTotalInr: number;
}

export function calculateSocietySubscription(params: {
  totalFlats: number;
  planTier: Society['planTier'];
  billingCycle: SaasBillingCycle;
}): SubscriptionQuote {
  const flats = Math.max(1, Math.round(params.totalFlats || 1));
  const sizeTier = getSizeTierForFlats(flats);
  const fullErp = isFullErpPlan(params.planTier);
  const suiteType = fullErp ? 'Complete ERP' : 'Smart Gate';

  const myGatePerFlatMonthlyInr = fullErp
    ? sizeTier.myGateErpPerFlatInr
    : sizeTier.myGateSecurityPerFlatInr;
  const housingPilotPerFlatMonthlyInr = fullErp
    ? sizeTier.housingPilotErpPerFlatInr
    : sizeTier.housingPilotGatePerFlatInr;

  const monthlySubtotalInr = Math.round(flats * housingPilotPerFlatMonthlyInr);
  const monthlyGstInr = Math.round((monthlySubtotalInr * GST_PERCENT) / 100);
  const monthlyTotalWithGstInr = monthlySubtotalInr + monthlyGstInr;

  const yearlyRawInr = monthlySubtotalInr * 12;
  const yearlyDiscountInr = Math.round((yearlyRawInr * ANNUAL_DISCOUNT_PERCENT) / 100);
  const yearlySubtotalInr = yearlyRawInr - yearlyDiscountInr;
  const yearlyGstInr = Math.round((yearlySubtotalInr * GST_PERCENT) / 100);
  const yearlyTotalWithGstInr = yearlySubtotalInr + yearlyGstInr;
  const effectiveMonthlyOnYearlyInr = Math.round(yearlySubtotalInr / 12);

  const myGateMonthlySubtotalInr = Math.round(flats * myGatePerFlatMonthlyInr);
  const myGateYearlySubtotalInr = myGateMonthlySubtotalInr * 12;
  const annualSavingsVsMyGateInr =
    params.billingCycle === 'Yearly'
      ? Math.max(0, myGateYearlySubtotalInr - yearlySubtotalInr)
      : Math.max(0, myGateYearlySubtotalInr - yearlyRawInr);

  const payableNowSubtotalInr =
    params.billingCycle === 'Yearly' ? yearlySubtotalInr : monthlySubtotalInr;
  const payableNowGstInr =
    params.billingCycle === 'Yearly' ? yearlyGstInr : monthlyGstInr;
  const payableNowTotalInr =
    params.billingCycle === 'Yearly' ? yearlyTotalWithGstInr : monthlyTotalWithGstInr;

  return {
    flats,
    sizeTier,
    suiteType,
    billingCycle: params.billingCycle,
    myGatePerFlatMonthlyInr,
    housingPilotPerFlatMonthlyInr,
    monthlySubtotalInr,
    monthlyGstInr,
    monthlyTotalWithGstInr,
    yearlyRawInr,
    yearlyDiscountInr,
    yearlySubtotalInr,
    yearlyGstInr,
    yearlyTotalWithGstInr,
    effectiveMonthlyOnYearlyInr,
    myGateMonthlySubtotalInr,
    myGateYearlySubtotalInr,
    annualSavingsVsMyGateInr,
    payableNowSubtotalInr,
    payableNowGstInr,
    payableNowTotalInr,
  };
}

export function computeNextRenewalDate(billingCycle: SaasBillingCycle, from = new Date()): string {
  const next = new Date(from);
  if (billingCycle === 'Yearly') {
    next.setFullYear(next.getFullYear() + 1);
  } else {
    next.setMonth(next.getMonth() + 1);
  }
  return next.toISOString().slice(0, 10);
}
